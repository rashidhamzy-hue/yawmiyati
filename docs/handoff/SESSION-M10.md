# Session M10: the last pages, and a shopper who comes back (1 January 2027)

Storefront only: no migration, no database write, no change in `supabase/functions` (except the generated copy of the dictionaries, `_shared/mail/helper.gen.js`, which CI demands), none in the files of session M5.
Ordering, the catalogue pause, sync, ads, pixels, the paid helper, indexing and backups were not touched. **When told "continue": read this file and `main` first.**

| Part | State |
|---|---|
| A. Thank-you and order page | merged (pull request 1016) |
| B. Product page | merged (pull request 1017) |
| C. The shopper who comes back | merged (pull request 1018) |
| D. Share picture, offers page, smaller things | pull request open |

## Part A. Thank-you and order page

- One card (`OrderPage.tsx`, taken out of `StoreCommerceGuard.tsx`): a low emerald band with «استلمنا طلبك» and «هنا» small beside it; number, total and the follow buttons on one side; the road and **three steps** on the other. On a phone
  they follow one another. The order look-up has the same band.
- The five pictures of the road were `loading="lazy"` with low priority; they are asked for with the page now, and each has its size.
- One tap copies the number (`copy-text.ts`; where an app refuses the clipboard, the older command, else the number stays selected).
- The server's page now holds the thank-you too (without its number): `order-precheck.ts` shows it before the page's code runs where this tab placed the order. Before, the look-up page was painted first and then replaced.
- The steps are the same in all five stores (Oman, Egypt and Iraq had one sentence); `OrderNext.tsx` is gone.
- Measured on the built local shop, slow line, 360, 390, 1280 and 1366 px, three stores: layout shift at most 0.0016, the five pictures there when the page is loaded, everything up to the follow buttons within 758 px on a laptop and 1,208 px on a phone.

## Part B. Product page

Looked at 65 real products (13 very different ones a store) on a phone before, and at 12 of them on a phone and five on a laptop, a tablet and a wide screen after.

- **First screen**: it already held picture, name, price, delivery, total and button in all 65. New: the bottom bar steps aside as soon as the whole order button is on screen, so the page never shows two of them and the bar never lies on the button (`BuyBox.tsx`).
- **Below it** a phone showed one open text and a run of closed headings that looked alike: nobody saw what is in the box or how it is used. Now every part is open, in the order she asks, each with its own shape: reasons with green ticks, payment and delivery and returns,
  the video, about, **box** (a card in two columns), **how to use** (numbered steps on a line, the guide's tip under them), **facts** (a striped table), **questions** (still one tap each), ask «هنا», similar products. A list over eight lines shows six and "show all" (`ProductParts.tsx`).
- **The video** has a place of its own (`ProductVideos.tsx`), upright as the supplier films it, and a button on the first picture that leads there and starts it. It was the second slide of the gallery. Nothing of it is read before her tap, as before.
- On a phone the path at the end of the page no longer repeats the title cut in two.
- Warranty: no product page states one, because no product's own data confirms one; the pages add nothing.
- Found in the data, for a database session: see "For a database session" below.

## Part C. The shopper who comes back

- **Shelf «تابع من حيث توقفت»** (`ViewedRail … resume`): at most 8 products she looked at, newest first, read from the store again (today's price, only what is still on sale), from two up, with «مسح». On the home page under the first shelf and under the empty cart.
  The older row «شاهدتها مؤخّرًا» at the foot of the home page is gone; the product page keeps its own. A product counts as looked at after 1.5 seconds on its page; before, only after she had scrolled to the similar products.
- **The helper's welcome**: one sentence in the country's own dialect with the section's name, those products at today's price and a button «نكمل» that brings three more of that section and the way to it. It takes the place of the first greeting, once a visit
  (a mark in this tab), only after her yes within 30 days. Never from health, body, beauty, grooming, children or religion (`mayRemember` got stricter). Another browser starts fresh.
- **Privacy page**: a new paragraph on the products she looked at, the helper's paragraph says what it does on her return; both say how to delete it. Prices are the same for everybody and the page already says so; nothing here reads or changes a price.
- Helper exam 328 of 330, unsafe 0; unseen 87 of 125, unsafe 0 (floors 328 and 86); 315 support talks, untrue 0, unsafe 0; window walk 216 checks, 0 problems.

## Part D. Share picture, offers page, smaller things

- **Share picture**: made from the new home scene (`share-picture.cjs`: cropped, never redrawn), logo and slogan inside the middle square; one file serves all five stores.
- **Offers page**: no empty place at the end of a list (a closing card to all products); under fewer than 12 offers a shelf of the store's own products, called no offer; no row of one tab; pair names without a reason folded behind one button.
- **Nothing jumps any more.** Measured on a slow line while scrolling, at 360, 390, 768, 1280 and 1920 px: the home page moved by up to 0.62 (1.21 with the new shelf of part C) and the empty cart by 0.60 (0.69); now at most 0.06 and 0.05.
  The causes: the shelf had no room before the page's code ran; the lower shelves had none either; the pairs dropped in above what she was reading; the empty cart's mark was taken away one frame too early.
- On a phone the returning shopper's shelf takes the place of «لماذا سوق هنا؟» (about the same height): her home page stays at 5.99 screens.
- **Helper's button** lay on the total at the door of a product page on a laptop: it waits until the order button has gone by.
- **Search sheet**: the sections' drawings instead of the same photograph twice and three times. **404 of the chooser**: five stores without a hole.

## For a database session

- Sets show their pieces with the supplier's single photos: some carry sales text, and in Iraq's `over-sink-rack-with-magic-foam-cleaner` the two pieces have **each other's** picture (the rack shows the spray, the spray shows the rack). Correct `bundle[].image` there and look at the other sets' pieces.
