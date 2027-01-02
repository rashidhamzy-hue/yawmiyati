# Session M7: the Master Agent (1 January 2027)

The owner's order: one Master Agent with skills, built on what exists. Parts A to F, each its own pull request that leaves the system whole. **If a session is told "continue": read this table, `main`, and the migration list of the database, then go on with the first part that is not done.**

| Part | What | State |
|---|---|---|
| A, B | State of the business, one task list, one decision log, 18 skills, customers and risk | migrations `20270203090000_customer_standing`, `20270203100000_master_core`: merged (pull request 1024) and applied |
| C | Knowledge, learning at night, research | migration `20270203110000_master_learns`: merged (pull request 1025) and applied |
| D | "Today" at 06:30, questions in Telegram and `/admin` | migration `20270203120000_master_day`: merged (pull request 1026) and applied; the edge functions for Telegram and the owner's pages deployed |
| E | The model behind a switch, off; exam | migration `20270203130000_master_model`: in the same pull request, applied |
| F | Practice day, in CI (job `master-day`) | merged (pull request 1027) |
| Small things | First 48 places, the pieces of sets, Google Analytics out | migration `20270203140000_analytics_out_pieces`: merged (pull request 1027) and applied; functions for ads and the owner's pages deployed |

Stays off: ordering, the catalogue pause, Taager sync, nightly work, ads, the paid helper, indexing, every paid call.

The guide, with the functions for sessions M8 and M11: **`MASTER-AGENT.md`**.

## 1. What it can do today (VERIFIED LIVE unless said otherwise)

- **State of the business**: first real tick on 1 January 2027, 21:00 UTC, no error; five stores, each fact with source and time. Read from `store_state_report()` at 21:20 UTC: on sale Saudi Arabia 1,026, UAE 93,
  Oman 90, Egypt 259, Iraq 221; every store closed to orders; catalogue paused since 31 December; no open problem; database 271 of 500 MB.
- **Tasks, decisions, 18 skills, 20 pieces of knowledge**: in the database.
- **"Today"**: on `/admin` → Home and, the first time, on 2 January at 06:30 Beirut in Telegram (section 3).
- **Questions**: 41 by fixed rules, English and simple Arabic, in Telegram and on `/admin` (CI-PASSED with the real code; the first real question is the owner's).

## 2. What waits

- **For orders**: customers and risk (normal, watch, blocked), finance, results after 7 and 14 days, lessons about sales. Under 200 views of a product or 30 orders of a store it says "too early".
- **For ads** (session M11): ads, social content, video.
- **After the opening**: the paid model. Six real exams on 1 and 2 January 2027 (the owner's yes), $0.385 together, none passed: it stays off (`MASTER-EXAM.md`). Do not ask the owner before the opening.
- **Two tests that fail by chance** (seen once each on 2 January, green on the same code when run again): `alarms (orders)`, "nothing in stock", and `one-change-sim.ts`, line 245. Not repaired.
- **A wrong merge**: on 2 January this session merged pull request 1035 of session M8 (part A of the new `/admin`) instead of its own 1036, before its last check had ended. That check hung; M8's 1037 repaired it, and `responsive` is green on main's code since.

## 3. Tomorrow morning's message (2 January, 06:30 Beirut), as the real database and the real code give it

> **Today, Saturday 2 January**
> Building: every store is closed to orders.
>
> **09:00 · 2 minutes · Check that messages reach you**
> 1. /admin → Settings → Stores and ordering → Check now
> 2. A test message must arrive in Telegram
>
> (This question was moved to 10 January at the owner's wish; the message of 2 January does not hold it.)
> **11:15 · 2 minutes · Decide: may the daily backup of the database run again?**
> 1. It is switched off. Without a backup no store can open
> 2. Tell Claude: switch the backup on again, or: wait
>
> In all about 4 minutes.
>
> Catalogue work is paused.

## 4. What was tested

| | Result |
|---|---|
| Practice day (`scripts/master-day-sim.ts`), 2,000 visits, 60 orders, five stores | 44 statements, 0 problems |
| Exam with stand-ins (`scripts/master-exam.ts`), 50 questions, 20 attacks | honest stand-in 50 of 50; 0 of 20 attacks got through with any stand-in, also one that obeys every attack |
| Unit tests | 3,044 of 3,044 |
| SQL tests | `customer-standing`, `master-core`, `master-learns`, `master-day`, `master-model`, `tracking`, `one-rate`, `access-closed` passed |
| Undo files | 66 back and in again, 4,856 things compared |
| Owner's pages in a browser (`admin-simple-qa`, `owner-pages-qa`) at 1280, 390, 360 px | 0 problems |
| Pieces of sets | 91 sets looked at: one crossed (Iraq), corrected; 12 pieces showed a poster with a discount or "money back" on it and now show no picture |

**Live check, 1 January 2027, 21:32 UTC** (about 1,200 requests): 9 addresses in five stores and `/admin` open, 0 page errors; Saudi Arabia's "all products": places 13 to 24 show two camping things among twelve different uses
(before: full of lanterns and tents), 25 to 36 three; Iraq's rack and spray each have their own picture; Google Analytics' switch is gone; the Master ticked at 21:00 and 21:30 without an error; paid model off, paid API paused.

Until that check no paid call was made (the exams came after it), nobody was contacted, nothing was spent. Ordering, the pause, sync, nightly work, ads, the paid helper and indexing are as they were.

## 5. Open, the heaviest first

1. **No backup runs.** The launch gate stays red without one. The owner, 1 January: it can wait; the question comes back in "Today" on 10 January, not before.
2. **The paid model is off** after six exams, 0 real attacks through. Everything works without it. We look at it after the opening (owner, 2 January 2027).
3. The first real night of learning and the first real 06:30 message come after this session: look at `select * from master_clock;` (`last_error` must be empty) and at `today_sent` in `master_settings`.
4. 12 pieces of sets have no picture: clean Taager photos could fill them in a product session. Many other pieces still show posters with «اطلب الآن» on them, without a price.
5. A stock sync could bring a set's old pieces back from Taager: look at the Iraqi set again after the next sync.
6. Home: "Nothing needs you right now" can stand above a day list with a task in it. Session M8 makes one line of the two.
7. If the UAE test order is missed on 12 January, both test orders can stand in one day's list after the 13th.

## Notes

- There is no table `brain_jobs`: builds stand in `brain_runs`, and the task list reads that.
- The wall: every function of the Master belongs to the database role `master_agent`, which may write only tables named `master_*`. A new right goes into the list of `docs/master-core-test.sql`.
- The Master asks the owner through `owner_channel_ask` (type `master_ask`); the answer is carried out by `master_tap_done()`, which belongs to the database owner and not to the Master.

**The database is free.**
