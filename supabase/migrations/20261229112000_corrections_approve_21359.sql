-- Page corrections: Saudi 21359 (set of three massagers) is approved so that its corrected page can be applied (owner, 27 December 2026).
-- Apply on 29 December or later, before the Saudi list 6-sa.sql (docs/handoff/CORRECTIONS-2026-12-27.md).
-- Only when it is on sale that day: a product that is hidden or taken off stays exactly as it is. Running it twice changes nothing.
do $$
declare n integer;
begin
  update public.brain_product_analysis a set owner_decision = 'approved', decided_via = 'owner', decided_at = now(), updated_at = now()
    from public.brain_listings b join public.country_listings c on c.store_code = b.store_code and c.id = b.listing_id
   where b.store_code = 'sa' and b.taager_product_id = 21359 and b.paused is null and c.status = 'published'
     and (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
     and a.owner_decision = 'rejected';
  get diagnostics n = row_count;
  raise notice 'corrections sa 21359: % approved', n;
end $$;
