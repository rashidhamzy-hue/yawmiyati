# Session M9 (1 January 2027): five pictures, search, one truth for visits

Three parts, each its own pull request. If a session stops, read this file and `main`, then go on with the first part not marked done.

| Part | State |
|---|---|
| A. Five pictures in their places | see below |
| B. Search engines and AI assistants | not started |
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
