-- Takes 20270123120000_second_try.sql back. The confirmed picture of Oman's set stays: it is a fact about the picture.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

select pg_temp.swap('public.store_state_report(text)', $n$'ok', n.ok, 'missed', (now() at time zone 'UTC')::time >= time '04:15' and n.checked_at < ((now() at time zone 'UTC')::date + time '03:00') at time zone 'UTC', 'failed', n.failed)$n$, $o$'ok', n.ok, 'failed', n.failed)$o$);
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $n$::time >= time '04:15' and exists$n$, $o$::time >= time '05:00' and exists$o$);
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $n$is judged from 04:15 UTC, after the second try.$n$, $o$is judged from 05:00 UTC.$o$);
select pg_temp.swap('public.launch_lines_now(text, boolean, timestamptz)', $n$line := 'night'; why := case when h.id is null or ((p_now at time zone 'UTC')::time >= time '04:15' and h.checked_at < ((p_now at time zone 'UTC')::date + time '03:00') at time zone 'UTC') then 'missing' when not h.ok then 'failed' end; ok := why is null; return next;$n$, $o$line := 'night'; ok := coalesce(h.ok, false); why := case when h.id is null then 'missing' when not h.ok then 'failed' end; return next;$o$);
select pg_temp.swap('public.public_snapshot_refresh_due()', $n$         or (r.released and now() < r.valid_until - interval '90 seconds' and exists (select 1 from public.brain_daily_kicks k where k.store_code = r.code and k.tried_at > now() - interval '150 seconds'
               and not exists (select 1 from public.brain_health h where h.store_code = r.code and h.trigger = 'schedule' and h.checked_at >= k.tried_at)))
         or (r.last_error like 'statement limit:%' and$n$, $o$         or (r.last_error like 'statement limit:%' and$o$);
select pg_temp.swap('public.brain_daily_rerun(text)', $n$  insert into public.brain_daily_kicks(store_code, day, tries) values (p_store, (now() at time zone 'utc')::date, 2) on conflict (store_code, day) do update set tries = 2, tried_at = now();
  begin
    perform net.http_post($n$, $o$  begin
    perform net.http_post($o$);
select pg_temp.swap('public.brain_daily_next_store(date)', $n$  if v is null then
    select k.store_code into v from public.brain_daily_kicks k join public.brain_settings bs on bs.store_code = k.store_code and bs.daily_loop_enabled
     where k.day = p_day and k.tries = 1 and k.tried_at < now() - interval '8 minutes'
       and not coalesce((select h.ok from public.brain_health h where h.store_code = k.store_code and h.trigger = 'schedule' and h.checked_at >= k.tried_at order by h.checked_at desc limit 1), false)
     order by k.tried_at limit 1 for update of k skip locked;
    if v is not null then update public.brain_daily_kicks set tries = 2, tried_at = now() where store_code = v and day = p_day; end if;
    return v;
  end if;
  if v is not null then insert into$n$, $o$  if v is not null then insert into$o$);
alter table public.brain_daily_kicks drop column tries, drop column tried_at;
