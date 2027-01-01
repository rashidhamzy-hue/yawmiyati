# Session M9 (1 January 2027): five pictures, search, one truth for visits

Three parts, each its own pull request. If a session stops, read this file and `main`, then go on with the first part not marked done.

| Part | State |
|---|---|
| A. Five pictures in their places | merged 1 Jan 2027, [pull request 1009](https://github.com/rashidhamzy-hue/yawmiyati/pull/1009) |
| B. Search engines and AI assistants | built and tested, its pull request follows this line |
| C. Analytics | not started |

Nothing here touches the database, `supabase/functions`, prices, offers, the cart, the order forms or `/admin` (session M2 owns them). Indexing, ordering, ads, pixels, feeds and the paid helper stay off.

## Part A. Pictures

- **Home hero**: N9 on a phone, N10 from 768 px. «هنا» stands at her stall in the picture itself, so the separate figure is drawn only in the Ramadan and Eid looks, which are as before. The words
  stand under the picture up to 1023 px and beside it from 1024 px. Her face and waving hand are inside the cut, and no word covers them, at every width (test in `brand-logo.test.tsx`). The bubble's tail points to her.
- **About page**: N11 beside «حكاية سوق هنا»; on a phone 5:4 around the middle.
- **Offers tile**: N12 (`offers-tile`). «العروض» is always one column; «كل المنتجات» takes the free places of a short row.
- **Helper**: N13 (`helper-greeting`) floats beside the greeting of a new talk; hidden under 340 px and while the keyboard is open.
- The share picture is unchanged: it is still drawn from the scene before (`scripts/share-scene.webp`).

Tested on the built local shop: unit tests 3,059 of 3,059; helper window 216 checks, in-app walk 1,470 checks, 0 problems; five stores at 360, 390, 768, 1280 and 1920 px: no sideways scroll, layout shift at most
0.0029; home page at 390 px after scrolling 5.24 to 5.50 phone screens. The phone hero file is 18 KB (47 KB before).
Lighthouse, phone, `main` against the branch: 99 in all five stores (98 to 99 before), main picture 1.83 to 1.91 s (1.90 to 2.06 s before).

## Part B. Search engines and AI assistants (indexing stays off)

- **Section pages**: each of the 55 (11 sections, 5 stores) has its own introduction of 80 to 120 words and three buying questions, after the products, in the first HTML, with the same words as FAQPage data. They replace the one
  paragraph all stores shared. Texts: `src/lib/store/section-guides/` (one file per store, loaded only by section pages; `advice.ts` holds what is true everywhere). Written from the public catalogue of 1 Jan 2027. After many
  products came or went: `bun scripts/section-guides-check.ts <folder with the catalogues>` (527 product kinds and questions compared, 0 without a product).
- **Country versions (hreflang)**: a section names another store only where that store lists it (`src/lib/seo/section-stores.ts`). Today not listed: cleaning, organize and grooming in the UAE; grooming and kids in Oman. Page and sitemap read the same list.
- **Structured data**: unchanged and right (price, stock, delivery, returns, breadcrumbs equal the page; no rating; a brand only when confirmed). Returns are stated as data only for Saudi Arabia and the UAE: the other stores take back only
  a defective or different product, which the format cannot say.
- **robots.txt for the day of opening**: 17 names (search engines, and what fetches pages to answer a person in an AI assistant), one group with the closed pages. Read at the makers' pages on 1 Jan 2027; Bing's page could not be read.
- **llms.txt**: how to order, and that each store delivers inside its country only, added to the story, stores, fees, times and returns.
- **Product feeds**: in Saudi Arabia they no longer carry an old price (the page shows none). Google's and TikTok's rules were read again: **Google does not list Iraq; from 31 January 2027 it refuses pictures under 500 x 500 px; its pages
  do not say whether a cash-only shop is accepted.** Meta's and Snapchat's pages could not be read by a machine, so their rules stay as checked on 30 Dec 2026. Out-of-stock handling is untouched.
- **The owner's list for the day of opening**: `docs/handoff/SEARCH-OPENING-DAY.md`.

Tested: unit tests 3,065 of 3,065. `scripts/search-check.mjs` (a copy with indexing on) read 713 pages in five stores; its only 5 findings were the sections that name no other country on purpose, and the check now knows that rule.
