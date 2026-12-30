# Session 33 (30 December 2026): every phone can order, and nothing breaks in silence

Read `CLAUDE.md` first. **Ordering, ads, posts, paid AI and indexing are off in every store, as before. No real order was sent, Taager was not contacted, nothing was spent, no price was changed.**
A second session (D) worked beside this one on the look of the store.

## 1. What was built

| Point | What it does | Pull request | Guide |
|---|---|---|---|
| 1-3 | Old phones can order (from iOS 14.5 and Android browser 88 on; below that a polite sentence); a refused storage no longer hides a good order; what she typed stays in the tab for at most two hours | [933](https://github.com/rashidhamzy-hue/yawmiyati/pull/933)-[936](https://github.com/rashidhamzy-hue/yawmiyati/pull/936) | `OLD-PHONES.md`, `IN-APP-BROWSERS.md` |
| 4 | A set is sold only when Taager's last whole file proves every part of it | the same | `QUANTITY-AND-LISTS.md` |
| 5-7 | Ramadan products lead 21 days before, no Ramadan word or picture before the first day; Iraq's rate and the profit floors stay; product lists for TikTok and Snapchat unchanged | the same, [937](https://github.com/rashidhamzy-hue/yawmiyati/pull/937) | `CALENDAR.md`, `DOLLAR-RATE.md` |
| 8-12 | The watcher: dry orders, order sites, free limits, one list of problems, each alarm proven | [938](https://github.com/rashidhamzy-hue/yawmiyati/pull/938) | `WATCH.md` |
| Two findings of the day | A product Taager answers "not found" for is not sold and keeps no alarm open; one failed page load is no task for the owner | [939](https://github.com/rashidhamzy-hue/yawmiyati/pull/939) | `WATCH.md` |
| 13-14 | The launch gate in the database, the test window, the daily cap | [940](https://github.com/rashidhamzy-hue/yawmiyati/pull/940) | `LAUNCH-GATE.md` |
| 15 | One big stop, in `/admin` and in Telegram | [942](https://github.com/rashidhamzy-hue/yawmiyati/pull/942) | `LAUNCH-GATE.md` |
| 16 | Recall of one product in every store, with the list of orders and phones | [943](https://github.com/rashidhamzy-hue/yawmiyati/pull/943) | `RECALL.md` |
| 17 | The order tables copied each day, encrypted, only when something is new; one lost order read back | [944](https://github.com/rashidhamzy-hue/yawmiyati/pull/944) | `DATABASE-BACKUP.md` |
| 18 | Message limits that stop a flood and lose no customer | [945](https://github.com/rashidhamzy-hue/yawmiyati/pull/945) | `MESSAGE-LIMITS.md` |

Migrations `20270113090000` to `20270118090000`, all applied with Staging SQL; a stored backup before the first and one in the middle. Undo files in `docs/handoff/undo/`, each proven back and forth.

## 2. The state of the stores

From `store_state_report()`, 30 December 2026, 21:32 UTC: ordering off in all five; no waiting order; no held file; last night good in all five; database 262 MB of 500.

| | On sale | Last accepted Taager file |
|---|---|---|
| Saudi Arabia | 1,060 | 30 Dec, 06:02 UTC |
| UAE | 93 | 06:10 |
| Oman | 90 | 06:15 |
| Egypt | 261 | 06:34 |
| Iraq | 221 | 06:44 |

Open problems: only the updates that wait on the five order sites (Hostinger Tools, WooCommerce, WordPress).

**The gate's 16 lines, Saudi Arabia and the UAE, 30 December, 21:32 UTC.** The same in both:

| Red | What turns it green |
|---|---|
| Taager's file | the next Taager sync: this morning's file came in before the file check existed, so it was never judged |
| Stock control | switched on with the owner's yes (file 1 of the run sheet) |
| Kinds of offer | watched from the opening of the test window (file 2), then confirmed by Taager's own charges |
| Telegram | "Check now" in `/admin` sends the test message (good for 48 hours) |
| Daily cap | the owner's figure |
| Test order (customers only) | one real order from a test window, delivered |

Green: held file, prices and offers, last night, order site, order search, dry order, backup (for 24 hours), order protection, customer pages, no open problem.

## 3. What was tested

| Proof | Result |
|---|---|
| Unit tests | 2,683 passed, together with session 34's new look |
| Every SQL test of the CI list | 129 passed (two of them, `public-snapshot` and `snapshot-per-store`, fail in the last minutes before 21:00 UTC, midnight in Riyadh, and pass right after; not new) |
| Undo files | 21, back and forth, 3,878 things compared |
| Alarms, each thing broken on a practice copy | 1,853 checks, 0 failed: each message once, in time, and closed |
| The gate, window, cap and stop | 0 problems, 25 runs in a row |
| Both run sheets, played from the sheets' own text | work as written |
| Orders | safety 152 cases, never lost 81, journeys 1,116, stock 54, the same answer as the whole store 1,005: 0 problems |
| Speed of an order | 50 at once: none lost, none double, slowest 2.2 s (session 30: 2.1 s) |
| Inside TikTok, Snapchat and Instagram, also with storage blocked and with the newer functions taken away | 1,020 checks, 0 problems, again after session 34's new look was on main |
| Backup and order copy | the backup's own proof passes; one lost order came back letter for letter on the practice copy |
| **VERIFIED LIVE**: the usual pages and a shopper's journey in all five stores | 184 checks, 0 with problems ("Staging storefront QA (live)", run 52840506178) |
| Live: the automatic test order in all five stores | went through, 20:05 UTC; nothing written, reserved or sent |
| Live: speed of the pages (Lighthouse, run 52842845890) | 26 pages: middle value 99, lowest 95, main content after 2.2 s, accessibility 100 |
| Live: the price step of an order, inside the database | 0.09 s Saudi Arabia, 0.06 s Egypt, 0.04 s UAE: as before. Through Supabase's address, five at once in Saudi Arabia: middle 0.51 s (0.41 before), slowest 0.66 s (0.85 before) |
| Live: "Orders copy (daily)" by hand | "There is no order yet. Nothing to copy." |

## 4. Not proven

- A real iPhone with iOS 14 or 15: tested with old Chrome versions and with the newer functions taken away.
- The exact request behind Saudi Arabia's one failed page load on 30 December (one in the hour of 09:00 UTC, when the database's gateway answered 502 once).
- Cloudflare's own count of requests: an estimate until a read-only key exists (`WATCH.md`).
- `order_lookup` with the real key at night: the night of 31 December had not passed when this was written.

## 5. For the next session

- After the night of 31 December read the nightly step `order_lookup` in all five stores.
- The test tool Bun 1.3.14 loses an answer now and then when refused questions share connections; a rush in a test needs one connection per shopper (`launch-gate-sim.ts`). The shop does not use that client.
- Products whose own title names Ramadan (Saudi Arabia 2, Egypt about 5) carry the word in their name before the season.
- Four sets stay off sale until Taager's file lists every part.
