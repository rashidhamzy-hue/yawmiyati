# Session M9 (1 January 2027): five pictures, search, one truth for visits

Three parts, each its own pull request. If a session stops, read this file and `main`, then go on with the first part not marked done.

| Part | State |
|---|---|
| A. Five pictures in their places | merged 1 Jan 2027, [pull request 1009](https://github.com/rashidhamzy-hue/yawmiyati/pull/1009) |
| B. Search engines and AI assistants | merged 1 Jan 2027, [pull request 1010](https://github.com/rashidhamzy-hue/yawmiyati/pull/1010) |
| C. Analytics | merged 1 Jan 2027, [pull request 1012](https://github.com/rashidhamzy-hue/yawmiyati/pull/1012) |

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
Lighthouse, section page, phone: 99 before and after, main picture 1.90 s before and 2.05 s after (one comparison run; both under 2.5 s).

## Part C. Analytics (every pixel and tracking switch stays off)

- **One list**: `src/lib/analytics/events.ts` has every event, one meaning each, and when it may count again (each time, once a page, once for the same thing, once for the same search words, once for an order number).
  `track()` applies it, so a page that reports twice is counted once. Before: a changed quantity counted "order form opened" and "cart opened" again each time.
- **Search**: the results page (`/search`) counted nothing at all; now it does. A search is counted once, with the number of products found, also when a result is tapped quickly; `search_submitted` is gone (the same search twice).
- **Source, campaign, video and click id reach the order**. Repaired: (1) a page loaded again at the order form put "tiktok.com" in the place of the ad and its campaign; (2) where an app refuses storage nothing was kept at all: now the
  ad's name, campaign and video go with the tab, the click id only for the open page (another address could read the tab's name); (3) a product page's own first event could lack its source; (4) a visit inside an
  app with no tag and no referrer is named by the app; (5) ChatGPT's visits without a referrer are "AI assistant". Consent rules are unchanged.
- **No internet address is kept**: none is in the order or in our events, and the PostHog project discards it (`anonymize_ips` is on, read 1 Jan 2027).
- **Google Analytics** is out of the storefront: code, ID, switch, the privacy page's sentence, tests.
- A shop on somebody's own computer is marked `staging` in every event; the owner's reports leave those out.

Tested: unit tests (new: `events-once.test.ts`, three in `attribution.test.ts`); `scripts/visit-source-walk.cjs`, a made-up visit from TikTok, Snapchat, Instagram, Facebook and Google ads, Google search, ChatGPT, a bare TikTok link and a
direct visit, each with yes, no, no answer and storage refused, each with the order form loaded again: 36 visits, about 640 checks, 0 problems, three runs in a row. In-app walk 1,478 checks, 0 problems.
With session M2's work taken in: 2,970 of 2,970 unit tests (M2 removed some), the 36 visits and the in-app walk (1,474 checks) again without a problem, 24 checks green; Lighthouse, phone, five stores: 99 in each, main picture
1.83 to 2.05 s, as on `main`.

**Live check, 1 January 2027, after the last deployment**: 91 of 91 pages in the five stores open at 390 px, 29 files read, 0 problems; country versions on every page looked at; still closed to search engines (`noindex` and robots.txt);
the new event list is in the live code, Google Analytics is not; the helper's picture shows at 390 and 360 px. Not proven live: an order with its source, because ordering is off.

**A mistake of this session, to know when reading the figures of 1 January 2027**: early runs of that walk used a build with the real PostHog key, and 328 made-up events (37 of them `order_submitted`; 170 in the Saudi store, 158 in Oman) reached our own PostHog
project between 17:14 and 17:17 Beirut time. No real order, no customer data, nothing to any ad platform. They are recognisable by `$host` = `127.0.0.1:8700` and carry `staging = false`, so the owner's reports for Saudi Arabia
and Oman count them for that day. Nothing was deleted. The walk now refuses any build that could send there.

## For the database sessions (M7, M11)

1. (Done in session M7.) Google Analytics: remove its switch and texts in `/admin` (`OwnerTracking.tsx`, `OwnerSources.tsx`, `owner-pages-client.ts`, `scripts/owner-settings-mock.cjs`), `tracking_switches.ga4`, `public_tracking_settings()` (the keys `ga4` and
   `iqd_per_usd` are no longer read), and its part of `_shared/ads/reconcile.ts` and `yawmiyati-ads`.
2. (Done in sessions M10 and M7.) `_shared/owner/traffic.ts` and `_shared/learn/posthog.ts`: leave out `properties.$host like '127.%'` (the made-up events above). `search_submitted` may leave the query; `search_typed` now carries `results`.
3. (Done in session M7.) `descriptionEn` in `_shared/brand.ts` (shown in llms.txt) says the store sells no fashion; fashion is open since 25 Dec 2026.
4. Feeds: the catalogue answer has no page text and only one picture per product; a true description and more pictures need both in the public answer. Pictures under 500 px are refused by Google from 31 January 2027: count them.
5. The order record keeps first and last source; the browser may now send `medium = "referral"` with an app's name.

## What only the owner can do

1. On the day of opening: `docs/handoff/SEARCH-OPENING-DAY.md` (Search Console, Bing).
2. Switch on `/admin` → Settings → Tracking → "Where each order came from" **before the first visitor**, if it is not on: what is not kept that day cannot be found later.
3. Decide whether AI makers may also use the pages for training (today nothing forbids it), and what TikTok's product list should say as the brand of unbranded products.
4. Decide whether the made-up events of 1 January are deleted in PostHog (Activity → filter `$host` = `127.0.0.1:8700`).
5. Ad links: always with `utm_source`, `utm_medium=paid`, `utm_campaign`, `utm_content` (`TRACKING.md`).

## Honest scores

| | Score | Why not more |
|---|---|---|
| Search | 8.5 of 10 | everything a page can do is there; nothing has met a real search engine, Google does not list Iraq, feed texts are thin, Meta's and Snapchat's rules could not be read |
| Analytics | 8.5 of 10 | source and counting are proven on a local shop, not by a real ad; an app that refuses storage loses the click id after a reload; `/admin` still shows Google Analytics |
| New home page | 9 of 10 | the pictures, the speed and the calm are right; the share picture is still the old scene |
