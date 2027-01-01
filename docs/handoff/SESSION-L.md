# Session L: the main picture within 2.5 seconds (1 January 2027)

Storefront only: no migration, no database write, no price, order or stock code. Ordering, ads, paid AI and indexing stayed off.

## 1. What held the main picture back

| Cause | Where | Corrected by |
|---|---|---|
| Our own cleaned pictures were JPEG files of about 1,000 px: 60 KB in the middle, up to 196 KB, three times a Taager picture | product pages (also from an ad), cards, sets, offers; about 45% of the products | `/media/w/<360, 720, 1200>/studio-….webp`: the same picture as WebP in the width the screen needs, made once by the Worker and kept in R2 (`light-picture.server.ts`, `shrink-picture.ts`). If it cannot be made, the JPEG is sent for five minutes. Share cards, structured data and product feeds keep the JPEG address |
| A day without offers: the page "today's offers" sent the shopper on only after all scripts had run | `/offers/today` in three stores, 8 to 9 s | the server sends her on (`todaySeedOrRedirect`), only when it read the day and the offers |
| On a day without a price cut no picture of the offers page was asked for with the page | `/offers`, 3 to 5 s | the first shelf that stands there brings its first row |
| A set's cover asked for pictures twice as wide as they are drawn, none of them urgent | `/set/…`, 3.0 s | true widths (`SET_COVER_SIZES`), the first picture urgent |
| Ten drawings, the flag and the second product picture were as urgent as the main picture; the guide was asked for too large | home, product | one urgent picture a page; the rest low priority |
| A 31 KB Latin letter file on every page, mostly for digits and spaces | every page | cut into digits (10 KB) and English letters (10 KB), the same drawing |

Found on the way: `vite.config.ts` dropped the `?module` mark of WebAssembly files; the feed converter worked only through a fallback of the build tool. Corrected.

Not a cause: the consent bar (an ordinary block, no jump, nothing waits for it), the server answer (0.1 to 0.7 s from the edge, not part of the differences), the scripts (they start
after the page is drawn). The help page weighs 2 MB because the robot check of the message form loads there; that comes after the main picture.

## 2. Measured on the live site before (slow phone, middle of five runs, seconds)

| Page type | Saudi Arabia | UAE | Egypt | Oman |
|---|---|---|---|---|
| cart, empty | 2.01 | 2.00 | 2.18 | 2.11 |
| delivery and returns | 2.12 | 2.04 | 2.09 | 2.06 |
| help | 2.05 | 2.10 | 2.11 | 1.97 |
| home | 2.28 | 2.49 | 2.47 | 2.53 |
| instagram ad, product | 2.80 | 2.35 | 2.72 | 2.61 |
| offers | 2.11 | 3.02 | 5.18 | 4.39 |
| offers today | 2.03 | 8.16 | 9.05 | 8.82 |
| product, Taager picture | 2.16 | 2.17 | 2.18 | 2.31 |
| product, cleaned picture | 2.77 | 2.39 | 2.73 | 2.51 |
| search | 2.18 | 2.20 | 2.10 | 2.43 |
| section | 2.11 | 2.18 | 2.18 | 2.18 |
| set | 2.32 | 2.99 | 3.02 | 2.11 |
| snapchat ad, product | 2.70 | 2.44 | 2.71 | 2.74 |
| tiktok ad, product | 2.75 | 2.33 | 2.70 | 2.50 |

## 3. Warning

`scripts/main-picture.mjs` measures every page type five times and warns when the middle value is over 2.5 s. It runs every Monday at 05:40 UTC (workflow "Lighthouse staging", job `main-picture`) and by hand with `main_picture`. One unlucky run never warns; fewer than three good runs are reported as "unknown".

## 4. Pictures replaced

`page-delivery-returns` (green van) and `promise-door` (cream door), with `scripts/place-picture.py`; looked at at 360, 390 and 1280 px, the door beside the other three promises at 390 px.
