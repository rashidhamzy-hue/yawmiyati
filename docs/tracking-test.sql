-- Rollback-only test for 20270106090000, 091000 and 092000 (docs/handoff/TRACKING.md): everything starts off, who may call what, what an
-- order keeps of its source, the owner's table from our own orders, and the comparison with one Telegram line for a gap over 10%.
begin;
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
do $$
declare u uuid; r jsonb; k text; n integer; l record; t timestamptz := now(); d date := public.ads_day(now()) - 1; ev uuid; v_from timestamptz; h text := repeat('a', 64);
 src jsonb := '{"source":"snapchat","medium":"paid","campaign":"c","content":"ad","paid_click":"sccid","first_source":"tiktok","first_medium":"paid","first_campaign":"f","first_content":"fa","consent":"granted","phone":"0512345678","click_ids":{"sccid":"fake-snap-0001","evil":"fake-evil-0001","gclid":"no"}}';
begin
 -- 1. Closed and off.
 foreach k in array array['tracking_switches', 'tracking_reconcile'] loop
  if has_table_privilege('anon', 'public.' || k, 'select') or has_table_privilege('authenticated', 'public.' || k, 'select, insert, update, delete') or not (select relrowsecurity from pg_class where oid = ('public.' || k)::regclass) then raise exception '% is open', k; end if;
 end loop;
 for l in select p.oid::regprocedure::text as fn, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname ~ '^(tracking|owner_tracking|owner_reconcile|public_tracking)' or p.proname in ('order_source_keep', 'owner_source_facts')) loop
  if has_function_privilege('anon', l.fn, 'execute') <> (l.proname = 'public_tracking_settings') then raise exception 'anon and %', l.fn; end if;
  if has_function_privilege('authenticated', l.fn, 'execute') <> (l.proname in ('public_tracking_settings', 'owner_tracking_settings', 'owner_tracking_set', 'owner_reconcile', 'owner_reconcile_type', 'owner_source_facts')) then raise exception 'signed-in and %', l.fn; end if;
 end loop;
 if exists (select 1 from public.tracking_switches where on_now) or (select count(*) from public.tracking_switches) <> 8 then raise exception 'not all off'; end if;
 if public.public_tracking_settings() - 'iqd_per_usd' <> '{"tiktok":false,"ga4":false,"feed_snapchat":false,"feed_tiktok":false,"feed_google":false}' then raise exception 'public answer %', public.public_tracking_settings(); end if;
 if public.tracking_tick() <> 0 or public.tracking_reconcile_days(t) <> '[]' or public.tracking_reconcile_save('[{"platform":"meta","day":"2027-01-01","received":1}]', t) <> 0 or exists (select 1 from public.tracking_reconcile) then raise exception 'worked while off'; end if;
 -- 2. A stranger may not; the owner may; an unknown name is refused.
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1; insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
 foreach k in array array[$q$select public.owner_tracking_set('tiktok', true)$q$, 'select public.owner_tracking_settings()', 'select public.owner_reconcile(7)', $q$select public.owner_reconcile_type('meta', current_date - 1, 1)$q$, $q$select public.owner_source_facts('sa', now() - interval '1 day', now())$q$] loop
  begin execute k; raise exception 'open to a stranger: %', k; exception when insufficient_privilege then null; end; end loop;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 begin perform public.owner_tracking_set('ads', true); raise exception 'accepted'; exception when invalid_parameter_value then null; end;
 perform public.owner_tracking_set('tiktok', true); if not (public.public_tracking_settings()->>'tiktok')::boolean or not (public.owner_tracking_settings()->>'tiktok')::boolean then raise exception 'not switched'; end if; perform public.owner_tracking_set('tiktok', false);
 -- 3. A real order: off, what was kept before; on, also the first visit, the click ids and the consent. Never a phone, never an unknown id.
 -- On the real database ordering may open only when Taager's offers are confirmed: confirmed here, inside the test only.
 update public.taager_offer_trust set state = 'confirmed' where store_code = 'sa';
 update public.stock_rules set enabled = true where store_code in ('sa'); insert into public.stock_counts(store_code, sku, pieces, likely, read_at) values ('sa', 'X', 1000, 1000, now()); update public.stores set checkout_enabled = true, catalog_release_enabled = true where code = 'sa';
 foreach k in array array['off', 'on', 'refused'] loop
  if k = 'on' then perform public.owner_tracking_set('order_source', true); end if; ev := gen_random_uuid();
  perform public.order_begin('sa', ev, md5(k) || md5(k), null, h, null, jsonb_build_object('items', '[{"sku":"X","quantity":1,"slug":"x","total_minor":10000}]'::jsonb, 'subtotal_minor', 10000, 'delivery_minor', 0, 'total_minor', 10000), case k when 'refused' then src || '{"consent":"denied"}' else src end);
  select o.source into r from public.store_orders o where o.event_id = ev;
  if r ? 'phone' or r::text like '%evil%' or r->>'source' <> 'snapchat' or r->>'content' <> 'ad' then raise exception '%: %', k, r; end if;
  if (r ? 'first_campaign') <> (k <> 'off') or (r->'click_ids' is not distinct from '{"sccid":"fake-snap-0001"}') <> (k = 'on') or (r->>'consent' is distinct from (case k when 'on' then 'granted' when 'refused' then 'denied' end)) then raise exception '%: %', k, r; end if;
 end loop;
 -- 4. The owner's table: off says so; on, our orders with sales and profit of the delivered ones; a refused parcel costs its fee.
 v_from := t - interval '1 day'; if public.owner_source_facts('sa', v_from, t + interval '1 minute') <> '{"store":"sa","on":false}' then raise exception 'table while off'; end if;
 perform public.owner_tracking_set('source_report', true); delete from public.store_orders where store_code = 'sa' and created_at >= v_from;
 for n in 1..4 loop
  insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, source, connector_order_id)
   values ('sa', 'SA-900000' || n, gen_random_uuid(), case n when 4 then 'refused' else 'sent' end, 'allow', 37500, 0, 37500, '[]', h, h, src - 'phone' - 'click_ids', 990000 + n);
  if n < 4 then insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, confirmed_at, delivered_at, total_minor, profit_minor) values ('sa', 990000 + n, 'SA-900000' || n, (array['delivered', 'refused', 'placed'])[n], t, t, case when n < 3 then t end, case n when 1 then t end, 37500, case n when 1 then 7500 end); end if;
 end loop;
 r := public.owner_source_facts('sa', v_from, t + interval '1 minute')->'rows'->0;
 if (r->>'placed')::int <> 3 or (r->>'confirmed')::int <> 2 or (r->>'delivered')::int <> 1 or (r->>'sales_usd')::numeric <> 100 or r->>'paid_click' <> 'sccid' then raise exception 'table %', r; end if;
 if (r->>'profit_usd')::numeric <> 20 - round((select coalesce(refused_parcel_cost_minor, refusal_charge_minor, 0) from public.store_commerce_facts where store_code = 'sa') / 375.0, 2) then raise exception 'profit %', r; end if;
 -- 5. The comparison: ten orders that agreed and two that did not, yesterday. 9 of 10 is no gap; 8 of 10 is one line, once.
 perform public.owner_tracking_set('reconcile', true); update public.tracking_switches set changed_at = t - interval '9 days' where true; update public.owner_channel set tg_user = 1, tg_chat = 1, linked_at = t, linked_by = u where true;
 delete from public.store_orders where created_at >= t - interval '5 days';
 for n in 1..12 loop
  insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, source, created_at)
   values ('sa', 'SA-80000' || lpad(n::text, 2, '0'), gen_random_uuid(), 'sent', 'allow', 1, 0, 1, '[]', h, h, jsonb_build_object('consent', case when n <= 10 then 'granted' else 'unknown' end), d::timestamp at time zone 'Asia/Riyadh' + interval '5 hours');
 end loop;
 r := public.tracking_reconcile_days(t); if jsonb_array_length(r) <> 6 or jsonb_path_exists(r, '$[*].platform ? (@ == "tiktok" || @ == "ga4")') then raise exception 'days %', r; end if;
 if (select (x->>'expected')::int from jsonb_array_elements(r) x where x->>'platform' = 'meta' and x->>'day' = d::text) <> 10 then raise exception 'expected %', r; end if;
 perform public.tracking_reconcile_save(jsonb_build_array(jsonb_build_object('platform', 'meta', 'day', d, 'received', 9), jsonb_build_object('platform', 'snapchat', 'day', d, 'received', null, 'why', 'No count.')), t);
 if exists (select 1 from public.owner_channel_outbox where dedupe like '%reconcile%') then raise exception 'told at 10%%'; end if;
 if public.tracking_reconcile_save(jsonb_build_array(jsonb_build_object('platform', 'meta', 'day', d, 'received', 8)), t) <> 1 or public.tracking_reconcile_save(jsonb_build_array(jsonb_build_object('platform', 'meta', 'day', d, 'received', 7)), t) <> 0 then raise exception 'one line, once'; end if;
 -- No answer later does not erase the figure; the owner's typed figure for a platform without one.
 perform public.tracking_reconcile_save(jsonb_build_array(jsonb_build_object('platform', 'meta', 'day', d, 'received', null, 'why', 'Down.')), t);
 perform public.owner_reconcile_type('snapchat', d, 10); r := public.owner_reconcile(7)->'rows';
 if jsonb_array_length(r) <> 2 or r->0->>'received' <> '7' or not (r->0->>'gap')::boolean or r->1->>'via' <> 'typed' or (r->1->>'gap')::boolean or r->1->>'orders' <> '12' then raise exception 'rows %', r; end if;
 begin perform public.owner_reconcile_type('snapchat', public.ads_day(t), 1); raise exception 'today accepted'; exception when invalid_parameter_value then null; end;
 if public.tracking_gap(0, 0) or not public.tracking_gap(0, 1) or public.tracking_gap(10, 11) or not public.tracking_gap(10, 12) or public.tracking_gap(5, null) then raise exception 'gap'; end if;
end $$;
rollback;
