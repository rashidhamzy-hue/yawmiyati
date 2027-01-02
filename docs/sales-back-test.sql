-- Rollback-only test for 20270206120000_sales_back.sql: off is silent, only with the shopper's yes, one platform, one event for each state, never twice, the click number is wiped.
begin;
do $$
declare t timestamptz := now(); h text := repeat('c', 64); r jsonb; n integer; f text; k text;
begin
 if has_table_privilege('anon', 'public.sales_back', 'select') or has_table_privilege('authenticated', 'public.sales_back', 'select, insert, update, delete') or not (select relrowsecurity from pg_class where oid = 'public.sales_back'::regclass) then raise exception 'open'; end if;
 foreach f in array array['sales_back_collect(timestamptz)', 'sales_back_take(timestamptz)', 'sales_back_done(text, boolean, text, timestamptz)'] loop if has_function_privilege('anon', 'public.' || f, 'execute') or has_function_privilege('authenticated', 'public.' || f, 'execute') then raise exception 'open: %', f; end if; end loop;
 if public.tracking_on('sales_back') then raise exception 'it is on'; end if;
 -- 1 agreed, Snapchat, delivered. 2 refused consent. 3 agreed, Meta, refused at the door, with an older Snapchat click too. 4 no click. 5 delivered nine days ago. 6 only confirmed. 7 Google. 8 TikTok, whose ads are off.
 for n in 1..8 loop
  insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, source, connector_order_id, created_at)
   values ('sa', 'SA-90000' || n, gen_random_uuid(), 'sent', 'allow', 20000, 2800, 22800, '[]', h, h,
    jsonb_build_object('campaign', 'ad-' || n, 'paid_click', (array['sccid', 'sccid', 'fbclid', null, 'sccid', 'fbclid', 'gclid', 'ttclid'])[n], 'consent', case when n = 2 then 'denied' else 'granted' end)
     || case when n = 4 then '{}'::jsonb else jsonb_build_object('click_ids', jsonb_build_object('sccid', 'snapclick-' || n, 'fbclid', 'metaclick-' || n, 'gclid', 'googleclick-' || n, 'ttclid', 'tikclick-' || n)) end, 900000 + n, t - interval '10 days');
  insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, confirmed_at, delivered_at, closed_at)
   values ('sa', 900000 + n, 'SA-90000' || n, case when n = 3 then 'refused' when n = 6 then 'confirmed' else 'delivered' end, t - interval '10 days', t, t - interval '9 days' + case when n = 6 then interval '8 days' else interval '0' end,
    case when n in (3, 6) then null when n = 5 then t - interval '9 days' else t - interval '1 day' end, case when n = 3 then t - interval '1 day' end);
 end loop;
 if public.sales_back_take(t) <> '[]' or exists (select 1 from public.sales_back) then raise exception 'off is not silent'; end if;
 update public.tracking_switches set on_now = true where key = 'sales_back'; if public.sales_back_take(t) <> '[]' then raise exception 'without the order source there is no yes to rely on'; end if;
 update public.tracking_switches set on_now = true where key = 'order_source'; if public.sales_back_take(t) <> '[]' then raise exception 'no platform is in use'; end if;
 update public.ad_platforms set mode = 'clicks' where channel in ('snapchat', 'meta');
 r := public.sales_back_take(t); select string_agg((x->>'event_id') || ':' || (x->>'channel') || ':' || (x->>'click') || ':' || (x->>'value') || (x->>'currency'), ' ' order by x->>'event_id') into k from jsonb_array_elements(r) x;
 if k is distinct from 'confirmed.SA-900006:meta:metaclick-6:228.00SAR delivered.SA-900001:snapchat:snapclick-1:228.00SAR refused.SA-900003:meta:metaclick-3:228.00SAR' then raise exception 'taken: %', k; end if;
 if r::text ~* 'phone|name|address' then raise exception 'personal'; end if;
 if public.sales_back_take(t + interval '5 minutes') <> '[]' then raise exception 'two clocks at once'; end if;
 perform public.sales_back_done('delivered.SA-900001', true, 'http 200', t); perform public.sales_back_done('refused.SA-900003', false, 'http 500', t);
 if (select click_id from public.sales_back where event_id = 'delivered.SA-900001') is not null or (select sent_at from public.sales_back where event_id = 'delivered.SA-900001') is null then raise exception 'sent and wiped'; end if;
 if jsonb_array_length(public.sales_back_take(t + interval '3 hours')) <> 2 then raise exception 'a second try, and the one without an answer'; end if;
 for n in 1..6 loop perform public.sales_back_take(t + make_interval(hours => 24 + n * 24)); perform public.sales_back_done('refused.SA-900003', false, 'http 500', t + make_interval(hours => 24 + n * 24)); end loop;
 if exists (select 1 from public.sales_back where click_id is not null and happened_at < t - interval '12 hours' and event_id <> 'confirmed.SA-900006') or (select gave_up_at from public.sales_back where event_id = 'refused.SA-900003') is null then raise exception 'it gives up and forgets: %', (select jsonb_agg(b) from public.sales_back b); end if;
 if (select count(*) from public.sales_back) <> 3 then raise exception 'twice'; end if;
end $$;
rollback;
