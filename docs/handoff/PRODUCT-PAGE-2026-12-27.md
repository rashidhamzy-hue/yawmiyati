# Product page: said once, clear in ten seconds, honest when out of stock (27 Dec 2026)

Branch `claude/keen-cori-v9lurt`, started from PR 818's branch with `main` merged in. **Merge order: 818, 812, then this one.** Nothing here was
merged, applied to the database or checked live. No price and no offer rule changed. Owner files (`src/components/owner`, admin routes) untouched.

Status: CI-style checks passed locally; the migration is DATABASE-TESTED on a local copy; nothing is VERIFIED LIVE.

## A. The facts box

Cause: `DoorFacts` drew three short facts, then a fold that said the same three in full, ending in a link to a page that said them again.

- Three rows: payment, delivery, returns, one short line each. Delivery and returns open **in place**; the short line gives way to the full sentences,
  each on its own line. One link, «سياسة المتجر كاملة».
- Oman and Iraq have one delivery sentence only (no time is confirmed): it stays in the row and the row opens only what is new.
- Kept word for word: the city delivery times, the 7, 14 and 15 day windows, «حقوقك النظامية محفوظة», «احتفظ برقم الطلب», Egypt's «لا يمكن فتح الطرد
  قبل الدفع», one fee for the whole order. `consistency.test.tsx`, `product-page-template.test.tsx` and `owner-decisions-2026-12-26.test.tsx` hold them.

## B. The whole page

| Seen before | Now |
|---|---|
| The delivery fee stood under the price, in the total box and in the bar | Under the price, and in the fixed bar; the box says the total only |
| The same sentence in the benefit line, benefits, description and answers | `sayOnce` (`src/lib/store/say-once.ts`) draws a line only if no other line says it already. Never drops a caution, a figure or a negation. The approved page in the database is not changed |
| A computer screen left an empty space under the pictures | The benefits stand there, beside the buy box |
| 56 px kept empty under the order button | 16 px, the ordinary spacing; the note takes room only when it says something |
| A video cover looked like a second identical photo | Its own dark cover with a play sign |
| The consent box lay over buttons on a computer | An ordinary block at the top on product, set, cart and order pages, at every width |
| The section linked twice, the policy twice | Once each |

Other pages, repeats and spacing only: help and policy pages lost the facts box above answers that say the same; the section page lost a slogan and a second
introduction; the set page lost the box that added the saving up again and two of three links per piece; the order page on phones shows the total once above
the bar. Cart, search and offers needed no change.

`src/test/said-once.test.tsx` fails when a page draws a line twice, links to one place twice, or uses the same link words twice: eight kinds of product in
five stores, the stored real pages, the facts box, help and policies. Checked by switching `sayOnce` off: 7 of its tests fail.

## C. Products that are not on sale

Migration `supabase/migrations/20261231100000_product_page_status.sql` (after every waiting one), test `docs/product-page-status-test.sql`.

| Situation | Answer |
|---|---|
| Out of stock, missing from a sync, held for its price or its order site | **200**: pictures and text, «غير متوفر حاليًا», no price, no button, four products in stock, `OutOfStock` |
| Out for more than 60 days, or ended for trade (dearer than market, duplicate, under the floor) | **301** to a very close product on sale, else **410** |
| Off sale for safety, a brand copy, a claim, a wrong page or picture, or **any reason the database does not recognise** | **410** at once, none of the old text |
| Never on sale here | **404** |

- "Very close" is strict: same section, price between half and double, and the same main picture or most of the title words; never a pair a reviewer called
  different. Otherwise 410.
- The four products are called «منتجات مشابهة» only when all four are the same kind of thing; otherwise «منتجات متاحة من القسم نفسه».
- It cannot be ordered: an old cart marks the line and blocks the order; a direct request, alone, beside others or inside a set, gets 409 and writes nothing
  (`order-submit.test.ts`, `product-status.test.tsx`).
- Lists, search, shelves, sets, feeds, helper and sitemap read the catalogue only, so it leaves them, as before. Its canonical address stays its own. When stock
  returns the catalogue has it again and the ordinary page returns by itself. Indexing stays off everywhere.
- **When the Taager sync is too old**: every product page stays open with 200 and «غير متوفر حاليًا»; the 60-day count stands still; set pages no longer turn
  404 (they did); the sitemap answers 503 "try later" rather than an empty list. Nothing can be ordered. A sync that covers under half of a store counts as old.
- The 60 days start on the day the migration is applied: before that nobody recorded when a product left.
- Without the migration (or if its read fails) the store answers 404 as today, so the order of deploy and migration cannot break anything.
- The Worker keeps an answer for 30 minutes (2 hours if the database is down), so a page taken off sale for safety can stay readable that long. The order
  endpoint always asks the database live.

## Tests

- Speed on the local shop (Lighthouse 12, phone, median of 3, before → after): product page 99 → 99, largest paint 1.98 s → 1.98 s, no layout shift;
  section page 99 → 99, 1.98 s → 1.98 s. Accessibility 100 on both.
- Unit tests: 2,091 passed in 220 files. Database tests: 77 of 77. Scale (500 products per store): every visitor read 5 ms or less.
- Guards passed: market dictionaries (one exception, exactly «غير متوفر حاليًا»), brand, contrast, style census, right-to-left, storefront truth, simulation and
  release boundaries, offer fixture isolation, supplier figures.
- 270 pictures before and 270 after: 18 pages, five stores, 360, 390 and 1280 px (`scripts/local-shop/page-shots.cjs`). No tap target under 44 px, nothing wider
  than the screen. A selection is in `docs/handoff/product-page-shots/`.
- Order button on a phone: 16 px higher on ordinary products; on a computer 24 px higher.

## Still weak

1. Pages that say one fact in **different words** ("stops by itself" and "stops automatically after 10 minutes") still do. A rule cannot join them safely;
   the page texts need an edit, one store at a time, after 29 December.
2. With quantity prices the order button starts about 980 px down on a phone. The fixed bar carries price and button from the first screen.
3. The Saudi knee massager's own main photo (in the saved copy) prints «تخفيف آلام الركبة» and names of illnesses. That is a medical claim in a picture: the product needs a clean
   photo or should be hidden. Not changed here.
4. In small sections the four products can be unlike the missing one. They are then only called "from the same section".
5. Retire reasons are free text. An unusual trading reason gives 410 instead of 301: the safe side, but a lost redirect.

## 29 December, step by step

**Replaced by the one list in `ADS-SOCIAL-2026-12-28.md`.** Kept for its details.

1. Merge PR 818, then PR 812. Merge `main` into this branch with a normal merge commit, wait for green checks, merge this one.
2. Apply the waiting migrations in number order with **Staging SQL** (`kind=migration`), and last `20261231100000_product_page_status.sql`.
3. **Staging SQL**, `kind=test`, `product-page-status-test.sql` (it rolls back).
4. Read-only check: `select b.store_code, public.listing_pause_class(b.paused), count(*) from brain_listings b where b.paused is not null group by 1,2 order by 1,2;`
   and read a few rows of each class before trusting them.
5. After 30 minutes open one product of each kind: out of stock (200), a retired duplicate (301 or 410), one taken off sale for safety (410), an invented address (404).
6. Run "Staging storefront QA (live)" (30 pages per store at most), "Shopping probe (live)", then "Lighthouse staging".
7. If anything is wrong: revert this pull request. The migration can stay; nothing else reads it.
