do $$ begin if pg_get_functiondef('public.stock_left(text, text[], timestamptz)'::regprocedure) like '%public.catalogue_pause%' then raise exception 'undo pause-stock (20270124092000) first'; end if; end $$;
-- Takes 20270124090000_catalogue_pause.sql back (and with it the pause of 20270124091000). The night's job keeps its present state.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

select pg_temp.swap('public.launch_lines_now(text, boolean, timestamptz)', $n$line := 'night'; why := case when public.catalogue_paused() then 'paused' when$n$, $o$line := 'night'; why := case when$o$);
select pg_temp.swap('public.launch_lines_now(text, boolean, timestamptz)', $n$line := 'prices_offers'; why := case when public.catalogue_paused() then 'paused' when$n$, $o$line := 'prices_offers'; why := case when$o$);
select pg_temp.swap('public.launch_lines_now(text, boolean, timestamptz)', $n$line := 'taager_file'; why := case when public.catalogue_paused() then 'paused' when$n$, $o$line := 'taager_file'; why := case when$o$);
select pg_temp.swap('public.store_state_report(text)', $n$jsonb_build_object('at', now(), 'catalogue_paused_since', (select c.since from public.catalogue_pause c), 'stores', v_stores,$n$, $o$jsonb_build_object('at', now(), 'stores', v_stores,$o$);
select pg_temp.swap('public.store_state_report(text)', $n$'missed', not public.catalogue_paused() and (now()$n$, $o$'missed', (now()$o$);
select pg_temp.swap('public.owner_home(text)', $n$    'ai_paused', public.brain_ai_paused(), 'catalogue_paused_since', (select c.since from public.catalogue_pause c),$n$, $o$    'ai_paused', public.brain_ai_paused(),$o$);
select pg_temp.swap('public.owner_home(text)', $n$'hours_left', case when v_last is null or public.catalogue_paused() then null$n$, $o$'hours_left', case when v_last is null then null$o$);
select pg_temp.swap('public.owner_channel_read(bigint, text, jsonb, timestamptz)', $n$'max_hours', case when not public.catalogue_paused() then s.h end,$n$, $o$'max_hours', s.h,$o$);
select pg_temp.swap('public.owner_channel_read(bigint, text, jsonb, timestamptz)', $n$from public.stores st left join public.brain_settings b on b.store_code = st.code where not public.catalogue_paused()), 'catalogue_paused', public.catalogue_paused());$n$, $o$from public.stores st left join public.brain_settings b on b.store_code = st.code));$o$);
select pg_temp.swap('public.taager_in_sync(text, timestamptz)', $n$where v_released and v_full.completed_at < p_now - interval '48 hours' and not public.catalogue_paused()$n$, $o$where v_released and v_full.completed_at < p_now - interval '48 hours'$o$);
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $n$if v_was > 0 and v_lost * 100 > v_was * 5 and not public.catalogue_paused() then$n$, $o$if v_was > 0 and v_lost * 100 > v_was * 5 then$o$);
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $n$    if s.catalog_release_enabled and not exists (select 1 from public.catalogue_pause c where c.since is not null or c.ended_at > (v_night + time '03:20') at time zone 'UTC') and (p_now at time zone 'UTC')::time >= time '04:15' and$n$, $o$    if s.catalog_release_enabled and (p_now at time zone 'UTC')::time >= time '04:15' and$o$);
select pg_temp.swap('public.owner_sync_steps(timestamptz)', $n$then replace(public.store_sync_step(s.code, p_now), 'paused', 'fresh') else 'fresh' end;$n$, $o$then public.store_sync_step(s.code, p_now) else 'fresh' end;$o$);
select pg_temp.swap('public.brain_listing_state_base(text)', $n$when sy.step not in ('fresh', 'paused') and public.taager_nearly_out(t)$n$, $o$when sy.step <> 'fresh' and public.taager_nearly_out(t)$o$);
select pg_temp.swap('public.brain_listing_state_base(text)', $n$      when sy.step <> 'paused' and t.synced_at < now() - make_interval$n$, $o$      when t.synced_at < now() - make_interval$o$);
select pg_temp.swap('public.store_sync_step_at(text, timestamptz, timestamptz)', $n$when p_at is null then 'fresh' when public.catalogue_paused() then 'paused'$n$, $o$when p_at is null then 'fresh'$o$);
select pg_temp.swap('public.brain_daily_rerun(text)', $n$  if p_store not in ('sa', 'ae', 'om', 'eg', 'iq') or public.catalogue_paused() then return 0; end if;$n$, $o$  if p_store not in ('sa', 'ae', 'om', 'eg', 'iq') then return 0; end if;$o$);
select pg_temp.swap('public.brain_daily_kick()', $n$begin
  if public.catalogue_paused() then return 0; end if;
  begin
    select decrypted_secret into v_url$n$, $o$begin
  begin
    select decrypted_secret into v_url$o$);
drop function public.owner_catalogue_resume();
drop function public.catalogue_pause_start(timestamptz);
drop function public.catalogue_paused();
drop table public.catalogue_pause;
