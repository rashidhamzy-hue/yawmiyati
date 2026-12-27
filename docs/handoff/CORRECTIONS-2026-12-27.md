# Page corrections (27 Dec 2026)

Lane: the 445 live pages of `docs/handoff/pictures-gallery/MISTAKES.md` that do not match their photos. Prepare only: no database write, no live check, no publishing before 29 December.
Files: `docs/handoff/corrections/` (`order.json` the order of work, `BRIEF.md` for helpers, `cNN.json` the results). Tools: `scripts/prep/corrections.py`, `scripts/prep/corrections-check.ts`.

**Approved (owner, 27 Dec, question card)**: merge own pull requests of this work once checks pass; run "Studio pictures upload" for the corrected pictures.

## The read
One read-only query, about 2.2 MB, kept outside the repository; a first try failed on a column that does not exist yet and returned nothing. All 445 are on sale, show one picture, and their page equals the build's page.

## Results: all 445 decided
| Store | Pages | Text corrected | New main picture | Off sale | No change |
|---|---|---|---|---|---|
| Iraq | 72 | 44 | 17 | 1 | 10 |
| Egypt | 67 | 54 | 4 | 3 | 6 |
| UAE | 20 | 16 | 1 | 2 | 1 |
| Oman | 26 | 14 | 2 | 2 | 8 |
| Saudi Arabia | 260 | 121 | 41 | 8 | 90 |
| **All** | **445** | **249** | **65** | **16** | **115** |

- 93 of the corrected pages now say what may differ (colour, plug, shape, print). 52 of the 65 with a new main picture also have a corrected text. Every new main picture comes with its own extra pictures where Taager has any that pass.
- "No change" means the page and today's picture agree with most photos, the data or the unboxing video, and only one advert differs. The reason stands in each `cNN.json`.
- **sa 21359** (three massagers, the title says one): the database holds it as "rejected", so its page cannot be edited. The owner said on 27 December: approve and correct it. `20261229112000_corrections_approve_21359.sql` approves it, only when it is really on sale that day; its new text is in `6-sa.sql`. `SESSION-20.md` lists it among the products that stay off, while the read of 27 December showed it not hidden, so look at its state before and after. When it is off sale, nothing happens and the Saudi list names it as left out.

**Off sale (16)**
- Decided by the owner's advisor (8): ae 22826; eg 10018, 21374; sa 10949, 11887, 11996, 14524, 10568. Migration `20261229110000_corrections_8_off_sale.sql`. ae 22826 and eg 10018 are also in `20261229100000_pictures_owner_hides_2.sql`; running both changes nothing twice.
- Found here (6), migration `20261229111000_corrections_found_off_sale.sql`: sa 15543 (hair heating tool, the only stated voltage is 110 volts), eg 13497 and om 22231 (mains heating, flat plug, no voltage stated), ae 11156 and iq 14365 (known brand, not proven genuine), sa 21630 (four wrenches; no usable photo shows the four that come).
- Already waiting in `20261229090000_s22_owner_takes_13_off_sale.sql` (2): om 16633, sa 9869.
- What would bring one back: eg 13497 and om 22231 with a photo of a 220 volt label; ae 11156 and iq 14365 with proof that they are genuine; sa 21630 with a clean photo of the four pieces.

## The most serious ones
1. sa 15543: hair heating tool stated for 110 volts, sold in a 220 volt country (off sale).
2. sa 22039: cable reel, the page allowed a higher load than its label. Fire risk (corrected).
3. eg 13497 (hot-air brush), om 22231 (oven with hot plate): mains heating devices with a US plug and no voltage stated anywhere (off sale).
4. sa 14523: children's tricycle, the page promised a push handle that no photo shows.
5. om 18824: electric saw, the page promised a blade guard that most photos do not show.
6. iq 15574: welding machine, the page promised a helmet; a hand-held shield comes.
7. iq 12069: ice maker, the picture showed another machine.
8. iq 10807: the picture showed a firework-shaped light; a strip on a reel comes.
9. sa 13193: the picture showed a round unit; a corner unit comes.
10. sa 14664: fan, the page promised a remote control and a timer; it has neither.

## The same mistakes in the prepared products
132 products of `docs/handoff/session-22` that hold one of the 445, or show the same type of mistake, were looked at (`prepared-1.json` to `-3`): 70 corrected, 54 right as they are, 8 held.
- **Held** in `hold.json`, because they heat on mains power and no voltage is stated: iq 10139, 11625, 16650, 19770, 22443; eg 285, 11852, 17828. A photo of the label with 220 volts releases them.
- Ten have a new main picture. Their recipes are in `session-22/pictures/iq-6.json` and `sa-22.json`. These two lists also hold **11 prepared pictures that were in no upload list before** (iq 18804 and 10 in `sa-94.json`); without them those products could not have been published.
- 61 prepared products whose photos carry a warranty badge were looked at: none shows it in a picture we use, except sa 19823 (seal printed on the box), which is already held.

## So that it cannot come back
`supabase/functions/_shared/brain/photo-honesty.ts`, part of the page checker, now stops a page when:
- a photo note says the plug differs or is flat, and the page is silent or names one type;
- Taager says the colour is random, and the page does not say so;
- a heating device is for 110 volts.

`src/test/photo-honesty.test.ts` holds these rules, that all 445 have a decision, and that the lists for 29 December hold every correction.
Still a matter of looking: another model in the picture, a promised part that no photo shows. No program can judge those.

## Extra pictures of the pictures session
The extras chosen for 273 of these products (main picture unchanged) were looked at beside the corrected page. Four were changed in the choices and the lists: sa 6856 (spray instead of dropper, one extra removed), sa 19946 (clear instead of milky bottle, its only extra removed), eg 10532 (blue instead of grey band, one extra removed), iq 15397 (description said cooler, it is a fan).

## Tested on the local database
- All 445 real pages were loaded, then all five lists were run: 314 products, 301 pages and 65 pictures. Right product, right store; no product outside the lists changed; price, offers, stock, state and address stayed.
- Every changed page part and picture is as the list says, and no other part changed. A second run changed nothing. A page changed on purpose in the meantime was skipped and named.
- `docs/page-corrections-test.sql`, `docs/corrections-off-sale-test.sql` and `docs/gallery-add-test.sql` pass.
- Not tested: the real database.

## From 29 December (prepared, not run)
Only after the egress reset and the owner's message to start. Everything goes through "Staging SQL", one at a time, never while the nightly run works (03:15 to 04:05 UTC).
1. Off sale: `20261229060000`, `20261229090000`, `20261229100000`, `20261229110000`, `20261229111000`. Then the approval of sa 21359: `20261229112000` (`070000` and `080000` belong to order tracking and are not needed here).
2. In one pull request, copy `docs/handoff/corrections/1-function.sql` into `supabase/migrations/` with a new timestamp and delete the `\ir` line of `docs/page-corrections-test.sql`. Merge, apply, run the test `page-corrections-test.sql`.
3. The lists, each as its own migration, smallest store first: `5-om.sql` (16 products), `4-ae.sql` (17), `3-eg.sql` (58), `2-iq.sql` (61), `6-sa.sql` (162).
4. After each: read what the list left out. "Staging SQL" does not show the answer, so compare with read-only SQL: `select count(*) from public.brain_listings where store_code = 'om' and updated_at > now() - interval '10 minutes'`. A product left out changed since 27 December: never force it, look at it again.
5. **Then** the extra pictures of `PICTURES-2026-12-26.md`, not before. A product with a new main picture or off sale is skipped there by itself, so the count of products with one picture falls by less than that log says: ae 36, om 39, iq 101, eg 149, sa 144, 141, 142, 122. The corrections bring their own extras for 35 products.
6. After each store `store_integrity_check(store)` and `store_picture_check(store)` must show 0; then the live QA with at most 30 pages.
7. The prepared products afterwards, as `SESSION-22.md` says; the eight held ones stay out by themselves.

## Edits needed in files of other pull requests (not made)
- `.github/workflows/commerce-checks.yml`: run `page-corrections` and `corrections-off-sale` in the job `database`.
- `src/lib/store/owner-queue.ts`: words for `plug_type_not_confirmed`, `random_colour_not_said`, `heater_for_110_volts`.
- `CLAUDE.md`: the order "corrections, then extra pictures", and the rule "a mains heating device without a stated voltage stays out".

## Open, to ask Taager (nothing on the pages promises these)
sa 13147 (voltage of a washer-vacuum), sa 9794 (USB or mains, remote), sa 18925 (xenon or LED), sa 22949 (does its dish rack still ship: confirm before publishing this set), sa 22173 (one or two pairs of socks; the page says one), sa 22873 (depth 16 or 35 cm), sa 15956 (its box prints Silver Crest).

## Merged and uploaded (27 December 2026)
Pull request 820 is merged and the brain functions deployed with the new rules of the page checker. "Studio pictures upload" stored `corrections-1.json` (90 of 90), `session-22/pictures/sa-22.json` (17 of 17) and `iq-6.json` (4 of 4), 0 failed. Start these uploads one after the other: a second one waiting in the queue is cancelled by a third. No database write was made.
