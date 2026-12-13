-- Session 14 (13 Dec 2026): every amount a page must show, checked every night.
-- Sentry YAWMIYATI-STOREFRONT-3 and -5: "Invalid amount" took Saudi product pages down from 8 to 11 Dec. The cause was in
-- the cart, not the data (an unavailable line in the cart while the rest passed the free-delivery threshold made
-- "amount left" negative; fixed in free-delivery.ts, and every optional part of the page now fails alone).
-- This check makes sure the data side cannot do the same: a price, sale, crossed-out price, deal, set, free-delivery
-- threshold or daily offer that the page cannot show (missing, zero, negative, not a whole number of minor units), a
-- sale not under the price, a crossed-out price not over it, a deal not cheaper than its pieces, a set not cheaper than
-- its pieces or holding a piece that is not shown, and a page price that differs from its card.
create or replace function public.store_amount_check(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
with snap as (select * from public.public_snapshot where store_code = p_store),
 cat as (select e as r from snap, jsonb_array_elements(case when jsonb_typeof(snap.catalog)='array' then snap.catalog else '[]' end) e),
 pg as (select p.listing_id, p.slug, p.price_minor, p.page from public.public_snapshot_pages p where p.store_code = p_store),
 issues as (
  -- product cards (lists, search, shelves)
  select 'card_price' as kind, r->>'slug' as slug, r->>'price_minor' as value from cat
   where coalesce(r->>'price_minor','') !~ '^[1-9][0-9]{0,15}$'
  union all select 'card_sale', r->>'slug', r->>'sale_price_minor' from cat
   where r ? 'sale_price_minor' and jsonb_typeof(r->'sale_price_minor') <> 'null'
     and (r->>'sale_price_minor' !~ '^[1-9][0-9]{0,15}$' or (r->>'price_minor' ~ '^[0-9]{1,16}$' and (r->>'sale_price_minor')::numeric >= (r->>'price_minor')::numeric))
  union all select 'card_was', r->>'slug', r->>'was_price_minor' from cat
   where r ? 'was_price_minor' and jsonb_typeof(r->'was_price_minor') <> 'null'
     and (r->>'was_price_minor' !~ '^[1-9][0-9]{0,15}$' or coalesce(r->>'sale_price_minor','') !~ '^[0-9]{1,16}$'
          or (r->>'was_price_minor')::numeric <= (r->>'sale_price_minor')::numeric)
  -- product pages
  union all select 'page_price', slug, price_minor from pg where coalesce(price_minor,'') !~ '^[1-9][0-9]{0,15}$'
  union all select 'page_card_mismatch', pg.slug, pg.price_minor||' vs '||(c.r->>'price_minor') from pg join cat c on c.r->>'listing_id' = pg.listing_id::text
   where pg.price_minor is distinct from c.r->>'price_minor'
  union all select 'page_deal', pg.slug, q::text from pg, jsonb_array_elements(case when jsonb_typeof(pg.page->'quantity_offers')='array' then pg.page->'quantity_offers' else '[]' end) q
   where coalesce(q->>'quantity','') !~ '^[2-5]$' or coalesce(q->>'price_minor','') !~ '^[1-9][0-9]{0,15}$'
      or (pg.price_minor ~ '^[0-9]{1,16}$' and (q->>'price_minor')::numeric >= pg.price_minor::numeric * (q->>'quantity')::numeric)
  union all select 'page_sale', pg.slug, (pg.page->'sale')::text from pg
   where jsonb_typeof(pg.page->'sale') = 'object' and (
         coalesce(pg.page->'sale'->>'price_minor','') !~ '^[1-9][0-9]{0,15}$'
      or (pg.price_minor ~ '^[0-9]{1,16}$' and (pg.page->'sale'->>'price_minor')::numeric >= pg.price_minor::numeric)
      or (jsonb_typeof(pg.page->'sale'->'was_price_minor') not in ('null') and (coalesce(pg.page->'sale'->>'was_price_minor','') !~ '^[1-9][0-9]{0,15}$'
          or (pg.page->'sale'->>'was_price_minor')::numeric <= (pg.page->'sale'->>'price_minor')::numeric)))
  -- sets
  union all select 'set_price', b->>'slug', b->>'price_minor' from snap, jsonb_array_elements(coalesce(snap.store_offers->'bundles','[]')) b
   where coalesce(b->>'price_minor','') !~ '^[1-9][0-9]{0,15}$'
  union all select 'set_piece_missing', b->>'slug', i->>'listing_id' from snap, jsonb_array_elements(coalesce(snap.store_offers->'bundles','[]')) b, jsonb_array_elements(coalesce(b->'items','[]')) i
   where not exists (select 1 from cat where cat.r->>'listing_id' = i->>'listing_id') or coalesce(i->>'quantity','') !~ '^[1-9][0-9]?$'
  union all select 'set_not_cheaper', s.slug, s.price||' vs '||s.separate from (
    select b->>'slug' as slug, (b->>'price_minor')::numeric as price,
           sum((c.r->>'price_minor')::numeric * (i->>'quantity')::numeric) as separate
      from snap, jsonb_array_elements(coalesce(snap.store_offers->'bundles','[]')) b, jsonb_array_elements(coalesce(b->'items','[]')) i
      join cat c on c.r->>'listing_id' = i->>'listing_id'
     where b->>'price_minor' ~ '^[0-9]{1,16}$' and c.r->>'price_minor' ~ '^[0-9]{1,16}$' and i->>'quantity' ~ '^[0-9]{1,2}$'
     group by 1, 2) s where s.price >= s.separate
  -- free delivery
  union all select 'free_delivery_threshold', null, snap.store_offers->'free_delivery'->>'threshold_minor' from snap
   where jsonb_typeof(snap.store_offers->'free_delivery') = 'object' and coalesce(snap.store_offers->'free_delivery'->>'threshold_minor','') !~ '^[1-9][0-9]{0,15}$'
  -- daily offers
  union all select 'daily_offer', o->>'slug', o::text from snap, jsonb_array_elements(case when jsonb_typeof(snap.daily_offers->'offers')='array' then snap.daily_offers->'offers' else '[]' end) o
   where coalesce(o->>'price_minor','') !~ '^[1-9][0-9]{0,15}$'
      or (jsonb_typeof(o->'regular_minor') not in ('null') and o ? 'regular_minor' and coalesce(o->>'regular_minor','') !~ '^[1-9][0-9]{0,15}$')
      or (jsonb_typeof(o->'was_price_minor') not in ('null') and o ? 'was_price_minor' and (coalesce(o->>'was_price_minor','') !~ '^[1-9][0-9]{0,15}$'
          or (o->>'was_price_minor')::numeric <= (o->>'price_minor')::numeric))
 )
select jsonb_build_object('store', p_store,
  'cards', (select count(*) from cat), 'pages', (select count(*) from pg),
  'sets', (select coalesce(jsonb_array_length(store_offers->'bundles'),0) from snap),
  'deals', (select count(*) from pg, jsonb_array_elements(case when jsonb_typeof(pg.page->'quantity_offers')='array' then pg.page->'quantity_offers' else '[]' end)),
  'daily', (select coalesce(jsonb_array_length(daily_offers->'offers'),0) from snap),
  'problems', (select count(*) from issues),
  'by_kind', coalesce((select jsonb_object_agg(kind, n) from (select kind, count(*) n from issues group by kind) k), '{}'::jsonb),
  'examples', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'slug', slug, 'value', left(value, 200))) from (select * from issues order by kind, slug limit 8) x), '[]'::jsonb))
;
$$;
revoke all on function public.store_amount_check(text) from public, anon, authenticated;
grant execute on function public.store_amount_check(text) to service_role;
