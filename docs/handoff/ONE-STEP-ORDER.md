# The one-step order, and the page an ad lands on (28 Dec 2026)

Branch `claude/upbeat-goldberg-lwxueb`, started from PR 833's branch (`claude/confident-mccarthy-43ysls`). **Merge 833 first.** Nothing was merged,
deployed, applied to the database or checked live. Status: the page is SOURCE-ONLY (tests and a local shop); the migration is DATABASE-TESTED on a local copy.

**The switch**: `ONE_STEP_ORDER` in `src/lib/store/one-step-order.ts`, one value per store: **on in Saudi Arabia and the UAE since 30 December 2026 (owner)**, off in Oman, Egypt and Iraq. Changing it is a one-line pull request and a
storefront deploy, not a button in `/admin`. It works only where ordering itself is on (or in owner test mode).

**While ordering is closed or paused, the switch changes nothing (corrected 30 Dec 2026).** Before, a store with the switch on and ordering off first showed an
empty box of 640 px where the order button belongs, and left out the line that says how much is missing for free delivery. Now the server says whether the store takes
orders (`takes-orders.ts`, asked only where the switch is on, at most 0.4 s, any doubt is "no"), and only then does the page keep the form's place. Proof:
`one-step-order.test.tsx` compares the page letter for letter with the switch on and off, in the first HTML and after loading; eight whole pages in a real browser
(Saudi Arabia and UAE, 390 and 1280 px, quantity prices and video, with a filled cart) were identical to the pixel.
One text differs: the privacy page then also names the optional second number and the rating.

## What the switch turns on

| | Where |
|---|---|
| Order form on the product page: quantity choice (only the page's own offers) → name, phone, second phone (optional), region, city, address → total at the door → send → "Add to cart" as the second button | `OneStepOrder.tsx`, placed by `BuyBox.tsx` |
| One order path: the order page's sending code moved word for word into `use-order-send.ts`; the order page and the form both use it | attempt id, robot check, owner test, changed price, refused, closed |
| Phone: bar with price and «اطلب الآن», goes to the form, steps aside while the form is on screen | `BuyBox.tsx` |
| Phone's first screen: picture, name, price, delivery, cash on delivery, order button | `ReleasedProductPage.tsx`; the walk-through script fails if one is missing |
| Video: its beginning is read only when its slide comes into view; plays only after a tap; never with "save data" on | `ProductGallery.tsx` (`NearVideo`) |
| Thank-you page: amount, call from an unknown number, phone near, delivery time, never a card or code, keep the number | `OrderNext.tsx` |
| Rating of a delivered order, 1 to 5 and one sentence | `OrderRating.tsx`, `order-rating.ts`, migration `20270105100000_order_ratings.sql` |

**Decisions to know**
- *Total.* As on the order page today: the page shows the amount, the server works it out again before accepting, and refuses to charge another one. If they
  differ the server's amount is shown and must be confirmed.
- *The form orders this product alone.* The cart is left as it is, except that the product just ordered leaves it. With other products in the cart, one line says so.
- *Region and city are both asked.* The server requires both; the owner's list named one field.
- *Second phone.* It travels at the end of the address («…، رقم آخر: +966…»), to the order site only. Not in the note: the nightly order reader copies a
  closed order's note into our database, and no phone number may land there. An invalid second number is refused; the first number again is dropped.
- *Hours of the confirmation call are left out.* They are not a confirmed fact: `docs/archive/SUPPLIER-POLICIES-2026-11-20.md` says "do not advertise call
  hours". Once confirmed, write them in `callHours` (`customer-service-copy.ts`) and the line appears.
- *Questions* come only from the published page, as before. No urgency, stock claim, rating or review was added.
- On computers the assistant's floating button is left out beside the form (it lay on the fields); the page's own button opens the same helper.

**Events on the new path**, once each: first touch of the form → `checkout_viewed` (with `one_step: true`; the ad channels' "start checkout") and
`checkout_started`; `checkout_field_error` once per field; `order_submitted` with the same id rule (`purchase.<order number>` for ads), none for an owner test order.
There is no "add to cart" event on this path, because nothing is added: reports that count carts will show fewer.

## The rating

`public_rate_order(store, number, event id, stars, words)`: only a delivered order, only with the event id that the ordering browser holds, once.
The table is closed to visitors and signed-in users. The owner gets one Telegram message; if Telegram is not linked, the rating is kept and nothing waits. Shown nowhere.
Limit: a customer who opens the order on another phone (by number and phone look-up) is not asked, because that device does not hold the event id.

## "Best pages"

`bun scripts/best-pages.ts ids.json --fixtures <folder>` or `bun --env-file=.env.production scripts/best-pages.ts ids.json --live --pictures https://yawmiyati.shop --out report`

`ids.json`: `{"sa":["22929","slug-of-a-product"],"ae":[…]}`, at most 20 per store; an id is the address, the listing id or the number the address ends with.
Limits: main picture there and at least 500 px (with `--pictures`); 3 pictures; title 15 to 60 letters; three different benefit lines of at most 80 letters and a line
under the title; a figure in the specifications; a video; a quantity price or price cut; 3 questions. `--live` reads the catalogue once per store: not before the 29 December egress reset.

## Measured (local shop, phone, Lighthouse 12)

| Largest picture appears (median) | Runs each | Before | Switch on |
|---|---|---|---|
| Saudi Arabia, product with a video | 14, eight of them alternating | 2.43 s | 2.44 s |
| Egypt, product with quantity prices | 3 | 2.73 s | 2.28 s |
| Iraq, product with one picture | 3 | 2.12 s | 2.13 s |

**No measurable difference**: single runs of either build spread from 2.27 to 2.66 s, so neither the 0.01 s later nor the Egyptian 0.45 s earlier means anything.
Nothing on the page jumps when the form arrives (layout shift under 0.001). With the switch off (3 runs, Saudi page): 2.29 s.

Script of the Saudi product page (`/sa/p/case-video`), every script file loaded in the first seven seconds, gzip: before 429.9 KB (80 files); switch off 433.7 KB (85), +3.8 KB;
switch on 427.3 KB (81), **2.6 KB less than before**, because the page no longer loads the cart page's code ahead. (KB = 1,000 bytes.) The pictures were local placeholders: the comparison holds, the absolute times are not the live store's.

## Tested

- `src/test/one-step-order.test.tsx` (32), `src/test/best-pages.test.ts` (3, made-up ids); the whole suite, 2,288 tests, passes; every guard of `commerce-checks.yml` that reads the storefront passes.
- `docs/order-ratings-test.sql`, with `order-status-tracking` and `owner-channel`, on a local database holding all migrations.
- `scripts/order-safety-sim.ts` (147 cases) and `scripts/owner-channel-sim.ts` (49 checks): unchanged and passing.
- `scripts/local-shop/one-step-shots.cjs`: a whole order in a real browser, five stores, 390 and 1280 px, against the stand-in database, `RATING=1` for the rating.
  Pictures: branch `qa-shots`, folder `one-step-2026-12-28`.

To see it locally: set the store to `true` in a copy, build with `VITE_YAWMIYATI_SUPABASE_URL=https://127.0.0.1:54399`, start the mock with `CHECKOUT_ON=1`
(`ORDER_STATUS=delivered` for the rating). `scripts/local-shop/README.md` has the setup.

## Not proven

- A real order through this form. No order has gone through any path to Taager yet (the G1 test).
- That Taager's own order screen shows the end of the address, so that the courier sees the second phone. **Check it in the G1 test, with a second phone typed.**
- That the real order site accepts everything as before; the sending code is the same, the stand-in is not the real site.
- In-app browsers of TikTok, Snapchat and Facebook on real phones, and a real video on a real phone.
- That the form sells more than cart and checkout. Compare delivered orders, one store first.

## For the merge session

1. Merge 833, then this branch. Checks green.
2. `.github/workflows/commerce-checks.yml`, job `database`, the `for t in …` list: add `order-ratings`.
3. Apply `20270105100000_order_ratings.sql` with **Staging SQL** before any store is switched on. No edge function changes.
4. `CLAUDE.md`, section 2, a row: `| One-step order: form on the product page, thank-you steps, rating (28 Dec 2026) | OFF in every store: ONE_STEP_ORDER in src/lib/store/one-step-order.ts; docs/handoff/ONE-STEP-ORDER.md |`
5. `CLAUDE.md`, section 4, rows: `| Sending an order from the browser: the order page and the one-step form share it | src/lib/store/use-order-send.ts |`,
   `| Ratings of delivered orders (shown nowhere) | order_ratings, public_rate_order, docs/order-ratings-test.sql |`,
   `| Weak points of the pages ads land on | scripts/best-pages.ts |`
6. `CLAUDE.md`, section 6, the G1 test: "type a second phone in the one-step form and check that Taager shows it".
7. After the deploy with the switch off: "Staging storefront QA (live)", 30 pages per store at most. Nothing should look different.
