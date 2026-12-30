# Session 27 (30 December 2026): stock control is applied, switched off

Read `CLAUDE.md` and `STOCK-CONTROL.md` first. The owner said yes to merging and applying stock control with every switch off. **No store was switched on.**

## 1. What was done

| Step | State |
|---|---|
| New rule: a store cannot open while its stock control is off, and stock control cannot go off while the store is open | in the database, for every way of writing; `/admin` says why |
| Backup | run 52597372768, 29 December 19:32 UTC (before the picture changes of 30 December) |
| Pull request 879 | all six checks green, merged 08:28 UTC; main at `463e401`; storefront and brain functions deployed |
| `20270109090000_stock_control` | applied 08:29 UTC with Staging SQL |
| `stock-control` and `access-closed` on the real database | passed; both undo themselves |
| "Deploy owner channel functions", "Deploy owner pages function" | done, after the migration |

After it: all five `stock_rules.enabled` false, ordering off in all five, no order held, no step written. The job `yawmiyati-stock` runs every two minutes and does nothing while everything is off (first run 9 ms).

## 2. Tests of the new rule

- Both switches pressed in the same moment, 60 times on the practice copy: never open without stock control, and exactly one of the two refused.
- Every simulation that opens a store now runs with stock control on.
- On a like-live copy `owner-pages`, `ads-core`, `ads-stops-first` and `owner-channel` fail; main's own versions fail there in the same way without the new rule. They were written for the empty practice copy.

## 3. The stores, before and after

Comparison after each store's own hourly rebuild: in progress.

## 4. Undo

`stock-control-undo.sql`: copy it into a new migration, merge, apply. Tested on the practice copy: the database is then exactly as before.

## 5. Open: the owner's steps

`STOCK-CONTROL.md`, section 6, steps 4 to 8: the v14 bookmark, one quick and one `stock` run, the test orders, then the switch, Oman first.
