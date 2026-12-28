-- Taager Sync v11 (owner, 28 Dec 2026; docs/handoff/TAAGER-BROWSER-SYNC.md): every category of every country, and what an unfinished read may do.
--   1. Categories: number, name, parent and which products are in each, with special ones (offers, White Friday, Gomla, bundles, seasonal) known by name.
--   2. A reading that is short, broken off or empty never replaces a good list or category: "not sure" keeps the old one, for at most 7 days.
--   3. The listing shows one discount only: it is compared with the sale and second-product prices we hold, and never becomes a price.
--   4. A product page read earlier than the file was closed keeps its own time.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

-- ------------------------------------------------------------------ 1. categories
create table public.taager_categories (
  market text not null references public.stores(code), id bigint not null check (id > 0), name text not null default '' check (length(name) <= 160), parent bigint,
  -- Products in it, once each. One row per category keeps this small: nothing is stored per product.
  skus text[] not null default '{}' check (cardinality(skus) <= 20000), state text not null check (state in ('read', 'everything', 'missing', 'unsure', 'failed')),
  pages integer not null default 0 check (pages between 0 and 1000), read_at timestamptz, checked_at timestamptz not null, stop jsonb,
  first_seen_at timestamptz not null default now(), primary key (market, id));
create table public.taager_reads (
  market text primary key references public.stores(code), read_at timestamptz not null, categories_found integer not null default 0, categories_complete boolean not null default false,
  summary jsonb not null default '{}'::jsonb check (jsonb_typeof(summary) = 'object'), fields jsonb not null default '{}'::jsonb check (jsonb_typeof(fields) = 'object'));
alter table public.taager_categories enable row level security;
alter table public.taager_reads enable row level security;
revoke all on public.taager_categories, public.taager_reads from public, anon, authenticated;
grant select on public.taager_categories, public.taager_reads to service_role;
comment on table public.taager_categories is 'Private. Taager''s own categories per country and the products in each. read_at: when skus was read; checked_at: the last try.';
comment on table public.taager_reads is 'Private. The last sync of each country: the result table and the names of the fields Taager sent (never a value).';

-- By name, never by number: Taager renumbers and adds.
create function public.taager_category_kind(p_name text) returns text language sql immutable set search_path = '' as $$
  select case
    when p_name ~* '(white|black|yellow)\s*friday|(الجمعة|جمعة)\s*(البيضاء|السوداء|الصفراء)|(وايت|بلاك)\s*فر[ا]?يدا?ي' then 'friday'
    when p_name ~* 'gomla|wholesale|جمل[ةه]' then 'gomla'
    when p_name ~* 'bundle|\mpacks?\M|\msets?\M|باندل|بندل|باقات|باقة|حزم|بكج|بكجات|مجموعات' then 'bundles'
    when p_name ~* 'ramadan|\meid\M|national day|mother.?s day|valentine|back to school|seasonal|\m(summer|winter)\M|رمضان|العيد|عيد |اليوم الوطني|عيد الأم|العودة (إلى|الى|للمدارس)|موسم|الصيف|صيفي|الشتاء|شتوي' then 'seasonal'
    when p_name ~* 'offers?\M|\msales?\M|\mdeals?\M|discount|clearance|عروض|عرض |تخفيض|خصوم|خصم|تصفي[ةه]' then 'offers'
  end
$$;
-- The special kinds a product is in: its category's own name, or the nearest named parent's. Only while the reading is fresh.
create function public.taager_category_signals(p_store text, p_now timestamptz default now()) returns table (sku text, kinds text[]) language sql stable security definer set search_path = '' as $$
  with recursive up as (select c.id, c.parent, public.taager_category_kind(c.name) as kind, 1 as n from public.taager_categories c where c.market = p_store and c.state in ('read', 'unsure') and c.read_at > p_now - interval '4 days' and c.skus <> '{}'
    union all select u.id, p.parent, public.taager_category_kind(p.name), u.n + 1 from up u join public.taager_categories p on (p.market, p.id) = (p_store, u.parent) where u.kind is null and u.n < 10)
  select s.sku, array_agg(distinct u.kind order by u.kind) from up u join public.taager_categories c on (c.market, c.id) = (p_store, u.id) cross join lateral unnest(c.skus) s(sku) where u.kind is not null group by s.sku
$$;
revoke all on function public.taager_category_signals(text, timestamptz) from public, anon, authenticated;
grant execute on function public.taager_category_signals(text, timestamptz) to service_role;

-- p_read: {read_at, found, complete, list: [{id, name, parent, state, complete, pages, stop, read_at, skus}], summary, fields}
create function public.taager_categories_import(p_store text, p_read jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_at timestamptz := least(nullif(p_read->>'read_at', '')::timestamptz, now()); v_new integer; v_kept integer; v_n integer;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_at is null or jsonb_typeof(p_read->'list') is distinct from 'array' or jsonb_array_length(p_read->'list') > 5000 then raise exception 'invalid_payload' using errcode = '22023'; end if;
  create temp table if not exists tc_in (id bigint primary key, name text, parent bigint, state text, complete boolean, pages integer, stop jsonb, at timestamptz, skus text[]) on commit drop;
  truncate tc_in;
  insert into tc_in select distinct on ((x->>'id')::bigint) (x->>'id')::bigint, left(regexp_replace(coalesce(x->>'name', ''), '\s+', ' ', 'g'), 160), case when x->>'parent' ~ '^[0-9]{1,9}$' and x->>'parent' <> x->>'id' then (x->>'parent')::bigint end,
      x->>'state', coalesce(x->'complete' = 'true'::jsonb, false), case when x->>'pages' ~ '^[0-9]{1,3}$' then (x->>'pages')::integer else 0 end, case when jsonb_typeof(x->'stop') = 'object' then x->'stop' end,
      least(coalesce(nullif(x->>'read_at', '')::timestamptz, v_at), now()),
      coalesce((select array_agg(distinct k.sku) from jsonb_array_elements_text(case when jsonb_typeof(x->'skus') = 'array' then x->'skus' else '[]'::jsonb end) k(sku) where k.sku ~ '^[A-Za-z0-9_-]{1,80}$'), '{}')
    from jsonb_array_elements(p_read->'list') x where x->>'id' ~ '^[1-9][0-9]{0,8}$' and x->>'state' in ('read', 'everything', 'missing', 'failed') order by (x->>'id')::bigint;
  select count(*) into v_new from tc_in i where not exists (select 1 from public.taager_categories c where (c.market, c.id) = (p_store, i.id));
  -- Good: read to its last page, and not less than half of what a reading of the last 7 days held.
  insert into public.taager_categories as c (market, id, name, parent, skus, state, pages, read_at, checked_at, stop)
  select p_store, i.id, i.name, i.parent, case when i.state = 'read' then i.skus else '{}' end, case when i.state = 'read' and not i.complete then 'unsure' else i.state end, i.pages, case when i.state = 'read' and i.complete then i.at end, i.at, i.stop from tc_in i
  on conflict (market, id) do update set name = case when excluded.name <> '' then excluded.name else c.name end, parent = coalesce(excluded.parent, c.parent), checked_at = excluded.checked_at, stop = excluded.stop,
    state = case when excluded.read_at is null and excluded.state in ('read', 'unsure', 'failed') then case when c.read_at is null then excluded.state else 'unsure' end
                 when cardinality(excluded.skus) * 2 < cardinality(c.skus) and cardinality(c.skus) >= 4 and c.read_at > excluded.checked_at - interval '7 days' then 'unsure' else excluded.state end,
    skus = case when excluded.read_at is null and c.read_at is not null then c.skus when cardinality(excluded.skus) * 2 < cardinality(c.skus) and cardinality(c.skus) >= 4 and c.read_at > excluded.checked_at - interval '7 days' then c.skus else excluded.skus end,
    pages = case when excluded.read_at is null and c.read_at is not null then c.pages else excluded.pages end,
    read_at = case when excluded.read_at is null then c.read_at when cardinality(excluded.skus) * 2 < cardinality(c.skus) and cardinality(c.skus) >= 4 and c.read_at > excluded.checked_at - interval '7 days' then c.read_at else excluded.read_at end
   where excluded.checked_at >= c.checked_at;
  select count(*), count(*) filter (where c.state = 'unsure') into v_n, v_kept from public.taager_categories c join tc_in i on (c.market, c.id) = (p_store, i.id);
  -- A category Taager no longer shows: forgotten only after a complete reading of the tree, and a week.
  if p_read->'complete' = 'true'::jsonb then delete from public.taager_categories c where c.market = p_store and c.checked_at < v_at - interval '7 days' and not exists (select 1 from tc_in i where i.id = c.id); end if;
  insert into public.taager_reads as r (market, read_at, categories_found, categories_complete, summary, fields)
  values (p_store, v_at, v_n, coalesce(p_read->'complete' = 'true'::jsonb, false), case when jsonb_typeof(p_read->'summary') = 'object' and length(p_read->>'summary') < 20000 then p_read->'summary' else '{}'::jsonb end,
          case when jsonb_typeof(p_read->'fields') = 'object' and length(p_read->>'fields') < 200000 then p_read->'fields' else '{}'::jsonb end)
  on conflict (market) do update set read_at = excluded.read_at, categories_found = excluded.categories_found, categories_complete = excluded.categories_complete, summary = excluded.summary,
    fields = case when excluded.fields = '{}'::jsonb then r.fields else excluded.fields end where excluded.read_at >= r.read_at;
  return jsonb_build_object('categories', v_n, 'new', v_new, 'not_sure', v_kept, 'special', (select count(*) from public.taager_categories c where c.market = p_store and public.taager_category_kind(c.name) is not null));
end $$;
revoke all on function public.taager_categories_import(text, jsonb) from public, anon;
grant execute on function public.taager_categories_import(text, jsonb) to authenticated;

-- ------------------------------------------------------------------ 2. lists: a short one never replaces a good one
alter table public.taager_list_reads drop constraint taager_list_reads_state_check, add constraint taager_list_reads_state_check check (state in ('read', 'empty', 'missing', 'failed', 'unsure')), add column stop jsonb;
comment on column public.taager_list_reads.stop is 'Why the reading ended: {reason, status, page}.';
select pg_temp.swap('public.taager_sections_import(text, jsonb)', 'v_lists integer := 0;', 'v_lists integer := 0; v_short boolean;');
select pg_temp.swap('public.taager_sections_import(text, jsonb)', $o$    if v->>'state' in ('read', 'empty', 'missing', 'failed') then$o$,
$n$    -- Less than half of a list read in the last 7 days, or marked so by the button: not sure, and the old one stays.
    v_short := coalesce(v->>'state' = 'unsure' or (v->>'state' in ('read', 'empty') and (select count(*) >= 4 and count(*) > 2 * jsonb_array_length(v->'skus') and max(coalesce(t.read_at, t.imported_at)) > now() - interval '7 days'
                  from public.taager_sections t where t.market = p_store and t.section = s)), false);
    if v_short then v := v || '{"state": "unsure", "complete": false}'::jsonb; end if;
    if v->>'state' in ('read', 'empty', 'missing', 'failed', 'unsure') then$n$);
select pg_temp.swap('public.taager_sections_import(text, jsonb)', 'insert into public.taager_list_reads as r (market, section, state, read_at, products, pages, complete, prices)', 'insert into public.taager_list_reads as r (market, section, state, read_at, products, pages, complete, prices, stop)');
select pg_temp.swap('public.taager_sections_import(text, jsonb)', $o$              case when jsonb_typeof(v->'prices') = 'object' then v->'prices' else '{}'::jsonb end)$o$,
$n$              case when jsonb_typeof(v->'prices') = 'object' then v->'prices' else '{}'::jsonb end, case when jsonb_typeof(v->'stop') = 'object' then v->'stop' end)$n$);
select pg_temp.swap('public.taager_sections_import(text, jsonb)', 'complete = excluded.complete, prices = excluded.prices', $n$complete = excluded.complete, stop = excluded.stop, prices = case when excluded.state = 'unsure' then r.prices else excluded.prices end$n$);
select pg_temp.swap('public.taager_sections_import(text, jsonb)', $o$    if jsonb_array_length(v->'skus') = 0 then$o$, $n$    if v_short or jsonb_array_length(v->'skus') = 0 then$n$);

-- ------------------------------------------------------------------ 3. the listing's one discount against what we hold
select pg_temp.swap('public.taager_list_check(text, timestamp with time zone)', $o$  select jsonb_build_object(
    'lists',$o$, $n$  , shown as materialized (select t.sku, t.listing->'financials'->>'discountType' as kind, public.taager_minor(t.listing->'financials'->'discountedPrice', d.digits) as price, t.sale, public.taager_discount(t.detail, 'second_placement', d.digits) as second
      from public.taager_catalog t cross join d where t.market = p_store and t.orderable and t.synced_at > p_now - interval '3 days' and t.listing->'financials'->>'discountType' in ('sale', 'second_placement') and jsonb_typeof(t.listing->'financials'->'discountedPrice') = 'number'),
  every_diff as (select * from diff
    union all select 'listing', 'no_sale_here', sku from shown where kind = 'sale' and sale is null
    union all select 'listing', 'no_second_price_here', sku from shown where kind = 'second_placement' and second is null
    union all select 'listing', 'other_price', sku from shown where price <> (case kind when 'sale' then sale else second end->>'price_minor')::bigint)
  select jsonb_build_object(
    'lists',$n$);
select pg_temp.swap('public.taager_list_check(text, timestamp with time zone)', 'as skus from diff group by 1, 2', 'as skus from every_diff group by 1, 2');

-- ------------------------------------------------------------------ 4. the deal list hears of the special categories; product pages keep their time
select pg_temp.swap('public.brain_deal_inputs(text)', $o$'lists', coalesce(li.lists, '{}'::jsonb)$o$, $n$'lists', coalesce(li.lists, '{}'::jsonb), 'special', coalesce(to_jsonb(cs.kinds), '[]'::jsonb)$n$);
select pg_temp.swap('public.brain_deal_inputs(text)', 'left join li on li.sku = b.sku', 'left join li on li.sku = b.sku left join public.taager_category_signals(p_store) cs on cs.sku = b.sku');
select pg_temp.swap('public.taager_import_rows(text, uuid, jsonb)', $o$case when jsonb_typeof(r->'detail') = 'object' then v_read end,$o$,
$n$case when jsonb_typeof(r->'detail') = 'object' then least(v_read, case when r->>'detail_at' ~ '^\d{4}-\d\d-\d\dT[0-9:.]+Z$' then (r->>'detail_at')::timestamptz end) end,$n$);
