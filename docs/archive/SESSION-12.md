# Session 12 (10 Dec 2026): storefront audit, section pictures, set piece counts, four rule-breakers retired

Status words: VERIFIED LIVE (seen on the store or in the database), CI-PASSED, SOURCE-ONLY. Everything below is merged,
deployed and applied. The paid API stayed paused; no orders, no contact with Taager, no DNS or indexing change, no
spending, no branch deleted. The session stopped after one finished change because its context was long: the audit
below lists what the next session should take first.

## How the audit was done

- Live QA on all five stores (run 48619293256): **186 checks, 0 problems**; its screenshots were copied to the
  `qa-shots` branch (folder `s12-before`) and read page by page (home, section, offers, product, set, search, cart,
  checkout, assistant, order page, phone and desktop).
- Lighthouse of yawmiyati.shop (run 48523734190, 27 pages).
- Read-only SQL on `public_snapshot` (what visitors are shown) for products that break the standing rules.
- A session's shell cannot reach the store (CLAUDE.md §5.4 still holds). The cloud browser can open yawmiyati.shop,
  but each page costs a great deal of context: use the `qa-shots` branch instead.

## Pull request

| PR | What |
| --- | --- |
| #473 | Section pictures, set piece counts, migration `20261213100000_s12_retire_rule_breakers.sql` (applied with Staging SQL, run 48625841052) |

## What was found and changed (VERIFIED LIVE)

1. **The same photograph two and three times in the section strip.** The five sections added on 10 Dec (cleaning,
   appliances, grooming, tools, car) borrowed another section's photograph (`images.ts`), so the Saudi home strip, the
   "other sections" block of every section page and the search overlay showed one photo for home + appliances and one
   for cleaning + organize + tools. Now a section without its own photograph is pictured by its best-ranked product
   (`sectionPictures`, `sectionTileImage` in `sections.ts`; the picture comes with the page seed, no picture is used
   twice), and its page opens with a plain brand banner instead of a borrowed photo (`SECTION_OWN_PHOTO`).
   Test: `src/test/section-pictures.test.ts`.
2. **Sets that share a name.** Saudi has three sets called «ترتيب الخزانة» and two «روتين العناية بالبشرة»; on the
   offers page they looked like one set repeated at different prices. The set chip now says how many pieces the set has
   («طقم يومياتي · 3 قطع»).
3. **Four live products broke the standing rules** and were retired with `brain_retire_listing`:
   sa waist-and-thigh belt with massager (worn, sold by waist size), sa 3-piece set built on the same belt and a worn
   shoulder corrector, sa "hair growth" serum (medical claim in its name), ae FEG Plus spray "to limit hair loss".
   After the next snapshot none of the four is shown (0 of 4, read from `public_snapshot`).

## Numbers, before and after

| | Before | After |
| --- | --- | --- |
| Live QA, five stores | 186 checks, 0 problems | 186 checks, 0 problems (run 48626094114) |
| Unit tests | 1,198 pass | 1,203 pass |
| Section tiles on the Saudi home that share a picture with another tile | 7 of 10 (3 photographs) | 0 of 10 |
| Sets on the Saudi offers page that cannot be told apart by name | 5 | 0 (piece count on the chip) |
| Live products that break a standing rule (found by the title search) | 4 | 0 |
| Lighthouse performance, 27 pages (mobile) | average 95.9, lowest 77 | average 95.7, lowest 90 (run 48629567604) |
| Lighthouse accessibility / best practices | 100 / 100 on every page | 100 / 100 on every page |
| Lighthouse SEO | 66–69 (the pages are noindex on purpose) | the same |
| CLS above 0.1 | 2 pages (sa/offers 0.13, an Iraq product page 0.138) | 0 pages in this run (not fixed by code: see below) |

The price audit was not touched by this session (no price work); the nightly run remains its judge.

## What the audit found and this session did not fix (take these first)

1. **Layout shift on the offers page and on some product pages** (0.13 and 0.138 on 10 Dec morning, 0 in tonight's
   run). Not reproduced and not explained: the daily-offers rail is seeded, so something above it changes height on
   some loads. Needs a fixture run with the layout-shift trace.
2. **Product main pictures that are supplier posters** (Arabic text over the photo, for example the rug corner
   grippers in "new arrivals"). The page checker accepts them; a rule "main picture has no poster text" needs a look
   at each picture (session helpers can do it per wave).
3. **Set names that do not match the pieces**: «حمّام مرتّب» holds a soap dispenser and kitchen wipes.
4. **Home page products are not in the first HTML** (only the section counts and pictures are); they load in the
   browser. Deliberate on 7 Dec for speed, but at launch the home page should carry its first shelf for search engines.
5. **Sections still without their own photograph** (cleaning, appliances, grooming, tools, car): a product picture is
   honest but less handsome than a photograph. Five licensed photographs (Unsplash License, checked by eye) would
   finish it: add the key to `editorialRemote`, the id to `EDITORIAL_PHOTO_IDS`, the slug to `SECTION_OWN_PHOTO`.
6. Not audited this session for lack of room: the assistant's answers, /admin signed in, the information pages'
   wording line by line, the four smaller stores' product pages one by one.

## For the owner

- Three live products are borderline under "no fashion / no claims" and were left for the owner's word:
  ae smart watch A8 MAX with earphones (a watch is worn), ae V-shape face belt "to lift the lower face" (worn, a
  cosmetic claim), om workout board "to sculpt the abs" (wording only: can be reworded).
- Everything in `claude/update-2026-12-10-session-11.md` under "What you must do" still stands (Taager add all for
  Saudi, UAE, Oman; the three decisions).

## Lessons

- `gh auth status` says the token is invalid in a session, but `gh api` works: use `gh api` for PRs, merges and
  workflow dispatches.
- One live-QA run for all five stores takes about 17 minutes and runs the stores one after another.
- The "Workers Builds" check fails on every PR branch and passes on main: it is not a merge blocker.

---

# Session 12, part 2 (10 Dec 2026, late evening): first shelf in the first HTML, steadier offers page, set themes

A second sitting with the same prompt. It took items 1, 3 and 4 of the list above and stopped there (context long
again). Paid API paused; no orders, no Taager contact, no DNS or indexing change, no spending, no price touched.

## Pull requests

| PR | What |
| --- | --- |
| #475 | Home page's first shelf seeded by the server; `readDailyOffers` tells "no offers today" from "the read failed"; the offers page keeps the daily rail's room while the browser reads it; bathroom set theme excludes kitchen, car and floor pieces |
| #476 | The home loader makes no extra read for it and the shelf's photos load lazily (see "Lesson") |

## What was found and changed

1. **Cause of the layout jump on the offers page: found (CI-PASSED; live QA and Lighthouse clean).** The server reads
   the day's offers with a 1.5 s bound. When that read missed (cold copy), the page was sent without the gold rail and
   the browser inserted it at the top a moment later, pushing the whole page down (the 0.13 of 10 Dec morning). It was
   intermittent because it only happened on a missed read. Now (a) a read that worked is passed on even when the day
   has no offers (`seed.daily = null`), so the browser does not ask again; (b) when the read did miss, the offers page
   draws a placeholder of the rail's size (`data-daily-offers-loading`) until the offers arrive. A jump can now happen
   only when the server read fails **and** the day has fewer than four offers. The product-page jump (0.138 once, an
   Iraq page) was not reproduced; the product page already keeps room for its late parts. Not explained.
2. **Home page products are in the first HTML (CI-PASSED: `page-seed.test.tsx` renders it on the server).** The loader
   passes the first shelf's eight products (`seed.homePicks`, the same eight `HomeShelves` picks itself, from the
   catalogue read that already counts the sections). The rest of the home page still loads in the browser.
3. **Set theme rule.** «حمّام مرتّب» in Saudi held a soap dispenser and kitchen foam wipes («مناشف» matched). The
   bathroom theme now refuses kitchen, dish, car and floor pieces (`exclude` in `bundles.ts`, test in
   `sets-theme.test.ts`). The live set is flagged `set_piece_off_theme` and withdrawn by the nightly run
   (`learn/daily.ts`): SOURCE-ONLY until tonight's run; check `/sa/offers` tomorrow.
4. Audited by SQL: all 15 live sets in the five stores (only that one was off theme). Sets that share a name and nest
   (Saudi closet 2/3/4 pieces, skin care 2/3) are left: the chip states the piece count.

## Numbers

| | Before (end of part 1) | After |
| --- | --- | --- |
| Unit tests | 1,203 | 1,206 after #475, same count after #476 (one assertion added) |
| Live QA, five stores | 186 checks, 0 problems | 182 checks, 0 problems (runs 48644831318 and 48653691380; four fewer pages to check after part 1's retirements) |
| Lighthouse performance, 27 pages, phone | average 95.7, lowest 90 | average 95.9, lowest 90 (run 48651949139) |
| Home pages (sa / ae / om / eg / iq) | 96 / 95 / 93 / 96 / 97 | 95 / 95 / 92 / 94 / 96 |
| sa/offers | 94, LCP 2.6 s, CLS 0 | 97, LCP 1.5 s, CLS 0 |
| CLS above 0.1 | 0 pages | 0 pages (highest 0.004) |
| Accessibility / best practices | 100 / 100 | 100 / 100 |
| Products in the home page's first HTML | 0 | 8 |
| Live sets with a piece off theme | 1 of 15 | 1 until tonight's nightly run withdraws it |

## Lesson

- #475 first also seeded the day's offers on the home page and kept the shelf's first two photos eager. The five home
  pages then measured LCP +0.1 to +1.2 s (run 48648224840: sa 91, om 86). #476 removed both and the homes returned to
  their earlier numbers. **Do not add a server read to the home loader, and nothing under the opening picture loads
  eagerly.** Always compare the home pages page by page after a home change, not only the average.

## Still open (take these next, in this order)

1. Poster-style main pictures (needs a look at each picture: session helpers, one store at a time).
2. Five real photographs for cleaning, appliances, grooming, tools, car.
3. The assistant's answers, /admin signed in, information pages line by line, the four smaller stores' product pages.
4. Sets that share a name and nest inside each other: consider showing only the largest of a family.
5. The Saudi «للطفل ووالديه» set pairs a mother's bag with a bed mosquito tent: on theme by the rule, weak as a pair.
6. The once-seen product-page layout jump.

---

# Session 12, part 3 (11 Dec 2026, morning): the owner's answers, Iraq's return window, main pictures measured

A third sitting with the same prompt. It stopped after one finished, deployed and checked change set (context long).
Paid API paused; no orders, no Taager contact, no DNS or indexing change, no spending, no price touched.

## Pull requests and migrations

| PR | What |
| --- | --- |
| #478 | Owner's answers; the rules behind them (`fashionCheck`, `BANNED_WORDING`); Iraq's confirmed return window in the dictionary and `commerce-facts.ts`; two main pictures; `scripts/picture-sheets.sh` |
| #479 | The owner-answers migration's guard reads only the shown wording (its first run stopped on the page's internal removed-claims note and rolled back: nothing had changed) |

Migrations applied with Staging SQL: `20261213200000_s12_owner_answers.sql` (run 48721088076),
`20261213210000_s12_first_pictures_small_stores.sql` (run 48721198878).

## What was found and changed

1. **The bathroom set was withdrawn by the nightly run (VERIFIED LIVE by SQL).** `public_snapshot.store_offers`: 14 sets
   in the five stores, no «حمّام مرتّب».
2. **The owner's answers of 10 Dec night had not been applied** (part 2 still listed them as questions). Now
   (VERIFIED LIVE by SQL): ae smart watch A8 MAX and ae V-shape face belt retired (ae shows 50 products, was 52); the
   om workout board's title is «لوح تمارين متعدد للبطن والذراعين في البيت», and its page says «المبتدئين».
   Rules so it cannot repeat: a smart watch («ساعة ذكية», "smart watch") and a belt or corrector worn to shape the body
   or the face now fail `fashionCheck`; a page that promises to shape the body or the face («لنحت البطن», «شد الوجه»,
   «حرق الدهون», «تحديد خط الفك») fails the language rule. SQL scan of all live pages after the change: 0 such claims.
3. **Iraq's return window was confirmed in /admin (14 days, defective or different product) but no shopper page said
   so**: only `/api/store-facts/iq.json` (the assistant) read it. The pages read the dictionary. It is now in
   `customer-service-copy.ts` (sentence and the home card) and `commerce-facts.ts` (CI-PASSED; deployed).
4. **Main pictures that carry text, measured for the first time** (the picture verdict of each page's first picture):
   169 of 816 live products (sa 148 of 627, ae 6, eg 7, om 6, iq 2). 126 of them have no clean photograph at all in
   the supplier's set, so nothing can replace them. In the four smaller stores the 7 that do have one were looked at
   picture by picture: 2 swapped (eg 5-in-1 kitchen tool, om luqaimat maker; order pinned), 5 left (the clean ones
   are close-ups). Saudi's 36 candidates were not looked at.
5. **New finding, not fixed: the home page can jump on a day with daily offers.** Lighthouse run 48722539807: `/eg`
   CLS 0.161, the shifting element is `section#collection`. Cause: `DailyOffersSection` on the home page
   (`MarketPreview.tsx`, above `#collection`) keeps no room while the browser reads `/api/public/daily`; when the day
   has enough offers the rail is inserted and pushes the first shelf down. Part 2 fixed this on the offers page only
   (`lead`). It shows only on days when a store has daily offers, which is why last night's run was clean.
6. Scans with no finding: feminine address in live pages (0 in ae, om, eg, iq; 1 regex hit in sa, not opened); pages
   without pictures (0); pages with fewer than 3 questions (0).
7. Decided, not a defect: sets that share a name and nest (Saudi closet 2/3/4, skin care 2/3/4) stay; the chip states
   the piece count and hiding the smaller ones would remove a cheaper choice.

## Numbers

| | Before (end of part 2) | After |
| --- | --- | --- |
| Unit tests | 1,206 | 1,206 (assertions added to existing tests) |
| Live QA, five stores | 182 checks, 0 problems | 184 checks, 0 problems (run 48723606595) |
| Lighthouse performance, 27 pages, phone | average 95.9, lowest 90 | average 97.3, lowest 89 (the country chooser, one run) (run 48722539807) |
| Home pages (sa / ae / om / eg / iq) | 95 / 95 / 92 / 94 / 96 | 93 / 99 / 94 / 91 / 97 |
| CLS above 0.1 | 0 pages | 1 page (`/eg` 0.161, item 5) |
| Accessibility / best practices | 100 / 100 | 100 / 100 |
| Live products breaking a standing rule | 2 (awaiting the owner) | 0 |
| Live pages with a body-shaping claim | 2 | 0 |
| Main pictures that carry text | not measured | 169 of 816 before, 167 of 814 after |
| Stores whose pages state a return window | 4 of 5 | 5 of 5 |

## Lessons

- "Staging storefront QA (live)" checks Saudi only unless started with `inputs[markets]=sa,ae,om,eg,iq`.
- A guard inside a migration must test the shown fields, not the whole content: the content also holds the writer's
  internal notes (`removed_claims`).
- Supplier pictures are at `https://media.taager.com/<id>` and can be read from a session's shell.
  `scripts/picture-sheets.sh` turns a list of `<name> <id> <id> …` into numbered contact sheets.
- The Supabase connector's read-only SQL returns into the context: keep result sets small.

## Still open (take these next, in this order)

1. **Home page jump on days with daily offers** (item 5). Do not add a server read to the home loader (part 2's
   lesson). Options: keep the rail's room only when the Worker already knows the store has offers today (a value
   remembered in memory by the `/api/public/daily` proxy and passed in the seed), or place the rail under the first
   shelf on the home page.
2. Saudi main pictures: the 36 text-led products that also hold a clean photograph. List them with the query in the
   migration `20261213210000` comment's spirit (first picture's verdict is `text`, a `clean` verdict exists), make
   sheets with `scripts/picture-sheets.sh`, swap and pin.
3. Five real photographs for cleaning, appliances, grooming, tools, car.
4. The assistant's answers, /admin signed in, information pages line by line, the four smaller stores' product pages.
5. The Saudi «للطفل ووالديه» set (a mother's bag with a bed mosquito tent); the once-seen product-page jump.
6. Egypt's return sentence promises a return or exchange within 14 days for any product; Taager's own sentence for
   Egypt speaks of a defect. Left as written (the owner's word is needed).
