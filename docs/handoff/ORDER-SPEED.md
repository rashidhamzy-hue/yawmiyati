# One order works out only its own basket (30 Dec 2026)

**State: PREPARED, NOT APPLIED.** Migration `20270110090000_order_basket.sql` is not on the real database and the order function is not deployed. Tested on a
practice copy with as many made-up products and offers as the real stores have. Ordering stays off.

## 1. The cause

An order asked two questions, and both worked out the **whole store** for every order: `public_store_offers_live` and `order_catalog`. The rules are built on each
other, and each asks again for "the store's products". One Saudi product's price worked out all Saudi products 17 times, the offers 4 times more: **21 times the whole
store for one order**. The order function gives each question 10 seconds; the first took 8 and the second 17 to 18, so the shopper only ever got "try again".

The pages never had this problem: their rebuild works each step out once. Reading that prepared copy would have been fast too, but a shopper could then be charged an old price.

## 2. The change

`order_basket(store, products, sets)` answers both questions at once:

1. It finds the products that can change this basket's prices (`order_basket_scope`, `order_basket_family`): the basket; the products of its sets; Taager's packs of the same
   product; for a daily offer, the day's other offers (a day shows a limited number) and the sets that hold them.
2. It takes along the store's thinnest product that is on sale: the store's free delivery depends on it.
3. The **same rule functions** run as for the pages; they only see those products, and each step is worked out once. There is no second copy of any rule.

Everything is read live in one moment of the database. Nothing is stored, and the narrowing ends with the question. Without it (pages, nightly work, audit) every function works
on the whole store exactly as before. **A new rule that makes a price depend on another product must add that product to `order_basket_scope`**; the automatic check fails if it is forgotten.

## 3. Times on the practice copy

| Store | Before: the two questions | After: the one question | The whole order, slowest of 9 (300 ms of it is the pretend order site) |
|---|---|---|---|
| Saudi Arabia | 11.2 s | 0.15 s | 0.59 s |
| Egypt | 2.7 s | 0.05 s | 0.40 s |
| Iraq | 2.6 s | 0.04 s | 0.41 s |
| UAE | 1.2 s | 0.04 s | 0.39 s |
| Oman | 1.2 s | 0.04 s | 0.38 s |

On the real database before (risk audit, 30 Dec): Saudi Arabia 17 to 18 s plus 8.2 s, Egypt 5.6 s. The real database is about half as fast as the practice copy.

| Rush | Target | Result |
|---|---|---|
| 50 at the same moment, Saudi Arabia | each under 3 s | 2.4 s |
| 50 at the same moment, Egypt | each under 3 s | 1.4 s |
| 300 orders, Saudi Arabia, sent in 30 seconds instead of 5 minutes; every fifth pressed twice, 12 answers of the order site lost | none lost, none double | 300 kept, 300 at the order site, 0 double, slowest 0.8 s |

## 4. The proof

`scripts/order-speed-sim.ts` (automatic check `order-speed`):

- `--same --all`: every product and every set of the five stores, one basket at a time, and 60 mixed baskets a store: 2,938 baskets with stock control off and
  2,938 with it on, each compared with the whole store's own answer: quantity prices, packs, pairs, daily offers, free delivery, low and closed products. **No difference.** Then six
  switches on a sample of all five stores (quantity prices, sales and pairs not trusted; a late sync; smart pricing; delivery in the prices; stores not shown): no difference.
  In every pull request the same runs on a sample (`--same`, about 1,030 baskets).
- `--speed`: the limits above, and one that no slow or fast machine can change: each step runs once for an order.
- `docs/order-basket-test.sql`: closed to visitors, the narrowing ends with the question, same answers, same thinnest product.

`scripts/g1-rehearsal.ts` plays `G1-RUN-SHEET-UAE.md` with the SQL written in it.

## 5. Going live (only after the owner writes that the stock session has finished)

Not between 05:00 and 06:15 Beirut, and never beside a sync: building the small index stops catalogue writes for a moment.

1. Bring in the newest `main`; repeat all checks. If the stock session changed one of the changed functions, the migration stops with "expected the text once" and changes nothing.
2. A backup from the last 24 hours exists.
3. Merge. **The merge deploys the order function, which asks `order_basket`: until step 4 it can only answer "try again".** Ordering is off in every store, so nobody notices.
4. Staging SQL: the migration, then `order-basket-test.sql` and `access-closed-test.sql`.
5. Measure one store at a time. It changes nothing (put the store's code in place of `om`; then `ae`, `iq`, `eg`, `sa`):
```sql
explain (analyze, timing off) select public.order_basket('om', array(select b.listing_id from public.brain_listings b where b.store_code = 'om' and b.paused is null order by b.sku limit 1), '{}');
```
6. Compare one store's answer with the old functions, which stay in the database. A whole Saudi answer takes 25 seconds, so with one or two products only.

**Undo:** revert the pull request (the order function goes back to the two old questions, which stay in the database), wait for the deploy, then apply `docs/handoff/undo/order-basket-undo.sql` as a new
migration. Tested: afterwards all 558 functions and every index are exactly those of before.

## 6. Not proven

- **The real database**: nothing was measured there after the change. It is smaller and slower than the test machine and also serves pages, sync and Telegram, so 50 at the same moment can take longer than 2.4 s there.
- The way through Supabase's web address (some tens of milliseconds a question) and the start of a sleeping order function.
- A real order site: its answer takes as long as Hostinger needs. A real order to Taager: that is G1.
