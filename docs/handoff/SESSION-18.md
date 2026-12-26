# Session 18 (18 Dec 2026 onward): publish what Duet passes, run by run, store by store

Owner's prompt (18 Dec): the weekly limit is almost used until **Saturday 19 Dec, 11 pm Beirut**. Until then only cheap
preparation: this file (every held run, its pages and holds; every queue waiting for Duet), then a wake-up for
19 Dec 23:10 Beirut, then a check of `docs/handoff` for new `market-check-verdicts-*-2026-12-19-*.md` every 30 minutes
until the owner says stop. Budget after the reset: about 15% of the weekly plan a day over 7 days, at most 4 helpers,
one store at a time, no Fable, this file updated after every step.

Approved for this session (owner's card, 18 Dec): merging the session's own PRs once verify and database pass (and
responsive when the storefront changes; Workers Builds failing on doc-only or migration-only branches is not a
blocker), and the Staging SQL runs that apply them. Migration file names lowercase only. Still needs the owner's yes:
ordering, spending money, contacting Taager, launch switches. No real test order yet. Daily task stays off; ordering
stays off.

## Fill-week rules (owner, 20 Dec 2026): they replace the Duet-first plan below

Duet did not run on 19 Dec; the 30-minute checks were stopped and their wake-up deleted on 20 Dec. The owner says when
Duet's files reach main; the session does not poll.

1. **Publish first, check afterwards.** A product with a passing picture goes on sale without a market verdict. Duet
   checks in the background at 1.30× (cheapest identical item plus that shop's delivery); a fail is retired as "dearer
   than market". Exception: a **priced-up** product needs a Duet pass first; those go to a file for Duet. Owner's
   choice (20 Dec, after the session showed that Taager's profit at the minimum is under the floor for almost every
   product and Taager has no separate default price): priced up = **more than 40% over Taager's minimum**. That is
   `price_check` with `price_check_pct` 40, so the database guard is unchanged. Held pages publishable now at 40%:
   UAE 16 of 17, Oman 13 of 13, Iraq 49 of 50, Egypt 44 of 79, Saudi 514 of 519 (before picture holds and 21783).
2. **Pictures.** With no clean Taager photo, Taager's own photo with sales text, badges or a collage may lead, if it
   shows the product the customer receives. It fails on an overlay with a medical or slimming claim, "original",
   another brand's logo, or a price or discount. Clean photos first; upscale small ones; never other shops' photos.
3. **Never-sold list.** Open: power tools, car accessories, dash cams, gaming gear (no licensed characters or brand
   look-alikes). Still closed: phones, tablets, smartwatches, car parts, CCTV, fashion. The newly opened categories
   never go on the home page or in curated shelves.
4. **Unchanged:** profit floor and never a loss, no look-alikes or licensed characters, no medicine or slimming
   claims, no weapons, honest wording. Taager profit 0 at the minimum stays out.

Order, one store at a time: **UAE, Oman, Iraq, Egypt, Saudi.** For each store:
1. Publish the held pages from SESSION-17 (not 21783, not those held for their picture), except priced-up products,
   which are listed for Duet.
2. Hidden products with a picture pass back on sale.
3. Re-judge the products left out for pictures under rule 2; pages for new passes; publish.
4. Products from the newly opened categories: pick, write pages, publish.
5. The usual checks all 0 and the store's live QA; then the "Taager add all" the owner must run.

Pace: about 15% of the weekly plan a day, at most 4 helpers. This file is updated after every step.

## Superseded: work order once verdicts arrive (owner, 18 Dec)

1. Pages already written and held: publish only products whose verdict is pass (or "no identical item found"), run by
   run, with `price_check`. Approved photo first (picture migration `swap`); studio pictures uploaded and registered
   (`studio_restore`) only for published pages. Never publish **21783** (Egypt, medicinal callus remover) or a page held
   for its picture (lists below). Check the shop price of the **three pages built without price research** (Iraq 2 in
   run fdf7930a, Egypt 1 in run 5685d643; find them with
   `select product_id from brain_product_analysis where run_id = '<run>' and (research is null or research->>'skipped' = 'true')`
   or the equivalent column) before they publish.
2. Hidden products with picture pass + market pass: full-size look, then back on sale (`mk_restore.py`, no new page).
3. Market fails: retire as "dearer than market" (`brain_retire_listing`, or refuse in the held run).
4. Picture passes with no page yet: write pages, then publish the market passes.
5. After each store: price audit, twins, unapproved pictures, integrity, amounts all 0, then the store's live QA.
6. End of each day: this file, `docs/handoff/update-<date>-session-18.md`, shown count per store, and exactly which
   "Taager add all" the owner must run.

## Shown at the end of session 17 (16 Dec)

Saudi 366 (after batch A1), Iraq 116, Egypt 49, UAE 39, Oman 44. Owner's "Taager add all" was pending for Saudi, Iraq
and Oman.

## A. Held build runs (all `awaiting_review`, nothing published)

| Store | Wave | Run | Pages written | Verdicts needed from | Held whatever Duet says |
|---|---|---|---|---|---|
| Egypt | eg-s17-1 | 7a95ca3a-c44b-42fa-bdf0-c6e1bc50d879 | 32 | `docs/archive/market-check-eg-queue-2026-12-15.md` | 21783 (medicinal, never), 13787 (picture: cushions not included). Studio: 20552, 20168, 21353, 10667, 22117, 21805, 23099, 5272 (`studio/eg-s17-1.json`) |
| Egypt | eg-s17-lo1 | 5685d643-8332-4a0e-985a-c2f184f97129 | 26 | `docs/archive/market-check-eg-queue-2026-12-17-leftout.md` | 1 page without price research (check shop price). Studio mains: 12065, 2815, 15961 |
| Saudi | sa-s17-1 | e93ca8c3-a6d1-4157-ba9d-3479556b4eea | 75 | `docs/archive/market-check-sa-queue-2026-12-15.md` | Picture: 21432, 21922, 18005 |
| Saudi | sa-s17-2 | 3a66072c-d33c-4108-a001-34a385b99c71 | 84 | same | none by picture; main changed from the queue for 12448, 21642, 17463, 20489. Ask Duet to confirm genuine: 9885 Cosrx, 17206 UGREEN, 19571 Porodo, 18807 Turtle Wax |
| Saudi | sa-s17-3 | dea3912c-3de7-48d1-9263-68ebb441a5a2 | 86 | same | Picture: 10170 |
| Saudi | sa-s17-4 | c95aecaa-dd83-4782-b56a-dbd5465b7636 | 74 | same | Picture: 22397, 20272 |
| Saudi | sa-s17-5 | 1e546a6f-8091-4e59-8486-21682d2df6c6 | 76 | same | Picture: 21649. Studio uploads `studio/sa-s17-5.json` (18) |
| Saudi | sa-s17-6 | 45fe6d4a-0d8f-467e-bcfa-8872bcaeeca3 | 36 | same | Picture: 13352. Studio uploads `studio/sa-s17-6.json` (25) |
| Saudi | sa-s17-lo1 | 3d88f3df-29d3-46cf-a1a5-3d5abaff0523 | 6 | `docs/archive/market-check-sa-queue-2026-12-17-leftout.md` | Studio mains: 21704, 22715, 22065, 22416 (upload before the picture migration) |
| UAE | ae-s17-lo1 | a98ed111-96df-4ba0-a0c9-644411068209 | 14 | `docs/archive/market-check-ae-queue-2026-12-17-leftout.md` | none |
| Oman | om-s17-lo1 | 45a84445-07be-48f8-b94e-52c7f2da7c9a | 12 | `docs/archive/market-check-om-queue-2026-12-17-leftout.md` | Studio main: 18988 |
| Iraq | iq-s17-lo1 | fdf7930a-4aea-4e27-9068-a84423b66b05 | 37 | `docs/archive/market-check-iq-queue-2026-12-17-leftout.md` | 2 pages without price research (check shop price). Studio mains: 9815, 11295, 14216, 15936, 10713 |
| **All** | | 12 runs | **558** (Saudi 437, Egypt 58, Iraq 37, UAE 14, Oman 12) | | |

The approved main picture per product of the left-out runs (lo1) is listed in `docs/archive/SESSION-17.md` per wave; a reused page
keeps its old picture verdict (`main_ok` false), so after publish the picture migration `swap`s the approved photo first.
Refusals and left-outs listed per wave in `docs/archive/SESSION-17.md` stand whatever Duet says.

## B. Queue files waiting for Duet (no verdict file yet)

| Store | Queue file | Rows | What a pass leads to |
|---|---|---|---|
| Saudi | `docs/archive/market-check-sa-queue-2026-12-15.md` | 1,190 (610 picture pass; 431 pages held in the six sa-s17 runs) | publish held pages; other picture passes need pages (step 4) |
| Saudi | `docs/archive/market-check-sa-queue-2026-12-16-hidden.md` rows 61-205 (rows 1-60 done in A1) | 145 (37 new picture passes, listed in docs/archive/SESSION-17.md; 16463 gym bag needs the no-fashion check) | restore hidden products (step 2), no new page |
| Saudi | `docs/archive/market-check-sa-queue-2026-12-17-leftout.md` | 9 (6 pages held) | publish run 3d88f3df |
| Egypt | `docs/archive/market-check-eg-queue-2026-12-15.md` | 241 (73 picture pass; 32 pages held) | publish run 7a95ca3a |
| Egypt | `docs/archive/market-check-eg-queue-2026-12-17-leftout.md` | 33 (26 pages held) | publish run 5685d643 |
| Iraq | `docs/archive/market-check-iq-queue-2026-12-17-leftout.md` | 53 (37 pages held) | publish run fdf7930a |
| UAE | `docs/archive/market-check-ae-queue-2026-12-16-hidden.md` | 27 (10 picture pass) | restore hidden products (step 2) |
| UAE | `docs/archive/market-check-ae-queue-2026-12-17-leftout.md` | 17 (14 pages held) | publish run a98ed111 |
| Oman | `docs/archive/market-check-om-queue-2026-12-16-hidden.md` | 29 (6 picture pass; 21289 DLC cooker added) | restore hidden products (step 2) |
| Oman | `docs/archive/market-check-om-queue-2026-12-17-leftout.md` | 14 (12 pages held) | publish run 45a84445 |

Already answered (nothing waiting): `market-check-queue.md` (Egypt wave 2 → `docs/archive/market-check-verdicts-eg-2026-12-14.md`;
Saudi audit items → `docs/archive/market-check-sa-candidates-2026-12-15.md` section 1), Egypt hidden and Iraq hidden
(`market-check-verdicts-{eg,iq}-2026-12-16-hidden.md`, applied in session 17), Saudi hidden rows 1-60
(`docs/archive/market-check-verdicts-sa-2026-12-16-hidden-A1.md`, applied).

## C. Log (updated after every step)

- 18 Dec: this file written; approvals card answered (approve all). Wake-up scheduled for Sat 19 Dec 23:10 Beirut
  (21:10 UTC); from then, a check for `market-check-verdicts-*-2026-12-19-*.md` every 30 minutes.
- 20 Dec: checks stopped (wake-up deleted). Owner's fill-week rules recorded in CLAUDE.md and here.
- 20 Dec, rule 1 settled with the owner: Taager's catalogue has no separate default price (the build's "default selling
  price" is Taager's minimum), and Taager's profit at the minimum is under the floor for almost every product, so the
  owner chose: **priced up = more than 40% over Taager's minimum**. `price_check` with `price_check_pct` 40 already
  enforces that; no guard change. PR #612 (rules) merged.
- 20 Dec, **UAE step 1** (run a98ed111, 14 pages): 13 published (`control/ae-s18-1-publish.json` 2 shown;
  `ae-s18-1-publish-hidden.json` 11 published hidden: their reused pages carried `main_ok` false). 7653 (1.44x the
  minimum) priced up: to Duet. **UAE step 2**: 9 hidden picture passes of `docs/archive/market-check-ae-queue-2026-12-16-hidden.md`
  (5578, 6413, 6907, 8443, 10436, 11156, 18615, 21723, 22826) back on sale; 11868 (2.48x) priced up: to Duet.
  Migration `20261220120800_s18_ae_pictures.sql` (PR #613, applied 04:58 UTC) put session 17's approved photo first on
  all 22 and recorded it; UAE rerun. Result: 10 shown at once; **12 hidden by the order-site check** (not on the UAE
  connector site yet: 5574, 5852, 6345, 10381, 11885, 12110, 14016, 18417, 22791, 22836, 22840, 22842). They come back
  after the owner's **"Taager add all" for UAE**. UAE shown: 56.
- Duet file for priced-up products: `docs/archive/market-check-priced-up-2026-12-20.md` (UAE: 7653, 11868).
- 20 Dec, **UAE step 3** (re-judge under rule 2): 61 products once left out or hidden for their picture; 11 fail
  for reasons rule 2 does not change (items not included, count or title mismatch, not a household product). The other
  50 were judged at full size by 4 helpers (`JUDGE-BRIEF-S18.md` in the session scratchpad) and checked by me: **29 pass**,
  21 fail. Fails: 5844, 19901, 12214, 12419, 14369, 19396, 12380, 14258, 14598, 15939, 19360, 6460 (caption 5-in-1
  vs 4-in-1), 8328 (insets of other appliances), 7364, 9432 (V34 look-alike), 12641, 16123, 22062, 13596, 12807 (another
  brand's logo), 16914 (Adivasi look-alike).
  - 6 passes are hidden listings, priced 1.18-1.31x the minimum: 6257, 16196, 16016, 17317, 15140, 6683. Migration
    `20261220050500_s18_ae_rejudge_restore.sql` puts the passing photo first and shows them.
  - 23 passes have no page yet: 5840, 6403, 6512, 6987, 7585, 9350, 10723, 11266, 12216, 12217, 14459, 14495, 14732,
    15069, 15245, 15981, 19486, 19491, 20068, 20912, 22064, 22762, 22822. Next: a session build for these and their pages.
    Opened category (rule 3, never on the home page or curated shelves): 6403 car mattress, 7585 car sunshade, 15981 car
    charger, 20912 car seat cushion.
  - Page notes: 14495's supplier text promises a "botox effect" (never repeat it); 15140's supplier title promises a
    2-year warranty (not a confirmed fact: leave it out); 12216 (pest repeller) states no effectiveness claim.
- 20 Dec, UAE step 3 continued: migration `20261220050500_s18_ae_rejudge_restore.sql` (PR #614) applied; the 6 hidden
  passes are shown. Build **3968da37** for the 19 page-less passes (the 4 car items wait for step 4): 22822 excluded by
  the build (supplier cost far from similar items); 14 pages reused from earlier sessions, 4 written (helper):
  **refused** 9350 (photo crops the bottle and box; data says nothing) and 14459 (set pieces unknown, photos disagree).
  Published hidden (`control/ae-s18-3-publish-hidden.json`), then migration `20261220055500_s18_ae_step3_pictures.sql`
  shows 11: 6512, 6987, 10723, 12217, 14495, 15069, 19486, 19491, 20068, 22064, 22762.
  - **Priced up, to Duet** (not published): 5840 (1.63x), 12216 (1.51x); added to `docs/archive/market-check-priced-up-2026-12-20.md`.
  - **Held as possible duplicates**: 11266 (single Karseell collagen hair mask; the two-pack 11268 is hidden for its
    picture) and 14732 (28 L desert cooler vs 14974, 20 L): need a verdict in `store_duplicate_reviews`.
  - **15245** (solar camping lantern): the judged photo is not in its listing's media (Taager's photos changed): stays
    hidden until its current photos are judged.
- 20 Dec: migration `20261220055500_s18_ae_step3_pictures.sql` (PR #616) applied: 19486 shown; the other 10 wait on
  the order-site check ("Taager add all" for UAE). **PR #615 merged** (step 4 code: power tools, gaming gear and dash
  cams no longer dropped by the brain; consoles, smartwatches, car parts and CCTV still are; the car section, power
  tools, dash cams and gaming gear never stand on the home page, its daily-offers band or curated shelves). Deployed
  (Workers build and brain deploy green on main). Live QA, shopping probe and Lighthouse dispatched.
- UAE checks after step 3: picture check 0 unapproved, integrity 0, one twin candidate (15140 dryer vs 6257 washer:
  different, recorded). 14732 compared with 14974 side by side (different models), published with `not_duplicates`;
  migration `20261220060500_s18_ae_cooler_twins.sql` shows it and records the dryer/washer verdict.
- 20 Dec: PR #617 applied (14732 shown, dryer/washer verdict). Live checks after PR #615: shopping probe green;
  Lighthouse green (UAE home 98, section 98, cart 99, product 99; accessibility 100; SEO 69 because the store is noindex);
  storefront QA 184 pages, 1 problem: Iraq's first three live reads took about 3 s (database, while UAE reruns ran);
  every repeat read was fresh. Price proof (`scripts/integrity-prices.sql`): UAE 1 row, the set «وقت الاسترخاء» holds 11857
  (hidden for its picture for good): withdrawn below. Other stores' rows (Egypt 2 margins, Iraq 6 deals, Oman and Saudi
  sets) wait for their turn.
- 20 Dec, **UAE step 4** (opened categories): candidates read from the catalogue (car, dash cam, power tool and gaming
  words; earlier power_tools/gaming exclusions). Left out without judging: GPS trackers 6764 and 9345 (covert tracking),
  16071 DeWALT welder (brand look-alike), 8353 (two-pack of 7367), 15939 and 19396 (picture fails). Judged (helper):
  7183, 7367, 23074 pass; 14497 (BOSS welder, Bosch look-alike), 18124 (DENX logo on the only whole photos), 19395
  (photo shows one of two cans) fail. Build **1c4caad0** for 6403, 7585, 15981, 20912 (passed in step 3), 7183, 7367,
  23074: 23074 left out by the build (same product already on the store); 5 pages reused, 7367 written (dash-cam
  mirror; resolution, angle and "24-hour protection" left out). Lead switched to the mirror-and-rear-camera render
  (the kit photo shows a charger and cables the data does not list). Prices 1.12-1.32x the minimum. Published
  (`ae-s18-4-publish-hidden.json`, `ae-s18-4-publish.json`); migration `20261220064500_s18_ae_step4_pictures.sql` pins
  the judged photo on all 6 and withdraws the set.
- 20 Dec: migration `20261220064500_s18_ae_step4_pictures.sql` (PR #618) applied: the 6 step 4 products shown, the set
  withdrawn. **UAE step 5 checks: all 0**: twins 0, unapproved pictures 0, integrity 0 (61 shown in its count), price
  proof for UAE 0 rows. UAE live QA with every product (run 50588471847): 121 product pages, 0 problems; sitemap 60 of 60.
  **UAE done.** Owner: run **"Taager add all" for UAE** (23 products wait on the order-site check).
- End of day 20 Dec: shown sa 393, ae 69 (+23 after "Taager add all"), om 50, eg 56, iq 133. Next: Oman, steps 1-5.

### UAE still open (for the owner or a later pass)
- Waiting for Duet (priced up, more than 40% over Taager's minimum): 7653, 11868, 5840, 12216
  (`docs/archive/market-check-priced-up-2026-12-20.md`).
- 11266 (Karseell collagen hair mask, single) held as a possible duplicate of 11268 (two-pack, hidden for its picture):
  publish 11266 with `not_duplicates` only if 11268 is retired, else keep one card.
- 15245 (solar camping lantern): its listing's photos changed since judging; judge the current photos.
- The nightly `market_price` hide still uses the 15% rule, while the fill week checks at 1.30x: flagged to the owner.
- 20 Dec 06:10 UTC: owner ran "Taager add all" for UAE; UAE rerun (migration `20261220061500_s18_ae_rerun_after_add_all.sql`,
  PR #620): 14 back on sale, **UAE shown 83**. **9 are still not on the UAE connector site** (WooCommerce), so they
  stay hidden: 22836 (030103FM0099), 22842 (030402EM0002), 22840 (040401DJ0099), 22791 (07CW0099), 18417
  (UA030401BODN99N), 7183 (UA030107FCSP99), 14495 (UA040303YZNW99), 19491 (UA040304OBM099), 20068 (UA050AL200100).
  All are orderable at Taager. Four have SKUs without the usual "UA" prefix. Owner: check these on Taager's
  UAE "add all" page (they may need adding one by one), then they come back at the next UAE run.
- 20 Dec 07:10 UTC: owner added the nine by hand; UAE rerun (PR #623): the order-site check still finds the 9 missing
  from the UAE WooCommerce site (they stay hidden; UAE shown 83). The brief also asks for a quick Taager sync for UAE and
  flags the cooler pair 14974/14732: recorded as different (`20261220071500_s18_ae_coolers_differ.sql`).
- 20 Dec, owner: ran "Taager add all" for UAE again (Taager shows all nine as already in the store) and a quick sync.
  One more UAE rerun (`20261220074500_s18_ae_rerun_after_sync.sql`); if the nine are still missing they are left to the
  nightly run (owner: no more time on them).
- **Owner decision, 20 Dec: the market limit is 1.30x for now** (the same as fill-week rule 1). Recorded in CLAUDE.md
  (the market rule and the `market_price` hide). Note: no nightly code hides a product for its market price; those hides
  are written by sessions from Duet's verdicts, so from now on a session hides only above 1.30x. The pricing code's own
  cap (`MARKET_MAX_ABOVE_CHEAPEST` = 1.15 in `economics.ts`) only limits how high a price is *held* when a shop is cheaper,
  never hides anything; it is left at 1.15 (it keeps prices lower).
- Owner: stop for today; **Oman starts tomorrow morning** (steps 1-5, same order).
- 20 Dec, later: owner continues today; Oman starts today. Duet's two UAE verdict files reached main
  (`docs/archive/market-check-verdicts-ae-2026-12-20-published-since-19-dec.md`, `...-priced-up.md`). Owner's correction: the
  published-since file used Taager's minimum, so its passes were recomputed in SQL with our shown price + AED 19 at 1.30x.
  - Fails retired "dearer than market": 18417, 19449, 22836, 14495, 20068, 22064, 7183.
  - Passes that fail at our shown price, retired: 5574 (138 vs 120.58), 5852 (78 vs 69.23), 11885 (78 vs 70.98),
    12217 (68 vs 59.80), 14016 (168 vs 154.64), 15981 (88 vs 78.92). None could be lowered: the passing price leaves a
    margin under 15% or a profit under the floor. Passes that still pass: 12110, 6345, 6987, 10723, 15069, 19491, 6403,
    22842 (22762 passed too, retired as the twin). No match (pass): 10381, 22791, 22840, 14732, 15245, 7585, 20912, 7367.
  - Priced up: 7653 and 5840 published (`control/ae-s18-5-publish-7653-studio.json`, `ae-s18-5-publish-5840c.json`
    with `not_duplicates`: 5840 and 7653 are different shower heads, recorded in `store_duplicate_reviews`); 11868
    retired; 12216 was never published (left in run 3968da37).
  - 22762 / 22842 (same Saachi NL-COF-7055): 22842 kept (AED 249), 22762 (AED 349) retired as the twin. 22842 is still
    waiting for the UAE order site (one of the nine).
  - 6512 retired: Taager's photo shows another seller's brand name (ReLYbo) on the monocular.
  - 19486 hidden (`main_picture`): its only photo shows a shower head. Session 18's step-3 picture pass for it was wrong.
  - Botox wording: no live page in any store says Botox / بوتوكس / "without needles" (searched pages, snapshot, offers);
    14495's wording was in Taager's description, not our page. Egypt pick 14903 (unpublished) lists those words only
    as claims to avoid.
  - Migration `20261220094500_s18_ae_duet_verdicts.sql` does all of the above and reruns UAE.
- 20 Dec, **Oman step 1**: run 45a84445, 12 pages published hidden (`control/om-s18-1-publish.json`, `main_ok` false on
  reused pages); 19548 stays out (refused at the page step). All 12 priced 1.05-1.13x the minimum: none priced up.
  **Oman step 2**: the 6 picture passes of `docs/archive/market-check-om-queue-2026-12-16-hidden.md` (11593, 11678, 14022, 17027,
  19170, 21254). 21289 (DLC cooker) is hidden by the order-site check, not its picture. Migration
  `20261220101500_s18_om_pictures.sql` puts session 17's approved photo first on all 18 and reruns Oman.
- 20 Dec, **Oman step 3** (re-judge under rule 2): 48 products (22 hidden for their picture, 26 left out in session 16)
  judged by 4 helpers (`JUDGE-BRIEF-S18.md`), every pass checked by me: **29 pass**, 19 fail. Overruled: 15713 (Geepas
  print on the cooler, a big brand Taager's data does not name; plus a "2-year warranty" badge) and 17309 (thumb-size
  camera: too close to the closed CCTV category). Fails: 15712 (DENX only in the ad text), 15720 (breo look-alike),
  15992 (pump not shown), 16176 (table part not shown), 16580 (photos show 5 tiers, title 4), 16929 (hair-growth promise),
  18550 (Silver Crest print), 20349 and 22271 (the only set photo says «بسعر خاص» / «عرض»), 11595 (can cut off), 11674 and
  16184 (another shop's watermark), 16955 (STRAUSS brand), 20918 (Makita trade dress), 21253 (no whole photo), 21651
  (photo shows a different product), 22363 (photo shows another product, «عرض»).
  - 11 hidden listings back on sale (`20261220104500_s18_om_rejudge_restore.sql`): 11590, 12794, 16040, 16179, 16571,
    19354, 19485, 21176, 21244, 22094, 22174. 18826 and 21155 pass but their judged photo is no longer in the listing's
    media: still hidden.
  - 16 passes need pages (step 3 build): 15722, 16573, 16956, 17010, 17482, 18823, 18827, 19016, 19492, 19825, 20399,
    21108, 21250, 21291, 21765, 22566.
- 20 Dec, **Oman step 3 build + step 4** (opened categories): build 4a04e0a1 (`control/om-s18-3-start.json`, 27
  products: the 16 step-3 passes plus 11 step-4 picks), 21 selected. Pages for the new ones written by me
  (`answers/om/s18-3-a.json`, `s18-3-b.json`: 11665, 15718, 15984, 18824, 21106, 21765). Published: 12 hidden for their
  picture (`publish_for_studio`), 4 shown (15718, 15984, 18824, 21106), 4 more with `not_duplicates` (15722, 17482,
  18827, 19492: different products from their look-alike match). 21291 left out: same DENX moulding as 21145.
  - Step 4 picks the build excluded by its own rules (left out; `selection.ts` reads tyre words as vehicle parts, or
    `off_brand`): 11542, 11596, 11605, 15738, 16575, 17506. Excluded by me: GPS tracker 11379, cameras 16181, 16725,
    20479, 21016, 21482 (too close to CCTV / dash-cam photo fails), concrete saw 17483 (OMR 105, trade use), 18821
    (Makita trade dress), 19119 (no photo), 19352 (Shine Armor brand), 22332, 23211, 17172 (only photo says «عرض» or
    shows a brand).
  - Migration `20261220111500_s18_om_steps34_pictures.sql` puts the judged photo first on all 20 (5 photos the build had
    dropped are added back with Arabic alt text) and reruns Oman.
  - Priced up: none in Oman (every pick and restore 1.03-1.16x the minimum).
    `docs/archive/market-check-priced-up-oman-2026-12-20.md` says so and lists the 49 products published or restored today for
    Duet's background 1.30x check.
- 20 Dec, **Oman step 5** (checks after the 10:02 rerun): picture check shown 74, unapproved 0; integrity 0; price
  proof 0 for every shown product. Look-alike check: 7 pairs on title words, all different products (photos looked at),
  recorded in `20261220114500_s18_om_twins_set.sql`, which also withdraws set 83b120d2 (its piece 21331 is not shown).
  - 88 Oman listings unpaused, 74 shown. Not shown: 10 whose Taager stock reading is older than 72 hours (21765, 18824,
    11637, 18822, 17507, 21331, 16956, 15984, 21383, 22170: an Oman "sync" brings them back), 3 out of stock at Taager
    (21469, 21687, 16197), 12794 (bundle, under 10 in stock).
- 20 Dec, **Oman live QA** (run 50612308625, every product): 149 checks, 3 problems. 11665 had no main picture: its
  judged photo is named `.PNG`, and the storefront (`PRODUCT_MEDIA_ID`) and the snapshot SQL accept only lowercase
  names (Taager serves the file only as `.PNG`). `20261220121500_s18_om_11665_photo.sql` leads with its one lowercase
  Taager photo (rule 2 overlay) and reruns Oman. It is the only shown listing in any store with an uppercase name.
  Follow-up (not done): accept uppercase extensions in `product-media.ts` and the snapshot SQL. The sitemap said
  "0 of 74": the sitemap gives an empty list when its catalogue read fails, and the QA ran while the set migration
  changed Oman's offers; re-checked by the next QA run.
- 20 Dec, **Oman done** (steps 1-5). After the 11665 fix and rerun: picture check 0 unapproved, integrity 0, twins 0;
  live QA every product (run 50614291332) 149 checks, 0 problems, sitemap 74 of 74. Shown on the store / unpaused:
  sa 366/393, ae 65/72, om 74/88, eg 47/56, iq 114/133. Owner: "Taager add all" Oman (12 on `order_site` + the 20
  published this afternoon), then an Oman sync (10 stale stock readings), "Taager add all" UAE again (6 still on
  `order_site`). **Next: Iraq** (steps 1-5), then Egypt, then Saudi.
- 20 Dec, owner ran "Taager add all" for Oman and UAE. Reruns: `20261220130000_s18_om_rerun_after_add_all.sql`, then `20261220131500_s18_ae_rerun_after_add_all.sql`.
- 20 Dec, **Iraq step 1** (run fdf7930a, session 17's held pages): 31 published (`control/iq-s18-1-publish.json`,
  `-publish-main.json`, `-publish-notdup.json`), all 1.00-1.24x Taager's minimum: none priced up. The two products
  without price research (12425, 20748) never got pages, so there is no shop price to check. Studio photos for 9815,
  11295, 15936 were never made: their Taager photo passes under rule 2 and leads. Not published: 14216 (another shop's
  watermark on its only usable photo), 10713 (photo claims it "stimulates blood circulation"), 10806 (same mirror phone
  holder as 22191). Twin holds cleared after looking at the photos: 11295 (Shieldom spray vs Shield Bright and S-Pro),
  13923 (manual chopper vs electric grater and spiraliser), 21301 (Bubble Mousse vs Argan shampoo).
  Migration `20261220133000_s18_iq_step1_pictures.sql` puts the approved photo first on all 31 and reruns Iraq.
- 20 Dec, **Iraq steps 2-3** (re-judge under rule 2): 115 products (15 hidden for their picture, 100 of session 17's
  112 left-out fails; the 12 failed for "not sold", a mismatch or the session's own look stay out) judged by 4 helpers,
  every pass looked at by me on contact sheets: **85 pass**. Overruled: 15171 (Skyworth print, a big brand Taager's
  data does not name), 17031 (Intex print, not named), 15503 (action camera: cameras stay out, as in Oman), 18799 (The
  Pink Stuff: a famous UK brand that Taager's data cannot show is genuine), 14409 (judged photo does not exist).
  Intex on 14926 and Vacmaster on 20170 stand: Taager's own data names them.
  - 10 hidden listings back on sale (`20261220141500_s18_iq_rejudge_restore.sql`): 13630, 9181, 10219, 19767, 20613,
    22206, 17621, 20676, 11032, 12002. 10497 (gun-shaped bubble toy), 14730 (snoring claims), 19069 (two brands),
    22585 and 22931 («عرض» on the only two-piece photo) stay hidden.
  - 75 passes need pages (build next): `iq-lo-pass-ids` in the session scratchpad, listed in the build's control file.
- 20 Dec 12:15-12:25: Iraq rerun (12:06) finished; restore migration applied (12:15, success); UAE rerun
  (`20261220131500_s18_ae_rerun_after_add_all.sql`) dispatched 12:22. Iraq build **cefc0325** started for the 75
  passes (`control/iq-s18-3-start.json`, research skipped): 74 selected, 9145 stays out (Taager profit 0 at the
  minimum, fill rule 4). 66 pages reused from session 17's writing; 8 new pages being written by one helper
  (batch `session_13d35d9a…`). Iraq step-4 candidates (opened categories, profit above 0, not listed, not in this
  build) saved for the next build once this one is published: 31 car accessories and power tools (welders, drills,
  saws, foam wash guns, inflators/compressors, car vacuums, a dash cam 9182). Left out: DeWALT and Porsche prints
  (look-alikes), CarPlay adapter (Apple name), headlight bulbs (car part), driving and dimming glasses (fashion),
  Taager-profit-0 items. No gaming gear in Iraq's catalogue.
- 20 Dec 12:30-12:50, **Iraq step 3** (build cefc0325): 6 new pages by one helper (13608 and 15685 refused: contents
  unclear or contradictory), 66 reused. Published hidden for their photo: 70 (`control/iq-s18-3-publish.json`,
  `-publish-main.json`, `-publish-notdup.json`). Twin holds looked at side by side: 9 are different products
  (10134, 10842, 12069, 11990, 10696, 20170, 9139, 21441, 20444); **10790 is the same folding fan** Iraq already sells
  and stays out. **20523 is priced 1.41x the minimum**: not published, waits for Duet. 10315 (children's camera) stays
  hidden: cameras stay out. Migration `20261220150000_s18_iq_step3_pictures.sql` pins the judged photo on 69 and
  reruns Iraq.
- 20 Dec 12:35-12:55, **Iraq step 4** (opened categories, build d2849039): 31 candidates; the build kept 19 (out:
  4 `vehicle_parts` by tyre words, 4 `off_brand`, 1 out of stock, 2 near-duplicates, 1 same family as a stronger offer,
  10430 already in step 3). Prices 1.01-1.17x the minimum: none priced up. 3 helpers wrote 17 pages (9182 dash cam and
  13087 refused: data and photos disagree). Published 11; nine back on sale with a rule-2 photo
  (`20261220153000_s18_iq_step4_pictures.sql`): 10311 saw, 12588 gas soldering pen, 12957 screwdriver, 13340 foam wash
  gun, 13622 soldering iron, 13912 drill-to-saw adapter, 15204 car 5-in-1, 15574 welding gun, 20860 headlight spray
  (Flamingo, not the GETSUN listing). Hidden: 14011 (four boxes in the photo), 22029 (no photo of both pieces).
  **Not published, owner may want to look:** 12548 drill and 13859 grinder, teal and black and sold as "Japanese":
  possible Makita look-alikes. 12030/22758 (packs around the car vacuum Iraq already sells), 21040, 22281 left out.
- 20 Dec 13:00-13:20, **Iraq done** (steps 1-5). Look-alike verdicts applied (`20261220154500_s18_iq_twins.sql`);
  picture check 0 unapproved, integrity 0, twins 0; live QA every product (run 50627997071) 375 checks, 0 problems,
  sitemap 187 of 187. Price proof: 6 Iraq quantity offers whose 3-piece price equals the 2-piece per-piece price (nightly
  offer builder; follow-up). Shown / unpaused: sa 366/393, ae 65/72, om 84/92, eg 47/56, iq 187/225. Duet list
  `docs/archive/market-check-priced-up-iraq-2026-12-20.md` (20523 held; 119 for the background check). Owner: "Taager add all"
  Iraq (79 new + 28 waiting), then an Iraq sync (36 stale stock readings). **Next: Egypt** (steps 1-5), then Saudi.
- 20 Dec 17:40, owner ran **"Taager add all" for Iraq**; Iraq rerun `20261220160000_s18_iq_rerun_after_add_all.sql`
  (PR #642) applied.
- 20 Dec 17:45-18:05, **Egypt step 1** (session 17's held builds 7a95ca3a and 5685d643). Published 28
  (`control/eg-s18-1a-publish*.json`, `eg-s18-1b-publish*.json`, price check 40%): 13 with their main picture, 15 hidden
  for the studio or a Taager photo. Not published: 21783 (medicinal), 13787 (cushions not included), 547 (photo file
  names hold spaces; page has no picture) and **26 priced more than 1.40x the minimum** (to Duet): 840, 1748, 4023,
  4372, 4811, 5272, 15655, 18486, 20168, 20711, 23095, 23096, 23099, 23103, 23105 (7a95ca3a); 2550, 2787, 2850, 7409,
  7501 (1.402x), 7695, 10519, 12065, 13361, 13643, 18484, 18517 (5685d643). Migration
  `20261220163000_s18_eg_step1_pictures.sql` (PR #643): 5 studio pictures of session 17 registered and restored (10667,
  20552, 21353, 21805, 22117); 10 Taager leads pinned (2815, 9570, 15961 overlay under rule 2; 9570's approved photo is an
  upper-case .JPG, so its other photo leads).
- 20 Dec 18:00, **Egypt step 2**: 16 hidden for their picture judged again. Back (`20261220170000_s18_eg_step2_restore.sql`,
  PR #644): 515, 1158, 6479, 8050, 10875, 11179, 15283, 22181 (overlay leads), plus looked-at records for the 13 pages
  published with their main picture. Still hidden: 13497, 18838 (cropped), 18219, 19278, 21374 (props not included),
  22273 (no photo of both pieces), 16302 and 19920 (water guns). Twin 11179 vs 10830 (different fans) recorded
  (`20261220173000_s18_eg_twins.sql`, PR #645). Picture check 0 unapproved, integrity 0. The order-site check lists 23
  products missing on the Egypt connector site: the owner's "Taager add all" for Egypt brings them in.
- 20 Dec 18:10, **Egypt step 3**: 69 of session 17's 83 left-out picture fails sent to 4 helpers (`eg-group1..4.txt`,
  `JUDGE-BRIEF-S18.md`); 14 stay out for reasons rule 2 does not change (19683, 17851, 1811 not sold; 544, 4129, 20710,
  11610, 10511, 2400, 13605, 18578 session look; 14279, 16896 mismatch; 12736 price on photo).
  **Egypt step 4** candidates (30, for the same build): 259, 1006, 1070, 2347, 2779, 7612, 8069, 9104, 9383, 9402,
  10018, 11168, 11201, 11513, 11828, 13097, 13367, 13464, 13702, 14005, 16814, 17677, 18141, 18964, 19154, 20158, 21039,
  21804, 22506, 23036. Left out: LED lamps, parking sensor, ignition buttons, valve caps, shock guard (car parts); CarPlay
  screens; 10655 (handheld console with 500 built-in games); 10572 (Transformers); 2- and 3-packs of 8069; bundles mixing
  unrelated items.
- 20 Dec 18:15-19:10, **Egypt steps 3 and 4** (build 74f3e1fd, 75 ids; 66 selected; 34 new pages by 4 helpers, whose
  prompt said power tools, car accessories and dash cams are now sold). Helpers refused 6: 21832 and 13939 (no product
  data), 8754 (random shape and colour), 2347 (bumper lip: a car part), 13097 (exterior fog lamp: a car part), 22506
  (drill in another big brand's yellow-and-black look). Build left out 1006 (market below minimum), 9402 off-brand,
  17677 and 21039 (tier dearer than singles), 16411 (near-duplicate of 7612), 11201 and 11513 (cost far from similar),
  18964 and 20158 (same family as a stronger offer). **21 priced more than 1.40x the minimum, not published (to Duet):**
  259, 302, 605, 619, 2525, 2779, 3009, 3595, 4445, 4538, 7151, 8098, 9004, 9521, 9686, 10020, 14029, 15535, 17589,
  19923, 20551. 13367 (bare TOTAL drill) is the same drill as the 11828 kit: not published (one card per product).
  Published 38 (`control/eg-s18-3-publish*.json`; four held look-alikes published with `not_duplicates` after a side
  look: 18141, 20582, 13701, 11178). Pictures (`20261220190000_s18_eg_step3_pins.sql`, PR #647): 27 back with a judged
  lead (21 step-3 verdicts; new picks 9383, 10018, 14005, 18141, 19154, 21804), 6 shown pages keep only clean photos.
  Still hidden: 1070 (dent collages only), 11168 (extra battery shown), 11828 (one battery of two), 13464 (no photo
  with the polish bottles), 16814 (no photo with the headlight restorer). Look-alike verdicts for 3 pairs
  (`20261220193000_s18_eg_twins2.sql`). Egypt after the rerun: shown 87, picture check 0 unapproved, integrity 0.
  Duet list `docs/archive/market-check-priced-up-egypt-2026-12-20.md`: 48 priced up (27 from session 17's builds + 21), 69 on sale
  for the background check. The rerun's order-site check: 55 products the store needs are missing on the Egypt
  connector site, so the owner's "Taager add all" for Egypt is needed.
- 20 Dec 19:15, **Egypt done** (steps 1-5). Twins 0 after `20261220193000_s18_eg_twins2.sql` (PR #648). Live QA every
  product (run 50664381114): 175 checks, 0 problems, sitemap 87 of 87. Shown / unpaused: sa 366/393, ae 65/72, om 84/92,
  eg 87/102, iq 196/235. Owner: "Taager add all" for Egypt (55 missing on the connector site); Duet list
  `docs/archive/market-check-priced-up-egypt-2026-12-20.md`. **Next: Saudi** (steps 1-5) tomorrow morning.
- 20 Dec 20:55, owner ran **"Taager add all" for Egypt**; rerun `20261220194500_s18_eg_rerun_after_add_all.sql` (PR #650).
  The site read now works: 6 products came back, but **33 published today are not on the Egypt connector site and are
  hidden until they are** (4944, 9742, 10018, 10667, 12535, 14719, 15599, 15643, 15693, 15826, 15961, 16055, 16056,
  16130, 17194, 17214, 18141, 18220, 18629, 19139, 19154, 19622, 19788, 20552, 20582, 20976, 21353, 21747, 21804, 21805,
  22117, 22272, 23036). Egypt shows 77. The nightly run puts each back as soon as the site lists it.
- 20 Dec 21:20, owner ran **"Taager add all" for Egypt again**; rerun `20261220210500_s18_eg_rerun_after_add_all_2.sql`.
  25 more back on the store: **Egypt shows 102**. Still not on the connector site, hidden until they are (left to the
  nightly run): 19139, 19154, 19622, 19788, 20552, 20582, 20976, 21353.
  Shown per store at day end: sa 366, ae 65, om 84, eg 102, iq 196. **Next: Saudi** (steps 1-5) tomorrow morning.
- 20 Dec 21:30-21:45, **owner's notes for Saudi**: (1) tyre care and tyre pumps are car accessories, not parts: picker
  fixed (`selection.ts`, PR #654 and the repair-kit follow-up; tests in `brain-batches.test.ts`; helper brief's refusal
  list now follows fill-week rule 3). UAE/Oman ids to take in: 11542, 11596, 11605, 16575, 17506 (15738 was left out as a
  near-duplicate of 21106, not as a part). Saudi candidates found: inflators and compressors 7557, 9005, 9482, 9675,
  13460, 15031, 17574 (16966 to read); tyre shine 13289; wheel-nut drills 11012, 19563; tyre lever 10308; puncture
  repair 10163, 10225, 19722, 19989. (2) The upper-case .PNG/.JPG photo fix waits (one product). (3) Duet now checks all
  stores in risk order and writes `market-check-verdicts-risk-2026-12-20-part-<n>.md`; when the owner says a part is on
  main, apply it with our actual shown price, as for UAE.
- 21 Dec 04:00-05:00, **Saudi step 1** (owner: "Start Saudi now, steps 1-5 … keep to about 15% of the weekly plan").
  Seven held session-17 builds published (`control/sa-s18-1-*`, all with `price_check` 40): about 260 shown and 64
  hidden for their picture. Left out: picture holds 21432, 21922, 18005, 10170, 22397, 20272, 21649, 13352; session-17
  refusals; priced more than 1.40x Taager's minimum (Duet first): 7059, 7356, 12439, 12756.
  **Look-alike holds**: 104 held, each looked at side by side with the listed product. 90 published with
  `not_duplicates` (`control/sa-s18-dup-*`: 76 shown, 14 hidden for their picture). Left out as the same product:
  8739 (=18659 inflatable sofa), 12714 (=12836 stick, colour), 15920 (=22367 lighthouse lamp), 18274 (=19034
  toothpaste), 20219 (single of the 4-pack 21630), 20420 (=21778 flood light, brand print), 20598 (=20599 hot-air
  brush), 21953 (=22131 sealant), 21892 (colour of 17566 table set), 17942 (50 ml of 16132 oil); 21643 left out as a
  look-alike of a power-tool brand's work light; 18005, 20272, 22397 picture holds.
  **Pictures** (`20261221120000_s18_sa_step1_pictures.sql`): 39 pages lead with session 17's studio picture
  (manifests `studio/sa-s17-5`, `sa-s17-6`, each looked at), 35 with the Taager photo the 15 Dec queue approved (each
  looked at again). Still hidden for their picture: 21704, 22065, 22416, 22715 (studio pictures not made yet).
  Saudi before this migration: 729 shown.
- 21 Dec 05:00-05:40, Saudi step 1 closed. `20261221120000_s18_sa_step1_pictures.sql` (PR #656) put 74 hidden pages back
  (Saudi 802 shown). The picture check then showed 329 shown pages with no recorded picture (published with the helper's
  approved main, but not recorded): `20261221130000_s18_sa_step1_record_pictures.sql` (PR #657) records the main
  picture, the clean gallery and the section of 328 and hides 19409 (3 bottles; no clean photo shows all three).
  Picture check 0 unapproved, integrity 0. Look-alike check: 120 pairs, each looked at; 5013 (= 13017 windscreen
  umbrella) and 20026 (near-copy of the 20027 cutter bundle) retired, 118 recorded as different
  (`20261221133000_s18_sa_twins.sql`). Duet list `docs/archive/market-check-priced-up-sa-2026-12-21.md`: 4 priced up (7059, 7356,
  12439, 12756; 5780 was refused by its helper), 407 on sale for the background check.
- 21 Dec 05:05-06:05, Saudi day closed. Price audit "33 flagged of 763": all `stale_evidence` (seller readings 17-20
  days old), no price rule broken; listed as List 3 in `docs/archive/market-check-priced-up-sa-2026-12-21.md` for Duet. Live QA
  every product (run 50733240111): sitemap 761 of 761; 390 px 761 pages, 0 problems; desktop pass cut by the 50-minute
  workflow limit (raised to 110). Shown: sa 761 / 799, ae 67 / 74, om 84 / 92, eg 102 / 117, iq 196 / 235.
  Deferred to the next days (pace): Saudi steps 2-4 (37 hidden with a picture pass, ~580 picture fails, the tyre-care
  build incl. 16966) and studio pictures for 21704, 22065, 22416, 22715. Owner: **"Taager add all" for Saudi** (405
  missing on ops-sa), then I rerun Saudi. Day note: `docs/archive/update-2026-12-21-session-18.md`.
- 21 Dec 06:30, owner: "Taager add all" for Saudi crashed Chrome four times (out of memory, 405 picks). (1) The 403 still
  needed (5013 and 20026 retired since) given to the owner as 9 `ym:sa:` lists of up to 50, from `woo_site_checks.missing`.
  (2) `tools/taager/add-all.js` v8: at most 50 a run; a pick list opens product pages one by one without scrolling the
  card page and copies the rest after 50; card scrolling stops at 800 (browser test: 53 picks → 50 added, 3 copied).
  (3) Owner: Duet's market checks stopped for this week; the market check moves to just before ads, only for the products
  the owner picks to advertise; 7059, 7356, 12439, 12756 stay off sale (CLAUDE.md fill rule 1 updated). (4) /admin
  "Could not load daily offers": `store_daily_offer_state('sa')` took 8.3 s (signed-in limit 8 s);
  `20261221150000_s18_daily_offers_list_speed.sql` computes its d0 step once: 2.4 s, same rows. Next: owner's add-all
  batches, Saudi rerun, then Saudi steps 2-4 at today's pace.
- 21 Dec 10:00-10:45, owner: "all 9 saudi batches added". Saudi rerun (`20261221160000`): order site missing only
  22015 (SA03010SRUI799) and, after step 2, 21704 (SA030104WWZ399).
  **Page figures** (`20261221170000_s18_sa_page_figures.sql`, PR #663): 8 pages with a figure Taager's data does not
  give and 1 feminine verb («لُفّي») fixed. Mistake found afterwards: the fix sent each page's shown text to
  `brain_revise_page_core`, which reads the section from the page's own content, so the 9 lost their section;
  `20261221190000_s18_sa_sections_twins.sql` (PR #664) put each back from `extras.section_ok`. Lesson: always revise
  from the approved content (`brain_product_analysis.content`), never from `brain_listings.page`.
  **Saudi step 2** (`20261221180000_s18_sa_step2_pictures.sql`, PR #663): the 205 products hidden for their picture
  judged again under fill-week rule 2 by 4 helpers (`JUDGE-BRIEF-S18.md`); 150 passes, each lead looked at full size.
  Left out: 18814 (video walkie-talkie: cameras stay out), 22436 and 4988 (feminine sales text on the photo). 147 pinned
  (34 clean, 113 with Taager's sales text; 7 bundles with a lead showing every piece: 18509, 21508, 22897, 21586, 22925,
  21630, 20685). 146 shown; 21704 waits for the order site. 59 still hidden for their picture (step 3).
  After the rerun: picture check 0 unapproved; 30 look-alike pairs, each looked at side by side, all different
  (`20261221190000`, `20261221200000_s18_sa_twins2.sql`); the page check (Integrity export + `integrity-pages.ts`)
  found 10 newly shown pages with a figure Taager's text does not give: 21879's 3 attachments and 21586's 4 bottles are
  on Taager's photos (figures_ok); 21586's photo says 500 g a bottle, the page said 500 ml (corrected); the rest taken
  off the page (2 in 1, SUS 304, 3 ways, 5 litres, 134 cm, 360°). Integrity 0. Price audit "38 flagged of 903", all
  `stale_evidence`. The store check's "same product twice" lists products sharing a Taager name: the new pair
  22374 / 10767 (boxing machines) are different (6-pad octagon vs 4-pad board); the rest are Taager's placeholder
  name "." or pairs judged this morning. Shown: sa 903 / 944, ae 67 / 74, om 84 / 92, eg 102 / 117, iq 196 / 235.
  Republishing a bundle clears its bundle-picture approval: 21508 and 21586 recorded again
  (`20261221210000_s18_sa_bundle_pictures.sql`). Not done today (pace): step 3 (59 hidden for their picture plus the ~580 picture fails), step 4 (the tyre-care build).
- 21 Dec 18:40-19:30, owner: "Ran add all for 21704 and 22015. Rerun Saudi. Start the tyre-care build (step 4), then
  stop for today." Saudi rerun (`20261221220000`): 21704 shown; 22015 (SA03010SRUI799) still missing on ops-sa though
  orderable at Taager: left to the nightly run. **Picker word list** (PR #668, deployed): «ماطور/ماتور هواء» (air pump)
  no longer reads as a car part. **Saudi step 4**, build ff80c679 (session mode, 2 helpers): left out 7557, 9005, 9482,
  10225, 10308 (not orderable at Taager), 10163 (near-copy of 19722 and under the floor), 19563 (BOSS wrench in Bosch's
  look, refused by its helper); 9675 and 13460 were dropped by the old word list (a second build for them next time).
  Six pages written; leads looked at full size: 11012, 15031, 17574 clean, 13289 with Taager's sales text: pass;
  16966 (no photo shows the ten plugs the title names) and 19722 (the only whole-set photo has a discount badge) stay
  hidden for their picture. 15031 was held as a twin of 20879 (pump with hand vacuum): a jump starter, different,
  published with `not_duplicates` and recorded. Lesson: `publish_for_studio` takes only picks whose main photo failed
  (`main_ok` false); a pick with a passing main photo needs `publish` (17574 was silently left out the first time).
  `20261221230000_s18_sa_tyre_pictures.sql` (PR #669) pins the four leads and reruns Saudi; the four now wait for the
  order site (`ym:sa:11012,13289,15031,17574`). Checks after: picture 0 unapproved, look-alikes 0, integrity 0.
  Sections under 3 shown products: ae grooming 1, organize 1, tools 1; eg beauty 2, grooming 2, organize 2; om
  cleaning 2, grooming 2, kids 2, organize 2, tools 2; sa and iq none (a section under 3 is not listed in the menu).
  Shown: sa 904 / 945, ae 67 / 74, om 84 / 92, eg 102 / 117, iq 196 / 235. Next (22 Dec, ~15%): Saudi step 3, first the
  61 hidden for their picture, then the ~580 picture fails, best-selling sections first; build 4b (9675, 13460).
