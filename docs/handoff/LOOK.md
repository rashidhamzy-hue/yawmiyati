# The look of the store (30 December 2026, session D)

One brand on every page: a friendly souq with a striped awning, a guide who greets and helps, product photos on one calm
background, and one strong button on each screen. This file is the map: where each part lives, what may be changed, and what
must stay. The weak points it answers are in `LOOK-WALK.md`; the pairs that pages do not show are in `LOOK-PAIRS.md`.

**The name is not part of the look.** No picture, file name or text of this work holds a name. The written name, the logo
places and the guide's name all come from `supabase/functions/_shared/brand.ts` (see "The frame" below and `BRAND-RENAME.md`).

## 1. The system

| Part | Where | Rule |
|---|---|---|
| Colours | `src/styles.css` (`:root`), mirrored in `brand.ts` `colours` | Raspberry = `--primary` (buttons, links), emerald = `--emerald` / `--success` (confirmations, free delivery), rose = `--rose`, gold = `--gold` / `--sale` (offers), cream = `--background`, navy = `--foreground` and `--wordmark`. Only tokens in components: `node scripts/style-census.mjs --check`; pairs measured by `node scripts/contrast.cjs` (54 pairs, AA) |
| Fonts | two self-hosted families: the heading font (`src/fonts/heading-arabic.woff2`, licence beside it) and Readex Pro for text (since 1 Jan 2027 its digits and its English letters are files of their own in `src/fonts`, the same drawing, 31 KB down to 10 or 19); both announced in `__root.tsx` | No third family. Sizes only from the scale; nothing under 12 px (`--text-2xs` is 12 px) |
| Type and spacing classes | `ym-h1`, `ym-h2`, `ym-h3`, `ym-body`, `ym-eyebrow`, `ym-price`, `ym-section`, `ym-card`, `ym-chip*` | The home page uses one rhythm: `.ym-home` and `--home-gap` |
| Buttons | `btn-primary`, `btn-outline`, `btn-quiet`, `btn-link`, `btn-icon`, `btn-compact`, `btn-danger` | **One `btn-primary` on a screen**: the order step. Everything else beside it is outline or quiet (cart suggestions, "add the set", retry) |
| The awning | `ym-awning` (CSS only, no picture) | It belongs to the frame: one thin strip under the top bar, and on the offers stall. No pointed arches, lanterns, stars or crescents outside Ramadan |
| Product photos | `ym-photo` (`--photo-ground`) in `ProductTile.tsx`, pair rows and the cart | Every photo the same square on the same background, whole product visible (`object-contain`) |
| Movement | press on buttons (`:active`), the sheet of the helper, the gallery | Nothing moves by itself; `prefers-reduced-motion` switches every transition off (`styles.css`, end of file) |

## 2. The frame

- Header, search, menu, bottom bar, footer, country choice: `StoreChrome.tsx`, `StoreChooser.tsx`.
- **Logo places** (`brand.ts` → `logo`): `wide` (header, footer), `stacked` (store chooser), `symbol` (header under 360 px). All
  three hold the owner's drawings since 31 Dec 2026 (`public/logo/`). To change one: put an SVG in `public/`, write its
  address and its own width and height in `brand.ts`. `BrandLogo.tsx` draws it at a fixed height; an empty place falls back to
  `wide`, then to the written name. Tested with a plain shape in `src/test/brand-logo.test.tsx`.
- The bottom bar's help button and the floating help button show the guide's portrait (`help-button`), round and large enough
  to recognise.

- **Decoration never touches text (owner, 31 Dec 2026)**, on any day and in any store: the awning over today's offers is cut under its scallops and the words begin below it
  (`--awning-room`); the hero's picture is drawn wide enough from 640 px that its stall, balloons and gifts stay clear of the words. Both are measured in `brand-logo.test.tsx`.

## 3. The guide

She is "the guide" in code and file names. She speaks in the first person, is called «هنا» since 31 Dec 2026 and is the helper herself (`brand.ts` → `guideName`, the same as `assistant`; a
name tag beside her picture shows that «هنا» is a name: `GuideMoment.tsx`), and every greeting says she is an AI helper (`guideHello` in `page-copy.ts`).
She appears only in these moments, never on every screen, never over a button:

| Moment | Picture place | Where |
|---|---|---|
| Welcome on the home page | inside the picture itself: `home-hero` (no separate figure since 1 Jan 2027; Ramadan and Eid keep `guide-ramadan`) | `HomeParts.tsx` `HomeHero` |
| A new talk in the helper's window | `helper-greeting` | `ShoppingAssistant.tsx` |
| No search result, empty section | `no-result` | `PageParts.tsx` `EmptyState` |
| Empty cart | `empty-cart` | `StoreCommerceGuard.tsx` |
| Order received (thank-you, order lookup) | `order-received` | `StoreCommerceGuard.tsx` |
| A problem (the store cannot be read, a set is gone) | `guide-sorry` | `CatalogUnavailable.tsx`, `StoreOffersPage.tsx` |
| Page not found | `not-found` | `EmptyState` |
| How to order | `step-1` … `step-4` | `HomeParts.tsx` `OrderSteps` |
| Help button, chat header (smiling; thinking while an answer is on its way) | `help-button`, `guide-face-happy`, `guide-face-thinking` | `ShoppingAssistant.tsx`, `StoreChrome.tsx` |
| Order status, once the order is confirmed, on its way or delivered | `guide-delivery` | `StoreCommerceGuard.tsx` |
| "How to order" on the home page | `guide-phone` | `OrderSteps.tsx` |
| The helper looks for an answer | `guide-thinking` | `ShoppingAssistant.tsx` |
| Ramadan and Eid (off) | `guide-ramadan`, `home-hero-ramadan` | see section 6 |

Phones get a smaller file: every place has several widths and a `sizes` that says how large it is really drawn.
All pictures were given by the owner and are placed as they are (`python3 scripts/place-picture.py`, `PICTURE-PLACES.md`):
never redraw, generate or change them.

## 4. The pages

| Page | What the look does | Where |
|---|---|---|
| Home (at most six phone screens) | greeting · today's offers (room kept from the start) · sections as tiles · four promises, two by two on a phone · first shelf · pairs with a reason · the collection · how to order · questions | `MarketPreview.tsx`, `HomeParts.tsx`, `DailyOffers.tsx` |
| Section | one low band with the name, the count beside it and one sentence; products start on the first phone screen; other sections as tiles at the end | `StoreCategoryPage.tsx`, `ApprovedCategoryProductGrid.tsx` |
| Product | gallery, name, price, the order button first; "few pieces left" only when the stock answer says so (`nearlyOut`) | `ReleasedProductPage.tsx`, `BuyBox.tsx`, `MatchingProducts.tsx` |
| Pairs | shown only with a reason a shopper would name (`pair-reason.ts`); a two-part set without a reason stays reachable as a text link on the offers page | `HomeParts.tsx`, `StoreOffersPage.tsx` |
| Offers, sets, today's offers | the stall under the awning; in Saudi Arabia no old price, no percent, no word for a saving (`saysSaving`) | `StoreOffersPage.tsx`, `DailyOffers.tsx` |
| Cart, order form, thank-you | look only: facts on a soft emerald box, suggestions as outline buttons, the guide on a soft panel; no rule of the form or the sending was touched | `ShopCartPage.tsx`, `CodCheckoutForm.tsx`, `StoreCommerceGuard.tsx` |
| Info, About, errors, loading | the same headings, cards and empty states | `PageParts.tsx` |

## 5. Words

Everything said must be true. Not allowed anywhere: "cheapest", invented numbers or reviews, "most ordered" without real
orders, "we call you" (say «اتصال لتأكيد طلبك قبل الشحن»: the pages and the helper's answers now say «تتلقّى اتصالًا لتأكيده»),
"compared with other shops" without a dated check, "answers at any hour". Every customer word is in the dictionaries
(`src/lib/store/*-copy.ts`); `bun scripts/check-market-dictionaries.ts` must pass.

## 6. Ramadan look (prepared, OFF)

`src/lib/store/ramadan-look.ts`: one switch, `RAMADAN_LOOK=false`. Switched on, the home page's greeting changes its picture,
the guide's pose and one sentence during Ramadan and Eid al-Fitr of the store's own calendar (`calendar_dates`, each store's
clock); the day before and the day after show the ordinary look. `src/test/ramadan-look.test.tsx` checks the day before, the
first day, the last day and the day after. Nothing else of the store names Ramadan before its first day (`calendar.test.ts`).
Switching it on is the owner's decision.

## 7. Speed and proofs

- The home page's largest picture is asked for in the size a phone really shows (`HOME_HERO_SIZES`); a section page's first
  two tiles lead. A picture on the first screen that is not the largest uses `soon` on `PlacePicture`, never `first`.
- Before merging a change to the look: workflow "Lighthouse compare (main vs branch)" (not more than 2 points under main),
  `scripts/in-app-walk.cjs` (0 problems), the CI job `brand-rename` (rename proof, domain move, search check), and pictures at
  360, 390 and 1280 px. Final pictures of every page type: branch `qa-shots`, folder `look-final/`.

## 8. The final look (31 Dec 2026, session J)

What was corrected, what was left and why, the pictures to draw again and the stored texts to correct: `SESSION-J.md`.
Rules that came out of it, each held by `src/test/final-look.test.tsx`:

- The consent prompt is an ordinary block at the top of every page. It is never fixed over anything.
- A product title that may be cut (`line-clamp-*`) goes through `whole()` (`src/lib/store/whole-numbers.tsx`): a browser cuts a
  right-to-left line inside a number, and «1200 واط» became «200 واط».
- The helper's name is written inside marks, «هنا», wherever a sentence could read it as "here".
- The home page's row of sections takes its columns and its closing tiles from `tilePlan(n)` (since session M4; `tileColumns(n)` still serves the section page): never a hole.
- The headings of the offer pages come from `offerHeads(market)`: no word for a saving where `saysSaving` is false.
- The share picture is built by `node scripts/share-picture.cjs` from the owner's own files; its logo and slogan stay inside
  the middle square, the only part a small preview shows. Run it after a change of logo, slogan or those pictures.
- One delivery van: the steps, the delivery page and the order's status show the same drawing.
- Run `scripts/in-app-walk.cjs` on a **built** shop (`wrangler dev --host <the store's domain>`, port 8703): on the development
  server its "old" and "slow" ways cannot load the page and report problems that are not there.


## 9. Listing pages, offers, home, frame and helper window (1 Jan 2027, session M4)

What every later change must keep. Details and reasons: `SESSION-M4.md`.

- **One order of products**: `storeOrder(rows)` in `src/lib/store/store-order.ts`. All products, section pages and search lists read it; nothing else decides an order. Lists show 24, then "show more".
- **Sort and filter**: never a native select. `SortPicker` and `FilterTools` (`ListTools.tsx`): a bottom sheet on a phone, a menu on a computer. Four sorts («الأنسب» first), no sort by name. The word «تصفية» is not used: the chips are «السعر», «العروض فقط», «القسم»; on a phone one sliders button whose name lists them.
- **One label for an offer, everywhere**: `OfferLabel` (`OfferLabel.tsx`). Quantity «×2» gold, pair «+» emerald, ready set «طقم» raspberry, today «اليوم» rose. One label a card at most; the sentence of each kind is in `shop-copy.ts` (`lineQuantity`, `linePair`, `lineSet`, `lineToday`) and is read to a screen reader. A card never builds its own badge.
- **Offers page**: title «العروض», one tab per kind that has an offer now, no tab for an empty kind.
- **A set**: its pieces are said once; its gallery holds the set's own approved pictures only.
- **Three card sizes** (`ProductTile.tsx`): `WideTile` (one pick opening a shelf), `ProductTile` (the normal tile), `RowTile` (small, in lists of new products). One size idea per shelf.
- **One quiet line under a price**: «×2 بسعر خاص» or «التوصيل مجاني», only when true (`data-tile-line`).
- **Frame**: the header's country button is a flag and the short name; search is a header button at every width; the phone bar is home, sections, ask, offers, cart; the footer is four open columns and five flag chips, never an accordion and never a country and currency line.
- **Helper window on a phone**: a sheet from the bottom (`.ym-assistant-sheet`): as tall as its content, at most 85% of the visible screen, the whole visible height while the keyboard is open. At most four starting questions (`startingQuestions`).
- **Hero**: her name is said in her speech bubble only. The phone scene is 4:3; a new picture goes in with `scripts/place-picture.py` (`home-hero`, wide and phone files). On a computer the first offer must start in the first screen at 1440 x 900 (`scripts/browser-qa.cjs`): a taller hero fails the `responsive` check.

## 10. The About page and the story (1 Jan 2027, session M6)

- `StoreAboutPage.tsx` has its own layout: opening beside a 16:10 picture, then short blocks, each with its own shape (section tiles, the guide on emerald, three cards, the four promises, "what we never do" on gold, flag chips and contact). No paragraph over 190 characters; one strong button, which opens the helper.
- The story line («تسوّق كما في السوق: …») is the last thing before the footer, on the home page and on About only.
- The home hero's heading stays on one line on a phone; its picture is at most 240 px high there.
- Every word: `src/lib/store/story-copy.ts`; the final Arabic is in `SESSION-M6.md`.

## 11. The five pictures of 1 January 2027 (session M9)

- **Home hero**: she stands at her stall in the picture, so nothing is drawn over it. Up to 1023 px the words stand under the picture, from 1024 px beside her on the plain wall. Her
  bubble has a long tail towards her (`.ym-hero-says`). The season looks keep their own classes (`SEASON_HERO`).
- **«العروض» tile**: always one column, the same square as a section, on every screen; only «كل المنتجات» widens to end a row (`tilePlan`).
- **Helper's window**: she waves from behind the greeting in the room the questions leave free; the window is not taller for it, and she is not there while the keyboard is open.
- The share picture uses the home page's own scene, cropped only (session M10, 1 Jan 2027); she stands in it once, so no second figure is placed beside her.
- **Session M10 (1 Jan 2027)**: a grid of offers ends with one closing card as wide as the room left (`closingRoom`); under fewer than 12 offers stand the store's own products, called no offer; one kind of offer has no tab row.
- **Nothing jumps**: what only this browser knows gets its room from a head script before the first paint (`order-precheck.ts`, `resumePrecheck`); what arrives late is put in only while its place is under the screen (`useArriveBelow`).
- **The helper's floating button** waits on a product page until the order button has gone by (`yawmiyati-order-ahead`).
- **The search sheet** shows the sections' own drawings, like every other list of sections.
