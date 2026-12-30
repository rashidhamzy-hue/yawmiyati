# One order works out only its own basket (30 Dec 2026)

**State: APPLIED 30 Dec 2026, 12:46 Beirut.** Migration `20270110090000_order_basket.sql` is on the real database and the order function that uses it is deployed. Ordering stays
off. Sections 3 and 4 were measured on a practice copy with as many made-up products and offers as the real stores have; **section 5 on the real database**.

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

`scripts/g1-rehearsal.ts` plays `G1-RUN-SHEET-UAE.md` and `G1-RUN-SHEET-SA.md` with the SQL written in them.

## 5. On the real database (30 Dec 2026, read only, no order)

| Store | Before: the two old questions, one product | After: `order_basket`, the same kind of basket | First question on a new connection |
|---|---|---|---|
| Saudi Arabia | 27.7 s (23.7 + 4.1) | 0.09 s (with a daily offer 0.14 s) | 0.26 s |
| Egypt | 6.3 s (5.3 + 1.0) | 0.05 s | 0.32 s |
| Iraq | 3.5 s (2.8 + 0.7) | 0.05 s | 0.33 s |
| UAE | 2.4 s (2.1 + 0.3) | 0.04 s | 0.20 s |
| Oman | 2.0 s (1.7 + 0.3) | 0.04 s | 0.62 s |

Five at the same moment in Saudi Arabia, six rounds, through Supabase's address from GitHub's computer (an almost empty question to the same place takes about 0.2 s of road; one basket
alone about 0.3 s): middle 0.41 s, slowest 0.85 s, each round finished within 0.64 to 0.85 s.

**50 at the same moment on today's server: no, not under 3 s.** It works through roughly 8 to 12 Saudi baskets a second, so the last of 50 would wait an estimated 4 to 7 s for the price step alone
(limit 10 s), plus the other steps of an order. About one order a second is well inside that. For 50 under 3 s: a server size with its own processors (Supabase "Large", 2 processors, is
borderline; "XL", 4 processors, has room), then a real test. This is calculated from five at once, not tried.

- **Same answers:** 27 baskets (five or six a store: a quantity price, a mix, four products, a pair, a pair and two products, the day's offers in Saudi Arabia and Egypt), each compared with the two
  old functions in the same moment: every price, quantity price, pair and free-delivery amount the same.
- **Same stores:** products, prices, offers and whole pages of the five stores have the same fingerprint as before; all but the UAE were rebuilt after the change and still have it.
- `order-basket-test.sql` and `access-closed-test.sql` passed on the real database. The backup of 29 Dec, 21:32 Beirut, was confirmed first.
- To measure again: workflow "Order speed (live)" (`scripts/order-speed-live.mjs`): each store one at a time, then five at once in Saudi Arabia, through Supabase's address like the order function.
  Reads only. Not beside a nightly run, a sync or a live check.

**Undo:** revert the pull request (the order function goes back to the two old questions, which stay in the database), wait for the deploy, then apply `docs/handoff/undo/order-basket-undo.sql` as a new
migration. Tested: afterwards all 558 functions and every index are exactly those of before.

## 6. Not proven

- **50 orders at the same moment on the real server**: not tried (at most five at once were allowed); the estimate is in section 5.
- The start of a sleeping order function.
- A real order site: its answer takes as long as Hostinger needs. A real order to Taager: that is G1.
