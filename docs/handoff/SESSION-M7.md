# Session M7: the Master Agent (1 January 2027)

The owner's order: one Master Agent with skills, built on what exists. Parts A to F, each its own pull request that leaves the system whole. **If a session is told "continue": read this table, `main`, and the migration list of the database, then go on with the first part that is not done.**

| Part | What | State |
|---|---|---|
| A, B | State of the business, one task list, one decision log, 18 skills, customers and risk | migrations `20270203090000_customer_standing`, `20270203100000_master_core`: merged (pull request 1024) and applied |
| C | Knowledge, learning at night, research | migration `20270203110000_master_learns`: merged (pull request 1025) and applied |
| D | "Today" at 06:30, questions in Telegram and `/admin` | migration `20270203120000_master_day`: merged (pull request 1026) and applied; the edge functions for Telegram and the owner's pages deployed |
| E | The model behind a switch, off; exam | migration `20270203130000_master_model`: in the same pull request, applied |
| F | Practice day, in CI (job `master-day`) | fourth pull request |
| Small things | First 48 places, the pieces of sets, Google Analytics out | migration `20270203140000_analytics_out_pieces`, fourth pull request |

Stays off: ordering, the catalogue pause, Taager sync, nightly work, ads, the paid helper, indexing, every paid call.

## Notes for the next part

- There is no table `brain_jobs`: builds stand in `brain_runs`, and the task list reads that.
- The wall: every function of the Master belongs to the database role `master_agent`, which may write only tables named `master_*`. A new right goes into the list of `docs/master-core-test.sql`.
- The Master asks the owner through `owner_channel_ask` (type `master_ask`); the answer is carried out by `master_tap_done()`, which belongs to the database owner and not to the Master.
