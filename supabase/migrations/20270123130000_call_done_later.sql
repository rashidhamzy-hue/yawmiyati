-- A failed background call no longer counts once its work was done later (31 Dec 2026; docs/handoff/SECOND-TRY.md).
-- The night's health line "background_calls" counts every call that failed in 24 hours. So a store's cut-off first try made its good second try red, and
-- a call after a Taager sync that was cut off and then finished by itself made the next night red. Each call now says what it is for.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

create table public.scheduled_calls (
  id bigint primary key,
  store_code text not null references public.stores(code) on delete cascade,
  kind text not null check (kind in ('night', 'after_sync')),
  at timestamptz not null default now());
alter table public.scheduled_calls enable row level security;
revoke all on public.scheduled_calls from public, anon, authenticated, service_role;

create function public.scheduled_call_note(p_id bigint, p_store text, p_kind text) returns void language sql security definer set search_path = '' as $$
  delete from public.scheduled_calls where at < now() - interval '8 days';
  insert into public.scheduled_calls(id, store_code, kind) values (p_id, p_store, p_kind) on conflict (id) do update set store_code = excluded.store_code, kind = excluded.kind, at = now();
$$;
revoke all on function public.scheduled_call_note(bigint, text, text) from public, anon, authenticated, service_role;

-- True: this call failed, but its work is done. A night: the store has a health record from after the call. After a sync: every sync of the store that
-- had ended by then is worked through.
create function public.scheduled_call_done_later(p_id bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select case c.kind
      when 'night' then exists (select 1 from public.brain_health h where h.store_code = c.store_code and h.trigger = 'schedule' and h.checked_at >= c.at)
      else not exists (select 1 from public.taager_sync_batches b where b.market = c.store_code and b.completed_at <= c.at and (b.handled_at is null or b.after ? 'failed')) end
    from public.scheduled_calls c where c.id = p_id), false)
$$;
revoke all on function public.scheduled_call_done_later(bigint) from public, anon, authenticated, service_role;

create function pg_temp.noted(p_fn text, p_store text, p_kind text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); a text := 'perform net.http_post(url := v_url'; b text := 'timeout_milliseconds := 150000);';
begin
  if (length(v) - length(replace(v, a, ''))) / length(a) <> 1 or (length(v) - length(replace(v, b, ''))) / length(b) <> 1 then raise exception '% is not as expected', p_fn; end if;
  execute replace(replace(v, a, 'perform public.scheduled_call_note(net.http_post(url := v_url'), b, format('timeout_milliseconds := 150000), %s, %L);', p_store, p_kind));
end $$;
select pg_temp.noted('public.brain_daily_kick()', 'v_store', 'night');
select pg_temp.noted('public.brain_daily_rerun(text)', 'p_store', 'night');
select pg_temp.noted('public.taager_after_sync_tick(timestamptz)', $q$j->>'store'$q$, 'after_sync');

select pg_temp.swap('public.background_call_failures(integer)', $o$(where r.timed_out or r.error_msg is not null or r.status_code is null or r.status_code >= 400)$o$,
  $n$(where (r.timed_out or r.error_msg is not null or r.status_code is null or r.status_code >= 400) and not public.scheduled_call_done_later(r.id))$n$);
select pg_temp.swap('public.background_call_failures(integer)', $o$(x.timed_out or x.error_msg is not null or x.status_code is null or x.status_code >= 400)$o$,
  $n$(x.timed_out or x.error_msg is not null or x.status_code is null or x.status_code >= 400) and not public.scheduled_call_done_later(x.id)$n$);
select pg_temp.swap('public.background_call_failures(integer)', $o$(y.timed_out or y.error_msg is not null or y.status_code is null or y.status_code >= 400)$o$,
  $n$(y.timed_out or y.error_msg is not null or y.status_code is null or y.status_code >= 400) and not public.scheduled_call_done_later(y.id)$n$);

-- The two cut-off calls of 31 December, both for Saudi Arabia: the night at 03:20 and the work after the sync at 06:04 UTC.
insert into public.scheduled_calls(id, store_code, kind, at)
select r.id, 'sa', x.kind, x.at from (values (1487, 'night', timestamptz '2026-12-31 03:20:00+00'), (1513, 'after_sync', timestamptz '2026-12-31 06:04:00+00')) x(id, kind, at)
  join net._http_response r on r.id = x.id and r.timed_out and r.created between x.at and x.at + interval '5 minutes' on conflict do nothing;
