-- 1 Dec 2026: two Saudi products Taager no longer lists (18467, 17660) were reported as "out of stock", not as
-- "missing from the catalogue", so the daily loop never proposed retiring them. The import keeps a product's old row
-- when a full sync no longer contains it; brain_listing_state only called a product missing when it had no row at all.
-- Now a product is missing when the latest COMPLETED full sync of its market did not contain it and no sync has
-- touched its row since that sync finished. The second condition keeps a newer full sync that is still importing from
-- hiding the rows it has already written, and lets a later quick sync that does contain the product bring it back.
-- Being missing also hides the product at once (the store reads the same function), instead of after the 72-hour
-- stale-sync limit of its old row.

create or replace function public.brain_listing_state(p_store text)
returns table(listing_id uuid, slug text, title text, description text, price_minor bigint, currency text,
              category text, image text, sku text, hidden_reason text)
language sql stable security definer set search_path = '' as $$
  with full_sync as (
    select fb.id, fb.completed_at from public.taager_sync_batches fb
     where fb.market = p_store and fb.is_full and fb.completed_at is not null
     order by fb.completed_at desc limit 1
  )
  select l.id, l.slug, l.title, b.page->>'description', b.price_minor, s.currency, b.category, b.media->0->>'id', b.sku,
    case
      when l.status <> 'published' then 'unpublished'
      when b.paused is not null then 'paused'
      when v.price_minor <> b.price_minor then 'price_mismatch'
      when t.sku is null then 'missing_from_catalogue'
      when fs.id is not null and t.seen_in_full_batch is distinct from fs.id and t.synced_at < fs.completed_at then 'missing_from_catalogue'
      when t.synced_at < now() - make_interval(hours => bs.stock_max_age_hours) then 'stale_sync'
      when not public.taager_row_orderable(t.listing, t.detail) then 'out_of_stock'
      when public.taager_minor(t.financials->'originalPrice', s.minor_digits) is null then 'no_supplier_cost'
      when b.price_minor <= public.taager_minor(t.financials->'originalPrice', s.minor_digits) then 'below_supplier_cost'
      when f.store_code is not null
       and public.store_profit(b.price_minor, public.taager_minor(t.financials->'originalPrice', s.minor_digits),
             public.taager_minor(t.financials->'price', s.minor_digits), f.vat_added_profit_bps) - f.undelivered_cost_minor < f.margin_floor_minor
        then 'margin_below_floor'
    end
  from public.brain_listings b
  join public.stores s on s.code = b.store_code
  join public.brain_settings bs on bs.store_code = b.store_code
  join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id)
  join public.listing_variants v on (v.store_code, v.id, v.listing_id) = (b.store_code, b.variant_id, b.listing_id)
  left join public.store_commerce_facts f on f.store_code = b.store_code
  left join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
  left join full_sync fs on true
  where b.store_code = p_store
$$;
