# Session 14 (13 Dec 2026): independent check of session 13, the product-page crash, and the gate

Claude checked the live database, main and the scheduled task itself (session 13's reports were not trusted).
Status words as in CLAUDE.md. Prices to the owner in USD.

## 1. The crash (P0): cause and fix (VERIFIED LIVE)

- **Cause.** Not bad data. A product in the owner's cart had been hidden by session 13. A hidden cart line blocks
  free delivery, and when the other lines still passed the threshold, `free-delivery.ts` computed
  `left = threshold - eligible` as a **negative** number. `FreeDeliveryBar` formatted it, `formatMoney` threw
  "Invalid amount", and the whole page fell to «حدث خطأ غير متوقع». Every Sentry event (YAWMIYATI-STOREFRONT-3 and -5)
  came from the owner's browser on Saudi product pages.
- **Fix (PR #498).** `left` is never negative; the bar renders nothing when nothing is left; a `SafePart` error
  boundary wraps the gallery, the offer timer, the buy box, the free-delivery bar (product page and cart),
  recommendations and the daily offers, so a broken part disappears and reports to Sentry instead of taking the
  page down. Test: `src/test/product-page-crash.test.tsx`.
- **Data.** `public.store_amount_check(store)` checks every amount a page shows (cards, pages, deals, sets, sale and
  crossed-out prices, free-delivery threshold, daily offers): 0 problems in all five stores. Nightly step `amounts`;
  proven by 15 wrong fixtures in `docs/amount-check-test.sql`.
- **Hydration mismatch (STOREFRONT-4).** In the CI preview only: `previewCatalogActive()` read `window` during render
  in `MarketPreview`. Now read after mount.
- **Live:** no new Sentry issue since the deploy; live QA 180 pages, 0 problems; every-product live QA (section 5).

## 2. What session 13 missed (all fixed)

| Area | Found | Fixed |
|---|---|---|
| Main pictures | 172 shown main pictures that break `docs/DESIGN-SYSTEM.md` (text, icons, scenes, hands, collages, cut-offs, wrong count), all approved by session 13 | 31 swapped to a passing supplier photo, 140 hidden (139 + the bed table), Oman cabinet approved after removing its posters (PR #499) |
| Pictures that came back | 7 products shown with no approved picture, gallery or section (they came back from self-healing hides) | `brain_listing_unpause_guard`: a product comes back only with an approved first picture |
| Picture approvals | the hides kept the old approval, so an un-pause would have passed the guard | approvals cleared on every picture hide (`20261216130000`) |
| Duplicates | Saudi DENX air-fryer oven and grater pairs, Oman Sonifer = DOLAB vegetable cutter (own detector: photo hashes, titles, section, cost; 184 candidate pairs looked at) | 3 retired |
| Colour | Saudi folding bed table: page and Taager say black, picture cream (140 stated colours checked) | hidden |
| Bundle count | 5 bundles whose picture shows one piece or misses an item (knee massager x2, lice comb + shampoo, foundation stick x2, Al Mashat oil x3, Iraq hair cream x2, Iraq washer + peeler); Oman hand-cream pack (hand in the picture) appeared when its twin was hidden | hidden; new nightly count check (`bundle_picture_ok`) |
| Facts | UAE «ماكينة كبة» was Taager's louqaimat maker; Saudi DENX cooler «3 في 1» and humidifying; Iraq breath drops «مضاد للبكتيريا» and «طوال اليوم»; Oman ice-cream maker picture showed two machines | pages corrected through `brain_revise_page_core`; single-machine photo first |
| Never sold | 3 Dyson Airwrap look-alikes (sa, iq, eg), a cervical traction pillow, an anti-fungal intimate wash, a skin-lightening oil | retired |
| Prices | Saudi audit 114 flags: Souq Waffar prices were counted without its 28 SAR delivery fee; then 44 «rule wants another price» because `brain_reprice_save` dropped a change of the delivery flag at the same price; 1 «4 for 449» under the step saving; 2 sets earning less than a single after the re-prices | fee counted (code + stored rows), save fixed with a test, deal and sets refused: **0 flags in all five stores** |
| Page figures | the nightly figure check scaled any supplier figure by 10/100/1000 (50 W allowed «5 blades») | converted only as a measure with its unit; unit test |

## 3. Samples of 100 (weighted to Saudi, 15+ per smaller store where it has them)

| Round | Prices (hand arithmetic from raw `taager_catalog`) | Facts (title vs photo, figures, section, colour, count, address, never-sold) |
|---|---|---|
| 1 (seed 20261213) | 0 of 100 | **6 of 100** (knee massager x2 picture, UAE kibbeh/louqaimat, Oman two machines, Iraq Airwrap look-alike, Iraq antibacterial claim, Iraq washer bundle) |
| 2 (fresh, after the fixes) | 0 of 100 | 0 of 100 |

Lowest profit per order in round 2: sa US$6.24, ae 3.54, om 3.90, eg 3.26, iq 3.05; margins 15.0-47.5%.

## 4. Automatic checks, each proven with a deliberately wrong fixture

| Check | Proof |
|---|---|
| Duplicates (`store_twin_candidates`) | `docs/twin-check-test.sql` |
| Main picture + bundle count (`store_picture_check`) | `docs/nightly-checks-test.sql` (first picture changed, bundle quantity 2, second bundle item) |
| Galleries, sections, repeated photos (`store_integrity_check`) | `docs/nightly-checks-test.sql` |
| Amounts (`store_amount_check`) | `docs/amount-check-test.sql` (15 fixtures) |
| Price audit | `docs/price-audit-test.sql`; delivery-flag re-price in `docs/pricing-band-test.sql` |
| Page figures, feminine forms | `src/test/page-integrity.test.ts` |
| Un-pause guard | `docs/amount-check-test.sql` (second block) |

## 5. Gate (13 Dec, after the last by-hand nightly runs)

| Line | Result |
|---|---|
| 0 product-page crashes | PASS: every-product live QA, one store at a time, 0 crashes; no new Sentry issue since the fix |
| 0 duplicates | PASS (0 twin candidates, five stores) |
| 0 main pictures that break the standard | PASS (0 unapproved, 0 bundle unapproved) |
| 0 colour mismatches | PASS |
| 0 price or fact errors in the sample | PASS (round 2) |
| Price audit 0 flags | PASS (sa 343, ae 18, om 20, eg 11, iq 14 prices) |
| Every-product live QA 0 problems | PASS: Saudi 686 page views (343 x 2 widths), UAE 36, Oman 40, Egypt 22, Iraq 28, all 0 problems (Iraq's first run stopped on a 503 from the catalogue API before opening any page; the rerun passed) |

Products shown: **Saudi 343, UAE 18, Oman 20, Egypt 11, Iraq 14.**

**The gate passes.** "Yawmiyati daily product wave" is switched back on (13 Dec, 13:47 Beirut daily) with its new prompt:
UAE, Oman, Egypt, Iraq first, then Saudi toward 1,000+; duplicate check, main picture at full size with the bundle count,
colour check, delivered-price market check with confidence on every new product; it switches itself off when a nightly
check fails.

Lighthouse on yawmiyati.shop after the deploy: performance 94-99, accessibility 100, best practices 100 (SEO 66-69: noindex on purpose).

## 6. Market comparison, batch 1

`claude/market-comparison-2026-12-13.md`: delivered totals both sides, links, dates, confidence. Saudi top 150 vs Souq
Waffar: 0 more than 15% dearer after the re-prices. Two high-confidence branded matches hidden (Fino hair oil, Anua
serum: Nahdi). Next batches listed there.

## 7. Open items

- The quantity-deal proposer does not see live deals it did not propose that night (the «4 for 449» came from that).
  The audit catches it; the daily task pauses itself on any audit flag. Worth a code fix next session.
- 5 Saudi, 1 Oman, 1 Iraq products hidden as "not on the order site": the owner runs "Taager add all".
- Thin Saudi sections: car 10, grooming 6, tools 7.

## 8. What the owner must do

- Run "Taager add all" for Saudi, Oman and Iraq.
- Nothing else; paid API, ordering, indexing and WhatsApp stay off.

Ready for session 15.
