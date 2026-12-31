# Session 38 (31 December 2026): the quantity-price calculation is light

Read `CLAUDE.md` first, then `LIGHT-NIGHT.md`: the measurements, the steps after "The database is free", the tent. Everything was merged, deployed and applied on 31 December 2026, 21:14 to 21:20 UTC, after the owner freed the database and a full backup was made.

| Point | State |
|---|---|
| Quantity prices, offers and daily offers from one reading (`20270128090000`), with a check inside that stops at one different row | Applied. Quantity prices of Saudi Arabia: 1.70, 1.49 and 1.41 s, before 14.0 s. All rows of the five stores the same before and after |
| Warning before the night reaches its limit (`20270128100000`, `daily.ts`) | Applied, functions deployed, test passed there. No night has written its seconds yet |
| The Saudi tent `SA05103410099` (`20270128110000`), two pictures | VERIFIED LIVE at 390 and 1280 px; price and offers unchanged |
| Undo files, back and forth | DATABASE-TESTED (the tent's only on a made-up copy of the product) |
| `EMAIL-CASES.md`: steps 6 and 7 done, step 8 with one plain e-mail; `MAIL_SECRET` and the attachment test open | Written down as the owner said it, not checked here |

Live check of the Saudi store after it ("Staging storefront QA (live)"): 38 checks, 0 with problems.

`store_state_report()`, 31 December 2026, 21:20 UTC. Ordering off everywhere, 0 waiting orders, 0 held files, no open problem, database 268 MB (54%), catalogue pause on since 10:09 UTC, paid AI off.

| | sa | ae | om | eg | iq |
|---|---|---|---|---|---|
| On sale | 1,032 | 93 | 90 | 259 | 221 |
| Hidden | 546 | 48 | 38 | 80 | 94 |
| Last night | red: `store_check` | green | green | green | green |

Found on the way: a test (`catalog-views.test.ts`) held a made-up sale that ended on 31 December, 21:00 UTC. From that minute it failed on every branch. The sale now ends a week after the test runs.

## Not proven
- The night's new length: worked out from the practice copy. No night runs while the catalogue is paused.
- That the store check stays under its 60 seconds when the server stands still, as on 31 December at 08:51.

## Left alone on purpose
- `brain_listing_state_base`: a faster text changed the order of rows in some cases, for about 5%.
- Splitting the Saudi night into three calls: not needed at the worked-out length. If the warning comes, that is the next step.

**The database is free for session K** (31 December 2026, 21:25 UTC).
