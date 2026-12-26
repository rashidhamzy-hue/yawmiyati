# Session 13 (11 Dec 2026): catalogue integrity: duplicates, main pictures, prices

Status words: VERIFIED LIVE (read from the database after the change), CI-PASSED, SOURCE-ONLY. The paid API stayed
paused; no orders, no contact with Taager, no DNS or indexing change, no spending, no branch deleted, owner switches
untouched. **The scheduled task "Yawmiyati daily product wave" is paused** (trig_01MSfC1c6Qy2JtggziUD6kot, enabled =
false) and stays paused: session 14 (verification) switches it back on.

This session finished duplicates and main pictures in all five stores and proved the prices independently. It did
**not** do the market comparison, the gallery clean-up or most of section 4 of its prompt: see "Not finished".

## Pull requests and migrations (all applied with Staging SQL)

| PR | What |
| --- | --- |
| #481 | `scripts/integrity-export.mjs` + workflow "Integrity export": listings, picture ids, Taager names and minimums (never a cost) to `brain-session:integrity/<store>.json` |
| #482 | 21 duplicates retired; the permanent duplicate check; Egypt's returns wording |
| #483 | Main-picture standard; audit of ae, om, eg, iq; picture frame; nightly picture check; duplicate verdicts recorded |
| #484 | Saudi main-picture audit; two medical-claim listings retired; `scripts/integrity-prices.sql`; this file |
| #485 | Wrap-up migration (see section 4) |

Migrations: `20261214100000_s13_retire_duplicates`, `20261214110000_s13_twin_check`,
`20261214120000_s13_main_pictures_small_stores`, `20261214130000_s13_twin_reviews`, `20261214140000_s13_main_pictures_sa`,
`20261214150000_s13_wrap_up`.

## 1. Duplicates (VERIFIED LIVE: `store_twin_candidates` returns 0 rows in all five stores)

How: `scripts/integrity-duplicates.py` over every listing that is not retired (perceptual hash of every photo, Arabic
title words with weak letters ignored, Taager names, section, Taager minimum within 15%), plus a read of all 664 Saudi
titles section by section. 687 candidate pairs (sa 646, om 15, eg 11, iq 8, ae 7). The pictures of about 70 groups
(every pair that was close by title, photo or name) were looked at side by side.

- **Retired: 21** (sa 20, iq 1). The owner's breakfast maker was **five** cards of one product (one stays). The others:
  bulb-socket ceiling fan, yellow steam cleaner, foldable washer (pink/beige), corded stick vacuum (blue/red), spray
  spin mop (green/white), 6-compartment grain dispenser, telescopic corner organiser, heating blender (same photo),
  electric pan (same photos), 5-in-1 hot-air styler, one-step hot-air brush, electric peeler, green vegetable cutter,
  herbal shampoo bar, and three supplier bundles shown with the single product's main picture (sa vegetable washer +
  basket, sa spray brush + serum, iq shoe rack + polish). The kept one of each pair has the better stock, photos or
  price; the ids and reasons are in the migration.
- **Kept apart: 136 pairs recorded** in `store_duplicate_reviews` (sa 134, eg 1, om 1): another model, design, size,
  count, or a set against a single piece with its own main picture. Examples: the Egypt water guns (two designs), the
  Iraq vegetable preparers (Sonifer white, TAG black), the Saudi infrared cookers (three makes), 108-herb oil 250 ml
  and 1 litre, foundation stick and its 2-stick pack.
- The rule used: **one card per moulded product.** Another SKU, brand print or colour of the same product, or a bundle
  whose main picture is the single product's, is a duplicate.

Permanent:
- `brain_session_control` publish now runs `brain_run_twin_hold`: a pick that looks like a live product or like a
  better-ranked pick of the same build is held (`decision.possible_duplicate_of`), not published
  (`docs/handoff/SESSION-MODE.md`, last section).
- Nightly step `duplicates` (`learn/daily.ts`) reports `store_twin_candidates` in the brief.
- Tests: `docs/twin-check-test.sql` (in CI), `src/test/duplicate-note.test.ts`.

## 2. Main pictures (VERIFIED LIVE for ae, om, eg, iq; Saudi applied with #484)

The standard is in `docs/DESIGN-SYSTEM.md` ("Main picture"). Every shown main picture was looked at on numbered contact
sheets in catalogue order; for every failure the whole gallery was looked at photo by photo.

| Store | Checked | Passed as it is | Swapped | Hidden (no photo passes) | Shown after |
| --- | --- | --- | --- | --- | --- |
| sa | 607 | 391 | 47 | 169 | 436 (two more retired, below) |
| ae | 49 | 25 | 9 | 15 | 34 |
| om | 53 | 24 | 10 | 19 | 34 |
| eg | 46 | 21 | 11 | 14 | 32 |
| iq | 37 | 23 | 5 | 9 | 28 |
| all | 792 | 484 | 82 | 226 | 564 |

Before and after sheets: branch `qa-shots`, folder `s13-main-pictures/`.

- Hidden = `paused = {kind: "main_picture", reason, seen: [photo ids]}`. Nothing un-hides it by itself except a session:
  the nightly step `main_pictures` (`store_picture_check`) lists hidden products for which Taager now has a photo that
  is not in `seen`; a session looks, and restores with a migration (set `paused = null`, lead photo, `main_picture_ok`).
- Approved = `extras.main_picture_ok` holds the first picture's id. The nightly step reports every shown product whose
  first picture is not the approved one (a new product, or a changed picture). After this session: 0 unapproved.
- Builds: a picture with text can no longer lead (`orderPictures`); `main_ok` false means not published. The helper
  brief carries the standard.
- Frame: `ProductTile` draws the whole picture (`object-contain`, `p-2`) in a square white frame; the three small
  product thumbs (similar products, assistant, cart) no longer crop. Test `product-picture-frame.test.ts`.

Honest limits of the look: it was done on 150 px tiles, so a small text mark can have been missed, and "light plain
background" was read generously (white, light grey, light beige studio surfaces pass; a product beside its own box or
its accessories passes). The grid is clean but not uniform: backgrounds still vary between white and light grey.
Some hidden products may have a passable photo among Taager's images that the page writer had dropped as "promo".

## 3. Prices

- **Independent proof**: `scripts/integrity-prices.sql` recomputes every shown price, deal, set, free-delivery offer and
  crossed-out price from `taager_catalog.financials` with its own arithmetic (no pricing code, no audit code). Run on
  11 Dec over all five stores before the picture changes (sa 607, ae 50, om 53, eg 46, iq 37): **0 under Taager's
  minimum, 0 above a real maximum, 0 under the floor (lowest profit: sa US$5.07, ae 3.54, om 3.64, eg 3.05, iq 3.05),
  0 under 15% margin, 0 deals dearer per piece, 0 sets dearer than their pieces, 0 losing free-delivery offers,
  0 false crossed-out prices.** 2 rows: Egypt `73bdde…` (549 EGP, margin 50.7%) and `e4d0ac…` (649 EGP, 50.1%).
- Three false alarms of the first draft, and what they taught: Taager writes maximum 0 for "no maximum"; a
  free-delivery day's "regular" figure is the door total (price + delivery); 64 Saudi products are door prices
  (delivery inside the price), so their profit is after the delivery fee.
- It agrees with the nightly audit, which on 11 Dec flagged the same two Egypt rows (`margin_above_band`) and one Saudi
  row the proof does not model: `65d6b1…` (`delivery_flag_mismatch`, `dearer_than_cheapest`, `offer_problem`).
- **Not fixed: the audit is not at 0** (eg 2, sa 1). Cause of the Egypt rows as far as it was traced: both were
  published by a session with `price_check` and no shop evidence; the nightly re-price writes no proposal for them
  (`brain_reprice_proposals` is empty for both), so the 50% ceiling is flagged every night and never corrected.
  Lowering each by 10 EGP brings them inside the band; the fix belongs in the re-price rule, not in the rows.
- **Not done: the market comparison** (150 Saudi products, 30 per smaller store, against Amazon.sa, Noon and local
  shops). No web search was run for it.

## 4. Other things a shopper could catch

Done: two Saudi listings retired under the standing rules (FEG hair-growth spray, an "antibacterial" intimate cream);
Egypt's returns sentence now says a defective or different product, 14 days (`customer-service-copy.ts`,
`commerce-facts.ts`).

Also fixed (#485, migration `20261214150000_s13_wrap_up`): six Saudi listings of never-sold kinds that were not shown
but not retired (two tablets, a solar CCTV camera, a camera robot, a cordless garden tool set, a grass trimmer); set
taglines written before 10 Dec that still addressed a woman («شعركِ»); the ae colour twin (white nano sprayer) whose
first picture had not been on a sheet (looked at, approved). **A colour twin has no card of its own: sheets built from
the catalogue miss it. Build them from `store_picture_check` instead.**

Found and **not** fixed:
- Galleries: photos that contradict the product were seen (a hand gripper in the yoga ball's gallery, a green roll in
  the pink cloth roll's) and not removed; no gallery clean-up was done.
- Not checked at all: section of each product, page numbers against Taager's data, counts and variants against the
  photos, broken images, sets against their themes after the hides.

## Not finished (for the next session, in this order)

1. Price audit to 0: the re-price rule for products without shop evidence (two Egypt rows), and Saudi `65d6b1…`.
2. Market comparison with web search (150 sa, 30 each for ae, om, eg, iq), figures and links in the project doc.
3. Section 4 of the session-13 prompt: the list above, each with a nightly check.
4. Galleries: contradicting and repeated photos.
5. Sets and offers after 226 hides and 23 retirements: the nightly run withdraws what lost a piece; check each store's
   sets, daily offers and thin sections the morning after (several small-store sections may fall under 3 products).
6. Hidden products: look at Taager's full image list (`taager_catalog.detail.variant.images`) for the 226, not only the
   page's gallery; restore the ones that have a passing photo.

## Checks

- Unit tests 1,212 pass (was 1,206); SQL test `twin-check` added to CI; `bun run build` clean.
- Every migration was verified by SQL after it ran: `store_twin_candidates` 0 rows in five stores; `store_picture_check`
  0 unapproved in five stores; shown products sa 436, ae 35 (34 cards and one colour twin), om 34, eg 32, iq 28.
- Live QA after the last data change, five stores (run 48732362702): **182 checks, 0 problems**.
- Lighthouse of yawmiyati.shop, 27 pages, phone (run 48734928129): average 96.4, lowest 83 (the country chooser, one
  run; it was 89 on the morning run), homes sa 98, ae 97, om 91, eg 96, iq 98; no page with a layout jump above 0.1;
  accessibility and best practices 100 on every page.
- Sets after the hides: sa 5 (was 11), ae 2, om 1, eg 0, iq 0; no shown set holds a hidden piece (SQL).
- Sections that fell under 3 products and are therefore not listed: ae appliances, organize; eg appliances, beauty,
  organize; iq organize; om kids, organize.

## Lessons

- The shell cannot reach Supabase or the store; bulk data comes out through a workflow to the `brain-session` branch
  (never a cost). `media.taager.com` is reachable: photos go to /tmp only.
- A contact sheet of 56 tiles (150 px) and a gallery sheet of 28 products are the right sizes for a look.
- The page's stored `extras.quantity_offers` is not what the store shows; live deals are `store_offers`.
- "responsive" takes about 15 minutes on every storefront PR.

---

# Session 13, part 2 (13b, 11 Dec 2026): hidden products, galleries, price audit, page checks

Prompt: the owner's answer to part 1 (the standard is right, do not loosen it; white and light grey both pass).
PRs #487 to #496. The daily product task stays paused (session 14 switches it on). No spending, no orders, no Taager
contact, no DNS or indexing change, owner switches untouched.

## Migrations (all applied with Staging SQL)

`20261215100000_s13b_recover_hidden`, `…110000_s13b_galleries_pages`, `…120000_s13b_rerun_and_verdicts`,
`…130000_s13b_rerun_nightly`, `…140000_s13b_market_search`, `…150000_s13b_sale_on_door_price`,
`…160000_s13b_offers_second_pass`, `…170000_s13b_rerun_sa`, `…180000_s13b_market_hides_eg`.

## 1. Hidden products judged again at full size (VERIFIED LIVE)

Every photo of each hidden product (page gallery + `taager_catalog.detail.variant.images`; Taager held no photo
that part 1 had not seen) on 384 px tiles, every candidate again at 768 px.

| Store | Judged again | Recovered | Still hidden |
| --- | --- | --- | --- |
| sa | 169 | 8 | 161 |
| ae | 15 | 1 | 14 |
| om | 19 | 1 | 18 |
| eg | 14 | 0 | 14 |
| iq | 9 | 0 | 9 |
| all | 226 | 10 | 216 |

Recovered: sa travel steam iron, DLC hair straightener, toilet cleaning tablets, bed mosquito tent, double quilt,
retractable baby gate, sink strainer holder, Pilates set; ae travel steam iron; om transparent table cover. Each of
the 216 carries its own reason in `paused.reason` (`paused.rejudged = "session-13b"`). The reasons by kind: text or
a poster on every photo (about 150), a person or a hand in the clean shots, room or kitchen scenes only, a set of
which no photo shows every piece, the product cut at the frame.

**The full-size look also found ten SHOWN products that part 1 had approved from small tiles and that break the
standard** (sa: labels drawn on the curler, icon panels on the hot-air brush, a hand holding the Dr. Althea tube, a
collage on the cup holder, a caption on the gel cushion, the neck massager on a hand; and four sets whose main picture
shows one piece only: sa cup + lunch boxes, sa peeler + hand blender, sa food processor + mandoline, om blender +
grinder + chopper). Hidden. Hidden for the main picture now: sa 170, ae 14, om 19, eg 14, iq 9 (226).
Honest limit: the other 554 shown main pictures were looked at again on 200 px tiles (the gallery sheets), not at 384.

## 2. Galleries (VERIFIED LIVE)

Every photo of every shown product looked at (3,163 photos, 575 products, 200 px tiles in catalogue order).
Removed: another colour, model or count; repeats (found by picture hash and by eye); posters after the main picture
while at least three photos remain (60 posters stay because the gallery would fall under three).

| Store | Galleries looked at | Changed | Photos removed | posters | other colour/model/count | repeats |
| --- | --- | --- | --- | --- | --- | --- |
| sa | 444 | 141 | 268 | 243 | 17 | 8 |
| ae | 36 | 24 | 45 | 36 | 7 | 2 |
| om | 35 | 20 | 41 | 35 | 2 | 4 |
| eg | 32 | 18 | 38 | 32 | 4 | 2 |
| iq | 28 | 15 | 45 | 34 | 10 | 1 |
| all | 575 | 218 | 437 | 380 | 40 | 17 |

`extras.gallery_ok` = the photo ids a session looked at; `extras.section_ok` = the section it confirmed. A republish
now keeps `main_picture_ok`, `gallery_ok`, `section_ok`, `figures_ok` (they name what was approved, so a changed
picture is still reported). Retired: the Egypt bundle "pen holder with clock + 4 workbooks" (led by the single
holder's picture, sold as its own card).

## 3. Price audit: 0 flags in five stores (VERIFIED LIVE, saved audits of 11 Dec 08:50 to 09:16 UTC)

- **Re-price rule**: `proposeReprices` skipped every product without a shop price. `reprice()` now marks a change
  `forced` when the price breaks Taager's limits or the 15-50% band; without a shop price the answer is the nearest
  price point inside the band (`nearestInBand`), not Taager's default. The audit counts a forced change too.
  Test `reprice-no-evidence.test.ts`. The two Egypt fans of part 1 are hidden for their main picture today, so
  the rule will act on them when they return (they are out of the audit while hidden).
- **Saudi "delivery setting"**: the salad spinner was priced with delivery inside (119 SAR) and then received a
  Taager-sale offer (109 SAR); together they went under the floor, the database refused its delivery-included offer
  (`loss_after_delivery`) and the shopper paid the price and the fee. `saleProposals` no longer passes a sale on for a
  door price that cannot carry it; the sale was withdrawn and the delivery-included offer restored.
- **Found on the way**: `brain_offers_apply_rules` took broken live offers off before it approved the night's new
  ones, so a new "2 for" could leave an older "3 for" dearer per piece until the next night (flag `deal_not_cheaper`).
  It now takes off again after the approvals.
- Saved audits: sa 434 products 0 flags, ae 36/0, om 34/0, eg 31/0, iq 28/0.

## 4. Market comparison: PARTLY done

- `scripts/integrity-export.mjs` now writes `integrity/market.md` on `brain-session`: the 150 most visible Saudi
  products and 30 per smaller store against the cheapest identical item in `market_price_evidence`, with links.
  Project doc `claude/market-comparison-2026-12-11.md`.
- Result: sa 149 of 150 have an identical item, 89 more than 15% dearer **against one shop, Souq Waffar (another
  Taager reseller), whose saved rows carry no delivery fee**. Its shipping page says delivery is not free for one
  piece and the fee shows at checkout (free from two pieces). With a fee like ours most of the 89 are not dearer.
  Nothing was hidden on that basis. ae 2 of 30 with an identical item (0 dearer), om 1 (0), eg 8 (3 dearer), iq 4 (0).
- **Fresh web search today: 4 Saudi products only** (Anua serum, Seoul 1988 cream, Dr. Althea 345, Karseell mask)
  against Nahdi, Sephora, Al-Dawaa, Watsons, Nana. Saved as evidence; the rule lowered the Anua serum from 129 to
  89 SAR; the Karseell mask (Nana 46.75 SAR, Taager minimum 85) is hidden (`paused.kind = "market_price"`).
  Egypt: DSP crepe maker and kids' horse chair hidden (43% and 48% dearer than DSP's own shop and rozks.com).
- **Not done**: a fresh web search of the other 146 Saudi and 120 smaller-store products against Amazon.sa and Noon.
  One search costs about 12,000 tokens of results; 270 products do not fit one session. Do it in batches of 25,
  branded products first (they are the ones with an identical item at a pharmacy or marketplace).
- Open question for the owner (money): the Saudi US$5 floor and the reseller's real delivery fee.

## 5. Section 4 of the prompt, every shown product

| Check | How | Result |
| --- | --- | --- |
| Title matches the main picture | every main picture beside its title on the sheets | 4 sets hidden, 1 bundle retired, 1 cabinet retitled from Taager's specification (it was sold as "4-tier + 3-tier"; Taager sells one 7-drawer cabinet) |
| Every number is in Taager's data | `scripts/integrity-pages.ts` (name, description, specifications, how-to-use, attributes; unit equivalents) | 22 of 565 pages carried a figure Taager does not give: removed on 16, kept and recorded on 6 where it was read on the supplier's photos (`extras.figures_ok`) |
| Section | every product seen in its section | 1 moved (Saudi solar light, tools to home); recorded in `section_ok` |
| Colour, variant, count match the photos | galleries | 40 photos removed |
| Broken image | every photo downloaded | 0 broken in shown galleries (122 unreadable files are Taager's videos, not shown) |
| Feminine form | `feminineAddress` over every page field | 0 |
| Sets fit their theme | nightly `setFitsTheme` (already there); sets after the hides | no shown set holds a hidden piece |

**Nightly step `integrity`** (`learn/page-integrity.ts`, `store_integrity_check`, `store_page_integrity_rows`):
galleries and sections no session has looked at, a photo twice in a gallery, a page figure Taager does not give, a
feminine form, a main picture that no longer loads (HEAD, eight at a time, 20 s). Test `page-integrity.test.ts`.

## 6. The nightly checks ran (VERIFIED LIVE)

The 03:20 UTC run of 11 Dec was before part 1's code was merged, so it proved nothing. `brain_daily_rerun(store)` /
`brain_daily_rerun_all(first)` start the nightly loop by hand, one store every four minutes, and refuse inside
03:15-04:05 UTC. Runs of 08:46-09:16 UTC, every store: `duplicates: 0 pairs`, `main_pictures: 0 unapproved`,
`integrity: 0 galleries, 0 sections, 0 repeats, 0 figures, 0 feminine, 0 broken of N pictures` (N = 434, 36, 34, 31,
28). The duplicate check raised two pairs after this session's own retitle and section move: looked at, different,
recorded.

## 7. Thin sections

Left unlisted, nothing added: ae organize 1; om kids 1, organize 1; eg appliances 2, beauty 1, organize 2; iq
organize 2.

## State after part 2

Shown: sa 434, ae 35, om 34, eg 29, iq 28 (560). Live QA after the last data change, five stores
(run 48753763487): **182 checks, 0 problems**. Lighthouse (run 48756599245): 27 pages on a phone, average 98.4, lowest 95 (Saudi search), homes sa 99, ae 99, om 96, eg 99, iq 98, no layout jump above 0.1, accessibility and best practices 100 on every page. Unit tests: 1,222 pass (was 1,212).

## Not finished

1. Market comparison by fresh web search: 4 of 270 products done (section 4 above).
2. Main pictures of shown products were re-judged at 200 px, not at 384 px; ten misses were found that way, more
   small text marks may remain.
3. Colour stated on a page against the main picture was not checked product by product (seen: the Saudi bed table
   page says black, its main picture is white).

## Lessons

- A workflow writes long tables to `brain-session`; a project doc takes them from disk (`local_path`).
- `gh pr create` and `gh workflow run` use GraphQL, which this session cannot reach: use the REST calls
  (`repos/…/pulls`, `actions/workflows/<file>/dispatches`).
- The "Workers Builds" check fails on every PR branch and passes on main: not a gate.
- `brain_revise_page_core` takes the analysis content (same keys as the page) and republishes.
