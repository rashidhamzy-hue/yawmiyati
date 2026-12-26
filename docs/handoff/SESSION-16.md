# Session 16 (13-15 Dec 2026, closed): the picture studio, and the fill toward each store's ceiling

Owner's goal (13 Dec): "I will not launch with this amount of products. I want a full store before going live."
Prompt: `claude/session-16-fill-prompt-2026-12-13.md`. Status words as in CLAUDE.md.

## HANDOFF: session 16 closed (15 Dec 2026, evening). A new session takes over (read this first)

**State of the five stores** (read-only count of `brain_listings`, 15 Dec 18:40 UTC; "hidden" includes retired and
market-price products):

| Store | Shown | Hidden | of which for the main picture | Retired or dearer than market |
|---|---|---|---|---|
| Saudi Arabia | 332 | 462 | 242 | 172 |
| UAE | 46 | 40 | 27 | 13 |
| Oman | 50 | 39 | 28 | 8 |
| Egypt | 51 | 50 | 25 | 21 |
| Iraq | 129 | 41 | 22 | 15 |

Last checks: every store had 0 unapproved pictures, clean integrity and 0 price-audit flags after its last rerun
(Saudi 15 Dec 13:12 UTC; Saudi every-product live QA 13:46 UTC: 306 pages, 0 problems). About 45 Saudi products are
hidden only until the owner runs "Taager add all" for Saudi.

**Queued for Duet's market check** (nothing in these files is built before Duet's verdicts, owner's rule of 15 Dec):

- `docs/archive/market-check-sa-queue-2026-12-15.md`: **1,190 Saudi products**, batches A-H of up to 150 (A-G 150, H 140),
  picture-ready first (836 Taager photo as it is, 348 studio, 6 video frame). 535 left out by name (section 3).
  Answers go to `market-check-verdicts-sa-<date>.md`.
- `docs/archive/market-check-eg-queue-2026-12-15.md`: **241 Egypt products**, batches A-B (150, 91): 191 photo, 50 studio. 113 left
  out by name (section 2). Answers go to `market-check-verdicts-eg-<date>.md`.
- `market-check-queue.md`: the older Egypt picks and the Saudi audit items still waiting for Duet.
- The picture result in the queues is automatic only (`scripts/picture-check.py` `rule()`): every picture still gets
  the full-size look before a page is built.

**New main-picture rule (owner, 15 Dec; PR #564, merged):** whole product the customer receives; no added text, logo,
watermark, price, badge or sales graphics (print on the product or box is fine); not a collage; no item that is not
included; at least 500 px (upscale if smaller). Scenes, lifestyle shots and hands are allowed; galleries follow the same
rule; Taager's own photos and video frames only. Written into CLAUDE.md, `docs/DESIGN-SYSTEM.md`,
`SESSION-HELPER-BRIEF.md`, `SESSION-MODE.md`; `picture-check.py selftest` covers it (it needs
`pip install rapidocr-onnxruntime`, a local text detector). The rule run moved 48 Saudi and 15 Egypt queue products to
`docs/archive/PICTURES-FOR-TAAGER-2026-12-15.md` (the stricter first run had moved 308).

**Still open, in order:**

1. **Re-judge the picture-blocked products under the new rule** (owner's task 3, from Saturday 19 Dec, 11 pm Beirut,
   when the owner's plan resets): everything in `docs/archive/PICTURES-FOR-TAAGER-2026-12-15.md` (hidden and left out per store),
   one store at a time. Hidden ones that pass go back on sale (full-size look, a migration recording the approval,
   nightly rerun with 0 flags); left-out ones go to Duet first. **Start with Saudi products that already passed Noon.**
   The script: `scripts/picture-check.py check <photo ids>`; the queue run's driver is described in the queue files.
2. **Build Saudi and Egypt waves of about 90** from each batch of Duet passes, one store and one wave at a time, at most
   3 page-writing helpers. Saudi and Egypt are not at their ceiling until these are built.
3. **The UAE test order (G1)**: `docs/handoff/G1-RUN-SHEET-UAE.md` is ready. Nothing is switched on; it needs the owner's
   yes before anything is switched.
4. At the very end, when every store is decided: the ceiling report (`claude/catalogue-ceiling-<date>.md`, every product
   left out with its reason) and switch the scheduled task "Yawmiyati daily product wave"
   (trig_01MSfC1c6Qy2JtggziUD6kot) back on. **It stays off until then.**

**What the owner must do:**

- Run "Taager add all" for Saudi (about 45 hidden until then), Oman, Iraq and Egypt (11 from Egypt wave 2).
- Replace the Taager sync bookmark with v7.
- Ask Taager for the photos in `docs/archive/PICTURES-FOR-TAAGER-2026-12-15.md` (after the re-judge under the new rule it will shrink).
- Decide on the 110 V hair comb 11244 (listing 34fb8479), shown, whose page says to use a converter.
- Say yes (or not yet) to the UAE test order with Hussein.

Still off: ordering, indexing, WhatsApp, the paid API, the daily product wave. This session's Saturday reminder was
cancelled; the new session starts the work above.

## 000000000. Tenth session 16 (15 Dec, 14:00-19:30 UTC): names read, queues for Duet, the new picture rule

- Names read for Saudi (1,773) and Egypt (369) (details in the next section); queues for Duet (#560, #561).
- "Queue media export" workflow (#562, read-only) writes Taager's photo and video ids for queued products to
  brain-session (`queue/<store>-media.json`).
- First picture check under the old rule (#563), then the owner's new rule (#564) and a second run on all 1,494 queued
  products (15 Dec, 18:20-19:25 UTC): Saudi 1,190 ready, 48 none; Egypt 241 ready, 15 none. Every product that failed
  the new rule had also failed the old one.

## 00000000. Ninth session 16 (15 Dec, 11:30-13:45 UTC): Saudi fully built from Duet's verdicts (read first)

- **Saudi candidates** (`docs/archive/market-check-sa-candidates-2026-12-15.md`, 259 verdicts, on main). 132 passes kept
  and 71 left out:

  | Reason | Count |
  |---|---|
  | One card per product | 20 |
  | CCTV/cameras (dash cams included) | 16 |
  | No passing Taager photo | 10 |
  | Bundle whose main item is another pick | 5 |
  | The owner's 15 Dec exclusions | 4 |
  | Car parts | 4 |
  | Powered ride-ons | 3 |
  | Single reasons | 9 |

  Duet's fails are out as "dearer than market". Every kept pass is now decided. **No Saudi candidate is left to build.**
- **Wave s16-1** (run c02cd429, 90 picks): 23 shown, 31 published hidden for the studio, 27 rejected. The rejects were
  18 helper refusals (claims, look-alikes or data contradicting the photos), 110 V 7922, jump starter 9126, dearer than
  Noon 10581 and 18599, and duplicates 18474, 21834, 23026, 20556 and 23130. The build left out 7 by its own rules or
  market data.
- **Wave s16-2** (run a4e12dbf, 29 picks): 11 shown, 8 hidden for the studio, 7 rejected (reasons in
  `control/sa-s16-2-reject.json` on brain-session), 2 not selected.
- **Wave s16-3** (run 82128a09, 13 picks): 6 were already shown. Juicer 18833 is shown. 4 went out hidden for the
  studio. 2 were rejected because their main item is already in the store: 21945, three of brush 21855, and 17271,
  massager 15866 plus a cushion.
- **Studio** on the 43 hidden: 11 approved at full size and restored (PRs #549, #552, #556). 32 still fail, listed in
  `docs/archive/PICTURES-FOR-TAAGER-2026-12-15.md`.
- **Fixes**:
  - `publish_for_studio` honours `not_duplicates` (#548).
  - Massager and lamp pairs recorded as different (#551, #552).
  - Two page figures nobody could read on the photos were removed (trunk organiser sizes, leg massager air-bag count).
  - Noon evidence for 13200 and 14806, so the nightly re-price brings both within 15%.
  - The leg massager set's bundle approval was restored after its revision (#553).
- **General address** (#554, #555): «لفّي» and «شدّي» are now feminine commands in `language-rules.ts`. 14 Saudi pages
  were revised to «لُفّ». The last one, shown listing 9cf847e5 (gym set 17612, published 30 Nov, its build page still
  "rejected"), was approved and revised by the session (#558, `20261218119600`). No shown or hidden page now has
  «لفّي» or «شدّي».
- **Saudi after the rerun of 13:12 UTC**: price audit 0 of 305, 0 duplicate pairs, integrity all 0. 45 products are
  hidden only until "Taager add all" runs for Saudi.
- **Saudi every-product live QA** (15 Dec, 13:46 UTC, run 49554729878): 306 product pages at 390 px and 1280 px,
  613 checks, 0 with problems; the sitemap lists 306 of 306.
- **Saudi is not yet at its ceiling.** Duet's 259 were only the top 300 of `scripts/session-pick.sql`. The same pick
  without a limit, minus the 310 ids in Duet's file, still holds about 1,700 Saudi products that no one has read. Most
  were left out of earlier builds only as `below_shortlist_cut` or `not_in_this_batch`. Same count for the other stores
  (pick without a limit): eg 369, iq 472, om 122, ae 116. Iraq, Oman and UAE were already read by name (notes under
  `ceiling/` on brain-session). Egypt's pool has not been read.
- **Names read (15 Dec, 14:45-15:00 UTC, after the connector came back):**
  - Saudi: 1,773 never-judged products, 535 left out by the store's rules, **1,238 queued for Duet** in five batches of
    250 (`docs/archive/market-check-sa-queue-2026-12-15.md`, #560).
  - Egypt: 369 never-judged products, 113 left out, **256 queued for Duet** (`docs/archive/market-check-eg-queue-2026-12-15.md`).
  - **Picture check before Duet (15 Dec, 15:30-16:55 UTC, script only).** Every queued product went through
    `picture-check.py`, the studio on up to 8 of Taager's gallery photos, then 6 frames of Taager's video (Taager's media ids
    come from the read-only workflow "Queue media export", #562). Saudi: 1,003 picture-ready (578 Taager photo as it is,
    376 studio, 49 video frame), 235 with no usable picture. Egypt: 183 ready (76 photo, 101 studio, 6 video), 73 with
    none (23 of them have only Taager's catalogue thumbnail). The 308 without a picture moved to
    `docs/archive/PICTURES-FOR-TAAGER-2026-12-15.md`; both queues now hold only picture-ready products, photo first, then studio, then
    video, in batches of 150 (Saudi A-G, Egypt A-B). Automatic only: every picture still gets the full-size look at build.
  - Session decisions on top of the helpers' reading: blood pressure and glucose meters are left out as medical devices;
    foam guns on tool batteries and a car polisher count as power tools; a card replicator and a door-opening kit are
    security bypass tools; voice-recorder pens count as covert recording devices; every FLAWLESS item counts as a brand
    look-alike; products with no real name ("." or one letter) are left out as having no honest data.
  - Next session: build Saudi and Egypt waves of about 90 from each batch of passes, as soon as Duet answers.
    **Saudi and Egypt are not at their ceiling until then.** Iraq, Oman and UAE were already read by name.
- Shown product 11244 (listing 34fb8479) is a 110 V hair comb whose page says to use a converter. The owner should
  decide whether to keep it.

## 0000000. Eighth session 16 (15 Dec): the owner's 15 Dec decisions, pictures pass done (read first)

- **G1 run sheet for the UAE** (PR #542, `docs/handoff/G1-RUN-SHEET-UAE.md`). It covers what to switch on and for how long,
  what Hussein does, the checks at each stage, and how to switch back. Nothing is switched on; that needs the owner's yes.
- **Pictures pass (owner decision 3).** Every product hidden or left out for its picture was retried from Taager's own
  sources only: every gallery photo, studio v2 on each, and clean frames from Taager's product video. Video frames came in
  with PR #543 (`picture-studio.py frames`, source id `<uuid>.mp4#f<n>`, a migration widens the source check).
  Helpers judged, at most 3 at a time. Every approval was looked at full size, and 4 doubtful ones were dropped. Restored:
  Saudi Arabia 41 (PR #546), Iraq 11, Oman 1 (PR #544), UAE 1 (PR #545), Egypt 0. Three Saudi pictures are video frames.
  - After the reruns: all five stores have 0 unapproved pictures and clean integrity. Saudi price audit 0 flagged of 305,
    UAE 0 of 39, Oman 0 of 47, Iraq 0 of 112.
  - Still blocked, listed by SKU for the owner to ask Taager: `docs/archive/PICTURES-FOR-TAAGER-2026-12-15.md`.
    Hidden: sa 210, ae 27, om 28, eg 25, iq 22. Left out for a picture: sa 78, ae 61, om 42, eg 116, iq 165.
  - Egypt EG040104WSSX99 (13497): the photos show a hot-air brush, but Taager names it a camping stove. Hidden.
- **Not on the order site (owner: "Taager add all"):** Saudi SA04030300WMP00, Oman OM030401KN0000BH, Iraq IQ030401DEXF99
  and IQ040108RABA99, plus Egypt's 11 from wave 2.
- **Saudi waves from Duet's 259 verdicts:** blocked. `docs/archive/market-check-sa-candidates-2026-12-15.md` is on no
  branch (checked main and all branches three times). Waiting for the owner to push it again.
- Plan limit (owner): at most 3 page-writing helpers, one wave at a time, stop cleanly before Thursday morning, resume
  Saturday 11 pm Beirut. The daily task stays off.

## 000000. Seventh session 16, continued (14 Dec, 19:15-20:30 UTC): Saudi read, Egypt wave 2, sync v7 (read first)

- **Saudi Taager read:** the owner's second read (18:56 UTC) is full: 4,352 rows, no errors. Saudi rerun (PR #539,
  `20261218116500`): 264 shown, price audit 0, none shown on data older than today. All five stores: twins 0,
  unapproved pictures 0, integrity 0.
- **Egypt wave 2 closed with Duet's verdicts** (`docs/archive/market-check-verdicts-eg-2026-12-14.md`, build c1c5c234):
  - Published 11: the 3 passes (9990 Rocky grill, 15142 RAF waffle, 17395 DSP KC3018 crepe maker) and the 8 with no identical
    item (4963, 7837, 8110, 8399 from supplier photos; 9695, 11511, 13412, 14713 through the studio).
  - 17395 was held as a look-alike of 17394, the DSP KC3016 crepe and qatayef maker (20 cm). It is a different model and
    size, so it was sent as `not_duplicates` and published.
  - 13 rejected `market_price: dearer than market` with Duet's link: 1582, 1850, 6970, 7746, 7819, 9526, 9652, 9710,
    10505, 11025, 12210, 14440, 17188.
  - **Held (still `selected` in the build):** 2935 spice dispenser and 16976 makhala. A possible Amazon.eg match was never
    checked because Amazon.eg was blocked for Duet.
  - Migration `20261218117000_s16_eg_wave2.sql`: first pictures, galleries (9 sales-text, model and other-fan photos
    dropped) and sections for the 5 supplier-photo picks, looked at at full size, `picture-check.py` clean. Studio
    pictures for the 6 others. Then an Egypt rerun.
- **Taager sync v7** (`tools/taager/sync.js`): a list page that fails on a network or server error is tried 3 more
  times (10, 30, 60 s), then skipped, and the read goes on (it stays partial). Mock-tested; the owner replaces the bookmark
  (`TAAGER-BROWSER-SYNC.md`, section 4).
- **Standing rule (owner, 15 Dec):** Duet's market verdicts come before any page is written (CLAUDE.md, SESSION-MODE.md
  step 1b).
- Still waiting: Duet for the 10 Saudi queue items; the owner's "Taager add all" for Saudi and now Egypt (11 new).

## 00000. Seventh session 16 (14 Dec, 15:00-17:00 UTC): the two Saudi audits done (read first)

The owner's decisions of 14 Dec and 15 Dec applied to both Duet audits (`docs/archive/audit-duet-2026-12-14.md` and
`-part2.md`), matched to live listings by name and link (all 97 "yes" products matched). No helpers and no new waves
(owner: not before Saturday 11 pm Beirut). PRs #536 and #537 are DATABASE-TESTED and applied. The Saudi reruns ran at
16:22 and 16:36 UTC.

**Market (rule: door total at most 1.15 x (cheapest identical in-Saudi item + 28 SAR))**
- Noon's prices are saved as exact evidence (`source = owner`, 28 SAR delivery) for the 87 decided products.
- 6 re-priced within the line: rice cooker 169, Ruay induction cooker 119, DLC ice cream maker 239, soap-dispensing dish
  brush 69, DENX air fryer oven 269, body peeling pads 89.
- **81 retired "dearer than market"**: no allowed price reaches the line (floor US$5, band 15-50%, Taager's minimum,
  prices ending in 9). Three of them (pancake maker, sound machine, Sadu chair) miss by 1-4 SAR because of the 9-ending;
  three (steam cleaner, drone fan light, cooler table) would pass only with delivery folded into the price, which the
  re-price does not hold.
- **10 wait for Duet** (`docs/handoff/market-check-queue.md`, Saudi section): 7 whose cheaper Noon listing is (or
  reads as) Sourced Globally, and 3 the auditor marked unsure. They stay as they are until Duet answers. 3 of the 10 are
  hidden for their picture anyway.
- Engine: the re-price "held just under what shops usually charge" (the median seller) even when that was more than 15%
  above the cheapest identical item. It now never holds above 1.15 x the cheapest (`MARKET_MAX_ABOVE_CHEAPEST`,
  `economics.ts`; test in `hold-price.test.ts`).

**Pictures**
- 31 hidden for their main picture (`paused.kind = main_picture`):
  - 18 of the 24 the audits flagged (the other 6 were retired);
  - r106, the GRR cooker shown from underneath;
  - 11 more that the measured check flagged over all shown Saudi main pictures and the full-size look confirmed;
  - the 3-pack of steam brushes whose photos show one brush (116000).
- They return only through the picture studio (approved plain picture). **Not done yet: the studio pass on these 31**
  (no helpers until Saturday; a session can do it alone, about 5 photos each).
- `scripts/picture-check.py`: the dark-background cut-off rose from 200 to 215. Against the audits' 24, it caught 16 at
  200, and the marble slab, the acrylic plinth and the bed sat at 203-212. Approved pictures measure 218 and up. Still
  for the eye: a small inset view, parts laid out in a grid, drawn badges, props, and a ledge close to the wall's colour.
- Title/picture notes:
  - r372 (scalp brush, "four rotating balls") and r164 (towels, "4"): the titles are right. Taager's sheet shows the 4
    metal balls under the dome, and one sachet holds 4 towels.
  - The drum vacuum no longer states a power: Taager's text says 1200 W, its box photo reads 120W.
  - r108 (ES-1001 vs ES-1081) and r134 (blanked Lattafa label) were retired as dearer than market.
  - r23, r26, r59 and r138 of part 1 match no live product by title or picture (the audit gives ranks only): Duet can
    send their links.
- Upscale r16, r25, r44, r76, r109: r16, r25 and r76 are retired; r44 and r109 could not be identified from the ranks.

**Duplicates**
- r67 retired (a bundle of r232).
- r65/r205: different pots (oval 2.2 L with the dial in the lid vs round 3.2 L with a side thermometer).
- r54/r106: different cookers (Bosstech vs GRR-1913). Both recorded in `store_duplicate_reviews`.

**Checks after the 16:36 UTC rerun**
- Every store: price audit 0, twins 0, unapproved pictures 0, integrity 0, amounts 0.
- Products shown: sa 265 (377 before: 82 retired, 31 hidden for pictures), ae 38, om 46, eg 35, iq 104.

**Still open**
- Studio pass on the 31 hidden Saudi pictures.
- Egypt's 26 picks wait for Duet's verdicts (`market-check-queue.md`).
- One Saudi product, SA04030300WMP00, is not on the order site: "Taager add all" for Saudi.
- 173 shown Saudi products were last synced on 12 Dec. They go stale (hidden) from 15 Dec 10:40 UTC unless a complete
  Saudi read is imported (clicks in the report).

## 0000. Sixth session 16, later (14 Dec, 14:00-14:40 UTC): Saudi's catalogue read, the last audit flags

**177 Saudi products were hidden by a broken Taager read, now fixed (PR #531, DATABASE-TESTED, applied):**
- The 10:03 read stopped on a network error at page 34 (1,650 of about 4,320 products) and was imported a second time
  at 13:03 with "full read" ticked. Every shown product it never reached counted as `missing_from_catalogue`: 381 → 208
  shown.
- `20261218108000_taager_partial_read_not_full.sql`: a read with errors, or under 90% of the last full read, is stored
  as partial whatever the tick says. The broken batch is repaired. Test: `docs/taager-partial-read-test.sql`.
- Saudi is back to 381 shown, 0 missing.

**The wall laundry basket's delivery offer (`20261218109000_rules_reopen_delivery_included.sql`):**
- The rules took its delivery-included offer off on 13 Dec, when Souq Waffar prices re-priced it without delivery.
- Today's re-price set it back to delivery included at the same 129 SAR. The save step reopened decided offers only
  on a price change.
- Now an offer the rules refused reopens. One the owner refused still does not. Test:
  `docs/rules-reopen-delivery-test.sql`. The offer is approved again.

**Two "4 for 449" deals** (indoor fountain, citrus press) saved under 3% against two "2 for 229". Setting them to 439
(`20261218111000`) did not hold: the nightly engine put them back to 449.
- Cause: the engine priced bigger deals against its own new "2 for 249", while the database keeps the live
  "2 for 229".
- PR #533: the engine reads the live deals the database keeps (`store_offer_state`, `OfferListing.live_quantity`) and
  repeats them.
- `20261218112000_deal_step_beside_live_deal.sql`: a bigger deal that saves under 3% beside a live smaller deal is
  `saving_too_small_beside_smaller_deal`, so the rules reopen it.
- Tests: `docs/deal-step-test.sql`, price-audit and daily-loop unit tests.

**Result, 14:46 UTC (VERIFIED in the database; PRs #531-#533 merged, every migration applied with Staging SQL):**
- All five stores are at 0 on the five checks: price audit, twins, unapproved main pictures, integrity, amounts.
  - sa: 380 shown, audit 0 of 380.
  - ae: 38 shown, audit 0.
  - om: 46 shown, audit 0.
  - eg: 35 shown, audit 0.
  - iq: 104 shown, audit 0 of 106.
- Citrus press deals: 2 for 229, 3 for 339, 4 for 439, all live.
- Fountain: its 4-for is off. No 4-for at or under 444 earns more than a single sale, so the engine proposes none.

**Saudi twins after the 177 came back** (`20261218112500`): four pairs recorded as different. The mini shaver boxed as
"BLAWLESS" (a Flawless look-alike, refused in Egypt the same day) is retired, never sold.

**Oman:** the two vegetable cutters (cone shredder vs drum slicer) are recorded as different products.

## 000. Sixth session 16 (14 Dec, afternoon): Egypt waves 1-2, the owner's rules of 14 Dec (read first)

**Egypt wave 1** (build b32971e9): 24 published, 13 from supplier photos and 11 through the studio (PR #527,
`20261218105000_s16_eg_wave1.sql`). One retired as the same fan as a new listing. Follow-up PR #528
(`20261218106000_s16_eg_wave1_fixes.sql`): three duplicate verdicts, one re-price to 339, one band exception.
Checks after the rerun, 13:40 UTC: 35 shown, price audit 0 flagged, twins 0, unapproved pictures 0, integrity 0,
amounts 0.

**Egypt wave 2** (build c1c5c234, 103 picks) is **decided except for Duet's Noon check**:
- 22 page refusals (no honest data, never sold: brand look-alikes Casio, BLAWLESS, Revlon-style, La Girl; Mickey;
  salicylic acid; face shield; card holder).
- 7 dearer than market with high confidence (Jumia, Amazon.eg, Noon via search): 285, 672, 2123, 15539, 17115, 17537,
  20732.
- 42 with no main picture even after the studio. 547 from wave 1 had no readable photo. 10018 is never sold: the car
  hand sign has a rude-gesture mode.
- **26 ready and waiting** in `docs/handoff/market-check-queue.md`: 15 with supplier photos, 11 with studio pictures.
  The studio upload is manifest `studio/eg-w2.json`.
  - When Duet's verdicts come back: send `publish` (or `publish_for_studio` for the 11) for the passes with
    `price_check` 40 and `price_up` notes; reject the fails with "market_price: dearer than market".
  - Then `mk_wave_sql.py` + `mk_studio_sql.py` for the wave migration, rerun, and the checks.

**Owner's rules of 14 Dec** (PR #529):
- Souq Waffar is no longer the market: `usableEvidence` drops Taager sellers, and the nightly loop no longer reads
  them.
- Every sa/ae/eg pick gets a Noon check (Jumia too in Egypt) before publishing. A session that cannot read Noon writes
  the picks to the queue file.
- `scripts/picture-check.py` measures backgrounds: dark, busy (marble, rooms), surface (counters, plinths), two views.
- The daily task's check 5 is rewritten to match. The task stays off.

**Not done, blocked:** the independent Saudi audit (owner's project doc `claude/audit-duet-2026-12-14.md`) cannot be
read from a session. Its items 2 (51 "yes" products), 3 (17 pictures, r23/r26/r55/r59/r138/r106/r372 titles,
r16/r25/r44/r76/r109 upscales) and 4 (r67, r54/r106, r65/r205) wait until the audit is in the repository
(`docs/archive/audit-duet-2026-12-14.md`). No Saudi wave before then.

## 00. Fifth session 16 (14 Dec): Iraq fully decided, colour twins 

**Blocked on merges.** Auto mode refused to merge PRs in this session although the owner's prompt approves merges once
checks pass; the owner was asked in chat. Waiting, all checks green (verify, database; the Workers preview fails on every
branch):
- **#525** colour twins: `20261218100000_s16_colour_twins.sql` (title_words drops colour words incl. فاتح/غامق; new rule
  "same Taager supplier line (first 10 SKU characters) + 2 of the first 3 title words, one section"; catches the UAE
  robot pair 9582/13957), `scripts/colour-twins.py` (picture scan: silhouette + colour-blind edges + whole-photo
  structure; robot 0.82, tablecloth light/dark 0.67, unrelated 0.15-0.34, threshold 0.60), test in
  `docs/twin-check-test.sql` (PASSED locally). After applying: `store_twin_candidates` for every store may list new pairs:
  look at each, retire one or record "different".
- **#526** Iraq waves 2-5 pictures: migrations `20261218101000`…`104000` (first-picture approvals, gallery drops incl.
  other colours, hides, section fixes, studio register + restore, each ends with `brain_daily_rerun('iq')`). Apply in
  order after #525 with Staging SQL (not 03:15-04:05 UTC), then check: price audit, twins, `store_picture_check('iq')`,
  `store_integrity_check('iq')`, amounts all 0; then the every-product live QA for Iraq.

**Iraq waves this session** (all builds closed): wave 2 build 83e31e87 (91 picks: 31 published, 10 via studio), wave 3
1eb8d2b2 (90: 25, 7 via studio, + 2 wave-2 products rescued), wave 4 5800420b (66: 16, 6 via studio), wave 5 a879c6c3
(41 family alternates: 11, 2 via studio). Studio uploads all "uploaded and read back" (manifests `studio/iq-w2..w5.json`).
The session's own look at first pictures (helpers marked too many `main` true) hides 13 more for the studio/Taager.
Rejections carry prefixed reasons (`main_picture`, `never_sold`, `no_honest_data`, `duplicate`) used by
`scripts/ceiling-report.sql`. **Iraq is fully decided**; what is left is read by name (bundles/multipacks of decided
products, never-sold names, one-per-family duplicates).

**Ceiling report:** project doc `claude/catalogue-ceiling-2026-12-14.md` (UAE, Oman, Iraq).

**Taager add all (owner):** UAE 16, Oman 21, Iraq: every product published in waves 1-5 (about 110; the order-site check
lists them after the reruns).

**Next:** after the merges and checks above, Egypt, then Saudi (`/tmp/pick` = scripts/session-pick.sql with both 'sa'
filters replaced). Workflow tips: helpers query their own share with row_number() % N; one "studio prep+judge" helper per
wave writes tasks/sheets/verdicts; the session looks at every approval (contact sheet of look images); then
`/home/claude/studio/mk_manifest.py`, dispatch "Studio pictures upload", `publish_for_studio`, a page-review helper for
first pictures and galleries, and `mk_wave_sql.py` + `mk_studio_sql.py` (copies on `brain-session` under `studio/tools/`)
write the wave migration.

## 0. Fourth session 16 (13 Dec, evening): Oman decided (read first)

**Oman is fully decided.** Two waves, 20 new Oman products shown; every other orderable Oman product has a recorded
reason (notes on `brain-session` under `ceiling/om-*.json`, for the ceiling report).
- Wave 1 (build 3d104149, 51 picks): 10 pass with their supplier photo, 5 through the studio (wrench, Kemei shaver,
  DENX wet/dry vacuum, flashlight set, beard pen); 14 page refusals, 1 duplicate (mist fan already live), 1 market-check
  reject (Mi Portable Photo Printer: OMR 19.9 at Gadgets Oman, Taager minimum OMR 25), 21 no picture after the studio.
  PR #518, migration `20261217119000_s16_om_wave1.sql`.
- Wave 2 (build af66a930, 27 picks from the 112 still undecided): 1 passes (drum slicer), 4 through the studio (grain
  dispenser, shower head, camping lounger, DENX 500 W floodlight); 7 page refusals, 12 no picture after the studio,
  2 no honest data (Taager profit 0 at minimum), 1 under the floor and a probable duplicate. PR #519, migration
  `20261217120000_s16_om_wave2.sql` (also: `studio_pictures.source_photo` check now ignores extension case; Taager has
  `.PNG` photos).
- The other 85 undecided Oman products are left out by reading names (multipacks of decided products, CCTV/dash
  cams/GPS, phones/tablets/watches, medical and anti-ageing claims, power tools, an e-scooter, extra-warranty items).
- Checks after the rerun: price audit 0 flagged of 46, duplicates 0, unapproved pictures 0, integrity 0, amounts 0.
- **Oman needs "Taager add all"**: the order-site check lists 21 products missing from the connector site.

**Workspace note:** a fresh workspace has no `rembg`: `pip install --break-system-packages -r
scripts/picture-studio-requirements.txt` before making studio sheets, or every sheet is an error sheet (the model
downloads on first use; its sha256 matches `MODEL_SHA256`).

**Iraq wave 1 DONE** (build 4192b273, 89 picks read from names; the build priced 78): **31 published** (24 with a passing
supplier photo, 7 through the studio); 13 page refusals; 34 no picture after the studio; the Gizzu power station left out
(South African socket on the box); the plastic wardrobe hidden for its picture (clothes hang inside in its only clean
photo). PRs #521 (pictures, 15 gallery photos dropped), #522 (two duplicate-check pairs recorded as different; an age
"from 3 years" Taager does not give removed from the counting board), #523 (repair: see the warning below).
Checks after the last rerun: price audit 0 flagged of 46, duplicates 0, unapproved pictures 0, integrity 0, amounts 0.
Oman every-product live QA (after its second wave): 93 checks, 0 problems. Iraq's live QA is due after its next wave.

**Warning (learned the hard way):** `brain_revise_page_core(store, listing, content)` takes the FULL analysis content
(`brain_product_analysis.content`, as in `20261215110000_s13b_galleries_pages.sql`: `(c - 'issues') || patch`), not
`brain_listings.page`. Passing the page wipes the product's section and stored picture verdicts (fixed by #523).

**Taager add all:** Oman 21 waiting (owner told), UAE 16, Iraq 28 so far (ask when Iraq is finished).

**Next: Iraq wave 2 onward.** Run the widened pick for `iq` (replace both `'sa'` filters, not the `case` lines; limit 300+).
About 500 remain undecided, most of them «عرض» bundles or multipacks of products already decided; pick single items,
one per family, skip what wave 1 decided. Then Egypt, Saudi, the ceiling report (notes on `brain-session` under
`ceiling/`), and switch the daily product task back on.

## 0b. Third session 16 (13 Dec, afternoon): where it stopped

**Part 1 (studio) is DONE and live.** All 57 studio pictures approved in the first session are uploaded and restored:
UAE 4, Oman 6, Iraq 4, Egypt 5, Saudi 38 (PRs #512, #514; `studio_restore`). After each store: 0 twins, 0 unapproved
pictures, 0 integrity, 0 amount problems.

**Fixes found while running the studio for new picks** (both merged, tested):
- #512 `20261217115000_s16_publish_for_studio_fix.sql`: `publish_for_studio` refused every pick it exists for (the
  build sets `needs_owner_look = not main_ok`). It now ignores that flag, runs the duplicate hold first, and accepts
  `price_up`. Test in `docs/brain-session-mode-test.sql`.
- #513 `scripts/session-answers.mjs` did not allow the control action `publish_for_studio` ("bad control file").
- Restore migrations skip a listing absent from the database (the CI test database) and count it.

**UAE**
- Wave 1 (build 70b53c1e) finished: studio on the 40 picks without a passing photo: helpers approved 8, the session
  dropped 1 at full size (steam cleaner: the title names 9 accessories the picture does not show): **7 published
  through the studio** (#515). 26 page refusals and 35 studio/duplicate rejects recorded with reasons
  (`control/ae-003-reject.json`, `control/ae-005-reject.json` on `brain-session`). Build closed.
- Wave 2 (build 1cdb69b8, the last 20 eligible undecided UAE products): 4 refused (power tool, data contradicts photos
  or mains voltage, no shade data), 4 with a passing photo, 1 through the studio; 1 left out by the market check
  (N7 neck massager: AED 98 at Carrefour UAE vs our AED 159; Taager minimum AED 140); 1 retired as a duplicate (white
  mini robot vacuum = the black SWEEPIN ROBOT from wave 1). **5 published** (#516). Build closed.
- **UAE is fully decided**: the 48 products the widened pick still lists are all left out by reading names:
  dash cams/GPS trackers/cameras/doorbell cameras (CCTV), glucose and blood-pressure meters, ear camera (medical), tablets
  and tablet pens, power tools (angle grinder, nail gun, paint gun, pruning shears, foam guns on tool batteries),
  exhaust whistle/car parts, hair-growth, skin-lightening, botox/anti-ageing and haemorrhoid claims, detox patches,
  Toppik/COSRX/Airwrap/MagSafe look-alikes, multipacks of products already decided, an electric scooter, a laser pointer.
- Checks after wave 2 (UAE rerun 14:49 UTC): twins 0, unapproved pictures 0, integrity 0, amounts 0, price audit all 26
  live prices pass. Every-product live QA after the rerun: 53 checks (26 pages at 390 and 1280 px + sitemap), 0 problems.
- **UAE needs "Taager add all"**: 16 products are hidden only because they are not on the connector site.

**Next (open a new session with the same prompt):**
1. Oman wave. The pick is read and ready: 51 products (one per family, single items over multipacks):
   `21354 21383 21136 16184 11674 17024 21291 22335 21251 15711 11564 11546 15950 18828 16634 21485 17010 14024 20554
   16956 15722 11408 16183 22108 20918 21256 16633 19016 16043 22363 18988 17482 16573 11401 19391 21765 21322 21321
   21252 20399 17026 15713 14173 21248 19353 19352 16574 11602 11595 11552 11533`.
   Write `control/om-001`-style start (next free number), skip research, 5-6 page helpers, studio for main_ok false
   picks (sheets with `studio/tools/sheets.py` on brain-session (copy to /home/claude/studio), judge, `mk_manifest.py`, upload, `publish_for_studio`, restore
   migration), `publish` with `price_check_pct` 40 and `price_up` for picks over 140% of Taager's minimum after a market
   check, reject the rest with reasons, picture migration, rerun, checks.
2. Then Iraq, Egypt, Saudi. Then the ceiling report and switch the daily product task back on.
3. The daily product wave stays OFF until every store is decided.

## 1. Where it stopped (second session 16, kept for history)

- **PR #509 merged** (owner's yes); migration `20261217100000_s16_picture_studio.sql` applied with Staging SQL.
- **Daily product task: OFF** (the owner switched it off himself for the fill). Switch it back on only when every store
  is decided (prompt, part 2).
- **Owner decision (13 Dec, on the profit floor)**: keep US$5 Saudi / US$3 elsewhere, but do not leave a product out
  for earning less than the floor at Taager's minimum: price it higher, up to Taager's maximum (where Taager sets one;
  `financials.pricingRange.max` / `maxPrice`, absent on most products), until it earns the floor; then the market check;
  publish only if no identical item is cheaper with high confidence; record every product left out, with the reason,
  in the ceiling report. Written into CLAUDE.md and SESSION-MODE.md.
- **Waiting for merge (auto mode blocked the merges; the owner was asked for a standing yes):**
  - **#510** `scripts/picture-studio-requirements.txt`: Pillow `13.0.0` (the pin `13.0.0.post1` is not on PyPI, so the
    workflow "Studio pictures upload" failed at pip install). CI green.
  - **#511**: (a) `20261217105000_s16_price_up_publish.sql`: publish takes `price_up` [{product_id, market}];
    (b) `scripts/session-pick.sql` without the floor-at-minimum filter (keeps out only a product whose Taager maximum
    cannot earn the floor); (c) `20261217106000_s16_publish_for_studio.sql`: control action `publish_for_studio`
    publishes a pick whose photos all fail the standard **hidden** (paused main_picture), ready for `studio_restore`;
    (d) `20261217107000_s16_ae_wave1_pictures.sql`: UAE wave 1 pictures (5 approved, beard pencil hidden for the studio,
    one off-colour gallery photo dropped) + `brain_daily_rerun('ae')`. Tests in `docs/brain-session-mode-test.sql`.
- **After the merges, in this order:** Staging SQL 105000, 106000, 107000 (the last reruns UAE's nightly loop; not
  03:15-04:05 UTC); dispatch "Studio pictures upload" with `studio/s16-1.json` then `studio/s16-2.json`; then restore
  store by store (section 4 below); then the UAE wave 1 studio picks (section 1b).

### 1b. UAE wave 1 (build 70b53c1e-addc-40d7-ba0b-b6b88eaeeefe, 82 picks)
- Picked from the widened pick by reading every name: 82 kept of ~140 (dropped phones, tablets, dash cams, hidden or
  solar cameras, GPS trackers, power tools and welders, medical devices, haemorrhoid sprays and pain patches,
  hair-growth and skin-lightening claims, Toppik/COSRX/MagSafe/Airwrap look-alikes, multipack twins).
- Build: 79 priced (every one earns at least US$3.27 per delivered order), 1 blocked (no research), 2 not selected.
  Research skipped (bulk wave); pages by 10 helpers: **26 refused** (claims, data contradicting the photos, power
  tools, a mobility aid, an AirPods look-alike, a car-exhaust whistle), **6 with a passing photo**, **47 with no passing
  photo** (studio candidates).
- **Published: 6** (sewing machine, aluminium tape, binoculars, forearm trainer, 7.5 L car fridge, beard pencil, which
  the pictures migration hides for the studio). 3 held as possible duplicates (desert cooler 28 L vs the live 20 L one;
  Karseell single vs the hidden 2-pack; foam cleaner single vs the 2-pack).
- **Market check** (`/home/claude/s16/ae-w1-market.json`, copied into the update doc): 5 rejected as dearer than an
  identical item with high confidence: GETSUN foam cleaner x2 and x1, DENX DX3421 hot pot, Saachi NL-CJ-4072 juicer,
  Krypton KNSM6306 salad maker. Priced-up picks checked (mop, two shower heads, pest repeller, microfibre towel, mini
  shaver): no identical item found cheaper: publish with `price_up` once their studio picture exists.
- **Next for this build:** studio sheets for the 47 main-false picks (`picture-studio.py sheet`, helpers with
  `STUDIO-HELPER-BRIEF.md`, session looks at every approval), manifest `studio/ae-w1.json`, upload, then
  `publish_for_studio` (with `price_check` 40 and `price_up` for the six above) and a `studio_restore` migration.

## 2. The picture studio (PR #509, CI-PASSED, not yet live)

- `scripts/picture-studio.py`: the supplier's own photo, cut out locally (rembg 2.0.92, ISNet "general use", onnxruntime
  CPU, 2 threads), placed 1:1 on a pure white square at 80% fill; never enlarged (product at least 400 px in the source,
  so the square is at least 500 px). `sheet` (every photo, "all" and "main" variants, on white and on grey), `look`
  (original beside result at full size), `entry` (manifest numbers), `reproduce` (used by the workflow).
- Studio ids `studio-<uuid>.jpg`; files in our public Storage bucket `product-media` (`studio/<uuid>.jpg`,
  `studio/360/<uuid>.jpg`), served through the same `/media/p/` paths and R2 copy (`src/lib/store/product-media.ts`);
  server-side looks through `mediaUrl()` (`_shared/brain/media-url.ts`).
- Transport without photos in git: this workspace cannot reach Storage and cannot create releases, so the workflow
  **Studio pictures upload** re-makes each approved picture from the supplier photo with the pinned tools
  (`scripts/picture-studio-requirements.txt`), keeps it only when its side, box and 32 x 32 outline match the approved
  entry, uploads both sizes, reads them back, and writes `studio/<name>.result.jsonl` (checksums) on `brain-session`.
  The bucket is created by the script on first run (public, JPEG only, 5 MB; free on the current plan, about 60 MB).
- Migration `20261217100000_s16_picture_studio.sql`: `studio_pictures` (source photo, variant, process, checksums,
  approver) and `studio_restore(store, listing, picture, alt, gallery, section, bundle_counted, session)`, which refuses
  an unregistered picture, a file not in the bucket, another section, an uncounted bundle; proven by
  `docs/studio-restore-test.sql` (in CI). Brief for helpers: `docs/handoff/STUDIO-HELPER-BRIEF.md`.
- Also in the PR: `scripts/session-pick.sql` widened to every undecided product (section 5).

## 3. Studio results: all 373 hidden products judged

Every hidden product's photos (gallery + Taager's full list, up to 10) were cut out; helpers judged each sheet and the
best candidate at full size; then the session looked at **every** approved result itself, full size beside the
original, and dropped 4 more (umbrella colour unclear, tumbler without the straw the title names, foot massager behind a
box printed in another colour, baby gate with a printed hang tag). Reasons below are grouped from the helpers' words
(approximate buckets).

| Store | Tried | Recovered | Still hidden: too small, or the only large photos have people, hands or props | Cut-out damage / cut off | Text left | Set, colour or model |
|---|---|---|---|---|---|---|
| UAE | 31 | 4 | 25 | 1 | 1 | 0 |
| Oman | 35 | 6 | 27 | 2 | 0 | 0 |
| Iraq | 22 | 4 | 16 | 0 | 2 | 0 |
| Egypt | 31 | 5 | 22 | 2 | 1 | 1 |
| Saudi | 254 | 38 | 192 | 7 | 8 | 9 |

Approvals, verdicts and the report (text only) are on `brain-session` under `studio/`: `approved-*.json`,
`verdicts/*.json`, `studio-report.json`. Manifests: `studio/s16-1.json` (19: UAE, Oman, Iraq, Egypt) and
`studio/s16-2.json` (38 Saudi). The main reason products stay hidden is honest: the supplier's clean photos are small
(under 400 px of product), and its large photos are scenes with people, hands or food.

## 4. To finish part 1 (next session, after the merge)

1. Merge PR #509 (or confirm it was merged), wait for the Cloudflare build of main and "Deploy Yawmiyati Brain".
2. Staging SQL: migration `20261217100000_s16_picture_studio.sql`.
3. Dispatch "Studio pictures upload" with `manifest=studio/s16-1.json`, then `studio/s16-2.json`. Read the log: every
   line `uploaded and read back`. A picture the re-make could not match is reported `FAILED outline differs`: leave it.
4. Build the restore migration per store with `/home/claude/studio/mk_migration.py` (copies of the three helper
   scripts are on `brain-session` under `studio/tools/`): it reads the result file, the manifest and the approvals.
   One store at a time: UAE, Oman, Iraq, Egypt, Saudi; after each, `brain_daily_rerun(store)` and
   `store_picture_check` / `store_integrity_check` / `store_twin_candidates` must show 0. Watch duplicates: several
   recovered products may have a twin already shown (DENX juicer, DLC choppers, the six-head massager in UAE and Oman is
   fine: different stores).
5. Every-product live QA per store; then "Taager add all" for the stores whose recovered products are not on the
   connector site (the order-site check hides them otherwise).

## 5. Part 2: what the stores can still hold (read-only counts, 13 Dec)

`scripts/session-pick.sql` as widened in the PR (left out only for room, or by the women-only audience words of before
10 Dec, or never looked at; profit floor at Taager's minimum; no cached research above the band):

| Store | Taager orderable | Listed (shown, hidden, retired) | Undecided candidates for waves |
|---|---|---|---|
| UAE | 269 | 63 | 55 |
| Oman | 305 | 66 | 52 |
| Iraq | 777 | 55 | 118 |
| Egypt | 781 | 65 | 160 |
| Saudi | 3,216 | 705 | 1,748 |

The largest rule cost in the small stores is the profit floor at Taager's minimum: in UAE, 107 of 115 "left out for
room" products sit under US$3 at Taager's minimum. That belongs in the ceiling report as a rule decision for the owner.

## 6. Tools left in the workspace (recreate if missing)

- `/home/claude/studio/run_all.py <stores…>`: sheets for every hidden product (reads `integrity/<store>.json` from the
  workflow "Integrity export").
- `/home/claude/studio/mk_manifest.py <approved.json> <manifest out> x`: runs `picture-studio.py entry` per approval and
  gives each a new `studio-<uuid>.jpg` id (written back into the approved file).
- `/home/claude/studio/mk_migration.py <migration> <result.jsonl> <manifest> <approved…>`: the register + restore
  migration.

## 7. What the owner must do

- Say yes to merging PR #509 (auto mode blocks the merge in a session), or merge it himself.
- Say whether the daily product wave should pause while a fill session runs (auto mode blocks the switch).
