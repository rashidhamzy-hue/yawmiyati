# The launch gate, the test window and the daily cap (session 33, 30 December 2026)

A store starts to take orders only when every line below is green. The database refuses it otherwise, whoever asks: the button in `/admin`, a migration, or an update by hand (`launch_gate_guard`, a trigger on `stores`). Nothing here switches a store on.

`select public.launch_gate('ae');` shows the lines for customers, `select public.launch_gate('ae', true);` for a test window. The owner sees them in `/admin` → Settings → Stores and ordering.

| Line | Green when | Red while the store is open |
|---|---|---|
| Taager's file | the last whole file passed the check or was accepted, and the sync is fresh | **Closes** after 72 hours, by itself, and opens again with the next good file. Before that ads pause. Without it nobody knows what is in stock |
| No held file | no file waits for the owner | Only tells. The last good prices stay on sale |
| Stock control | on | **Closes.** It cannot be switched off while the store is open; if it is lost by force the store closes within ten minutes |
| Prices and offers | last night's audit has no flag (an old comparison with another shop is not a wrong price) and the offer steps worked | **Pauses ads.** Every order is priced again when it is sent |
| Kinds of offer | each kind the store uses is confirmed or watched | Only tells. A kind Taager charges wrongly goes off by itself |
| Last night | the store's nightly work had no red step; since 1 January 2027 every step that fails alone has a line of its own (`dollar_rate`, `ai_pause`, `shared_read…`, `offers_today`, `calendar`, `page_texts`, `rebuild_wait`) | Only tells |
| Order site | answers, takes our key, has our file, and Taager listens there; looked at within 75 minutes | **Pauses ads.** Orders are kept and sent later |
| Order search | the site finds orders with the real key | Only tells |
| Dry order | the last one went through; at most 8 hours old (45 minutes once the store is open) | **Pauses ads** after two failures in a row. If only the test fails, closing would send good customers away |
| Backup | a stored and compared copy: at most 24 hours old to open, 18 days while open | Only tells |
| Telegram | a test message arrived in the last 48 hours, none is stuck | Only tells (in `/admin`) |
| Order protection | the safe copy of each order and the robot check are on | Only tells |
| Daily cap | the owner wrote a figure | Only tells |
| Customer pages | delivery and returns, privacy, terms open and hold text | Only tells, after two looks |
| No open problem | nothing open that touches orders | **Pauses ads** |
| Test order (customers only) | one real order, placed in a test window of this store, was delivered | It stays delivered. In Oman, Egypt and Iraq the owner can say that nobody there can receive one; what stands in for it: `QUIET-OPENING.md` |

**One failed reading closes nothing.** Lines without a message of their own must be red twice, five minutes apart, before the owner hears of them; the watcher's looks must fail twice.

## The test window

`launch_window_open(store, minutes)`: the button "Open a test window", or a session with Staging SQL after the owner's yes. All lines but the delivered test order. At most 2 hours (a rule of the table itself). It closes by itself: from the second it ends no order is taken, also from a page that is still open and also when the clock's job is late; the job then switches the store off and the owner gets one message. A window never turns into a real opening: it must end first.

## A store that was never rightly opened (1 January 2027)

The lock writes down how a store was opened (`store_opening.opened_as`): through the whole gate, or for a test window. The clock (`launch_tick`, every minute) closes a
store that is open with neither, also when the window's row was deleted by hand, and tells the owner (`closed_unproven`); from the same second no order is taken. A store
that passed the gate is **not** closed here when a line turns red later: what each red line does to an open store is the table above.

## The daily cap

`store_day_caps`, written by the owner in `/admin`; the figures stand nowhere in this repository. At 80% one message a day. Above the cap an order is not refused: it waits for the owner like any held order (reason `day_cap`), and counts once he lets it through. The day begins at midnight in the store's country. Orders are counted one after the other, so a rush cannot pass the cap.

## Proof

`bun scripts/launch-gate-sim.ts [gate|window|cap|open]`: 21 ways to turn a line red, each refused; the window; 40 orders at the same moment; what each red line does to an open store. `docs/launch-gate-test.sql` (rollback only), `src/test/launch-gate.test.tsx`, `scripts/g1-rehearsal.ts` (both run sheets). Undo: `docs/handoff/undo/launch-gate-undo.sql`.

Other tests that open a store by hand switch the lock off inside their own copy (`disable trigger zz_launch_gate_guard`).

## The big stop

One button on the owner's first page ("Stop ordering": one store or all, asks once) and one word in Telegram (`stop`: buttons for the stores that take orders now, each asks once more). `ordering_stop` switches the store's own switch off, which the order function reads for every order, so it holds from the same second, also for a page that is already open: that shopper is told that the store takes no orders now. A test window ends with it. Orders already placed go on. Starting again is only possible in Settings, past the gate.

Proof: `bun scripts/launch-gate-sim.ts stop` (60 orders in half a second, stopped in the middle: not one after it), `docs/big-stop-test.sql`, `scripts/owner-channel-sim.ts`. Undo: `docs/handoff/undo/big-stop-undo.sql`.
