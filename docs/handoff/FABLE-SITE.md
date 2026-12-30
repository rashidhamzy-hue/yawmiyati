# Fable site session: log

Started 25 Dec 2026. Lane: the whole website except the products (no product rows, prices or pricing rules).
Approvals (owner, 25 Dec, question card): merge own PRs once `verify`, `database` and `responsive` pass, storefront deploys, and the
Staging SQL runs those PRs need. Still needs the owner's yes: ordering, spending, new paid services, contacting Taager, launch switches, deleting data.
Until 29 Dec: local builds and fixtures only. No live page checks, no Lighthouse on the live site, no load tests.

## Answered by the owner

- **Address form (25 Dec 2026): keep the general address** («اطلب الآن», «يمكنك»), as CLAUDE.md says. No feminine forms; the guards stay as they are.

## "Not featured" flag (for the products session, from 29 Dec)

**The storefront's side is built (PR 748).** The contract:

- A catalogue row from `public_catalog` and a daily-offer row from `public_daily_offers` carry **`not_featured: true`** for such a product.
  Absent, `false` or `null` means featured. Whatever the column is called in the products session's tables, the public functions emit this key
  (the catalogue parser drops every key it does not know, so another name would be ignored silently).
- One file decides: `src/lib/store/featured.ts` (`isFeatured`, `featuredOnly`). Test: `src/test/featured.test.ts`, one case per surface.
- **Never shown** for a not-featured product: the home page's first shelf and rails, a section's picture on the home page, daily offers (home,
  offers page and `/offers/today`), the offers page's deals, ready sets and sets built around it, "complete the set", the cart's suggestions,
  the picks under an empty search, the assistant's offers answer.
- **Still shown**: its section page, search, its own page, "similar products", "viewed". It can be ordered like any product.
- To try it locally: `NOT_FEATURED='slug,slug'` on the mock (`scripts/local-shop/README.md`).

## 1. Supabase egress (25 Dec, 04:10 to 04:50 UTC)

Quota: 4.55 of 5 GB used, resets 29 Dec. Read from the API gateway log of the last 24 hours (24 Dec 04:30 to 25 Dec 04:30 UTC; the log keeps one
day and has no response sizes, so bytes = rows returned x the average row size measured in the database, before compression).

| What | Requests | Rows returned | About (uncompressed) |
|---|---|---|---|
| **Product builds and order-site reruns** (edge functions, 05:00-08:00 and 12:00-13:00 UTC): `supplier_offers` | 250 | 72,000 | 430 MB |
| same: `taager_catalog` (whole catalogue of the store, each build) | 550 | 35,600 | 210 MB |
| same: `brain_product_analysis` | 190 | 44,500 | 80 MB |
| same: `brain_listings`, stock history, market evidence, research cache | 400 | 140,000 | 70 MB |
| Nightly loop, all five stores (03:20-03:40 UTC) | 520 | 13,000 | 20 MB |
| Storefront (Cloudflare Worker): `public_catalog` 446, product pages 438, offers 66 | 950 | | 25 MB |
| QA and probe runs from GitHub (browsers reading the catalogue, 3 runs) | 480 | | 10 MB |
| Owner pages (`owner_home`, `brain_analysis_page`) | 130 | | under 5 MB |
| Taager sync import (uploads: almost no egress) | 614 | | under 1 MB |
| Storage (pictures; mostly HEAD checks by the builds) | 915 | | under 10 MB |

**Finding: about 95% of the egress is the product builds, not the website.** Every build reads the store's whole Taager catalogue out of the database
into the edge function, writes it back as `supplier_offers`, and reads that back again (Saudi Arabia: 4,463 rows of about 6 KB, several times per
build). 24 Dec had about eight builds and three order-site reruns. The storefront, the snapshot rebuilds (they run inside the database and send
nothing out) and the nightly loop together are about 5%.

### Changes (each with its way back)

| # | Change | Where | Way back on 29 Dec |
|---|---|---|---|
| 1 | The Worker's copy of the catalogue, product pages, offers and facts is fresh for **30 minutes** (was 60 s) and may answer for 2 hours when the database fails (was 30 minutes) | `src/lib/store/public-edge.server.ts`: `FRESH_MS`, `STALE_MS` | `FRESH_MS=60_000`, `STALE_MS=30*60_000`; in `src/test/public-edge.test.ts` nothing needs changing (it uses the constants) |
| 2 | A fresh copy in the R2 bucket answers every isolate and every Cloudflare location, so the database is asked at most once per 30 minutes per page of data, whoever visits | same file, `readPublic` | Keep it (it is right for launch too); with `FRESH_MS` back at 60 s it costs one R2 read per cold isolate |
| 3 | An unchanged store's snapshot is rebuilt every **60 minutes** (was 20); a prepared copy answers up to 70 minutes (was 30). A change still rebuilds its store at the next minute | migration `20261225050000_egress_snapshot_every_60_minutes.sql` | `docs/handoff/revert-egress-2026-12-29.sql` (copy into `supabase/migrations/` with a new timestamp, apply; put line 87 of `docs/public-snapshot-test.sql` back to 31 minutes) |
| 4 | No live page checks, Lighthouse, shopping probe, integrity export or session export until 29 Dec | rule, nothing switched | none needed |

Not changed, on purpose: the nightly loop (order-site check, stock hiding, re-prices, offers, daily offers: about 20 MB a night for all five
stores, nothing in it is heavy) and the Taager sync import (uploads only).

What a visitor sees differently until 29 Dec: a price change or a product hidden for stock can take up to 30 minutes longer to show. Ordering is
off, and the order endpoint always prices from the live database, so nothing can be charged from a copy.

### Expected egress

- With **no product builds**: nightly loop 0.02 GB + storefront, owner pages and this session's own read-only SQL 0.01 to 0.02 GB =
  **about 0.03 to 0.04 GB a day**, so about 4.70 GB when the quota resets.
- **One day of builds like 24 Dec costs about 0.2 GB on its own.** Two such days before 29 Dec would pass 5 GB whatever the website does.
  So until 29 Dec: no product builds, no order-site reruns beyond the nightly one, no "integrity export". A Taager sync by the owner is fine
  (it uploads); the work that follows a sync (new products, builds) waits for the products session on 29 Dec.
- For the products session: the lasting fix is to do the catalogue ingest inside the database (one SQL function instead of reading 4,463 rows
  out and writing them back), and to ask only for the columns a step uses. That would cut a build from about 100 MB to a few MB.

## 2. Audit (25 Dec, from the code and the database; nothing live was opened)

Two read-only helpers went through the storefront code (pages, tokens, where products are promoted) and the SEO and words. Ranked by
what it costs in delivered orders.

| # | Finding | Evidence | Decision |
|---|---|---|---|
| 1 | **The product page can open on a phone with no way to buy on screen.** The buy bar appears only after the main button has scrolled off the top, the tab bar is hidden there, and the button sits under a full-width picture, title and price | `BuyBox.tsx:34`, `styles.css:287` | The buy bar is there from the first screen on phones: price, delivery fee, button |
| 2 | **The delivery fee is not next to the price.** It is in a card after the bullets; tiles and the buy bar never show it. For cash on delivery the total at the door is the price | `ReleasedProductPage.tsx:79` | One line under the price: fee (or "free delivery"), total at the door, "pay on delivery", delivery time: from `customer-service-copy` facts only |
| 3 | **Daily offers show on the home page only with 4 or more offers.** Today: Saudi Arabia 11, Egypt 7, UAE 1, Oman 1, Iraq 0. The nightly note even says "the section shows just those" for 2 | `DailyOffers.tsx:21` (`DAILY_HOME_MIN=4`), `brain_briefs` | See section 3 |
| 4 | **Search has weak cards**: the overlay shows a box icon instead of the photo; the search page has its own card (cropped photo, no offer price, no add button); its "Yawmiyati's picks" sort sorts by a field nothing fills | `StoreSearchOverlay.tsx:74`, `ApprovedProductExperience.tsx:98` | One card everywhere (`ProductTile`), photos in the overlay, drop the dead sort |
| 5 | **It will not scale to 3,000 products.** The browser reads the whole catalogue 100 at a time on almost every page, and search, offers and set pages put all of it in the HTML. Section HTML holds 16 products; the rest sit behind a button with no address | `public-catalog.ts:99`, `page-seed-loader.ts:42` | Section pages get real pages (`?page=2`, linked, in the HTML); the full catalogue is read only by search; later a search answered by the database |
| 6 | **The order form**: region comes after notes, the send button is greyed out without saying what is missing, fields are not marked required | `ShopCartPage.tsx:212` | Order: name, mobile, region, city, address, notes; errors named under each field; a summary with the total at the door above the button |
| 7 | **"Order now" gives no sign that ordering is not open**; she learns it in the cart | `BuyBox.tsx:44` | While the switch is off the button says "add to cart" and the note sits beside it |
| 8 | **Headlines say nothing a shopper needs**: no cash on delivery, delivery or returns in the hero or the top strip; the hero text is hidden on phones | `market-experience.ts:45-60`, `MarketPreview.tsx` | Section 4 |
| 9 | **Menu and tab bar are thin**: five links, no section list, "sections" only jumps to an anchor on the home page, no delivery or returns link | `StoreChrome.tsx:22` | A sections sheet with photos; help, delivery, returns in the menu |
| 10 | **Structured data is wrong or missing in places**: a product with delivery included still says 28 SAR shipping; Oman, Egypt and Iraq have no return policy though the facts are confirmed; Egypt has no shipping; a handling time nobody confirmed | `structured-data.ts:35-77` | Fix from the same facts file the pages use; remove the handling time |
| 11 | **Indexing has two switches**: `INDEXING_LIVE` drives robots.txt, but `noindex` is written by hand in 45 route files | `site.ts:17`, routes | One switch: every page's robots comes from `shareMeta` reading `INDEXING_LIVE`. It stays off |
| 12 | Home page is long: two large banners, the story and the FAQ after the shelves; the country notice is missing on home, product and search | `MarketPreview.tsx:156-222` | Shorter home: hero, trust strip, sections, daily offers, shelves, one banner, FAQ link |
| 13 | The 500 error page is English and left to right | `lib/error-page.ts` | Arabic, RTL, with a way back to the store |
| 14 | Style drift: raw black, white and `#f5dab1` in the information and story pages; one-off radii (1.35, 1.5, 1.7, 2 rem); two button systems | `StoreInfoPage.tsx:42`, `styles.css` | Tokens only; one radius scale; one button set |
| 15 | Sitemaps have no `lastmod`; a failed catalogue read gives an empty sitemap cached for an hour; empty sections are listed; offers pages have no hreflang; no `ItemList` on sections | `endpoints.ts:45-62` | Fix all five |
| 16 | "In demand these days" and "limited quantity" come from supplier-wide signals, not our sales | `shop-copy.ts:50,79` | Reworded to what is true ("new", "low stock at the supplier" is not said), or removed |
| 17 | No human contact (no WhatsApp number) | owner's list | Waits for the owner's number; the page design leaves the place for it |

Already right: real 404s, merged products answer 301, sort and filter stay out of the address, the customer pages hold no hard-coded Arabic,
pictures sit in fixed boxes, money formatting, contrast checks in CI.

## 3. Daily offers: why only Saudi Arabia (and now Egypt)

- The database makes daily offers for every store every night (`brain_daily_offers_*`); they are real (a markdown really charged, a quantity
  price, free delivery on one product). Live today: Saudi Arabia 11, Egypt 7, UAE 1, Oman 1, Iraq 0 (Iraq had 5 yesterday, has 2 tomorrow).
- **Cause 1 (website, mine):** the home page hides the day's offers under 4 (`DAILY_HOME_MIN`). The small stores (93 to 222 products) rarely reach 4.
  Fix: the section shows from 1 offer, with a layout made for 1, 2 or 3 (wide cards, not a scroller with one lonely card); the offers
  page and `/offers/today` already list whatever exists; when there is none, the section is absent and `/offers/today` says so honestly.
- **Cause 2 (offer rules, the products session's):** the nightly note for the UAE and Oman is "no product can carry a real daily offer at
  today's costs". With about 94 products and the profit floor, few can. More products (the fill) is what raises this; I do not touch the rules.
- Egypt has shown since its fill (7 live today).

## 4. Brand, in one place

- **Who it is for:** everyone who runs a home (men, women, families), buying for the kitchen, the house, the children and themselves, on a phone,
  paying cash at the door. Not a marketplace: a small, chosen range where every product has been looked at.
- **Promise:** useful things for every day, at a clear price, paid for when they arrive.
- **Slogan (kept):** «تفاصيل صغيرة تجمّل يومك». **Hero line (new, says what the store does):** «كل ما يحتاج إليه بيتك، والدفع عند الاستلام».
- **Three hooks, all true today:** cash on delivery only; the delivery fee is shown before you order; we call to confirm before we ship.
  Returns are said per country from the confirmed windows (7 days Saudi Arabia and UAE; 15 Oman, 14 Egypt and Iraq for a defective or different product).
- **Tone:** warm, plain, exact. No urgency that is not a real end time, no "best seller" without our own sales, no medical words.
- **Palette and fonts:** kept. Berry rose on ivory with saffron for offers passes AA everywhere, is already distinct from the blue and yellow
  marketplaces, and El Messiri and Readex Pro are self-hosted and preloaded. Changing them would cost speed and recognisability for no gain.
  What changes is discipline: one radius scale (12, 16, 24 px and the pill), one button set, tokens only.

## 5. Build order

1. **Egress saver** (PR 747). Done when merged and the migration is applied.
2. **"Not featured" choke point** (`src/lib/store/featured.ts`, one helper used by every promotion surface) + **daily offers from 1 offer**.
3. **Product page for cash on delivery**: fee and total under the price, buy bar from the first screen, honest "ordering opens soon" state.
4. **One product card** in search, overlay and shelves; dead sort removed.
5. **Order form** (while switched off): field order, named errors, total at the door.
6. **Home, menu, tab bar, sections sheet, shorter home**; hero and trust strip words.
7. **Section pages with real pages** (scale), `ItemList`, sitemaps, structured data from the facts file, one indexing switch.
8. **Words pass** over every dictionary; Arabic 500 page; style drift.
9. **Local speed pass**: Lighthouse on the local build for each page type, fixes, numbers here.

Each step: local build, tests, screenshots at 390 and 1280 px from the local build with fixtures, PR, merge, deploy. No live checks before 29 Dec.

## Log of steps

1. **Egress saver**: PR 747 merged 25 Dec 04:5x UTC (`verify`, `database`, `responsive` green); migration `20261225050000` applied with Staging SQL
   (run 51727026133, success). The storefront deploys from `main` by Cloudflare's own build. No live check was run.
2. **Local shop** (`scripts/local-shop/`): the real storefront on fixtures, with a stand-in for the database's public functions, a screenshot
   script (390 and 1280 px) and a README. The fixtures are one small read (0.5 MB) of each store's public answers. Every picture and every
   Lighthouse run until 29 Dec comes from here.
3. **Not featured + daily offers from one offer** (PR 748): see the two sections above. `DAILY_HOME_MIN` 4 to 1; under 4 offers the home
   section draws wide cards (full width on a phone; beside the heading from 1024 px). Checked locally with 1 (UAE), 2 and 3 offers at 390 and
   1280 px. Tests: 186 files, 1,293 pass.
   Merged 25 Dec (`verify`, `database`, `responsive` green; squash `3877f15`). No migration.
4. **Product page for cash on delivery** (PR 749, build-order step 3). Changed:
   - Under the quantity choice the buy box states the delivery fee and **the total at the door** for the chosen quantity («التوصيل 28 ر.س»,
     «المجموع عند الاستلام 137 ر.س»). The fee is the store's own (`delivery-fees.ts`, the amounts the service pages already state).
     Egypt states «من 95 ج.م حسب المحافظة» and no total, because the fee is known only once a governorate is chosen. A product whose
     price includes delivery keeps its own note and shows no fee box. When the cart with this choice earns free delivery the box says
     «مجاني» and the total drops, so it never disagrees with the free-delivery bar (`doorTotal` in `BuyBox.tsx`).
   - The buy bar is on screen **from the first screen** on phones (it was shown only after the main buttons had scrolled away); it steps
     aside while the main buttons are visible. It also names the delivery fee. The page keeps 76 px free at its end so the bar never
     covers the footer.
   - While ordering is off the buy box says so under the buttons: «الطلب يُفتح قريبًا، واختياراتك تبقى في سلتك.» (it used to say it only
     in the cart). The line uses the slot of the "added to cart" line, so nothing moves.
   - Checked in a local browser at 390 px: bar visible on the first screen, hidden with the buttons on screen, back at the page end; no
     sideways scroll; 3 pieces gives 277 with the fee and the free-delivery bar says 51 left. Tests: 187 files, 1,299 pass
     (`src/test/door-total.test.tsx` is new). Dictionary guard passes (769 strings per store).
   - Finding 7's first decision (the button would say "add to cart") was dropped: both buttons stay, so nothing moves when the
     switch is read, and the note sits under them.
   Merged 25 Dec (`verify`, `database`, `responsive` green). No migration.
5. **Search overlay and order form** (PR 750, build-order steps 4 and 5).
   - Finding 4 was partly out of date: the search page already uses the one card (`ProductTile`), and the section sort has no dead
     choice. What was wrong was the overlay: results showed a box icon, the rows ran off the left edge at 390 px (titles cut by the
     screen), the search box drew two clear controls, and prices read «109.00» where cards say «109». Now: the product photo, a
     two-line title, one «مسح» button, the same price format as the cards, no sideways overflow.
   - Order form: the region choice sits between the mobile number and the city (it came after the notes); required fields are
     marked for screen readers; **the send button is never a dead grey button**: pressed with something missing it names every
     missing field under that field, moves to the first one, and says «أكمل البيانات المشار إليها لإرسال الطلب.»; the line goes
     away once nothing is missing. Nothing about pricing or sending changed, and ordering stays off.
   - `scripts/local-shop/mock-supabase.mjs`: `CHECKOUT_ON=1` draws the order form locally (there is no order function in the
     stand-in, so nothing can be sent).
   - Checked in a local browser at 390 and 1280 px: 6 of 6 overlay results carry a photo; an empty form names 5 fields and focuses
     the name; with only the region missing the focus goes to it; page width equals the screen. Tests: 188 files, 1,302 pass.
   Merged 25 Dec (`verify`, `database`, `responsive` green). No migration.
6. **Egress, second finding: CI and the local shop were reading the real project** (PR 751). The gateway log for 25 Dec 04:00 to
   06:00 UTC showed 934 requests for studio pictures (`/storage/v1/object/public/product-media/studio/...`, user agent `node`,
   from GitHub's and this session's machines) and about 250 `public_catalog` reads. Cause: the "Storefront browser QA"
   job (`responsive`, on every pull request) starts the storefront with no database address, so it read the live catalogue and
   downloaded every studio picture it drew; the local shop did the same for pictures. Mostly small files (7 to 70 KB, served by
   Supabase's CDN), so roughly 20 to 40 MB today, but it grew with every pull request. Fixed:
   - `studioUpstream()` in `product-media.ts`: studio pictures follow the configured database address. On the deployed store the
     address is unchanged (test added), so nothing changes there.
   - The stand-in answers studio pictures: locally each file is read once and kept in `scripts/local-shop/.pictures/` (ignored by
     git); with `PICTURES=off` (CI) it reads nothing and answers a grey square.
   - The `responsive` job now runs the storefront against the stand-in and the committed fixtures. `scripts/browser-qa.cjs` passes on
     it locally (25 of 25 store and width combinations). **This one stays after 29 Dec** (it also makes the job independent of the
     live catalogue).
7. **Top strip** (same PR): the strip above the header said the slogan on every page; it now says how to pay and what delivery
   costs, from the confirmed facts («الدفع عند الاستلام · التوصيل 28 ريالًا للطلب كله»; Egypt «من 95 جنيهًا»). The slogan stays in the
   hero and the footer. Dictionary guard: `service.topStrip` is a per-country fact line (771 strings per store, guard passes).
   Merged 25 Dec (`verify`, `database`, `responsive` green; the `responsive` job ran on the stand-in). No migration.
8. **Menu, sections tab, hero line** (PR 752, part of build-order step 6).
   - The phone menu lists the store's sections (the ones with 3+ products, from the page's own data, no extra read), then all
     products, offers, «الدفع والتوصيل والاسترجاع», the help centre and the story. It had five links and no section.
   - The tab bar's «الأقسام» opens that menu on whatever page she is; it used to jump to an anchor on the home page.
   - Hero line: «كل ما يحتاج إليه بيتك» / «والدفع عند الاستلام» (was «كل يوم يستحق لمسة أجمل»). The slogan stays in the footer and story.
   - Checked locally at 390 px on the Saudi home page and an Egypt section page: 10 sections and 5 links, page width equals the
     screen. Tests: 188 files, 1,304 pass.
   - Still open in step 6: a shorter home page (two large banners, story and FAQ after the shelves).
   Merged 25 Dec (`verify`, `database`, `responsive` green). No migration.
9. **Section pages with real addresses; structured data from the facts** (PR 753, part of build-order step 7).
   - `/<store>/c/<section>?page=N`: page N's 16 products are in the first HTML, with a real link to the next page and to the
     previous one. With the page running, «عرض المزيد» still adds the next 16 below without leaving. Pages exist for the section
     as listed; with a sort or a filter the button works as before. A page past the end shows the first page. Checked locally:
     page 2 of the Saudi home section shows «17 - 32 / 42», no hydration error, the next link is `?page=3`.
     Not done yet: the page still carries the whole section's rows in its data, and the address in `canonical` is page 1's.
     Both matter only when sections pass a few hundred products; trimming the data to one page is the follow-up.
   - Product structured data: a product whose price includes delivery states a delivery rate of 0 (it stated the store's fee);
     Egypt states its governorate range (95 to 105); the handling time nobody confirmed is gone. Finding 10's "no return policy
     for Oman, Egypt, Iraq" stays as it is on purpose: their window is for a defective or different product only, and the
     schema's return window would promise more than that.
   - Tests: 188 files, 1,306 pass.
   - Still open in step 7: sitemaps (`lastmod`, a failed read cached as an empty file, empty sections listed), `ItemList` on
     section pages, hreflang on offers pages, one indexing switch (it stays off).
   Merged 25 Dec (`verify`, `database`, `responsive` green). No migration.
10. **First local Lighthouse numbers** (build-order step 9, first pass; no change made). How: `VITE_YAWMIYATI_SUPABASE_URL=https://127.0.0.1:54399
    bun run build`, then `wrangler dev` inside `.output` (with `NODE_EXTRA_CA_CERTS` set to the stand-in's certificate), then
    `lighthouse@12` with the phone preset and `--ignore-certificate-errors`. One run per page, main as of PR 752 plus PR 753.

    | Page | Performance | Accessibility | Best practices | LCP | CLS | TBT |
    |---|---|---|---|---|---|---|
    | Saudi home | 89 | 100 | 100 | 1.9 s | 0 | 410 ms |
    | Egypt home | 98 | 100 | 100 | 2.4 s | 0 | 60 ms |
    | Saudi kitchen section | 99 | 100 | 100 | 2.0 s | 0 | 50 ms |
    | Saudi product page | 99 | 100 | 100 | 1.8 s | 0 | 10 ms |

    What these do not prove: the machine is local (no network distance), studio pictures were grey squares, and each page was run
    once (the Saudi home page was the first, cold run: its 410 ms blocking time needs three runs before it is called a finding).
    The SEO score is 69 on every page only because indexing is off (`noindex`), as intended. The live numbers come after 29 Dec.
11. **Shorter home page** (PR 754, the rest of build-order step 6). Owner: "go ahead with the home page".
    - Each shelf shows 6 products and "see all" (it was 10); the page holds 6 shelves in all, counting the "in demand" and "new"
      shelves (it was one per section, 8 in Saudi Arabia); the closing grid is 4 more picks (it was 8). No product repeats.
      Every section is still one tap away in the strip under the opening picture and in the menu.
    - The two large banners stand side by side on a phone (190 px high instead of two stacked 260 px ones); the story block
      loses its photo on a phone. Story and questions were already after the shelves.
    - Measured on the local shop at 390 px: Saudi home 9,273 px before (start of the session), 7,542 px before this step,
      6,234 px now; Egypt 6,487 to 6,234; Iraq 5,746. No sideways scroll.
    - Lighthouse, phone, three runs each on the Saudi home page (local production build, grey studio pictures):

      | | Performance (runs) | LCP | Blocking time | CLS | DOM nodes | Page weight |
      |---|---|---|---|---|---|---|
      | Before | 96, 99, 98 | 1.85 s | 135 ms | 0 | 2,132 | 1,360 KB |
      | After | 99, 99, 100 | 1.84 s | 54 ms | 0 | 1,185 | 1,164 KB |

      The 89 of log step 10 was a cold first run, not a finding.
    - Tests: 188 files, 1,307 pass (one new: six shelves of at most six, four more picks, no repeat).
    - Not changed: the footer (705 px on a phone) and the questions block (700 px); the "in demand" shelf's title waits for
      the words pass (step 8), where signals not based on our own sales are reworded or removed.
    Merged 25 Dec (PR 754, `verify`, `database`, `responsive` green).
12. **Shorter footer and questions block on phones** (PR 755; a helper built it in its own copy, reviewed here).
    - Footer at 390 px: 793 px before (the 705 of step 11 was the placeholder height, not the real one), 373 px now. The name
      and the country pill share a row; the two link groups are closed `<details>` on phones (609 px with both open); the five
      stores stay on one row. All 14 links are still in the HTML, each 44 px high. From 640 px up it is the same open columns
      as before (322 px at 1280), with JavaScript off too. The footer's placeholder height went from 640 to 320 px.
    - Questions at 390 px: 700 px before, 436 px now: a tighter intro and one card of closed rows. Every question stays (the
      tests require them). Desktop unchanged (535 px).
    - No words changed. No sideways scroll at 320, 360, 390, 430 on home, product and cart. Local browser QA 25 of 25.
    - Known limits: browsers older than about Chrome 131, Safari 18.4 or Firefox 143 show the wide footer's groups closed for a
      moment until the script opens them; on phones a screen reader may announce the group titles as buttons.
    - Tests: 189 files, 1,319 pass.
    Merged 25 Dec (PR 755, `verify`, `database`, `responsive` green).
13. **Sitemaps, one indexing switch, section pages that carry one page** (PR 756; two helpers, combined and tested together here).
    - **One indexing switch, still OFF**: `src/lib/seo/indexing-switch.ts` holds `INDEXING_LIVE=false`; `indexing.ts` holds every
      rule that reads it (each page's robots tag through `shareMeta`, robots.txt, the `X-Robots-Tag` header). No route writes its
      own robots tag any more. Cart, checkout, order, search, admin and pages that found nothing stay noindex whatever the switch
      says. Tests call every route's real head with the switch off, and with it mocked on. The guards
      `check-storefront-truth.mjs` and `check-m4g-release-boundary.mjs` fail unless it is `false`: launch means changing that
      line and those two guards, with the owner's yes.
    - **Sitemaps**: a failed catalogue read answers 503 with `no-store` and `Retry-After: 300` (store sitemaps, both feeds,
      llms.txt) instead of an empty file that could be cached; a store with no products still answers 200. A section is listed
      only when the store holds 3+ products in it. `/offers` has hreflang in the sitemap and in its head. `lastmod`: none is
      written, because the public catalogue carries no date; the code writes one when a row carries a past `updated_at`
      (**for the products session**: expose `updated_at` in `public_catalog` if a trustworthy date exists).
      Sitemaps are still served while indexing is off (the QA reads them).
    - **Section pages**: the page's data holds only the 16 products shown, plus the counts the first paint needs (total, on-offer,
      sub-sections); it was every product of the section. A test shows the size is the same for 3,000 products as for 120.
      Sort, filters and "more" answer when the quiet catalogue read lands; if it fails, "more" follows the real `?page=N+1`.
      `?page=N` past the end redirects (302) to the section. Page N has its own canonical, `prev`/`next`, and a title
      «الصفحة 2 | …»; it carries no hreflang (another store may not have that page). `ItemList` structured data lists the page's products.
      Measured on the local dev server: `/sa/c/home` 114,406 to 110,141 bytes with about 4 KB of new ItemList (the fixture
      section has only 42 products, so the gain shows at scale, not here); 0 hydration errors; no sideways scroll.
    - Tests: 192 files, 1,355 pass; tsc errors 2,154 (2,159 before).
    - Risk to watch after 29 Dec: llms.txt answers 503 if any one store's read fails; a malformed catalogue row now gives 503
      on feeds and sitemaps instead of an empty file.
    Merged 25 Dec (PR 756, `verify`, `database`, `responsive` green).
14. **Words pass, first application** (PR 757, build-order step 8). Owner: "apply the words audit once it is ready". The audit
    and what was done with each row are in `docs/handoff/WORDS-AUDIT-2026-12-25.md` (section 9 lists applied, waiting, skipped).
    - **Signals not based on our own sales**: the shelf «مطلوبة هذه الأيام» (the supplier's stock movement) is now «من اختيارات
      يومياتي»; the «الكمية محدودة» chip (the supplier's low-stock flag) is gone from the product page; «وصل حديثًا» is «أُضيف
      حديثًا»; the search page's "popular" sort, which sorted by nothing, is removed; «وفّر أكثر» is «عرض الكمية»; «الأكثر
      توفيرًا» is «أقل سعر للقطعة»; the free-delivery line no longer reads as every order; «اليوم فقط» pressure removed from the
      daily offers intro. The free-delivery bar's wrong screen-reader label is fixed.
    - **Promises made smaller or accurate** (audit 3.2 to 3.5, 3.13, 3.15): no promise of a second call, the order number line,
      the privacy page names the fulfilment partner and no WhatsApp step that does not exist, the footer year follows the
      calendar, the hero description says the "everything" claim once.
    - **Address form**: six feminine forms in the dictionaries and fifteen in the preview pages fixed; the guard now fails
      feminine nouns, «اشتري», «استكشفي», demand and scarcity words, «اليوم فقط» and the two call promises.
    - **One word per thing**, and about 95 hard-coded Arabic strings moved into the dictionaries (new `preview-copy.ts`); the
      assistant's section list is built from the store's listed sections (it named a fashion section); 16 unused keys and two
      dead files (`catalog.ts`, `cart.tsx`) deleted. The top strip uses a short fee («التوصيل 28 ر.س», Egypt «من 95 ج.م»).
    - **Changed here after the helper**: its hero description added «باختيارات نراجعها واحدًا واحدًا» (a new claim); replaced
      with «... في متجر واحد.».
    - **Untouched on purpose**: the returns, delivery and payment sentences.
    - **Waiting for the owner** (not applied): «الطلب يُفتح قريبًا» has no date; Egypt and Iraq returns sentences mention
      replacement and keeping the invoice; the payment sentence does not say "cash"; the brand story's origin as a content
      space; the assistant answering pain questions with wellness products; `g:brand` «يومياتي» in the shopping feed; the
      Saudi, UAE and Egypt delivery times; set headings. Also open: `?catalog=preview` opens on any host.
    - Tests: 194 files, 1,365 pass; dictionary guard 829 strings per store; tsc errors 2,153. Home page at 390 px is now
      5,622 px (Saudi) with the shorter footer and questions block.
    Merged 25 Dec (PR 757, `verify`, `database`, `responsive` green).

### Owner decisions on the audit's open items (25 Dec 2026)

1. «الطلب يُفتح قريبًا»: keep until launch.
2. Egypt and Iraq returns: only what the confirmed record says (no replacement, no "keep the invoice").
3. Payment: cash on delivery; say «الدفع نقدًا عند الاستلام».
4. Brand story's origin as a content space: **not answered yet** (the message carried an unfilled placeholder). Untouched until he says "true" or "remove it".
5. Assistant: never answers pain or health questions with products; says it cannot give health advice and suggests a doctor.
6. Shopping feed: a real brand only when the product page confirms it is genuine; otherwise no brand field; never «يومياتي».
7. Delivery times: only times in the confirmed per-country facts; none confirmed, none shown.
8. Preview catalogue: only on staging and for the signed-in owner.

### Work order from the owner (25 Dec 2026, weekly allowance until Saturday 11 pm)

Up to 4 helpers in parallel, local builds and fixtures only, no live checks before 29 Dec. After the current plan (500 page,
style drift, Lighthouse per page type in five stores): (1) product page template perfected; (2) 3,000+ products per store:
fixture, then home, sections, search, filters, sorting fast and clear, sub-sections; (3) every page in five stores polished;
(4) ads readiness built and off (Pixel + Conversions API with deduplication), plus landing quality for ad traffic;
(5) order-status tracking ready on fixtures, plus a per-product owner report; (6) accessibility and RTL pass, 320 to 430 px
and desktop; (7) final consistency review. The day's report at the end; if the allowance runs low, write where it stopped.

- **Wave 1 (started 25 Dec)**: owner decisions 2, 3, 5, 6, 7, 8 with the 404 and 500 pages; style drift (one radius scale,
  one button set, tokens only); a 3,200-product fixture with a speed harness and numbers for every page type; ads readiness.
- **Wave 2 (next)**: product page template; scale fixes from wave 1's findings; order-status tracking; every page polished.
- **Wave 3**: accessibility and RTL; ad landing quality; final consistency review.

15. **Ads readiness, built and switched OFF** (PR 761; a helper, reviewed and tested here). Owner's document:
    `docs/handoff/ADS-READINESS.md`.
    - What existed (PR 700): a Pixel and `/api/meta-events` with a shared event id, switched only by a Pixel ID being present.
    - Now: one switch, `ADS_LIVE=false` in `src/lib/analytics/ads-switch.ts`, gates the browser Pixel and the Worker's
      Conversions API. Off: no Meta script, no request to Meta, no `_fbp`/`_fbc` cookie; the route answers 204 without reading
      the body. A guard test fails unless it is `false`.
    - Settings the owner adds later: `VITE_META_PIXEL_ID` (optional per store `VITE_META_PIXEL_ID_SA|AE|OM|EG|IQ`), the Worker
      secret `META_CAPI_TOKEN`, optional `META_TEST_EVENT_CODE`. Missing settings stay silent.
    - Events: PageView, ViewContent, AddToCart, InitiateCheckout (order screen opened with items), Purchase (id
      `purchase.<order number>`, once). The same event id goes to the Pixel and the server. Only after consent.
      Value and currency are the price shown; never a cost or profit. The endpoint requires same origin, an allow-list, 4 KB,
      90 events a minute per address; failures never break a page or an order.
    - Built, not wired: sending delivered / refused / returned later as server events with the same order id
      (`meta-order-status.ts`), so ads can be tuned for delivered orders.
    - **Owner decisions open**: (a) hashed phone and name at Purchase are built but locked by a second constant
      (`ADS_HASHED_CONTACT=false`), because the consent text today promises only shopping events and an anonymous id; unlocking
      needs a changed consent sentence (proposed in ADS-READINESS.md). (b) nothing else.
    - Notes: Iraqi dinar amounts follow `markets.ts` (3 minor digits). With ads on and no PostHog key the consent prompt will
      appear. Purchase relies on `sendBeacon` just before the page changes. Graph API version pinned at v21.0.
    - Tests: 196 files, 1,381 pass; tsc errors 2,089 (2,153 before).
16. **The owner's decisions of 25 December, applied** (a helper, corrected once and reviewed here; record in section 10 of
    `WORDS-AUDIT-2026-12-25.md`).
    - Returns, Egypt and Iraq: only the confirmed 14 days for a defective or different product; replacement and "keep the
      invoice" removed; README in step. Left for the owner: Saudi Arabia's «وحقوقك النظامية محفوظة».
    - Payment: «الدفع نقدًا عند الاستلام فقط. الدفع الإلكتروني غير متاح عبر الموقع.»; the order thanks line and the footer
      description say «نقدًا» too.
    - Assistant (site, WhatsApp, edge function): a question that asks for health advice, treatment, suitability or safety, or
      names only a condition, gets «لا أستطيع تقديم نصيحة صحية، والأفضل أن تسأل الطبيب…» and no products. A request for a
      product type that names a body part or condition («مدلّك لآلام الظهر», «وسادة للحامل») gets products with the ordinary
      line and no health word (the helper's first version refused these; corrected to the owner's rule). 25 and 22 test questions.
    - Shopping feeds: `g:brand` removed; `brand_verified` and `verifiedBrand()` are the hook for a confirmed brand (it refuses
      the store's name). **For the products session**: supply `brand_verified` only for a product confirmed genuine.
    - Delivery times: the only written record is `docs/archive/SUPPLIER-POLICIES-2026-11-20.md` (supplier policies the owner
      supplied, "not independently revalidated"). On it Saudi Arabia, UAE and Egypt keep their times; Oman and Iraq show none.
      **Owner asked whether that record counts as confirmed.**
    - Preview catalogue: `previewCatalogAllowed(host, ownerSignedIn)`: ignored on the production address for a visitor.
    - Standalone 500 page: brand colours, the five stores, noindex, no outside request.
17. **Style drift removed** (a helper, reviewed here; `docs/DESIGN-SYSTEM.md` updated; `node scripts/style-census.mjs --check`
    now runs in CI after the contrast check).

    | | Before | After |
    |---|---|---|
    | Radius uses off the scale | 372 of 511 | 0 |
    | Buttons on a shared class | 25 of 173 | 149 of 175 |
    | Buttons styled by hand | 127 (71 styles) | 0 |
    | Tailwind palette colours in components | 224 | 0 |
    | Font sizes off the scale | 19 (78 uses) | 0 |
    | Shadows that are not a token | 18 | 0 |

    - Radius scale: `rounded-mark` 2 px, `rounded-control` 12 px, `rounded-card` 20 px, `rounded-media` 28 px, `rounded-full`.
      Tailwind's own steps are switched off.
    - Button set (`btn-*`): primary 52 px, outline 48, quiet 44, link 44, icon 44x44; modifiers compact (44), photo, danger;
      `ym-option` is the tappable chip. One focus ring.
    - No page's height moved more than 2% (largest: offers at 1280 px, +0.33%); no sideways scroll at 320 to 430 px.
    - Visible changes: the current-section chip is blush like the other chips; the story and info hero accent is pink instead
      of sand; the desktop chooser headline is 36 px (was 44); owner pages use the gold, success and destructive tokens.
    - Left: 60 one-off spacing values (reported, not checked); `components/ui/button.tsx` is unused; the consent bar's
      restyled buttons were not seen in a local picture.
    - Pictures: `/tmp/claude-0/s/292792230009/scratchpad/style-shots/` (not kept after the session).

### Two additions from the owner (25 Dec 2026)

1. The brand name may change before launch (keep Yawmiyati for now): brand name, logo, domain, slogan and social links in one
   configuration place; a rename is one change plus new logo files; list what cannot be made configurable.
2. Snapchat ads will be the main channel: Snap Pixel and Snap Conversions API with deduplication behind the same ads switch
   (off); product pages fast for in-app traffic from Snapchat, Instagram and Facebook.

18. **The brand in one configuration place** (a helper, reviewed here). Owner's document: `docs/handoff/BRAND-RENAME.md`.
    - `supabase/functions/_shared/brand.ts` is the one source (the storefront re-exports it from `src/lib/brand.ts`; edge
      functions import it directly): Arabic and Latin name, the wordmark's mark, domain and other domains, the connector
      domain, slogan, descriptions, six logo and icon paths, theme colours, social links (empty), support WhatsApp (empty).
      About 110 brand literals in 47 files now read it. The dictionary output, robots, sitemaps, llms.txt, feeds, structured
      data and the 500 page are identical before and after: the store still reads Yawmiyati everywhere.
    - Proof: 23 tests render the store as «نوارة» / Nawara / nawara.example and find no «يومياتي»;
      `bun scripts/check-brand.ts --check` (in CI) fails on a brand literal written outside the config.
    - New, unseen today: a footer social row and Organization `sameAs`, drawn only when `social` is filled; one new word
      «تابعنا» (`chrome.footerSocial`).
    - **A rename is**: edit that file; replace the six logo files; a human look at the phrases the document lists (95 phrases
      per store carry the name; the story's feminine verbs, the pun «والبقية من يومياتك», the slogan's «يومك» echo, chip labels
      and the wordmark's width at 320 px); search-and-replace in 46 test files.
    - **Not configurable** (reasons and cost in the document): DNS and the Worker's routes; the connector sites and Taager
      store names; product pages already written in the database (a rewrite pass); Supabase function names, database objects,
      environment variable names; browser storage keys (renaming loses saved carts, consent and chosen store); event names,
      the `ym-` class prefix, the Worker, bucket, repository and workflow names; ad accounts and pixels; the bookmarklets and
      the connector plugin. There is no generated share card (photos only).
    - Not checked here: `deno check` (CI's `verify` runs it); CLAUDE.md section 4 needs a row for the brand config.
19. **Snap Pixel and Snap Conversions API, behind the same switch (OFF)** (a helper, reviewed here). `ADS-READINESS.md` now
    puts Snap first.
    - One spine: `track()` → `ads-dispatch.ts` makes one event id and hands it to each active channel; a channel is active only
      when `ADS_LIVE` is on and its own settings exist, so Snap can run alone. Routes `/api/snap-events` and `/api/meta-events`
      share one server helper; each refuses the other's event names.
    - Snap events: PAGE_VIEW, VIEW_CONTENT, ADD_CART, START_CHECKOUT, PURCHASE with `client_dedup_id` equal to the server's
      event id; the click id `ScCid` is kept like `fbclid`; `_scid` only after consent. Settings for later:
      `VITE_SNAP_PIXEL_ID` (optional per store), Worker secret `SNAP_CAPI_TOKEN`, optional `SNAP_TEST_EVENT_CODE`.
    - In-app browsers: pixels load after the page is idle, never in the head; events use `sendBeacon` with a fetch-keepalive
      fallback and flush when the page hides; `inAppBrowser()` recognises Snapchat, Instagram and Facebook (an analytics
      property only).
    - **To verify before switching on** (14 rows in the document): the Pixel snippet and parameter names (Snap's Pixel
      documentation page did not load; the server side follows the Conversions API documentation as read on 25 Dec);
      `num_items` as text; the `_scid` cookie's format; a 200 answer with `INVALID` is still counted as sent.
    - Gaps: one Snap Pixel per page load (with per-store ids, a shopper who changes store without a reload gets server events
      only); no Snap delivered / refused events yet; hashed phone stays locked with Meta's.
    - Tests together with step 18: 202 files, 1,521 pass.

    Steps 18 and 19 merged 25 Dec (PR 764, `verify`, `database`, `responsive` green).
20. **Product page template, as a landing page** (a helper, reviewed here; pictures looked at 390x844, 360x640, 320 and 1280).
    - Order on a phone: strip, header, picture (dots instead of thumbnails; breadcrumbs moved to the page end; a 4:3 frame when
      the viewport is under 740 px tall, as in in-app browsers); title, price, one benefit line, with the buy bar on screen
      from the start; buy box and free-delivery bar; a facts box (payment and the confirmation call, delivery fee, returns
      window, with the full sentences and the policy link one tap away; Egypt's "parcel cannot be opened" note); benefits,
      set contents, then folding parts with the first open (about, in the box, how to use, specifications, questions);
      assistant button, section link, related and complete-the-set. The page is the same for every visitor.
    - Missing facts: each part draws only when it has data. A page with no description is now a full page with its buy box
      (it used to fall back to an old page without one). No warnings part: the data has no such field.
    - Lighter first load: the product route has its own frame (`StoreProductPage`) and no longer loads the home page's code;
      recommendations load near the viewport; the free-delivery bar at idle; the catalogue is read once, not twice.
      Production build, phone preset: JavaScript 310 to 290 KB, requests 77 to 68 (Saudi), 74 to 65 (Egypt); performance
      97 to 100, LCP 1.7 to 2.0 s, CLS 0 before and after (timing differences are machine noise; bytes and requests moved).
      Left: the 145 KB framework chunk and three font files.
    - Tests: 204 files, 1,540 pass; style, contrast, brand and dictionary guards pass (835 strings per store); local browser QA
      25 of 25; no sideways scroll at 320 to 430 px.
    - Not seen locally: the consent prompt (a block at the top of a phone product page, it will push the picture down when an
      analytics key exists); set pages; fixture mode through its new lazy import.
    - **Open**: every product view still asks the database for `public_editorial_page`, which replaces the product page when
      it answers. To check after 29 Dec whether any such page exists; if none, remove the read (one request less per view).
      Recommendations now come in rank order.

21. **Order-status tracking, ready and dark** (a helper, reviewed here). Owner's document: `docs/handoff/ORDER-STATUS.md`.
    - What existed: `order_tracking` filled by the nightly poll of each connector site's WooCommerce orders; no history, no
      guard on transitions (the newest reading overwrote), no manual correction, no status for the customer, no rates.
    - Migration `20261229070000_order_status_tracking.sql` (additive; **NOT applied**: to apply with Staging SQL on or after
      29 Dec, see below): statuses placed, confirmed, shipped, delivered, plus cancelled (before shipping), refused (at the
      door) and returned (after delivery); an append-only history; a guard that allows only real transitions, ignores a
      repeated report and never moves an order backwards; a mapping table from the order site's status names to ours;
      an owner-only correction with a reason; `public_order_status` (order number plus the order's own event id, no personal
      data, no cost); `brain_order_status_report` (owner only); a queue of delivered / refused / returned outcomes for the
      ads code to send later.
    - Reader, dark: action `order_status` in `yawmiyati-daily` (scheduler secret only, **not scheduled**, answers
      `checkout_off` while ordering is off). The nightly run's own steps are untouched.
    - Customer: the order page shows a plain timeline with the date of each step that happened; without a status it is
      today's page. Owner (since 30 Dec 2026 `/admin` → Orders and Money; the wide table on `/admin/details` → "Order status by product": 7, 30, 90 days; placed, confirmed, shipped, delivered,
      refused, cancelled, returned; confirmation, delivery, refusal and return rates; delivered revenue and profit; CSV; the
      mapping; correction). Until the migration is applied that panel says it could not be loaded.
    - **Unknown until the G1 test**: Taager's own status names (only WooCommerce's core names are mapped; no Taager name is
      written anywhere in the repository); how a shipped parcel that never arrives is reported (stored as refused today).
      The cost of a refused parcel is not in the data: the report shows the count until the owner records the cost.
    - **Owner question**: the status shows only on the device that placed the order (the second factor lives in that browser).
      A lookup by phone and order number on any device is possible but weaker, and needs an edge function.
    - Tests: 207 files, 1,568 pass; 73 SQL tests pass locally, with the new `order-status-tracking` on 381 seeded orders.
    - To switch on later, in order: apply the migration (Staging SQL); deploy happens on merge; fill the mapping after G1;
      schedule the reader only with the owner's yes when ordering goes on.

    Step 20 merged (PR 766) and step 21 merged (PR 767), each with `verify`, `database`, `responsive` green. The session
    stopped on the usage limit after PR 767's checks; two helpers were cut off mid-work and resumed after the reset.
22. **Every other page, polished** (a helper, reviewed here; pictures looked at 390 px). Findings list:
    `/tmp/.../scratchpad/pages-polish/FINDINGS.md` (session scratch, not kept).
    - Shared parts (`src/components/store/PageParts.tsx`): PageHeader, ServiceFacts, EmptyState, Notice,
      AskAssistantButton, SectionLinks; used by the pages below.
    - Store chooser: no photograph below 1024 px; the five stores fit a phone's first screen (1,219 to 844 px); each row
      shows the currency and that store's payment and delivery-fee line.
    - Help: a text header and a confirmed-facts box (payment, delivery fee, the confirmation call, returns window), three
      groups of questions with anchor chips, an assistant button (2,819 to 2,416 px). Delivery, privacy and terms: open text
      with contents chips; Egypt's fees are one table. Decorative photographs removed from info pages.
    - Cart: on phones the total comes before suggestions; the short returns line and a policies link sit under the total;
      a shorter empty cart. Order form (seen with checkout on in a local stand-in only): one h1, a one-line summary above
      the form on phones, one facts box, the right keyboard hints. What is collected and how it is sent is unchanged.
    - Search: one count, the shared product tile, a no-result state that offers all products, the assistant, sections and a
      few products. 404: an unknown address inside a store keeps the store's header, search and tab bar; the root 404 and
      the app error are plain cards. Offers, today's offers and the story share the header and the empty state (story:
      layout only, no text changed: 4,871 to 4,082 px).
    - Combined with the brand configuration and the status timeline (three small conflicts resolved here; one brand test
      moved its wordmark check to the root 404).
    - Tests: 208 files, 1,614 pass; all six guards pass; local browser QA 25 of 25; no sideways scroll at 320 to 1280 px and
      one h1 on all 53 captures.
    - **Owner questions**: chooser rows state the delivery fee instead of "delivery inside X": keep? Info pages have no
      photographs: keep? The cart summary shows the short returns line: keep?
    - Left: unused dictionary strings (`infoAlt*`, `chooserCod`, `deliversIn`, `searchTitle`) for the consistency review.

    Step 22 merged (PR 768, `verify`, `database`, `responsive` green).
23. **Accessibility and right-to-left pass** (a helper, reviewed here). Document: `docs/handoff/ACCESSIBILITY-RTL-2026-12-26.md`
    (method, counts per rule and page type, what is left, an 8-step VoiceOver / TalkBack checklist for the owner).
    - Measured on 97 pages (19 page types in five stores, the chooser, the root 404) at 320, 360, 390, 430, 1280 (and 1440
      after), local build on fixtures. axe (WCAG 2.1 A and AA): 533 serious to 0 (cart link names; the facts list); contrast
      0 throughout. Tap targets under 44 px on phones: 1,595 to 0 (desktop 1,785 to 1,115: footer and menu links stay
      pointer-sized). Fields under 16 px on phones: 80 to 0. Captures with no h1: 25 to 0. Physical left/right classes: 16
      to 0. Seven bidi fixes (prices, phone numbers, ranges inside Arabic sentences).
    - Fixed: the phone menu, the assistant, search and the enlarged picture hold Tab, close on Escape and give focus back;
      the order bar's safe-area sides were swapped (a real fault on notched phones); cart links say the count once; the
      load-error page has an h1; scrolls started by code follow "reduce motion".
    - Visible: sort and price fields are 16 px on phones; «16 من 40» replaces «16 / 40»; some one-line links are 4 to 8 px
      taller; the cart's "decrease" at quantity 1 is named «حذف».
    - New guard in CI: `node scripts/check-rtl.mjs --check` (no physical-direction classes in the storefront).
    - Tests: 209 files, 1,652 pass; seven guards pass; local browser QA 25 of 25.
    - Not checked: a real screen reader, real phones, real pictures' alt text, the live site.
    - **Owner questions**: desktop footer links at 44 px (a taller footer)? The tab bar's «الأقسام»: a link or a button?
      Mirror the delivery-truck icon for right-to-left?

    Step 23 merged (PR 771, `verify`, `database`, `responsive` green).
24. **Scale, measured: 3,200 products per store** (a helper; tools and numbers only, no storefront change). Document:
    `docs/handoff/SPEED-2026-12-25.md`. Tools: `scripts/local-shop/make-big-fixtures.mjs` (output git-ignored),
    `speed.mjs` (Lighthouse, three runs, medians; then a 390 px browser with the CPU slowed 4x), `catalog-cost.ts`; the
    stand-in takes `FIXTURES=<folder>` and pages for real.
    - Local, phone preset, placeholder pictures, median of 3, today's fixtures to 3,200 products: home Saudi 84 to 86
      (LCP 4.36 to 3.95 s), home Egypt 87 to 90; largest section Saudi 90 to 91, Egypt 91 to 88; product Saudi 98 to 99,
      Egypt 99 to 99; **search Saudi 89 to 69 (HTML 209 to 1,272 KB), Egypt 96 to 68**. Accessibility 100 and no sideways
      scroll on every page measured. Home, sections and product pages hold; search and offers do not.
    - Findings: (1) every page's browser reads the whole catalogue (3 to 33 requests, 107 KB to 1.74 MB); (2) search and
      offers HTML carry the whole catalogue (offers 1,371 KB); (3) search runs unmemoised on the main thread (a typed word
      166 to about 500 ms); (4) product tiles take the full-size picture on phones (`srcset` has only 360w and 1200w);
      (5) a cart with items shifts (CLS 0.375 to 0.405: the footer is pushed after the cart loads). The sub-section chip
      takes about 650 ms in a 730-product section.
    - **Disclosure**: the first run made about 500 picture requests to `images.unsplash.com`, because the Worker fetches
      the lifestyle photographs there when the local bucket is empty. Not one of the forbidden hosts (nothing went to
      yawmiyati.shop, Supabase or Taager), but not local either; every later run blocks them.
    - Not measured: anything live, real photographs, real database time, the database search function (the stand-in did
      not answer it), UAE, Oman and Iraq at 3,200.
    - Fixes started in two helpers: catalogue reads, search and offers (findings 1 to 3); picture widths, the cart shift,
      the chip cost, and Lighthouse per page type in five stores (findings 4 and 5).

25. **Scale fix 1: a page asks only for what it shows** (a helper, reviewed and probed here). `SPEED-2026-12-25.md` section 7.
    - `src/lib/store/catalog-views.ts`: one pure function per thing a page shows (home shelves, a section page, search,
      related, offers, sections). The Worker answers them at `/api/public/view/<kind>?store=..` from its own copy of the
      catalogue (400 for a wrong address, 503 no-store for a failed read, never an empty 200); the server render uses the
      same functions, so search and offers HTML carry only what they show (search has `?q=&page=N` links). The browser
      asks for one view per action and falls back to reading the catalogue as before when that fails.
    - Search: typing waits about 0.2 s and the ranking runs in the Worker with the same measured ranking (relevance tests
      unchanged). The database's `public_catalog_search` adds to the quick list and is the source only when the Worker has
      no catalogue (it returns 60 rows without paging or pictures, so it cannot be the search page's source). No migration.
    - 3,200 products, Saudi Arabia (Egypt matches), local: store data per page 33 requests / 1,737 KB to 0 to 2 requests /
      0 to 23 KB; search HTML 1,282 to 155 KB, performance 63 to 89, LCP 5.28 to 3.65 s, TBT 500 to 95 ms; offers HTML 1,335
      to 212 KB, performance 73 to 95; typing letter by letter 2,466 to 975 ms (long tasks 1,948 to 122 ms). Section sort
      86 to 160 ms and "more" 115 to 90 ms: each is now one small request. The "after" runs shared the machine with other
      work.
    - Checked here: the view address answers search and section, refuses an unknown kind, store or section with 400;
      local browser QA 25 of 25; 210 files, 1,667 tests; seven guards.
    - Effect on Supabase egress once deployed: a visitor's browser no longer downloads the catalogue from Supabase; the
      Worker's cached copy serves it.
    - Left: the cart page and the opened assistant still read the whole catalogue; the Worker itself still reads the
      catalogue in 33 pages per store at 3,200 (cached). Search ranking now costs Worker CPU: to watch on Cloudflare after
      29 Dec.

    Steps 24 and 25 merged (PR 773, `verify`, `database`, `responsive` green). The session stopped a second time on the
    usage limit; the picture helper was cut off and resumed after the reset.
26. **Scale fix 2: honest picture sizes, a cart that keeps its place, Lighthouse in five stores** (a helper, combined here
    with step 25; the chip filter itself is now a server page, so only its first-row priority was kept in the grid).
    - Pictures are not resized on request: each has two ready files (Taager's `/360x360/` or the studio's `studio/360/`,
      and the full picture), so no middle width was added. The fault was `sizes="50vw"`: a 1.75x phone asked for just over
      360 px and got the full file. Each placement now states its measured width, so phones up to 2x take the 360 file;
      the first row is eager on search and on sections without their own photograph. Local: search LCP 3.78 to 2.47 s,
      section 3.50 to 2.18 s, offers 2.89 to 2.15 s; home picture bytes 2,360 to 646 KB (Saudi Arabia).
      **A 3x phone still takes the full picture**: that needs a 480 or 640 px file from both sources (owner question).
    - Cart: its place is one screen tall in every state and the waiting block draws the stored number of lines: CLS 0.373
      to 0.004 (desktop with 8 lines 0.84 to 0.001). The lines wait at most 1.5 s for the "is ordering open" answer; a
      later answer still shifts once (0.067).
    - **Local Lighthouse, phone preset, median of 3, placeholder pictures, 41 pages in five stores** (table in
      `SPEED-2026-12-25.md`): performance 94 to 100 on every page (worst: a Saudi section 94; home 95 to 97); accessibility
      100 and best practices 100 everywhere; CLS at most 0.013; slowest LCP home Saudi 2.91 s (noisy). SEO reads 66 to 69
      only because every page is noindex. No desktop Lighthouse.
    - **Disclosure**: in the helpers' first browser runs a few analytics requests (`/i/…`, passed on by the Worker to the
      analytics host) and 16 lifestyle-photo requests left the machine; both are blocked in every run since and the
      README says how. Nothing went to yawmiyati.shop, Supabase or Taager.
    - Tests: 213 files, 1,703 pass; seven guards; local browser QA 25 of 25.
    - Left: the offers page's set-collage `sizes`; `section-filter.ts`'s index is no longer used by the grid (kept with its
      test; for the consistency review to remove or reuse).

    Step 26 merged (PR 775, `verify`, `database`, `responsive` green).
27. **Final consistency review** (a helper; combined here with step 26; six page types looked at 390 px after combining).
    Document: `docs/handoff/CONSISTENCY-REVIEW-2026-12-26.md` (inventory, glossary, the fact sentences per country);
    component inventory added to `docs/DESIGN-SYSTEM.md`.
    - One set of parts: 13 duplicates merged (three top strips into `TopStrip`; six breadcrumbs into `Crumbs`, always
      starting at «الرئيسية»; one facts box `DoorFacts` on product and set pages; three question lists into
      `QuestionList`; one icon per fact `FACT_ICON`; one stand-alone link style `ym-link`). About 20 hand-sized headings
      now use `ym-h1/2/3`.
    - One voice: 18 strings nothing read were removed per store (886 to 868), none reworded; the dictionary guard gained
      `ONE_WORD` (forbidden synonyms for one thing).
    - Dead code removed: `src/components/ui/` (46 unused files), `hooks/use-mobile.tsx`, `lib/utils.ts`, two CSS rules.
      85 files, +513 / -4,585 lines.
    - Visible: paths start «الرئيسية» instead of the brand name; headings share sizes and the berry colour; the set page
      gets the product page's facts rows; questions are one joined card; stand-alone links are berry and underlined;
      daily-offer cards match product card sizes.
    - Tests: 214 files, 1,726 pass (new `consistency.test.tsx`, 23 tests); seven guards; local browser QA 25 of 25.
    - Left, marked PENDING in the consistency test: the cart page (no `Crumbs`, its h1 size, its payment and returns
      icons, two hand-styled links) and two hand-underlined buttons in the section grid. 22 labels repeated across
      dictionaries are held equal by a test, not merged. The five-store structure comparison covered server-rendered
      HTML only.
    - **Owner questions**: show the "delivers only inside <country>" notice on the home and product pages too? Should the
      cart's path say «السلة» instead of «سلة يومياتي»? Keep or remove the unread `shop.orderConfirmButton`? The top strip
      says «الدفع عند الاستلام» (short form) while sentences say «الدفع نقدًا عند الاستلام»: add «نقدًا» to the strip?

    Step 27 merged (PR 777); the end-of-day report and `SESSION-23.md` merged (PR 778).
28. **Owner's answers of 26 December, applied** (two helpers, combined and reviewed here).
    - *Remove the story*: the five story routes, `StoreStoryPage`, `brand-story.ts`, every link (header and phone menu,
      footer, the home block and its photo), the sitemap and llms.txt entries and the title strings are gone; `/sa/story`
      answers 404. On the home page the two photo banners are followed by the questions block; nothing new was added. A
      test holds that no page, feed or assistant answer tells an origin story.
    - *Delivery times of the 20 November file are confirmed, shown as "usually"*: the full sentences already had that form
      and the file's numbers. New short form in the product and set facts row: Saudi Arabia «يصل الطلب عادةً خلال يومين إلى
      5 أيام», UAE «…خلال 24 إلى 48 ساعة», Egypt «…خلال يومين إلى 5 أيام عمل»; Oman and Iraq show no time.
    - *Keep «وحقوقك النظامية محفوظة»*: unchanged, held by a test.
    - *Hashed phone for ads*: `ADS_HASHED_CONTACT=true`; `ADS_LIVE` stays false, so nothing is sent. With ads on: at
      purchase only and only after consent, the Worker sends the SHA-256 of the phone to Snap and Meta; the code that
      could hash a name, country or e-mail was removed. The privacy page has a paragraph «رقم الهاتف وقياس الإعلانات»
      worded to be true before and after ads are switched on. **Before ads go on**: the consent prompt still says
      "anonymous id" and does not mention the phone; it needs one more sentence (owner's wording decision).
    - *Top strip*: «الدفع نقدًا عند الاستلام · التوصيل …» in five stores, one line at 320 px (widest 222 of 288 px). In the
      chooser's rows the same text takes two lines at 320 px. The product facts row's label still reads «الدفع عند
      الاستلام» (a label, not the strip).
    - *Order status by order number and phone, both required*: `order_status_by_phone` (service role only), reached only
      through `yawmiyati-order` action `status`. Phones are never stored raw (orders keep an HMAC of the normalised
      number; the lookup hashes what is typed). One identical "not found" for an unknown order, a wrong phone and bad
      input; per hour 5 failed tries per order number, 10 per phone, 20 tries per caller. The answer is the order number,
      the status and the step dates only. Migration `20261229080000_order_status_lookup.sql`, **not applied** (after
      `…070000`). With ordering off no form is shown anywhere. At switch-on: add the footer and help links to
      `/<cc>/order/track`, the privacy sentence in `ORDER-STATUS.md`, and reword the page's h1 above the form.
      Known trade-off: wrong tries can lock one order's lookup for an hour.
    - *640 px pictures*: one request to Taager's picture host after 29 Dec; the studio may write a 640 px file (owner).
    - Strings per store 868 to 830 (+ the lookup block). Tests: 216 files, 1,772 pass; seven guards. `browser-qa.cjs` gained
      `QA_LOCAL_ONLY=1` (answers photo addresses locally).
    - **The owner then said: stop for now.** On 29 December, on his word: revert the egress saver; apply
      `20261229070000_order_status_tracking.sql` then `20261229080000_order_status_lookup.sql` (Staging SQL); the one
      picture-size request; the live checks.

    Step 28 merged (PR 791, `verify`, `database`, `responsive` green).
29. **Four small jobs from the owner (26 Dec), local builds only.**
    - *Consent sentence*: «بموافقتك فقط: نسجّل جلسة التصفّح مع إخفاء ما تكتبه، ونحفظ معرّفًا مجهولًا على جهازك، ونشارك أحداث
      التسوّق مع منصات الإعلان، ومعها عند إتمام الطلب رمز مشفّر لرقم هاتفك لا يُعرف الرقم منه. الرفض لا يغيّر شيئًا في تسوّقك.»
      It now matches the privacy paragraph of step 28; `ADS_LIVE` is still false.
    - *Store chooser*: the payment and fee line has its own row across each card; one line at 320 px in five stores
      (measured: 20 px tall, 254 px wide, no sideways scroll).
    - *Product facts row*: the label reads «الدفع نقدًا عند الاستلام» on product and set pages (`paymentHeadingCash`); the
      home facts card and the help box keep the short label (on the help page the value beside it already says cash).
    - *Cart and assistant off the whole catalogue* (a helper, combined here): two new views, `cart` (its lines, set pieces
      and the three suggestions in one request) and `assistant` (at most four rows for a product question; nothing on
      open; payment, delivery, returns and health questions ask nothing). At 3,200 products, Saudi Arabia, local: cart
      with 3 lines 38 requests / 1,795 KB to 6 / 20 KB; assistant opened with a product question 34 / 1,783 KB to 2 /
      7.6 KB. The fallback to the old read works when a view answers 503. The cart's lines also wait for their quantity
      offers inside the same 1.5 s (CLS 0.006 phone, 0.001 desktop). `cartAddOns` was reordered for speed with the same
      picks (compared against the old copy in tests). The only whole-catalogue read left in the browser is the fallback.
      Not run: the paid assistant path (off).
    - Tests: 217 files, 1,826 pass; guards including `check-supplier-figures.py`; local browser QA 25 of 25.
    - **The owner said: then stop.** Waiting for 29 December as listed in step 28.

- **Wave 2 (started 25 Dec)**: Snap Pixel and Conversions API; brand configuration; product page template with in-app speed;
  the 3,200-product fixture and speed numbers (still running from wave 1).

## Daily reports

(end of each day: what changed, screenshots, local Lighthouse numbers, egress, what is next)

### 25 December (report written 05:30 UTC; the day's work so far)

- **Merged and deployed from `main`**: PR 747 (egress saver + migration applied), 748 (not-featured filter, daily offers from one
  offer, local shop), 749 (product page: delivery fee, door total, buy bar from the first screen, ordering-soon line), 750 (search
  overlay photos, order form names what is missing), 751 (CI and local runs off the real project, top strip). Every PR had
  `verify`, `database` and `responsive` green. No live page check, Lighthouse or probe was run, as instructed. Not verified: that
  Cloudflare's own build deployed each merge (it cannot be read from here).
- **PR 751 confirmed in the gateway log**: with the `responsive` job running on the stand-in (05:20 to 05:30 UTC) the project saw
  4 picture requests and 16 public reads in ten minutes, against 355 and 114 in the ten minutes before.
- **Egress today**: the log shows no product build, no order-site rerun and no export since the nightly loop. Before PR 751, this
  session's five CI runs and its local pictures cost roughly 20 to 40 MB (estimate from request counts and file sizes; the log
  holds no response totals for the function reads). From now the expected rate is the 0.03 to 0.04 GB a day of section 1. The
  exact figure is on the Supabase usage page, which a session cannot read.
- **Local Lighthouse numbers**: none yet (build-order step 9).
- **Screenshots**: sent in the chat (product page before/after at 390 px, buy box, 1280 px, daily offers with one offer).
- **Next**: build-order step 6 (menu and sections sheet, shorter home, hero words), step 7 (section pages with real pages,
  sitemaps, structured data, one indexing switch that stays off), step 8 (words), step 9 (local speed numbers).
- **Answered by the owner**: keep the general address.
- **Later the same day**: PR 752 (phone menu with sections and help, sections tab, hero line) and PR 753 (section pages with real
  page addresses, structured data from the facts) merged, all checks green; first local Lighthouse numbers in log step 10.
- **Next**: three-run Lighthouse on the home page and its blocking time; shorter home page; trim section-page data to one page;
  sitemaps and the single indexing switch; words pass; Arabic 500 page; style drift.

### 25 December, end of day (report written 20:30 UTC)

- **Merged to `main` today, each with `verify`, `database`, `responsive` green**: PR 752 to 757 (menu, section page
  addresses, shorter home, footer and questions, indexing switch and sitemaps, words pass), 761 (Meta ads readiness, off),
  762 (owner decisions; style drift), 764 (brand in one place; Snap ads, off), 766 (product page as a landing page), 767
  (order-status tracking, dark), 768 (pages polish), 771 (accessibility and right-to-left), 773 (catalogue views; scale
  tools), 775 (picture sizes; cart shift). PR 777 (consistency review) merged the same way. Not verified:
  that Cloudflare's own build deployed each merge; nothing live was opened, as instructed.
- **The owner's work order**: 1 product page: done (step 20). 2 scale: measured at 3,200 products and fixed for home,
  sections, search, offers, filters and sorting (steps 24 to 26); the cart page and the opened assistant still read the
  whole catalogue. 3 every page polished: done (step 22). 4 ads readiness with Meta and Snap, one switch, off: done (steps
  15 and 19). 5 order-status tracking and the owner report: built and tested on a local database; **its migration is not
  applied** (step 21). 6 accessibility and right-to-left: done (step 23). 7 consistency review: done (step 27). Additions:
  brand in one configuration place (step 18); Snap (step 19).
- **Local Lighthouse** (phone preset, production build on fixtures, placeholder pictures, median of 3; 41 pages in five
  stores, `SPEED-2026-12-25.md`): performance 94 to 100, accessibility 100, best practices 100, CLS at most 0.013; home
  95 to 97, product 97 to 98, search 96 to 97, cart 97 to 100, help 100. At 3,200 products per store: search 63 to 89,
  offers 73 to 95, store data per page 1,737 KB to at most 23 KB. These say what the code does, not what a shopper sees.
- **Tests**: 188 files / 1,306 tests at the start of the day; 214 files / 1,726 now. Guards in CI: dictionaries, brand,
  style, right-to-left, contrast, storefront truth, release boundary.
- **Egress today**: this session opened no live page and ran no live check; CI runs on the stand-in since PR 751. Local
  measuring runs sent about 500 lifestyle-photo requests to the outside photo host and a few analytics requests before
  both were blocked (steps 24 and 26); none of that is Supabase egress. The exact Supabase figure is on its usage page,
  which a session cannot read. Once deployed, step 25 stops visitors' browsers downloading the catalogue from Supabase.
- **Screenshots**: sent in the chat (home before and after, product page first screen and full page, chooser, help,
  cart, order form, search, 404, six page types after the consistency review).
- **To do on or after 29 December** (needs the egress limit lifted): revert the egress saver
  (`revert-egress-2026-12-29.sql`); apply `20261229070000_order_status_tracking.sql` with Staging SQL; live QA sample,
  shopping probe and Lighthouse on the live site; watch the Worker's CPU for search and the 503 behaviour of feeds; check
  whether any `public_editorial_page` exists and remove that read if none.
- **Open with the owner**: (1) brand story: true, or remove it; (2) do the delivery times of
  `SUPPLIER-POLICIES-2026-11-20.md` count as confirmed for Saudi Arabia, UAE and Egypt; (3) keep «وحقوقك النظامية محفوظة»
  in the Saudi returns sentence; (4) hashed phone at purchase for ads, with the longer consent sentence; (5) order status
  by phone and order number on any device; (6) does Taager's picture host serve a 640 px size, and may the studio write
  one (3x phones); (7) the small questions of steps 22, 23 and 27.
- **For the products session**: expose `updated_at` in `public_catalog` (sitemap lastmod); supply `brand_verified` only
  for confirmed genuine products; CLAUDE.md section 4 needs rows for the brand config, catalogue views, `PageParts.tsx`
  and the new guards.
- **Next for the site**: the cart page and assistant off the whole-catalogue read; the three PENDING items of the
  consistency test; desktop Lighthouse; then the live checks of 29 December.

