# Session 34 (30 December 2026): the new look of the store, ready for a new name

Read `CLAUDE.md` first, then `LOOK.md` (the guide to the look). **Look only.** Nothing was changed in the database, the server
functions, `/admin`, prices, offers, stock, or in how an order is checked or sent. Ordering, indexing, ads, posts and paid AI
are still off. No contact with Taager. Session 33 (the order path) ran beside this one.

## 1. What a shopper sees now

| | What | Where |
|---|---|---|
| 1 | One design system: raspberry, emerald, rose, gold, cream and navy as tokens; two self-hosted font families; one set of buttons; nothing under 12 px | `src/styles.css`, `LOOK.md` section 1 |
| 2 | The frame: a thin striped awning under the top bar, the written name in navy, the guide's round portrait on the help button and in the phone's bottom bar | `StoreChrome.tsx` |
| 3 | Home, about 5.5 phone screens: greeting · today's offers · sections as tiles · four promises (two by two on a phone) · first shelf · pairs with a reason · the collection · how to order · questions | `MarketPreview.tsx`, `HomeParts.tsx` |
| 4 | Product page: the order button first; every photo in the same frame on the same background; "few pieces left" only when the stock answer says so | `ReleasedProductPage.tsx`, `ProductTile.tsx` |
| 5 | Pairs only with a reason a shopper would name; the pairs left out are listed for the offers' owner | `pair-reason.ts`, `LOOK-PAIRS.md` |
| 6 | Section page: one low band with name and count; the first row of products is on the first phone screen; other sections as tiles at the end. Offers and sets under the same awning | `StoreCategoryPage.tsx`, `StoreOffersPage.tsx` |
| 7 | The guide in her moments: welcome, no result, empty cart, order received, a problem, not found, how to order, help button and chat header | `LOOK.md` section 3 |
| 8 | Cart, order form, thank-you: one strong button a screen, facts on a soft emerald box, suggestions as outline buttons. No rule of the form or the sending was touched | `ShopCartPage.tsx`, `CodCheckoutForm.tsx`, `StoreCommerceGuard.tsx` |
| 9 | Info pages, About, error pages, loading and empty states in the same system | `PageParts.tsx`, `CatalogUnavailable.tsx` |
| 10 | Ramadan look: prepared, **OFF** (`RAMADAN_LOOK=false`), by each store's calendar | `ramadan-look.ts` |
| 11 | Small movements only on a touch (press, sheet, gallery); nothing moves by itself; reduced motion is respected | `src/styles.css` |

Words: in Saudi Arabia no old price, no percent and no word for a saving, the cart included (`saysSaving`). The pages and the
helper no longer say "we call you": «تتلقّى اتصالًا لتأكيده» (standard) and the same thought in each dialect.
The home page's server read now also says whether today has offers, so their room is kept only on a day that has them.

## 2. What waits for the name

Nothing in this work holds a name: no picture, no file name, no text. When the name comes:

1. The rename itself: `bun scripts/check-brand.ts --rename`, then `--write` (`BRAND-RENAME.md`); proven on every pull request by
   the CI job `brand-rename`.
2. A drawn logo, if there is one: put the SVG in `public/` and write it into `logo` in `_shared/brand.ts` (`wide`, `stacked`,
   `symbol`, each with its own width and height). Until then the written name stands in all three places.
3. The guide's name: `guideName` in the same file. With a name her greeting says it; without one she speaks without a name.
4. The app icons and the favicon (`assets` in the same file) still show today's first letter: replace the six files
   (`BRAND-RENAME.md`, step 2).

## 3. What was tested

| Proof | Result | Where |
|---|---|---|
| Unit tests | all pass (CI job `verify`) | `bun run test` |
| Colours only as tokens, right-to-left, contrast, dictionaries, the name in one place | pass; 54 colour pairs AA; 5 stores × 1113 strings | `style-census.mjs`, `check-rtl.mjs`, `contrast.cjs`, `check-market-dictionaries.ts`, `check-brand.ts` |
| Speed, main against this branch, three runs a page | Saudi, UAE, Egypt, Iraq home and a section page: 98 to 99 on both; the largest picture at 2.05 to 2.15 s against 1.98 to 2.13 s | workflow "Lighthouse compare (main vs branch)", run 52832900989 |
| Inside TikTok, Snapchat and Instagram | 1008 checks, 0 problems | `scripts/in-app-walk.cjs`, local shop with `fixtures-cases` and ordering on |
| Rename proof, domain move, search check | CI job `brand-rename` on the pull request | [941](https://github.com/rashidhamzy-hue/yawmiyati/pull/941) |
| Responsive check, five stores at five widths | passes with the home page's new order | `scripts/browser-qa.cjs`, CI job `responsive` |
| The helper after the wording change | 315 talks: 0 untrue, 0 unsafe, 0 not solved | `scripts/support-eval.ts` |
| Ramadan look | off; and switched on in the test: the day before, the first day, the last day and the day after, by each store's clock | `src/test/ramadan-look.test.tsx` |
| Logo places | a plain shape in each place: drawn with its own size, the written name gone; empty: the written name | `src/test/brand-logo.test.tsx` |
| Search check (the last run before the merge) | 718 pages in five stores, 0 problems | `scripts/search-check.mjs` |
| Live QA after the deploy, five stores, 390 and 1280 px | 172 pages, 0 with problems; the owner page signed out: 0 problems | workflow "Staging storefront QA (live)", run 52844101232 |
| Lighthouse on the live stores after the deploy, 26 pages, four runs | home, section, product, cart, offers, set and info pages of the five stores: 94 to 100, nearly all 96 or more; layout shift 0 (0.001 at most). The search page: 86, 84, 86, 92 (section 3a) | workflow "Lighthouse staging audit", runs 52846256758, 52847590479, 52850296259, 52851509368 |
| Edge cases: a very long name, sold out, one picture, colours, a quantity price, a product that is gone, a set, text at 150% | no sideways scroll, nothing cut | `look-final/`, the list in its README |
| Pictures of every page type | 237 pictures at 360, 390 and 1280 px, no sideways scroll on any | branch `qa-shots`, folder `look-final/` |

### 3a. The search page on the live store: slower tonight, and not through the look

Before the merge the live search page scored 94 to 98 in five runs; after it 84 to 92 in four. What was found:

- In those four runs the **server's answer** for `/sa/search?q=` took 4.6, 2.3, 9.5 and 3.8 seconds (2.0 in the last run before
  the merge), and that wait is what the score loses (speed index 4 to 14 s). Asked directly afterwards, the same address
  answered in 0.2 to 1.6 seconds: the time is the search read on the server, which varies with what else the database is doing
  (the live QA and four audits ran back to back, beside the other session's work).
- Nothing on that path changed here: not the route, not its loader, not a server file (`git diff a72c32f c4e47cd` on them is empty).
- The version from just before the merge and the new one, built side by side with the same data, measure the same on the
  search page (99 and 97 to 99, the same blocking tasks).

So this is left as it is and handed on: **the search page's server read is the slow part** (it is not kept at the edge as the
other pages are). It belongs to the session that owns the server reads. The audit's summary now prints, for any page that
blocks for more than 100 ms, the tasks, their files and the main thread's time (`scripts/lighthouse-summary.mjs`), so the
next run names its cause.

Two lessons from the speed runs, both now rules in `LOOK.md` section 7: the first big picture must be asked for in the size a
phone really draws, and room may be kept only for a part the server knows will come.

## 4. Checks that changed with the look

- The search check found two real faults of the first version, both repaired: the home page told a search engine five questions
  and showed three (`homeQuestions` in `editorial-schema.ts` is now the one list), and a set with a theme of its own lost its
  card on the offers page, so its page had no link (`isPair`: only the store's rule-made pairs need a reason).
- `scripts/preview-catalog-qa.cjs`: the section a shopper is in is no longer among the section tiles.
- One step of the job `responsive` failed once and passed on the re-run with no change: `scripts/taager-sync-qa.cjs`, the case
  "new arrivals, by the more button" (the owner's Taager button, untouched here). For the session that owns it: it depends on timing.
- `scripts/browser-qa.cjs`: the home page's column is now offers · sections · promises · first shelf (it asserted the first
  shelf first); sections are pictured by the store's own drawings.
- `scripts/design-qa.cjs`: the sentence looked for twice on a page is now «اتصال لتأكيد طلبك».
- Tests that fixed the old home order, the section page's second heading or a photograph in the empty cart follow the new look;
  each change says why beside it.

## 5. What I would still improve

1. **Product photos.** Many of Taager's photos carry busy backgrounds; the one frame makes them even, not good. The picture
   ladder (`PICTURES-FOR-GOOD.md`) is the real answer.
1a. **The search page's server answer** (section 3a): audit it again on a quiet database; if it stays over 2 seconds, keep
   the first page of results at the edge like a section page.
2. **The offers page in Saudi Arabia is long** (59 pairs): a "show more" after the first twelve would make it lighter. It
   belongs to the offers' owner.
3. **Share pictures** (the card a link shows in a chat) still use a photograph, not the souq picture: best done with the new
   name, so the card is made once.
4. **Three guide faces and three poses are placed nowhere yet** (`laughing`, `surprised`, `wink`; `thinking`, `phone`,
   `delivery` are not even placed): the delivery pose fits order tracking when that is built.
5. **The helper's older status sentences** (an order already called about) still speak as "we"; they describe a call that
   happened and were left for the session that owns support.

## 6. What the owner must do

Nothing to open or check. Decisions that are the owner's, when wanted: switching the Ramadan look on (`RAMADAN_LOOK`), and
giving the name, a logo and the guide's name (section 2).
