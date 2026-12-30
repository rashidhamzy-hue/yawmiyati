-- Rollback-only test for 20270112110000 (docs/handoff/CALENDAR.md): when an order counts as late around Eid and the weekend, and who may correct a date.
begin;
do $$
declare u uuid; v timestamptz; t text; r jsonb;
begin
 update public.calendar_dates set starts = '2027-03-09', ends = '2027-03-11' where key = 'eid_al_fitr';
 -- Far from Eid: the store's days, and a day of the weekend moves to the next working day (Saturday 16 Jan 2027 → Sunday; the UAE's Sunday → Monday).
 if public.order_late_at('sa', '2027-01-10 09:00+03', 7) <> '2027-01-17 09:00+03' then raise exception 'plain %', public.order_late_at('sa', '2027-01-10 09:00+03', 7); end if;
 if public.order_late_at('sa', '2027-01-09 09:00+03', 7) <> '2027-01-17 09:00+03' then raise exception 'weekend %', public.order_late_at('sa', '2027-01-09 09:00+03', 7); end if;
 if public.order_late_at('ae', '2027-01-13 09:00+04', 4) <> '2027-01-18 09:00+04' then raise exception 'the UAE weekend %', public.order_late_at('ae', '2027-01-13 09:00+04', 4); end if;
 -- The three days of Eid do not count: the day before Eid, the first day, the last day, the day after.
 for t, v in select * from (values ('2027-03-08 09:00+03', timestamptz '2027-03-18 09:00+03'), ('2027-03-09 09:00+03', '2027-03-18 09:00+03'), ('2027-03-11 09:00+03', '2027-03-18 09:00+03'), ('2027-03-12 09:00+03', '2027-03-21 09:00+03')) x(a, b) loop
  if public.order_late_at('sa', t::timestamptz, 7) <> v then raise exception 'Eid, confirmed %: %', t, public.order_late_at('sa', t::timestamptz, 7); end if; end loop;
 -- The day of an order is the store's own: 23:30 in Riyadh on 8 March is still the day before Eid.
 if public.order_late_at('sa', '2027-03-08 23:30+03', 1) <> '2027-03-14 23:30+03' then raise exception 'own time %', public.order_late_at('sa', '2027-03-08 23:30+03', 1); end if;
 -- The pages get the list, without the owner's own fields; a stranger may neither read nor correct.
 if jsonb_array_length(public.public_store_offers_live('sa')->'calendar') <> 4 then raise exception 'the pages do not get the list'; end if;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
 begin perform public.owner_calendar(); raise exception 'open'; exception when insufficient_privilege then null; end;
 begin perform public.owner_calendar_set('ramadan', '2027-02-09', '2027-03-09', false); raise exception 'open'; exception when insufficient_privilege then null; end;
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1; insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 perform public.owner_calendar_set('eid_al_fitr', '2027-03-10', '2027-03-12', false); select x into r from jsonb_array_elements(public.owner_calendar()) x where x->>'key' = 'eid_al_fitr';
 if r->>'starts' <> '2027-03-10' or (r->>'expected')::boolean then raise exception 'not corrected %', r; end if;
 if not exists (select 1 from public.public_snapshot_changes c where c.store_code = 'iq' and c.soft) then raise exception 'the pages are not told'; end if;
 perform public.owner_calendar_set('ramadan', '2028-01-28', '2028-02-25', true);
 foreach t in array array['2027-06-01', '2026-01-01', '2030-01-01'] loop
  begin perform public.owner_calendar_set('eid_al_fitr', t::date, t::date + 2, false); raise exception 'accepted %', t; exception when invalid_parameter_value then null; end; end loop;
end $$;
rollback;
