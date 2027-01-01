# Session M4: the look, from 7 to 9.5 (1 Jan 2027)

The job: lift the look of all five stores on phone and desktop, inside the design system (`src/styles.css`, `ym-*`).
Ten points from the owner. The work goes out in finished parts, each its own pull request that leaves the store whole.
Session M1 runs beside this one and owns the database: M4 made no migration, no database write, and no change in
`supabase/functions`, `src/server.ts`, the cart, the order forms, the order send code, the thank-you page, the order
look-up or `/admin`.

**When told "continue": read this file and `main` first.** The table says what is done; "Next" says where to go on.

## Where the work stands

| Part | Points | State |
|---|---|---|
| A | 1 all products and section pages, 2 sort, 3 filter, the quiet line of 10 | merged (pull request 997), live |
| B | 4 offers page and one label everywhere, 5 set page | merged (pull request 998), live |
| C | 6 home page, 7 header, menu, top strip, 8 footer | merged (pull request 999), live |
| D | 9 helper window on the phone, 10 small things | merged (pull request 999), live |
| End | pictures, second round, Lighthouse compare, walks, live check, speed | done; numbers under "Measurements" |

## Part A: what changed

**1. All products and section pages**
- The order of "all products", and of every section, is one function: `storeOrder(rows)` in `src/lib/store/store-order.ts`.
  Today: products marked `not_featured` last, then the store's public `rank` (lowest first), products without a rank after
  them, ties as the database gave them. **M5 replaces the body of this one function**; the Worker's views, the first HTML
  and the browser all call it (`catalog-views.ts`, `section-browse.ts`).
- 24 products a page (`SEARCH_PAGE`, `SECTION_PAGE`), then «عرض المزيد», which is a real link to `?page=N` (a search engine
  and a browser without JavaScript follow it).
- The sections above "all products" are one scrolling row of chips, each with the section's small picture (`SectionChips`).
- A section page opens with its band (name, count, one line, its picture), then its sub-sections as one scrolling row of
  chips with their counts, then the products. The search field inside a section is gone (the header's search stays).

**2. Sort**
- No native select anywhere a shopper sorts. `SortPicker` (`src/components/store/ListTools.tsx`): on a phone a sheet that
  slides up from the bottom with four big choices; from 640 px a small menu under its button. «الأنسب» (default, the
  store's order), «الأحدث», «السعر: من الأقل», «السعر: من الأعلى». Sorting by name is gone.
- The sheet is a `role="dialog"` built from a `div` (old phones have no `<dialog>`): Escape closes, Tab stays inside,
  focus goes back to the button, the page behind does not scroll on a phone. Height `85vh` with `85dvh` where known.

**3. Filter**
- The word «تصفية» is in no shopper dictionary any more (it still stands in the preview and simulation fixtures, which
  no shopper sees).
- Chips «السعر», «العروض فقط», «القسم» from 640 px. On a phone one sliders button opens them all in one sheet; its
  accessible name is «السعر والعروض والقسم». What is chosen shows as small chips with ×, and «مسح الكل» clears.
- «العروض فقط» now means every card that carries an offer label: today's price or a price for two (before: today's
  price only).

**10 (one line). A quiet line under a card's price**: «×2 بسعر خاص» where the product has a quantity price, else
«التوصيل مجاني» where this one piece reaches the store's free-delivery amount (the live amount of the first HTML).
Nothing where neither is true, and nothing under a card that already says «سعر اليوم».

## Part B: what changed

**4. Offers page and one label everywhere**
- One label component, `OfferLabel` (`src/components/store/OfferLabel.tsx`), on every card of the store: «×2» gold (a price for
  several pieces), «+» emerald (a product with what completes it), «طقم» raspberry (a ready set), «اليوم» rose (today's
  price). One label a card at most: what the product is (a set) before what its price is today, then the quantity price.
  Each label reads its sentence to a screen reader. Product tiles, daily-offer cards, pair cards, the pair row on a product
  page and in the cart's suggestions, the set page and a ready set's product page all use it.
- The offers page is titled «العروض» and has one tab per kind the store has now; a kind without an offer has no tab. Under
  the tabs stands the kind's one sentence. Every panel stays in the page (the closed ones hidden), so each offer's link is
  in the first HTML.
- A pair card: the two photos, each product's short name on its own line (`shortName`, `src/lib/store/short-name.ts`),
  «السعر معًا» and one total, one button.
- **Changed from the owner's words, because the language guard refuses them**: the sentence for today's price is
  «سعر هذا اليوم، حتى منتصف الليل», not «سعر اليوم فقط» (the guard counts «اليوم فقط» as pressure; the guard was not weakened).
- **Not done, the data is missing**: a quantity card cannot say the price for two and per piece, and a ready set's card
  cannot say its number of pieces: the public row carries neither (see the notes for M5 below). The set's product page
  says the number beside its label.

**5. Set page**
- A ready set's product page lists its pieces once, under «محتويات الطقم»: the fold «محتويات العلبة» is not drawn for a set.
- Its gallery is the set's own approved pictures; the pieces' supplier pictures (with sales text) no longer join it. They
  stay as the small pictures of the list of pieces. (Where the set's own first picture carries sales text, that is the
  stored picture: a job for the picture ladder, not for the page.)
- The page of two products together (`/set/…`): the cover, then one approved picture of each piece, not four.

## What M5 and M6 must know

- **The order**: replace `storeOrder` only. It gets the rows of one store and returns them ordered; it must stay pure
  and fast (it runs in the Worker on every list view).
- **«الأحدث» and «وصل حديثًا»**: the public row knows only `is_new` (a yes or no for about 30 days), no date. «الأحدث»
  puts `is_new` first, then the later supplier number at the end of the slug. A real `first_seen` date in the public
  row would make both true to the day.
- **«×2 بسعر خاص»**: the public row carries only `offer: true`, not from how many pieces or at what price. Every
  quantity ladder seen starts at two pieces; if Taager ever gives a price from three only, the line would be wrong. A
  field with the smallest quantity and its price in the public row would settle it, and would let a card on the offers
  page say the price for two and per piece without reading each product's page.

## Measurements

- **Pictures**: every changed page type (home, all products, section, offers, today's offers, a pair's page, a product, a ready set's product page, a help page) in all five stores at 360, 390 and 1280 px, before (from `main` before part A) and after, on the local shop with fixtures: 225 pictures each side. They are not in the repository (supplier photos are never committed); the owner got the comparison sheets in the session.
- **Sideways scroll**: none on any of the 225 "after" pictures (measured against the set width, also on a phone, where an early version of the offers page had shifted: repaired).
- **Second round**, found on the pictures and repaired: search examples cut at 360 px; a second awning and heading inside the offers page's "today" tab; the cover of a pair's page (two small photos in a band with empty room) now fills its square; the closing tiles of the sections were thin bars; on a computer the hero had grown so that the Saudi store's first offer started under the first screen (the `responsive` check caught it): the hero is shorter and the long description shows only on very wide screens.
- **Lighthouse compare** (branch against `main` before part A, run 53125403520): performance 99 against 99 on all five pages measured; main picture 1.90 to 1.97 s on both sides; page weight 2 to 10% more (the section pictures in the menu and the tiles).
- **In-app walk** on a built local shop (`FIXTURES=fixtures-cases CHECKOUT_ON=1`): 1,000 checks, 0 problems. **Helper window walk**: 9 walks, 216 checks, 0 problems.
- **Home page length on a 390 px phone** (whole page, 844 px screens): Saudi Arabia 5.9, Egypt 5.9, UAE 5.2, Oman 5.2, Iraq 5.2. It grew by about half a screen (4:3 hero scene, chips, the wide card); it is under six but has no room left.
- **Tests**: 3,035 pass together with M1's work; dictionaries, style census, right-to-left, contrast (55 pairs), brand, old phones: pass.
- **Live check and main picture on souqhana.com**: after the merge, on 1 January 2027.
  - "Staging storefront QA (live)", all five stores, the usual pages (run 53128972782): 170 checks, 165 clean. The five others were one and the same line, one per store: the check still demanded a full-screen helper window on a phone, and the window is a bottom sheet now. That was the check describing the old look, not a fault of the store; `scripts/design-qa.cjs` now asks for a sheet that stands on the bottom edge, is as wide as the screen and at most 85% of its height. The corrected check has not run on the live store (one full live check was the limit).
  - Main picture, middle of five runs, every page type in Saudi Arabia, the UAE, Oman and Egypt (run 53130440990; the workflow does not measure Iraq): all 56 rows under 2.5 s, from 1.94 s to 2.37 s. Home 2.08 to 2.14 s, section 2.06 to 2.12 s, search 2.07 to 2.37 s (Oman the slowest), offers 1.94 to 2.09 s, today's offers 2.20 to 2.35 s, set 2.03 to 2.25 s, product 1.99 to 2.25 s.

## Honest score per page type

Judged on the pictures, phone first. Before this session the brief put the store at 7.

| Page type | Score | Why not higher |
|---|---|---|
| Home | 9 | Rich and ordered; long on a phone (5.9 screens in Saudi Arabia), and the hero picture was drawn for another crop: a real 4:3 phone picture and a very wide desktop picture would lift it |
| All products, section pages | 9 | Chips, sort and filter feel like one tool; the order is only the store's rank until M5 |
| Offers page | 9 | Clear tabs and one label; a quantity card cannot say the price for two and per piece, and a ready set cannot say its number of pieces, until the public row carries them |
| A pair's page and a ready set's product page | 8.5 | Contents once, clean gallery; the pair's cover is two supplier photos of uneven quality |
| Product page | 8 | Only the label and the set's contents changed here; it was not one of the ten points |
| Header, menu, tab bar | 9.5 | |
| Footer | 9 | |
| Helper window on a phone | 9 | Suggestions fit the page only where the store can surely answer |
| Consent and other-country notice | 8.5 | The consent sentence still takes three lines on a phone: the same words cannot fit one |

Overall about 9. What keeps it from 9.5 is data and pictures, not layout: the two public fields below, and hero pictures drawn for the new places.

## Open

- «وصل حديثًا» in the menu: left out until the public row has a date (M5).
- Price for two and per piece on a quantity card; number of pieces on a ready set's card (M5: fields in the public row).
- «سعر اليوم فقط» was asked as the sentence of today's price; the language guard refuses «اليوم فقط», so the sentence is «سعر هذا اليوم، حتى منتصف الليل». The owner can change the guard if the shorter words are wanted.
- A store with four or fewer sections shows one short row of tiles on a computer (no store is that small today).
- `supabase/functions/_shared/mail/helper.gen.js` changed: it is the generated copy of the dictionaries that the mail check demands, not a change to a function.
- The Lighthouse comparison ran on the commit before the second-round fixes; the live measurement above is the final one.

## Parts C and D (points 6 to 10): home page, header, menu, footer, helper window, small things

Part A is merged (pull request 997), part B is merged (pull request 998). This part is one pull request because the header, the tab bar and the footer are on every page and their tests overlap.

**Point 6, home page.** Three card sizes, one idea a shelf: the first shelf opens with one wide card («اختيار اليوم», `WideTile`) beside a scroller of normal tiles; the "new" shelf is small row cards (`RowTile`); the other shelves keep normal tiles. The row of sections always ends full: after the sections comes «العروض» in gold, and «كل المنتجات» joins it where a phone row would still be short (`tilePlan` in `tile-columns.ts`, proven for 1 to 14 sections in `final-look.test.tsx`). Known and left: a store with one or two sections on a tablet, or four or fewer on a computer, shows one short row (no store is that small). The word «هنا» no longer hangs at the guide's leg: her speech bubble already says her name. The search bar is taller and shows example words (`searchExamples`), with the store's first three sections as chips under it. The hero places are unchanged (`home-hero` wide and phone files in `picture-places.json`): the phone scene is now drawn 4:3, so a new 4:3 file needs only `scripts/place-picture.py`. A new very wide desktop file goes in the same way.

**Point 7, header, menu, top strip.** The strip was already two facts on one line. The country button is a flag and the short name; its list marks the current store. Desktop menu: «الأقسام» opens a panel of section pictures (Escape, click outside and Tab close it), then «العروض», «كل المنتجات», «المساعدة». «وصل حديثًا» is left out: the public data has only a yes or no for "new", no date (for M5). Phone bar: الرئيسية، الأقسام، اسأل «هنا»، العروض، السلة; search is a button in the header at every width. The phone menu shows the sections as the same picture grid.

**Point 8, footer.** The country and currency line is gone. Four short columns (shop, help, the store, follow) on a computer; an open list, two beside two, on a phone (no accordions); five chips with a flag and the short name; the e-mail and the accounts under "follow".

**Point 9, helper window on a phone.** A sheet from the bottom with a handle and a bordered close button: as tall as what it holds, at most 85% of the visible screen, the whole visible height while the keyboard is open (the field stays above the keys). Her small face, her name and what she is are one row. Greeting, then four suggestions. On the page of a section whose question is one of the store's, that question leads; other pages keep the store's four (a section's question is not promoted when nothing proves the store can answer it: the first try failed the helper's own test in three stores). Her answers and rules are untouched.

**Point 10, small things.** Consent: the same words, both buttons, "options" now a small link at the end of the sentence; one line on a computer, and on a phone the sentence still wraps (it cannot fit one line with the same words). Other-country notice: one line with a close button; a phone reads the short fact («التوصيل داخل … فقط») and the one link, the full sentence shows from 640 px; the space kept for it on a phone went from 120 to 52 px. The line under a card's price came with part A.

Checked locally before the pull request: build, 3,027 tests, dictionaries, style census, right-to-left, contrast, brand, old phones: all pass.
