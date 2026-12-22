# Session 19 (22 Dec 2026)

Approvals (owner, 22 Dec 2026): merge own PRs once `verify` and `database` pass (and `responsive` when the storefront
changed), run the Staging SQL runs that apply them. Still needs the owner's yes: ordering, spending, contacting Taager,
launch switches. Goal: Saudi step 3, the air pumps (9675, 13460) and the thin sections by Wednesday 23 Dec evening.

## Log

1. **Saudi hidden for their picture (61)**: judged again with `docs/handoff/JUDGE-BRIEF.md`. 11 approved
   (`20261222070000_s19_sa_hidden_pictures.sql`). 11 more pass only if a warranty text on the photo is allowed: held for the
   owner. The rest have no usable Taager photo.
2. **Air pumps**: 9675 is on sale with a studio cut-out of Taager's photo (`20261222073000_s19_sa_pump_studio.sql`: pump, hose
   and plug only; every supplier photo shows tools the data does not list or a warranty). 13460 is refused: its photos show
   different prints, one a near-copy of another brand, and the listed storage bag is never shown.
3. **Saudi picture fails (580)**: all judged. 240 approved after a second look (health, whitening and hair claims, look-alikes,
   cropped photos and wrong contents taken out); they are built in two waves. About 30 more pass only if a warranty text on
   the photo is allowed (owner's question).
4. **Thin sections, judged**: Oman kids (+18826) and cleaning (+21292, moved from home) reach 3
   (`20261222080000_s19_om_thin_sections.sql`); Egypt organize (+18219) reaches 3 (`20261222081000_s19_eg_thin_sections.sql`).
   To build: UAE 7217, 18993; Oman 18825; Egypt 3080, 9054, 2547, 19701, 18001.
   Cannot reach 3 honestly: UAE organize, Oman grooming.
5. **Saudi step 3, wave 1** (run `19292332`): 122 started, 113 written, 104 published with their picture
   (`20261222100000_s19_sa_wave1_pictures.sql`); 3 rejected as duplicates of products on sale (13183, 9960, 22625), 6 refused
   (19960, 19895, 19958, 19882: a "warranty" is a piece of the set; 23025, 17230: photos and data disagree). They wait for
   the owner's "Taager add all". Wave 2 (118 products, run `5edf0eb4`) started.
6. **UAE thin sections**: 7217 (grooming) and 18993 (tools) published (`20261222101000_s19_ae_thin_pictures.sql`).
7. **Thin sections, state on 22 Dec morning** (catalogues synced 05:40 UTC in all five stores): Oman kids 3 of 3 (16175, 18826,
   19485) and cleaning 3 of 3 (21108, 21292, 21321). Oman 18825 (tile repair paste) is refused by the `off_brand` rule of
   `selection.ts` because of the word «بلاط» (building material). Egypt build `db57858f` (3080, 9054, 2547, 19701, 18001) started.
8. **Saudi step 3, wave 2** (run `5edf0eb4`): 118 started, 112 selected, 92 published with their picture
   (`20261222130000_s19_sa_wave2_pictures.sql`). Rejected as duplicates of products on sale: 4178, 14498, 17918, 19362, 19431,
   19805, 21505, 23156, 22334. Refused: 17936, 22482, 23139, 21897, 19821 (title and photos show different products), 13543
   (120 V), 19898 (a "warranty" is a piece of the set), 22967 (iPhone look-alike), 22208 (photo promises cooling). Off sale:
   12440 (96% over Taager's minimum), 6854 (no photo in the build).
9. **Egypt thin sections** (run `db57858f`): 2547 and 19701 published in organize (`20261222131000_s19_eg_thin_pictures.sql`).
   3080, 9054 and 18001 were refused by the pricing rules (price above the shops or above Taager's maximum).
10. **Oman tools**: 21245 (paint roller) and 11593 (door closer) moved from home to tools (`20261222140000_s19_om_tools_section.sql`):
    4 shown there. Second look for the rest: UAE grooming has 6260 shown and 7217 waiting for "add all" (6987 is not in Taager's
    stock now); UAE tools has 9245 (18993 not in stock now); Oman organize has 11641 (21137, 22170 not in stock now); Egypt
    grooming has 9658, 13812. Nothing else in those catalogues fits honestly.
11. **Checks after the waves**: `store_picture_check`, `store_integrity_check` and `store_twin_candidates` at 0 in sa, ae, om, eg.
    Page figures: 9 looked at, 2 pages corrected (`20261222150000_s19_page_figures.sql`). Price audit: ae, om, iq 0 flags;
    Saudi 37 `stale_evidence` only (market checks are stopped this week, owner 21 Dec); Egypt 2 (515, 6479), see 12.
12. **Corrections and a second survey** (22 Dec, 07:30 UTC). Egypt organize shows 2, not 3: 2547 and 18219 are missing from
    Taager's latest list, so it waits for 19701. Egypt 515 and 6479 have been flagged since 20 Dec (not a cost change today):
    `brain_reprice_save` reads "delivery included" from `brain_listings.pricing`, which is empty for them, while the real
    value sits in the analysis decision, so the nightly correction is dropped as "no change". 6479 earns US$2.94 (floor
    US$3). To fix: fall back to the decision, as `brain_daily_listings` does. Oman build `b8b2db04` and Saudi build
    `55293076` stopped at ingest (time-out) while the every-product QA ran: no builds during a QA.
    New candidates: UAE tools 8172 (metal detector pointer), 15239 (cordless blower); Egypt organize 10881 (shoe rack).
    Out: UAE 18387 (case and bits on the photo, bag and 2 sockets in the data), 17469 (only "expected" specifications); Oman
    11714 (two of 11602, already on sale: a duplicate), so Oman grooming stays at 2. Saudi 19892 is the same item as 11452.
    UAE 15245 (camping light) comes back with a newer Taager photo (`20261222160000_s19_ae_camping_light.sql`).
13. **Prices** (`20261222170000_s19_reprice_flag_and_prices.sql`): the delivery flag of item 12 fixed in `brain_reprice_save`
    (test `reprices-by-rules`). UAE 9245, 17317 and 7191 were hidden because Taager's cost leaves them just under US$3; the
    nightly rules leave such "pause" proposals undecided, so they are decided here: 59, 79 and 40 AED. Egypt 6479: 509 EGP.
14. **Owner's answers (22 Dec, 08:30 UTC)**: a photo with a warranty badge may **not** lead, because the warranty is not
    confirmed: those 44 (43 Saudi, UAE 14227) stay out. The four prices of item 13 are approved as long as each stays within 40%
    of Taager's minimum (checked: 37.2, 16.2, 37.9, 3.2%). Sections that cannot reach 3 (grooming in ae, eg, om; organize in
    ae, om) stay out of the menu; the rules are not stretched. The owner ran every "add all" list of the morning; the
    order-site check (`brain_daily_rerun`) runs for each store once the Saudi live QA has ended. The newest Taager sync in
    the database is the one read 05:07-05:27 UTC.
15. **Database starved from 07:23 UTC** (22 Dec). The Saudi every-product QA (run 50997866145, started 07:13) was cut at its
    110-minute limit and is **not valid**: from 07:24, 252 product pages did not open and 2 opened without their data; the
    desktop pass never started. Postgres logs: 1,570 statements cancelled by time-out since 07:03 (public catalogue reads,
    and cron job 6 `public_snapshot_refresh_due`, last completed 07:23). A plain count of 7,000 rows took 27 s; after the QA
    ended (09:03) connections were still refused. Cause not proven; it looks like a small server out of disk or processor
    allowance, kept busy by the minute-by-minute snapshot job that times out and starts again. The two failed builds and the
    first run of `20261222170000` (09:03, connection time-out, nothing applied) belong to this. Not applied yet: `20261222170000`,
    `20261222160000`. Next Saudi QA: in slices with pauses, not 911 pages twice in one run.
16. **Recovered at 09:33 UTC** without a restart (30 minutes after the QA ended). Applied one by one, checking the database
    after each: `20261222170000` (UAE 59, 79 and 40 AED; Egypt 6479 went back to 499 EGP by the rules, now with delivery charged
    separately, so it earns the floor; Egypt price audit 0 flags) and `20261222160000` (UAE 15245 back). Order-site check: no
    product waits in ae or eg. Shown: ae 74, eg 111. Oman, Iraq and Saudi follow with `20261222180000_s19_order_site_runs.sql`.
17. **Last thin-section builds**: UAE run `214c9e66`: 15239 (cordless blower, 79 AED, clean photo, no voltage on the page because the
    data says 48 V and a photo 21 V) and 8172 (metal detector, 59 AED) published in tools
    (`20261222190000_s19_ae_tools_pictures.sql`); both wait for the owner's "add all". Egypt run `15362e78`: 10881 (shoe rack)
    stays out, its price would be 42.6% over Taager's minimum. Egypt organize shows 3 (2623, 11235, 19701) and beauty 4 without it.
18. **Why the store stopped answering this morning (found and fixed in the database)**: the minute job that rebuilds the prepared pages
    did all five stores in one statement. When the busy server needed more than the two-minute limit, all of it was thrown away and
    started over at once: 5% of every hour until 04:00 UTC, 60-92% from 07:00 (again from 09:49). `20261222200000_snapshot_one_store_at_a_time.sql`:
    finished stores are kept, the rest wait for the next minute, a store that hit the limit rests three minutes.
    The every-product live check can run in slices (`slice` 1/4 … 4/4) and stops after five pages in a row that do not open.
19. **Order-site reruns after the owner's "add all"**: Saudi 1,099 shown, Iraq 212, Oman 87, Egypt 111, UAE 74. Still waiting: om 21289 and
    22566, sa 9635, 14578, 20370, 22015, 22269, 23186, and the new ae 8172, 15239. Six look-alike pairs seen side by side: all different.
20. **The nightly rules raised UAE 7191 from 40 to 49 AED (69% over the minimum)**: without an exact shop price the rules no longer
    raise past 40% (`20261222210000_s19_reprice_forty_percent.sql`, tested); 7191 is back at 40.
21. **Saudi step 3 closed**: 21961 (15-lens solar light with pole) stays out: the smaller copy of 19619 at the same 149 SAR. Egypt 10881
    rejected (42.6% over the minimum). The price audit knows the 40% limit: a price held there is noted, not flagged. The 37 Saudi audit
    flags are all `stale_evidence` (shop prices getting old while market checks are paused).
22. **Saudi checks**: 83 pairs with similar titles looked at side by side: all different products (`20261222230000`). Cabinet 20708's
    picture shows all ten tiers: approved. Page figures, all five stores: 11 found, 10 read on Taager's photos earlier, 1 (Iraq 10219) in
    Taager's text as a word. No feminine form.
23. **Live QA, every product**: Oman 87 of 87, 0 problems at 390 and 1280 px (run 51033486099). UAE 73 cards (22761 is folded under its colour
    family), 0 problems at 390 px; at 1280 px two pages came once without their structured data, within a minute or so of the page fix of 6907
    being applied; both were right in 6 reads each afterwards (run 51031969814). Do not apply migrations while a live QA runs.
    `20261222233000` puts 6907's page in the general address.
24. **Saudi pages showed no products from about 09:35 UTC, found at 11:00 and fixed in the storefront**: the catalogue reader and the Worker's
    `/api/public/catalog` both stopped at 1,000 products (the reader then threw), and Saudi passed 1,000 with the order-site rerun. Home, sections,
    search and sitemap were empty in Saudi; the other stores were not touched. One shared limit now (`CATALOG_MAX` 10,000, `public-read.ts`), with a
    test on a 1,250-product store. Live QA: Egypt 111 and Iraq 212, 0 problems (runs 51034687570, 51036553445).
    Fix live 11:08 UTC (PR 690): home, sections and search show products; the sitemap lists 1,099.
25. **Live QA of Saudi, every product, in four slices**: 1/4, 3/4 and 4/4 clean, 0 problems at 390 and 1280 px (runs 51042117059, 51049562830,
    51054418967). 2/4 stopped at 11:45 after pages in a row did not open (run 51047290418): from 11:42 to 11:45 the database cancelled 38 statements
    and the Saudi snapshot rebuild (about 25 s, every nine minutes) took 123 s. The cause: item 30. The five pages
    named open normally afterwards.
26. **Hidden for their picture outside Saudi (42)**: session 18 judged them again under the rule of 20 Dec, but `paused.reason` still carries the text of
    11-14 Dec; do not read it as the current verdict. Three have new files since: Egypt's TOTAL drill and Iraq's welder a video only, Iraq's bubble gun
    photos without the liquid its title names. Oman 16580 (rack) stays out: photos show five shelves, the data says four.
27. **Saudi live QA complete**: slice 2/4 again, 275 products, 0 problems (run 51060014091). All 1,099 pass at 390 and 1280 px. Checks: unapproved
    pictures 0, look-alikes 0, integrity 0. Four hidden Saudi products have new files since they were judged; none may lead: 23144 (photos say 50,000 mAh,
    the data 22,000), 23120 (the only photo of the whole set says «عرض خاص»), 17612 and 16966 (a video only).
28. **Lighthouse on yawmiyati.shop** (run 51065479862): accessibility and best practices 100 on the Saudi pages; the scores per page are in the
    run's log. SEO 66-69 because indexing is off. Saudi pages that read the whole catalogue carry a document of about 160 KB (offers, search, sets).
29. **Order-site reruns after "add all"** (`20261222240000`): UAE 76 shown (8172 and 15239 back, tools reaches 3), Saudi 1,104 (9635, 14578, 20370, 22269,
    23186 back; 22015 is gone from Taager's catalogue), Oman 88 (22566 back). Seven look-alike pairs and one bundle picture looked at
    (`20261222270000`). All three stores: pictures 0, look-alikes 0, integrity 0.
30. **The slowdown of 11:42 UTC, cause**: a prepared copy stopped counting 10 minutes after it was built. When the Saudi rebuild was late, every visitor's
    request computed the whole store for itself (14 to 16 s of database time each at 1,100 products), which starved the rebuild. What made that first
    rebuild late is not proven.
31. **Fix in three migrations**: `20261222250000` (a late rebuild is answered from the copy, never by live computation, unless a store has no copy),
    `20261222280000` (the check of a held copy costs 10 ms instead of 0.3 to 3.9 s, costs and deals are computed once per rebuild), both applied before the restart;
    `20261222300000` (an unchanged store is rebuilt every 20 minutes instead of every 9) applied 15:59 UTC after the restart (item 34).
    All 69 database tests pass.
32. **The proof FAILED with the first migration alone and has not been repeated**: 14:36 UTC, live check of Saudi 2/4 (run 51082737415, cancelled), late
    state forced by `20261222260000`: more than 60 reads cancelled, the rebuild at its 2 minute limit (120.8 s). That led to `20261222280000`.
    `20261222290000` forces the same state again: apply it only during a live check, and only once the database is steady.
33. **The database did not stay up after that test (restarted by the owner at 15:55 UTC, item 34).** After that test it refused connections from about 14:42 to 15:03 UTC, worked for four minutes
    (all five stores rebuilt, Saudi in 56 s), and stopped answering again after 15:07 with 15 visitor reads in that minute and no live check. So the
    visitors' pile-up is not the whole story: the server itself runs out of something (processor, memory or disk allowance; the logs do not say which).
    While it is down pages open without products or with old copies.
34. **After the owner's restart (15:55 UTC)**: `20261222300000` applied 15:59. Three normal Saudi rebuilds watched, 1,104 products: 16:08 8.7 s, 16:27 8.6 s,
    16:46 8.1 s (about 20 s before the fixes). The other stores: UAE 1.4 s, Egypt 1.2 s, Iraq 2.2 to 2.5 s, Oman 0.9 to 1.0 s. No failed run, no cancelled
    or timed-out statement from 15:58 to 16:48. All five stores show products again (home page and one section each, 16:48).
35. **State at the end of session 19, for the next session**:
    - NOT PROVEN: that the store holds under a live check while a rebuild is late. The only such test failed, before `20261222280000`. The owner stopped
      all load tests for 22 Dec. `20261222290000` (the forced late state) is in the repository and NOT applied: never apply it as routine catch-up, only with
      the owner's yes.
    - NOT KNOWN: which allowance of the server ran out (processor, memory or disk). Ask the owner for the charts of Reports, Database, 14:30 to 15:55 UTC
      on 22 Dec, before any every-product live check or load test. A bigger server costs money: the owner's decision.
    - Until then no every-product live check while a rebuild is due (Saudi: every 19 minutes; `valid_until` in `public_snapshot` less 90 seconds), and none
      together with builds or migrations.
    - Seen, not checked: the page of Saudi cooler SA030302GW0002 says touch control and Taager's name says 4 litres; its photos show knobs and buttons and
      a box that says 6 litres.
