-- A store's night gets one second try, and a missed night is noticed at once (owner, 31 Dec 2026; docs/handoff/SECOND-TRY.md).
-- On 31 Dec at 03:20 UTC Saudi Arabia's nightly run was cut off after 150 seconds: the store's pages were rebuilt at the same moment (105 seconds
-- instead of 10 to 15) and the small server had no room for both. Each store had one try a night, and the gate still counted the night before.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

alter table public.brain_daily_kicks add column tries smallint not null default 1 check (tries between 1 and 2), add column tried_at timestamptz not null default now();
update public.brain_daily_kicks set tried_at = kicked_at where true;

-- 1. The ten calls of the night: five first tries, then the stores whose night left no record or a red one. Eight minutes after a store was
--    started both halves of its run are over (150 seconds each), and four minutes lie between two stores, as before.
select pg_temp.swap('public.brain_daily_next_store(date)', $o$  if v is not null then insert into$o$, $n$  if v is null then
    select k.store_code into v from public.brain_daily_kicks k join public.brain_settings bs on bs.store_code = k.store_code and bs.daily_loop_enabled
     where k.day = p_day and k.tries = 1 and k.tried_at < now() - interval '8 minutes'
       and not coalesce((select h.ok from public.brain_health h where h.store_code = k.store_code and h.trigger = 'schedule' and h.checked_at >= k.tried_at order by h.checked_at desc limit 1), false)
     order by k.tried_at limit 1 for update of k skip locked;
    if v is not null then update public.brain_daily_kicks set tries = 2, tried_at = now() where store_code = v and day = p_day; end if;
    return v;
  end if;
  if v is not null then insert into$n$);
-- A run started by hand counts as the day's second try.
select pg_temp.swap('public.brain_daily_rerun(text)', $o$  begin
    perform net.http_post($o$, $n$  insert into public.brain_daily_kicks(store_code, day, tries) values (p_store, (now() at time zone 'utc')::date, 2) on conflict (store_code, day) do update set tries = 2, tried_at = now();
  begin
    perform net.http_post($n$);

-- 2. The pages are not rebuilt in the middle of a store's own nightly run: its changes wait for the end of the run, 150 seconds at most.
--    A prepared copy that is about to lapse (a daily offer that ends, midnight) is rebuilt all the same.
select pg_temp.swap('public.public_snapshot_refresh_due()', $o$         or (r.last_error like 'statement limit:%' and$o$, $n$         or (r.released and now() < r.valid_until - interval '90 seconds' and exists (select 1 from public.brain_daily_kicks k where k.store_code = r.code and k.tried_at > now() - interval '150 seconds'
               and not exists (select 1 from public.brain_health h where h.store_code = r.code and h.trigger = 'schedule' and h.checked_at >= k.tried_at)))
         or (r.last_error like 'statement limit:%' and$n$);

-- 3. From 04:15 UTC (the last second try is over by 04:03) only this night counts: for the gate, for the message to the owner, and in the report.
--    The gate's line on prices keeps yesterday's reading for its own time, so one missed night stops no ads and closes nothing.
select pg_temp.swap('public.launch_lines_now(text, boolean, timestamptz)', $o$line := 'night'; ok := coalesce(h.ok, false); why := case when h.id is null then 'missing' when not h.ok then 'failed' end; return next;$o$,
  $n$line := 'night'; why := case when h.id is null or ((p_now at time zone 'UTC')::time >= time '04:15' and h.checked_at < ((p_now at time zone 'UTC')::date + time '03:00') at time zone 'UTC') then 'missing' when not h.ok then 'failed' end; ok := why is null; return next;$n$);
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $o$is judged from 05:00 UTC.$o$, $n$is judged from 04:15 UTC, after the second try.$n$);
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $o$::time >= time '05:00' and exists$o$, $n$::time >= time '04:15' and exists$n$);

select pg_temp.swap('public.store_state_report(text)', $o$'ok', n.ok, 'failed', n.failed)$o$, $n$'ok', n.ok, 'missed', (now() at time zone 'UTC')::time >= time '04:15' and n.checked_at < ((now() at time zone 'UTC')::date + time '03:00') at time zone 'UTC', 'failed', n.failed)$n$);

-- 4. Oman's set of a jump starter and a car vacuum: its first picture shows both pieces and all that comes with them (looked at, 31 Dec 2026).
update public.brain_listings set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('bundle_picture_ok', media->0->>'id'), updated_at = now()
 where store_code = 'om' and sku = 'OM050701WCR999' and extras->>'main_picture_ok' = media->0->>'id' and media->0->>'id' like '%951a218b-7787-561e-afdc-b029b8d87595%';
