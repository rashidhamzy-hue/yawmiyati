# Session 24 (28 and 29 December 2026): pull request 833 live, first full Taager sync, and its faults

Read this first, then `CLAUDE.md`. The step list was `ADS-SOCIAL-2026-12-28.md`, section 7: parts A to E are done, except step 11 (on hold). Part F is done up to step 22. **Part G is not started.**

## 1. What is live

- Everything of pull request 833: one offer system, owner pages, order protection, customer form, Telegram bot, ads and social media (built, switched off), one version per store, "In sync with Taager". Merged after it: 840, 842 to 849, 851 to 854 (840 to 850 are fixes found on the real database).
- Telegram is connected, the customer form and the robot check work, "Decide waiting orders for me" is on. A summary goes out only on days with an order, a customer message or a problem.
- Never sold: hemp, hashish, cannabis, CBD in every store. A product whose first picture was not approved is hidden, however it comes back.
- **Off, as before:** ordering, indexing, ads, posts, paid AI. Every money amount is empty.
- Database 252 MB (limit of 500; stop at 350). Last hand-made backup: run 52581622081, 29 Dec 18:05 UTC, before the faster refresh. The nightly backup runs too.

## 2. The first full sync (29 December, 12:21 to 16:19 UTC) and the fault in it

All products of the five stores were stored (sa 4,408, ae 331, om 288, eg 1,119, iq 633 rows). On sale after it: sa 1,048 (one duplicate retired since), ae 89, om 89, eg 266, iq 217.

**The Saudi lists were not stored.** The table allowed places 1 to 1000; the Saudi quantity list has 2,930 products, and one failed list stopped the other five. The button still said "Everything is complete", and the session's own report missed it. Fixed in 851:

| Before | Now |
|---|---|
| place 1 to 1000 | 1 to 5000, the size the import accepts; the deal list had the same old limit and goes with it. No other limit under 5,000 was found |
| one failed list undid all six | each list is stored on its own and answers for itself |
| green box | the owner page and the button (v13) turn red and name the part; "In sync with Taager" says no; one Telegram line names it |
| | an older reading never replaces a newer one; a file that was already imported can bring its lists again and changes no product |

**About 280 Saudi offers went off sale that day because of the new offer rules, not because lists were missing.** 226 keep under 12.5% of what the shopper pays, 25 belong to products that are not featured, 24 are not cheaper than buying singly, 4 save too little, 1 set holds a product that is not featured. No offer rule reads the lists. Checked again on 29 December in the evening: all 280 still fail the same rule, so nothing was restored.

## 3. The three fixes

1. **One cost, one level.** The price audit now judges a product at the profit level the price step saved for it (13 false flags: 11 Egypt, 2 Saudi; all 13 pass at their own level). Daily offers count refused orders at the same rate as the audit. The four Egypt daily offers of 29 and 30 December that earn US$2.90 to 2.96 were planned before the fix and end by themselves.
2. **UAE 12398** (three mask sticks): the page says the main picture shows all three; the picture check of the UAE shows 0.
3. **The 20 Saudi look-alike pairs**, compared picture by picture: 19 are different products; **17566 was the same beige table with two chairs as 21892** and is retired (21892 has more stock). `store_twin_candidates('sa')` shows 0.

## 4. The slow store refresh

**Why.** One refresh asks eleven times "which products are on sale, and which are a pack of another", and each answer checks every product again. Part C added checks to that question, so each of them was paid for eleven times. One answer for Saudi Arabia (1,578 products) takes about half a second. Measured one by one, fastest of four, in milliseconds:

| New check since part C | One answer |
|---|---|
| over Taager's highest price | up to 360 (the function behind it asks another one twice per product) |
| keeps the share of what the shopper pays | 65 |
| under Taager's lowest price | 24 |
| contents of a bundle | 17 |
| first picture approved | 4 |
| flexible profit level | 3 |

The daily-offers calculation is not the cause. When something else works at the same time the refresh gets far slower: on 29 December one reached the two-minute limit (15:12 UTC, during the sync; the next minute did it) and one took 85 seconds (17:35 UTC, during two tests).

**The fix, LIVE since 29 December, 18:15 UTC (owner's yes).** The question is asked once per refresh and the answer kept for that refresh only, and the highest price is worked out in one step. Orders, the owner page and the nightly steps still get a new answer each time. It is migration `20261231200000_refresh_once.sql` (pull request 854, Staging SQL run 52583410719). To undo it: `undo-refresh-once-2026-12-29.sql` in this folder.

**Proof on the real database before it was applied** (a test that undid itself, Staging SQL runs 52577799136 and 52578009813; everything undone). Cards, pages, offers, daily offers, colours, moved addresses, the reason of every hidden product and Taager's highest price of every product were exactly the same in all five stores, both times. Milliseconds:

| Store | Run 1: today | with the fix | Run 2: today | with the fix |
|---|---|---|---|---|
| Saudi Arabia | 11,674 | 7,230 | 13,527 | 4,546 |
| UAE | 1,346 | 676 | 1,469 | 933 |
| Oman | 1,061 | 683 | 1,274 | 541 |
| Egypt | 3,114 | 1,230 | 2,948 | 1,632 |
| Iraq | 2,697 | 1,001 | 2,707 | 1,203 |
| All five | 19,892 | 10,820 | 21,925 | 8,855 |

**After applying.** The copies made at 18:05 UTC (old way) and 18:15 UTC (new way) were compared: products, offers, daily offers, pages, moved addresses, the hidden reasons and Taager's highest price of every product are exactly the same in all five stores. The real times, in milliseconds:

| Store | Before (18:05 UTC) | After (18:15 UTC) | After (19:14 UTC, ordinary hourly refresh) |
|---|---|---|---|
| Saudi Arabia | 13,435 | 7,650 | 7,819 |
| UAE | 1,373 | 2,879 | 1,687 |
| Oman | 1,503 | 941 | 806 |
| Egypt | 3,369 | 2,294 | 2,267 |
| Iraq | 2,576 | 1,859 | 1,863 |
| All five | 22,256 | 15,623 | 14,442 |

About a third faster, and the same content again at 19:14. The UAE is not faster: it is refreshed first in every run, so it probably pays for the start of the run (not proven). No error in the database log since the change.

Step 11 (`20261231160000`, refresh every 20 minutes) stays on hold (owner, 29 December). What is left in Saudi Arabia is mostly reading Taager's quantity prices (0.5 s), which is older than part C.

## 5. Rules learned

- After a sync read `taager_list_reads` for all five stores and the box of every country. A part that is missing in the report is a fault.
- One simulation passed only before 13:00 UTC (it mixed a pretend noon with the real clock). Tests that pretend a time must use it everywhere.
- Run one staging test at a time. Two at once, together with the every-minute refresh, made one Saudi refresh take 85 seconds.

## 6. Everything still open

**Needs the owner**
1. ~~Load the Saudi sync file.~~ Done on 29 December in the evening: best_seller 25, featured 25, list:offers 60, list:discount-on-quantities 2,930, list:second-in-placement 596, list:new-arrivals 100, all six complete and none missing. It changed no product row and no price: the last write of Saudi products stays 15:16 UTC, the sync itself.
2. Replace the "Taager sync" bookmark with v13 (`tools/taager/sync.bookmarklet.txt`) before the next sync. v12 cannot turn red. Then sync `all`, `quick`, once a day.
3. Step 11 (`20261231160000`) **stays on hold** (owner, 29 December, evening). The faster refresh got the owner's yes (section 4).
4. Later, together with the new products (owner): "Taager add all" (v9) for EG030501NAAF99 in Egypt, OM030401KN0000BH in Oman, SA030402BVO199 in Saudi Arabia.
5. Part G, the new products: **not yet** (owner). First the merges of point 15, then lighter product builds, then the products, Egypt first, waves of 50.
6. Iraq's dollar rate stays at 1,515 for now (the Baghdad market is near 1,684). **Must be decided before any ads in Iraq.**
7. Launch blockers, unchanged: a real test order in each store except Iraq, proof of Taager's quantity prices and delivery fee, then ordering and indexing on. No launch before 15 January.

**For the next session**
8. After the nightly run of 30 December: the price audit must show no `profit_under_floor` for a flexible product; integrity, pictures and look-alikes must show 0 in all stores.
9. "In sync" says no in all five stores because of list differences: Saudi Arabia 119 (counted since its lists are stored, 18:41 UTC), UAE 12, Oman 24, Egypt 224, Iraq 59. Nearly all are products whose own Taager page shows a quantity or second-product price while Taager's list page does not name them; Egypt also has 32 products whose list price is not their page price. No customer price uses these discounts while "Taager discounts proven" is off. Look at a sample and decide which side is right.
10. Old market evidence (`stale_evidence`): sa 58, ae 12, om 1, eg 23, iq 3. Duet's check comes before ads.
11. 11 products show another section than their build names: ae 16887; om 21245, 15992, 11593; sa 12952, 12307, 17612, 7957, 16364; iq 20861, 20798. The shown section is the one a session confirmed.
12. Hidden until a picture is approved: sa 15012. Off the store by decision: sa 21359. Missing from Taager's list: ae 22957, om 21469, sa 23016. Out of stock: sa 18594.
13. Quantity offers and sets are made with the store's standard cost of refused orders, the audit uses the measured one. No flag so far; same small difference as fix 1.
14. Two SQL tests are not in CI because they need sign-in rights: `commercial-review-concurrency`, `assistant-budget`.
15. **Tomorrow, a new session merges** 835 (helper and desk), 836 (only Taager's offers) and 838 (safety net 2), together with the three branches of the table below. 834 (videos) waits until videos restart. `20261229112000` stays left out.
16. "In sync" itself needs 17 to 20 seconds for a busy store; it runs once an hour per store. The refresh fix makes part of it faster; measure again after it.

**The branches for tomorrow, compared with main on 29 December** (all under `claude/`; read only, nothing merged):

| Branch | Migrations | Conflicts with main |
|---|---|---|
| `keen-pasteur-xrvoly` (835, helper and desk) | 20270103090000 | CI list, CLAUDE.md |
| `taager-only-offers-2027-01-02` (836) | 20270102090000 to 094000 | CI list, CLAUDE.md, `sim-db.ts`, `daily-offers.test.tsx`, `price-audit.ts`, `learn/daily.ts` |
| `safety-net-br2uit` (838) | 20270107090000 to 093000 | `product-page-status-test.sql`, `ads-month-sim.ts`, `sim-db.ts`, `one-change-sim.ts` |
| `modest-fermat-g2jm13` (smart pricing, no pull request) | the five of 836, and 20270104090000 | the same as 836 |
| `upbeat-goldberg-lwxueb` (one-step order, no pull request) | 20270105100000 | none |
| `peaceful-bell-ifefvr` (tracking, no pull request) | 20270106090000 to 092000 | none |

- Smart pricing already contains 836: merge 836 first. The migration numbers give the order: 836, 835, smart pricing, one-step order, tracking, 838.
- In `price-audit.ts` and `learn/daily.ts` keep both sides: this session's fix 1 (section 3) and theirs.
- 836, smart pricing and 838 change `brain_listing_state_base`, and 838 also `public_snapshot_refresh`, piece by piece in the live text, so the faster refresh stays. After each, compare the stores again as in section 4 and watch `public_snapshot.build_ms`.
- Each database step needs a hand-made backup first; never 03:15 to 04:05 UTC. The branches may have moved since: look again.

**Not proven:** a real order reaching Taager; Taager applying its quantity prices, second-product prices or delivery fee; ads and posts on real accounts; the red box of v13 on the real taager.com (tested against a pretend one).

## 7. Tests whose pretend data or wrong assumption was changed (none checks less)

- `product-page-status`: invented titles; runs on the UAE store.
- `taager-sections`, `taager-bundle-stock`: clear the real lists inside the test. `taager-categories`: makes real Saudi products four days old inside the test.
- `owner-channel`: practice copy only, so it can never write to the real bot. `sim-db.ts`: its own connection for a transaction; simulations use a protected connection like the API's.
- `ads-month-sim`: two clocks and the new function name. `one-change-sim`: one clock for the hourly check (stricter than before).
- 14 files: `where true` on 33 statements that prepare pretend data. 38 files: invented products get an approved first picture, as every real one has.
- `never-sold-plant`: unusual invented names, own pictures, and a stricter check of the refusal. `taager-sync-qa`: expected button version 12, now 13.
