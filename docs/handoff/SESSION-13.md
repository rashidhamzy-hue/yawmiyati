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
