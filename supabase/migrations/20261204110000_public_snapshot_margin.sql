-- Session 7 follow-up, found on staging an hour after the snapshot went live: the scheduler ticks on the minute and a
-- snapshot's time limit usually falls a few seconds after a tick, so for up to a minute in every ten the snapshot was
-- past its limit and visitors got the slow live computation (correct, but the thing this work exists to avoid).
-- Now a snapshot is rebuilt when its limit would pass before the next tick could act (90 seconds ahead). A real
-- boundary (an offer ends, the day turns) is unchanged: the rebuild before it still carries that boundary as its limit,
-- and visitors get the live computation from the boundary until the next rebuild.
create or replace function public.public_snapshot_refresh_due()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '50s'
AS $$
declare r record; v_out jsonb := '[]'::jsonb; v_ids bigint[]; v_err text; v_failed boolean := false;
begin
  -- Only changes already committed now are counted as handled by this run; one committed while it works waits for the next.
  select array_agg(id) into v_ids from public.public_snapshot_changes;
  for r in select st.code, st.catalog_release_enabled as released, s.built_at, s.valid_until, s.products
             from public.stores st left join public.public_snapshot s on s.store_code = st.code order by st.code loop
    -- A store that is not visible keeps an empty snapshot; nothing to rebuild until it is switched on.
    continue when not r.released and r.products = 0 and r.built_at > '-infinity';
    if r.built_at is null or r.built_at = '-infinity' or now() >= r.valid_until - interval '90 seconds' or r.built_at < now() - interval '10 minutes'
       or v_ids is not null or not r.released then
      begin
        v_out := v_out || public.public_snapshot_refresh(r.code);
      exception when others then
        get stacked diagnostics v_err = message_text;
        update public.public_snapshot set last_error = left(v_err, 300), last_error_at = now() where store_code = r.code;
        v_out := v_out || jsonb_build_object('store', r.code, 'error', left(v_err, 300));
        v_failed := true;
      end;
    end if;
  end loop;
  if v_ids is not null and not v_failed then delete from public.public_snapshot_changes where id = any(v_ids); end if;
  return v_out;
end $$;
