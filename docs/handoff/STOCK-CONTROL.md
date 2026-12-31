# Stock control: never sell more pieces than Taager is expected to have (30 Dec 2026)

**State: APPLIED on 30 December 2026, 08:29 UTC. OFF in every store** (owner's yes for the merge and the database only). Log: `SESSION-27.md`. Steps 1 to 3 of section 6 are done; steps 4 to 8 are the owner's.
Status words: the database part is DATABASE-TESTED, on the practice copy and on the real database (`stock-control`, `access-closed`). No store runs with it, and the bookmark's stock run has met only a pretend Taager: neither is VERIFIED LIVE.

## 1. What was found (real database, read only, 30 December)

| Claim | Result |
|---|---|
| `stock_pieces` is an exact number or the low end of Taager's range; Iraq has none | True. The exact number comes only from a product's own page; the lists give a range. 286 Iraqi products on sale, no count for any |
| Nothing compares an order with the pieces left | True. The only limit was 6 pieces a line, and earlier orders were never counted |
| Under 20 stops ads, and hides only when the sync is late | True |
| **0 pieces but orderable** (5 on sale) | Taager's list says "less than 10" and an older page reading said 0. Really 1 to 9 pieces are left. Counted as 1 |
| **99999** (27 Egyptian products, one 1111111111111) | A placeholder on products Taager has closed. All 27 cannot be ordered. Any number of 10,000 or more is ignored |

## 2. The rule

**Pieces left for us = Taager's last count − our orders that are not in that count yet − a safety stock.** One function answers it: `stock_left(store, skus)`. The order, the pages, offers, ads, Telegram and `/admin` all read it.

- **Our orders** are kept in `stock_holds`. An order leaves the sum only when a count was *read* after Taager took its pieces (with 30 minutes to spare), so it is never subtracted twice and never forgotten. Cancelled, refused, unreachable and out-of-stock orders give their pieces back.
- **When Taager takes the pieces** is a setting per store (order arrives / confirmed / shipped). Until a test order proves it, it stands on "shipped", which is safe whichever is true: it can only sell a little less.
- **Safety stock** = how many others buy a day × age of the count in days × 2. The speed is the larger of Taager's movement over 14 days without our own orders, and the drop between the last two counts.
- **Check and reserve** happen inside `order_begin`, in the same step as the order, with a lock per product. The same order pressed again keeps its first reservation.
- **An order that waits for the owner reserves nothing.** Its pieces are checked and reserved when it is sent on (`ORDER-NEVER-LOST.md`, section 7).
- **Packs, pairs, sets, bundles** are counted in the pieces inside them (`stock_parts`).

| Step | When | What happens |
|---|---|---|
| normal | 20 pieces or more for us | nothing |
| low | under 20 (back to normal from 30) | no ads, no quantity price, pair, set or daily offer; at most 2 pieces an order |
| closed | none left | hidden like a product that is out of stock, with its page saying «غير متوفر حاليًا». Back by itself after a later count with enough, or when cancelled orders give back 3 or more |

A shopper sees a limit only when it stops the order: "at most 2 pieces of this product in one order now". No page says "only 3 left".

**Ordering and stock control go together (owner, 30 Dec 2026), enforced in the database:** a store cannot open while its stock control is off (`stock_control_off`), and stock control cannot be switched off while the store is open (`ordering_open`). It holds for every way of writing: `/admin`, a migration, a new store. `/admin` says in plain words what to do first. Both switches pressed in the same moment, 60 times: never open without it.

**No count (Iraq):** 3 pieces a product until the next sync. **Pieces Taager promised** ("lock"): typed in `/admin`; the store then sells exactly up to that number, for at most 30 days.

## 3. What was proven (practice copy, `bun scripts/stock-control-sim.ts`, 50 checks, 0 problems)

| Scene | Pieces | Orders asked | Accepted | Refused | Oversold, our fault |
|---|---|---|---|---|---|
| 500 orders in minutes (600 pieces asked) | 300 | 500 | 250 (300 pieces) | 250 | **0** |
| 100 orders at the same moment | 10 | 100 | 10 | 90 | **0** |
| The same order pressed 20 times | 10 | 1 | 1 (one reservation) | 0 | **0** |
| 10 syncs in the middle of a rush, five settings | 100 | 200 | 100 | 100 | **0** |
| 10 of the orders cancelled or not reached, their pieces sold again | 40 | 81 | 50 (40 kept) | 31 | **0** |
| Packs of 3, a set and pairs sharing two products | 50 + 40 | 120 | 22 (76 pieces) | 98 | **0** |
| Iraq, no count | unseen | 50 | 3 | 47 | **0** |
| Iraq, 100 pieces promised by Taager | 100 | 150 | 100 | 50 | **0** |
| Sync 49 hours late, others bought 20 | 60 | 40 | 19 | 21 | **0** |
| The order site fails | 6 | 11 | 6 pieces | 2 | **0** |
| *Wrong setting on purpose: "order arrives" while Taager takes at shipping* | 100 | 200 | 160 | 40 | *60* |

The last line is why the setting is changed only after a test order shows it.

**Everywhere at once** (`one-change-sim.ts`): when our own orders take the last piece, page, category, search, home, offers, sets, suggestions, cart, order form, order site, assistant, feeds, structured data, `/admin`, Telegram, deal list and ad list all say so within one minute, before any rebuild, in the five stores; and it is back in all of them when the orders are cancelled.

**Speed and size**, off → on:

| | Off | On |
|---|---|---|
| One order of two products in the database, middle / slowest 5% | 4 to 6 / 13 to 16 ms | 13 to 14 / 18 to 19 ms |
| Rebuild of a store with 1,300 products | 385 ms | 394 ms |
| Nightly offers step, 1,300 products | 305 ms | 300 ms |
| New work: reading the counts after a sync / the check every 2 minutes, per such store | – | 170 ms / about 110 ms |
| Size of the six tables, 1,300 products | – | 0.4 MB; 20,000 orders add 3 MB, old ones are removed after 45 days |

So an order takes about 9 ms longer in the database, which nobody notices beside the network. It is not "no slower"; it is 9 ms.

## 4. The honest risk that stays: other sellers

Taager's stock is shared with thousands of sellers and Taager reserves nothing for us. **Our own orders can never pass the last count; other sellers can still empty it after that count.** The size of the risk depends on one thing nobody has proven: when Taager keeps a piece for our order.

A product with 300 pieces, we sell 10 an hour; orders of 100 that Taager could not fill:

| Others buy | Count once a day | every 4 hours | every hour | every 15 minutes |
|---|---|---|---|---|
| **If Taager keeps the piece when our order arrives** | | | | |
| 3 or 40 a day | 0 | 0 | 0 | 0 |
| 10 an hour (viral for them too) | 29.5 | 0 | 0.1 | 0.1 |
| 60 an hour | 68 | 4.2 | 0.2 | 0.3 |
| **If Taager takes it only when it ships, a day later** | | | | |
| 3 a day | 0 | 0 | 0 | 0 |
| 40 a day | 1.6 | 6.6 | 7.3 | 7.7 |
| 10 an hour | 79 | 69 | 70 | 71 |
| 60 an hour | 100 | 100 | 100 | 100 |

In the second case more counts do **not** help: the pieces go after we sold them. Only pieces that Taager promises us do. That is why the rush alarm says "ask Taager to lock pieces". The factor 2 was chosen with the same simulation (orders of 100 not filled: factor 0 → 9.8, 1 → 1.7, **2 → 0.2**, 3 → 0.1), and Iraq's limit of 3 too (1 → up to 0.6, **3 → up to 1.9**, 5 → up to 3.2, 12 → up to 5.7).

These are models with made-up speeds, not measurements of Taager.

## 5. The bookmark's stock run (sync v14)

Mode `stock`: prices and stock from the main lists only, no product pages, for all five countries, repeating every N minutes while the tab stays open (10 at least).

- **Time: about 5 to 6 minutes for all five** (estimated from the list part of earlier real runs: Saudi Arabia 2:41, Egypt 1:32, Iraq 0:46, UAE 0:34, Oman 0:17). On a slow Taager day up to about 15. The mode itself has run only against a pretend Taager.
- **Normal day: every 4 hours (240).** Before ads and on busy days: every hour (60). **During a rush: every 15 minutes (15).**
- It is never a full sync: it adds no product, calls none missing, does not move the "last sync" clock, and starts the work after a sync only when a price changed. **The daily quick sync is still needed**, also for products that are not in the main list.
- With the lists only, "less than 10" stays "at least 1": the store then closes such a product after one piece until the next quick sync reads its page.

## 6. Go live (steps 1 to 3 done on 30 December; nothing more before the owner's yes)

1. **Done.** Merge the pull request. The storefront and the brain, daily and order functions deploy by themselves and change nothing: every switch is off, and the code works without the new tables (tested).
2. **Done.** Claude: apply `20270109090000_stock_control.sql` with Staging SQL, never beside a nightly run. Before it, run `docs/stock-control-test.sql` on a like-live practice copy again; after it, `stock-control` and `access-closed` on the real database.
3. **Done.** Claude: after the migration, run the workflows "Deploy owner channel functions" (the two new Telegram messages) and "Deploy owner pages function" (the reason "closed for now").
4. **Owner:** replace the sync bookmark with `tools/taager/sync.bookmarklet.txt` (v14). Run one quick sync, then one `stock` run, and look at the minutes.
5. **Owner, with the test order of each store (G1):** write down Taager's number for the product (a) before the order, (b) right after it arrives, (c) after Taager confirms, (d) after it ships. The moment it drops is the answer. Use a product with an exact number and little movement.
6. **Owner:** `/admin` → Settings → Stock control → Choose a store: say when Taager takes the pieces, then "Switch on". Oman first (small), a day later the others.
   Expected on the first day, from the counts of 30 December: Saudi Arabia about 250 to 290 of 1,246 products low and 210 closed (**those 210 cannot be ordered at Taager today either**; up to 274 closed when the count is two days old). UAE about 48 low, 1 closed. Egypt about 60 low, 2 closed. Oman 29 low, 2 closed. Iraq none, limit of 3.
   **Done for Saudi Arabia and the UAE on 31 December 2026** (owner's yes; `20270123100000`, `20270123110000`): right after it Saudi Arabia had 20 products fewer on sale (few pieces left), the UAE none.
7. Ordering opens only after step 6 in that store: the database refuses it before.
8. The customer's note on the order page ("Show note") is its own switch and can wait. No message is ever sent to a customer: the owner copies it.

**Undo:** "Switch off" in `/admin` (while the store takes orders: "Stop ordering" first). At once no order is compared, no step and no count is left, and the store shows what it showed before (tested). The tables can stay. A complete undo of the database part is `stock-control-undo.sql` (tested on the practice copy: every function, table and rule is again as before): copy it into a new migration, merge, apply with Staging SQL. It throws away what stock control has counted and refuses while a store is open. To stop the check as well: `select cron.unschedule('yawmiyati-stock');`. The old bookmark (v13) keeps working.

## 7. Rush alarm and orders Taager cannot fill

- **Rush:** 5 orders or more in 3 hours, and 4 times faster than the product's usual day, with or without ads. ONE Telegram message per product in 24 hours, several products together: orders today, pieces left, when it runs out, what to do. Nobody contacts Taager for the owner.
- **Not filled:** the order site says out of stock → the product closes until a later count shows at least 10 pieces, the owner gets one message with a polite Arabic text and a similar product in stock. The same is in `/admin` with "Copy message" and "Done". Nothing is sent.

## 8. Not proven

- When Taager takes a piece off its count (step 5). Whether Taager locks pieces for a seller at all.
- How the order site words "out of stock" for a real order: the reasons already known to the store are used.
- The stock run on the real taager.com, its minutes, and whether Taager slows down a tab that repeats every 15 minutes. If it answers with errors, go back to 60.
- Real speeds of other sellers in a rush. A product that emptied very fast between two syncs counts as a fast seller for about a day: when it is back it may stay closed until the count is fresh. That is the careful side.

## 9. Where things are

Migration `20270109090000`; `scripts/stock-control-sim.ts` (`--risk` for section 4); `docs/stock-control-test.sql`; `src/test/stock-control.test.tsx`; `_shared/channel/stock-words.ts`; `OwnerStock.tsx`; `tools/taager/sync.js` (`runStock`), tested by `taager-sync-run-qa.cjs stock`. Numbers of the rule: table `stock_rules`, one line per store.
