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

Compared after each store's own rebuild: every field of every product, sets and offers, daily offers, by fingerprint.

| | On sale before | On sale after | Same products, prices, offers | Refresh before | Refresh after |
|---|---|---|---|---|---|
| Saudi Arabia | 1,061 | 1,061 | yes | 7.3 s | 9.4 s |
| UAE | 93 | 93 | yes | 1.7 s | 1.9 s |
| Oman | 90 | 90 | yes | 0.8 s | 0.9 s |
| Egypt | 264 | 264 | yes | 2.6 s | 2.7 s |
| Iraq | 221 | 221 | yes | 1.7 s | 3.0 s |

The Saudi, Oman, Egypt and Iraq rebuilds ran beside the live check of this session. On the practice copy (1,300 products) stock control, off, made no difference beyond a few milliseconds.

Live check (`staging-qa`): 180 of 182 right; the two others are section 4. Speed audit: ran, no failure.

## 4. Found on the way and repaired: the website's reads answered an empty 503 in bursts

- **Cause, proven.** On Cloudflare a promise belongs to the request that made it. Since 29 Dec (pull request 833) `versionFlights` gave one visitor's unfinished read to the others. Once that request ended, every later read of that store in that copy of the Worker threw "This promise was created by a request that has since ended", and `src/server.ts` answered an empty 503. A visitor who leaves makes it likely, but it is enough that the first request is finished before the others.
- **Not from stock control**: the builds before that merge failed the same way, the builds of 27 and 28 December did not.
- **Repair** (`src/lib/shared-read.ts`): only finished values are shared, in all five server places that had the pattern (store version, first page's reads, whole catalogue, health address, measuring switches). An unexpected error in a public read goes to Sentry (tag `public_read`, at most once in 30 seconds per kind and isolate) and is answered from the last good copy; a product page still never shows an older version than the lists. Without a copy the 503 says so.

| Preview builds, 30 Dec | Before | After |
|---|---|---|
| Every third request cut off after 0.1 s, 2,700 requests, five stores | 169 and 177 empty 503 (two runs) | 0 and 0 |
| Nobody cut off, 1,800 requests | 1,075 empty 503 | 0 |
| Database reads per 100 answered requests (version + data, database's own log) | 19.3 | 15.8 |
| The same per 100 requests, the failed ones counted too | 7.8 | 15.8 |

The last line is lower before only because failed requests asked nothing; a real browser then asked the database itself.

- **Tests**: `src/test/shared-read.test.ts`; `scripts/edge-leave-test.mjs` runs the real code in Cloudflare's own runtime in the check `verify` (before: 2,980 of 3,000 failed; after: 0).
- **Undo**: revert the pull request.
- A preview of a branch: Cloudflare's build rule for the other branches with `npx wrangler versions upload` (never `deploy`). It was made for this test and deleted after it.
- Seen, not explained: some copies of the Worker ask the database although a stored copy is only minutes old. It was so before the repair too.

## 5. Undo

`stock-control-undo.sql`: copy it into a new migration, merge, apply. Tested on the practice copy: the database is then exactly as before.

## 6. Open: the owner's steps

`STOCK-CONTROL.md`, section 6, steps 4 to 8: the v14 bookmark, one quick and one `stock` run, the test orders, then the switch, Oman first.
