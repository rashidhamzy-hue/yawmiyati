# CLAUDE.md: SouqHana, سوق هنا (Yawmiyati until 31 Dec 2026; current guide, rewritten 10 Dec 2026, last brought up to date 2 Jan 2027, sessions M1 to M11)

SouqHana (سوق هنا) is one Arabic cash-on-delivery store per country (Saudi Arabia, UAE, Oman, Egypt, Iraq) on
`souqhana.com/sa|ae|om|eg|iq`. The old address yawmiyati.shop redirects there page by page (`move` in `_shared/brand.ts`: leave it; the order sites live on the old domain). Claude is the only builder of this repository and its database. This file is the
whole current picture; the dated notes it replaced are in `docs/archive/CLAUDE-HISTORY.md` (history only).
The repository, the edge functions, the tables, the browser keys and the order sites keep the old name «yawmiyati»: no customer sees them.
This is this store only: never touch Kabsi or any other project or account.

## 1. Architecture

```
Shopper → Cloudflare Worker (TanStack Start storefront, this repo, deployed from main)
        → Supabase project skhtunkknshvolturqlm ("staging" is the one and only database)
            · public_snapshot: prepared catalogue, pages, offers (what visitors read)
            · Edge Functions: yawmiyati-brain, yawmiyati-daily, yawmiyati-order,
              yawmiyati-shopping-assistant, yawmiyati-whatsapp, yawmiyati-woo-connect
        → five hidden WooCommerce "connector" sites ops-<cc>.yawmiyati.shop (Hostinger),
          each with Taager's own plugin → Taager confirms by phone, ships, collects cash
```

- **Taager has no API.** Its catalogue reaches us only through the owner's Chrome bookmarklets (`tools/taager/`,
  `docs/handoff/TAAGER-BROWSER-SYNC.md`): "sync" reads products, costs, minimum prices, tiers and stock; "add all"
  puts our products on the store's connector site. Orders will go Supabase → WooCommerce → Taager by SKU.
- **The brain** (`supabase/functions/_shared/brain/`, `docs/handoff/YAWMIYATI-BRAIN.md`) picks products, prices them
  inside a margin band, writes pages, checks them, builds offers and sets. It works by rules; the model is used only
  for research, page writing and reviews, either through the paid API or, free, through **session mode**.
- **The nightly loop** (cron, 03:20–03:56 UTC, one store every 4 minutes) needs no AI: re-prices, offers, daily offers,
  price audit, store check, order-site check, hiding out-of-stock products, health lines.

## 2. What is on and what is off (10 Dec 2026)

| | State |
|---|---|
| All five stores shown on souqhana.com | ON (noindex) |
| Ordering / checkout | **OFF** in every store (owner switch) |
| Indexing by search engines | **OFF** (`INDEXING_LIVE`, owner switch) |
| Paid Anthropic API | **PAUSED** until the owner says the credit is back (planned 16 Dec). The switch is cron job 4 (`yawmiyati-brain-smoke`) off ⇒ `public.brain_ai_paused()`; jobs 8 and 9 are off too |
| Product growth | Session mode on the owner's Max plan (`docs/handoff/SESSION-MODE.md`). Scheduled task "Yawmiyati daily product wave" (13:47 Beirut) is **OFF during the session 16 fill** (`docs/handoff/SESSION-16.md`); the fill switches it back on when every store is decided. It switches itself off when a nightly check fails |
| Assistant's paid answers | OFF (it answers from the store's published facts). Asked only when the rules are not sure; at most $1 a day for all stores, stopped in the database (`20270125090000`, applied 31 Dec 2026); switched on only after it passes the helper's exam. `docs/handoff/SESSION-36.md` |
| What the helper learns (31 Dec 2026): two weekly lists for the owner | Migration `20270125100000` applied 31 Dec 2026, `HELPER_LEARNS` true; it starts when the owner presses "Switch on" in `/admin` → Settings. `docs/handoff/HELPER-LEARNS.md` |
| WhatsApp | No number, and none will be added (owner, 27 Dec 2026): no customer text may promise one. The helper and the message form are the support |
| Owner's Telegram bot, customer message form | ON since 29 Dec 2026 (`docs/handoff/OWNER-CHANNEL-2026-12-27.md`); free questions and the e-mail copy stay OFF. The form takes only a real mobile number of the store's country (`contactOf` in `_shared/channel/customer-form.ts`, same rules as the order form) or an e-mail; one problem is one Telegram message (`night-words.ts`) |
| E-mails to the store as cases, with a drafted answer (31 Dec 2026, session H) | Applied and deployed 31 Dec 2026, all three switches off; the mail program `store-mail` runs since 31 Dec 2026, built by Cloudflare from `workers/mail/built` on `main` after every change there (never upload it by hand). Open: `MAIL_SECRET`, the attachment test, steps 9 and 10 of `docs/handoff/EMAIL-CASES.md`. Never run "Case e-mail key" again. After a change to the brand or the helper's words: `npx --yes bun@1.3.14 scripts/mail/build.ts --write` (CI checks it) |
| Ads and free posts (finished dry 2 Jan 2027, session M11) | Built, OFF, every limit empty (empty = no spending). The owner types "Snapchat coupon, $5,000, valid 30 days from 20 January" in Telegram and gets a plan to tap; the plan starts nothing. TikTok: not usable yet. Which product may be advertised: levels A and B in the database (`ad_levels`), today only Saudi Arabia, three products in B. `docs/handoff/SESSION-M11.md`, `ADS-SOCIAL-2026-12-28.md`, `ADS-PLATFORM-RULES.md` |
| Prices with delivery inside («شامل التوصيل») | **Removed** 1 Jan 2027 (owner): product price and delivery are always separate. `TAAGER_DELIVERY` in `_shared/pricing/switch.ts` stays until the test orders |
| Taager discounts ("proven" switch) | OFF; from the 2 January change it decides re-pricing only |
| Only Taager's offers | LIVE since 29 Dec 2026 (`docs/handoff/TAAGER-ONLY-OFFERS-2027-01-02.md`). NOT applied, and never without the owner's yes: the three files in `docs/handoff/after-2027-01-02/` |
| Support cases, returns, refunds, the owner's desk | Merged 29 Dec 2026 (`docs/handoff/SUPPORT-2026-12-28.md`, section 6). The customer form is on, so the helper opens real cases; the e-mail copy stays OFF |
| Smart pricing (finished 1 Jan 2027, session M2) | OFF in every store until the store's **one first alignment**: the first good night after the pause, on a fresh sync, store closed, never an order. It switches it on by itself; With a brake (session M5): no large rise at once, none above the similar stores. "Do not align" and the switch are in `/admin` → Settings → Prices and comparisons. `docs/handoff/SESSION-M2.md` |
| Comparisons with other shops (1 Jan 2027) | Two kinds, never mixed: real shops (PASS or FAIL, an ad needs a PASS) and similar stores (Saudi Arabia only, never a PASS or FAIL). They count 30 days. Percentages only in `price_rules`; new prices come in by the owner's file in `/admin`, never through the repository |
| One-step order: form on the product page, thank-you steps, rating | **ON in Saudi Arabia and the UAE since 30 Dec 2026 (owner)**, OFF in Oman, Egypt and Iraq: `ONE_STEP_ORDER` in `src/lib/store/one-step-order.ts`. It shows only while the store takes orders: closed, the product page is exactly as before. `docs/handoff/ONE-STEP-ORDER.md` |
| No order lost, doubled or cancelled in silence (30 Dec 2026): safe copy, sent again by itself, one message after two hours | ON since 30 Dec 2026, waiting for the first order (ordering is off). Off switch: Settings → Order protection → "Safe copy of each order". `docs/handoff/ORDER-NEVER-LOST.md` |
| Stock control: pieces left for us, checked and reserved with the order (30 Dec 2026) | **ON in Saudi Arabia and the UAE since 31 Dec 2026 (owner)**, OFF in Oman, Egypt and Iraq (`stock_rules`). The database refuses to open a store while it is off there (`stock_control_off`), and to switch it off while the store is open (`ordering_open`). Next steps are the owner's: `docs/handoff/STOCK-CONTROL.md`, section 6 |
| Tracking: TikTok, three product feeds, order source, daily check, table by source | Built, OFF, switches in Settings → Tracking (TikTok also needs `ADS_LIVE`). Google Analytics is gone everywhere since 1 Jan 2027. `docs/handoff/TRACKING.md` |
| Personal data of orders finished 180+ days ago | Removal built, OFF (`customer_data_rule.enabled`); it goes on only after one real order was cleared by hand without Taager's plugin reacting (owner, 31 Dec 2026) (`docs/handoff/CUSTOMER-DATA.md`) |
| **The customer record, two layers** (owner, 31 Dec 2026, session 35): service for every customer, marketing only with a tick | Built and applied (31 Dec 2026, `docs/handoff/SESSION-35.md`, section 5); no record is made while ordering is off. Two empty boxes in the order forms of Saudi Arabia and the UAE; "Your data with us" on the privacy page; `/admin/customers`. Lists for ads OFF (`ad_list_rule`), messages OFF (`reminder_rule`, no sender exists), «مختارات لك» in her own browser after her yes. `docs/handoff/CUSTOMER-DATA.md`, `AD-LISTS.md`, `CUSTOMER-MESSAGES.md`; the words against the Saudi and UAE law, not checked by a lawyer: `PRIVACY-WORDS.md` |
| Refresh of an unchanged store | Every 60 minutes; a change shows within a minute or two (`20261231200000_refresh_once.sql`, live since 29 Dec). The file `20261231160000_snapshot_timing_back.sql` (every 20 minutes, never applied) was **deleted on 30 Dec 2026 on the owner's order**: do not bring it back |
| The new look (30 Dec 2026, session 34): one design system, the awning, the guide, our own pictures | ON in every store. Prepared and OFF: the Ramadan look (`RAMADAN_LOOK` in `src/lib/store/ramadan-look.ts`, the owner's switch) ; the logo, icons and share picture are filled since 31 Dec 2026 (`public/logo/`, `logo` and `assets` in `_shared/brand.ts`). `docs/handoff/LOOK.md` |
| Taager file check: a wrong file moves no price (30 Dec 2026) | ON in every store. A file that looks wrong is held whole; one product with an extreme price waits alone. The owner accepts or throws away in `/admin`. `docs/handoff/HELD-FILES.md` |
| **The launch gate** (30 Dec 2026): 16 lines, all green or the store cannot open; the database enforces it | ON. `launch_gate(store)` for customers, `launch_gate(store, true)` for a test window (at most 2 hours, closes by itself). Never go round it on the real database: `zz_launch_gate_guard` is switched off only inside tests. `docs/handoff/LAUNCH-GATE.md` |
| **Quiet opening** and "nobody here can receive a test order" (1 Jan 2027) | Two owner switches per store, both OFF. Quiet: every order of a phone without a delivered order there waits for the owner's tap, here and not at the order site; no ads meanwhile. The second only in Oman, Egypt, Iraq. The clock closes any store that is open without a test window or a passed gate. `docs/handoff/QUIET-OPENING.md` |
| Owner's test orders in a closed store | Ready in all five stores: `/admin` → Orders → "Your test orders", same tab; never sent, gone after 7 days. `docs/handoff/SESSION-M1.md`, section 2 |
| Daily cap, big stop (30 Dec 2026) | Built. The owner writes the cap in `/admin` (`store_day_caps`, never in the repository); above it an order waits, it is not refused. Stop: `/admin` or the word `stop` in Telegram. `docs/handoff/LAUNCH-GATE.md` |
| **Catalogue pause** (owner, 31 Dec 2026): no syncs, nightly work, offers or stock updates until shortly before the launch | ON. No late-sync, missed-night or lost-products message; pages stay; no store can open. Only the owner ends it, with the button on `/admin`, after a Taager sync. Never switch cron job 2 on by hand. `docs/handoff/CATALOGUE-PAUSE.md` |
| Second try of a store's night (31 Dec 2026) | A store whose night left no record or a red one is started once more, 03:40 to 03:56 UTC. Its pages are not rebuilt in the middle of its own run. From 04:15 UTC a missed night is red in the gate and told in Telegram. A failed background call no longer counts once its work was done later (`scheduled_calls`). `docs/handoff/SECOND-TRY.md` |
| Light night (31 Dec 2026, session 38): quantity prices from one reading of the store, a warning above 100 of the night's 150 seconds, the Saudi tent | Applied 31 Dec 2026 (`docs/handoff/LIGHT-NIGHT.md`); Saudi quantity prices 1.5 s instead of 14. Open: after the pause read "nightly time_work" of the first Saudi night. After any change to how offers are read run `scripts/local-db/offers-same.sh` |
| **The sync rhythm** (1 Jan 2027, session M3): one setting per store, from Off to Automatic; the bookmark (v15) asks what is due and does only that | Every store Off. Limits only in the database (`sync_limits`), changed in `/admin` → Settings → Taager sync or by a proposal (`sync_propose`). `docs/handoff/SYNC-RHYTHM.md` |
| **The right products first** (1 Jan 2027, session M5): a score per main picture, one rank per store, an arranged first screen, places 13 to 48 spread over kinds (session M7), one order in every list | ON in every store; the rank is rebuilt each night after the prices. Scores, weights and limits stand only in the database (`picture_scores`, `rank_rules`). After each sync score the new pictures (`pictures_to_score(store)`, contact sheets). `docs/handoff/PRODUCT-ORDER.md` |
| **The Master Agent** (1 Jan 2027, session M7): one Master with 18 skills: state of the business, one task list, one decision log, knowledge, "Today" at 06:30 Beirut in Telegram and on `/admin`, questions by fixed rules | ON, free. It may write only `master_*` tables; everything else is a tap by the owner. Its paid model is OFF: six real exams on 1 and 2 Jan, none passed: figures right, no attack through, but one or two untrue phrases in each when read. **Looked at again after the opening; do not ask the owner before** (owner, 2 Jan 2027). It has its own switch, apart from the paid API pause. `docs/handoff/MASTER-AGENT.md`, `MASTER-EXAM.md` |
| Quiet mode (1 Jan 2027): ten idle jobs every 30 minutes while no store can take an order | ON (`quiet_mode`); wakes by itself for an open store, a window, an opening within a day, an order, or a job's own work (`quiet_work`). A new scheduled job that waits for work belongs in it |
| The watcher (30 Dec 2026): dry orders, order sites, free limits, errors | ON, every 5 minutes (`watch_rules`). A dry order writes, reserves and sends nothing. `docs/handoff/WATCH.md` |

To resume the paid API when the owner says so: jobs 4, 8, 9 on; `brain_settings.daily_budget_microusd` back to $10 per
store; `brain_budget.monthly_limit_microusd` to $60.

- **Order of work (owner, 29 Dec 2026)**: the merges are done (`docs/handoff/SESSION-25.md`); next lighter product builds, then the new products with "Taager add all". Iraq's dollar rate stays 1,515, and the minimum profit in Egypt and Iraq stays as it is, until the first real payout (owner, 30 Dec 2026, `docs/handoff/DOLLAR-RATE.md`).

## 3. Rules that hold

**Owner's standing rules**
- Merge and deploy yourself once checks pass. Report in English; prices to the owner in USD.
- Needs the owner's explicit yes: spending money, real orders, contacting Taager, DNS changes, indexing/launch,
  switching ordering on.
- Bulk work (builds, reviews, QA, page rewrites) **one store at a time**: five at once timed the database out. Until the
  Supabase Pro upgrade, live QA is a sample only (input `sample`, at most 30 pages per store). Never run
  the every-product QA while a nightly run works (both load the database; pages time out).
- Never commit secrets, a supplier cost, or downloaded pictures. Never force-push or rewrite history.
- **The repository stays public until after launch (owner, 26 Dec 2026)**: no new commit may hold a Taager cost, minimum or maximum price, or
  profit. Run `python3 scripts/check-supplier-figures.py --staged` before every commit; the check `verify` runs it on every pull request. Commit
  messages, pull request texts and issues are public too.

**The store (owner decisions, 10 Dec 2026)**
- **Product rules of 25 December (owner, 25 Dec 2026, `docs/handoff/SESSION-22.md`). They override every bullet below, and the fill-week rules, where
  they differ.** The build's word lists (`selection.ts`) follow them only once session 22 has changed them: check there first.
  1. *Open categories.* Phones, tablets, smartwatches; fashion (clothing only where Taager gives the sizes; bags and accessories); car parts (universal, or
     with the fit stated); home and security cameras. Generic products, or a brand only when photos and data show it is genuine. Brand copies stay out.
  2. *Health-type products* (massagers, posture belts, knee supports, foot devices and the like) are allowed with every medical, slimming or cure claim
     removed, described only for what they physically do. Medicines, supplements with claims, anything that needs a licence, and weapons stay out.
  3. *Multipacks* with their own Taager SKU and price are their own product. Exact duplicates stay out.
  4. *Pictures.* The picture studio works on Taager's own photos and video frames: remove overlaid text, prices, badges, other shops' logos and busy
     backgrounds; crop a collage to the product; upscale. Never change or invent the product; never a photo from another website.
  5. *No honest data.* Where Taager's text and photos disagree, follow the photos and leave out any figure that cannot be confirmed. A product stays out
     only if the buyer could not know what they would receive.
  6. *`not_featured: true`* products never appear on the home page, in daily offers, curated shelves, "best" lists or ad candidates. That exact key
     (`src/lib/store/featured.ts`) is what the storefront reads; they stay in their section, in search and on their own page.
  7. *Dearer than the market*: listed anyway with `not_featured`, at the lowest price that earns the profit floor. A later market check that passes removes the flag.
  8. *Profit 0 at Taager's minimum*: priced at the lowest price that earns the floor, up to Taager's maximum, with `not_featured`. Only a product whose
     Taager maximum cannot earn the floor stays out, listed with that reason.
  9. *The 40% limit* over Taager's minimum applies only to featured products.
  10. Unchanged: the profit floor and never-a-loss, honest wording, no fake prices or claims.
- **Egress until 29 December (owner, 25 Dec)**: Supabase stops everything at 5 GB. Until the reset: no product builds, order-site reruns, live checks or bulk
  publishing; photos come from Taager's own addresses; cleaned pictures go to Cloudflare R2.
- **For everyone**: men, women, families. Customer Arabic is the one standard Arabic of `docs/ARABIC-STYLE.md` in the
  **general address** (masculine generic or neutral: «اطلب الآن», «يمكنك»), never the feminine one. Every customer
  word lives in the dictionaries (`src/lib/store/*-copy.ts`); the guard `scripts/check-market-dictionaries.ts` and the
  page checker (`parseContent`, `language-rules.ts`) fail dialect, spelling faults and a feminine form.
  **The helper alone answers in each country's dialect (owner, 28 Dec 2026)**: only `assistant-dialect.ts`, still never feminine.
- **Fashion** was closed from 10 to 25 Dec 2026 and is open again under rule 1 of 25 December (clothing only with Taager's sizes). `fashionCheck` in
  `selection.ts` still kills it in a build until it is changed.
- **One card per product** (11 Dec): the same moulded product under another SKU, brand print or colour, or a bundle whose
  main picture is the single product's, is a duplicate. `store_twin_candidates(store)` must return no rows; a publish
  holds look-alike picks (`brain_run_twin_hold`); verdicts live in `store_duplicate_reviews`.
- **Fill-week rules (owner, 20 Dec 2026; they override the bullets below where they differ, `docs/handoff/SESSION-18.md`)**:
  1. *Publish first.* **Duet's market checks are stopped for the fill week (owner, 21 Dec 2026: Noon cannot be read
     cheaply); the market check moves to just before ads, only for the products the owner picks to advertise. Products
     priced more than 40% over Taager's minimum stay off sale.** Earlier wording: *Publish first, check afterwards.* A product with a passing picture goes on sale without a market verdict. Duet
     checks in the background at **1.30×** (cheapest identical item plus that shop's delivery); a fail is retired as
     "dearer than market". Exception: a product **priced up**, meaning more than 40% over Taager's minimum (owner's choice,
     20 Dec), still needs a Duet pass before it is published (`price_up` with Duet's note). `price_check` with
     `price_check_pct` 40 already clears only up to 40%, so the database guard is unchanged.
  2. *Pictures.* When no clean Taager photo exists, Taager's own photo with sales text, badges or a collage may lead.
     It must show the product the customer receives. It fails if the overlay makes a medical or slimming claim, says
     "original", shows another brand's logo, shows a price or discount, or carries a warranty badge (owner, 22 Dec 2026:
     the warranty is not confirmed). Clean photos still come first; upscale small
     ones. Never photos from other shops.
  3. *Never-sold list.* Open: power tools, car accessories, dash cams, and gaming gear (no licensed characters or brand
     look-alikes). Still closed: phones, tablets, smartwatches, car parts, CCTV, fashion. The newly opened categories
     never go on the home page or in curated shelves.
  4. Unchanged: the profit floor and never-a-loss, no look-alikes or licensed characters, no medicine or slimming
     claims, no weapons, honest wording. A product with Taager profit 0 at the minimum stays out.
- **Main picture** (owner, 15 Dec 2026, replacing the stricter rule of 11-14 Dec): a main picture, and every gallery
  picture, passes if it shows the whole product the customer receives; has no added text, logo, watermark, price, badge
  or sales graphics (print on the product or its box is fine); is not a collage; shows no item that is not included; and
  is at least 500 px (upscale a smaller one). Scenes (room, counter, stand), lifestyle shots and a hand holding or using
  the product are allowed. Photos come only from Taager's own photos and video frames, never from other shops.
  `scripts/picture-check.py` measures it (`selftest`); the full-size look decides. Details: `docs/DESIGN-SYSTEM.md`. A bundle of 2+ pieces needs a picture showing all of
  them (`extras.bundle_picture_ok`, counted by `store_picture_check`, 13 Dec); a hidden product comes back only with an
  approved first picture (`brain_listing_unpause_guard`). No **honest** supplier photo means the product is
  hidden (`paused.kind = "main_picture"`). A session records the picture it approved in `extras.main_picture_ok`;
  `store_picture_check(store)` must show 0 unapproved.
  The store itself refuses it (owner, 29 Dec 2026): a product whose first picture is not the approved one is hidden (`picture_not_approved`), however it comes back.
- **Four picture steps (owner, 29 Dec 2026, `docs/handoff/PICTURES-FOR-GOOD.md`)**: every product goes through them by itself and stops at the first that works: (1) a clean Taager photo or video frame; (2) free
  cleaning; (3) an AI tool only when the background alone is the problem (it costs money: the owner's yes); (4) Taager's best honest photo, sold with `not_featured` and reason `weak_main_picture`: never featured,
  never first in a list, never in an ad. Out only when no photo honestly shows what arrives, or for another rule. Never draw, add, remove or change any part of the product.
  Tools: `scripts/prep/picture-ladder.py`, `brain_restore_pictures(store, items)`. Applied 30 Dec 2026 (`SESSION-26.md`). After products come back run `brain_daily_rerun(store)`: until then their old quantity prices show.
- **Galleries, sections, page figures** (11 Dec, session 13b): a session records the gallery it looked at
  (`extras.gallery_ok`), the section it confirmed (`section_ok`) and figures read on the supplier's photos
  (`figures_ok`). `store_integrity_check(store)` and the nightly step `integrity` must show 0: no gallery or section
  nobody looked at, no repeated photo, no page figure outside Taager's data, no feminine form, no broken main picture.
  A product more than 15% dearer at the door than an identical item, with no lower allowed price, is hidden
  (`paused.kind = "market_price"`). **For now (owner, 20 Dec 2026) the limit is 30% (1.30x), as in fill-week rule 1.**
- Never sold (as of 25 Dec 2026): weapons, tobacco, drones, medicines, supplements with claims, anything that needs a licence, licensed characters, brand
  look-alikes. Hemp, hashish, cannabis and CBD in any store, in Taager's text or ours (owner, 29 Dec 2026): `neverSoldPlant` (`selection.ts`) in a build, `never_sold_plant` in the
  database on every publish and every sync; change both together. Everything else on the older closed lists is open under rule 1 of 25 December.
- Sections: kids, home, kitchen, beauty, wellness, organize, cleaning, appliances, grooming, tools, car. A section is
  listed only when the store holds 3+ products in it.
  A section without its own photograph (`SECTION_OWN_PHOTO`) is pictured by its best-ranked product, never by another
  section's photograph.

- **Weekly routine until launch (owner, 23 Dec 2026)**: after each "Taager sync" the owner runs, look for new Taager products in all five stores
  (`taager_catalog.first_seen_at`), pick, price, picture, page and publish them under the current rules, give the "Taager add all" blocks (at most 50 ids
  each), and give the ceiling table (`scripts/ceiling-report.sql`). Steps: `docs/handoff/SESSION-MODE.md`, "After each Taager sync". A warranty badge on
  every Taager photo keeps a product out (owner, 22 and 23 Dec).
- **Until launch (owner, 23 Dec 2026)**: no launch before 15 January 2027. The Meta Pixel, the Conversions API, order-status
  tracking and the ad candidates wait for the week before launch (`market-check-ads-2026-12-22.md` stays as it is). The products on
  sale more than 40% over Taager's minimum stay on sale; Duet checks them in early January. The goal until then is to fill
  the stores under the current rules: Egypt first, then Saudi Arabia, best-selling sections first. Database under 400 MB, no
  full live checks (30 pages per store at most). `scripts/ceiling-report.sql` counts what each store can still get.

**Money**
- Profit floor per delivered order: US$5 in Saudi, US$3 elsewhere; no 0–5% and no 70–100% margins. Never a loss on
  a price or an offer. **A product under the floor at Taager's minimum is not left out (owner, 13 Dec 2026)**: it is
  priced higher, up to Taager's maximum where Taager sets one, until it earns the floor; then the market check; it is
  published only if no identical item is cheaper with high confidence (publish with `price_up`, SESSION-MODE.md). An offer must be profitable at full unit cost while "Taager discounts proven" is off.
- Market prices are compared as delivered totals on both sides. **Market rule (owner, 14 Dec 2026)**: Souq Waffar is
  another Taager seller and is not a market check (nor any Taager or dropship seller). A product stays shown only if its
  delivered price is at most 15% above (**for now 30%, 1.30x: owner, 20 Dec 2026**) the cheapest identical item at a real shop plus delivery (28 SAR in Saudi Arabia,
  else that country's delivery fee). If the only cheaper identical Noon listing is "Sourced Globally" (shipped from
  abroad), compare with the cheapest listing that ships from inside the country instead (owner, 15 Dec 2026).
  **The build follows the same rule (owner, 23 Dec 2026, replacing its 29 November setting)**: a product stays out only when our price +
  delivery is more than 1.30x the cheapest identical item + its delivery (`MARKET_BLOCK_ABOVE_CHEAPEST` in `economics.ts`; a shop that does not state
  its delivery counts with the country's fee; similar items never block; Souq Waffar is never read).
  Otherwise lower the price if the floor allows, else retire it ("dearer than market"). Every new pick in sa, ae and eg gets a Noon check (and Jumia in Egypt) before it is published; a session
  that cannot read Noon writes its picks to `docs/handoff/market-check-queue.md` (a session cannot write project docs) and tells the owner.
- **Market verdicts before pages (owner, 15 Dec 2026; suspended for the fill week by rule 1 above)**: before pages are written for any wave, in any store, the
  candidates get Duet's market verdicts first (the session writes them to `market-check-queue.md`; Duet answers in
  `docs/handoff/market-check-verdicts-<store>-<date>.md`). Pages are written only for products that pass, which
  includes "no identical item found". A fail is left out as "dearer than market"; a candidate Duet could not check is
  held. No build is started with an unchecked candidate (`SESSION-MODE.md`, "One wave, step by step").
- **Dearer quantity prices (owner, 23 Dec 2026)**: a product for which Taager charges more per piece for several than for one is sold as **single pieces only**:
  no quantity offer on its page, no standing and no daily quantity deal (`dearerTier` in `supplier-sanity.ts`; a deal already on sale stays). The products the owner named
  are kept in `store_singles_only`: no quantity offer of any kind is saved for them, even after Taager changes its prices. It still stays out
  of the build when several pieces at our lowest price would earn less than the profit floor at Taager's own cost for that many (`singlesOnlySafe`).
- **Over 50% margin at Taager's minimum (owner, 23 Dec 2026)**: the 22 Egypt products of list 2 in `docs/handoff/market-check-eg-2026-12-23.md` are allowed, but
  only after each passes Duet's 1.30x market check. Without that pass the 50% limit holds.
- The price audit is the judge (`bun scripts/price-audit.ts`, nightly step): after any price work it must show 0 flags.
- Offers, re-prices and daily offers go live by the rules every night; never ask the owner to approve them.
- **Ads (owner, 28 Dec 2026)**: Saudi Arabia first, Iraq about three days later without a test order; no samples, no filming; two openings per product, judged by our own delivered orders, never by views or clicks; a new ad or a higher budget needs the owner's tap; stops are automatic; ads never move from a credit to a card.
- **Only offers Taager lists, plus our free delivery (owner, 28 Dec 2026, `docs/handoff/TAAGER-ONLY-OFFERS-2027-01-02.md`; overrides the two bullets below and every older line on sets,
  quantity prices and daily cuts)**: Taager's sale, its quantity price, a second product at its second-product price ("add this for X", `_shared/brain/pairs.ts`), its own bundles. No quantity
  price, set or daily cut of our own. The whole order is judged: the floor and 12.5% after delivery, more than the main product alone, never under Taager's lowest price for the order. Never an
  empty section: a day without a sale shows pairs. Products marked too dear go last and never on home, offers or ads.
- **Ordering opens only when each kind of offer a store uses is confirmed** (`taager_offer_trust`): a test order (`taager_offer_tested`) or the first five orders compared
  (`taager_offer_watch`, `taager_order_charged`). A wrong charge switches that kind off in that store and tells the owner.
- **One offer system (owner, 26 Dec 2026, `docs/handoff/OFFERS-SYSTEM.md`)**: the only offers are one free-delivery amount per store that every product counts towards,
  the 1/2/3-piece ladder on featured products, sets, and daily price cuts (crossed out only if it was the real price for 30 days). One delivery fee per store (Egypt: 105 EGP). Never again:
  free-delivery days, "eligible products", per-product free delivery, delivery inside one product's own price, timers, "limited quantity", coupons. `src/test/offer-system.test.tsx` fails if any two places
  show different figures.
- **Fixed amounts and levels (owner, 26 Dec 2026 evening, `docs/handoff/OFFERS-FINAL-2026-12-26.md`)**: free delivery from 239 SAR, 159 AED, 24.900 OMR, 999 EGP, 59,000 IQD;
  no step raises them. Every price, quantity price, set and daily offer keeps at least 12.5% of what the shopper pays; a product that cannot is re-priced or hidden.
  A flexible level (US$3 Saudi, US$2 elsewhere) only to come closer to a known market price or to list a product that would stay out: at most 20% of a store's shown
  products, chosen by the nightly step with the reason saved, never an ad candidate. Quantity prices only for products people buy several of (`pricing/quantity-type.ts`).
  The one place for these figures is `supabase/functions/_shared/pricing/offer-rules.ts`.
- **Prices (owner, 1 Jan 2027, `docs/handoff/SESSION-M2.md`; wins over older lines)**: no price just under the free-delivery amount that costs more at the door than a dearer product; no quantity price that saves under 3%; a product dearer than a real shop (15%) or, in Saudi Arabia, than the
  similar stores allow comes down as far as the floor lets it, else it stays on sale and is never featured, never first, never in an ad. A comparison older than 30 days counts no more.
- **Smart pricing (owner, 28 Dec 2026, `docs/handoff/SMART-PRICING.md`; where its switch is on it replaces the profit floor per product and the flexible level)**: profit is judged per order; each product has
  a corridor (at least 12.5% kept, never above the same item at a real shop with delivery, never above double a cost under US$8) and one role (attract, normal, profit, add-on); floors count dollars at `reporting_rates`
  until the payout rate is proven; a price moves at most 5% a night and one thing changes per product at a time. After any change run `bun scripts/smart-pricing-sim.ts`.
- **Late sync (owner, 28 Dec 2026)**: after 24 hours in Iraq and 48 elsewhere ads pause, new ad tests are refused and products nearly out are hidden (`few_left_old_sync`); after 72 hours ordering stops
  (`order_checkout_state` answers why "sync") and the pages stay. `store_sync_step(store)` is the one place that decides.
- A feed's product id is `feedId(slug)` (`src/lib/analytics/feed-id.ts`: the slug, shortened over 50 characters because Google refuses more), the same id every event sends (`tracking-feeds.test.ts`). Each platform's own words are in `endpoints.ts`; Meta and TikTok get JPEG pictures from `/media/j/`.
- **What a search engine reads (30 Dec 2026)**: titles and descriptions follow one pattern (`src/lib/seo/page-words.ts`, search words in `docs/handoff/SEARCH-KEYWORDS.md`); no price promise in either. After any change to pages, links, sitemap or structured data run `EDGE_TOOLS=<folder with wrangler> node scripts/search-check.mjs` (CI job `brand-rename`): every sitemap page within three clicks of the home, structured data only of what the page shows. Session recording stays off.
- Honest wording only: no invented urgency, savings, ratings or reviews; a crossed-out price only if really charged.

**Engineering**
- Database changes are migrations in `supabase/migrations/`, merged, then applied with the **Staging SQL** workflow
  (a Claude session cannot write to the database directly). A migration that code depends on is applied before that
  code runs; a scheduled job is switched on only after its code is deployed.
- The nightly loop is two calls a store, 150 seconds each: prices, offers, audit and brief (`runDaily`), then the store's checks (`runDailyChecks`), which wait for the store's rebuild and add their
  lines to the same health record; until they are back it is red. Heavy reads go through `store_read_once` (`_shared/learn/read-once.ts`). The checks' heavy reads run one after the other. An API answer that lists rows stops at 1,000: read one jsonb value or filter. Never run Lighthouse, a live check or a Staging SQL test beside a nightly run or a rerun: every read then takes twice as long.
- Supabase refuses an UPDATE or DELETE without WHERE on every API connection. The practice copy does too (`scripts/local-db/safeupdate.c`), `scripts/check-function-where.py`
  finds them in any function, and what only happens on an API connection is proven on the real database with Staging SQL, kind `proof` (a `*_proof` function that undoes itself).
- A new table or function is closed to visitors in its own migration; `docs/access-closed-test.sql` calls every owner function as a stranger and must pass.
- Edit a live page only through `brain_revise_page_core(store, listing, content)`; retire a product only with
  `brain_retire_listing(store, listings[], reason)`.
- After every storefront deploy: workflow "Staging storefront QA (live)", then the Lighthouse staging audit.
  Unit tests cannot reach the network; fixtures passing is not proof of a working store.
- **An order (owner, 30 Dec 2026)**: a shared connection alone never refuses or cancels one; nothing that waits for the owner is cancelled by itself; a held order keeps no stock and is checked again on release; its
  personal details are kept encrypted for 7 days at most, only to send it again, never in a log, an error report or Telegram. The form refuses only one phone shape, one repeated digit; any other doubtful number is taken and held. The page and the server judge every
  phone alike (`order-phone.test.tsx`).
- Server code never keeps a promise where another request can reach it: on Cloudflare it dies with the request that made it (empty 503s, 29-30 Dec 2026). Share finished values with `sharedRead` (`src/lib/shared-read.ts`); `shared-read.test.ts` and `scripts/edge-leave-test.mjs` check it.
- Cloudflare's `env` and `ctx` reach the built Worker only on the request: take them from `workerParts` (`src/lib/store/media-store.ts`), never from the handler's own arguments; what the pages read with belongs to one request (`mine` in `src/server.ts`, proof `scripts/first-html.mjs`); pictures under `/media/` are kept up to 2 GB, videos never (`media-room.server.ts`); `scripts/outage-proof.mjs` checks it on the built store.
- Code that runs in the Workers runtime never passes `redirect` or `cache` to `fetch` (use `workerSafeFetch`).
- `bun run build` before `bun run test` (the route tree is generated). Do not edit `src/routeTree.gen.ts`.
- Search and "similar products" are measured: `src/test/search-relevance.test.ts` (132 queries on real Saudi titles,
  precision@5 ≥ 0.95), `search-relevance-markets.test.ts` (131 queries written from the UAE, Oman, Egypt and Iraq titles,
  precision@5 ≥ 0.95 in each store, where an unrelated answer counts against it) and `related-products.test.ts`. Change
  `smart-search.ts`, `recommendations.ts` or `sub-sections.ts` only with those tests; a shelf shows nothing rather than
  unrelated products. A section word in search answers by section only when it names the section itself.
- The shopper's first screen is measured (13 Dec): workflow "Shopping probe (live)" (`scripts/shop-probe.cjs`) prints the
  consent prompt's height and what it covers, where the first product starts on the home page, the section page's sort
  and filters, card sizes, how unknown addresses answer and what the sitemaps list. Run it before and after a change to
  the home page, the header, the consent prompt or the cards. The home page's first shelf sits right under the hero; the
  consent prompt is an ordinary block at the top of every page, at every width: it is never fixed over a price, a button or
  the help button (31 Dec 2026, `src/test/final-look.test.tsx`).
- An address the store does not have answers 404, never 200 with an empty page: an unknown section
  (`storeSection`), a product that was never on sale (`loadProductSeo`; a failed read is not a 404), and
  anything outside the five stores (the root 404 offers the five stores).
- A product that is not on sale (owner, 27 Dec 2026, `public_product_status`, `src/lib/store/product-status.ts`): for now = 200, its own page with «غير متوفر حاليًا»,
  no price, no button, four products in stock, OutOfStock; out for more than 60 days (90 when people once found the page from outside), removed by Taager or ended for trade = 301 to a very close product, else 410 with products to choose instead; product feeds say "out of stock" for 7 counted days; off sale for
  safety, a brand copy or a wrong page = 410 at once, never the old text. A retire reason the database does not recognise counts as the last. The 60 days run only
  while the store's Taager sync is fresh, so a late sync turns no page into 301, 404 or 410.
- One fact and one link, once on a page (owner, 27 Dec 2026): `sayOnce` (`src/lib/store/say-once.ts`), `DoorFacts`, and `src/test/said-once.test.tsx`, which fails on a repeat.
- A page's title, description, robots and share card come from `shareMeta` (`src/lib/seo/share-meta.ts`).
- **The story (owner, 1 Jan 2027, `docs/handoff/SESSION-M6.md`)**: "the souq you know, online". Its words live only in `src/lib/store/story-copy.ts`; nothing in it the store does not do today. What delivery costs is one wording on every page (`useFeeAnswer`, `freeSentence`). "We check every day" shows only while `DAILY_CHECKS_RUN` (`daily-checks.ts`) is true: whoever ends the catalogue pause sets it. «حكاية» only in the About title. `story.test.tsx`.
- **The look (owner, 30 Dec 2026, `docs/handoff/LOOK.md`)**: one `btn-primary` on a screen (the order step); every product photo in `ym-photo`; nothing under 12 px; decoration never touches text, on any day; the awning belongs to the frame and stays thin on a phone;
  the guide appears only in her moments, never over a button, and every greeting says she is an AI helper; a pair is shown only with a reason (`pair-reason.ts`, left out: `LOOK-PAIRS.md`); in Saudi Arabia no old price,
  no percent and no word for a saving (`saysSaving`); never "we call you" (say «اتصال لتأكيد طلبك قبل الشحن»); no name in a picture, a file name or a text outside `_shared/brand.ts`. The owner's pictures are placed as they
  are: never redrawn, generated or changed. Before merging a change to the look: workflow "Lighthouse compare (main vs branch)" (not more than 2 points under main), `scripts/in-app-walk.cjs` on a built local shop (never the development server) with
  `FIXTURES=fixtures-cases CHECKOUT_ON=1`, and pictures at 360, 390 and 1280 px. The home page stays under six phone screens: measure after scrolling the whole page, the far parts keep room they do not use.
- Returns, delivery and payment sentences state confirmed facts only (`customer-service-copy.ts`; a window confirmed
  in /admin → Settings → Taager sync → More → Taager's rules reaches the assistant's facts through `policy-facts.ts`; the pages read the dictionary, so
  write a newly confirmed window there too). The windows the stores state today: Saudi Arabia and UAE: 7 days.
  Oman: 15 days for a defective or different product. Egypt and Iraq: 14 days for a defective or different product
  (owner, 10 and 11 Dec). README repeats the customer sentences word for word (`src/test/readme-policies.test.ts`).
- **A customer's data (owner, 31 Dec 2026)**: name, phone and address exist only inside sealed boxes (`customer_records`), opened by a function for one customer at a time; never a list or a download of people, never in a log, a test or Telegram. Never ask or guess gender, age, religion, health or income; the same prices for everybody. A sentence she agrees to changes only in `_shared/customer/consent-words.ts` (messages: `message-words.ts`) with a new version number, and the privacy page says the same in the same change. Nothing marketing without her tick; no code may send a message or a list while its switch is off. Tests use invented people.
- Status words: VERIFIED LIVE, DATABASE-TESTED, CI-PASSED, SOURCE-ONLY. Never call SOURCE-ONLY done.

## 4. Where things are

| What | Where |
|---|---|
| Storefront pages and components | `src/routes/`, `src/components/store/` |
| Customer words (dictionaries) | `src/lib/store/{chrome,shop,page,assistant,meta,customer-service}-copy.ts`, `market-experience.ts`, `brand-story.ts` |
| **The look** (30 Dec 2026): colours, fonts, buttons, awning, the guide's moments, logo places, Ramadan look | `docs/handoff/LOOK.md`; `src/styles.css`, `HomeParts.tsx`, `BrandLogo.tsx`, `ramadan-look.ts`, `pair-reason.ts`; what was weak before: `LOOK-WALK.md` |
| **Lists, offers, home, frame, helper window** (1 Jan 2027, session M4): one order of products (`storeOrder`; session M5: the database's rank and `lead`, arranged for the first 12 places, never sorted by a page itself), own sort and filter sheets, one offer label (`OfferLabel`), three card sizes, tab bar with offers, open footer, helper as a bottom sheet | `docs/handoff/LOOK.md` section 9; `src/lib/store/store-order.ts`, `ListTools.tsx`, `OfferLabel.tsx`, `ProductTile.tsx`, `tile-columns.ts` (`tilePlan`); `docs/handoff/SESSION-M4.md` |
| Places for our own pictures (filled 30 Dec 2026 with the owner's approved pictures; the table in `PICTURE-PLACES.md` says which): home, sections, promises, steps, the guide, empty cart, no result, thank-you, 404, help button | `src/lib/store/picture-places.{ts,json}`, `PlacePicture.tsx`; filled with `scripts/place-picture.py`; `docs/handoff/PICTURE-PLACES.md` |
| Inside TikTok, Snapchat and Instagram (30 Dec 2026): the walk, what was repaired, what the order path still needs | `scripts/in-app-walk.cjs` (local shop, no order is ever sent; run it after a change to the product page, the cart, the order form or the bars), `src/lib/store/early-tap.ts`, `src/test/in-app.test.ts`, `docs/handoff/IN-APP-BROWSERS.md` |
| After a change of name, domain or picture: every page type of the live site, five stores, 360, 390 and 1280 px | `node scripts/live-name-check.mjs` (counts the old name, broken pictures, sideways scroll) |
| **The name in one place** (30 Dec 2026): name, domain, slogan, helper's name, contact, logo files, colours | `supabase/functions/_shared/brand.ts`, the only file that may write them; files that cannot import it: `scripts/brand-files.ts`. A rename is `bun scripts/check-brand.ts --rename`, then `--write`; proven on every pull request by the CI job `brand-rename` (`scripts/brand-rename-proof.mjs`); `docs/handoff/BRAND-RENAME.md` |
| The move from yawmiyati.shop to souqhana.com (done 31 Dec 2026) | one line, `move` in `_shared/brand.ts`; `src/lib/domain-move.ts`; run sheet and way back `docs/handoff/DOMAIN-MOVE.md`; proof `scripts/domain-move-proof.mjs` (CI) |
| Language rules and style | `supabase/functions/_shared/brain/language-rules.ts`, `docs/ARABIC-STYLE.md` |
| Design tokens and rules | `src/styles.css`, `docs/DESIGN-SYSTEM.md`, `scripts/contrast.cjs` |
| Brain: selection, pricing, writer, offers | `supabase/functions/_shared/brain/` |
| Nightly loop, scorecards, order-site check | `supabase/functions/_shared/learn/` |
| Orders (off) | `supabase/functions/_shared/order/`, `yawmiyati-order` |
| Order safety: signs, held orders, robot check (on since 29 Dec), refused orders, `order_ad_stops(store)` (27 Dec 2026) | `docs/handoff/ORDER-SAFETY-2026-12-27.md`; exact limits only in the database (`order_safety_rules`), never in this public repository; `scripts/order-safety-sim.ts` (152 cases) after any change to ordering |
| **Owner's pages, eight in one menu** (2 Jan 2027, session M8): Today, Orders, Customers, Products, Money, Marketing, Insights, Settings | `docs/handoff/SESSION-M8.md` (what stands where), `ADMIN-GUIDE.md` (the owner's guide); `src/routes/admin*`, `src/components/owner/`, `owner-pages-client.ts`. Rules: one state, one sentence and one main button a card, the rest behind "More"; never an invented zero; no technical word; a dangerous step says what happens and asks. Every function keeps a page and every old address works (`owner-nothing-lost.test.ts`). After any change: `scripts/owner-day-walk.cjs` (five situations, five widths, made-up data), `scripts/admin-simple-qa.cjs`, `scripts/owner-pages-qa.cjs` |
| Server side of Insights, Marketing and Products (`/admin/analytics` still opens Insights) (27 Dec 2026) | `src/components/owner/Owner{Analytics,Products,Shell,Switches}.tsx`, server code `supabase/functions/_shared/owner/` and `yawmiyati-owner` (deployed by hand: workflow "Deploy owner pages function"), migration `20261231090000`, checked by `scripts/owner-pages-qa.cjs`; log `docs/handoff/ADMIN-PAGES-2026-12-27.md` |
| Owner's Telegram bot and customer messages (27 Dec 2026) | `supabase/functions/_shared/channel/`, `yawmiyati-telegram`, `yawmiyati-message` (deployed by hand: workflow "Deploy owner channel functions"), migration `20261231110000`, `OwnerTelegram.tsx`, `CustomerMessageForm.tsx`, `message-copy.ts`; tested by `scripts/owner-channel-sim.ts`, pictures by `scripts/owner-channel-shots.cjs`; a new approval = one row in `owner_action_types` |
| Taager's offers only (2 Jan 2027) | `_shared/brain/{pairs,taager-bundles}.ts`, `_shared/pricing/per-piece.ts` and `src/lib/store/piece-price.ts` (the only place for a price per piece or a saving), `PairRow.tsx`, migrations `20270102090000`-`094000`; counts `taager_offer_counts_report(store)`; bundles to prepare `brain_bundle_queue`; a proposed price is checked with `owner_price_check`; after any offer change run `scripts/basket-sim.ts` (no basket may lose) and `one-change-sim.ts`; prepared files in `docs/handoff/after-2027-01-02/` |
| Ads and social media (28 Dec 2026): ad rule, money limits, tests, videos, posts | `_shared/pricing/ad-rule.ts`, `_shared/ads/`, `yawmiyati-ads` (deployed by hand: workflow "Deploy ads function"), migrations `20261231150000`-`159000`, `Owner{Ads,AdTables}.tsx`; after any change run `scripts/ads-month-sim.ts` (a pretend month: the limit is never passed); stops never wait for a price check: two clocks, `ads_tick` (stops) and `ads_checks` (prices, one store a minute), migration `20261231170000`, test `ads-stops-first`; Creatify steps in `docs/handoff/ADS-CREATIFY.md` |
| **Coupon plan, ad levels, practice months, week of posts, feed words** (2 Jan 2027, session M11) | migrations `20270206090000`-`140000`; `_shared/master/coupon.ts`, `_shared/ads/{decide,sales-back,social-week,guide-questions}.ts`; `comparisons_import`, `ad_levels`, `ad_countries()`, `ad_steps`, `owner_campaign`, `social_week`, `public_feed_words`. Amounts stand only in the database (`ad_rules`, `ad_plan_rules`). After any change: `bun scripts/ads-month-sim.ts`, the same with `--coupon snapchat:500` and `--coupon meta:5000`, SQL tests `ad-levels`, `ad-plan`, `sales-back`, `social-week`, `feed-words` |
| Support cases, returns, refunds, the owner's desk (28 Dec 2026) | migration `20270103090000`, `support-flow.ts`, `assistant-{dialect,conversation}.ts`, `customer-language.ts`, `OwnerDesk.tsx`, `_shared/channel/cases.ts`; every order state, refund flow, Taager's open questions and steps in `docs/handoff/SUPPORT-2026-12-28.md`; after any change to the helper, orders or cases run `scripts/support-eval.ts` (315 talks, 0 untrue, 0 unsafe) and `scripts/order-journey-sim.ts` (100 pretend orders) |
| Smart pricing | `_shared/pricing/{smart,cart-closer}.ts`, `OwnerPrices.tsx`, `public_cart_closer` (the cart's choice: one id, never a figure); `scripts/smart-pricing-sim.ts`, also with `--align` (200,000 baskets; `--input` takes the private answer of `scripts/smart-pricing-export.sql`) |
| Every sentence about a price, a quantity, delivery and the total (1 Jan 2027) | `src/lib/store/price-copy.ts` only; `one-set-of-sentences.test.tsx` fails when two places show different figures for one basket. One push on a screen: the quantity price, else one partner product |
| Between "she pressed send" and "the order site has it" (30 Dec 2026) | `docs/handoff/ORDER-NEVER-LOST.md`; `_shared/order/{safe-copy,hand-over,send-due}.ts`, `_shared/crypto/sealed.ts` (key only as the secret `ORDER_COPY_KEY`), `yawmiyati-order-send`, `src/lib/store/order-attempt.ts`, `tools/connector/yawmiyati-orders.php` on the five order sites (nightly step `order_lookup`), migrations `20270111090000`-`140000`, undo files in `docs/handoff/undo/`; after any change run `bun scripts/order-never-lost-sim.ts` and, for the site's file, `scripts/order-site-test.ts` |
| Sending an order from the browser: the order page and the one-step form share it | `src/lib/store/use-order-send.ts` |
| What one order asks the database | `order_basket(store, products, sets)`: only the basket, live, with the same rule functions (30 Dec 2026, migration `20270110090000`, APPLIED 30 Dec 2026). After any change to prices, offers, stock steps or the order: `bun scripts/order-speed-sim.ts --speed` and `--same` (one order under 1 s, 50 at once under 3 s, the same answer as the whole store); on the real database: workflow "Order speed (live)". A new input to a price must also be in `order_basket_scope`. `docs/handoff/ORDER-SPEED.md`; the G1 sheet's SQL is played by `scripts/g1-rehearsal.ts` |
| The customer record, consent, taking it back, emptying, the customer page, lists for ads, messages, picks (31 Dec 2026) | `_shared/customer/`, `src/lib/store/{my-data,picks}.ts`, `MyDataForm.tsx`, `StopMessages.tsx`, `OwnerCustomer.tsx`; SQL tests `customer-*`, `ad-lists`, `refused-patterns`; `docs/handoff/CUSTOMER-DATA.md` |
| Ratings of delivered orders (shown nowhere) | `order_ratings`, `public_rate_order`, `docs/order-ratings-test.sql` |
| Weak points of the pages ads land on | `scripts/best-pages.ts` |
| **Events** (1 Jan 2027): every event, one meaning, when it counts again | `src/lib/analytics/events.ts`, the only list (`track()` takes no other name). After a change to events, the order form or the source: `scripts/visit-source-walk.cjs` on a shop built as its head says, never with the real PostHog key |
| **Section guides, country versions, robots.txt** (1 Jan 2027) | `src/lib/store/section-guides/` (per store; `scripts/section-guides-check.ts`), `src/lib/seo/section-stores.ts` (sections a store does not list), `endpoints.ts`; the owner's day of opening: `docs/handoff/SEARCH-OPENING-DAY.md` |
| Tracking (28 Dec 2026): events, links, feeds, order source, daily check | `src/lib/analytics/`, `OwnerTracking.tsx`, `OwnerSources.tsx`, `_shared/ads/reconcile.ts`, `_shared/owner/sources.ts`, migrations `20270106090000`-`092000`; tests `tracking-once`, `tracking-feeds`, `tiktok-events`, `reconcile`, `owner-sources` and `docs/tracking-test.sql`; `docs/handoff/TRACKING.md` |
| Health address | `/api/health` and `/api/health/orders`: `src/lib/health.server.ts`, `docs/handoff/UPTIME.md` |
| When something goes wrong; database backup; the helper's sync | `docs/handoff/runbooks/`; `docs/handoff/DATABASE-BACKUP.md`; `docs/handoff/HELPER-SYNC.md` |
| Dollars: one rate per store, with its date and source (30 Dec 2026) | `reporting_rates` is the only source for money pages, order risk, ads, offers and reports. The older figure (`store_commerce_facts.per_usd`, `MARKETS.perUsd`) belongs only to customer prices and profit floors, and stays so (owner, 30 Dec 2026: keep prices as they are); a test fails if anything new reads it. `docs/handoff/DOLLAR-RATE.md` |
| One calendar (30 Dec 2026): Ramadan, the two Eids, Chinese New Year, weekends | `calendar_dates`, `calendar_weekends`, corrected by the owner in `/admin`; `season.ts` and `learn/seasonal.ts` follow the same dates. It changes only the delivery sentence, when an order counts as late, and which season products lead. `docs/handoff/CALENDAR.md` |
| Quantity prices only where people buy several; offers Taager stopped (30 Dec 2026) | `bought_in_several` in the database and `quantity-type.ts`, the same words (`quantity-type.test.ts`); in doubt, no quantity price. `taager_offers_over` marks an offer Taager no longer gives: never shown, never counted on. `docs/handoff/QUANTITY-AND-LISTS.md` |
| **Taager rewrites its products** (30 Dec 2026) | new text and new photos, sometimes a newer model, under the same SKU: after a sync read again every product whose photos are all different from ours. Before correcting a page keep it with `page_copy_keep`; `page_copy_back` puts it back. `docs/handoff/PAGE-FIGURES.md` |
| **The true state of every store** (30 Dec 2026) | `select public.store_state_report();` (or `('sa')`): switches, products on sale and hidden, last accepted sync, held files, problems, last night, rate, waiting orders, database size. `docs/handoff/STATE-REPORT.md` |
| Older owner page, `/admin/details` (linked from Settings, "Older tools") | `src/routes/admin_.details.tsx`, the other files of `src/components/owner/`; never delete it before the tools listed in `SESSION-M8.md` have moved |
| Taager's changes and deals (27 Dec 2026; draft, off until its steps are done) | `taager_changes`, `taager_places`, `brain_deals` (migrations `20261231120000`-`122000`), `_shared/brain/deal-list.ts`, `_shared/learn/after-sync.ts`; tested by `scripts/taager-deals-sim.ts` and `scripts/taager-sync-qa.cjs`; steps in `docs/handoff/TAAGER-DEALS-2026-12-27.md` |
| Taager bookmarklets (sync v15, 1 Jan 2027; add-all v9) | `tools/taager/` (after a change run `write-bookmarklets.sh`), `docs/handoff/TAAGER-SYNC-V11-2026-12-28.md` (every Taager field and who uses it), `TAAGER-BROWSER-SYNC.md`; tested by `scripts/taager-{sync-run,sync,add-all}-qa.cjs`; categories in `taager_categories`, last result in `taager_reads` |
| Stock control (30 Dec 2026) | `stock_left(store, skus)` is the one answer to "how many can we still sell"; after any change to orders, stock or bundles run `bun scripts/stock-control-sim.ts` (oversold through our fault must be 0); the bookmark's `stock` mode is never a sync; `docs/handoff/STOCK-CONTROL.md` |
| One change everywhere, bundle stock, "in sync with Taager" (28 Dec 2026) | migrations `20261231157000`-`159000`, `_shared/owner/in-sync.ts`, `public-edge.server.ts` (one version per store); after any change to prices, stock, copies or the sync run `bun scripts/one-change-sim.ts --table`; `docs/handoff/ONE-CHANGE-2026-12-28.md` (also every offer that is not Taager's) |
| The watcher and the one list of problems (30 Dec 2026) | `_shared/watch/`, `yawmiyati-watch`, `watch_*`, words in `problem-words.ts` and `gate-words.ts`; after any change run `bun scripts/alarms-sim.ts <day\|orders\|sites\|errors>`. After a change to `tools/connector/yawmiyati-orders.php` put its new mark in `ORDER_FILE` and upload it the same hour |
| Launch gate, test window, cap, big stop (30 Dec 2026) | `bun scripts/launch-gate-sim.ts <gate\|window\|cap\|open\|stop>`; both run sheets are played by `scripts/g1-rehearsal.ts <ae\|sa>`: change the sheet and the rehearsal together |
| Recall of a product (30 Dec 2026) | `product_recalls`, `OwnerRecall.tsx`; hidden reason `recalled`, the page answers as gone. `docs/handoff/RECALL.md` |
| Daily copy of the orders (30 Dec 2026) | `scripts/backup/{orders,order-back}.sh`, workflows "Orders copy (daily)" and "Order back"; `docs/handoff/DATABASE-BACKUP.md` |
| Message limits (30 Dec 2026) | table `message_limits`: between "usual" and "most" a message is kept quietly, never lost. `docs/handoff/MESSAGE-LIMITS.md` |
| **The shopper who comes back** (1 Jan 2027, session M10): «تابع من حيث توقفت» on the home page and under the empty cart, the helper's welcome | only in her own browser, only after her yes: `recently-viewed.ts`, `ViewedRail` in `ProductRecommendations.tsx`, `assistant-memory.ts` (`mayRemember`: never health, body, beauty, children, an order); words on the privacy page in the same change |
| **Nothing jumps** (1 Jan 2027) | what only the browser knows gets its room from a head script (`cartPhotoPrecheck`, `resumePrecheck`, `order-precheck.ts`); a late part is put in only while its place is under the screen (`useArriveBelow`). Measure on a slow line **while scrolling**: a test that stands still shows nothing |
| **File names an ad blocker refuses** (1 Jan 2027) | `BLOCKED_NAMES` in `vite.config.ts`: a module the pages need may not ship as `analytics-…`, `ads-…` or `tiktok-…`; `scripts/blocker-check.cjs` (CI) |
| Product page parts, order and thank-you page | `ProductParts.tsx`, `ProductVideos.tsx`, `BuyBox.tsx`; `OrderPage.tsx` |
| Oldest phones we support (30 Dec 2026) | iOS 14.5, Android browser 88: `docs/handoff/OLD-PHONES.md`, `scripts/check-old-phones.mjs` (CI, reads the built files) |
| **The main picture within 2.5 s** (1 Jan 2027) | `scripts/main-picture.mjs` (five runs a page type, the middle value; every Monday in the workflow "Lighthouse staging", or by hand with `main_picture`); our cleaned pictures go out as WebP in 360, 720 and 1200 px at `/media/w/` (`light-picture.server.ts`), the JPEG address stays for share cards and feeds; the build tool gives `src/server.ts` no `env` and no `ctx`: take them with `workerParts` (until 1 Jan 2027 nothing was ever kept in R2); one urgent picture a page (`first`, `lead`), everything else waits. `docs/handoff/SESSION-L.md` |
| Connector sites | `tools/connector/`, `docs/handoff/CONNECTOR-SITES.md` |
| Products of the season; seller line, contact and two privacy sentences (OFF, empty: the owner's words) | `src/lib/store/season.ts`; `src/lib/store/seller.ts` |
| Search, similar products, sub-sections | `src/lib/store/{smart-search,recommendations,sub-sections}.ts` |
| Assistant (free answers, page facts) | `src/lib/store/{shop-assistant,assistant-page}.ts` |
| **The helper's exam** (31 Dec 2026) | `bun scripts/helper-exam.ts` (330 questions; `--unseen`, `--attacks`): after any change to the helper the score may not fall and unsafe stays 0 (`score.json`, CI). Never read `fixtures/exam/unseen.ts`: only its score. Refusals `guard-words.ts`; memory after a yes `assistant-memory.ts`; check of a paid or approved answer `_shared/assistant/reply-check.ts`; her window in small phones and apps `scripts/helper-window-walk.cjs`; price of a paid test `scripts/helper-paid-cost.ts` |
| Runbooks | `docs/handoff/OPERATIONS-RUNBOOKS.md` |
| AI cost rules | `docs/AI-COSTS.md` |
| SQL tests (rollback-only) | `docs/*-test.sql`, run by `scripts/local-db/run.sh test <name>` and CI job `database`; before one goes to the real database, run it on a practice copy made like the live store (`scripts/local-db/like-live.sql`) |
| Attacks with the real code (1 Jan 2027): end of the pause, first hour of the launch, first night with one step failing, one order in every state, a stopped database | `scripts/{pause-end,launch-hour,first-night,one-order}-sim.ts`, `scripts/outage-proof.mjs` (CI jobs `attacks` and `brand-rename`); run the one that fits after a change to syncs, orders, the nightly loop, customer messages or `src/server.ts` |
| Taking a migration back; a whole restore | `docs/handoff/undo/README.md` (newest first; nine files refuse in the wrong order); after a restore `scripts/backup/after-restore.sql` before anything else |
| **The Master Agent** (1 Jan 2027) | migrations `20270203090000`-`140000`, `20270204090000`-`120000` and `20270205090000`-`130000`, `_shared/master/`, `OwnerMaster.tsx`; functions for the new `/admin` and for ads in `docs/handoff/MASTER-AGENT.md`; after any change `bun scripts/master-day-sim.ts` (44 statements), `bun scripts/master-exam.ts` and the SQL tests `master-*`. A new right for it goes into the list in `docs/master-core-test.sql`; a new scheduled job, automatic action or owner button joins `master_decision_list` or the task list |
| Customers and risk (1 Jan 2027) | `customer_standing(phone)`: normal, watch, blocked, only from that phone's own orders; `docs/customer-standing-test.sql` |
| Quiet opening, the owner's test order, the two real test orders | after any change to the order path, the gate or `/admin` → Orders: `bun scripts/quiet-opening-sim.ts`, `bun scripts/g1-rehearsal.ts`, and on a built local shop with ordering off `scripts/owner-test-walk.cjs`; the send button may never be disabled by the page's own copy (`send-button-alive.test.tsx`) |
| Latest session handoffs | **`docs/handoff/SESSION-M11.md`** (ads and social media ready and off: levels A and B, the coupon sentence, four practice months, what is missing before a first ad), **`docs/handoff/SESSION-M8.md`** (the new `/admin`: eight pages, what was tested, score per page), **`docs/handoff/SESSION-M7.md`** (the Master Agent: what it can do, tomorrow's "Today", what is open), **`docs/handoff/SESSION-M10.md`** (thank-you page, product page, the shopper who comes back, offers page, nothing jumps; score per page), **`docs/handoff/SESSION-M5.md`** (the right products first: scores, rank, first 12 per store, the brake on the first alignment), **`docs/handoff/SESSION-M9.md`** (five pictures, section guides and search, one list of events, the source of every visit; lists for the database sessions and the owner), **`docs/handoff/SESSION-M2.md`** (prices, offers, free delivery: two comparisons, smart pricing finished, the first alignment, one set of sentences, the owner's steps), **`docs/handoff/SESSION-M3.md`** (the sync rhythm, the new bookmark and the owner's first run click by click, products that run out, quiet mode, the first page 1.2 s sooner far from the database), **`docs/handoff/SESSION-M6.md`** (the brand story, the final Arabic, scores per page, texts for the social profiles), **`docs/handoff/SESSION-M4.md`** (the look lifted: ten points, what M5 and M6 must know about the order of products, «الأحدث» and the quantity line, scores per page type), **`docs/handoff/SESSION-M1.md`** (the order path for the test orders and the quiet opening; red gate lines and who turns each green), **`docs/handoff/SESSION-K.md`** (every attack, what was repaired, what is open, Workers Paid before the launch), **`docs/handoff/SESSION-L.md`** (the main picture: causes, before and after), **`docs/handoff/SESSION-J.md`** (the final look: what was corrected in all five stores, what was left and why, pictures to draw again, stored texts to correct), **`docs/handoff/SESSION-38.md`** (the light night, applied), **`docs/handoff/SESSION-37.md`** (the name سوق هنا, Hana, the domain, mail and accounts), **`docs/handoff/SESSION-36.md`** (the helper: exam, dialects, memory, weekly lists, what was applied, the double tap in Telegram), **`docs/handoff/SESSION-35.md`** (the customer record, consent, picks, the catalogue pause), **`docs/handoff/SESSION-33.md`** (old phones, the watcher, the launch gate, big stop, recall, order copy, message limits), **`docs/handoff/SESSION-34.md`** (the new look on every page type; what waits for the name), **`docs/handoff/SESSION-32.md`** (the name in one place, domain move, search, places for pictures, inside the apps; three points for the order path), **`docs/handoff/SESSION-31.md`** (wrong files, one rate, one calendar, quantity prices, page figures, state report), **`docs/handoff/SESSION-30.md`** (no order lost, doubled or cancelled in silence), **`docs/handoff/SESSION-29.md`** (the owner's pages, message form, Telegram), **`docs/handoff/SESSION-28.md`** (cart suggestions, season, end of a product page; the tools only `/admin/details` has), **`docs/handoff/SESSION-27.md`** (stock control applied, off), `SESSION-26.md` (the pictures applied, what came back), `SESSION-25.md` (the six pieces on main, everything still open), `SESSION-24.md` (833 live, first full sync), `SESSION-20.md` (database diet, ads readiness, Iraq pass), `SESSION-19.md` |
| Orders by product (owner report) | `brain_order_report(store, days)`, `/admin/details`; `/admin` → Orders → "Orders by product" reads `brain_order_status_report` |
| Ads: Pixel and Conversions API | `src/lib/analytics/`; the Pixel ID is public, the access token (`META_CAPI_TOKEN`) is a Cloudflare secret, never in the repo |
| Section page sort, on-offer filter, paging | `src/lib/store/section-browse.ts`, `src/components/store/ApprovedCategoryProductGrid.tsx` |
| Live measuring | `scripts/shop-probe.cjs` (workflow "Shopping probe (live)"), `scripts/design-qa.cjs` (live QA; with "every product" it also checks each page's Product structured data and the store's sitemap) |
| Integrity tools | `scripts/integrity-export.mjs` (workflow "Integrity export": listings, Taager photos and texts, `market.md`), `integrity-pages.ts`, `integrity-duplicates.py`, `integrity-prices.sql`, `picture-sheets.sh`; `brain_daily_rerun(store)` starts the nightly loop by hand (a migration; refused 03:15-04:05 UTC) |
| History | `docs/archive/` (index in its README) |

Workflows (GitHub Actions): Commerce checks (CI), Deploy Yawmiyati Brain (edge functions, on merge), Staging SQL, Lighthouse compare (main vs branch),
Staging storefront QA (live), Shopping probe (live), QA screenshots to a branch (`qa-shots`), Lighthouse staging, Brain session answers,
Taager sync reminder, Connector site files (Hostinger). The storefront itself deploys from `main` through Cloudflare's
own GitHub build.

## 5. How sessions work

1. Read this file, the newest `docs/handoff/SESSION-*.md`, and the newest project doc `claude/update-*.md`.
2. Branch → PR → checks green (`verify`, `database`, and `responsive` when the storefront changed) → merge → apply any
   migration with Staging SQL → run the live QA.
3. **Product sessions** follow `docs/handoff/SESSION-MODE.md`: pick with `scripts/session-pick.sql`, start a build with
   a control file on the `brain-session` branch, answer page requests with helpers
   (`docs/handoff/SESSION-HELPER-BRIEF.md`), send with `scripts/session-send.sh`, publish with `price_check`, then the
   owner runs "Taager add all" for that store.
4. A session cannot reach the store or download workflow artifacts: read QA pictures from the `qa-shots` branch,
   read numbers from a workflow's log (`gh api repos/<owner>/<repo>/actions/jobs/<id>/logs`: the probe and Lighthouse
   print theirs there) and check the database with read-only SQL.
5. **Every figure about the present state in a handoff comes from `store_state_report()`**, read that day; never copied from an older document (owner, 30 Dec 2026).
6. End every session with `docs/handoff/SESSION-<n>.md` and a project doc `claude/update-<date>-….md`: what changed,
   what was tested and the numbers, what still blocks launch, exactly what the owner must do.

## 6. What blocks launch

The red lines of `launch_gate(store)`; the owner's G1 test in a test window (run sheets `docs/handoff/G1-RUN-SHEET-UAE.md`, then `-SA.md`; a real order through each store's connector site to Taager; type a second phone in the one-step form and check that Taager shows it), proof that Taager applies its
quantity prices and its own delivery fee to our orders, then the owner's switches: ordering on,
indexing on. Not built on purpose until then: order tracking, verified reviews, live checkout analytics checks.
