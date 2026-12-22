-- Session 19 (22 Dec 2026): a slow moment no longer throws every store's rebuild away.
-- The minute job rebuilt all due stores in one statement. On 22 Dec (07:23-09:33 and from 09:49 UTC) the busy server needed
-- more than the two-minute statement limit for all five, so nothing was saved and the next run started over at once: the job
-- went from 5% of every hour to 60-92% and kept the server busy by itself. Now:
--   1. a run starts no further store after 15 seconds; the oldest snapshots go first and the rest wait for the next minute;
--   2. a store whose rebuild hits the statement limit is noted, what was finished is kept, and it rests three minutes;
--   3. a change recorded for every store is kept only for the stores that still have to be rebuilt.
create or replace function public.public_snapshot_refresh_due() returns jsonb
language plpgsql security definer set search_path = '' set statement_timeout to '50s' as $$
declare
  r record; v_out jsonb := '[]'::jsonb; v_ids bigint[]; v_err text; v_open text[] := '{}';
  v_t0 timestamptz := clock_timestamp(); v_worked boolean := false; v_stop boolean := false;
  v_budget interval := make_interval(secs => coalesce(nullif(current_setting('yawmiyati.snapshot_budget_s', true), '')::numeric, 15)::double precision);
begin
  -- Only changes already committed now are counted as handled by this run; one committed while it works waits for the next.
  select array_agg(id) into v_ids from public.public_snapshot_changes;
  for r in select st.code, st.catalog_release_enabled as released, s.built_at, s.valid_until, s.products, s.last_error, s.last_error_at
             from public.stores st left join public.public_snapshot s on s.store_code = st.code
            order by s.built_at nulls first, st.code loop
    -- A store that is not visible keeps an empty snapshot; nothing to rebuild until it is switched on.
    continue when not r.released and r.products = 0 and r.built_at > '-infinity';
    if r.built_at is null or r.built_at = '-infinity' or now() >= r.valid_until - interval '90 seconds' or r.built_at < now() - interval '10 minutes'
       or exists (select 1 from public.public_snapshot_changes c where c.id = any(v_ids) and (c.store_code is null or c.store_code = r.code))
       or not r.released then
      if v_stop or (v_worked and clock_timestamp() - v_t0 >= v_budget)
         or (r.last_error like 'statement limit:%' and r.last_error_at > now() - interval '3 minutes') then
        v_open := v_open || r.code;
        v_out := v_out || jsonb_build_object('store', r.code, 'waits', true);
        continue;
      end if;
      v_worked := true;
      begin
        v_out := v_out || public.public_snapshot_refresh(r.code);
      exception
        when query_canceled then
          -- The limit counts for the whole run and has now been used: keep what is done and start nothing else.
          v_stop := true;
          update public.public_snapshot set last_error = 'statement limit: the rebuild took too long', last_error_at = now() where store_code = r.code;
          v_out := v_out || jsonb_build_object('store', r.code, 'error', 'statement limit');
          v_open := v_open || r.code;
        when others then
          get stacked diagnostics v_err = message_text;
          update public.public_snapshot set last_error = left(v_err, 300), last_error_at = now() where store_code = r.code;
          v_out := v_out || jsonb_build_object('store', r.code, 'error', left(v_err, 300));
          v_open := v_open || r.code;
      end;
    end if;
  end loop;
  if v_ids is not null then
    insert into public.public_snapshot_changes(at, soft, store_code)
    select c.at, c.soft, o.code from public.public_snapshot_changes c cross join unnest(v_open) as o(code)
     where c.id = any(v_ids) and c.store_code is null;
    delete from public.public_snapshot_changes c
     where c.id = any(v_ids) and (c.store_code is null or not (c.store_code = any(v_open)));
  end if;
  return v_out;
end $$;
