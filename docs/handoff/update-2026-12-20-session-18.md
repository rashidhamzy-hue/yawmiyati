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
2. Duet: the priced-up file `docs/handoff/market-check-priced-up-2026-12-20.md` (UAE: 7653, 11868, 5840, 12216).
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
  - `docs/handoff/market-check-priced-up-oman-2026-12-20.md` says so.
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
4. Duet: `docs/handoff/market-check-priced-up-oman-2026-12-20.md` (49 Oman products, background 1.30x check).

### Follow-ups found
- Photo names with an uppercase extension (`.PNG`) cannot be served: the storefront (`product-media.ts`) and the
  snapshot SQL accept only lowercase. Only 11665 was affected, and it is fixed by using another photo.
- `selection.ts` reads tyre words as vehicle parts, so it drops tyre-care and tyre-pump car accessories that rule 3
  opened (11542, 11596, 11605, 15738, 16575, 17506).

## Still blocking launch
Unchanged: the G1 test order, proof of Taager's quantity prices and delivery fee, a WhatsApp number, then the owner's
ordering and indexing switches.
