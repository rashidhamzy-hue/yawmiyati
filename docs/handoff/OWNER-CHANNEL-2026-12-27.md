# Owner channel: Telegram for the owner, a message form for customers (27 December 2026)

Branch `claude/inspiring-sagan-f3n2v7`: pull request 826's branch (it contains 818) with pull request 812's branch merged in. **Merge order: 818, 812, 826,
then this one.** Status: SOURCE-ONLY and tested against a pretend Telegram and a local copy of the database schema. Nothing was merged, written to the real
database, deployed or checked live. No real Telegram message was sent. Everything starts switched off. Pictures (made-up data): `owner-channel-shots/`.

## What it does

**Telegram bot** (`supabase/functions/yawmiyati-telegram`, `_shared/channel/`)

| Message | When |
|---|---|
| Order waiting, order that did not reach Taager | At once, also at night |
| Store down, ordering down | At once, also at night; one more when it works again |
| Customer message | At once from 8:00 to 23:00 Beirut; what arrives at night comes at 8:00 |
| New order | One each up to 19 a day, then one message an hour |
| Taager sync due | From 24 hours before products start to hide |
| Nightly run failed, a store lost more than 5% of its products (with the likely reason) | Once per problem, not at night |
| Summary | 9:00 Beirut, only after a day with an order (placed, delivered or refused), a customer message or a problem. Never an "everything is okay" message (owner, 29 Dec 2026) |

- Commands: `today`, `orders`, `messages`, `stores`, `stock`, `product <Taager ID>`, `help`.
- Only one private Telegram account is answered. Everybody else gets silence. The secret Telegram sends with each call is derived from the bot's token.
- A message waits in the database until Telegram has taken it. When Telegram is down, limits us or the bot is blocked, it waits and tries again. If Telegram took a
  message and our answer was lost, the same message can arrive twice; it is never lost.
- Every button works once and expires. "Send to Taager", "Cancel" and "Hide" ask again. The log is in the admin page, "Who decided what".
- Order alerts hold the order number, store, products and amount, never the customer's name, phone or address.
- Free questions: built, OFF. `claude-haiku-5-5`, at most $0.50 a day; the most a question can cost is reserved in the database before the call. It can only read.

**Customer form** (`yawmiyati-message`, `CustomerMessageForm.tsx`, words in `message-copy.ts`), the same in all five stores: in the helper (complaint, damaged or
wrong product, return, cancel, "I want a person", or no answer found), at the end of the help page and under the returns text. It shows only while the owner's switch is on.
Limits: 5 an hour and 10 a day per sender, 4 a day per contact, 80 a day per store, a hidden field for robots. Deleted after 90 days, and its copies in the owner's
Telegram chat are emptied too. The privacy page says so, and names Telegram.

**WhatsApp**: every text and link that promised a number or a WhatsApp confirmation is gone from the storefront. The dark function `yawmiyati-whatsapp` is untouched.

## Found on the way

- **"Send to Taager" on a held order never reached Taager.** The button in the admin page only marked the order in our database; on the order site it stayed "on hold".
  Now the decision is also carried to the order site, and the owner is told when the order site does not take it. Whether Taager's plugin picks up an order that
  *leaves* "on hold" is not proven: add it to the G1 test.
- `docs/order-site-check-test.sql` (not in the list the checks run) fails at "OSITE8 not back", also without this work.

## 29 December, step by step

**Replaced by the one list in `ADS-SOCIAL-2026-12-28.md`.** Kept for its details.

1. Merge 818, 812, 826, then this pull request (bring `main` into each branch with a normal merge commit first; wait for green checks).
2. Workflow **Staging SQL**, `kind=migration`, one at a time in this order, each only if it is not applied yet: `20261230090000_pricing_ladder.sql`,
   `20261230100000_one_offer_system.sql`, `20261231090000_owner_pages.sql`, `20261231100000_product_page_status.sql`, `20261231110000_owner_channel.sql`.
   The first four have their own steps in `OFFERS-FINAL-2026-12-26.md`, `ADMIN-PAGES-2026-12-27.md` and `PRODUCT-PAGE-2026-12-27.md`.
3. **Staging SQL**, `kind=test`, `owner-channel-test.sql` (it rolls back).
4. Workflow **Deploy owner channel functions** (after "Deploy owner pages function").
5. The owner creates the bot and saves its token (below).
6. The owner connects Telegram, types `help`, `stores` and `stock`, and compares two figures with `/admin`.
   **Contact rule (owner, 30 Dec 2026):** the form and the helper take a mobile number of that store's country, by the order form's own rule (`marketMobile`), or an e-mail.
   A plainly made-up number (its last seven digits are one digit or count up or down: `unrealPhone`) is refused with an example. From abroad: e-mail. Test: `message-contact.test.tsx`.
7. The owner switches the customer form on. Send one test message from one store; it must arrive in Telegram; press "Done".
8. Storefront QA (30 pages per store at most) and the shopping probe, as after every storefront deploy.

Undo: "Disconnect Telegram" and "Switch off" in Settings stop everything at once.

## Create the bot and connect it (the owner)

1. In Telegram, search for **@BotFather** (blue check mark), press Start, send `/newbot`.
2. Name: `Yawmiyati`. Username: any free name ending in `bot`.
3. BotFather answers with a token (numbers, a colon, letters). It is a password: never paste it in a chat with anybody, Claude included.
4. Supabase dashboard → the Yawmiyati project → Edge Functions → Secrets → add `TELEGRAM_BOT_TOKEN`, paste the token, Save.
5. `yawmiyati.shop/admin` → Settings → **Connect Telegram** → open the link → **Start**. The bot answers "Connected". The code works once, for 10 minutes.

**29 December**: the first "Connect Telegram" failed. Supabase refuses an UPDATE or DELETE without WHERE on every API connection, and the practice copy did not.
Fixed by `20261231191000_api_safe_updates.sql`; the practice copy has the same protection now (`scripts/local-db/safeupdate.c`), and `scripts/check-function-where.py` reads every function.
Proof on the real database: Staging SQL, kind `proof`, file `owner_channel_proof` (connect, switch, tick, disconnect through the API, all undone).

## E-mail copy (later, OFF)

Needs a Yawmiyati sender (a DNS change, the owner's yes) and the secrets `ALERT_EMAIL_API_KEY`, `ALERT_EMAIL_FROM`, `OWNER_EMAIL`. No other project's e-mail account may be
used. Before switching it on: name e-mail on the privacy page, and decide who deletes the mailbox copies after 90 days (nothing does that automatically).

## A new kind of approval (for the ads system)

One row in `owner_action_types` (title, choices, how long it is valid), then `owner_channel_ask(...)`. Buttons, the second question, expiry and the log come with it.
The answer is recorded in `owner_actions.choice`; the ads system reads it there and acts on it itself (handler `record`). Example in `docs/owner-channel-test.sql` and in the pretend-Telegram run.

## Tests

| What | Result (27 Dec, local) |
|---|---|
| `bun scripts/owner-channel-sim.ts`: the real bot code against a pretend Telegram (wrong account, wrong and used code, old button, double tap, three senders at once, Telegram down, limited and blocked, 200 orders in an hour, order site down) | 49 checks passed |
| `docs/owner-channel-test.sql` | passed |
| `bun run test` | 2,157 passed |
| Guards, build, `deno check`, `scripts/admin-simple-qa.cjs` | passed |
| `scripts/owner-channel-shots.cjs`: the form filled in and sent in a real browser, five stores | passed |

Not proven until 29 December: a real Telegram account, the figures against real data, and an order that really moves at the order site.

## Words of a problem (owner, 30 Dec 2026)

One problem is one message with three things: what happened, **Customers:** whether they notice, **To do:** what to press or whom to tell (`messages.ts`, `night-words.ts`).

- "The nightly run failed" is written only for a store whose run left no record. A run with one unfinished step says which work did not finish.
- The count of failed background calls is one for the whole database. The night judges it once, with Saudi Arabia, the first store (`daily.ts`); before, all five stores reported the same old failure.
- Tests: `telegram-problems.test.ts`, `scripts/owner-channel-sim.ts`.
