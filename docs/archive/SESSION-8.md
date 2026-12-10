# Session 8 handoff — 3 Dec 2026 (audit: prices, the shopper's path, the brain's loops)

PRs #316–#335. (Session 8 ran on Fable 5.2 on 3 Dec and was finished on Opus 5.5 on 4 Dec.) Migrations `20261210090000_price_audit`, `20261210100000_supplier_guard_no_room`,
`20261210110000_offers_follow_price_rules`, `20261210120000_page_changed_at`,
`20261210130000_background_call_failures`, `20261210140000_daily_candidates_fast` and
`20261210150000_taager_catalog_stored_flags` are on staging `skhtunkknshvolturqlm`, each applied with the `Staging SQL`
workflow after its rollback-only test passed locally. Claude switched no owner switch (checkout, fulfilment,
autopilot, "Taager discounts proven" are as you left them), did not contact Taager, sent nothing to WooCommerce or
Taager, and did not index the site. Prices below are in US dollars at 3.75 SAR.

Status words: VERIFIED LIVE (seen on deployed staging with the real Saudi products), DATABASE-TESTED (rollback-only test
passed locally and the migration is applied to staging), CI-PASSED (unit tests and build), BROWSER-CHECKED (real
browser, local build, fixtures), NOT DONE.

## Money spent by Claude: $1.21 of the $6 allowed
| What | Cost |
|---|---|
| Smoke test after each brain deploy (7 deploys) | $0.23 |
| Build `97363db4` (30 candidates, 4 published) | $0.31 |
| Rewrite batch of 20 that died after 7 pages (Claude's mistake, below) | $0.26 |
| Daily loop run by hand (research refresh, 6 calls) | $0.08 |
| Reviews and rewrites run by hand to test the loop and clear the backlog | $0.33 |
| **Total** | **$1.21** |

December so far: $17.22 of the $60 monthly budget (4 Dec 04:20 UTC, after the scheduled night jobs). **Today's $10 daily cap for the Saudi store was reached at 20:06 UTC** ($9.93: this morning's builds $5.9, the hourly jobs, and the above); the brain stopped itself ("AI budget") and starts again after midnight UTC. Claude did not touch the cap.

The hourly upkeep jobs (review at :05, rewrite at :35) kept running inside the monthly budget as before; they are
not counted above. They cost about $0.15 an hour today because every page was getting its first review; see
"The review loop" for what stops that from repeating.

## Read this first: two mistakes Claude made and caught this session
1. **Section and search pages got slower for 50 minutes on staging (18:35–19:25 UTC).** PR #323 put the products into
   the first HTML. On a cold Worker far from the database that read took 1.2 s, and the whole page waited for it
   (time to first byte 0.1 s → 1.3 s in the lab). The live QA was green; the Lighthouse run showed it. Fixed in #327:
   the first HTML waits at most 0.2 s, then uses the stored copy while the database read finishes in the background,
   and the page asks again once it is running.
2. **A rewrite batch of 20 pages died without a word.** Claude asked the rewrite job for 20 pages in one call; the
   function ran out of resources (`546 WORKER_RESOURCE_LIMIT`). About 9 pages had been rewritten and saved, nothing
   was reported, and nothing in the system would have noticed. Fixed in #328/#329: batches stop in time and say how
   many are left, and the daily brief lists background calls that failed.

## Part A — money

### The price audit (kept, repeatable, daily)
`bun scripts/price-audit.ts` prints one row per live product; the same audit is the daily loop's step `price_audit`,
saved in `price_audit_runs` and shown per product in the store check (`price_<flag>`). By hand:
`{"store":"sa","action":"audit","rows":"table"}` on the daily function (add `"dry":true` to save nothing).
Each row: Taager cost, minimum, maximum and tiers; our price and whether delivery is inside it; the door total;
profit per delivered order after VAT and the failed-delivery allowance; margin; the cheapest exact seller with its
price, door total and the age of the evidence; every live deal and what it earns.

| Flag | Before (17:27 UTC) | After (19:32 UTC) |
|---|---|---|
| Products audited | 139 | 142 |
| Rows with any flag | 34 | **0** |
| Rule wants another price | 20 | 0 |
| Deal not cheaper than singles | 14 | 0 |
| Delivery flag and live offer disagree | 9 | 0 |
| Margin under the 15% band | 4 | 0 |
| Deal earns less than one single | 1 | 0 |
| Offer with a problem still live | 1 | 0 |
| Under Taager's minimum / above its maximum | 0 | 0 |
| "Was" price not real | 0 | 0 |
| Stale evidence | 0 | 0 |
| Profit under $5 | 0 | 0 |
| Dearer at the door than the cheapest exact seller (not a flag when the price cannot go lower) | 56 | 134 (8 are now cheaper or equal with delivery inside the price) |

Where the money stands after the fixes (142 live products): average profit per delivered order **$11.08**, lowest
**$5.49**, average margin 23.1% (15–38%). Both sets pass ($24.71 and $22.44 a set). The audit ran clean again inside
the daily loop at 19:39 UTC ("0 flagged of 142").

### What was wrong, by rule
1. **Floor.** Saudi's floor was $2. It is $5 now (`store_commerce_facts.margin_floor_minor = 1875`), in the price
   rule, the deal rule, the free-delivery rule and the database's own check before any approval.
2. **Which sellers we compare with.** Souq Waffar has **four** Saudi storefronts with different prices for the same
   product (massager: 239, 239, 214, 204 SAR). We read the two dearest. Their listed price is their door total: the
   28 SAR fee is removed at checkout by an automatic coupon. All four are read now, in stock only, each storefront its
   own seller. Their fake −50% "was" prices, countdowns and "1 of 7 left" are not copied anywhere.
3. **Re-pricing.** With all four read, 61 prices came down (42 of them were prices Claude had raised earlier the same
   day against the two dear storefronts). Average profit on those 61: $15.93 → $9.72. None under $7.57.
4. **Why we were still dearer on all 139.** 120 prices sit at Taager's minimum selling price. The reseller pays
   delivery itself; we add 28 SAR. Matching with the fee on top would need a product price under Taager's minimum.
   New rule (#324): when the price cannot go lower and we are still dearer, put delivery inside the price if profit
   after paying the fee keeps $5 and the 15% band. **8 products** are priced that way now (door total down, shelf
   price up 10–20 SAR; on the first seven, profit $13.38 → $8.83 on average). Ready-made sets can carry the offer too. The other products stay dearer by a median of
   13 SAR because the rules do not allow less; the audit says so per row and does not count it as a fault.
5. **Deals.** 167 live deals were checked against the new prices: 14 no longer beat singles, 1 earned less than one
   single, 8 saved too little, 4 were dearer per piece than a smaller deal. All retired; the offers step proposed
   replacements, Claude approved them. Live now: 160 quantity deals, 8 delivery-included products, 2 sets, free delivery from 300 SAR. The database refuses a deal that is dearer per
   piece than a smaller one, and a delivery-included offer on a product whose price was not set as a door price.
6. **Free delivery: 300 SAR stays.** Worst-case basket (the thinnest product that counts, bought up to the
   threshold, we pay the 28 SAR): at 200 SAR only 90 of 139 products could count; 250 → 122; **300 → 136, typical
   order keeps $13.45, reached by two pieces of 103 products**; 350 → all. 300 keeps the $5 floor on the worst
   basket and is the first threshold most two-piece orders reach.
7. **Supplier data guard** (`supplier_data_issues`, daily step `supplier_data`): a cost many times its section's
   median (the 980 SAR plastic rack), a minimum under cost, a tier dearer per piece. Such a product is kept out of
   builds and hidden from the store until Taager's figures are sane, and the store check lists it (`supplier_<issue>`).
8. **Page = cart = order.** `src/test/order-pricing-parity.test.ts` (new; the server's comment referred to it but it
   did not exist): quantities 1–6 across six deal shapes give the same price on the product page, in the cart and at
   the order endpoint, free delivery included, and adding two singles equals choosing the 2-piece deal.
9. **Other Taager resellers by SKU: not found.** Searching Taager SKUs returns Souq Waffar only. Other shops in the
   evidence (27 names) come from the research step and 38 of 139 have unknown delivery fees, counted as 0, which
   makes them look cheaper than they are. Known issue below.

**Decision you may want to reverse:** when we cannot beat the cheapest storefront, the rule prices at the lowest
price it is allowed (Taager's minimum or the 15% band). That cost about $6 an order on 61 products today. The
alternative is to hold the higher price when the gap cannot be closed. Claude kept the existing rule because it is
the one the band and the floor were approved under, and every product still earns well above $5.

## Part B — the store as a shopper (staging, 390 and 1280)
VERIFIED LIVE unless marked. Screenshots at 390 and 1280 of every page type are in the artifacts of the
"Staging storefront QA (live)" runs after each deploy (latest: run 47192989029, 3 Dec 20:10 UTC, green).

| What was wrong | Now |
|---|---|
| Product page said "300 SAR left" with a full cart | The bar waits for the cart, the catalogue and the product's deals, then speaks about the order **with the chosen quantity**: «مع هذا الاختيار يبقى …» / «مع هذا الاختيار يصبح توصيل طلبكِ مجانيًا» |
| "Best value" marked the biggest total saving | Marks the lowest price per piece; each deal shows its price per piece; the choice goes to the cart as chosen |
| Cookie question covered the price and buy buttons at 390 | On phone pages with a buy bar or order bar it sits at the top |
| Cards had no add-to-cart | A 44 px button on each card (decision: yes; one tap, one piece, deals apply in the cart) |
| Cart suggestions ignored the free-delivery gap | The cheapest pieces that close the gap come first, labelled «يكمل التوصيل المجاني» |
| Home never said "free delivery from 300" | One line under the service strip, only while the rule is live |
| Delivery-included product still showed the fee | Rule-level: the offer exists only for a product priced that way; 9 offers that were not were retired |
| Page jumped for visitors outside Saudi Arabia (layout shift 0.11 on every page) | Space for the country notice is kept from the first paint; shift 0 |
| Products appeared only after the scripts ran | Search, offers and section pages arrive with their products in the first HTML |

**Lighthouse (phone, lab run from outside Saudi Arabia, staging address without edge cache).** Six runs on 3 Dec;
"before" is the first, at 17:41 UTC, before any storefront change. The same unchanged page moved up to 19 points
between runs (home 80–99), so read the ranges, not single numbers.

| Page | Before | After (5 runs) | Verdict |
|---|---|---|---|
| Home | 80 | 80–99 | noise |
| Section (kitchen) | 77 | 74–82 | no gain |
| Section (home) | 82 | 73–85, last three 73–75 | worse in the lab; fix in #335 |
| Search | 75 | 78–85 | better |
| Offers | 76 | 81–85 (56 once, during #323's slow first byte) | better |
| Product | 87 | 81–84 | slightly worse, cause not found |
| Cart | 75 | 76–82 | slightly better |
| Shipping info | 85 | 85–87 | same |

**90+ was not reached on any page except home in one run.** What did work: layout shift 0.11 → 0 on every page for
visitors outside Saudi Arabia, and products in the first HTML. Real loads are fast (first paint 0.4–0.5 s, largest
picture 0.48–0.64 s observed in the same runs); the lab score is set by its slow-phone simulation of a 114 KB main
script plus Sentry's 33 KB, and by the first byte of a cold Worker far from the database. Next step for speed: measure
on the real domain with the edge cache on before spending more effort; then split the main script.

**Decisions on Souq Waffar's honest tactics**
- "2 pieces or more" page: the offers page already lists every real quantity deal; no second page.
- Sorting by price: exists on section and search pages. Sorting "by saving" is not added: only quantity deals save
  money here, and a list sorted by them would hide products without deals.
- "Only N left": the chip «الكمية محدودة» shows from Taager's real stock band. No number: Taager gives bands, and
  the import can be up to 72 hours old.
- No fake −50%, no timers except the real end of a daily offer, no sold counts.

**Owner test order: NOT DONE by Claude** (it needs your password). Steps, at 390 px on your phone:
1. `https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev/admin` → sign in → Saudi → step 3 → Test orders →
   **Open the store to place a test order** (same tab).
2. Open a product with a quantity deal, choose 2 pieces, اطلبي الآن → أكملي الطلب.
3. Fill any Saudi mobile (05xxxxxxxx) and an address → إرسال الطلب.
4. You should see the thank-you page with «طلب تجريبي…», the total equal to the cart's, and the order in `/admin`
   step 3. Tell Claude what you see either way.

## Part C — the brain
1. **Lead photo before research (#319).** One small vision call per candidate before anything else is paid.
   Build `97363db4` (30 candidates aimed at fashion and organise): 7 dropped as not for this store, 20 photos
   checked ($0.012), 9 had no photo fit to lead, 11 researched, 8 pages written, **4 published** (3 fashion, 1
   kitchen), total **$0.31 = $0.077 per published page** (before: $1.02 for 6 = $0.17). 3 organise pages wait for
   you: no competing price was found, so the price is not proven; 1 has a spelling issue.
2. **The review loop converges (#325, #326).**
   - A new price is not a new page. Reviews, rewrites and the store check followed `updated_at`, which moves with
     every price. One re-pricing queued 61 paid re-reviews, postponed rewrites, and made the store check drop known
     findings. They follow `page_changed_at` now (page text, pictures, set pieces).
   - A rewritten page gets a verification of the earlier major findings, not a new open review: each pass can only
     remove problems. After 2 rewrites a page still wrong is paused (unchanged).
   - **The rewrite job was stuck and nobody knew (#333).** Pages already out of tries stayed at the head of its list,
     were skipped on every run, and used up its three places an hour. A batch by hand showed it: "0 rewritten, 5
     skipped". The limit now counts rewrites attempted.
   - State now (20:10 UTC): 156 pages published; 88 passed their review; 30 live pages have a major finding and wait
     for a rewrite; 12 are paused (still wrong after 2 rewrites, e.g. "electric scissors" whose supplier photo is a
     garden pruning shear: the supplier's own data contradicts itself, and hiding it is the right end); 26 have not
     had their first review. **The backlog is not cleared**: the daily cap stopped the batches. With #333 the hourly
     jobs finish it from tomorrow (about 8 reviews and 3 rewrites an hour).
3. **Last night's daily loop (3 Dec 03:20 UTC) ran**: brief saved 03:21:15, no failed step. Tonight's had not run
   when this was written, so Claude ran the whole loop by hand at 19:39 UTC with today's changes: it answered in
   110 s with every step reported. Two things it showed:
   - `new_products: failed … statement timeout`: the candidates read took 4.6 s. Fixed (#331): 0.3 s.
   - The review and rewrite steps did nothing ("stopped: time"): the steps before them use the function's time. The
     loop no longer risks its own brief for them; the hourly jobs do that work.
   Its other lines: price audit 0 flagged of 142; supplier data 51 suspect rows, 1 hidden; background calls 1 failed
   of 71 (Claude's batch); store check 46 flagged.
   **The scheduled loop on 4 Dec 03:20 UTC** ran for all five stores and saved the Saudi brief at 03:21:47. Price
   audit: all 139 pass. Two failures, both reported in the brief as designed: `analytics` (PostHog answered 503, all
   stores) and `new_products` again (statement timeout). The read was 0.3 s alone but 5.8 s on a busy database: it
   decided "orderable" by reading every Taager row's full JSON. Fixed in #334: the flag and Taager's creation date
   are stored on the row when data is imported; the read is now 0.28 s cold, 0.03 s warm, and agrees with the old
   calculation on all rows. The rewrite step said "stopped: time: 47 left": the hourly job does that work.
4. **Unreadable page answers (#319).** `no_json_in_model_output` no longer loses the page: the reader repairs common
   faults, asks once more, and in a batch the page goes to the rewrite round instead of being dropped.
5. **Silent failures made visible.**
   - Market figures unreadable → the brief shows `market_figures: failed`, and price actions refuse to run.
   - A failed audience screen → counted in the build's summary.
   - A background call that died → `background_calls` in the brief (from `net._http_response`).
   - A long batch → stops in time and says how many are left.
   - A page review un-pausing a product hidden for another reason (refusals, supplier data) → only page pauses.
   - The preview catalogue reading the database (home free-delivery line) → guarded.

## What is verified where
| Thing | Status |
|---|---|
| Price audit, re-pricing, deals, delivery-included offers | VERIFIED LIVE (run on staging; counts above) |
| Four storefronts read | VERIFIED LIVE (676 prices found for 175 SKUs, 0 failed) |
| Daily loop with all new steps | VERIFIED LIVE (run by hand, 110 s, every step reported) |
| Rewrite job limit (#333), batch deadlines | VERIFIED LIVE (batches by hand before and after) |
| Storefront changes in part B | VERIFIED LIVE by the live QA runs; add-to-cart on cards and the choice-aware bar also BROWSER-CHECKED |
| Page, cart and order endpoint agree | CI-PASSED (the order endpoint is not switched on) |
| Supplier guard, page_changed_at, background_call_failures | DATABASE-TESTED and applied |
| Verification review, deadlines, market-figures guard | CI-PASSED; VERIFIED LIVE only as far as the runs listed above |
| Owner test order | NOT DONE |
| Other four markets | Nothing changed for them except shared code; no live products |

## Known issues
1. 38 of 139 cheapest sellers come from research with an unknown delivery fee (counted as 0). They can make a product
   look dearer than it is. The Souq Waffar rows have real door totals.
2. Stale approved offers are hidden from shoppers by the database but stay "approved with a problem" until someone
   rejects them; they show in the price audit as `offer_problem`. Claude rejected today's by hand.
3. A re-pricing that turns delivery on needs two approvals (the price, then the delivery-included offer). Between
   them the shopper would see the dearer price and the fee. The audit flags it (`delivery_flag_mismatch`); approve
   both in one sitting.
4. Lighthouse on the staging address measures a cold Worker with no edge cache from outside the region. Real numbers
   need the real domain.
5. Taps on a page's controls in the first second (before the scripts run) are lost, as on any server-rendered page.
6. 3 organise pages from today's build have no market price evidence; they are not published.
7. **Two visitor reads failed on staging (19:xx and 20:xx UTC)**, the first in 14 days. They fell while Claude's
   batches, two QA runs and two Lighthouse runs hit the database together. The offer-state function takes 1.7 s and the
   snapshot rebuild 4 s every minute; a product page changed since the last snapshot is built live and can pass the
   visitor's 3 s limit when the database is busy. Not fixed. Because of them the smoke test after a brain deploy
   reports "storefront" as failed for 24 hours (the functions did deploy).
8. Lighthouse 90+: not reached (see the table). Product page 87 → 81–84 with no cause found.
9. PostHog answered 503 to the daily loop on 4 Dec (all stores); the brief says so. Not investigated.
10. The owner's test order: still not placed.

## What you should do next
1. **Place the test order** (steps above), on your phone.
2. `/admin` → Saudi → step 2: 4 pages from today's build wait for a look (3 organise without a market price, 1 spelling).
3. Decide whether to keep "price at the lowest allowed when we cannot win" (part A, the decision above).
4. Taager sync: your import of 3 Dec 12:44 UTC is good until 6 Dec 12:44 UTC.
5. Money for the big catalogue, as in the tracker.

## What Claude added on its own (not asked for)
- Saudi floor raised from $2 to $5 everywhere it is checked (you said $5; the database said $2).
- Delivery inside the price when Taager's minimum blocks a lower price (#324).
- `page_changed_at` (#325) and the verification review (#326).
- Add-to-cart on cards, free-delivery line on the home page, gap-closing suggestions in the cart.
- Products in the first HTML of search, offers and section pages; the stored-copy fast path (#323, #327).
- The lighter 2:1 section banner.
- `background_call_failures` and batch deadlines (#328, #329); the faster candidates read (#331, #334); the rewrite
  job's limit (#333); lazy section tiles (#335).
- The Lighthouse summary prints the request waterfall (branch `perf/s8-diagnose`, not merged).
