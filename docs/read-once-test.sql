-- store_read_once answers exactly what the functions themselves answer, and leaves nothing behind. Rollback only.
-- The order of a list the function does not sort is not part of its answer, so lists are compared sorted, at every depth.
-- Saudi Arabia, the largest store, has two files of its own (read-once-sa-audit, read-once-sa-offers): asked one by one there, the seven
-- questions pass the two minutes the database API allows one request.
begin;
create function pg_temp.sorted(v jsonb) returns text language plpgsql as $$
begin
  if jsonb_typeof(v) = 'array' then return '[' || coalesce((select string_agg(x, ',' order by x collate "C") from (select pg_temp.sorted(e) as x from jsonb_array_elements(v) e) y), '') || ']'; end if;
  if jsonb_typeof(v) = 'object' and v::text like '%[%' then return '{' || coalesce((select string_agg(k || ':' || pg_temp.sorted(e), ',' order by k collate "C") from jsonb_each(v) as z(k, e)), '') || '}'; end if;
  return coalesce(v, 'null'::jsonb)::text;
end $$;
do $$
declare s text; q text; a jsonb; b jsonb;
  qs text[] := array['price_audit_input_core', 'brain_daily_offer_inputs', 'brain_deal_inputs', 'brain_bundle_inputs', 'brain_offer_inputs_core', 'brain_daily_offers_brief', 'store_check_core'];
begin
  foreach s in array array['ae', 'eg', 'om', 'iq'] loop
    a := public.store_read_once(s, qs);
    if (select count(*) from jsonb_object_keys(a)) <> cardinality(qs) then raise exception 'READ ONCE FAILED: % answers for %', (select count(*) from jsonb_object_keys(a)), s; end if;
    if public.snapshot_building(s) then raise exception 'READ ONCE FAILED: % still builds', s; end if;
    foreach q in array qs loop
      execute format('select public.%I($1)', q) into b using s;
      if a->q is distinct from coalesce(b, 'null'::jsonb) and pg_temp.sorted(a->q) is distinct from pg_temp.sorted(b) then raise exception 'READ ONCE FAILED: % answers % differently', s, q; end if;
    end loop;
  end loop;
  if exists (select 1 from public.snapshot_work_costs) or exists (select 1 from public.snapshot_work_offers) or exists (select 1 from public.snapshot_work_state) then raise exception 'READ ONCE FAILED: rows left behind'; end if;
  if pg_temp.sorted('{"a":[2,1]}') <> pg_temp.sorted('{"a":[1,2]}') or pg_temp.sorted('{"a":[2,1]}') = pg_temp.sorted('{"a":[2,3]}') then raise exception 'READ ONCE FAILED: the comparison itself'; end if;
  begin perform public.store_read_once('sa', array['pg_sleep']); raise exception 'READ ONCE FAILED: any function can be asked'; exception when invalid_parameter_value then null; end;
  begin perform public.store_read_once('xx', array['store_check_core']); raise exception 'READ ONCE FAILED: any store'; exception when invalid_parameter_value then null; end;
  if has_function_privilege('anon', 'public.store_read_once(text, text[])', 'execute') or has_function_privilege('authenticated', 'public.store_read_once(text, text[])', 'execute') then raise exception 'READ ONCE FAILED: a visitor may ask'; end if;
end $$;
rollback;
