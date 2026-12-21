# Update 21 Dec 2026, session 18 (fill week, day 2: Saudi)

## What changed
- **Saudi step 1** (session 17's held builds): seven builds published with `price_check` 40. Left out: picture holds
  (21432, 21922, 18005, 10170, 22397, 20272, 21649, 13352), the helpers' refusals, and the four priced more than 1.40x
  Taager's minimum (7059, 7356, 12439, 12756: Duet first; 5780 refused by its helper).
- **Look-alike holds**: 104 held picks, each looked at side by side with the listed product. 90 published
  (`not_duplicates`), 14 left out: 8739, 12714, 15920, 18274, 20219, 20420, 20598, 21953, 21892, 17942 (the same product
  under another SKU, colour, print or size), 21643 (looks like a power-tool brand's work light), 18005, 20272, 22397
  (picture holds).
- **Pictures**: `20261221120000_s18_sa_step1_pictures.sql` (PR #656): 39 pages lead with session 17's studio picture,
  35 with the Taager photo the 15 Dec queue approved, each looked at again. `20261221130000_s18_sa_step1_record_pictures.sql`
  (PR #657) recorded the main picture, clean gallery and section of 328 pages published without the record, and hid
  19409 (a 3-bottle bundle with no clean photo of all three).
- **Look-alike pairs**: `20261221133000_s18_sa_twins.sql` (PR #658): 5013 (= 13017 windscreen umbrella) and 20026
  (near-copy of the 20027 cutter bundle) retired; 118 pairs recorded as different.
- **Duet**: `docs/handoff/market-check-priced-up-sa-2026-12-21.md`: List 1, the 4 priced up (off sale); List 2, the
  407 put on sale today (1.30x background check); List 3, 33 on sale whose market reading is 17-20 days old.

- **Afternoon, Saudi step 2** (after the owner's 9 add-all batches): the 205 products hidden for their picture were
  judged again under fill-week rule 2; 147 now lead with a Taager photo (34 clean, 113 with Taager's own sales text, none
  with a price, claim, "original" or another brand). Left out: 18814 (video walkie-talkie), 22436 and 4988 (feminine
  sales text on the photo). 146 shown; 21704 waits for the order site. 59 stay hidden for their picture.
- **Page fixes**: 9 pages this morning and 10 newly shown pages had a figure Taager's data does not give, or a feminine
  verb; fixed (removed, or recorded where Taager's photo shows it; 21586 now says 500 g a bottle, as its photo does).
  The morning fix briefly took 9 pages out of their section; put back the same hour (PR #664).
- **Look-alikes**: 30 new candidate pairs looked at side by side; all different products.

- **Evening, Saudi step 4 (tyre care)**: picker fixed so air pumps («ماطور هواء») count as car accessories. Six pages
  written; four pass the picture rule (11012 tyre repair kit, 13289 tyre shine, 15031 jump starter with pump, 17574
  twin-cylinder compressor) and wait for the order site; 16966 and 19722 stay hidden for their picture. Left out:
  5 not orderable at Taager, 10163 (near-copy, under the floor), 19563 (brand look-alike). 9675 and 13460 next time.
- **Sections with under 3 shown products** (not listed in the menu until they reach 3): UAE grooming 1, organize 1,
  tools 1; Egypt beauty 2, grooming 2, organize 2; Oman cleaning 2, grooming 2, kids 2, organize 2, tools 2. Saudi and
  Iraq: none.

## Checks (Saudi)
- After step 4 (rerun 19:22 UTC): picture check 0 unapproved; integrity 0; look-alike pairs 0.
- After step 2 (rerun 10:20 UTC): picture check 0 unapproved; integrity 0; look-alike pairs 0; price audit 38 of 903,
  all "stale evidence" (no price rule broken).
- Picture check 0 unapproved; integrity 0; look-alike pairs 0.
- Price audit (nightly step, rerun 05:03 UTC): **33 flagged of 763, all "stale evidence"** (the cheapest seller on file
  was read more than 14 days ago). No price breaks a rule (no margin, floor, Taager-minimum or offer flag). They are
  List 3 of the Duet file; the flags clear when Duet's readings are applied. Other stores: 0 (Egypt 3, known).
- Live QA every product, Saudi (run 50733240111): sitemap lists 761 of 761; phone width (390 px) 761 product pages,
  0 with problems. The desktop pass was cut by the workflow's 50-minute limit (Saudi is now 761 pages); the limit is
  raised to 110 minutes in this PR.

## Shown per store now (on the store / unpaused)
Saudi **904 / 945** (903 at noon) (761 this morning, 366 yesterday) · UAE 67 / 74 · Oman 84 / 92 · Egypt 102 / 117 · Iraq 196 / 235.

## Pace
Saudi's step 1 alone more than doubled the store, so the rest of Saudi waits for the next days, as the owner asked
(about 15% of the week a day): step 2 done this afternoon; step 3 (about 580 picture fails), step 4
(the tyre-care build: 16966 tyre inflator with power bank and torch, 7557, 9005, 9482, 9675, 13460, 15031, 17574,
13289, 11012, 19563, 10308, 10163, 10225, 19722; 19989 is already on sale; 15738 left out as the near-copy of 21106),
and studio pictures for 21704, 22065, 22416, 22715.

## What still blocks launch
Unchanged: the owner's G1 test order, proof that Taager applies its quantity prices and delivery fee, a WhatsApp
number, then the owner's switches (ordering, indexing).

## What the owner must do
1. Done: the 9 Saudi add-all batches.
2. Done: `ym:sa:21704,22015` (21704 shown; 22015 still missing on ops-sa, left to the nightly run).
3. **"Taager add all" for Saudi, one small batch**: `ym:sa:11012,13289,15031,17574` (the four tyre-care products; shown
   after the next Saudi run once they are on ops-sa).
4. Duet's checks are stopped this week (owner, 21 Dec); the Duet file stays for the pre-ads check.
