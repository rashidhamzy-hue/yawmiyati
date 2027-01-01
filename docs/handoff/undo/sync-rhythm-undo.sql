-- Undo of 20270131090000_sync_rhythm.sql. Also take the bookmark back to v14 (tools/taager in the commit before): v15 asks owner_sync_plan.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

do $$ begin if exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'order_reading_old') then raise exception 'undo fresh-before-sending-undo.sql first'; end if; end $$;
select cron.unschedule('yawmiyati-sync');
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$  elsif t.handler = 'sync' then
    if p_choice = 'yes' then perform public.sync_change(a.store_code, a.payload->'change', 'telegram', v_owner, p_now); end if;
  elsif t.handler = 'ads' then$o$, $n$  elsif t.handler = 'ads' then$n$);
select pg_temp.swap('public.owner_sync_steps(timestamptz)', $o$v_step := case when not public.sync_silent(s.code) and s.catalog_release_enabled and exists$o$, $n$v_step := case when s.catalog_release_enabled and exists$n$);
select pg_temp.swap('public.owner_sync_steps(timestamptz)', $o$jsonb_build_object('hours', v_hours)) and v_step = 'late' then
      -- Of its own, not in the condition above: there the database could skip the step that closes the problem again.
      if exists (select 1 from public.sync_told t where t.store_code = s.code and t.key = 'reading:' || extract(epoch from v_last)::bigint) then continue; end if;
      insert into public.sync_told(store_code, key, at) values (s.code, 'reading:' || extract(epoch from v_last)::bigint, p_now) on conflict do nothing;$o$, $n$jsonb_build_object('hours', v_hours)) and v_step = 'late' then$n$);
select pg_temp.swap('public.owner_channel_read(bigint,text,jsonb,timestamptz)', $o$where not public.catalogue_paused() and not public.sync_silent(st.code) and (public.store_sync_step(st.code, p_now) <> 'fresh' or public.sync_due(st.code, p_now)->>'what' in ('quick', 'full'))), 'catalogue_paused'$o$, $n$where not public.catalogue_paused()), 'catalogue_paused'$n$);
delete from public.owner_channel_outbox o using public.owner_actions a where o.action_id = a.id and a.type = 'sync_change';
delete from public.owner_actions a where a.type = 'sync_change';
delete from public.owner_action_types t where t.type = 'sync_change';
alter table public.owner_action_types drop constraint owner_action_types_handler_check, add constraint owner_action_types_handler_check check (handler in ('record', 'order_queue', 'customer_message', 'hide_product', 'ads', 'case', 'stop', 'mail'));
drop function public.sync_rhythm_name(text), public.sync_rhythm_rank(text), public.sync_store_name(text), public.sync_signals(text, timestamptz), public.sync_auto_want(text, timestamptz), public.sync_auto_step(timestamptz), public.sync_hot_list(text, timestamptz, integer), public.sync_minutes(text, text, integer), public.sync_due(text, timestamptz), public.owner_sync_plan(boolean), public.sync_change(text, jsonb, text, uuid, timestamptz), public.owner_sync_set(text, jsonb), public.owner_sync_limits(text), public.sync_propose(text, jsonb, text), public.sync_silent(text), public.sync_remind(timestamptz), public.sync_tick(timestamptz);
drop table public.sync_told, public.store_visits, public.sale_days, public.sync_limits, public.sync_rhythm;
drop function pg_temp.swap(text, text, text);
