# Customer data: what is kept, for how long, who reads it (28 December 2026; the customer record added 31 December 2026)

No order exists yet, so there is no customer data yet. The table says what the system does once orders come.

| What | Where | How long | Who can read it |
|---|---|---|---|
| **Name, phone, address, note** | The store's order site (`ops-…`, WooCommerce at Hostinger) | Today: for ever. With the switch below: 180 days after the order is finished | Owner; Claude through the order-site key; Hostinger's staff as the host |
| Name, phone, address, note, **encrypted** | Our database (`order_copies`), only until the order site has the order | Minutes as a rule, **7 days at most** (owner's yes, 30 Dec 2026). Not in any backup | Our order functions, which hold the key; the signed-in owner for an order that is still not sent. `docs/handoff/ORDER-NEVER-LOST.md` |
| Name, phone, address | **Taager**, who calls and delivers | Taager's own rules. We cannot delete there | Taager, the courier |
| Order: number, products, amounts, status, dates, profit | Our database (`order_tracking`, `store_orders`) | Always: these are the figures | Owner in `/admin`; Claude |
| One-way code of the phone | Our database, with the order | Today: for ever. With the switch: 180 days. It cannot be turned back into a number without our key | Our functions only |
| Region, ad click | Our database, with the order | Same | Same |
| One-way codes of the connection and browser | `order_attempts` | 7 days (already on) | Our functions only |
| Customer messages: text, phone or e-mail | `customer_messages`, and the owner's Telegram chat | 90 days, then deleted in both (already on) | Owner; Claude; Telegram as the carrier |
| Order look-up tries | `order_lookup_attempts` | 1 day (already on) | Our functions only |
| **The customer record**: name, phone, region, city, address in one sealed box per person and store; dates of the first and last order | Our database (`customer_records`), written only after an order is safe | Until 180 days after the last finished order (with the switch below), or her own deletion the same day | Our order functions, which hold the key `CUSTOMER_RECORD_KEY`; the signed-in owner, one customer at a time, each look written down. A copy of the database without the key shows no name and no phone |
| The owner's one note on a customer, sealed | `customer_records.note_box` | With the record | The signed-in owner |
| **Ticks**: which box, date, exact wording, version, store; the phone sealed a second time for the marketing layer | `customer_consents`, `customer_records.marketing_box` | Until she takes it back; at most 24 months after her last order. Nothing at all when both boxes stayed empty | Our functions; the owner on the customer page |
| What she asked on the privacy page (looked, withdrew, deleted): kind and day, no name | `customer_request_log` | 400 days | Owner; Claude |
| The owner's looks at a customer | `owner_channel_log` | As that log | Owner; Claude |
| Planned messages (off): kind, product or order number, a stop code | `customer_reminders` | Dropped after two weeks unsent; gone with the record | Our functions |
| Which platform a hashed phone was sent to (off, empty) | `ad_list_sent` | Until it was taken off there | Our functions |
| "Picked for you": products this browser looked at and ordered | **Her own browser only**, after a yes to the measuring question | Until «نسيان مختاراتي», a "no", or she clears the browser | Nobody but the page in her browser |
| "Let this customer order again" notes | `customer_risk` | With the switch: until none of the customer's orders is known any more | Owner |
| A copy of the whole database | Cloudflare R2, encrypted (pull request 837) | 14 days | Only who holds the passphrase |

Never kept: card details (none are asked), the internet address. Claude can read the database and the order sites when a task needs it; figures are read, never names, unless the owner asks.

## The customer record and the two layers (owner, 31 December 2026, session 35)

Decided by the owner: two layers in one encrypted record.

1. **Service, every customer.** Name, phone, region, city, address, orders: only for delivery, returns, recalls and refused parcels.
   One record per person and store: the phone is brought to one form first, so the same number written differently is one customer.
   The record is sealed the way session 30 seals the safe copy of an order (`_shared/crypto/sealed.ts`), with its own key, which is
   only a secret of the functions (`CUSTOMER_RECORD_KEY`), never in the database. It is written after the order is safe; if it fails,
   the order is untouched and nobody is told (`_shared/customer/record.ts`).
2. **Marketing, only with a tick.** Two boxes in the order form, both empty at the start (Saudi Arabia and the UAE): offers by message;
   ads through a hashed list. The sentences and their version are in one place, `_shared/customer/consent-words.ts`: a change is a new
   version, and an old tick keeps the wording she saw. Without a tick: no message, no list, and the same order.

Never asked, never guessed: gender, age, religion, health, income. Never sold or shared. The same prices for everybody.

**Taking it back** (privacy page, "Your data with us", order number and phone together): what we hold (kinds and dates, never the
values), withdraw each tick, delete. The same day. With an order under way the ticks end at once and the delivery data goes when the
order is finished (`customer_deletions_finish`, each night). Ten wrong tries an hour from one connection, then it waits.

**Each night** (`customer_records_night`, step `customer_records`): deletions that waited; ticks 24 months after the last order; and,
with the switch, records 180 days after the last finished order. Small steps; the log counts and names nobody.

**The customer page** `/admin/customers`: by phone or by order number, one customer. No list of people and no download exists, in the
page or in the database functions. Sixty looks an hour.

**Lists for ads** and **messages**: prepared, off: `AD-LISTS.md`, `CUSTOMER-MESSAGES.md`.

**Refused parcels, without people**: `owner_refused_patterns(store, days)` on the Analytics page: by area, section and source; a group
under ten parcels at the door is not shown, and a store under ten shows nothing.

### What we cannot reach

- Taager's own records of the order, and the courier's.
- The host's backups of the order site.
- Our encrypted backups of the database (14 days) and of the orders.
- The order on the order site itself, as long as the 180-day switch is off: her deletion empties our record, not the order there. The
  sentence she reads after a deletion says so.
- A hashed phone already sent to an ad platform leaves there only when the list is sent again without it. Nothing was ever sent.
- After a deletion the one-way code of a phone stays 90 days beside a refused parcel, so that the refused-parcel rule still works.

### «مختارات لك» (section 8)

`src/lib/store/picks.ts`. Worked out in her browser from two lists the browser keeps after a yes to the measuring question. Never from
the connection address. Never a product of wellness or grooming, nor a health or personal-care product elsewhere (by the words of its
title), neither as a pick nor as a reason. The title says only «مختارات لك». One switch forgets it.

### «تابع من حيث توقفت» and the helper's welcome (1 January 2027)

The shelf shows her own list of products looked at (`recently-viewed.ts`, kept only after a yes to the measuring question, 12 at most); «مسح» empties it here and for the picks. The browser asks the store for those products by
name, as it asks for any page, to show today's price; nothing is kept on our side. The helper says "welcome back" once a visit from `assistant-memory.ts` (its own yes, 30 days): the section's name only, never health, body, children or religion.

## The nightly clean-up of orders, OFF

**The owner decided on 28 December 2026: it stays off for now. On 31 December 2026: it is built ready and goes on only after one real order was cleared by hand without Taager's plugin reacting.** The same switch also lets the nightly step empty customer records after 180 days.

`supabase/migrations/20270107093000_customer_data.sql` and `supabase/functions/_shared/learn/forget-customers.ts`. It runs inside the nightly run of each store.

1. It takes orders that were **delivered, refused, returned, never answered or cancelled more than 180 days ago**, at most 40 per store and night. An order that is still under way is never touched, however old.
2. On the order site it empties name, phone, address, note, connection and ad click. Products, amounts, status, country and dates stay. It reads the order again to see that it is clear.
3. Only then it empties the phone code, region, ad click and free text in our database. An order the site did not clear waits for the next night, and the nightly result says so.
4. It stops by itself if anything listens to *changed* orders on the order site, so that a clean-up can never reach Taager as an order.
5. A log says how many orders were cleared and when. It names no order and no person.

What it changes for you: after 180 days you can no longer search an old customer by phone. "Two refused orders in 90 days" is not affected.
What it does not reach: Taager's own records, Hostinger's backups of the order site, and backups of up to 14 days.

**To switch it on, the owner says yes.** Then Claude runs one line as a migration: `update public.customer_data_rule set enabled = true, changed_at = now();`
In the same change the privacy page must say 180 days (`src/lib/store/page-copy.ts`), because the page has to tell the truth on that day.

**First test on a real order site: not done.** The order site was a pretend one. Test order T of the UAE test (5 January) should be cleared once by hand before the switch goes on, to see that Taager's plugin does not react.
