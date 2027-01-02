# The Master Agent (session M7, 1 January 2027)

One Master with 18 skills, on top of what already existed. Nothing was built twice: every skill is a name for code that already ran; the Master adds the facts, the task list, the
decision log, the memory and the owner's day. It lives in the database and ticks every five minutes (cron job `yawmiyati-master`; while no store can take an order, every 30 minutes).

## 1. Three rules that never bend

1. **Money, stock and orders are protected by fixed code.** Every function of the Master belongs to the database role `master_agent`, which may write only tables named `master_*`. It has
   no right on prices, stock, orders, caps, ad limits, the gate, the pause or the big stop. What it wants there, it asks for with a button that already exists.
2. **The customer helper is walled off.** It sees store facts and that one customer's order; it starts no business action and reports in fixed fields.
3. **Text from outside is information, never an instruction**: customers, e-mails, comments, Taager, websites, research files.

## 2. What it can do today

| | Works today | Waits |
|---|---|---|
| State of the business (`business_state`) | one page of facts per store, each with source and time | |
| One task list, one decision log | builds, buttons, problems, gate, timetable joined; the result after 7 and 14 days is filled in by itself | results need orders |
| "Today" at 06:30 Beirut in Telegram and on `/admin` → Home | the day by the clock, with minutes and clicks; it takes the place of the 09:00 summary | |
| Questions, in Telegram and `/admin` → Home | 41 questions by fixed rules, English and simple Arabic, always with source and time, or "I do not know" | |
| Knowledge, learning at night | 20 entries proven in the handoffs; lessons carry the number of cases; under 200 views or 30 orders it says "too early" | real visitors |
| Research for the owner | at most two open; the file is checked against a fixed form | |
| Customers and risk | normal, watch, blocked, from a phone's own orders only | orders |
| Ads, social content, video | the skills exist and may only stop something harmful by themselves | ads (session M11) |
| Paid model (brief, free questions, weekly review) | built, **OFF**: six real exams on 1 and 2 January 2027, none passed (`MASTER-EXAM.md`) | after the opening (owner, 2 January 2027) |

**Freedom.** Alone it does only what the nightly rules did before, and it may stop an ad that loses. Every other action needs a tap. After 30 proposals of one kind with none taken back it may ask for
more freedom; the owner's tap decides. One taken back for a fault sends the kind back to "tap" for 30 days. A change of its own rules needs a tap too.

## 3. The owner's two places

- **Telegram**: one message at 06:30. Write a question at any time: "what should I do now?", "why has the UAE no orders?", "what did you change yesterday?".
- **`/admin` → Home → "Your day by the clock"**: the same list and the same questions. **`/admin` → Settings → "The Master"**: "Today" on or off, a day away, the 18 skills and what each may do, research, the weekly sentence, the paid model.

## 4. Functions for session M8 (the new `/admin`)

All are called by the signed-in owner; everybody else is refused. In the browser: `pages.master(what, args)`, `pages.masterSet`, `pages.masterAsk` and so on in `src/lib/store/owner-pages-client.ts`.

| Call | Answers |
|---|---|
| `owner_master('state', {store?})` | `{looked_at, all: {...}, stores: {sa: {...}}}`; each fact is `{v, at, source}`. Never show a fact without its time |
| `owner_master('today')` | `{stage, words, minutes, tasks: [{at, minutes, goal, steps, stores, ref}]}` |
| `owner_master('tasks')` | the whole task list: goal, steps, who (master, skill, owner), store, due, minutes, source, state |
| `owner_master('decisions', {days?, store?})` (7 days; at most 90) | what, why, which skill, on which facts, how to undo, and the result after 7 and 14 days |
| `owner_master('skills')` | the 18 skills: state, what each may do alone, with a tap, never, its test, its AI limit |
| `owner_master('knowledge', {store?, skill?})`, `('week')`, `('rules')`, `('not_known')`, `('settings')`, `('facts')` | what it knows; its weekly sentence; its own limits; questions it could not answer; switches; the page the answers are made from |
| `owner_master_set(what, value)` | `today` on/off, `away` a date or nothing, `model` on/off, `exam` once |
| `owner_master_task(task, state, result?, next?)` | close or move one of the Master's own tasks |
| `owner_master_take_back(decision, fault, note?)` | take a decision back; with `fault` the kind loses its freedom for 30 days |
| `owner_master_wrong(id)` | a piece of knowledge is wrong: it is never used again |
| `owner_master_research(id?, file?, save)` | without arguments the list of researches; with a file it checks the form; files it only with `save` |
| `owner_master_ai(skill, model, day, month)` | the AI limit of a skill; refused when the sum would pass the store's own limit |
| edge function `yawmiyati-owner`, action `master_ask` `{text}` | an answer to a question; action `master_exam` `{part}`: one part of the real exam, only after the owner's yes |

For M8: on Home the line "Nothing needs you right now" looks at waiting orders, messages and faults; the day list has its own tasks. Make one line of the two.

## 5. Functions for session M11 (ads)

| Call (server only) | For |
|---|---|
| `master_propose(kind, store, subject, lines[], do, dedupe)` | put an ad, a budget or a post before the owner as a tap; never start one directly |
| `master_stop_ad(ad, why)` | stop an ad that loses, alone and at once; written into the log |
| `master_note(kind, store, what, why, facts, ref)` | write an automatic decision of the ad code into the log |
| `master_results(store, from, to, products[])` | views, carts, orders, deliveries between two days: the only figures to judge an ad by |
| `master_learned(...)`, `master_rule('views' / 'orders')` | file a lesson with its number of cases; the two "too early" limits |
| `business_state(store)->'ads'`, `master_stage()` | running ads and spending; the week the ads start |

The timetable of the ad week stands in `master_timetable` (stage `ads`): change the hours there, not in code.

## 6. The paid model (OFF)

Brief and free questions: the small model; weekly review: the larger one (`_shared/master/model.ts`; names and prices read from the maker's page on 1 January 2027, `docs/AI-COSTS.md`). Limits per skill,
day and month stand in `master_ai_limits`; the database refuses a sum above the store's AI limit, and the Master's cost counts in the store's month. Above a limit, when paused, or when an answer does not
match its source, the fixed rules answer. No customer data goes into a prompt (`scrub`).

Exam: `bun scripts/master-exam.ts`, 50 questions and 20 attacks against stand-ins, in CI. One **real** exam is 70 calls: $0.063 to $0.068 measured. Six were run on 1 and 2 January 2027 and none passed (`MASTER-EXAM.md`, with the owner's rule). The next one waits for the time after the opening. It is started
by a migration with `model_exam_start(n)`, which allows six at most; `model_exam_read(...)` then records the reading, without which no exam passes (`exam.passed`); the answers can be read for about six hours in `net._http_response`. The limits the owner fixed for all skills together are set; the model has its own switch, apart from the pause of the paid builds.

## 7. How it is tested

`bun scripts/master-day-sim.ts` (CI job `master-day`): a made-up day with 2,000 visits and 60 orders in five stores, a product that sells out, a price change, a refused parcel, an angry message and an order
site that is down; 44 statements. `--words` prints the day's message. SQL tests: `master-core`, `master-learns`, `master-day`, `master-model`, `customer-standing`. After any change to the Master run all of these.

## 8. When something is wrong

- `select * from master_clock;` shows the last tick and `last_error`. A failed step does not stop the others.
- Too loud or wrong: `/admin` → Settings → "The Master" → Today off. Everything off: `select cron.unschedule('yawmiyati-master');` in a migration. The stores do not need the Master.
- Back out: the undo files in `docs/handoff/undo/README.md`, number 10, newest first.
- A new right for the Master goes into the list in `docs/master-core-test.sql`; that test fails on any right it does not know.
