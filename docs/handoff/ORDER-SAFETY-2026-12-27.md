# Order safety (27 December 2026)

Branch `claude/charming-wozniak-em5c84`: pull request 827's branch with `main` merged in. **Merge after 827.** Status: DATABASE-TESTED on a local copy and
against a pretend order site, a pretend Cloudflare and a pretend Telegram. Nothing was merged, written to the real database, deployed or checked live.
Ordering stays off. The robot check and the waiting rule start switched off.

This file is public. It says what the protections are, not where they bite: each exact limit and weight is drawn at random inside a range when the migration
is applied, lives only in the database (`order_safety_rules`), and only the owner reads it (`/admin` → Settings → Order protection → See the switches → Exact limits).

## 1. What passed before (old code, attacked on a local copy)

| Attack or case | Before | Now |
|---|---|---|
| Two taps at the same moment | two parcels at the order site | one |
| The order was made but its answer was lost, then a retry | two parcels | one: the order is searched for first |
| The same order id with another, bigger basket and another phone | the site got the new basket, our record kept the old total, no check ran | refused: one id is one basket, one total, one phone |
| One order refused before | passed (the WhatsApp tap it needed no longer exists) | passes alone, held with a second sign |
| 20 false orders from one connection, a new browser name each time | all passed | many orders from one connection are held for the owner; the connection alone never refuses (30 Dec 2026) |
| `kjhkjh`, `test order`, «فلان الفلاني» as a name; dots, digits or `test` as an address | passed | put right in the form, never held |
| Mickey Mouse, an insult, 0500000000 | passed | held with the reason; two of these together are refused |
| Any amount from a new number | passed | an extreme amount is held |
| Eight customers with the same phone model on one mobile network | **four were held** | all pass |
| Two missed calls, or two returns after a delivery | **refused** | pass |
| Omani numbers that start with 968 | **rejected in the form** | pass |
| A held order nobody answers | waited for ever | a reminder every day; nothing is cancelled by itself (section 4) |

Price, quantity, delivery and offers were already calculated on the server. That is now proved by the cases "a total typed lower", "a price, delivery and offer
added to the request", "an old basket after a price rise", "a set that ended", and odd quantities. A changed price is shown first and she confirms the new total.

## 2. The rule

1. **A slip in the form** (phone, name, city, address) is shown on the field. The form and the server use the same code (`_shared/order/form-text.ts`). One digit from end to end (such as 0555555555) is such a slip since 30 December 2026 (`oneDigitPhone`); every other number that looks made up is taken and held.
2. **Signs** are added up (`order_risk` in the database):
   - *Strong*, enough alone to hold: the same basket again within minutes, very many orders from one phone or connection, an extreme amount, a joke name, a made-up number.
   - *Medium*, needs any second sign: one refused order that no later delivery has cleared, an order the owner cancelled as false, a connection whose orders mostly ended badly, a failed robot check.
   - *Weak*, never holds by itself or with other weak signs: a busy connection, one phone model on it, a large order, missed calls, a browser that blocks the robot check.
3. **Normal** goes to Taager. **Doubtful** is held: Telegram shows the reason with "Send to Taager" and "Cancel". **Clearly false** (several signs of a false order in what was typed; never the connection or the kind of phone) is refused politely.
4. **Two refused orders in 90 days** stay blocked. The owner can unblock a number. A return after delivery and a missed call are not refusals.

## 3. One attempt, one order

The page keeps one id for an attempt until the basket, the phone or the total changes. The database locks the id and gives one sender at a time a short lease;
every later try first searches the order site for the order number. When the search gives no answer, nothing is sent and she is asked to try again.

## 4. A held order nobody answers (needs the owner's yes)

Changed on 30 Dec 2026 (`ORDER-NEVER-LOST.md`, section 6). A reminder on Telegram after 6 hours and then every day, one message for all waiting orders. With "Send unusual
orders to Taager for me" on, after 24 hours an order that is only unusual goes to Taager, who calls first, and the owner is told. One that looks false or repeated, or comes from
a crowded connection, waits for the owner. No rule cancels an order.

## 5. The robot check (Cloudflare Turnstile, free, invisible), prepared and OFF

If Cloudflare is down, slow, blocked by the browser or badly set up, honest orders still pass. A failed check is only one sign. A message from a proven program is refused;
messages without a proof are limited to a few a day.

The owner's clicks:

1. Open `https://dash.cloudflare.com/?to=/:account/turnstile` → **Add widget**.
2. Widget name: `Yawmiyati`. Region, if asked: Rest of World. Hostnames: `yawmiyati.shop` and `www.yawmiyati.shop`. Widget mode: **Invisible**. Pre-clearance: **No** → **Create**.
3. Two keys appear. Copy the **secret key** into Supabase → the Yawmiyati project → Edge Functions → Secrets → new secret named `TURNSTILE_SECRET_KEY` → Save. Never paste it in a chat.
4. Copy the **site key** (it is public) into `yawmiyati.shop/admin` → Settings → Order protection → See the switches → "Cloudflare site key" → **Save key**.
5. Press **Switch on** for "Robot check on customer messages", send one test message, then switch on "Robot check on ordering".

Undo: "Switch off" in the same place, at once.

## 6. What the customer sees

- The exact amount at the door stands on the order page before anything is sent, on every width.
- The thank-you page and the help page: the courier takes only this amount, and we never ask for card details, a code or a transfer.
- Nobody sees another person's order: the look-up needs the order number and its phone (or the browser that ordered), is limited per hour, gives one answer for every miss, and
  returns only the number, the status and the steps.
- The privacy page now says what is kept: with the order a one-way code of the phone, products, total, region, traffic source and status; for 7 days one-way codes of the connection
  and the browser. Name, phone and address go only to the order site. No internet address is stored.

## 7. Refused and false orders

`/admin/analytics` → "Refused and false orders": per store, product, region, campaign and ad: placed, confirmed, delivered, refused, never answered, cancelled, false. A percentage appears only
after enough finished orders. A warning needs more: the share must be over the limit even after allowing for chance. The warning comes once, on Telegram.

**For the ads system**: `order_ad_stops(store)` (service role) answers `{"store":bool,"products":[slug],"campaigns":[…],"ads":[…],"cities":[…]}`. Ask it before an ad starts
and at every check; whatever is listed must not be advertised. A stop ends by itself when the share is back under the limit. Campaigns are named `source | campaign`, ads
`source | campaign | ad`, so an ad's link must carry `utm_source`, `utm_medium=paid`, `utm_campaign` and `utm_content`. No ads system reads it yet.

"City" is the region from the order form's fixed list (it is not asked for in every store); the typed city is never kept with us.

## 8. Owner safety

- The admin page needs the owner's e-mail and password (Supabase sign-in), and the account must be a member of the store in `dashboard_members`. Settings need all five stores. A signed-in stranger gets nothing.
- The Telegram bot answers one private account, the one connected from the admin page.
- The built browser files were searched for secrets: none. They hold only the public address and the public key.
- **There is no second step at sign-in** (no code besides the password), so the password must be long and used nowhere else. To check in Supabase → Authentication → Sign In / Providers: "Allow new users to sign up" should be off.

### If the phone is lost

1. From a computer, open `yawmiyati.shop/admin` → Settings → Telegram and messages → See the switches → **Disconnect Telegram**. The bot is silent at once and old buttons stop working.
2. Supabase dashboard → the Yawmiyati project → Authentication → Users → the owner's account: change the password (send a password recovery). An admin page still open on the phone can work for up to one hour more.
3. From another phone or a computer: Telegram → Settings → Devices → end the lost phone's session.
4. Change the password of the e-mail account and sign it out everywhere: whoever reads that mail can reset the other passwords. Then do the same for Supabase, Cloudflare and GitHub.
5. If the bot's token was ever on that phone: @BotFather → `/revoke` → put the new token in Supabase → Edge Functions → Secrets → `TELEGRAM_BOT_TOKEN`.
6. With the new phone: Settings → Connect Telegram. Then read "Who decided what" for anything the owner did not do.

Before that day: put a screen lock on the phone and a two-step password on Telegram, e-mail, Supabase, Cloudflare and GitHub, and keep the recovery codes on paper.

## 9. Tests (local, 27 December)

| What | Result |
|---|---|
| `bun scripts/order-safety-sim.ts`: the real order and message code, the real database functions, pretend outside services; every case with the lowest and the highest limits | 147 cases passed: 58 honest (0 stopped), 48 attacks, 17 slips, 10 faults, 14 owner's tools |
| `docs/order-safety-test.sql` and the 78 older database tests | passed |
| `bun run test` | 2,177 passed |
| Owner-channel run, guards, build, `deno check`, both owner-page browser checks | passed |

`docs/{blacklist-order-quality,cod-orders,whatsapp-assistant}-test.sql` and four unit-test files stated the old rules and were changed to the new ones.

## 10. What still passes, and what is not proved

- A few false orders with believable names and numbers, spread over connections, still pass until the robot check is on, and a few after it. Taager's call is the last check.
- SOURCE-ONLY until live: which header carries the caller's address behind Supabase (`caller.ts`; without one the connection signs are simply silent), how each order site's search answers, a real Turnstile key, a real Telegram message.

## 11. 29 December, step by step

**Replaced by the one list in `ADS-SOCIAL-2026-12-28.md`.** Kept for its details.

1. First everything in `OWNER-CHANNEL-2026-12-27.md` (818, 812, 826, 827 and their migrations).
2. Bring `main` into this branch with a normal merge commit, wait for green checks, merge. "Deploy Yawmiyati Brain" starts by itself and also deploys `yawmiyati-order`; ordering is off, so the minutes before step 3 touch nobody.
3. Workflow **Staging SQL**, `kind=migration`: `20261231140000_order_safety.sql`, then `20261231141000_order_refusals.sql`.
4. **Staging SQL**, `kind=test`: `order-safety-test.sql` (it rolls back).
5. Workflow **Deploy owner channel functions** again: it carries the new Telegram messages and the message form's robot check.
6. The owner opens Settings → Order protection, reads the limits, and decides on "Decide waiting orders for me".
7. The owner sets up the robot check (section 5).
8. The owner sends one test order from the admin page's link; read in the function's log that a caller address arrives. Then the storefront QA (30 pages per store at most) and the shopping probe.

Undo: both switches off; a limit can be raised in Settings; ordering itself has its own switch. Still needs the owner's yes: ordering, spending, contacting Taager, launch switches.
