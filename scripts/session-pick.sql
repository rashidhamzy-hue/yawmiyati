-- Session mode: candidates for the next wave of one store (read-only; run with the Supabase tool).
-- Replace 'sa' (two places) and the limit. Returns products that are orderable at Taager, not on the store,
-- and were last left out of a build only for room ("not_in_this_batch", "below_shortlist_cut", "category_cap",
-- "no_lead_photo") or never looked at, ranked by the build's own prefilter score.
-- 10 Dec 2026 (owner): the store is for EVERYONE and sells NO FASHION. Pick for the whole household: kitchen, home and
-- decor, cleaning and laundry, home appliances, organising, beauty and personal care for women and men, men's
-- grooming, mother and kids, wellness and fitness, hand and power tools, car accessories and dash cams, gaming gear. Read the names and
-- drop: fashion of any kind (clothing, abayas, hijabs, shoes, handbags, wallets, jewellery, wrist watches,
-- sunglasses, anything sold by clothing, shoe or ring size), phones, tablets, smartwatches, drones, games consoles, car
-- parts and tyres, CCTV, weapons, medicine or slimming claims, hemp, hashish, cannabis or CBD, licensed characters, brand look-alikes.
-- Fill-week rule 3 (owner, 20 Dec 2026): power tools, car accessories, dash cams and gaming gear (no licensed characters,
-- no brand look-alikes) are OPEN; they never go on the home page or in curated shelves (the storefront leaves them out).
-- The build kills fashion, phones and drones by itself (selection.ts fashionCheck, KILL_TITLE); the name filter below
-- only saves the session from reading them.
-- Since 10 Dec (PR #451) a build for chosen products keeps every priced pick: no 35% section cap. Still mix the sections.
with last as (
  select distinct on (product_id) product_id, stage, reasons, prefilter_score
    from public.brain_product_analysis where store_code = 'sa'
   order by product_id, updated_at desc
)
select c.product_id, left(c.name, 70) as name, l.prefilter_score, coalesce(l.reasons->>1, l.reasons->>0) as last_reason
  from public.taager_catalog c
  left join last l on l.product_id = c.product_id
 where c.market = 'sa' and c.orderable
   -- Only what Taager lists now: a product missing from the latest full sync stays "orderable" in our table (session 20).
   and c.seen_in_full_batch = (select f.id from public.taager_sync_batches f where f.market = c.market and f.is_full and f.completed_at is not null order by f.completed_at desc limit 1)
   and coalesce((c.listing->>'isPrimary')::boolean, true)
   and not public.taager_never_sold(c.market, c.sku)
   and not exists (select 1 from public.brain_listings b
                    where b.store_code = c.market and b.taager_product_id::text = c.product_id::text)
   -- Session 16 (13 Dec 2026, "fill every store to its ceiling"): every product not yet DECIDED. Left out only for room,
   -- or by the women-only audience words of before 10 Dec (car, men, tools: the store is for everyone now), or never
   -- looked at. Decided and not picked again: kills (never-sold list, fashion, medicine), the current never-sold words
   -- (off_brand, vehicle_parts, game_console, hunting_fishing), duplicates, impossible supplier data, and build
   -- verdicts (market below Taager's minimum, price blocks sales, a page refused). The build re-checks everything.
   and (l.product_id is null
        or (l.stage = 'excluded' and (l.reasons ?| array['not_in_this_batch', 'below_shortlist_cut', 'category_cap', 'no_lead_photo',
                                                         'not_for_audience:car', 'not_for_audience:men', 'not_for_audience:tools',
                                                         -- Opened by fill-week rule 3 (20 Dec 2026); the build re-checks consoles.
                                                         'not_for_audience:power_tools', 'not_for_audience:gaming'])
            and not (l.reasons ?| array['not_for_audience:off_brand', 'not_for_audience:vehicle_parts', 'not_for_audience:game_console',
                                        'not_for_audience:hunting_fishing', 'out_of_stock']))
        -- Session 20 (23 Dec 2026): chosen in a build that was cancelled or left unpublished, with no verdict against it. These
        -- were skipped by every later pick, although their pages were often written.
        or (l.stage = 'selected' and not exists (
              select 1 from public.brain_product_analysis x where x.store_code = c.market and x.product_id = c.product_id
                 and (x.decision ? 'rejected_by_claude' or x.content ? 'refused'))))
   -- Taager's profit 0 at its minimum stays out (fill-week rule 4, 20 Dec 2026).
   and (c.financials->>'profit')::numeric > 0
   -- Profit floor (owner, 13 Dec 2026): $5 in Saudi, $3 elsewhere, but a product under the floor at Taager's minimum is
   -- NOT left out: the build prices it higher until it earns the floor, up to Taager's maximum where Taager sets one
   -- (financials.pricingRange.max or maxPrice; absent = no maximum). Only a product whose maximum cannot earn the floor
   -- is left out here (cost = minimum price - minimum profit; Saudi pays 15% VAT on profit added above the minimum).
   -- Such a product is published only through "price_up" with the session's market check (SESSION-MODE.md).
   and not exists (
     select 1 from (select (c.financials->>'price')::numeric as mn, (c.financials->>'price')::numeric - (c.financials->>'profit')::numeric as cost,
                           coalesce(nullif(c.financials->'pricingRange'->>'max', '')::numeric, nullif(c.financials->>'maxPrice', '')::numeric) as mx) f
      where f.mx > 0 and (f.mx - f.cost - case when c.market = 'sa' then 0.15 * greatest(0, f.mx - f.mn) else 0 end)
                         < case c.market when 'sa' then 18.75 when 'ae' then 11.02 when 'om' then 1.154 when 'eg' then 144 else 3930 end)
   -- 9 Dec night: skip what usually ends unpublished. A cached shop-price research with shops found mostly
   -- prices above the 15% band (36 of 52 in wave 4); an earlier page whose photo check found no whole-product
   -- photo, or a 'no_lead_photo' exclusion, is held again.
   and not exists (select 1 from public.market_research_cache m where m.store_code = c.market and m.sku = c.sku and m.shops > 0)
   -- A product whose photos all failed the main-picture check before is picked again (session 16): the picture studio
   -- (scripts/picture-studio.py) tries it after the build; a product the studio also fails
   -- is sold with its best honest photo and never featured (the four picture steps, docs/DESIGN-SYSTEM.md).
   -- No fashion, phones or drones (the build would kill them anyway).
   and c.name !~* '(عباي|فستان|قميص|بنطال|بنطلون|جاكيت|بيجام|حجاب|طرح[ةه]|حذاء|أحذية رياض|شبشب|صندل|حقيبة (يد|كتف|ظهر|خصر)|شنطة (يد|كتف|ظهر)|محفظ|سوار|أساور|قلاد|أقراط|مجوهرات|نظار(ة|ات) شمسي|ساعة (يد|نسائ|رجال)|مشد|كورسيه|مقاس (S|M|L|XL|[0-9]XL)|^(هاتف|جوال|موبايل|تابلت)|درون|drone)'
 -- On sale at Taager for two more days at least goes first (owner, 27 Dec 2026), if it passes the same rules.
 order by public.taager_sale_on(c.sale, now(), now() + interval '2 days') desc, l.prefilter_score desc nulls last, c.product_id desc
 limit 150;
