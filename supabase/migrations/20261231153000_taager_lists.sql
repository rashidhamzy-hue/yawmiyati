-- Taager's six fixed lists (owner, 28 Dec 2026; docs/handoff/TAAGER-DEALS-2026-12-27.md, "Fixed lists"): limited time offers, quantity
-- discounts, cross-selling prices, new arrivals, best sellers, featured, for each country, read to their last page by sync v9.
--   1. How each list was read is written down (read, empty, no such page, failed). A page that a country does not have is no error.
--   2. After each sync every list is compared with the sale, quantity and second-product prices we hold; the differences are kept and
--      told in one line. A price a list shows is only compared: it never enters the catalogue, so the price of several pieces can never
--      become the price of one.
--   3. The deal list hears of the lists only while they were really read; offers and quantity discounts go first (brain/deal-list.ts).
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

create table public.taager_list_reads (
  market text not null references public.stores(code), section text not null check (section in ('best_seller', 'featured') or section ~ '^list:[a-z0-9_-]{1,60}$'),
  state text not null check (state in ('read', 'empty', 'missing', 'failed')), read_at timestamptz not null, products integer not null default 0 check (products between 0 and 5000),
  pages integer not null default 0 check (pages between 0 and 500), complete boolean not null default false,
  prices jsonb not null default '{}'::jsonb check (jsonb_typeof(prices) = 'object'), primary key (market, section));
create table public.taager_list_checks (market text primary key references public.stores(code), checked_at timestamptz not null, result jsonb not null check (jsonb_typeof(result) = 'object'));
alter table public.taager_list_reads enable row level security;
alter table public.taager_list_checks enable row level security;
revoke all on public.taager_list_reads, public.taager_list_checks from public, anon, authenticated;
grant select on public.taager_list_reads, public.taager_list_checks to service_role;
comment on table public.taager_list_reads is 'Private. How each of Taager''s lists was last read. prices: what the list showed, for comparing only; never a price of ours.';
comment on table public.taager_list_checks is 'Private. Where Taager''s lists differ from the sale, quantity and second-product prices we hold.';

-- ------------------------------------------------------------------ 1. the import
select pg_temp.swap('public.taager_sections_import(text, jsonb)', $o$    if jsonb_typeof(v->'skus') is distinct from 'array' or jsonb_array_length(v->'skus') > 1000 then raise exception 'invalid_payload' using errcode = '22023'; end if;$o$,
$n$    if jsonb_typeof(v->'skus') is distinct from 'array' or jsonb_array_length(v->'skus') > 5000 then raise exception 'invalid_payload' using errcode = '22023'; end if;
    -- How it was read (sync v9). An older file never replaces a newer reading.
    if v->>'state' in ('read', 'empty', 'missing', 'failed') then
      insert into public.taager_list_reads as r (market, section, state, read_at, products, pages, complete, prices)
      values (p_store, s, v->>'state', coalesce(nullif(v->>'read_at', '')::timestamptz, now()), jsonb_array_length(v->'skus'),
              least(500, greatest(0, case when jsonb_typeof(v->'pages') = 'number' then (v->>'pages')::numeric else 0 end))::integer, coalesce(v->'complete' = 'true'::jsonb, false),
              case when jsonb_typeof(v->'prices') = 'object' then v->'prices' else '{}'::jsonb end)
      on conflict (market, section) do update set state = excluded.state, read_at = excluded.read_at, products = excluded.products, pages = excluded.pages, complete = excluded.complete, prices = excluded.prices
       where excluded.read_at >= r.read_at;
    end if;$n$);

-- ------------------------------------------------------------------ 2. the comparison
-- skus: at most 20 of each kind, for the session that looks into it. Only an amount both sides show can differ.
create function public.taager_list_check(p_store text, p_now timestamptz default now()) returns jsonb language sql stable security definer set search_path = '' as $$
  with d as (select case when p_store in ('om', 'iq') then 3 else 2 end::smallint as digits),
  r as materialized (select * from public.taager_list_reads x where x.market = p_store and x.read_at > p_now - interval '3 days'),
  li as materialized (select s.section, s.sku, r.prices->s.sku as seen, t.sku is not null as known, t.financials, coalesce(t.orderable, false) as orderable,
           case when public.taager_sale_on(t.sale, r.read_at) then t.sale end as sale, public.taager_tiers(t.financials, d.digits) as tiers, public.taager_discount(t.detail, 'second_placement', d.digits) as second,
           public.taager_minor(t.financials->'price', d.digits) as one, d.digits
      from r cross join d join public.taager_sections s on (s.market, s.section) = (r.market, r.section) left join public.taager_catalog t on (t.market, t.sku) = (p_store, s.sku)
     where r.state = 'read' and r.section in ('list:offers', 'list:discount-on-quantities', 'list:second-in-placement')),
  held as (select t.sku, public.taager_sale_on(t.sale, p_now) as on_sale, public.taager_tiers(t.financials, d.digits) <> '[]'::jsonb as tiered, public.taager_discount(t.detail, 'second_placement', d.digits) is not null as second
      from public.taager_catalog t cross join d where t.market = p_store and t.orderable),
  diff as (
    select 'offers'::text as list, 'no_sale_here'::text as kind, sku from li where section = 'list:offers' and known and sale is null
    union all select 'offers', 'other_price', sku from li where section = 'list:offers' and sale is not null and jsonb_typeof(seen->'sale') = 'number' and public.taager_minor(seen->'sale', digits) <> (sale->>'price_minor')::bigint
    union all select 'offers', 'not_in_list', h.sku from held h where h.on_sale and exists (select 1 from r where r.section = 'list:offers' and (r.state = 'empty' or r.state = 'read') and r.complete) and not exists (select 1 from li where li.section = 'list:offers' and li.sku = h.sku)
    union all select 'quantity', 'no_quantity_price_here', sku from li where section = 'list:discount-on-quantities' and known and tiers = '[]'::jsonb
    union all select 'quantity', 'other_price', sku from li where section = 'list:discount-on-quantities' and exists (
        select 1 from jsonb_array_elements(case when jsonb_typeof(seen->'tiers') = 'array' then seen->'tiers' else '[]'::jsonb end) x join jsonb_array_elements(tiers) y on x->0 = y->'quantity' where public.taager_minor(x->1, digits) <> (y->>'price_minor')::bigint)
    union all select 'quantity', 'not_in_list', h.sku from held h where h.tiered and exists (select 1 from r where r.section = 'list:discount-on-quantities' and r.state in ('empty', 'read') and r.complete) and not exists (select 1 from li where li.section = 'list:discount-on-quantities' and li.sku = h.sku)
    -- The list shows the price of several pieces as if it were the price: said, never taken over.
    union all select 'quantity', 'shows_price_of_several', sku from li where section = 'list:discount-on-quantities' and jsonb_typeof(seen->'one') = 'number' and public.taager_minor(seen->'one', digits) <> one
        and exists (select 1 from jsonb_array_elements(tiers) y where (y->>'price_minor')::bigint = public.taager_minor(seen->'one', digits))
    union all select 'second', 'no_second_price_here', sku from li where section = 'list:second-in-placement' and known and second is null
    union all select 'second', 'other_price', sku from li where section = 'list:second-in-placement' and second is not null and jsonb_typeof(seen->'second') = 'number' and public.taager_minor(seen->'second', digits) <> (second->>'price_minor')::bigint
    union all select 'second', 'not_in_list', h.sku from held h where h.second and exists (select 1 from r where r.section = 'list:second-in-placement' and r.state in ('empty', 'read') and r.complete) and not exists (select 1 from li where li.section = 'list:second-in-placement' and li.sku = h.sku)
    union all select case section when 'list:offers' then 'offers' when 'list:discount-on-quantities' then 'quantity' else 'second' end, 'not_in_catalogue', sku from li where not known)
  select jsonb_build_object(
    'lists', coalesce((select jsonb_object_agg(section, jsonb_build_object('state', state, 'products', products, 'pages', pages, 'complete', complete)) from r), '{}'::jsonb),
    'diff', coalesce((select jsonb_object_agg(list, k) from (select list, jsonb_object_agg(kind, jsonb_build_object('n', n, 'skus', skus)) as k
              from (select list, kind, count(*) as n, to_jsonb((array_agg(sku order by sku))[1:20]) as skus from diff group by 1, 2) a group by list) b), '{}'::jsonb))
$$;
revoke all on function public.taager_list_check(text, timestamptz) from public, anon, authenticated;
grant execute on function public.taager_list_check(text, timestamptz) to service_role;

select pg_temp.swap('public.taager_after_sync_done(text, uuid, timestamptz)', $o$declare v_ids uuid[]; v jsonb; v_steps jsonb;$o$, $n$declare v_ids uuid[]; v jsonb; v_steps jsonb; v_lists jsonb;$n$);
select pg_temp.swap('public.taager_after_sync_done(text, uuid, timestamptz)', $o$  update public.taager_sync_batches set handled_at = p_now, lease_until = null, after = after || jsonb_build_object('report', v) where id = p_batch;$o$,
$n$  v_lists := public.taager_list_check(p_store, p_now);
  if v_lists->'lists' <> '{}'::jsonb then
    insert into public.taager_list_checks(market, checked_at, result) values (p_store, p_now, v_lists) on conflict (market) do update set checked_at = excluded.checked_at, result = excluded.result;
    -- The message carries counts only.
    v := v || jsonb_build_object('lists', jsonb_build_object(
      'state', (select jsonb_object_agg(x.key, x.value->'state') from jsonb_each(v_lists->'lists') x), 'products', (select jsonb_object_agg(x.key, x.value->'products') from jsonb_each(v_lists->'lists') x),
      'diff', coalesce((select jsonb_object_agg(l.key || ':' || k.key, k.value->'n') from jsonb_each(v_lists->'diff') l, jsonb_each(l.value) k), '{}'::jsonb)));
  end if;
  update public.taager_sync_batches set handled_at = p_now, lease_until = null, after = after || jsonb_build_object('report', v) where id = p_batch;$n$);

-- ------------------------------------------------------------------ 3. the deal list
-- A list counts only while its last reading brought it: an offers page that has become empty or is gone pushes nothing any more.
select pg_temp.swap('public.brain_deal_inputs(text)', $o$from public.taager_sections s where s.market = p_store group by s.sku)$o$,
$n$from public.taager_sections s where s.market = p_store
           and not exists (select 1 from public.taager_list_reads r where (r.market, r.section) = (s.market, s.section) and (r.state in ('empty', 'missing') or least(r.read_at, s.read_at) < now() - interval '4 days')) group by s.sku)$n$);
