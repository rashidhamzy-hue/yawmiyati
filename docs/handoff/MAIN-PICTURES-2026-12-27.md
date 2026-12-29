# Main pictures session (27 December 2026)

The main picture of every published product in all five stores was looked at, judged as it will be after both correction lists, and a clean one was prepared where it failed. Prepared only: nothing was published and the database was not written.

**Owner's approval (question card, 27 December):** merge this session's own pull requests after the checks pass, and run "Studio pictures upload" for the prepared pictures. Ordering, spending money, contacting Taager and the launch switches were not touched.

## Result
| Store | Looked at | Passed as it is | New main picture | of these weak | Only the description corrected | Could not be fixed |
|---|---|---|---|---|---|---|
| Oman | 107 | 70 | 35 | 3 | 1 | 1 |
| UAE | 98 | 61 | 31 | 3 | 6 | 0 |
| Egypt | 294 | 173 | 113 | 25 | 7 | 1 |
| Iraq | 286 | 184 | 96 | 13 | 5 | 1 |
| Saudi Arabia | 1,289 | 827 | 388 | 27 | 71 | 3 |
| **All** | **2,074** | **1,315** | **663** | **71** | **90** | **6** |

Most common faults: added text, badges, collages, a cut-off product.

**Example the owner named, sa 22976:** the advert text is cropped off; the new picture shows the black knee massager with its strap, cable, leaflet and box. Its description said "white background"; it now says what is there.

"Weak" means: the best honest picture is still soft, cut or marked. Weak products and those that could not be fixed go last in lists, never to the home page, daily offers, curated shelves or ads.

**Could not be fixed (kept, last in lists, not in ads):** om 16956 (ladder, handle and foot cut off); eg 1091 (cable drawn badly on Taager's photo); iq 18342 (massage mat with drawn glows and arrows); sa 16644 (arrow drawn over the brush); sa 14562 and sa 21508 (below).

**To be hidden on 29 December (owner's decision, 27 December; step 7 of the list):**
- sa 14562: red arrows and the word "Chirp" on its only photo.
- sa 21508 (mixing cup and insulated cup): the only photo is a poster with icons over both cups.

**Picture descriptions:** 90 descriptions corrected on their own, besides the new one written for every new picture. A description that said "white background" over another background was looked for in every published product and, by script, in every waiting product (0 wrong there).

**Same product in several stores:** compared by script, then by eye. Pairs that still differ are another colour, another model or another box content.

## Products waiting to be published (`session-22/`)
A quick look at all 1,869 (contact sheets, small pictures), then about 60 doubtful ones at larger size. The rest pass.
- New picture (8): om 16185, om 17308; eg 2550, eg 10137; iq 20950; sa 8267, 9353, 23232.
- No clean photo exists, marked `not_featured` with the reason `weak_main_picture` (7): iq 9807, 12998, 23315, 23317; sa 10823, 11505, 13252.
- Their answers are already inside the session-22 files, so they are published from there. Only a quick look: small faults may remain in the others.

## How it was done and checked
- One read of the list from the database (about 2.8 MB), and one small read of the photo names of 34 waiting products. Photos came from Taager's own addresses, never from our storage.
- Order: ad candidates, then products that can be ordered today, then the rest. The rank inside a section was not read, so "nearest the top of each section" is only approximated.
- 42 batches, each by one helper, at most four at a time. Every new picture was seen by the main session, and about 135 pictures the helpers passed: 1 was borderline (sa 10292, fixed), 0 were wrong. No batch had to be repeated.
- Cleaned pictures are only crops, erased text beside the product, or cut-outs of Taager's photos. Nothing was drawn or added.

## The step
`main-pictures/1-function.sql` = `brain_set_main_pictures(store, items)`. It sets the new first picture and its description, keeps the rest of the gallery without showing a photo twice, and marks "last in lists". It skips and names a product whose page or pictures changed since the read, may run twice, and refuses before 29 December. Lists: `2-om.sql` 37, `3-ae.sql` 37, `5-eg.sql` 121, `4-iq.sql` 102, `6-sa-1.sql` 170, `6-sa-2.sql` 170, `6-sa-3.sql` 122: 759 products. The hiding of the two products (`7-hide-two.sql`) is in the same test, also for a product that is sold out on the day, and twice.

**Tested on the local database only:** `docs/main-pictures-test.sql` (the function) and `scripts/prep/mainpics-localtest.py` (all published products with their real pictures: off sale, both correction lists, main pictures, extra pictures, everything twice). Right product, right picture, nothing else changed, no picture twice, none left out in the first run, the second run changed nothing. Products with one picture, before and after all steps: om 59 to 23, ae 52 to 23, eg 193 to 50, iq 147 to 50, sa 697 to 155. The test found one fault: sa 13525 went back and forth between a correction list and this one, because its picture shows one measuring cup and the correction said two. The sentence is now right in `corrections-2/6-sa-1.sql` and `corrections-2/c07.json`. The page texts in this test are made up; the real pages were tested by the corrections session. Not tested: the real database.

**Pictures to upload:** `pictures-gallery/uploads/main-1.json` (607) and `session-22/pictures/main-1.json` (6).

## Steps for 29 December: the one list

**Its place among all the other steps is in `ADS-SOCIAL-2026-12-28.md`.** The table and the checks below still hold.

This replaces the lists in `CORRECTIONS-2-2026-12-27.md`, `CORRECTIONS-2026-12-27.md` and `PICTURES-2026-12-26.md`. Only after the egress reset and the owner's message to start. Everything through "Staging SQL", one at a time, never between 03:15 and 04:05 UTC. Staging SQL does not show what a list answers, so count after each store.

0. **Uploads**: every "Studio pictures upload" run must say 0 failed (the end of each session's log).
1. **Off sale**: `20261229060000`, `20261229090000`, `20261229100000`, `20261229110000`, `20261229111000`, `20261229113000`. **Leave out `20261229112000`**: it would approve sa 21359, which stays off the store. Leave its item out of `corrections/6-sa.sql` too, check that it is off sale afterwards, and retire it if the store still shows it. (`070000` and `080000` belong to order tracking.)
2. **The two functions**, in one pull request: copy `corrections/1-function.sql` and `main-pictures/1-function.sql` into `supabase/migrations/` with new timestamps, delete the `\ir` lines of `docs/page-corrections-test.sql` and `docs/main-pictures-test.sql`. Merge, apply, run both tests.
3. **The lists, store by store, smallest first**; in each store the corrections first, then the main pictures. Each list is its own migration:

| Store | `corrections/` | `corrections-2/` | `main-pictures/` |
|---|---|---|---|
| UAE | `4-ae.sql` 17 | `4-ae.sql` 39 | `3-ae.sql` 37 |
| Oman | `5-om.sql` 16 | `5-om.sql` 37 | `2-om.sql` 37 |
| Iraq | `2-iq.sql` 61 | `2-iq.sql` 101 | `4-iq.sql` 102 |
| Egypt | `3-eg.sql` 58 | `3-eg.sql` 68 | `5-eg.sql` 121 |
| Saudi Arabia | `6-sa.sql` 162 (161 without sa 21359) | `6-sa-1.sql` 168, `6-sa-2.sql` 168, `6-sa-3.sql` 166 | `6-sa-1.sql` 170, `6-sa-2.sql` 170, `6-sa-3.sql` 122 |

4. **After each list**: `select count(*) from public.brain_listings where store_code = 'ae' and updated_at > now() - interval '10 minutes'`. Fewer than the list holds means some changed since 27 December and were left out: never force them, look at them again. After each store, `store_integrity_check(store)` and `store_picture_check(store)` must show 0.
5. **The extra pictures**, only after all of step 3: copy `pictures-gallery/1-function.sql` the same way (delete the `\ir` line of `docs/gallery-add-test.sql`), merge, apply, test. Then `om.sql`, `ae.sql`, `iq.sql`, `eg.sql`, `sa-1.sql` to `sa-4.sql`. Products that still get pictures here: om 23, ae 21, iq 38, eg 65, sa 76, 52, 59, 66. The others are skipped as `main_picture_changed`: that is expected, their extra pictures came with step 3 or their gallery was corrected.
6. **After each store** the two checks of step 4 again, then the live QA with at most 30 pages per store, and look at sa 22976 on the store.
7. **Hide sa 14562 and sa 21508** until Taager has a clean photo (owner's decision, 27 December): `main-pictures/7-hide-two.sql`, its own migration. Both must then show `paused.kind = main_picture`. A session brings one back only with an approved first picture.
8. **The prepared products** last, as `SESSION-22.md` says. The held ones stay out by themselves; the 8 new main pictures and 7 marks of this session are already in those files.

## Found on the way (not changed here)
**Gallery pictures behind the main one that still carry sales text or a warranty or "original" badge** (outside this task): sa 21982, 21171, 22959, 22936, 14113, 13482, 10480, 14576, 17037, 18562, 15026, 21860, 22739, 21284, 22009, 16822, 21644 (2-year warranty), 13558 («ضمان عامين»), 21792 («ضمان عام»), 15975, 15973, 15608, 21257, 21950, 21710, 21884, 18563, 19400; iq 20444, 21441, 15544, 17618 ("No Surgery / No Injection"), 13129 (6-month warranty); om 21469, 11678; eg 11179, 11236, 15693, 19078, 19681, 22293, 22272. Not a full list: the galleries were not searched for it.

**Page facts to look at:**
- sa 18570: page says silver and grey, every photo is red; 3 lamps in the photos are not in the box list.
- sa 20854: its video d54d11f8-1481-49fa-b0d1-b7a212bfdf93.mp4 shows another product (a mist fan).
- iq 10807: title "10 m strip", photos show a star-shaped light. iq 13630: page says two shelves, one photo shows three.
- sa 21654 and sa 21712: both RAF R.8019 3500 W, but the photos show different tops; a duplicate or wrong data.
- sa 19429: the page says USB-C, Taager's white photo shows a USB-A plug. sa 13525: the page lists two measuring cups, the picture shows one.
- sa 18467: the toy car's grille looks like a car maker's.
- sa 19405: photos mix a flat disc and an open ring arm; ask which one is delivered.
- eg 18219: photos beige, page translucent white; the new main is a video frame in the real colour.
- iq 13036: photos black, video in other colours, the page states none; the main is now a blue one.
- sa 21642: the title says «بوردو», which reads as burgundy; probably the maker's name Porodo.
- sa 22352: page says model 410, one photo a box marked 510. sa 10980: model numbers differ between photos.
- sa 22432 (2 covers in the box, 1 shown), sa 16711 (pouf not shown), eg 13577 (grinder not shown), eg 13812 (box lists only the machine), sa 20599 (1 of 4 heads shown), sa 21656 (20 cloths; Taager's photo has 10, shown twice), om 21106 (battery only in the second picture).
- sa 17373: a toy police car carries a mark like a car maker's. sa 20453 (waiting): the cell prints "50000 mAh"; the page rightly says 5000.
- sa 11160 needs a photo from the front. iq 10233 may be the same product as sa 14723.
- The page checker refuses the ordinary word «وردي» (pink) as dialect; the descriptions here say «زهري». Worth correcting in `language-rules.ts`.

## Edits needed in files of other pull requests (not made)
- `.github/workflows/commerce-checks.yml`: run `main-pictures` in the job `database`.
- `CLAUDE.md`: the order "off sale, corrections, main pictures, extra pictures".

## Merged and uploaded (27 December 2026)
Pull request 828 is merged. "Studio pictures upload" stored `session-22/pictures/main-1.json` (6 of 6) and `pictures-gallery/uploads/main-1.json` (607 of 607), 0 failed. Step 0 is done for this session. No database write was made.
