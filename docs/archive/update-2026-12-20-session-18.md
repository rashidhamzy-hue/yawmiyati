# Update 20 Dec 2026, session 18 (fill week, day 1 and the owner's continued day)

## What changed
- Owner's fill-week rules (20 Dec) recorded in CLAUDE.md and SESSION-18.md (PR #612). Priced up means more than 40%
  over Taager's minimum (owner's choice); `price_check_pct` 40 already enforces it, so the database guard is unchanged.
- **UAE, steps 1-5 done.**
  - Step 1: run a98ed111's 13 held pages published; 7653 (1.44x) to Duet.
  - Step 2: 9 hidden products with a picture pass back on sale; 11868 (2.48x) to Duet.
  - Step 3: 61 products left out for their picture re-judged under rule 2 (50 judged at full size): 29 passed. Six
    hidden listings were restored, 12 new pages shown (run 3968da37). 5840 and 12216 (priced up) went to Duet;
    9350 and 14459 were refused when their pages were written.
  - Step 4: the brain and the storefront opened power tools, gaming gear and dash cams (PR #615). Consoles,
    smartwatches, car parts and CCTV stay closed. The car section, power tools, dash cams and gaming gear never appear on
    the home page, its daily-offers band or curated shelves. Six products from the opened categories were shown (run
    1c4caad0): a car back-seat air mattress, a windscreen sunshade, a 4-in-1 car charger, a cooling seat cushion, a seat
    and upholstery foam cleaner, and a mirror dash cam.
  - Step 5: all checks are 0 (twins, unapproved pictures, integrity, price proof). The live QA checked every UAE product
    page: 121 pages, 0 problems.
- One UAE set (two pieces, one hidden for good) was withdrawn.

## Tested
- PR #615: build, 1275 unit tests (search relevance included) and the `responsive` check all passed. After the deploy:
  - Lighthouse: UAE home 98, accessibility 100.
  - Shopping probe: green.
  - Five-store QA: 184 pages, 1 problem. Three slow first database reads in Iraq; every repeat read was fresh.

## Shown per store (end of day)
Saudi 393 · UAE 69 (+23 after "Taager add all") · Oman 50 · Egypt 56 · Iraq 133.

## What the owner must do
1. Run **"Taager add all" for UAE**. 23 new products wait for it on the order-site check.
2. Duet: the priced-up file `docs/archive/market-check-priced-up-2026-12-20.md` (UAE: 7653, 11868, 5840, 12216).
3. Decide whether the nightly "dearer than market" hide (15% over the cheapest shop) should follow the fill week's
   1.30x. Today it still hides at 15%.

## Continued the same day: UAE Duet verdicts, then Oman

### UAE: Duet's verdicts applied (PR #627)
- Fails retired as "dearer than market": 18417, 19449, 22836, 14495, 20068, 22064, 7183.
- Passes rechecked at our shown price + AED 19 against 1.30x the shop price + delivery (Duet had used Taager's
  minimum). Now failing, so retired: 5574, 5852, 11885, 12217, 14016, 15981. None could be lowered without going under
  the floor or a 15% margin.
- Priced up: 7653 and 5840 published; 11868 retired; 12216 never published.
- Also:
  - 22762 retired as the twin of 22842 (same Saachi NL-COF-7055).
  - 6512 retired (ReLYbo brand name on the body).
  - 19486 hidden (its photo shows a shower head).
  - No page in any store says Botox, بوتوكس or "without needles".
- UAE checks are all 0. Live QA, every product: 129 checks, 0 problems.

### Oman: steps 1-5 done (PRs #628-#631)
- **Steps 1-2:** 12 held pages published and 6 hidden products restored, each with its approved photo leading.
- **Step 3:** 48 products re-judged under rule 2; 29 pass.
  - 11 hidden listings back on sale.
  - 16 new pages built (21291 left out as a twin).
- **Step 4:** opened categories (car accessories, power tools, dash cams).
  - 6 new pages, among them a car polisher, a foam wash gun, a mirror dash cam, a mini chainsaw, an air blower and a
    hair-colour shampoo.
  - The build's own rules left out 6 tyre or wheel products (`not_for_audience:vehicle_parts`) or brand products
    (`off_brand`).
- **Priced up:** none in Oman (every price is 1.03-1.16x Taager's minimum).
  - `docs/archive/market-check-priced-up-oman-2026-12-20.md` says so.
  - It also lists the 49 products published or restored today, for Duet's background 1.30x check.
- **Step 5:**
  - Picture check: 0 unapproved. Integrity: 0. Price proof: 0.
  - Look-alikes: 7 pairs matched on title words; all are different products, recorded (twins now 0).
  - One set withdrawn: its piece 21331 is not shown.
- **Fixed:** 11665's judged photo is named `.PNG`, which the storefront cannot serve. Its one lowercase Taager photo
  now leads.
- Oman live QA, every product (run 50614291332): 149 checks, 0 problems; the sitemap lists 74 of 74.
- Not shown although unpaused:
  - 10 whose Taager stock reading is older than 72 hours: 21765, 18824, 11637, 18822, 17507, 21331, 16956, 15984,
    21383, 22170.
  - 3 out of stock at Taager.
  - 12794 (a bundle with under 10 in stock).

### Shown per store now (on the store / unpaused)
Saudi 366 / 393 · UAE 65 / 72 · Oman 74 / 88 · Egypt 47 / 56 · Iraq 114 / 133.

### What the owner must do now
1. **"Taager add all" for Oman.**
   - 12 products wait on the order-site check: 18988, 21251, 21256, 17026, 11546, 21289, 21288, 11533, 19353, 16574,
     19391, 11401.
   - The 20 products published this afternoon are on sale but not yet checked against the order site.
2. Then **a Taager "sync" for Oman**: 10 products are held back only because their stock reading is over 72 hours old.
3. **"Taager add all" for UAE** once more: 22842, 22840, 22791, 7653, 19491 and 5840 are still missing from the UAE
   order site.
4. Duet: `docs/archive/market-check-priced-up-oman-2026-12-20.md` (49 Oman products, background 1.30x check).

### Follow-ups found
- Photo names with an uppercase extension (`.PNG`) cannot be served: the storefront (`product-media.ts`) and the
  snapshot SQL accept only lowercase. Only 11665 was affected, and it is fixed by using another photo.
- `selection.ts` reads tyre words as vehicle parts, so it drops tyre-care and tyre-pump car accessories that rule 3
  opened (11542, 11596, 11605, 15738, 16575, 17506).

## Iraq, steps 1-5 (20 Dec 2026, afternoon)

### What changed
- **Step 1**: 31 of session 17's held pages published (run fdf7930a), each with its approved photo first. Prices
  1.00-1.24x Taager's minimum. The two pages without price research (12425, 20748) were never built, so there is no shop
  price to check. Not published: 14216 (another shop's watermark), 10713 (photo claims it "stimulates blood
  circulation"), 10806 (same mirror phone holder as 22191).
- **Steps 2-3**: 115 products re-judged under picture rule 2 by 4 helpers; I looked at every pass on contact sheets:
  85 pass.
  - 10 hidden listings are back on sale.
  - 70 published from build cefc0325 (66 pages reused, 6 new).
  - Overruled:
    - 15171 Skyworth and 17031 Intex prints that Taager does not name;
    - 15503 action camera;
    - 18799 The Pink Stuff, a famous brand.
  - Refused by the writer: 13608 and 15685 (the data does not say what arrives).
  - 10790 is the same folding fan Iraq already sells; it stays out.
  - 10315 (children's camera) stays hidden: cameras stay out.
- **Priced up**: 20523 (juice dispenser, 1.41x the minimum) is **not published**; it waits for Duet.
- **Step 4** (opened categories, build d2849039): 31 candidates.
  - The build kept 19 (it reads tyre words as vehicle parts and drops "off-brand" kits); all priced 1.01-1.17x.
  - Back on sale with a rule-2 photo: saw 10311, gas soldering pen 12588, screwdriver 12957, foam wash gun 13340,
    soldering iron 13622, drill-to-saw adapter 13912, car 5-in-1 15204, welding gun 15574, headlight spray 20860.
  - Hidden: 14011 (its photo shows four boxes), 22029 (no photo of both pieces).
  - **Not published, for the owner's eye**: 12548 drill and 13859 grinder, teal and black and sold by Taager as
    "Japanese": possible Makita look-alikes. No gaming gear in Iraq's catalogue.
- **Step 5**: 3 title look-alike pairs looked at and recorded as different (`20261220154500_s18_iq_twins.sql`).
- Migrations: `20261220133000_s18_iq_step1_pictures.sql`, `20261220141500_s18_iq_rejudge_restore.sql`,
  `20261220150000_s18_iq_step3_pictures.sql`, `20261220153000_s18_iq_step4_pictures.sql`,
  `20261220154500_s18_iq_twins.sql`; reruns for Oman and UAE after the owner's add all.

### Checks (Iraq)
- Picture check 0 unapproved, integrity 0, look-alike pairs 0 after the verdicts.
- Price proof (`scripts/integrity-prices.sql`): Iraq has 6 quantity offers whose 3-piece price is the same per piece
  as the 2-piece price (made by the nightly offer builder, not today's work: honest, but not a better deal). Egypt 2
  (margin above 50%, known since 11 Dec), Saudi 4 sets that hold a piece not shown.
- Live QA every product (run 50627997071): 375 checks, 0 problems; the sitemap lists 187 of 187.

### Shown per store now (on the store / unpaused)
Saudi 366 / 393 · UAE 65 / 72 · Oman 84 / 92 · Egypt 47 / 56 · **Iraq 187 / 225** (was 114 / 133 this morning).
Iraq: 36 unpaused products are not shown only because their Taager stock reading is over 72 hours old.

### What the owner must do now
1. **"Taager add all" for Iraq**: 79 products published this afternoon, plus 28 already waiting on the order-site check.
2. Then **a Taager "sync" for Iraq** (36 stale stock readings).
3. Oman: 8 still on the order-site check (19016, 21289, 21288, 15984, 16573, 19391, 22566, 21106) and UAE 6 (22842,
   22840, 22791, 7653, 19491, 5840): left to the nightly run as you said, or one more "add all" if you like.
4. Duet: `docs/archive/market-check-priced-up-iraq-2026-12-20.md` (20523 priced up; 119 products for the 1.30x check).
5. Your call: are the teal "Japanese" drill 12548 and grinder 13859 Makita look-alikes? I left them out.

### Next
Egypt (steps 1-5), then Saudi. Egypt's one page built without price research (run 5685d643) gets its shop-price check.

## Egypt (evening, steps 1-5)

- **Step 1**: session 17's two held builds: 28 published (13 with their main picture, 5 studio pictures, 10 Taager
  leads). Not published: 21783 (medicinal), 13787, 547 (no servable photo) and 27 priced more than 1.40x the minimum.
- **Step 2**: 8 hidden products back with a rule-2 photo; 8 stay hidden (cropped, props not included, water guns).
- **Steps 3-4**: 69 picture fails of session 17 judged again (45 pass) and 30 picks from the opened categories, in one
  build (74f3e1fd). 34 new pages by 4 helpers; 6 refused (two car parts, a brand look-alike drill, three with no honest
  data). 38 published, 33 of them on sale after their pictures were pinned (`20261220190000_s18_eg_step3_pins.sql`);
  5 stay hidden for their picture; 21 more priced up held for Duet; 13367 left out as the same drill as 11828.
- **Step 5**: look-alike pairs recorded (`20261220173000_s18_eg_twins.sql`, `20261220193000_s18_eg_twins2.sql`):
  0 left. Picture check 0 unapproved, integrity 0. Live QA every product (run 50664381114): 175 checks, 0 problems;
  sitemap 87 of 87. The rerun's price audit passed; its only failed step is the order site (55 missing).
- Pages built without price research (research skipped in 74f3e1fd and 5685d643): all are on the Duet list below, so
  Duet's 1.30x check is their shop-price check.

### Shown per store now (on the store / unpaused)
Saudi 366 / 393 · UAE 65 / 72 · Oman 84 / 92 · **Egypt 87 / 102** (was 47 / 56) · Iraq 196 / 235.

### What the owner must do now (Egypt)
1. **"Taager add all" for Egypt**: the order-site check lists 55 products the store needs that the Egypt connector
   site does not have. Egypt products not yet on the site stay on the store but cannot be ordered until then.
2. Duet: `docs/archive/market-check-priced-up-egypt-2026-12-20.md`: 48 priced up (not on sale until they pass) and 69
   on sale for the 1.30x background check.
3. Your call: 20711, gel insoles for shoes, is it fashion? It is held as priced up either way.

### Next
Saudi (steps 1-5) tomorrow morning.

## Still blocking launch
Unchanged: the G1 test order, proof of Taager's quantity prices and delivery fee, a WhatsApp number, then the owner's
ordering and indexing switches.
