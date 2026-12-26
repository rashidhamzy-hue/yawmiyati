# Session 17 (16 Dec 2026): pictures re-judged under the owner's rule of 15 Dec, store by store

Owner's prompt (16 Dec): re-judge every product hidden for its picture under the rule of 15 Dec (PR #564); show again
only what has a market verdict on file (Duet's files in `docs/handoff`, or the Saudi audits); the rest goes to Duet's
queue. Budget: about 25% of the weekly plan, at most 3 helpers, one store at a time, small waves, this file updated
after every wave. Merges of the session's own PRs and their Staging SQL runs are approved for this session.

## Where it stands (updated after every wave)

### Saudi, step 1: waves s16-1 to s16-3 (done, applied 16 Dec 05:20 UTC)
- **Found at the start:** the owner's "Taager add all" for Saudi let 36 products come back from the order-site hide on
  16 Dec 03:xx UTC. `brain_listing_unpause_guard` hid them again as `main_picture` ("came back ... no session has
  approved"): their first picture had never been recorded as approved. Together with the 32 still waiting for the studio,
  that made 68 hidden Saudi products from the s16 waves.
- 2 of the 68 have no market verdict on file (they came from an older run): **22936** (DSP steam cleaner 1200 W) and
  **12739** (Kemei KM-MAX5090 clipper). Not touched; they go to Duet's queue.
- **66 judged** (every Taager photo of each, 363 photos): `picture-check.py` (rule of 15 Dec), then 3 helpers on contact
  sheets, then the session looked at every approved main picture at 760 px (the photos are 600 x 600, so that is full
  size) with its gallery beside it. 41 approved by the helpers; the session dropped 6 that leave out part of what the title
  sells or show items that are not included (21630, 18843, 21064, 11111, 21778, 16062).
  **35 shown again, 31 still hidden** (reason written on each row). Migration `20261218119800_s17_sa_pictures_waves.sql`.
- **Duet's 10 Saudi queue items** (section 1 of `market-check-sa-candidates-2026-12-15.md`): 6 pass and stay as they are.
  4 fail even at the lowest allowed door total, so they are retired as dearer than market: 21715 clip fan, 21453 soap box,
  21567 drying rack and 19811 DENX iron (low confidence). Three of them were on sale. Migration
  `20261218119700_s17_sa_queue_fails.sql`.

### Saudi, step 2a: products with a market verdict from the 14 Dec audits (done, applied)
- Of the other 210 hidden Saudi products, only 8 hold a verdict in `audit-duet-2026-12-14*.md` (hidden on 14 Dec for
  their audit picture flags). Judged at full size: **6 shown again** (21883 DENX fan, 14524 baby car seat, 20599 4-in-1
  hot-air brush, 21548 sponge 24-pack, 22522 disposable toilet brush, 15262 15-in-1 slicer). **2 stay hidden**: 18559
  steamer stand (every photo shows clothes that are not included) and 14523 kids tricycle (every photo adds ghosted
  parts, arcs or an inset view). Migration `20261218119900_s17_sa_pictures_audited.sql` (PR #567).

### Saudi checks (done)
- PR #568 (`20261218120000_s17_sa_checks.sql`): 3 look-alike pairs recorded as different (coolers 30 L vs 20 L,
  DLC curler vs another brand, red 2-pack brush vs small black brush); eye cream 2-pack bundle picture approved (both
  tubes shown); gym package 17612 hidden for its picture (main photo shows three bottles and two phones).
- After it: price audit 0 flagged of 349 (rerun 05:20 UTC), twins 0, unapproved pictures 0 (bundles 0), integrity 0,
  amounts 0. **354 shown** in the shop (the checks' count; 27 older unpaused listings are outside the snapshot, none
  from this session). Live QA, every product: run 49726794869.

- **Saudi live QA** (run 49726794869, every product): 354 products, sitemap 354 of 354, 709 page checks at 390 and
  1280 px, 0 with problems.

### Saudi step 2b and step 3: Duet's queues (written 16 Dec)
No other hidden product in any store has a market verdict on file (Egypt's verdict file covers only its wave-2 picks; Iraq,
UAE and Oman have none), so none goes back on sale; all wait for Duet. Every Taager photo was run through
`picture-check.py`; picture-ready rows come first.

| Store | File | Products | A Taager photo passes |
|---|---|---|---|
| Saudi | `market-check-sa-queue-2026-12-16-hidden.md` | 205 (batch A 129, B 73, C 3: 22936, 12739, 22858) | 129 |
| Iraq | `market-check-iq-queue-2026-12-16-hidden.md` | 22 | 21 |
| UAE | `market-check-ae-queue-2026-12-16-hidden.md` | 27 | 21 |
| Oman | `market-check-om-queue-2026-12-16-hidden.md` | 29 (28 + 21289) | 23 |
| Egypt | `market-check-eg-queue-2026-12-16-hidden.md` | 25 | 22 |

When a verdict file arrives: a pass with a passing photo is looked at full size and restored with `mk_restore.py`
(no new page); a fail is retired as dearer than market.

### Other stores' checks (16 Dec)
- UAE, Oman, Egypt: price audit 0, twins 0, unapproved pictures 0, integrity 0, amounts 0. Shown: UAE 39, Oman 44,
  Egypt 45 (unchanged; nothing restored there).
- Iraq: twins, pictures, integrity, amounts 0; the audit flagged 2 heaters above the 50% band after Taager's cost fell.
  `20261218120100_s17_iq_band.sql` reprices them (3D-flame heater 26,000 to 16,500 IQD, 48.5%; 800 W heater
  32,000 to 30,500 IQD, 49.2%) and reruns Iraq. Shown: 113. Audit after the rerun: 0 of 113.
- Live QA, every product: Iraq 113 (227 checks), UAE 39 (79), Oman 44 (89), Egypt 45 (91), 0 problems, sitemaps
  complete. Egypt's first run (49734656878) showed 4 slow pictures; the re-run (49736030918) was clean.
- Order site (checks of 16 Dec): one product each missing on Saudi (22858 GECOMO brow powder), Iraq (20276 10 L wet/dry
  vacuum, picture approved) and Oman (21289 DLC cooker). The Saudi and Oman ones have neither a verdict nor a picture
  approval, so they were added to their queues (Saudi batch C, Oman's last section).
- `20261218120200_s17_sa_rerun.sql`: a by-hand Saudi run after the live QA, so the audit covers the last 6 restored.

## End of session 17 (16 Dec 2026)
Shown: Saudi 354, Iraq 113, UAE 39, Oman 44, Egypt 45. Brought back: 41 (all Saudi). Retired: 4 (Saudi, dearer than
market). Queued for Duet: Saudi 205, Iraq 22, UAE 27, Oman 29, Egypt 25 (files in the table above). Owner: "Taager add
all" for Saudi Arabia, Iraq and Oman. Project doc text: `docs/archive/update-2026-12-16-session-17.md` (copy to
`claude/update-2026-12-16-session-17.md`). Not done this session (on purpose): new candidates, the daily task (off),
UAE ordering.

### Next session
- When a verdict file arrives: for each pass with a passing photo, look at it full size, then restore it with `mk_restore.py`
  (no page to write). Retire each fail as dearer than market. Then run the store's five checks and its live QA.

## Workspace (recreate if missing)
Scratch folder `/tmp/claude-0/s/930219720553/scratchpad/s17`: `step1.json` (items), `checks1.jsonl`, `sheet.py`
(contact sheets), `look.py` (final look), `mk_restore.py <store> <items> <final> <out.sql> <header>` (migration
writer), `JUDGE-BRIEF.md` (helper brief). Integrity export on `brain-session` (`integrity/<store>.json`) gives every
listing with Taager's photo list.

## Duet batch A1, Saudi hidden queue rows 1-60 (16 Dec 2026, after the owner's message)
Verdicts: `market-check-verdicts-sa-2026-12-16-hidden-A1.md` (37 pass, 21 fail, 2 drop). Migration
`20261218120300_s17_sa_duet_a1.sql`:
- **13 passes shown again** after a full-size look at the main picture and gallery: 19595 kitchen wipes, 11452 fridge
  lock, 15347 UV umbrella, 18904 clothes dryer, 13205 ironing board, 10568 baby swim float, 14723 potty ladder, 15951
  kids scooter, 19043 face massager, 21043 windshield cover, 20042 marble wall panels, 12307 trolley (stairs photo),
  18444 microfiber roll (hands photo).
- **24 passes stay hidden for their pictures** (reason written on each row): added text or badges (15047, 4177, 23086,
  21879, 21994, 21171, 21187, 23017, 18284), collages or insets (9415, 14121, 13207, 18473, 5896), box only (22351,
  12739, 15305), fewer pieces shown than sold (21796, 21761, 17526; 17526's page also claims hair growth), items not
  included or missing the sponge (18604, 13433), arrows or a watermark (15633), photo brand differs from the title
  (9869: Cyber Silver Crest vs DLC). They come back when Taager adds a passing photo.
- **Retired:** 20 fails as dearer than market (21453 was already retired on 15 Dec), the 2 drops as never sold (19465
  brand look-alike, 21540 medicine claim), and 11244 the 110 V hair and beard comb (owner: Gulf mains are 220-240 V).
- Then a by-hand Saudi run (08:15 UTC): **366 shown**, price audit 0 of 366, twins 0, integrity 0, amounts 0. One
  unapproved bundle picture (the marble panels' stack of 10 packs) is approved in `20261218120400_s17_sa_panels_bundle.sql`.
  Order site: only 22858 still missing (Saudi "add all" pending). Live QA not run after A1 (owner asked to stop).

## Superseded plan (owner, 16 Dec): use the rest of the week's plan on picture verdicts

The owner withdrew the pause: judge pictures now (full size, at most 4 helpers), write a picture verdict and the
chosen Taager photo into the Saudi queue files, commit after every 50 products. No pages and no restores until
Saturday: only products that pass both picture and market get pages. The eg, iq, ae and om hidden queues are Duet's.

### Saudi hidden queue (`market-check-sa-queue-2026-12-16-hidden.md`): all 205 rows have a picture verdict

New columns "Picture verdict" and "Taager photo" (first 8 characters of the media id). Rows 1-60 carry the A1
outcome from earlier today; rows 61-202 and batch C were judged now from contact sheets of every Taager photo, each
pass opened at full size and checked against the title (brand, model, piece count). I spot-checked helper verdicts
at full size and overturned one pass (18186: the title includes an eye mask no photo shows).

| | Rows |
|---|---|
| Pass (picture) | 50: 13 restored in A1, 37 new |
| No picture | 132 (mostly drawn Arabic text or badges on every Taager photo; some collages, box-only shots, missing pieces or brand mismatches) |
| Retired before judging (A1 fails, drops, 110 V) | 23 |

The 37 new picture passes, still waiting for Duet's market verdict before a page: 16443, 17227, 19037, 19601, 5626,
14074, 14383, 15008, 15214, 16110, 16318, 17310, 18090, 18153, 18247, 18856, 18863, 18967, 19583, 19774, 20229,
12979, 13193, 15973, 19912, 19913, 21767, 10166, 15866, 16266, 16463, 18947, 19072, 20685, 14576 (batch B),
19584 (batch B), 18814 (batch B). The batch B passes carry the photo the session chose, which the automatic check
had failed; a session restoring them must record it in `extras.main_picture_ok`. 16463 is a gym bag with a bottle:
check it against the no-fashion rule before a page.

### Saudi 15 Dec queue (`market-check-sa-queue-2026-12-15.md`), same two columns on every batch table

| Done | Pass | No picture |
|---|---|---|
| Batch A rows 1-100 | 56 | 44 |
| Batch A rows 101-150 | 27 | 23 |
| Batch B rows 151-175 | 13 | 12 |
| Batch B rows 276-300 and C rows 301-375 | 60 | 40 |
| Batch C rows 376-450 and D rows 451-500 | 76 | 49 |
| Batch D rows 501-600 | 78 | 22 |
| Batch E rows 601-675 | 37 | 38 |
| Batch E rows 676-750 and F rows 751-775 | 61 | 39 |
| Batch F rows 776-836 (the last "photo" rows) | 32 | 29 |
| Rows 837-900 (studio rows; 10 of the passes via the studio) | 15 | 49 |
| Rows 901-950 (studio rows; 13 of the passes via the studio) | 20 | 30 |
| Rows 951-1,000 (studio rows; 8 of the passes via the studio) | 15 | 35 |
| Rows 1,001-1,050 (studio rows; 10 of the passes via the studio) | 13 | 37 |
| Rows 1,051-1,100 (studio rows; 7 of the passes via the studio) | 11 | 39 |
| Rows 1,101-1,175 (studio rows; 12 of the passes via the studio) | 20 | 55 |
| Rows 1,176-1,190 (9 studio and the 6 "video" rows; 1 pass via the studio) | 1 | 14 |
| **Whole queue, 1,190 rows** (61 passes via the studio) | **610** | **580** |
| Batch B rows 176-275 | 75 | 25 |

Overturned on spot-checks: 18125 (heater table: the clean photo adds firewood logs that are not included).
Flags for the page session, not picture faults: 9626 (Toppik fibres) and 9840 (Ombre Noir perfume) need the
brand look-alike check; 19617 and 20574 fail because the photos show another product than the title.

Also overturned: 20299 (title says wall clock, photos show a stand projection clock) and 21133 (strap cropped).
Not-sold check for the page session: 22198 "flying sword" K600 is a drone (drones are never sold); 20044 tie-down
straps: the photo shows one strap, so check the piece count before a page.

Also overturned: 18808 and 18359 (titles say Super Chef; photos show Tolon and RAF cookers).
Convention used: things that show the product in use (food in a cooker, bottles on a rack, a shoe in a shoe-wash
bag) count as scene dressing, like food; extra devices, decorations or gifts that are not sold count against.
For the page session: 16806 National Day set includes a hat and bag, so check the no-fashion rule.

Also overturned: 22343 (lantern "set", one lantern shown), 8566 (grip shown on a phone that is not included),
20450 (photo shows a bigger kit than sold). For the page session: 5839 is a tasbeeh counter ring (worn on a finger:
check the no-fashion rule); 20049 and 22024 are both wireless CarPlay adapters (twin check).

For the page session: 12506 (108-piece tool set) includes a drill: power tools are never sold. 18555 and 18744
are both Care Cool feminine wash 215 ml (twin check).

Saudi live QA after batch A1 (run 49757484453, every product): 366 products, sitemap 366 of 366, 733 checks,
0 problems.

Also overturned: 15827 (title says pink, the bear is red), 19948 (title adds a grater, photo shows a peeler).
18746 is a third Care Cool feminine wash listing (with 18555 and 18744).

Also overturned: 19966 (cutting boards shown with a knife the title does not include), 11063 (title says
binoculars, photo shows an inspection camera). For the page session: 17888 Peter Thomas Roth eye cream (brand
look-alike check); 12611 and 12564 are the same grey headphones (twin check).

For the page session: 22204 "Kingdom gift showcase" includes a watch (no-fashion check); 16971 sports belt
(no-fashion and no slimming claim).

**Studio rows (837-1,190: 348 studio, 6 video).** Their raw Taager photos nearly all carry text (a first chunk judged
on raw photos passed 0 of 25), so they are judged on the studio result: `scripts/picture-studio.py` cuts the product
out of a Taager photo onto white (nothing drawn; every pixel is Taager's), then the full-size look decides. A studio
pass is written as "pass (studio main: …)" with the source Taager photo; the page session must make that studio
picture again and record it (`docs/handoff/STUDIO-HELPER-BRIEF.md`, "Studio pictures upload").

Rows 837-900: studio rows pass far less often than photo rows (15 of 64): most Taager photos are collages, or the
cut-out loses part of the product or keeps drawn arrows. Spot-checked studio passes 22794 (mesh basket) and 23172
(LED bar; the bar alone, its clips and cable are left out of the picture, which is allowed).

For the page session (rows 901-950): 10762 is a headrest seat cooling fan (the queue's English "cushion" is wrong;
the box says car seat cooling fan); 22321 V Fox V-face mask: its box prints "lifting and firming" / "thin", so check
the no-slimming-claims rule before a page; 22549 (bee venom cream) and 22462 (leg massage cream): no medical claims.

For the page session (rows 951-1,000): 23065 (Ruay-style 60 cm sensor light bar) and 23172 (Ruay 50 cm) are the
same bar in two lengths (twin check); 21664 failed because the photos show a DENX label maker, not the photo printer
in the title.

Rows 1,001-1,050: overturned 21430 (Ruay grinder: the studio cut keeps the drawn glow ring at the lid). For the page
session: 23162 "Silver Crest" meat chopper (brand look-alike check: SilverCrest is a retailer's own brand);
16851 rehab hand-training glove (no medical claims); 21595 rodent-repellent tablets (check what the pack says before a
page).

Rows 1,051-1,100: studio passes that show the main item without small loose parts (22718 power bank without its
cable, 23184 track rail without screws, 22371 stair trolley without straps) are accepted, as for 23172; the page must
still list those parts as included. 17166 failed: title says aloe vera, the jar label says retinol.

Rows 1,101-1,175: overturned 22716 (4-in-1 spray bottles: the studio cut shows only the closed case). For the page
session: 17564 and 17432 are both 21 mm binoculars (twin check); 22489 teeth-whitening strips and the whitening
toothpastes 18274 and 16267 (no medical claims).

**The 15 Dec queue is fully judged (1,190 of 1,190).** The 6 "video" rows (1,185-1,190) were judged on their Taager
photos; none passed and their video frames were not tried (reason "photos fail; video frames not tried"), so a later
session may still try frames for them. 8884 "mobile binoculars" is a monocular shown clipped to a phone: check it is
not a phone accessory before any page.

What comes next (not this session): a product gets a page only if it passes both the picture verdict here and Duet's
market verdict. Pages start from Saturday, one store at a time, per `SESSION-MODE.md`; studio passes need their studio
picture made again and recorded (`STUDIO-HELPER-BRIEF.md`).

### Egypt and Iraq hidden queues: Duet verdicts brought in (16 Dec, owner's request)

Duet's picture and market verdicts (`market-check-verdicts-eg-2026-12-16-hidden.md`, `...-iq-...`). Every pass was
looked at full size before it came back.

- **Egypt** (migration `20261218120500_s17_eg_duet_hidden.sql`): back on sale 17265 (sofa throw), 19698 (crystal
  diffuser; Duet calls the market pass shaky: the Noon card shows two sizes), 19281 (racing toy), 7166 (cutter set).
  Retired as dearer than market: 7431, 10759, 13996, 17212, 18075. The 16 with no picture stay hidden.
- **Iraq** (migration `20261218120600_s17_iq_duet_hidden.sql`): back on sale 10350 (mop and bucket), 14670 (mini
  robot vacuum), 20269 (Bestway WonderJump trampoline: Taager's description says genuine Bestway, so it is not treated
  as a look-alike). 10497 (bubble gun) stays hidden: its clean photo does not show the bubble liquid the title
  includes. Retired: 10133 and 11625 (dearer than market), 10708 (car strobe lights, vehicle part, owner), 13696
  (breo-branded scalp brush: Taager describes a generic Chinese brush, so a brand look-alike, owner). 14730 (nasal
  dilator) has no picture and would be never-sold anyway (snoring claims).
- The Iraq queue file's delivery fee is corrected from IQD 70,000 to IQD 7,000 (Duet used 7,000).
- Checks after the reruns. **Egypt** (10:24 UTC): 49 shown, price audit 0 of 49, twins 0, unapproved pictures 0,
  integrity 0, amounts 0. **Iraq** (10:26 UTC): 116 shown, twins, pictures, integrity and amounts 0; the audit flagged
  the robot vacuum just brought back (14670) at 13.5% margin, under the 15% band, so `20261218120700_s17_iq_robot_band.sql`
  prices it IQD 54,000 (was 52,000) and reruns Iraq. The order-site check names IQ030401DEXF99 as missing on Iraq's
  connector site: the owner's "Taager add all" for Iraq fixes it.

### UAE and Oman hidden queues: picture verdicts (16 Dec, owner's request)

The same full-size judging as Saudi (raw photos first, the studio cut-out only when no raw photo passes), written into
`market-check-ae-queue-2026-12-16-hidden.md` and `market-check-om-queue-2026-12-16-hidden.md` (columns "Picture
verdict" and "Taager photo"). Nothing was restored: these products also need Duet's market verdict first.

| Queue | Rows | Pass | No picture |
|---|---|---|---|
| UAE hidden | 27 | 10 | 17 |
| Oman hidden | 28 | 6 | 22 |

Overturned on the full-size look: UAE 22829 (the box print says lipstick, our title says eye-shadow pen). The studio was
tried on 14 products in these two queues and passed none.

### Egypt 15 Dec queue (`market-check-eg-queue-2026-12-15.md`, 241 rows): picture verdicts

| Done | Pass | No picture |
|---|---|---|
| Rows 1-50 (3 passes via the studio) | 19 | 31 |
| Rows 51-100 (4 passes via the studio) | 14 | 36 |
| Rows 101-150 (3 passes via the studio) | 12 | 38 |
| Rows 151-200 | 15 | 35 |
| Rows 201-241 (6 passes via the studio) | 13 | 28 |
| **All 241** (16 via the studio) | **73** | **168** |

Overturned on review: 17552 (studio cut leaves a fringe), 20567 (title says BRAUN, the brand is not visible), 7612
(cable cropped). For the page session: 10518 "electric water sprayer" is a gel blaster (weapon look-alike check);
3281 child safety seat for the car (check against "vehicle parts"); 12958 knee brace (no medical claims).
Rows 51-100: overturned 2189 (Spider-Man print: licensed character), 14901 (title says Olay, the jar says Oli Paradise),
16842 (title says 2 sets, the photo shows one), 7702 (refill-bag count not shown). For the page session: 11393 HI-SMILE
(check it is the genuine brand, not a look-alike); 20711 gel insoles (check it is not sold by shoe size).
Rows 101-150: overturned 16052 (the photos mix two different earbuds, green Soundcore R90i and a black-and-white pair;
which one ships is unclear). Helpers failed a Glock-branded water gun and a licensed-character fan. For the page session:
12001 IPL hair-removal device (no medical claims).
Rows 151-200: helpers failed 12917 as a SilverCrest look-alike and 7551 (Arctic brand not visible, props shown). For the
page session: 9715 Anker charger (check it is genuine); 7336 silicone foot socks (check not sold by shoe size); 3983
folding cutlery set has a small knife blade; 17387 the tub says 300 g where the title says 300 ml.
Rows 201-241: overturned 22862 (a balaclava worn over the head: clothing). The water blaster 10475 is a bright red-blue
toy and passed. Next for Egypt: Duet's market verdicts on the 73 passes, then pages (from Saturday).

### Saudi "video" rows: frames tried

The six Saudi 15 Dec rows marked "video" (17813, 16363, 20697, 20646, 12429, 8884) were tried with frames from Taager's own
videos (a frame every 1-2 s, then full size). None passes: drawn text on every frame that shows the whole product, or the
product cropped in every clean frame (the fan's base, the crib's end), or a set never shown whole (17813 serum alone). The
Saudi 15 Dec queue stays at 610 pass and 580 no picture.

### Live QA after the Egypt and Iraq restores

"Staging storefront QA (live)" with every product, eg and iq (run 49776219213): 332 product pages checked, 0 with problems;
the sitemaps list 49 of 49 (eg) and 116 of 116 (iq) products.

## Pages written ahead of Duet (owner, 16 Dec 2026): held, not published

Owner, 16 Dec: write pages now for products whose picture verdict is "pass" and that have no page yet, Egypt's 15 Dec
queue first, then Saudi's top first; publish nothing; every page waits for Duet's market verdict and goes on sale only if
it passes. This replaces, for this round only, step 1b of `SESSION-MODE.md` ("market verdicts before pages"): the pages
are written first and the market verdict still decides publishing. Each wave is an ordinary session build left at
`awaiting_review` (research skipped: the build prices by its no-shop rule; Duet's verdict and `price_check` come at
publish). Studio pictures are remade and uploaded with "Studio pictures upload" (manifest `studio/<store>-s17-<n>.json` on
`brain-session`); they are registered and restored (`studio_restore`) only after a page is published.

### Egypt wave eg-s17-1 (run 7a95ca3a-c44b-42fa-bdf0-c6e1bc50d879): 32 pages ready

Of the 73 picture passes:
- Left out before the build (21): flagged in this file: 10518 gel blaster (weapon look-alike), 12958 knee brace
  (medical), 3281 child car seat, 11393 HI-SMILE and 9715 Anker (brand not verifiable); refused by the 14 Dec builds and
  the reasons still hold: 3983, 19788, 21832, 3455, 7336, 21200, 20714, 13167, 8754, 21747, 2487, 12023, 16131, 17387,
  18578; 20731 already has a page (14 Dec build).
- Left out by the build's own pricing (11), from cached shop research: the market is below Taager's minimum (16064,
  3046, 9691, 3728, 19623, 18214, 9693, 19066), price blocks sales (12001, 9165), same product already on the store
  (14128).
- Refused while writing (9): 10475 water blaster (gun-shaped, «إطلاق النار»), 11161 (photo shows a USB-C cable, data
  says Lightning), 14904 (photos show two different Oli Paradise creams), 16304 (copies a Lada car), 10644 (two
  versions of the cutter), 3263 (data says one earphone, photos a pair), 19650 (three different zapper versions), 20856
  (photo says Lovelace, data says FLANEK), 23102 (photos show stretch lids, data says storage boxes).
- **32 pages written and checked** (the build's checker: 0 to fix). Do not publish 21783 (40% callus remover liquid:
  medicinal, as 21200 was refused); 13787's photos show cushions the data does not include, so it stays held by its
  picture. Studio pictures for 8 pages (20552, 20168, 21353, 10667, 22117, 21805, 23099, 5272): manifest
  `studio/eg-s17-1.json`.

### Saudi wave sa-s17-1 (run e93ca8c3-a6d1-4157-ba9d-3479556b4eea): 75 pages ready

Saudi's 610 picture passes, before any build: 32 were refused by earlier builds (reasons stand), 18 already have a page,
17 are left out on this file's flags (22198 drone; 12506 includes a drill; 9626 Toppik, 9840 Ombre Noir, 17888 Peter
Thomas Roth, 23162 Silver Crest look-alikes; 22204 includes a watch; 16806 hat and bag; 5839 finger ring; 16971 sports
belt; 22321 slimming print; twins 22024, 18744, 18746, 12564, 23172, 17432). **543 to write**, in queue order, about 100
a wave.

Wave 1 (queue rows 4-212, 100 products): 11 left out by the build (3 market below Taager's minimum or price blocks sales
on cached research, 1 above Taager's maximum, 4 same product already on the store, 3 near-duplicates of a pick in this
wave). 89 pages asked, **75 written** (checker 0 to fix), 14 refused: 18643 (tent colour and size contradict), 19564
(two versions; ruqya claims), 6161 and 17687 (Silver Crest look-alikes), 9115 (hair-regrowth claim), 11506 and 18154
(photos show one where the data sells two), 13441 (extra piece; copied perfume design), 16962 (two colours), 6095
(printed «Finishing Touch»), 10303 (red-blue flashing car light), 19884 (bundles a warranty piece), 20187 (milia
treatment claims), 22322 (label says batana oil, ingredients have none). Held by their picture until a photo shows
every piece: 21432 (wipes not shown), 21922 (sponge and cloth not shown), 18005 (one bottle of a 2-pack). 14664 is a
30 W tower fan the supplier calls an air conditioner: written as a fan.


### Saudi wave sa-s17-2 (run 3a66072c-d33c-4108-a001-34a385b99c71): 84 pages ready

Queue rows 213-375, 100 products (the first try, run 6dce811f, timed out at audit and was restarted). 6 left out by
the build: 20108 (no shop found, price unknown), 19019 (market below Taager's minimum), 21102 and 20047 (same product
already on the store), 20045 (near-duplicate of 20032), 18606 (near-duplicate of 18605). 94 pages asked, **84 written**
(the build's checker: 0 to fix), 10 refused: 21062 (knee sleeve sold by size, joint-support claims), 22199 (light-sword
toy), 20032 (Baofeng two-way radio: a licensed transmitter in Saudi Arabia), 19207 (two units and a different brand
from the data; unverifiable 4G claims), 19909 (two power bank versions), 20331 (photos show a branded bike lock, data a
door lock), 19214 (bundled pain-relief gel not shown, medical claim), 20046 (Bushnell print), 19092 (photos show a
15 L tank system, data a tripod), 15474 (Apple EarPods look-alike). Main picture changed from the queue's: 12448 and
21642 (the queue photo shows parts not in the box), 17463 (cushion not included), 20489 (pump not included).
Noted, not refused: 9885 Cosrx, 17206 UGREEN, 19571 Porodo, 18807 Turtle Wax print their brand and the pages claim no
authenticity; Duet's check should confirm they are genuine.

### Saudi wave sa-s17-3 (run dea3912c-3de7-48d1-9263-68ebb441a5a2): 86 pages ready

Queue rows 376-536, 100 products. 5 left out by the build: 6559, 17125 and 19807 (same product already on the store),
5321 (near-duplicate of 20558), 15564 (market below Taager's minimum). 95 pages asked, **86 written** (the build's
checker: 0 to fix), 9 refused: 18836 (tin prints X-PRO 99 carwax, data says Sword scratch remover), 17330 (photos print
another sunscreen brand; size given as both 20 g and 50 ml), 21394 (axe, ninja star and knife throwing game), 13644 and
4994 (photos show two colour versions, as 16962), 10877 (MIELLE print on a no-brand item; hair-loss claims), 19632
(includes a cordless electric screwdriver: power tool), 11779 (photos show a medical mesh nebulizer, data an eye
steamer), 21037 (insecticide whose form and count disagree). Held by its picture: 10170 (every photo shows a spray gun
and connectors; the box has only the hose). Noted, not refused: 9998 Hareem Al Sultan perfume oil, 11996 Mielle
shampoo, 18841 DENX and other printed brands (no authenticity claim); 20049 CarPlay adapter and 18855 camera translator
are kept as accessories, not phones.

### Saudi wave sa-s17-4 (run c95aecaa-dd83-4782-b56a-dbd5465b7636): 74 pages ready

Queue rows 538-719, 100 products. 3 left out by the build as duplicates: 18199 (same product in the build), 21672
(near-duplicate of 19993), 22320 (near-duplicate of 21850). 97 pages asked, **74 written** (the build's checker: 0 to
fix), 23 refused: 13906 (photos show a 3-tip USB-A cable, data a USB-C cable), 16258 (photos show a battery-pack
inverter, data a car inverter), 13494 (red-blue emergency mode; no power-bank output in the data), 19894 (bundles a
warranty piece, as 19884), 17663 (stroller the data calls a tricycle; child-safety item), 12277 (Rain-X print on a
generic bottle), 17004 (pain and inflammation gel), 22041 (mobile gaming cooler), 21609 (two power strip versions),
12368 (2.4 GHz wireless microphone transmitter), 19188 (photos show another scratch remover), 12121 (three colours, a
different strainer), 20384 (Toyota AE86 look-alike), 19808 (nasal strips: health claims), 20020 (webcam cover count not
confirmable), 16981 (colours disagree; slimming claims), 20120 (knee brace, as 12958 and 21062), 15748 (random animal
versions; pillow next to an infant), 21809 (two eye designs; car warning light), 15229 (three models, 350 W against
85 W), 20019 (watch-style band; repellent claims), 22249 (kinesiology tape: therapy claims), 10845 (label prints Biotin
that the ingredients lack, as 22322). Held by their picture: 22397 (main photo shows a wall plate, module and screws not
in the box), 20272 (no photo shows the free table protector).

### Saudi wave sa-s17-5 (run 1e546a6f-8091-4e59-8486-21682d2df6c6): 76 pages ready

Queue rows 720-986, 100 products (the first try, run bbfeb5df, timed out at ingest and was restarted). 5 left out by
the build: 20157, 17565, 21316 (supplier cost far from similar items), 4926 (no shop found, price unknown), 10787 (same
product already on the store). 95 pages asked, **76 written** (the build's checker: 0 to fix), 19 refused: 12276, 4683,
5780, 10762 (photos show two colours, no choice), 12665 (NIKAI print on a generic steamer), 10361 (photos show pins,
data clips), 12581 (110 V, power figures conflict), 22162 (photos show another speaker brand), 22549 (box prints
BOTOX), 12611 (AirPods Max look-alike), 12802 (posture seat with spine-pain graphics; random colour), 11062 (skin-print
photo, data a paper printer), 15169 (bat-shaped flashlight sold for self-defence), 11269 (derma roller), 22045 (no data;
features not confirmable), 22462 (varicose-vein cream), 12367 (wireless microphone transmitter, as 12368), 15267
(photos show an empty diffuser bottle, data an oil-filled one), 14110 (photos show a white oven, data black). Held by
its picture: 21649 (pouch not in the box).

Studio pictures: the 18 studio products with a page request got a full-size look (all pass) and their pictures were
remade and uploaded (manifest `studio/sa-s17-5.json`, workflow run 49809955223, 18 of 18 ok). Studio products whose page
was refused (10762) are not registered; the rest are registered and restored only after their page is published.

### Saudi wave sa-s17-6 (run 45fe6d4a-0d8f-467e-bcfa-8872bcaeeca3): 36 pages ready, the last Saudi wave

Queue rows 987-1181, the last 43 products. Left out at the studio look: 16851 (powered hand-rehabilitation glove,
medical device) and 17564 (binocular lenses carry a pasted sunset graphic). 22941's queue photo (bac15137) had no studio
result; the approved studio picture of photo 6b85a4ee is used. 41 in the build, 1 left out by it (18877, same product
already on the store). 40 pages asked, **36 written** (the build's checker: 0 to fix), 4 refused: 22958 (FreeClip
look-alike earbuds), 15957 (data DENX, product prints SAMEX), 18897 (contents say one serum, the set lists two), 14226
(orange and red versions). Held by its picture: 13352 (photo shows 4 of 20 sachets). Studio pictures: 25 looked at full
size (all pass), uploaded with manifest `studio/sa-s17-6.json` (workflow run 49814350568, 25 of 25 ok).

## Pages ready, held for Duet (end of 16 Dec)

| Store | Run(s), all `awaiting_review` | Pages written and checked |
|---|---|---|
| Egypt | 7a95ca3a | **32** |
| Saudi Arabia | e93ca8c3, 3a66072c, dea3912c, c95aecaa, 1e546a6f, 45fe6d4a | **431** (75 + 84 + 86 + 74 + 76 + 36) |

Nothing was published. Every page waits for Duet's market verdict (`market-check-sa-queue-2026-12-15.md`,
`market-check-eg-queue-2026-12-15.md`); a page goes on sale only on "pass" (or "no identical item found"), then
`price_check`, the twin check, the picture check and the integrity check as usual. A few pages are held by their picture
even with a pass (listed per wave above). Studio pictures (Egypt 8, Saudi 43) are uploaded; register and restore them
(`studio_restore`) only for pages that get published. Do not publish 21783 (Egypt).

How to publish a wave after Duet: for each run, publish only the product ids with a pass verdict (the session publish
control file with `price_check`, SESSION-MODE.md), then refuse/leave the rest in the run. The refusals and holds listed
in each wave stand regardless of Duet.

## Left out for their picture, re-judged (owner, 16 Dec evening): pages held, not published

Session 16 left out products whose pictures failed the old, stricter rule (`PICTURES-FOR-TAAGER-2026-12-15.md`,
"Left out"). Exact current list from the database (`taager_catalog` by SKU, minus anything with a listing): UAE 61,
Oman 42, Iraq 165, Egypt 116, Saudi 73 (78 minus 5 already published: 13197, 18833, 15823, 19410, 22917). Each was
judged again under the rule of 15 Dec (scenes and hands allowed) by helpers (`JUDGE-BRIEF3`: Taager's photos as they
are first, then the studio), then every pass was looked at full size by the session. Passes have no market verdict, so
each goes to `market-check-<store>-queue-2026-12-17-leftout.md` for Duet; pages are written now and held at
`awaiting_review`. Order: UAE, Oman, Iraq, Egypt, Saudi.

### UAE wave ae-s17-lo1 (run a98ed111-96df-4ba0-a0c9-644411068209): 61 re-judged, 17 pass, 14 pages ready

- Queue for Duet: `market-check-ae-queue-2026-12-17-leftout.md` (17 rows; none had a market verdict).
- Session's full-size look overruled the judges on: 21590 (roll of 80 cloths, photo shows one cloth); 6343 (knives, boards, utensils not included shown in rack); 14558 (stand shown, not in product data).
- Refused at the page step (no page, stays out): 15429 (photo shows an Intex pump, data names Bestway); 15092 (US plug 110 V; data and photos disagree on the product); 8013 (120 V unit, not for UAE mains).
- Approved main picture per product (a reused page keeps its old picture verdict, `main_ok` false: after publish, a
  picture migration `swap`s this photo first; a studio row needs the studio upload first):
  22840 `47247678`, 11885 `38c157de`, 5574 `720a7552`, 22836 `f4ce9e3c`, 22791 `1b916a0c`, 14016 `94aa470a`, 10381 `5e1a1361`, 19449 `e091bc7d`, 22842 `a6664e1d`, 6345 `17644f6c`, 18417 `696ae65f`, 12110 `51c21953`, 7653 `33e2c5dd`, 5852 `63e146b2`.

### Oman wave om-s17-lo1 (run 45a84445-07be-48f8-b94e-52c7f2da7c9a): 42 re-judged, 14 pass, 12 pages ready

- Queue for Duet: `market-check-om-queue-2026-12-17-leftout.md` (14 rows; none had a market verdict).
- Session's full-size look overruled the judges on: 18827 (plates of cut vegetables around slicer are not included); 11564 (not sold: 'original Xiaomi' brand claim cannot be confirmed from Taager's data); 21250 (washer small in a busy kitchen scene with other items).
- Refused at the page step (no page, stays out): 19548 (Silver Crest brand printed on a generic fryer, and the photo says 2800 W while the data says 1800-2000 W).
- Left out by the build: 22857 (robot vacuum: `supplier_data:tier_dearer_than_singles`), no page; Duet may skip it.
- Approved main picture per product (a reused page keeps its old picture verdict, `main_ok` false: after publish, a
  picture migration `swap`s this photo first; a studio row needs the studio upload first):
  11546 `77feba39`, 11533 `4f33ee4f`, 19391 `ae943e5a`, 21256 `9db3024b`, 19353 `dbb6ee88`, 11401 `865f7870`, 18988 `129b7e6b` (studio main), 21251 `59ba0b08`, 21288 `21ab1c44`, 11637 `f2fafd85`, 16574 `ce795b47`, 17026 `f261f920`.


### Iraq wave iq-s17-lo1 (run fdf7930a-4aea-4e27-9068-a84423b66b05): 165 re-judged, 53 pass, 37 pages ready

- Queue for Duet: `market-check-iq-queue-2026-12-17-leftout.md` (53 rows; none had a market verdict).
- Session's full-size look overruled the judges on: 20137 (not sold: water gun, weapon-like toy); 21006 (not sold: water gun, weapon-like toy); 15338 (not sold: gun-shaped bubble toy, weapon-like); 22378 (the included remote is not shown); 9806 (piece count in the description cannot be seen in the photo); 19343 (not sold: South African socket outlets, do not take Iraqi plugs); 11938 (plate of cucumbers, tomato and board are not included); 10145 (product small in a corner of the frame, blanked label area).
- Refused at the page step (no page, stays out): 10139 (photos show different pots, colour and steamer not in the data); 10156 (three colours of the rose dome, no colour choice); 10228 (photos show a gesture sign with a rude-gesture button, data differs); 12452 (photos show a shoe cream, data a steel paste); 13087 (photos show a film-removal cream, data has no facts); 13500 (photos show a corded lever press, data a USB press); 14978 (two different coolers in the photos; 60 Hz does not suit Iraq); 15204 (two branded versions in the photos, carry case not in the data); 18007 (several different dolls in the photos); 18251 (two body colours, film count disagrees); 19523 (data copies another brand listing, photos show a different cleaner); 20593 (Silver Crest printed on a generic fan); 20663 (data describes a neck light, photos a flexible torch); 20446 (can design resembles a famous brand); 9142 (photos contradict the data on size, screen and languages); 22443 (glass lid in the data is not in any photo).
- Approved main picture per product (a reused page keeps its old picture verdict, `main_ok` false: after publish, a
  picture migration `swap`s this photo first; a studio row needs the studio upload first):
  15691 `ca4d449e`, 10214 `2f96784a`, 20135 `51556fef`, 19189 `db0f9be2`, 9815 `dcc918f9` (studio main), 11295 `9b6c35ec` (studio main), 14216 `03574a4f` (studio main), 14544 `6bc8501f`, 18869 `2e696640`, 15936 `bf0b6a1b` (studio main), 10336 `9f7c74c6`, 12948 `b510ff21`, 19150 `1ea5f1fa`, 19454 `4fe9f42b`, 10886 `9081944f`, 12072 `42008038`, 19012 `1613245f`, 13914 `9d0b951c`, 12425 `fc607543`, 13616 `87775f42`, 10211 `7a121235`, 10713 `e0162885` (studio main), 17622 `129d699e`, 10151 `ad6fb995`, 20862 `9696fb62`, 17240 `4f4fae02`, 8313 `30ef0871`, 21301 `02a773a0`, 10806 `3a19d5d7`, 10425 `9bca409b`, 10212 `fd8bceb8`, 15397 `69a6c787`, 14335 `1dc57e8f`, 12875 `92d62144`, 20748 `306378e2`, 17005 `d639f7e4`, 13923 `20c23600`.
- Two products had no cached research; research was skipped (`control/iq-s17-lo1-skip.json`), so the publish needs `price_check`.
- 15936 (desert cooler) uses a studio main picture: studio upload before the picture migration.

### Egypt wave eg-s17-lo1 (run 5685d643-8332-4a0e-985a-c2f184f97129): 116 re-judged, 33 pass, 26 pages ready

- Queue for Duet: `market-check-eg-queue-2026-12-17-leftout.md` (33 rows; none had a market verdict).
- Session's full-size look overruled the judges on: 544 (the shade is cropped at the edges, held by hands); 4129 (pieces cropped at the photo edge); 20710 (the nozzles are cut off at the bottom edge); 11610 (glasses and vase on the nightstand are not included); 10511 (plate of cucumbers is not included); 17851 (not sold: US flat-pin plug adapter shown, does not suit Egypt); 2400 (the curtain colour in the room photo does not match the product's other photos); 13605 (book, cup and glasses on the bed, and the pillowcases are not shown clearly); 18578 (plate and lime around the mug are not included); 1811 (not sold: a face visor is worn on the face).
- Refused at the page step (no page, stays out): 12023 (badge says 3.5 hp, title says 3 hp); 12145 (three colours shown, data gives one); 13167 (different versions shown; 13 pieces on the photo, data says 12); 13832 (no box contents in the data; photo also shows an electric pump); 10856 (photo shows six builds and not the battery unit and base in the data); 14399 (pink and teal branded brush shown, data says black); 17387 (jar labels say 100 g and 200 g, data says 300 ml; a brush not in the box list).
- Approved main picture per product (a reused page keeps its old picture verdict, `main_ok` false: after publish, a
  picture migration `swap`s this photo first; a studio row needs the studio upload first):
  16130 `c51be306`, 4944 `20a2f02b`, 18484 `bf6aadb6`, 20714 `9120e849`, 10519 `4a00d6ef`, 21160 `548e201a`, 2787 `d44d2537`, 2550 `a20c8394`, 13643 `b7dc6e17`, 2850 `18c28379`, 547 `03WLHB97`, 12065 `34353f4c` (studio main), 12535 `53336f95`, 18517 `197bed8f`, 10666 `e3c042d5`, 13812 `408a350d`, 13361 `f8f72af6`, 2815 `4065730e` (studio main), 7409 `965460dd`, 7501 `1e257d8b`, 7695 `69c9a8c0`, 21747 `77b9ef56`, 15961 `0ff7704b` (studio main), 19788 `3a1ee7f5`, 9570 `8f85784d`, 19139 `d1f5ffdd`.
- One product had no cached research; research was skipped (`control/eg-s17-lo1-skip.json`), so the publish needs `price_check`.

### Saudi Arabia wave sa-s17-lo1 (run 3d88f3df-29d3-46cf-a1a5-3d5abaff0523): 73 re-judged, 9 pass, 6 pages ready

- Queue for Duet: `market-check-sa-queue-2026-12-17-leftout.md` (9 rows; none had a market verdict).
- Session's full-size look overruled the judges on: 22082 (the wireless remote named in the title is not shown); 15023 (only the clipper is shown, not the combs, charger and brush of the kit); 22716 (the 4 bottles inside the case are not shown); 13255 (photo shows two brushes, title sells one; title makes a cellulite claim); 16470 (not sold: 40% urea with salicylic acid is a medicated foot cream); 21627 (a clear table-style cover, title says furniture covers).
- Refused at the page step (no page, stays out): 13582 (two body colours in the photos, no colour choice); 14123 (concentrator nozzle in the data is not in any photo); 19823 (scoop in the data is not in any photo).
- Approved main picture per product (a reused page keeps its old picture verdict, `main_ok` false: after publish, a
  picture migration `swap`s this photo first; a studio row needs the studio upload first):
  21704 `12627695` (studio main), 22715 `81a17174` (studio main), 22065 `9a839bb7` (studio main), 22416 `620eb61f` (studio main), 4458 `39bd67d7`, 21170 `bec73577`.
- Studio main pictures (21704, 22065, 22416, 22715): studio upload before the picture migration at publish.

### Left-out re-judge: totals (16 Dec evening)

| Store | Re-judged | Picture pass | Pages ready (awaiting_review) | Run |
|---|---|---|---|---|
| UAE | 61 | 17 | 14 | a98ed111 |
| Oman | 42 | 14 | 12 | 45a84445 |
| Iraq | 165 | 53 | 37 | fdf7930a |
| Egypt | 116 | 33 | 26 | 5685d643 |
| Saudi | 73 | 9 | 6 | 3d88f3df |
| **All** | **457** | **126** | **95** | |

Nothing is published. Every pass is in `market-check-<store>-queue-2026-12-17-leftout.md` for Duet; a pass refused at the
page step is listed above and may be skipped. To publish a store after Duet's verdicts: retire the market fails from the
held run as "dearer than market", publish the rest with `price_check`, then the picture migration (`swap` the approved
photo first; studio rows need the studio upload first), then the store's checks (price audit, twins, pictures,
integrity, amounts all 0) and its live QA, then "Taager add all" for that store.
