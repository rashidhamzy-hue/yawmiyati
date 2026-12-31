-- A pause for the catalogue work (owner, 31 Dec 2026; docs/handoff/CATALOGUE-PAUSE.md): no Taager syncs, no nightly prices, offers and stock until shortly
-- before the launch. While paused the night does not start, nothing is called late, missed or lost, every page stays, and no store can open.
-- Backups, the order-site look, the dry orders and the error alarms do not ask about it. This file adds the switch; the next one turns it on.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

create table public.catalogue_pause (one boolean primary key default true check (one), since timestamptz, ended_at timestamptz, ended_by uuid);
insert into public.catalogue_pause default values;
alter table public.catalogue_pause enable row level security;
revoke all on table public.catalogue_pause from public, anon, authenticated;
grant select on table public.catalogue_pause to service_role;

create function public.catalogue_paused() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.catalogue_pause p where p.since is not null) $$;
revoke all on function public.catalogue_paused() from public, anon, authenticated;
grant execute on function public.catalogue_paused() to service_role;

-- Only with every store closed. What was open of these three problems is closed, and what was not sent yet of them is not sent.
create function public.catalogue_pause_start(p_now timestamptz default now()) returns timestamptz language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.stores s where s.checkout_enabled) then raise exception 'ordering_open' using errcode = '22023'; end if;
  update public.catalogue_pause set since = coalesce(since, p_now), ended_at = null, ended_by = null where one;
  update public.owner_channel_problems set closed_at = p_now, bad = 0 where kind in ('nightly', 'sync_late', 'sync_closed') and opened_at is not null and closed_at is null;
  delete from public.owner_channel_outbox where sent_at is null and (kind in ('nightly', 'products_lost', 'sync_late') or dedupe like 'sync:late:%' or dedupe like 'sync:closed:%');
  return (select p.since from public.catalogue_pause p);
end $$;
revoke all on function public.catalogue_pause_start(timestamptz) from public, anon, authenticated;
grant execute on function public.catalogue_pause_start(timestamptz) to service_role;

-- The owner's button. The night starts again too; it is judged only from the first night after this moment.
create function public.owner_catalogue_resume() returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_was boolean := public.catalogue_paused(); j bigint;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_was then
    update public.catalogue_pause set since = null, ended_at = now(), ended_by = auth.uid() where one;
    select x.jobid into j from cron.job x where x.jobname = 'yawmiyati-brain-daily';
    -- The practice copy's scheduler has no alter_job.
    if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'cron' and p.proname = 'alter_job') then execute 'select cron.alter_job($1, active := true)' using j;
    else update cron.job set active = true where jobid = j; end if;
  end if;
  return jsonb_build_object('ended', v_was);
end $$;
revoke all on function public.owner_catalogue_resume() from public, anon;
grant execute on function public.owner_catalogue_resume() to authenticated, service_role;

-- 1. The night does not start, also not by hand.
select pg_temp.swap('public.brain_daily_kick()', $o$begin
  begin
    select decrypted_secret into v_url$o$, $n$begin
  if public.catalogue_paused() then return 0; end if;
  begin
    select decrypted_secret into v_url$n$);
select pg_temp.swap('public.brain_daily_rerun(text)', $o$  if p_store not in ('sa', 'ae', 'om', 'eg', 'iq') then return 0; end if;$o$, $n$  if p_store not in ('sa', 'ae', 'om', 'eg', 'iq') or public.catalogue_paused() then return 0; end if;$n$);

-- 2. The age of the last sync is "paused": no product hides because of it. Ads and new ad tests ask for "fresh", so they stay stopped.
select pg_temp.swap('public.store_sync_step_at(text, timestamptz, timestamptz)', $o$when p_at is null then 'fresh'$o$, $n$when p_at is null then 'fresh' when public.catalogue_paused() then 'paused'$n$);
select pg_temp.swap('public.brain_listing_state_base(text)', $o$      when t.synced_at < now() - make_interval$o$, $n$      when sy.step <> 'paused' and t.synced_at < now() - make_interval$n$);
select pg_temp.swap('public.brain_listing_state_base(text)', $o$when sy.step <> 'fresh' and public.taager_nearly_out(t)$o$, $n$when sy.step not in ('fresh', 'paused') and public.taager_nearly_out(t)$n$);

-- 3. No message and no problem about a late sync, a missed night or lost products.
select pg_temp.swap('public.owner_sync_steps(timestamptz)', $o$then public.store_sync_step(s.code, p_now) else 'fresh' end;$o$, $n$then replace(public.store_sync_step(s.code, p_now), 'paused', 'fresh') else 'fresh' end;$n$);
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $o$    if s.catalog_release_enabled and (p_now at time zone 'UTC')::time >= time '04:15' and$o$,
  $n$    if s.catalog_release_enabled and not exists (select 1 from public.catalogue_pause c where c.since is not null or c.ended_at > (v_night + time '03:20') at time zone 'UTC') and (p_now at time zone 'UTC')::time >= time '04:15' and$n$);
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $o$if v_was > 0 and v_lost * 100 > v_was * 5 then$o$, $n$if v_was > 0 and v_lost * 100 > v_was * 5 and not public.catalogue_paused() then$n$);
select pg_temp.swap('public.taager_in_sync(text, timestamptz)', $o$where v_released and v_full.completed_at < p_now - interval '48 hours'$o$, $n$where v_released and v_full.completed_at < p_now - interval '48 hours' and not public.catalogue_paused()$n$);
select pg_temp.swap('public.owner_channel_read(bigint, text, jsonb, timestamptz)', $o$from public.stores st left join public.brain_settings b on b.store_code = st.code));$o$,
  $n$from public.stores st left join public.brain_settings b on b.store_code = st.code where not public.catalogue_paused()), 'catalogue_paused', public.catalogue_paused());$n$);
select pg_temp.swap('public.owner_channel_read(bigint, text, jsonb, timestamptz)', $o$'max_hours', s.h,$o$, $n$'max_hours', case when not public.catalogue_paused() then s.h end,$n$);
select pg_temp.swap('public.owner_home(text)', $o$'hours_left', case when v_last is null then null$o$, $n$'hours_left', case when v_last is null or public.catalogue_paused() then null$n$);
select pg_temp.swap('public.owner_home(text)', $o$    'ai_paused', public.brain_ai_paused(),$o$, $n$    'ai_paused', public.brain_ai_paused(), 'catalogue_paused_since', (select c.since from public.catalogue_pause c),$n$);
select pg_temp.swap('public.store_state_report(text)', $o$'missed', (now()$o$, $n$'missed', not public.catalogue_paused() and (now()$n$);
select pg_temp.swap('public.store_state_report(text)', $o$jsonb_build_object('at', now(), 'stores', v_stores,$o$, $n$jsonb_build_object('at', now(), 'catalogue_paused_since', (select c.since from public.catalogue_pause c), 'stores', v_stores,$n$);

-- 4. No store can open: three lines of the gate are red with one reason, for customers and for a test window.
select pg_temp.swap('public.launch_lines_now(text, boolean, timestamptz)', $o$line := 'taager_file'; why := case when$o$, $n$line := 'taager_file'; why := case when public.catalogue_paused() then 'paused' when$n$);
select pg_temp.swap('public.launch_lines_now(text, boolean, timestamptz)', $o$line := 'prices_offers'; why := case when$o$, $n$line := 'prices_offers'; why := case when public.catalogue_paused() then 'paused' when$n$);
select pg_temp.swap('public.launch_lines_now(text, boolean, timestamptz)', $o$line := 'night'; why := case when$o$, $n$line := 'night'; why := case when public.catalogue_paused() then 'paused' when$n$);
