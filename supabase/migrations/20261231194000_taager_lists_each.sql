-- Taager's lists, one by one (owner, 29 Dec 2026). The Saudi quantity list holds 2,930 products; the table still allowed places 1 to 1000, so the
-- insert failed, and with it all six Saudi lists. The sync said "complete" all the same.
--   1. A place in a list goes to 5,000, the size the import accepts. The deal list had the same old limit and goes with it.
--   2. Each list is stored on its own: one that fails says "failed: why" and the others are stored. A stored list is never replaced by an older
--      reading, also when one of the two has no reading time.
--   3. What was not stored is known here: the button's own table names the lists it sent (taager_reads), and the owner page notes any other part it
--      could not store. "In sync with Taager" then says no, and the message after the sync says it in one line.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

-- ------------------------------------------------------------------ 1. the limit
alter table public.taager_sections drop constraint taager_sections_rank_check;
alter table public.taager_sections add constraint taager_sections_rank_check check (rank between 1 and 5000);
select pg_temp.swap('public.brain_deals_save(text, jsonb)', 'jsonb_array_length(p_rows) > 1000', 'jsonb_array_length(p_rows) > 5000');

-- ------------------------------------------------------------------ 2. each list on its own
select pg_temp.swap('public.taager_sections_import(text, jsonb)', $o$    if jsonb_typeof(v->'skus') is distinct from 'array' or$o$, $n$    begin
    if jsonb_typeof(v->'skus') is distinct from 'array' or$n$);
select pg_temp.swap('public.taager_sections_import(text, jsonb)', $o$    v_out := v_out || jsonb_build_object(s, n);
$o$, $n$    v_out := v_out || jsonb_build_object(s, n);
    -- Only this list is undone; the ones before and after it stay.
    exception when others then v_out := v_out || jsonb_build_object(s, 'failed: ' || left(sqlerrm, 160)); end;
$n$);
select pg_temp.swap('public.taager_sections_import(text, jsonb)',
  $o$    if nullif(v->>'read_at', '')::timestamptz < (select max(t.read_at) from public.taager_sections t where t.market = p_store and t.section = s) then$o$,
  $n$    if coalesce(nullif(v->>'read_at', '')::timestamptz, now()) < (select max(coalesce(t.read_at, t.imported_at)) from public.taager_sections t where t.market = p_store and t.section = s) then$n$);
-- The comparison with our prices is out of date from here: the next check makes it again (the work after a sync does so at once).
select pg_temp.swap('public.taager_sections_import(text, jsonb)', $o$  return v_out;$o$, $n$  insert into public.taager_list_checks(market, checked_at, result) values (p_store, '-infinity', '{}'::jsonb) on conflict (market) do update set checked_at = '-infinity';
  return v_out;$n$);
select pg_temp.swap('public.taager_sync_check(text, timestamptz)', $o$jsonb := public.taager_in_sync(p_store, p_now);
begin
$o$, $n$jsonb;
begin
  if exists (select 1 from public.taager_list_checks c where c.market = p_store and c.checked_at = '-infinity') then
    update public.taager_list_checks set checked_at = p_now, result = public.taager_list_check(p_store, p_now) where market = p_store;
  end if;
  v := public.taager_in_sync(p_store, p_now);
$n$);

-- ------------------------------------------------------------------ 3. what was not stored
-- The owner page: {"list:offers": true, "categories": false}. true = stored now, false = not stored. Kept with the store's last sync.
create function public.taager_sync_parts(p_store text, p_parts jsonb) returns integer language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v jsonb;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_parts) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_parts)) > 40
     or exists (select 1 from jsonb_each(p_parts) x where x.key !~ '^(best_seller|featured|categories|pages|places|list:[a-z0-9_-]{1,60})$' or jsonb_typeof(x.value) <> 'boolean') then raise exception 'invalid_payload' using errcode = '22023'; end if;
  select b.id, coalesce(b.after->'not_stored', '{}'::jsonb) into v_id, v from public.taager_sync_batches b where b.market = p_store and b.completed_at is not null order by b.completed_at desc limit 1 for update;
  if v_id is null then return 0; end if;
  select coalesce(jsonb_object_agg(q.key, true), '{}'::jsonb) into v from (
    select x.key from jsonb_each(v) x where p_parts->x.key is distinct from 'true'::jsonb union select x.key from jsonb_each(p_parts) x where x.value = 'false'::jsonb) q;
  update public.taager_sync_batches set after = case when v = '{}'::jsonb then after - 'not_stored' else after || jsonb_build_object('not_stored', v) end where id = v_id;
  return (select count(*)::integer from jsonb_object_keys(v));
end $$;
revoke all on function public.taager_sync_parts(text, jsonb) from public, anon;
grant execute on function public.taager_sync_parts(text, jsonb) to authenticated, service_role;

-- Every part of the last sync that is not here: noted by the page, or a list the button read of which no reading arrived.
create function public.taager_not_stored(p_store text) returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(q.k order by q.k), '{}') from (
    select x.key as k from (select b.after from public.taager_sync_batches b where b.market = p_store and b.completed_at is not null order by b.completed_at desc limit 1) b, jsonb_each(coalesce(b.after->'not_stored', '{}'::jsonb)) x
    union
    select x.key from public.taager_reads r, jsonb_each_text(case when jsonb_typeof(r.summary->'lists') = 'object' then r.summary->'lists' else '{}'::jsonb end) x
     where r.market = p_store and x.value not in ('not read', 'not sure') and not exists (select 1 from public.taager_list_reads l where (l.market, l.section) = (p_store, x.key) and l.read_at > r.read_at - interval '12 hours')) q
$$;
revoke all on function public.taager_not_stored(text) from public, anon, authenticated;
grant execute on function public.taager_not_stored(text) to service_role;
select pg_temp.swap('public.taager_in_sync(text, timestamptz)', $o$    union all select 'lists', v_lists where v_lists > 0)$o$, $n$    union all select 'lists', v_lists where v_lists > 0
    union all select 'not_stored', cardinality(public.taager_not_stored(p_store)))$n$);
select pg_temp.swap('public.taager_in_sync(text, timestamptz)', $o$  return v || jsonb_build_object('ok', v->'why' = '{}'::jsonb);$o$,
  $n$  if v->'why' ? 'not_stored' then v := v || jsonb_build_object('parts', to_jsonb(public.taager_not_stored(p_store))); end if;
  return v || jsonb_build_object('ok', v->'why' = '{}'::jsonb);$n$);

do $$ begin
  if (select pg_get_constraintdef(oid) from pg_constraint where conname = 'taager_sections_rank_check') not like '%5000%' then raise exception 'limit'; end if;
end $$;
