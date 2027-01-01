# Session M1: the order path ready for the first orders (1 January 2027)

Nothing here opened a store: ordering, ads, syncs, the nightly work, the paid helper and indexing stayed off the whole time. No real order, nobody contacted, nothing spent.

**Status.** Merged and deployed 1 January 2027 ([pull request 1000](https://github.com/rashidhamzy-hue/yawmiyati/pull/1000), all 24 checks green). Migrations `20270130090000_test_orders_whole`, `20270130100000_quiet_opening`,
`20270130110000_one_sender` applied the same morning; the functions for orders, brain, watcher, Telegram, message form and owner pages deployed. Each migration has its undo file and was
practised forward and back. Read afterwards: no store open, both new switches off in all five stores, no test order yet.

| What | How sure |
|---|---|
| Send button, owner's test pages (product, cart, form, one-step form, thank-you, look-up), a stranger sees none of it, all five stores refuse a stranger's order | VERIFIED LIVE on souqhana.com (`LIVE=1 scripts/owner-test-walk.cjs`: the session was made up and every order was answered in the browser; 24 walks right; three stops of the script itself and one page load that timed out did not come back when repeated) |
| The store after the deploy, all five stores ("Staging storefront QA (live)", once) | VERIFIED LIVE: 170 pages, 0 problems |
| What the database does with a test order: kept apart, listed, told, found, removed | DATABASE-TESTED on the real database, rolled back |
| A test order from your own sign-in, and its Telegram message on your phone | not yet: only you can do it (section 2) |
| Quiet opening, "no receiver", the clock, limits per sender, night lines | DATABASE-TESTED on a practice copy; live but switched off or waiting for the end of the pause |

## 1. The send button

**Cause.** Not the robot check: it waits four seconds at most and then sends without a token, and a missing token alone never holds an order.
The order page put `disabled` on the send button whenever its own copy of the catalogue said "ordering is closed" or "this product is gone". That copy can
be minutes older than the product page the customer came from, and on a slow line the question "does the store take orders?" can go unanswered. Then the
button stayed grey for ever, without a word. It hit Oman first because its products had changed last.

**Repair.**
- The send button on the order page is never switched off by the page's own copy. The server decides, and its answer is shown ("the price changed", "sold out"), with the same attempt number, so nothing is ordered twice.
- The question "does the store take orders?" is asked a second time when no answer comes; without an answer the order form stays.
- The way from the cart to the order form is always open.
- One attempt has a ceiling of 60 seconds for everything together (number, robot check, sending): after it the button works again and the page says "try again".

**Proof.** `src/test/send-button-alive.test.tsx` (4 tests) fails if the button can stay disabled. `scripts/in-app-walk.cjs` on the built local shop
(`FIXTURES=fixtures-cases CHECKOUT_ON=1`), every app in every store:

| | sa | ae | om | eg | iq |
|---|---|---|---|---|---|
| TikTok Android, plain / slow | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered |
| TikTok iPhone, plain / slow | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered |
| Snapchat Android, plain / slow | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered |
| Snapchat iPhone, plain / slow | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered |
| Instagram Android, plain / slow | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered |
| Instagram iPhone, plain / slow | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered |

Two more ways were added to the walk: `robot` (the check never finishes) and `older` (the page's copy does not know the product).

## 2. The owner's test orders

What was missing and is repaired:
- the look-up by number and phone did not know a test order, and a closed store did not offer the look-up at all: now the signed-in owner gets it, and nobody else;
- no Telegram message and no list: now one message ("Your test order …", no name, phone or address) and the card **Your test orders** in `/admin` → Orders, with a link to each store;
- the one-step form on the product page (Saudi Arabia, UAE) did not say that it was a test.

To be found by phone a test order now keeps a one-way mark of the phone (never the number), and is deleted whole after 7 days by the job `yawmiyati-test-orders-purge`.

| Proof | Result |
|---|---|
| `scripts/owner-test-walk.cjs`: closed store, five stores, 390 and 1280 px: product, cart, form, one-step form, thank-you, look-up; and the same as a stranger | 24 walks, 0 problems |
| `docs/owner-test-orders-test.sql`: kept apart from real orders; nothing in `store_orders`, `order_copies`, `stock_holds`; Telegram line; the list; the removal | passed |
| `scripts/admin-simple-qa.cjs` at 1280, 390, 360 px, with the new card and both new switches | 0 problems |

### Your steps (about ten minutes, phone or laptop)

The store knows you **only in the tab in which you signed in**, for about an hour. Do everything in that one tab; do not open a link in a new one.

1. Open **souqhana.com/admin** and sign in.
   *Phone:* in Safari or Chrome itself, not inside Telegram or another app.
2. **Orders** (phone: in the bar at the bottom; laptop: at the top) → card **Your test orders** → **Saudi Arabia**.
3. Tap any product → choose 1 piece → the button **اطلب الآن**. *Saudi Arabia and UAE:* the form is on the same page. *Oman, Egypt, Iraq:* add it to the cart (**السلة**), then **إتمام الطلب**.
   A yellow line must say «وضع الاختبار لصاحب المتجر». **If it is not there, stop**: you are not signed in in this tab; go back to step 1.
4. Name, a mobile number of that country (any well-formed one, for example the grey example in the field), city, address → **إرسال الطلب**.
5. The thank-you page shows a number and a yellow line «طلب تجريبي». Write the number down. Telegram: "Your test order …" within two minutes.
6. Only once, in any store: in the same tab type **souqhana.com/sa/order/status** (for the UAE `/ae/…`), fill in number and phone → you see the order's first step.
7. In the same tab type **souqhana.com/admin/orders** and take the next store: UAE, Oman, Egypt, Iraq.
8. At the end the card lists five orders. Nothing to delete: they go by themselves after 7 days. At the order sites and in Taager there must be **nothing**.

## 3. Session K's open list

| | Done |
|---|---|
| a | The nightly steps that stayed green when they failed alone now each have a red line: `dollar_rate`, `ai_pause`, `shared_read`, `shared_read_offers`, `shared_read_audit`, `shared_read_checks`, `offers_today`, `calendar`, `page_texts`, `rebuild_wait`. The gate sees them through its line "last night" |
| b | One sender counts at most his own usual number towards a store's day in the message form, and fills only a small share of the helper's weekly lists (`MESSAGE-LIMITS.md`) |
| c | The clock closes a store that is open without a running test window and without having passed the gate, also when the window's row was deleted by hand (`LAUNCH-GATE.md`). A store that passed the gate keeps the rules of each line: one line turning red later does not close it, except file and stock control, as before |
| d | `scripts/usage-read.mjs`: an answer without a size counts 16 KB, a backup its real size (42 MB); traffic since 29 December set to 610 MB, Supabase's own figure |
| e | The source section of three products corrected (Iraq 20861 and 20798, Oman 21245); `dashboard_customer_orders` removed (nothing used it and it could not run); 21 tables added to the list a backup must hold |

## 4. The February clock (15 February 2027, Ramadan)

pause-end 51 of 51, launch-hour 11 of 11, first-night 180 of 180 in three parts, one-order 587 of 587, launch-gate (all five parts), stock-control, order-never-lost, order-safety,
quiet-opening and both run sheets: 0 problems. One repair, in a test: `one-order-sim.ts` took any row of digits in a Telegram message for a piece of a phone number.

## 5. What the early opening needs

Two owner switches per store, both off: **quiet opening** and **nobody here can receive a test order**. Everything is in `QUIET-OPENING.md`. Ads are refused in a store in quiet opening; a
first order that waits is no fault for the watcher or the gate; the words about a closed store leave an open page by themselves. Proof: `scripts/quiet-opening-sim.ts`, 52 checks, 0 problems.

## 6. The rehearsal

Both sheets are new and played from start to end by `scripts/g1-rehearsal.ts` (sheet and script changed together): the order waits, the owner taps "Send to Taager" after the window has closed,
four stock readings, one return. Baskets: UAE 21225 + 22801, 22791 + 10920, 18615 + 22828; **today none of these three pairs is offered** because Taager's last reading shows few pieces of
each partner, so the sheet names a spare basket that works today. Saudi Arabia 22715, 12031, 7372, two pieces each, all three offered today.

## 7. Which lines of the launch gate are red (read 1 January 2027, `launch_gate`)

| Line | Saudi Arabia | UAE | Oman | Egypt | Iraq | Who turns it green |
|---|---|---|---|---|---|---|
| Taager's file (paused) | red | red | red | red | red | Owner: bookmarklet **sync** in that country's Taager account |
| Prices and offers; last night (paused) | red | red | red | red | red | Owner: **End the pause** on `/admin` after the sync; then the next good night does it |
| Each kind of offer confirmed | red | red | red | red | red | the two real test orders, or watch mode: a test window puts each kind on "watching" |
| Telegram test message | red | red | red | red | red | Owner: Settings → Stores and ordering → **Check now** |
| Real test order delivered | red | red | red | red | red | Saudi Arabia, UAE: the orders of 12 and 13 January. Oman, Egypt, Iraq: after one of them, the switch "Nobody here can receive a test order" |
| Stock control | green | green | red | red | red | Owner: Settings → Stock control |
| Database backup | green until 24 hours after the last one (1 January, 06:37 UTC), then red | the same | the same | the same | the same | **ask Rasheed**: the workflow is switched off |

The daily cap is written in all five stores.

## 8. Open, by weight

1. **Backup: ask Rasheed.** No store can open and no test window can start without a copy of the last 24 hours.
2. The UAE pairs: whether A, B or C is offered depends on Taager's stock at the sync of 11 January; else the spare basket.
3. How Taager charges the two kinds of offer and who collects delivery: only the real orders show it.
4. An order that nobody answers for six days in quiet opening goes to the order site as a held one. Look at `/admin` → Orders every day while the switch is on.
5. Left alone as asked: copies of Taager's pictures, the set page, other uses of `env` and `ctx`, a quiet mode for idle jobs, the comparison of migration files with the database.
6. The SQL test `commercial-review-concurrency` (not in CI) cannot run on a practice copy: it names a fixed user.

## 9. The owner's own steps, in order

1. Now: the five test orders (section 2).
2. 10 January at the latest: say when the backup may run again.
3. 9 or 10 January: sync, **End the pause**, one good night. 11 January: section 0 of `G1-RUN-SHEET-UAE.md` from step 4 (sync, stock, add all, quiet opening on, test message, call the tester).
4. 12 January UAE, 13 January Saudi Arabia: the run sheets, click by click.
5. A store opens quietly when its gate is green: quiet opening stays **on**, then Settings → Stores and ordering → **Start ordering**. Ads come later and separately.

The database is free.
