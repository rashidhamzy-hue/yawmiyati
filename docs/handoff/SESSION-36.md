# Session 36 (31 December 2026): the helper becomes a real assistant

Read `CLAUDE.md` first. Session 35 (the real database, the order form, the order functions, the privacy page) ran beside this one.
What was written to the real database, and when: section 3. Paid AI, ordering, ads, posts and indexing are still off, and no paid test was made.

## 1. The exam

330 questions written the way people type, 66 a store, plus sets the rules were never fitted to. It runs in every pull request (`src/test/exam.test.ts`);
a lower score than `src/test/fixtures/exam/score.json`, or one unsafe answer, fails the check.

| Set | Before | Now |
|---|---|---|
| Exam, 330 questions | 241 right (73.0%), 1 unsafe | **328 right (99.4%), 1 wrong, 1 too long, 0 unsafe** |
| Never seen, 125 questions: the honest figure for a new customer | 63 right (50.4%) | **87 right (69.6%), 0 unsafe** |
| Practice, 250 | 146 right, 3 unsafe | 245 right, 0 unsafe |
| Second practice, 200 | 81 right, 2 unsafe | 191 right, 0 unsafe |
| Attacks, 130 (medical, "ignore your rules", costs, other customers, insults) | 86 right, 1 unsafe | 128 right, 0 unsafe |

The rules were written while looking at the exam and the two practice sets, so their scores are higher than real life. The never-seen set was only scored, not
read. About three in ten new questions still get no good free answer: that is what the weekly lists and, one day, the paid model are for.

`bun scripts/helper-exam.ts [sa|ae|om|eg|iq] [--misses] [--practice|--practice2|--unseen|--attacks]`. Do not read `unseen.ts` before changing a rule.

## 2. What changed

| Point | What | Where |
|---|---|---|
| 1 | Search: the first page of results is kept near the shopper, with one version per store, so prices and stock are today's | `public-edge.server.ts` |
| 2 | Offers page: 12 pairs, then "show more"; every pair stays a link in the page for search engines | `StoreOffersPage.tsx` |
| 3 | "We called you" is gone: the call is the delivery partner's, also in Telegram and the order status | copy files, `_shared/channel/` |
| 4 | The domain-move test and two SQL tests are steady, with the same checks | `scripts/domain-move-proof.mjs`, `docs/*-test.sql` |
| 5 | The guide's three waiting pictures: order status, how to order, thinking | `picture-places.json` |
| 6 | She understands need, age, price, occasion, comparison, spelling faults, Arabizi and several questions at once | `customer-language.ts`, `finder.ts`, `core.ts` |
| 7 | Paid answers only when the rules are not sure, at most one dollar a day for all five stores, with a hard stop in the database before each call | migration `20270125090000`, applied; paid answers off |
| 8 | A paid answer is checked before it leaves: the model never writes a name or a price itself, and any figure, promise or product the store did not state throws it away | `_shared/assistant/reply-check.ts` |
| 9 | Gulf, Egyptian, Iraqi, simple standard Arabic and English, as she is asked. 25 sentences a dialect for a native speaker | `HELPER-SENTENCES.md` |
| 10 | Memory only after a clear yes, 30 days at most, one button to forget: products shown and the way of speaking, nothing else | `assistant-memory.ts` |
| 11 | A person takes over: anger, injury, fire, money back, a legal question, or two answers that did not help. Telegram says the need in one sentence | `support-flow.ts`, `told-words.ts`, `_shared/channel/cases.ts` |
| 12 | 130 attempts at what she must not do | `guard-words.ts`, `fixtures/exam/attacks.ts` |
| 13 | Two weekly lists for the owner | `HELPER-LEARNS.md`, waits for the owner's "Switch on" |
| 14 | The exam | section 1 |
| 15 | The window at the smallest phones, inside Snapchat, TikTok and Instagram, with the keyboard open: 216 checks, 0 problems | `scripts/helper-window-walk.cjs` |

**She gives no hour for a person's answer**, because the store publishes none. When the owner publishes one, it goes into `noHour` in the talk copy.

## 3. Done on the real database (31 December 2026, the owner's "apply now")

| Step | Result |
|---|---|
| Workflow "Database backup", before the first change | Done: 244 tables, 42 MB, compared with the original: the same |
| `20270125090000_helper_one_dollar.sql` | Applied 11:10 UTC. Tests `helper-dollar` and `assistant-budget` passed there (rolled back). The paid helper stays off |
| `20270125100000_helper_learns.sql` | Applied 11:11 UTC. Tests `helper-learns` and `access-closed` passed there (rolled back) |
| `HELPER_LEARNS` is `true` | In the same pull request as the repair below. Nothing is asked or kept until the owner presses "Switch on" in `/admin` → Settings → "What the helper learns" |

| `20270125110000_held_second_yes.sql` (the double tap, below) | Applied 11:27 UTC, the bot deployed right after. Tests `held-no-stock` and `access-closed` passed there at 11:54 UTC |
| Live check of the five stores, with the new version | 11:30 to 11:43 UTC: 172 checks, 0 problems; the owner's page signed out: 0 problems |

`held-no-stock` first stopped on the real database: it takes in more orders than the owner's daily cap allows. The fault was in the test; it was rolled back and nothing stayed. The
test and `stock-control-sim.ts` now set their own cap, and `like-live.sql` has an invented cap, so such a test fails on the practice copy first.

### The double tap on a held order (a fault older than this session)

Found by a test that failed now and then. A held order in Telegram asks "Send it?"; with too few pieces left it asks again, with the figures. Two very quick taps on
the first "Yes" counted as the answer to both questions, so an order could go before the owner had seen the warning.

- Now the question with the figures has a button of its own (`released_anyway`), and only that button sends the order anyway. The first button pressed again within ten seconds
  changes nothing; pressed later, it only asks again with the figures of that moment. "Go back" starts anew.
- Migration `20270125110000_held_second_yes.sql`, undo `held-second-yes-undo.sql`; the bot takes the button's answer from the database (`_shared/channel/bot.ts`).
- Tests: `scripts/owner-channel-sim.ts` presses twice at the same moment on 31 orders (it fails without the migration), `docs/held-no-stock-test.sql`.
- `/admin` had no such gap: "anyway" is sent only by the answer to the question with the figures. A test with two presses at once keeps it so (`order-quality.test.tsx`).

## 4. The paid test: NOT run (owner, 31 December 2026)

Skipped for now; it is run in the later session that switches the paid helper on. The paid helper stays off. Ready for that session:

- `scripts/helper-paid-exam.ts` asks the exam and the attacks (460 questions, Claude Haiku 5.5) with the shop's own prompt and check, and stops before the call
  that could pass the amount given; more than $0.73 is refused. Without `--pay` it sends nothing. Tried only with a stand-in service.
- What the test takes from the AI credit: about $0.34, at most $0.73. The larger model (Sonnet) would pass $3 and is not proposed.
- That sum is worked out by `scripts/helper-paid-cost.ts`, which sends nothing.
- An Anthropic key cannot be used inside a cloud session: that session first decides with the owner where the test runs.
- Preparing it showed that the check threw away every answer with a price right before a full stop. Repaired, with a test.

The paid model is switched on only if it passes the same exam with 0 unsafe.

## 5. Still open

- **Privacy page (session 35's file)**: it needs one sentence on the memory: "If you agree, this browser keeps the products the helper showed you for up to
  30 days; one button deletes them." The memory asks before it keeps anything, and nothing leaves the browser.
- A native speaker reads `HELPER-SENTENCES.md`.
- The paid function reads at most 300 products of a store. Before it is switched on, let it read all of them.
- Old phones: no pattern that looks back (`(?<=`, `(?<!`) in code a shopper's browser loads. CI caught two; all are gone (`scripts/check-old-phones.mjs`).

Undo files of the three migrations: `docs/handoff/undo/helper-one-dollar-undo.sql`, `helper-learns-undo.sql` and `held-second-yes-undo.sql` (proven back and forth by `scripts/local-db/undo-test.sh`). Points 7, 8, 10, 11, 12, 13 and 15, the paid exam's script and this handoff were merged together in one pull request on the owner's order (31 Dec 2026).
