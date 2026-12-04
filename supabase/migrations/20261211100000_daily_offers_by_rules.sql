-- Daily offers go live by the rules (owner, 4 Dec 2026: "we only have 1 offer for friday and it looks ugly").
-- Until now a day's offers went live only after "Approve all" (or with the whole-store autopilot on). On days nobody
-- approved, the home page showed whatever little had been approved. A daily offer is temporary, re-checked against
-- Taager's cost on every read, and only proposed when it clears the margin floor and every offer rule, so the loop
-- now approves the ones that pass every check by itself (decided_via 'rules'), up to 12 a day. Anything with a
-- problem still waits for the owner. The owner can switch this off per store (brain_set_daily_offers_by_rules).

alter table public.brain_settings add column if not exists daily_offers_by_rules boolean not null default true;

alter table public.store_daily_offers drop constraint store_daily_offers_decided_via_check;
alter table public.store_daily_offers add constraint store_daily_offers_decided_via_check
  check (decided_via = any (array['owner', 'autopilot', 'claude', 'rules']));

create or replace function public.brain_set_daily_offers_by_rules(p_store text, p_on boolean) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.brain_settings set daily_offers_by_rules = coalesce(p_on, false), updated_at = now() where store_code = p_store;
  if not found then raise exception 'unknown_store' using errcode = '22023'; end if;
  return coalesce(p_on, false);
end $$;
revoke all on function public.brain_set_daily_offers_by_rules(text, boolean) from public, anon, authenticated;
grant execute on function public.brain_set_daily_offers_by_rules(text, boolean) to authenticated;

create or replace function public.brain_daily_offers_autopilot(p_store text, p_day date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o record; v_ok integer := 0; v_left integer := 0; v_auto boolean; v_rules boolean; v_via text;
begin
  select coalesce(autopilot_enabled, false), coalesce(daily_offers_by_rules, false) into v_auto, v_rules from public.brain_settings where store_code = p_store;
  if not coalesce(v_auto or v_rules, false) then return jsonb_build_object('enabled', false); end if;
  v_via := case when v_auto then 'autopilot' else 'rules' end;
  -- Offers already approved for the day count toward the 12.
  select count(*) into v_ok from public.store_daily_offers where store_code = p_store and offer_day = p_day and status = 'approved';
  for o in select s.* from public.store_daily_offer_state(p_store, p_day, p_day) s where s.status = 'proposed' order by s.position loop
    if o.problem is null and o.profit_full_minor >= o.required_minor and v_ok < 12 then
      update public.store_daily_offers set status = 'approved', decided_at = now(), decided_via = v_via where id = o.id and status = 'proposed';
      insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'offer', o.id::text, coalesce(o.title, ''),
        jsonb_build_object('offer_kind', 'daily_' || o.kind, 'day', p_day, 'price_minor', o.price_minor, 'profit_full_minor', o.profit_full_minor, 'via', v_via));
      v_ok := v_ok + 1;
    else
      v_left := v_left + 1;
      insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'left_for_owner', o.id::text, coalesce(o.title, ''),
        jsonb_build_object('what', 'daily_offer', 'day', p_day, 'why', coalesce(o.problem, case when v_ok >= 12 then 'the day already has 12 offers' else 'earns under the floor at full cost' end)));
    end if;
  end loop;
  return jsonb_build_object('enabled', true, 'via', v_via, 'approved', v_ok, 'left_for_owner', v_left);
end $$;
revoke all on function public.brain_daily_offers_autopilot(text, date) from public, anon, authenticated;

-- The owner's daily-offers panel shows the switch.
do $$
declare s text := pg_get_functiondef('public.brain_daily_offers_list(text,date,date)'::regprocedure); n text;
begin
  n := replace(s, '''release'', (select s.catalog_release_enabled from public.stores s where s.code = p_store),',
    '''release'', (select s.catalog_release_enabled from public.stores s where s.code = p_store),' || chr(10) ||
    '    ''by_rules'', coalesce((select bs.daily_offers_by_rules from public.brain_settings bs where bs.store_code = p_store), false),');
  if n = s then raise exception 'brain_daily_offers_list patch did not apply'; end if;
  execute n;
end $$;
