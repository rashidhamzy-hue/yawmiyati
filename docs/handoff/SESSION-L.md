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

## 2. Measured on the live site, before and after (slow phone, middle of five runs)

Seconds until the main picture stands (runs 53096391799 and 53103622535):

| Page type | Saudi Arabia | UAE | Egypt | Oman |
|---|---|---|---|---|
| cart, empty | 2.01 → 1.92 | 2.00 → 1.95 | 2.18 → 1.99 | 2.11 → 2.02 |
| delivery and returns | 2.12 → 2.07 | 2.04 → 2.06 | 2.09 → 2.17 | 2.06 → 2.10 |
| help | 2.05 → 2.17 | 2.10 → 2.18 | 2.11 → 2.10 | 1.97 → 2.04 |
| home | 2.28 → 2.18 | 2.49 → 2.13 | 2.47 → 2.16 | 2.53 → 2.14 |
| instagram ad, product | 2.80 → 2.27 | 2.35 → 2.14 | 2.72 → 2.29 | 2.61 → 2.09 |
| offers | 2.11 → 2.22 | 3.02 → 1.95 | 5.18 → 2.12 | 4.39 → 1.94 |
| offers today | 2.03 → 2.19 | 8.16 → 2.28 | 9.05 → 2.16 | 8.82 → 2.04 |
| product, Taager picture | 2.16 → 1.97 | 2.17 → 2.15 | 2.18 → 2.05 | 2.31 → 2.20 |
| product, cleaned picture | 2.77 → 2.12 | 2.39 → 2.08 | 2.73 → 2.25 | 2.51 → 2.06 |
| search | 2.18 → 2.06 | 2.20 → 2.07 | 2.10 → 2.02 | 2.43 → 2.12 |
| section | 2.11 → 2.11 | 2.18 → 2.15 | 2.18 → 2.15 | 2.18 → 2.09 |
| set | 2.32 → 2.09 | 2.99 → 2.00 | 3.02 → 2.21 | 2.11 → 2.10 |
| snapchat ad, product | 2.70 → 2.21 | 2.44 → 2.08 | 2.71 → 2.17 | 2.74 → 2.01 |
| tiktok ad, product | 2.75 → 2.15 | 2.33 → 1.99 | 2.70 → 2.36 | 2.50 → 2.10 |

Every value is under 2.5 s; 55 of 56 are under the goal of 2.3 s. The one that is not: the Egyptian product page opened from a TikTok ad, 2.36 s. The same
page was 2.25, 2.17 and 2.29 s in its other three rows; the middle of all its 20 runs is 2.27 s. No page jumps (0.009 at most).

Weight of the page in KB:

| Page type | Saudi Arabia | UAE | Egypt | Oman |
|---|---|---|---|---|
| cart, empty | 565 → 556 | 557 → 548 | 562 → 553 | 561 → 552 |
| delivery and returns | 586 → 578 | 574 → 566 | 581 → 573 | 578 → 569 |
| help | 2071 → 2058 | 2061 → 2061 | 2059 → 2072 | 2056 → 2097 |
| home | 908 → 910 | 827 → 804 | 867 → 840 | 894 → 864 |
| instagram ad, product | 710 → 641 | 656 → 611 | 827 → 689 | 712 → 657 |
| offers | 1366 → 836 | 639 → 619 | 783 → 752 | 639 → 598 |
| offers today | 1244 → 734 | 680 → 620 | 835 → 752 | 679 → 599 |
| product, Taager picture | 639 → 620 | 650 → 599 | 680 → 628 | 678 → 693 |
| product, cleaned picture | 710 → 641 | 656 → 610 | 827 → 689 | 745 → 657 |
| search | 701 → 675 | 721 → 693 | 668 → 657 | 741 → 722 |
| section | 754 → 729 | 753 → 719 | 724 → 716 | 739 → 717 |
| set | 835 → 653 | 722 → 589 | 894 → 668 | 775 → 605 |
| snapchat ad, product | 710 → 674 | 656 → 611 | 794 → 689 | 745 → 624 |
| tiktok ad, product | 711 → 674 | 656 → 610 | 794 → 689 | 745 → 624 |

Heavier than before in one or the other run: the help page in Egypt and Oman (the robot check of the message form, which changes from run to run) and the Omani product
page with a Taager picture (+15 KB; 19 KB lighter in the measurement an hour earlier: how many of the lower pictures load in time). Everything else is lighter or the same.

Live check of the five stores after the change: `live-name-check.mjs` 273 of 273 pages, 0 problems (360, 390 and 1280 px); "Staging storefront QA (live)" 65 checks, 0 problems, run
after the first of the two changes.

## 3. Warning

`scripts/main-picture.mjs` measures every page type five times and warns when the middle value is over 2.5 s. It runs every Monday at 05:40 UTC (workflow "Lighthouse staging", job `main-picture`) and by hand with `main_picture`. One unlucky run never warns; fewer than three good runs are reported as "unknown".

## 4. Pictures replaced

`page-delivery-returns` (green van) and `promise-door` (cream door), with `scripts/place-picture.py`; looked at at 360, 390 and 1280 px, the door beside the other three promises at 390 px.

## 5. Found after the first merge, corrected in a second pull request (994)

- **Nothing was ever kept in our picture store.** The build tool (nitro) calls `src/server.ts` with the request alone, so `env` and `ctx` were empty and the bucket `yawmiyati` held no picture.
  `workerParts` (`media-store.ts`) takes both from the request. Now on for `/media/w/` only: about 2,100 files, 70 MB. The light files of the products shown in the five stores were made in advance.
- The © in the footer fetched the whole 31 KB letter file; it is in the small digits file now.

## 6. Open

- **The owner's decision**: copies of Taager's own pictures and videos are still not kept, although `media-store.ts` says so: a picture Taager deletes can disappear from the store. To switch it on, give
  `worker.env` to `mediaBucket` for every `/media/` address in `src/server.ts`. Videos may be up to 64 MB each, so count them first: the free storage ends at 10 GB.
- Other uses of `env` and `ctx` in `src/server.ts` (the reading copy of the catalogue, error reports sent after the answer) were not looked at.
- `scripts/in-app-walk.cjs`: clean for all six app browsers in Saudi Arabia in the way "plain". The ways "slow" and the walk in Oman stop because the send button stays disabled on the local shop; the
  slow way stops in the same place on the version before this session. Oman was not compared with the older version. To be looked at before ordering opens.
