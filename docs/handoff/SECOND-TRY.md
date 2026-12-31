# A second try for a store's night (31 December 2026)

## What happened
On 31 December at 03:20 UTC Saudi Arabia's nightly run was cut off after its 150 seconds. Prices, offers and the day's offer were saved; the price audit and the store's checks were not. The other four stores were good.

From the database's own log:

| Time (UTC) | What | Usual | That night |
|---|---|---|---|
| 03:21:35 | offers by the rules, Saudi Arabia | 13 to 16 s | 18 s |
| 03:21:54 | suspect supplier data, Saudi Arabia | 6 s | 28 s |
| 03:22:02 | the pages of Saudi Arabia are rebuilt, started by the prices just saved | 10 to 15 s | 105 s |
| 03:22 to 03:23 | eight small questions, also from visitors, reach their time limit | none | 8 |

The disk was quick (every write was confirmed within hundredths of a second), nothing waited in the log for a lock, and there were few visitors. Even the smallest questions could not start. So the server had no computing power left:
the two heaviest jobs of the store ran at the same time on a small shared server. The same two jobs side by side took their usual time on 30 December (07:47), so the server also gave us less power that night; at 14:52 on 30 December
one rebuild took 52 s with little beside it. How much power the server gives is not visible to us: this part is the likely reason, not proven.

## What changed (`20270123120000_second_try.sql`)
1. **One second try.** The night has ten calls, one every four minutes; five are first tries. The others now go to the stores whose night left no record or a red one, at the earliest eight minutes after their first try. Never a third.
2. **Never both at once.** The pages of a store are not rebuilt in the middle of its own run; the change waits for the run's record, 150 seconds at most. A copy about to lapse is rebuilt all the same.
3. **Noticed at once.** From 04:15 UTC (06:15 in Beirut in winter) only this night counts: the gate's line "last night" is red ("missing"), Telegram tells the owner (before: 05:00), and `store_state_report()` says `missed`. The line on
   prices keeps yesterday's reading for its own time, so one missed night stops no ads and closes no store.
4. A run by hand, `brain_daily_rerun(store)`, counts as the day's second try.

Test: `docs/second-try-test.sql`. Undo: `docs/handoff/undo/second-try-undo.sql`.

## The second half of 31 December (`20270123130000_call_done_later.sql`)
The Saudi run by hand (08:11 UTC) did everything, yet its record was red: the line `background_calls` counts every call that failed in 24 hours, so also the cut-off first try of 03:20 and the call after the Taager sync of 06:04, whose
work had been finished. Each scheduled call now says what it is for (`scheduled_calls`), and a failed one no longer counts once its work is done: the store has a nightly record from after it, or its syncs are worked through (given up is not done). A night's failed try is also answered for as soon as the store's next try has started (`20270123150000_next_try_answers.sql`): that one judges the line before its own record is written.

The Saudi run needs about 125 of its 150 seconds on a quiet day. The second try is a net, not more room: when Saudi Arabia grows, the first half must be split again or made lighter.

The proof run at 08:33 UTC was cut off too. For about a minute and a half the server answered 7 to 10 times slower (the products of the store: 20 s, usually 3 s; the figures of the last days: 25 s, usually 2 s), with few visitors and no
other heavy work; five minutes later the same reads took 1 and 2 seconds. So the cause is the server's power, which comes and goes, together with a Saudi run that has only some 25 seconds to spare. The lasting repair is one of two: split
the Saudi run into three calls, or a larger database server (money, so the owner's decision).

The third run (08:48 UTC) finished its first half in 94 s and `background_calls` was green; in its second half the store check passed its 60 seconds, and so the record is red again for that one line. The same check took 18.5 s a few minutes
later (20 s at 08:14, before stock control was on: stock control is not the cause). Where its work is, measured on the real database for Saudi Arabia: `store_quantity_offers` 11.6 s and 840,000 pages read from memory, of 18.5 s and 1,140,000 in
all. The same calculation is part of the page rebuild and of the offers steps, so making it lighter helps all of them. It decides prices: a change to it must give exactly the same rows for all five stores before and after.

The lighter calculation is built: `LIGHT-NIGHT.md` (session 38), with the tent below prepared.

To correct after the sync of 31 December: the Saudi tent `SA05103410099`. Taager now gives another size and number of people than our page.
