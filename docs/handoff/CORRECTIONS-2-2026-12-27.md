# Page corrections 2: products with two or more pictures (27 Dec 2026)

Lane: every live product that shows two or more pictures, compared with its photos. Prepare only: no database write, no live check, no publishing before 29 December.
Files: `docs/handoff/corrections-2/` (`order.json` the order of work, `BRIEF.md` for helpers, `cNN.json` the results). Tool: `scripts/prep/corrections2.py`.

**Approved (owner, 27 Dec, question card)**: merge own pull requests of this work once checks pass; run "Studio pictures upload" for the corrected pictures.

## The read
One read-only query, 4.7 MB, kept outside the repository. Chosen by: published, not paused, two or more pictures, in the last full Taager sync (27 Dec, 05:45 UTC). Stock was not looked at.
That gives **909** products: Saudi Arabia 602, Iraq 111, Egypt 98, UAE 51, Oman 47. Eight Saudi ones already wait to come off sale (11017, 15944, 16132, 16697, 17112, 17772, 21036, 21415), so **901** are checked, in 37 batches.

## Results: all 901 decided
| Store | Pages | Fix the page | Fix the pictures only | Say what varies | Off sale | No change |
|---|---|---|---|---|---|---|
| Iraq | 111 | 46 | 24 | 31 | 2 | 8 |
| Egypt | 98 | 42 | 16 | 10 | 2 | 28 |
| UAE | 51 | 23 | 11 | 5 | 5 | 7 |
| Oman | 47 | 25 | 9 | 3 | 3 | 7 |
| Saudi Arabia | 594 | 268 | 170 | 64 | 9 | 83 |
| **All** | **901** | **404** | **230** | **113** | **21** | **133** |

What changes, counted another way (one product can have both): text corrected on **517** (iq 77, eg 52, ae 28, om 28, sa 332); other pictures on **583** (iq 90, eg 46, ae 37, om 31, sa 379), of which **104** get a new main picture (iq 17, eg 14, ae 7, om 3, sa 63); only the picture descriptions on 51.
616 cleaned pictures (crop, cut-out, text removed) are in `docs/handoff/pictures-gallery/uploads/corrections-2.json`.

**Off sale (22)**, migration `20261229113000_corrections2_off_sale.sql`
- Mains heating, no 220 to 240 volts stated or shown (15): iq 18568, 20223; eg 12158, 17194; ae 5572, 17270, 19490, and the set ae 22570 that contains 19490; om 11517, 11697; sa 17939, 17940, 18340, 21344, 22242.
- A brand printed that nobody proves genuine, or a copy: ae 9614 and sa 15956 (Silver Crest), om 16044 (yonanas), sa 6094 (Egg Sitter), sa 14017 (BOSGH).
- The buyer could not know what arrives: sa 7920 (pictures of another lighter), sa 19051 (sold as shampoo, the bottle says conditioner).
- **eg 12158 is an ad candidate** (`ADS-PLAN-2026-12-26.md`, Egypt 6): take it out of the plan, or get its label from Taager.
- What brings one back: a photo of the label with 220 to 240 volts, or proof that the brand is genuine.

**The two open ones**: sa 15956 goes off sale (above). sa 13147 is not published; it is held in `session-22/hold.json` until its label is read. sa 21359 stays off the store and was not worked on.

## The most serious ones
1. sa 8862: gas heater; the page never said butane gas, nor "outdoor use only", which its label prints.
2. Fifteen mains heating devices with no voltage stated anywhere (off sale).
3. sa 20044: load strap promised for 3000 kg; its label allows 1500 kg in a straight pull, and forbids lifting.
4. eg 9104: jumper cable; the steps never said which clamp goes on which pole.
5. om 19084: fridge stand promised to 65 cm; the box says 60 cm and at most 138 kg.
6. sa 18807: sold as a spray for repeated use; it is a single-use fogger that empties itself in a closed car.
7. sa 16718: sun protection promised; the ingredient list has no sun filter.
8. ae 11888: sold as a wrinkle cream; the tube is a double-eyelid setting cream.
9. iq 10432: colour shampoo without the allergy test, gloves and way of use.
10. ae 13776: sold as a light strip; a round camping lamp with a rolled light string comes.
Also: sa 16860 (invented remote control on a children's car), sa 20436 (needs a gateway that is not included), sa 18940 (called waterproof, only IPX1), iq 18686 (another make and power), sa 18763 (1800 W promised, box says 700 W).

## How it was checked
- 37 batches, each by one helper, at most four at a time; every answer names what was compared, "no change" included.
- "No change": 40 were asked for, I looked at about 120, with all of batches 19 to 37. Pages that were wrong: **0**. Two small remarks (sa 20598: a booklet not in the box list; iq 14728: two nearly identical housings). No batch had to be repeated.
- The same product or photo in several stores got the same decision (compared by script).

## The step and its new abilities
`corrections/1-function.sql` (one function for both sessions) now takes 1 to 12 pictures, skips a product whose pictures changed since the read (`pictures_changed`), lays the correction over the page shown today, and undoes a product when any other page part would change. `docs/page-corrections-test.sql` covers it.

**Tested on the local database** (`scripts/prep/corrections-localtest.py`): 910 real pages loaded, all off-sale steps and all twelve lists of both sessions run twice. Right product, right store, nothing else changed; five pages changed on purpose in the meantime were skipped and named; the second run changed nothing. On a second run sa 12811 is named `build_changed` instead of counted as done: only its search words change, and a live page does not hold them. That is not a fault. Not tested: the real database.

## So that it cannot come back
`photo-honesty.ts` in the page checker now also stops: a mains heating device with no voltage on the page (`heater_voltage_unknown`), and search texts that promise a figure the page does not have (`search_text_adds_number`). `src/test/photo-honesty.test.ts` holds both, that all 901 have an answer, and that the lists hold every correction.

**Prepared products not yet published** were searched for the same mistakes. Newly held in `session-22/hold.json`: sa 13147; eg 12438, 12827, 17841, 18071, 19848, 22294 and iq 19146 (mains heating without voltage); sa 17271 (set with sa 6094).
No program can find: a part promised that no photo shows, another model in a picture, a maker's name that differs between photos.

## Steps for 29 December: both correction sessions and the extra pictures
**Replaced by the list in `MAIN-PICTURES-2026-12-27.md` (27 December), which adds the main pictures between steps 4 and 5.** Kept here for the record. This list replaces the ones in `CORRECTIONS-2026-12-27.md` and `PICTURES-2026-12-26.md`. Only after the egress reset and the owner's message to start. Everything through "Staging SQL", one at a time, never between 03:15 and 04:05 UTC. Staging SQL does not show what a list answers.

0. All uploads of cleaned pictures must say 0 failed (last section of this log).
1. **Off sale**: `20261229060000`, `20261229090000`, `20261229100000`, `20261229110000`, `20261229111000`, `20261229113000`. **Leave out `20261229112000`**: it would approve sa 21359, which stays off the store. Its item in `corrections/6-sa.sql` must then be left out; check that sa 21359 is off sale afterwards and retire it if the store still shows it. (`070000` and `080000` belong to order tracking.)
2. **The correction step**: in one pull request copy `docs/handoff/corrections/1-function.sql` into `supabase/migrations/` with a new timestamp and delete the `\ir` line of `docs/page-corrections-test.sql`. Merge, apply, run that test.
3. **The corrections**, each list its own migration, the smallest store first; both lists of a store, then step 4 for it:

| Store | First session, `corrections/` | Second session, `corrections-2/` |
|---|---|---|
| Oman | `5-om.sql` 16 | `5-om.sql` 37 |
| UAE | `4-ae.sql` 17 | `4-ae.sql` 39 |
| Egypt | `3-eg.sql` 58 | `3-eg.sql` 68 |
| Iraq | `2-iq.sql` 61 | `2-iq.sql` 101 |
| Saudi Arabia | `6-sa.sql` 162 (161 without sa 21359) | `6-sa-1.sql` 168, `6-sa-2.sql` 168, `6-sa-3.sql` 166 |

4. **After each store**: count with read-only SQL, `select count(*) from public.brain_listings where store_code = 'om' and updated_at > now() - interval '10 minutes'`. Fewer than the list holds means some were left out because they changed since 27 December: never force them, look at them again. Then `store_integrity_check(store)` and `store_picture_check(store)` must show 0.
5. **The extra pictures**, only after all corrections: copy `pictures-gallery/1-function.sql` the same way (delete the `\ir` line of `docs/gallery-add-test.sql`), merge, apply, test. Then `om.sql`, `ae.sql`, `iq.sql`, `eg.sql`, `sa-1.sql` to `sa-4.sql`. The count of products with one picture falls by at most om 39, ae 36, iq 101, eg 149, sa 144, 141, 142, 122. Corrected or retired products are skipped there by themselves.
6. After each store the two checks again, then the live QA with at most 30 pages per store.
7. **The prepared products** last, as `SESSION-22.md` says. The held ones stay out by themselves.

## Not checked
**55 published products are missing from the full Taager sync of 27 December** (iq 31, eg 8, ae 2, om 6, sa 8), so they were not in this task. Ad candidates among them: iq 13631, iq 18243, iq 20664, sa 4989. Look after the next sync whether Taager still sells them.

## Web addresses that stay wrong
This step never changes an address. These name something the page no longer says: sa 19121 (3-tier), 16423 (wireless-charging), 19932 (rechargeable), 12597 (120w), 15166 (curlpro-4000), 14516 (mx-g1), 16158 (sheglam), 18763 (1800w); iq 18686 (olympia); ae 19489 (3-in-1). Customers rarely read them; changing one needs a redirect, best before indexing is switched on.

## To ask Taager (contact needs the owner's yes)
Voltage on the label of the 15 heating devices above and of those in `hold.json`; whether sa 19051 is shampoo or conditioner; proof that the Silver Crest and yonanas products are genuine; the open ones of the first session.

## Edits needed in files of other pull requests (not made)
- `.github/workflows/commerce-checks.yml`: run `page-corrections` and `corrections-off-sale` in the job `database`.
- `src/lib/store/owner-queue.ts`: words for `heater_voltage_unknown` and `search_text_adds_number`, with the three of the first session.
- `CLAUDE.md`: the order "off sale, corrections, extra pictures"; the rule "a mains heating device without a stated 220 to 240 volts stays off sale".

## Merged and uploaded (27 December 2026)
Pull request 823 is merged; the brain functions are deployed with the two new rules of the page checker. "Studio pictures upload" stored `corrections-2.json`: 616 of 616, 0 failed. With the uploads of the first two sessions, step 0 of the list is done. No database write was made.
