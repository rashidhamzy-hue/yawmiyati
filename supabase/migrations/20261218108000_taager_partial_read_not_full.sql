-- A broken Taager read is never a full read (14 Dec 2026).
-- At 13:03 UTC on 14 Dec the Saudi read of 10:03 (stopped by a network error at page 34: 1,650 of about 4,320
-- products) was imported a second time with "full read" ticked. Every product it never reached then read as gone
-- from Taager's catalogue (`missing_from_catalogue`), and 177 Saudi products were hidden.
-- From now on the server decides: a batch counts as full only when its file reports no read errors and it holds
-- at least 90% of the products of the last completed full read of that store. The owner's tick cannot override it.

create or replace function public.taager_import_begin(p_store text, p_meta jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_country text := case p_store when 'sa' then 'SAU' when 'ae' then 'ARE' when 'om' then 'OMN' when 'eg' then 'EGY' when 'iq' then 'IRQ' end;
  v_errors jsonb := coalesce(p_meta->'errors', '[]'::jsonb);
  v_full boolean := coalesce((p_meta->>'is_full')::boolean, false);
  v_id uuid;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_country is null then raise exception 'invalid_market' using errcode = '22023'; end if;
  if coalesce(p_meta->>'country', '') <> v_country then raise exception 'file_is_for_another_country' using errcode = '22023'; end if;
  -- A read with errors stopped somewhere: it cannot say which products Taager no longer has.
  if jsonb_typeof(v_errors) = 'array' and jsonb_array_length(v_errors) > 0 then v_full := false; end if;
  insert into public.taager_sync_batches (market, country, source, source_version, started_at, finished_at,
    listing_count, detail_count, errors, is_full, imported_by)
  values (p_store, v_country, coalesce(p_meta->>'source', 'taager-merchant-sync'), nullif(p_meta->>'version', '')::int,
    nullif(p_meta->>'started_at', '')::timestamptz, nullif(p_meta->>'finished_at', '')::timestamptz,
    coalesce((p_meta->>'listing_count')::int, 0), coalesce((p_meta->>'detail_count')::int, 0),
    v_errors, v_full, auth.uid())
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.taager_import_finish(p_store text, p_batch uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_rows integer; v_last integer;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  select rows_received into v_last from public.taager_sync_batches
   where market = p_store and is_full and completed_at is not null and id <> p_batch
   order by completed_at desc limit 1;
  update public.taager_sync_batches set completed_at = clock_timestamp(), imported_at = clock_timestamp(),
    -- A "full" read far smaller than the last full one is a partial read.
    is_full = is_full and (v_last is null or rows_received >= v_last * 0.9)
   where id = p_batch and market = p_store and completed_at is null returning rows_received into v_rows;
  if v_rows is null then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  return public.taager_catalog_summary(p_store);
end $$;

-- Repair: every completed batch already stored that broke these rules is a partial read.
update public.taager_sync_batches b set is_full = false
 where b.is_full and b.completed_at is not null
   and (jsonb_array_length(coalesce(b.errors, '[]'::jsonb)) > 0
     or b.rows_received < 0.9 * coalesce((select p.rows_received from public.taager_sync_batches p
          where p.market = b.market and p.is_full and p.completed_at < b.completed_at
            and jsonb_array_length(coalesce(p.errors, '[]'::jsonb)) = 0
          order by p.completed_at desc limit 1), 0));
