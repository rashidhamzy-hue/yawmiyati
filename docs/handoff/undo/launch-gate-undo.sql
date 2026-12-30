-- Takes 20270114090000_launch_gate.sql back. A store that is open stays open; the older locks (stock control, offers) stay.
do $$ begin perform cron.unschedule('yawmiyati-launch'); exception when others then null; end $$;
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times', p_fn, n; end if; execute replace(v, p_old, p_new); end $$;
drop trigger zz_launch_gate_guard on public.stores; drop trigger zz_launch_gate_guard_new on public.stores; drop trigger launch_window_end on public.stores;
select pg_temp.swap('public.ads_blocker_settings(ad_campaigns, timestamptz)', $n$(q.kind in ('store_down', 'ordering_down', 'dry_order', 'order_site', 'orders_unsent') or (q.kind = 'function_errors' and q.detail->>'why' in ('order', 'order_send')) or (q.kind = 'launch' and q.detail->>'ads' = 'true')) and$n$, $o$q.kind in ('store_down', 'ordering_down') and$o$);
select pg_temp.swap('public.order_gate(text, text, text, text, text, text, jsonb, jsonb)', $n$  -- Over the day's cap an honest order is taken and waits for the owner, like any held one.
  if v->>'action' = 'allow' and public.store_day_full(p_store) then v := v || jsonb_build_object('action', 'hold', 'reasons', v->'reasons' || '["day_cap"]'::jsonb); end if;
  v_reasons := array(select jsonb_array_elements_text(v->'reasons'));$n$, $o$  v_reasons := array(select jsonb_array_elements_text(v->'reasons'));$o$);
select pg_temp.swap('public.order_begin(text, uuid, text, text, text, text, jsonb, jsonb, jsonb)', $n$((s.checkout_enabled and not public.launch_window_over(s.code)) or current_setting$n$, $o$(s.checkout_enabled or current_setting$o$);
select pg_temp.swap('public.order_checkout_state(text)', $n$select s.checkout_enabled and s.catalog_release_enabled and not public.launch_window_over(s.code) from$n$, $o$select s.checkout_enabled and s.catalog_release_enabled from$o$);
select pg_temp.swap('public.brain_set_checkout(text, boolean)', $n$  if p_enabled and exists (select 1 from public.launch_windows w where w.store_code = p_store and w.closed_at is null) then raise exception 'test_window_open' using errcode = '22023'; end if;
  if p_enabled then
    if not (select$n$, $o$  if p_enabled then
    if not (select$o$);
drop function public.launch_check_now(text); drop function public.owner_launch(); drop function public.launch_tick(timestamptz); drop function public.owner_day_cap_set(text, integer); drop function public.store_day_full(text); drop function public.store_day_orders(text, timestamptz);
drop function public.store_day_start(text, timestamptz); drop function public.launch_window_open(text, integer); drop function public.launch_window_end(); drop function public.launch_gate_guard(); drop function public.launch_gate(text, boolean, timestamptz);
drop function public.launch_lines_now(text, boolean, timestamptz); drop function public.launch_window_over(text, timestamptz); drop function public.backup_note(text, numeric);
select pg_temp.swap('public.watch_due(timestamptz)', $n$r.kind in ('dry_order', 'order_site', 'site_daily', 'pages') and (r.kind not in ('dry_order', 'pages') or s.catalog_release_enabled)$n$, $o$r.kind in ('dry_order', 'order_site', 'site_daily') and (r.kind <> 'dry_order' or s.catalog_release_enabled)$o$);
delete from public.watch_state where kind = 'pages'; delete from public.watch_rules where kind = 'pages';
alter table public.watch_rules drop constraint watch_rules_kind_check, add constraint watch_rules_kind_check check (kind in ('dry_order', 'order_site', 'site_daily', 'errors', 'usage', 'pages', 'site_products'));
delete from public.owner_channel_outbox where kind in ('launch_test', 'window_closed', 'day_cap') and sent_at is null; delete from public.owner_channel_problems where kind in ('launch', 'pages');
drop table public.launch_lines; drop table public.launch_rules; drop table public.store_day_caps; drop table public.launch_windows; drop table public.backup_runs;
