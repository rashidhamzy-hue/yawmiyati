# What the helper learns (31 December 2026)

Each week the owner gets two lists in `/admin` → Settings → "What the helper learns":

1. **Questions without an answer**: what people typed that the free rules did not understand, most asked first, with a suggested answer when
   something the store already publishes fits. The owner changes it, approves it once, and the helper gives it from then on.
2. **Products we do not have**: what people asked for and the store does not sell, for the catalogue.

On Mondays one Telegram message says how many lines wait. Lines older than eight weeks are deleted by themselves.

## State: OFF, SOURCE-ONLY on the real database

| Switch | Where | Now |
|---|---|---|
| Database update `20270125100000_helper_learns.sql` | Staging SQL, only after the owner writes "apply now" | not applied (DATABASE-TESTED on the practice copy) |
| `HELPER_LEARNS` | `src/lib/store/helper-learns.ts` | `false`: no browser asks or sends anything |
| The owner's switch | the card in `/admin` | off; the card is not there before the database update |

Order: apply the update, set `HELPER_LEARNS` to `true` and merge, then the owner presses "Switch on".

## Rules

- **No person in the lists.** Names, phones, e-mails and long numbers are taken out in the browser (`wordsToKeep`); a question that held one, or that is
  about health, religion, family or an order, is not sent at all. The database refuses links, tags, e-mails and five or more digits a second time.
  It keeps the store, the week, the words and how often; no address, no time of day.
- **An approved answer is checked twice** with the same check as a paid answer (`reply-check.ts`): when the owner writes it (a price, a day, a discount, a
  warranty or "original" the store does not publish cannot be approved), and again each time before it is given. A figure that has changed since silences it.
- **Limits** against floods: notes a day for all stores together, and different lines a week in a store. The database chooses the figures at the first
  "Switch on"; they stand only there. Above them nothing is kept; the shopper notices nothing.
- An answer is given only when nearly all telling words are the same (`sameQuestion`); one shared word is never enough.

Checked by `src/test/helper-learns.test.tsx`, `docs/helper-learns-test.sql` and `scripts/admin-simple-qa.cjs`.
