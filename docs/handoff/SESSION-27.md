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
| UAE | 93 | @AE_N | @AE_SAME | 1.7 s | @AE_MS |
| Oman | 90 | 90 | yes | 0.8 s | 0.9 s |
| Egypt | 264 | 264 | yes | 2.6 s | 2.7 s |
| Iraq | 221 | 221 | yes | 1.7 s | 3.0 s |

The Saudi, Oman, Egypt and Iraq rebuilds ran beside the live check of this session. On the practice copy (1,300 products) stock control, off, made no difference beyond a few milliseconds.

Live check (`staging-qa`): 180 of 182 right; the two others are section 4. Speed audit: ran, no failure.

## 4. Found on the way, older than this session: the website's reads sometimes answer 503

- `/api/public/offers`, `daily` and `product` answer an empty 503 in 10 to 30 ms, in bursts: at 09:03 UTC Iraq 36 of 40, UAE 24 of 40, Oman and Egypt none.
- **Not from stock control.** The builds of 08:08 and 08:16 UTC, before the merge, fail in the same way under the same traffic (149 of 344, 15 and 8 of about 450). The builds of 27 and 28 December did not fail. The database answered 200 to every read it got.
- It comes after visitors leave while a page loads. An empty 503 is what `src/server.ts` answers when `handlePublicRead` throws. Suspected, not proven: `versionFlights` in `public-edge.server.ts` (one version read shared by several requests), which Cloudflare does not allow once the first request is gone. The local simulator did not show it.
- A visitor's browser tries again and then reads the database itself (`public-read.ts`), so pages fill, but slower and with more load on the database.
- Test: the previews of old builds are open at `<first 8 letters of the version>-yawmiyati-storefront-staging.rashid-hamzy.workers.dev`; ask for offers of `iq` and `ae` for 100 seconds with some requests cut off after 0.1 s.
- **Not repaired: it waits for the owner's yes.** To do before ads.

## 5. Undo

`stock-control-undo.sql`: copy it into a new migration, merge, apply. Tested on the practice copy: the database is then exactly as before.

## 6. Open: the owner's steps

`STOCK-CONTROL.md`, section 6, steps 4 to 8: the v14 bookmark, one quick and one `stock` run, the test orders, then the switch, Oman first.
