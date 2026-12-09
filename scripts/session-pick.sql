-- Session mode: candidates for the next wave of one store (read-only; run with the Supabase tool).
-- Replace 'sa' (two places) and the limit. Returns products that are orderable at Taager, not on the store,
-- and were last left out of a build only for room ("not_in_this_batch", "below_shortlist_cut", "category_cap",
-- "no_lead_photo") or never looked at, ranked by the build's own prefilter score. The session still reads the
-- names and drops anything off-audience (cars, tools, men, camping, CCTV, gaming, phones/tablets, licensed
-- characters, brand look-alikes, medical or slimming claims) before starting the build.
-- Mix the sections: the build takes at most 35% of a wave from one section (selectFinal), so a wave of mostly
-- kitchen and home ends at about 34 pages; priced products left out that way are 'not_selected' and do not come
-- back in this query (list them by hand from the run).
with last as (
  select distinct on (product_id) product_id, stage, reasons, prefilter_score
    from public.brain_product_analysis where store_code = 'sa'
   order by product_id, updated_at desc
)
select c.product_id, left(c.name, 70) as name, l.prefilter_score, coalesce(l.reasons->>1, l.reasons->>0) as last_reason
  from public.taager_catalog c
  left join last l on l.product_id = c.product_id
 where c.market = 'sa' and c.orderable
   and coalesce((c.listing->>'isPrimary')::boolean, true)
   and not exists (select 1 from public.brain_listings b
                    where b.store_code = c.market and b.taager_product_id::text = c.product_id::text)
   and (l.product_id is null
        or (l.stage = 'excluded' and (l.reasons ?| array['not_in_this_batch', 'below_shortlist_cut', 'category_cap', 'no_lead_photo'])))
   -- Profit floor at Taager's minimum: $5 in Saudi, $3 elsewhere (the build re-checks it).
   and coalesce(substring(l.reasons->>0 from 'spread≈\$([0-9.]+)')::numeric, 99) >= 5
   -- 9 Dec night: skip what usually ends unpublished. A cached shop-price research with shops found mostly
   -- prices above the 15% band (36 of 52 in wave 4); an earlier page whose photo check found no whole-product
   -- photo, or a 'no_lead_photo' exclusion, is held again.
   and not exists (select 1 from public.market_research_cache m where m.store_code = c.market and m.sku = c.sku and m.shops > 0)
   and not exists (select 1 from public.brain_product_analysis p where p.store_code = c.market and p.product_id = c.product_id
                    and p.content->'pictures'->>'main_ok' = 'false')
   and not coalesce(l.reasons ? 'no_lead_photo', false)
 order by l.prefilter_score desc nulls last, c.product_id desc
 limit 150;
