-- Two kinds of comparison, kept apart (session M2, 1 Jan 2027; docs/handoff/SESSION-M2.md).
--   Real shops: `market_price_evidence`, with link, date and how sure the match is. They alone decide PASS or FAIL, and an ad needs a PASS.
--   Similar stores: `similar_store_prices`. Many sell the same suppliers' products, so they never change a PASS or a FAIL.
-- A comparison older than `price_rules.compare_days` counts no more. The rows, and the limit for similar stores, come in through /admin
-- (owner_comparisons_import): they are not in this public repository.       Undo: docs/handoff/undo/two-comparisons-undo.sql.
create table public.price_rules (
  store_code text primary key references public.stores(code),
  real_shop_above_bps integer not null default 1500 check (real_shop_above_bps between 0 and 10000),
  similar_store_above_bps integer check (similar_store_above_bps between 0 and 10000),
  compare_days integer not null default 30 check (compare_days between 1 and 90), set_at timestamptz not null default now()
);
comment on column public.price_rules.similar_store_above_bps is 'Null: the store does not follow similar stores.';
insert into public.price_rules(store_code) select s.code from public.stores s;

create table public.similar_stores (host text primary key check (host ~ '^[a-z0-9.-]+$'), name text not null);
insert into public.similar_stores(host, name) values ('souqwaffar.com', 'Souq Waffar'), ('hayak.store', 'Hayak'), ('assisnal.com', 'Assisnal'), ('yousrystore.com', 'Yousry'), ('souq-riyad.com', 'Souq Riyad'),
  ('darikostore.com', 'Dariko'), ('souqzeen.com', 'Souq Zeen'), ('akuiraq.com', 'Aku Iraq'), ('iraqshop.online', 'Iraq Shop');

create table public.similar_store_prices (
  store_code text not null references public.stores(code), sku text not null check (length(sku) between 1 and 120), url text not null check (url ~ '^https?://' and length(url) <= 600),
  shop text not null check (length(shop) between 1 and 80), price_minor bigint not null check (price_minor > 0),
  delivery_minor bigint not null check (delivery_minor >= 0), match text not null default 'yes' check (match = 'yes'), checked_on date not null, added_at timestamptz not null default now(),
  primary key (store_code, sku, url)
);
comment on column public.similar_store_prices.delivery_minor is 'As the store states it, 0 when it says free. A row whose delivery is not stated is never saved.';

-- What the two comparisons say about each product today. `last`: never featured, never first, never in an ad. `flagged`: the mark was set here, so it is taken back here.
create table public.product_standing (
  store_code text not null references public.stores(code), listing_id uuid not null, real_shop text check (real_shop in ('pass', 'fail')), similar_store text check (similar_store in ('within', 'above')),
  last boolean not null default false, flagged boolean not null default false, primary key (store_code, listing_id)
);
alter table public.price_rules enable row level security; alter table public.similar_stores enable row level security; alter table public.similar_store_prices enable row level security; alter table public.product_standing enable row level security;
revoke all on public.price_rules, public.similar_stores, public.similar_store_prices, public.product_standing from public, anon, authenticated;
create trigger public_snapshot_mark_upd after update on public.product_standing referencing old table as old_rows new table as new_rows for each statement execute function public.public_snapshot_mark('store_code');
create trigger public_snapshot_mark_ins after insert on public.product_standing referencing new table as new_rows for each statement execute function public.public_snapshot_mark('store_code');

create function public.similar_store_url(p_url text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.similar_stores s, (select lower(split_part(split_part(split_part(p_url, '://', 2), '/', 1), ':', 1)) as host) u where u.host = s.host or u.host like '%.' || s.host) $$;

-- The cheapest identical item at a real shop, as the shop states it: a delivery it does not state is counted as nothing, the strict side.
-- The same rows as usableEvidence and marketReference (_shared/brain/economics.ts); src/test/two-comparisons.test.ts holds them together.
create function public.real_shop_doors(p_store text) returns table(sku text, total_minor bigint, url text, seen_at timestamptz) language sql stable security definer set search_path = '' as $$
  with fresh as (
    select e.* from public.market_price_evidence e join public.price_rules r on r.store_code = p_store
     where e.store_code = p_store and e.seen_at > now() - make_interval(days => r.compare_days) and not public.similar_store_url(e.url) and e.source <> 'taager_reseller'
  ), hand as (select f.sku, max(f.seen_at) as at from fresh f where f.source = 'owner' group by f.sku),
  ok as (
    select f.sku, f.url, f.seen_at, f.price_minor + coalesce(f.delivery_minor, 0) as total from fresh f left join hand h on h.sku = f.sku
      left join public.stores s on s.code = p_store left join public.taager_catalog t on (t.market, t.sku) = (p_store, f.sku)
     where f.match = 'exact' and (h.at is null or f.seen_at > h.at - interval '1 day')
       and ((f.credible and f.confidence >= 0.6) or (f.confidence >= 0.4 and f.price_minor >= public.taager_minor(t.financials->'originalPrice', s.minor_digits)))
  ), mid as (select o.sku, count(*) as n, round(percentile_cont(0.5) within group (order by o.total)) as m from ok o group by o.sku)
  select distinct on (o.sku) o.sku, o.total, o.url, o.seen_at from ok o join mid on mid.sku = o.sku
   where mid.n < 3 or o.total between mid.m * 0.4 and mid.m * 3 order by o.sku, o.total, o.url $$;

create function public.similar_store_doors(p_store text) returns table(sku text, door_minor bigint, shop text, url text, checked_on date) language sql stable security definer set search_path = '' as $$
  select distinct on (p.sku) p.sku, p.price_minor + p.delivery_minor, p.shop, p.url, p.checked_on from public.similar_store_prices p join public.price_rules r on r.store_code = p_store
   where p.store_code = p_store and p.checked_on > (now() - make_interval(days => r.compare_days))::date order by p.sku, p.price_minor + p.delivery_minor, p.url $$;

-- The marks set by the market check of 28 December go on as marks of this table.
insert into public.product_standing(store_code, listing_id, last, flagged)
select b.store_code, b.listing_id, v.dear, v.flagged_by_us from public.store_market_verdicts v join public.brain_listings b on (b.store_code, b.taager_product_id) = (v.store_code, v.product_id) where v.dear or v.flagged_by_us;

create or replace function public.store_market_apply(p_store text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_flag integer; v_back integer; v_out jsonb;
begin
  with f as (select c.delivery_fee_minor as fee, r.*, (select o.price_minor from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' limit 1) as free_from
               from public.store_commerce_facts c join public.price_rules r on r.store_code = c.store_code where c.store_code = p_store),
  x as (
    select b.listing_id, case when d.total_minor is null then null when g.door * 10000 <= d.total_minor * (10000 + f.real_shop_above_bps) then 'pass' else 'fail' end as real_shop,
           case when s.door_minor is null or f.similar_store_above_bps is null then null when g.door * 10000 <= s.door_minor * (10000 + f.similar_store_above_bps) then 'within' else 'above' end as similar_store,
           -- A look-alike at a real shop, looked at by hand: it warns only where the item itself was not found.
           exists (select 1 from public.store_market_verdicts v where (v.store_code, v.product_id) = (p_store, b.taager_product_id) and v.match = 'similar' and v.verdict = 'too_dear' and v.checked_on > (now() - make_interval(days => f.compare_days))::date
             and not coalesce(case when v.shop_delivery_minor is not null then g.door * 10 <= (v.shop_price_minor + v.shop_delivery_minor) * 13 else b.price_minor * 10 <= v.shop_price_minor * 13 end, false)) as look_alike,
           public.smart_pricing_on(p_store) and b.pricing->'smart'->>'weak' is not null as weak
      from public.brain_listings b cross join f cross join lateral (select b.price_minor + case when b.price_minor >= f.free_from then 0 else f.fee end as door) g
      left join public.real_shop_doors(p_store) d on d.sku = b.sku left join public.similar_store_doors(p_store) s on s.sku = b.sku where b.store_code = p_store
  ), y as (select x.listing_id, x.real_shop, x.similar_store, coalesce(x.real_shop = 'fail', x.look_alike) or coalesce(x.similar_store = 'above', false) or x.weak as last from x)
  insert into public.product_standing as p (store_code, listing_id, real_shop, similar_store, last)
  select p_store, y.listing_id, y.real_shop, y.similar_store, y.last from y
   where y.real_shop is not null or y.similar_store is not null or y.last or exists (select 1 from public.product_standing h where (h.store_code, h.listing_id) = (p_store, y.listing_id))
  on conflict (store_code, listing_id) do update set real_shop = excluded.real_shop, similar_store = excluded.similar_store, last = excluded.last
   where (p.real_shop, p.similar_store, p.last) is distinct from (excluded.real_shop, excluded.similar_store, excluded.last);
  -- Only a mark this step set is ever taken away by it.
  with y as (update public.brain_listings b set not_featured = true, updated_at = now() from public.product_standing p
              where p.store_code = p_store and p.last and (b.store_code, b.listing_id) = (p_store, p.listing_id) and not coalesce(b.not_featured, false) returning b.listing_id)
  update public.product_standing p set flagged = true from y where (p.store_code, p.listing_id) = (p_store, y.listing_id);
  get diagnostics v_flag = row_count;
  with y as (update public.brain_listings b set not_featured = false, updated_at = now() from public.product_standing p
              where p.store_code = p_store and not p.last and p.flagged and (b.store_code, b.listing_id) = (p_store, p.listing_id) and b.not_featured returning b.listing_id)
  update public.product_standing p set flagged = false from y where (p.store_code, p.listing_id) = (p_store, y.listing_id);
  get diagnostics v_back = row_count;
  select jsonb_build_object('too_dear', count(*) filter (where p.last), 'newly_marked', v_flag, 'back_to_normal', v_back, 'pass', count(*) filter (where p.real_shop = 'pass'), 'fail', count(*) filter (where p.real_shop = 'fail'),
    'similar_within', count(*) filter (where p.similar_store = 'within'), 'similar_above', count(*) filter (where p.similar_store = 'above')) into v_out from public.product_standing p where p.store_code = p_store;
  return v_out;
end $$;

-- ---- the owner's file of comparisons ----
-- {"rules": {"sa": {"similar_above_percent": n}}, "real": [{store, sku, shop, url, price, delivery, sure, date}], "similar": [{store, sku, shop, url, price, delivery, same, date}]}
-- Prices in the country's own money. p_save false only counts. Nothing is half saved: one broken row stops the whole file.
create function public.owner_comparisons_import(p_file jsonb, p_save boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; v_digits integer; v_ours bigint; v_price bigint; v_delivery bigint; v_date date; v_kind text; n_real integer := 0; n_similar integer := 0; n_unknown integer := 0; n_unsure integer := 0; n_fee integer := 0; n_wrong integer := 0; n_old integer := 0; n_rules integer := 0;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_file) is distinct from 'object' or coalesce(jsonb_typeof(p_file->'real'), 'array') <> 'array' or coalesce(jsonb_typeof(p_file->'similar'), 'array') <> 'array' or coalesce(jsonb_typeof(p_file->'rules'), 'object') <> 'object'
     or coalesce(jsonb_array_length(p_file->'real'), 0) + coalesce(jsonb_array_length(p_file->'similar'), 0) > 3000 then raise exception 'not_a_comparison_file' using errcode = '22023'; end if;
  for r in select k.key as store, k.value as v from jsonb_each(coalesce(p_file->'rules', '{}'::jsonb)) k loop
    if not exists (select 1 from public.price_rules x where x.store_code = r.store) or coalesce(r.v->>'similar_above_percent', '') !~ '^\d{1,2}(\.\d)?$' then raise exception 'wrong_rule: %', r.store using errcode = '22023'; end if;
    if p_save then update public.price_rules set similar_store_above_bps = ((r.v->>'similar_above_percent')::numeric * 100)::integer, set_at = now() where store_code = r.store; end if;
    n_rules := n_rules + 1;
  end loop;
  for r in select 'real' as kind, x.v, x.n from jsonb_array_elements(coalesce(p_file->'real', '[]'::jsonb)) with ordinality x(v, n) union all select 'similar', x.v, x.n from jsonb_array_elements(coalesce(p_file->'similar', '[]'::jsonb)) with ordinality x(v, n) loop
    v_kind := r.kind || ' row ' || r.n;
    select s.minor_digits into v_digits from public.stores s where s.code = r.v->>'store';
    if v_digits is null or coalesce(r.v->>'url', '') !~ '^https?://[^ ]+$' or length(r.v->>'url') > 600 or length(coalesce(r.v->>'shop', '')) not between 1 and 80 or coalesce(r.v->>'price', '') !~ '^\d{1,9}(\.\d{1,3})?$' or (r.v->>'price')::numeric <= 0
       or coalesce(r.v->>'delivery', '0') !~ '^\d{1,7}(\.\d{1,3})?$' or coalesce(r.v->>'date', '') !~ '^\d{4}-\d\d-\d\d$' then raise exception 'wrong_row: %', v_kind using errcode = '22023'; end if;
    v_price := round((r.v->>'price')::numeric * power(10, v_digits)); v_delivery := round((r.v->>'delivery')::numeric * power(10, v_digits)); v_date := (r.v->>'date')::date;
    if v_date > current_date + 1 then raise exception 'wrong_row: %', v_kind using errcode = '22023'; end if;
    select b.price_minor into v_ours from public.brain_listings b where b.store_code = r.v->>'store' and b.sku = r.v->>'sku' order by b.price_minor limit 1;
    if v_ours is null then n_unknown := n_unknown + 1; continue; end if;
    if v_date <= current_date - (select x.compare_days from public.price_rules x where x.store_code = r.v->>'store') then n_old := n_old + 1; continue; end if;
    if r.kind = 'real' then
      if public.similar_store_url(r.v->>'url') then raise exception 'similar_store_among_real_shops: %', v_kind using errcode = '22023'; end if;
      if coalesce(r.v->>'sure', '') not in ('high', 'medium') then n_unsure := n_unsure + 1; continue; end if;
      if p_save then insert into public.market_price_evidence(store_code, sku, url, retailer, price_minor, delivery_minor, match, confidence, credible, source, seen_at)
        values (r.v->>'store', r.v->>'sku', r.v->>'url', r.v->>'shop', v_price, v_delivery, 'exact', case r.v->>'sure' when 'high' then 0.9 else 0.75 end, true, 'owner', v_date)
        on conflict (store_code, sku, url) do update set retailer = excluded.retailer, price_minor = excluded.price_minor, delivery_minor = excluded.delivery_minor, match = excluded.match, confidence = excluded.confidence, credible = true, source = 'owner', seen_at = excluded.seen_at; end if;
      n_real := n_real + 1;
    else
      if coalesce(r.v->>'same', '') <> 'yes' then n_unsure := n_unsure + 1; continue; end if;
      if v_delivery is null then n_fee := n_fee + 1; continue; end if;
      -- A digit too few or too many: the same width as for outliers among real shops.
      if (v_price + v_delivery) * 10 < v_ours * 4 or v_price + v_delivery > v_ours * 3 then n_wrong := n_wrong + 1; continue; end if;
      if p_save then
        insert into public.similar_stores(host, name) select lower(split_part(split_part(split_part(r.v->>'url', '://', 2), '/', 1), ':', 1)), r.v->>'shop' where not public.similar_store_url(r.v->>'url') on conflict do nothing;
        insert into public.similar_store_prices(store_code, sku, url, shop, price_minor, delivery_minor, checked_on) values (r.v->>'store', r.v->>'sku', r.v->>'url', r.v->>'shop', v_price, v_delivery, v_date)
        on conflict (store_code, sku, url) do update set shop = excluded.shop, price_minor = excluded.price_minor, delivery_minor = excluded.delivery_minor, checked_on = excluded.checked_on, added_at = now(); end if;
      n_similar := n_similar + 1;
    end if;
  end loop;
  if p_save then
    perform public.store_market_apply(s.code) from public.stores s;
    insert into public.owner_channel_log(who, via, what, subject) values (auth.uid(), 'admin', 'Price comparisons', n_real || ' real shops, ' || n_similar || ' similar stores');
  end if;
  return jsonb_build_object('saved', p_save, 'real', n_real, 'similar', n_similar, 'rules', n_rules, 'left_out', jsonb_build_object('not_in_the_store', n_unknown, 'not_sure', n_unsure, 'delivery_not_stated', n_fee, 'typing_error', n_wrong, 'too_old', n_old));
end $$;

create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception $q$% holds the text % times: %$q$, p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.public_catalog_live(text)', 'public.store_market_verdicts d where d.store_code=p_store and d.product_id=b.taager_product_id and d.dear', 'public.product_standing d where d.store_code=p_store and d.listing_id=b.listing_id and d.last');
select pg_temp.swap('public.store_thin_listings(text)', 'public.store_market_verdicts v where (v.store_code, v.product_id) = (p_store, b.taager_product_id) and v.dear', 'public.product_standing v where (v.store_code, v.listing_id) = (p_store, b.listing_id) and v.last');
select pg_temp.swap('public.owner_price_check(text,jsonb)', $o$coalesce(match <> 'exact' or shop_price_minor is null
             or (price + case when ships_free or shop_delivery_minor is null then 0 else delivery_fee_minor end) * 10 <= (shop_price_minor + coalesce(shop_delivery_minor, 0)) * 13, true)$o$,
  $n$coalesce((price + case when ships_free then 0 else delivery_fee_minor end) * 10000 <= (select q.total_minor from public.real_shop_doors(p_store) q where q.sku = e.sku) * (10000 + (select r.real_shop_above_bps from public.price_rules r where r.store_code = p_store)), true)$n$);
select pg_temp.swap('public.owner_price_check(text,jsonb)', $o$jsonb_build_object('ships_free', ships_free,$o$, $n$jsonb_build_object('ships_free', ships_free, 'just_under_free_delivery', coalesce(price < free_from and price + delivery_fee_minor > free_from, false),$n$);
drop function pg_temp.swap(text, text, text);
revoke all on function public.similar_store_url(text), public.real_shop_doors(text), public.similar_store_doors(text), public.store_market_apply(text), public.owner_comparisons_import(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.owner_comparisons_import(jsonb, boolean) to authenticated;
grant execute on function public.real_shop_doors(text), public.similar_store_doors(text), public.store_market_apply(text) to service_role;
