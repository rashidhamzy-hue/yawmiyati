-- store_read_once for Saudi Arabia, the largest store: the same answers as the functions themselves (see read-once-test.sql). Rollback only.
begin;
create function pg_temp.sorted(v jsonb) returns text language plpgsql as $$
begin
  if jsonb_typeof(v) = 'array' then return '[' || coalesce((select string_agg(x, ',' order by x collate "C") from (select pg_temp.sorted(e) as x from jsonb_array_elements(v) e) y), '') || ']'; end if;
  if jsonb_typeof(v) = 'object' and v::text like '%[%' then return '{' || coalesce((select string_agg(k || ':' || pg_temp.sorted(e), ',' order by k collate "C") from jsonb_each(v) as z(k, e)), '') || '}'; end if;
  return coalesce(v, 'null'::jsonb)::text;
end $$;
do $$
declare q text; a jsonb; b jsonb; qs text[] := array['brain_daily_offer_inputs', 'brain_deal_inputs', 'brain_bundle_inputs', 'brain_offer_inputs_core'];
begin
  a := public.store_read_once('sa', qs);
  if (select count(*) from jsonb_object_keys(a)) <> cardinality(qs) or public.snapshot_building('sa') then raise exception 'READ ONCE FAILED: sa'; end if;
  foreach q in array qs loop
    execute format('select public.%I($1)', q) into b using 'sa';
    if a->q is distinct from coalesce(b, 'null'::jsonb) and pg_temp.sorted(a->q) is distinct from pg_temp.sorted(b) then raise exception 'READ ONCE FAILED: sa answers % differently', q; end if;
  end loop;
end $$;
rollback;
