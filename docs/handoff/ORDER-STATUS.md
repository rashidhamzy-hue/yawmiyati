# Order-status tracking (built, dark)

Written 25 Dec 2026. Status: **DATABASE-TESTED on the local database and CI-PASSED on fixtures. Nothing was applied to
the real database, nothing was read from an order site, nothing was checked live.** Ordering is off in every store, so
no order exists to track; everything below waits for the owner's switches.

Why it exists: this is a cash-on-delivery store. Profit comes only from delivered orders, and a refused parcel costs
money. The owner needs, per store and per product, how many orders were placed, confirmed, shipped, delivered, refused,
cancelled and returned, and the rates between them.

**Added 26 Dec 2026: the look-up by order number + phone number from any device (owner: "yes, both required").
Section 12. Same status: DATABASE-TESTED locally, CI-PASSED on fixtures, nothing applied, nothing live.**

## 1. What existed before, and what this adds

Already there (sessions 3 to 20):

| Piece | Where | What it does |
|---|---|---|
| `order_tracking` | migration `20261130120000` | one row per order of a store's order site: status, raw status, items, totals, traffic source, phone **hash**, profit snapshot. No name, phone or address |
| The nightly read | `learn/daily.ts` step "orders", `learn/woo-orders.ts` | once a night per store: orders changed since the last read (WooCommerce REST, `modified_after`), status guessed by keyword (`lifecycleOf`), stored with `order_tracking_upsert` |
| `store_orders` | migration `20261201110000` | one row per order placed through our storefront: our order number, the browser's event id, the order site's order id |
| "Orders by product" (the older panel) | `brain_order_report`, `/admin/details` | counts per product and profit per delivered order |

What was missing, and is added here:

| Gap | Added |
|---|---|
| The newest reading simply overwrote the status: a late "confirmed" could move a shipped order back, a stray "cancelled" could reopen a delivered one | **the guard** (a trigger on `order_tracking`): only allowed moves happen, whoever writes |
| No history: only the current status and three dates | `order_status_events`, append-only: every report, its source, its time, the raw name, what the guard did |
| Status names were guessed in code; a wrong guess needed a deploy | `order_status_map`: the owner settles a name in `/admin` → Orders; the orders that stand on it follow |
| "Returned" meant both "came back undelivered" and "returned after delivery"; "cancelled" did not say whether the parcel had left | the model below keeps them apart |
| The owner could not correct an order | `brain_order_status_correct(store, order, status, reason)` |
| The customer saw nothing after the thank-you page | the order page shows the steps (`public_order_status`) |
| No rates, no revenue, no sort by refusal | `brain_order_status_report`, `/admin` → Orders → "Orders by product", with a table to download |
| Nothing for the ad platforms to pick up | `order_outcome_events` and two functions (section 8) |

## 2. The model

One status per order:

```
placed → confirmed → shipped → delivered → returned   (returned: only after delivery)
   │          │          └────→ refused                (at the door: the parcel comes back unpaid)
   └──────────┴──→ cancelled                           (before shipping: no parcel left)
placed → unreachable → confirmed / cancelled           (the confirmation call got no answer; the order may still be confirmed or cancelled)
```

- **cancelled** and **refused** are kept apart because they cost differently: a cancelled order never left; a refused
  one was shipped and comes back.
- `unreachable` and `unknown` are the two older values of `order_tracking.status` and stay valid. The customer sees
  `unreachable` as its own line; the owner's report counts it inside "cancelled" and shows it as "no answer".
  `unknown` is an order whose status name nobody has mapped; the customer sees it as "placed".
- Steps can be skipped (the nightly read sees an order once a day): placed → shipped is allowed.

### The allowed moves (`order_status_next` in the database, `nextStatus` in `_shared/order/order-status.ts`)

| The order stands at | A report of… | Result |
|---|---|---|
| placed, unreachable, confirmed | a later step, cancelled, refused (and "no answer" for a placed order) | applied (`forward`) |
| placed, unreachable, confirmed | returned | applied as **refused** (`as_refused`): a return of a parcel never seen delivered is a parcel that came back unpaid |
| shipped | delivered, refused | applied |
| shipped | cancelled, returned | applied as **refused** (`as_refused`): the parcel had left |
| delivered | returned | applied |
| any | an earlier step (confirmed after shipped, shipped after delivered…) | nothing changes (`late`), written to the history |
| refused | returned, cancelled | nothing changes (`covered`) |
| delivered | refused, cancelled | **nothing changes** (`conflict`): shown to the owner, who corrects by hand if the report is right |
| refused | delivered | `conflict` (a second delivery attempt that succeeded would arrive like this: see G1) |
| cancelled | shipped, delivered, refused, returned | `conflict` |
| any | the same status again | nothing, and no history line (`same`) |
| any | a name nobody mapped | nothing changes (`unknown`); a new order is stored as `unknown` |

The unit test `src/test/order-status.test.ts` reads the table of moves out of the database test
(`docs/order-status-tracking-test.sql`, part 1) and runs it through the TypeScript function, so the two cannot drift.

### Who may change a status

| Who | How | Guard |
|---|---|---|
| The nightly read | `order_tracking_upsert` (unchanged) | the trigger |
| The status reader (dark) | `order_status_report(store, order site id, raw status, time, guess, source)`, service role only | the trigger |
| The owner | `brain_order_status_correct(store, order, status, reason)`: reason required, any status, kept in the history with his user id | none: his word stands (verdict `corrected`) |
| The owner | `brain_order_status_map_set(raw name, status, note)` | none for the orders standing on that name (`remapped`); orders he corrected by hand are left alone |

## 3. Where statuses come from, and what is not known

**The only source is each store's order site** (the hidden WooCommerce site, `docs/handoff/CONNECTOR-SITES.md`), read
with its REST API: `GET /wp-json/wc/v3/orders?orderby=modified&modified_after=…&status=any`. Taager has no API; its
plugin on that site is expected to change the WooCommerce order's `status` as it confirms, ships and delivers.
There is **no webhook from the order site to us** for orders (the one-click link, `yawmiyati-woo-connect`, only
receives the REST key). So a status reaches us when we ask: once a night today.

The mapping table (`order_status_map`), as the migration fills it:

| Order site status | Our status | Basis | To confirm at G1 |
|---|---|---|---|
| `pending` | placed | WooCommerce's own | |
| `on-hold` | placed | WooCommerce's own. Our orders wait here when the quality filter wants a look first | |
| `processing` | placed | WooCommerce's own: the state our orders are created in | does Taager's plugin leave it until the confirmation call? |
| `completed` | delivered | WooCommerce's own | does the plugin write it only on delivery (not on "sent to Taager")? |
| `cancelled` | cancelled | WooCommerce's own | does the plugin use it for a refusal at the door too? (after "shipped" the guard already counts it as refused) |
| `failed` | cancelled | WooCommerce's own (a payment state; not expected for cash on delivery) | |
| `refunded` | returned | WooCommerce's own | does the plugin use it for a return after delivery? |
| **anything else** | **unknown, to confirm at G1** | recorded the first time it is seen, with the keyword guess | every name the plugin writes |

For a name the table does not settle, the reader's keyword guess is used (`lifecycleOf` in `learn/woo-orders.ts`:
"confirm", "ship", "deliver", "refus", "return", Arabic equivalents); a name no keyword fits leaves the order as it was.
Every such name of the last 90 days appears in `/admin` → **Orders** → "What do these Taager words mean?", with the number
of orders and our guess, and a list to choose what it means. **No Taager status name is known today**: the repository
documents none, and the names in the fixtures ("wc-confirmed", "wc-shipped"…) are invented.

Other gaps:
- **Granularity**: one reading a night. Two steps on the same day are seen as one jump; the skipped step is shown to
  the customer as passed, without a date.
- **Dates** are the order site's "last modified" time of the reading, not the courier's own event time.
- **Reason** for a refusal or cancellation: read from order meta keys that are guesses too (`normalizeWooOrder`).
- **No tracking number and no courier name** exist in the data; none is shown.
- **What a refused parcel costs us** is not in the data. `store_commerce_facts.refused_parcel_cost_minor` is empty in
  every store; the report shows refused parcels as a count, with no money, until the owner records the figure
  (`brain_set_refused_parcel_cost(store, amount in minor units)`), once Taager confirms it.

## 4. The customer's order page (`/<cc>/order/<order number>`)

- Shows, when the database has a status: the order number, the steps reached with the date of each
  (placed, confirmed, shipped, delivered; or cancelled, refused, returned, "could not reach you"), the steps ahead
  while the order is on its way, and one sentence about what comes next.
- The sentences state only facts the store already states: the confirmation call before shipping, cash on delivery,
  and, once delivered, the store's own returns sentence (`customer-service-copy.ts`). **No delivery time** is shown.
- Words: `shop-copy.ts` (`orderStatusTitle`, `orderSteps`, `orderNext`), the same in all five stores.
- Without a status the page is exactly what it was. That is the case for: every visitor today (ordering is off), a
  browser that did not place the order, an owner test order, a database without this migration, any error.
- noindex is unchanged.

**How an order is identified.** Two things must match in `public_order_status(store, order number, event id)`:
the order number (in the address) and the order's **event id**, the random UUID the browser makes when it sends the
order (the same one `order_begin` uses to recognise a double tap, unique per store). The browser keeps it in its own
storage when the order is accepted (`rememberOrderKey`, the last ten orders, nothing personal). Knowing or guessing an
order number is not enough; a wrong number and a wrong id give the same empty answer.
Consequence: the status shows **at once** only in the browser that placed the order. On any other device the customer
types the order number and the phone number the order was placed with (section 12).

## 5. The owner's report

**Where (30 Dec 2026):** `/admin` → **Orders** has the week per store, the words to settle, "Correct one order" and "Orders by product" (30 days, with the table to download);
**Money** has the 12 months per store. The wide table with every rate is still on `/admin/details` → "Order status by product".

`brain_order_status_report(store, days 7/30/90, minimum orders 5)`, owner only:

- Per product and for the whole store: placed, confirmed, shipped, delivered, refused, cancelled (with "no answer"
  inside it), returned, still open.
- **confirmed, shipped, delivered** count every order that reached the step, also after it moved on.
  **refused, cancelled, returned** count where the order stands now.
- Rates: confirmation = confirmed / placed; delivery = delivered / shipped; refusal = refused / shipped;
  return = returned / delivered. Orders still on their way are in "shipped", so a recent window understates delivery.
- **Delivered revenue**: the product lines of orders that stand at "delivered" (no delivery fee; a returned order earns
  nothing). In USD at the store's reporting rate (`store_commerce_facts.per_usd`).
- **Delivered profit**: the snapshot taken when the order was first read: items total, minus Taager's cost of every
  piece (`taager_catalog.financials.originalPrice` at that moment), minus Saudi VAT on the amount above Taager's
  minimum. Before ads. An order with several products is split by what each cost the customer. Delivered orders whose
  cost was not known are counted and said so.
- **Refused parcels cost**: refused × the recorded cost per parcel, only when it is recorded (section 3). Else "–".
- Sorted by the worst refusal rate among products with at least the minimum number of orders; products under it
  follow, greyed, so one refused order does not top the list.
- Also shown: status names not confirmed yet (with a list to settle each), reports the guard refused as conflicts,
  a form to correct one order by hand, and a CSV download of the table.
- An order with two products counts once for each product; the totals count each order once.

"Orders by product" (the older panel) is unchanged.

## 6. What is dark, and how it is switched on

Nothing in this work runs today:

| Piece | State today |
|---|---|
| The migration | **not applied** to the real database |
| The guard and the history | start working the moment the migration is applied: every later nightly read passes through them. With no orders they do nothing |
| The status reader (`syncOrderStatuses`, action `order_status` of `yawmiyati-daily`) | **not scheduled**; takes the scheduler's secret only; answers `checkout_off` and reads nothing while ordering is off for the store |
| The order page | asks the database only when the browser holds an order's key, which needs a real order |
| The owner's panel | until the migration is applied it shows one line: the report could not be loaded |
| Ads outcomes | rows are written by the guard; nothing reads them |

Merged code does **not** depend on the migration at run time: the storefront and `/admin` fall back as described, the
nightly loop does not call anything new, and the new action is never called.

To switch on, in this order:

1. Merge. Apply `supabase/migrations/20261229070000_order_status_tracking.sql` with the **Staging SQL** workflow, then
   run `docs/order-status-tracking-test.sql` there (rollback-only).
2. The edge functions deploy on merge (`Deploy Yawmiyati Brain`): `yawmiyati-daily` gains the action `order_status`.
   Nothing calls it.
3. **G1** (the owner's real test order per store): after it, open `/admin` → **Orders** and settle the
   words under "What do these Taager words mean?" (section 7).
4. Owner's switch: ordering on for a store. From then on the nightly read fills the statuses of real orders.
5. Optional, needs the owner's yes: a more frequent reading. One scheduled job per store calling `yawmiyati-daily`
   with `{"store":"sa","action":"order_status"}` and the scheduler's secret, for example hourly between 08:00 and
   22:00 local time, never between 03:15 and 04:05 UTC (the nightly loop). It is a migration with `cron.schedule`,
   written and applied only then. Without it the customer's page moves once a day.
6. When Taager confirms what a refused parcel costs: `select public.brain_set_refused_parcel_cost('sa', <minor units>)`
   as the owner (or a line in a migration).

## 7. What the G1 test must confirm

For each store's test order, write down from the order site (wp-admin → WooCommerce → Orders, and the order's notes):

1. The exact `status` value after each event: order received by Taager, confirmation call succeeded, call not answered,
   cancelled on the call, handed to the courier, delivered, refused at the door, returned after delivery.
2. Whether `completed` appears only on delivery.
3. Whether a refused parcel and a customer return get different statuses (the guard assumes "returned" before any
   "delivered" is a refusal).
4. Whether Taager re-attempts a refused delivery (would arrive as `refused` → `delivered`, a conflict today).
5. Whether a cancelled order can be re-confirmed (`cancelled` → `confirmed` is ignored as late today).
6. Where the reason for a refusal or cancellation is written (which meta key or note).
7. Whether a tracking number or a courier name is written anywhere on the order.
8. What Taager charges us for a refused parcel, per store.
9. How long after the real event the status changes on the order site.

Then: settle each name in `/admin` → **Orders**, and send points 3 to 5 to Claude if they differ from the table in section 2 (the
moves are one SQL function and its TypeScript twin).

## 8. Ads hook (exposed, not wired)

The first time an order becomes **delivered**, **refused** or **returned** (by a report or by the owner's correction),
the guard writes one row to `order_outcome_events` (unique per order and outcome). Two service-role functions:

- `order_outcomes_pending(store, channel, limit)` → rows `{id, market, order_number, status, at, woo_order_id,
  total_minor, slugs, pieces}` not yet marked for that channel (`'meta'`, `'snap'`, …). Only orders placed through our
  storefront are offered, because the event must name the same order number as the Purchase did.
- `order_outcomes_sent(ids, channel)` marks them.

`src/lib/store/order-status.ts` has the adapter: `parseOrderOutcome(row)` and `orderOutcomeChange(row, {phone})`, which
returns exactly the `OrderStatusChange` that `orderStatusEvent` in `src/lib/analytics/meta-order-status.ts` takes
(event ids `delivered.<order number>`, `refused.<order number>`, `returned.<order number>`). A test builds one.

Not built on purpose: a sender. It would run server-side behind the ads switch, read the phone of that one order from
the order site at that moment (`woo_order_id`), hash it, send, mark the row, keep nothing. The database holds no phone.
An order corrected from delivered to refused has both rows; a sender decides whether to send the second.

## 9. Privacy rules

- No name, phone number, address or email is stored by any of this. `order_tracking` holds a keyed one-way hash of the
  phone (for the blacklist), as before.
- The three new tables have row-level security on and no grant to visitors or signed-in users; only the service role
  and the functions read them. A test checks the grants.
- The one function open to visitors, `public_order_status`, needs the order number **and** the order's event id, and
  answers with `order_number`, `status` and `steps` (status + time) only: no item, amount, cost, profit, traffic
  source, reason, raw status name or order-site id. Tests check the keys of the answer.
- The look-up by order number + phone (section 12): the phone number the customer types is sent to the order function
  only to be compared, as the same keyed one-way hash the order was stored with; it is not stored or logged, and the
  answer holds the order's steps and dates only. What is kept, for one day, to limit guessing: the order number tried,
  that hash, and a keyed hash of the caller's network address (never the address itself).
- Costs and profit exist only in owner functions (`brain_is_member`), like `brain_order_report`.
- The history is append-only: a trigger refuses every update and delete.

## 10. Files

| What | Where |
|---|---|
| Migration | `supabase/migrations/20261229070000_order_status_tracking.sql` |
| Database test (381 seeded orders, three stores) | `docs/order-status-tracking-test.sql` (`scripts/local-db/run.sh test order-status-tracking`, CI job `database`) |
| Moves, mapping, reader | `supabase/functions/_shared/order/order-status.ts`, fixtures `…/order/fixtures/woo-status.ts` |
| Endpoint action (dark) | `supabase/functions/yawmiyati-daily/index.ts`, action `order_status` |
| Customer side | `src/lib/store/order-status.ts`, `src/components/store/OrderStatusTimeline.tsx`, `StoreCommerceGuard.tsx`, words in `shop-copy.ts` |
| Owner side | `src/components/owner/{OwnerOrders,OwnerOrderTools,OrderStatusPanel}.tsx`, `src/lib/store/brain-client.ts`, `src/routes/admin_.orders.tsx` |
| Unit tests | `src/test/order-status.test.ts`, `order-status-page.test.tsx`, `order-status-panel.test.tsx` |

## 11. Known limits and open questions

1. Decided and built (owner, 26 Dec 2026): the look-up by order number and phone number, section 12.
2. `order_tracking_upsert` still returns its own `status_changed` count; a report the guard refuses is counted there
   as a change. Only that counter is affected (it is printed in the nightly log), not the data.
3. The blacklist and the daily scorecards read `order_tracking.status` as before. One difference after the migration:
   a "returned" or "cancelled" reported for a parcel that left and was never delivered is stored as `refused`.
4. Owner test orders (`store_test_orders`) never reach the order site and have no status.
5. The local preview shop (`scripts/local-shop`) has no fixture for `public_order_status`, so the order page there is
   today's page; the timeline is covered by component tests on fixtures.

## 12. Look-up by order number + phone number, from any device (built 26 Dec 2026, dark)

Owner, 26 Dec 2026: "Order status by phone number + order number from any device: yes, both required."

### How it works

```
order page form ──POST {action:"status", market, order_number, phone}──▶ Edge Function yawmiyati-order
   (browser)                                                             · origin check, 8 kB body limit, 6 requests a minute per caller (as for orders)
                                                                         · order number read as typed; phone normalised as the order form's was (marketMobile)
                                                                         · phone → HMAC-SHA-256 with BLACKLIST_HASH_KEY (the hash orders are stored with)
                                                                         · caller's address → keyed hash
                                                    service role ──▶ order_status_by_phone(store, order number, phone hash, caller hash)
                                                                         · counts the tries, compares store_orders.phone_hash, calls public_order_status
```

- **Where the check runs, and who can call it.** The comparison is in the database function `order_status_by_phone`
  (migration `20261229080000_order_status_lookup.sql`), which **only the service role** may execute: visitors and
  signed-in users are refused by the database (the SQL test tries it as `anon`). It is reached through the order
  function only. It could not be a public database function like `public_order_status`: the second factor there is a
  random UUID nobody can guess, while here it is a phone number, which must be hashed with a key the browser must never
  hold, and whose tries must be counted per caller address, which only a server sees.
- **How phones are stored and compared.** No phone number is stored anywhere. When an order is placed the order
  function normalises the phone (`marketMobile` in `learn/order-quality.ts`: Arabic-Indic digits, spaces, dashes,
  `+`/`00`, the country code, the leading zero, then the store's own mobile pattern) and keeps HMAC-SHA-256 of it under
  `BLACKLIST_HASH_KEY` in `store_orders.phone_hash`. The look-up does exactly the same to what the customer types and
  the database compares the two 64-character hashes as whole values. `src/test/order-lookup.test.ts` checks, for every
  store, that each way of typing a number reaches the stored hash.
- **One answer for every miss.** No such order, a phone that is not this order's, another store's number, an order that
  was never placed (refused by the quality filter, or never reached the order site), a number or phone that cannot be
  right: `{"status":"not_found"}`, HTTP 200, the same body. Misshapen input is still put to the database with values that
  match nothing, so the work done and the counting are the same too. The page shows one sentence and blames no field.
- **Limits** (per hour, in the database, kept in `order_lookup_attempts`):

  | Counted | Limit | Stops |
  |---|---|---|
  | failed tries on one order number (any caller, any phone) | 5 | guessing the phone of a known order |
  | failed tries with one phone (any order number, any caller) | 10 | walking order numbers with a known phone |
  | tries of any kind from one caller address | 20 | scanning from one place |
  | requests to the order function per caller a minute (in memory, as before) | 6 | bursts |

  Over a limit the answer is `rate_limited` (HTTP 429) whatever was typed, **right or wrong**, and the try is not
  counted again, so the limit ends by itself an hour after the tries that caused it. Two tries on the same order number
  or phone run one after the other (advisory locks), so a burst cannot slip past the count. Successful looks do not use
  up the failed-try limits. Rows are deleted after one day by the next call: no scheduled job.
- **What the answer carries.** Exactly what `public_order_status` returns: `order_number`, `status`, `steps`
  (status + time). The database builds it from those three keys only, the order function re-reads them one by one
  (`publicOrder`), and the browser parses them with the same `parseOrderStatus` as the device-bound view. The event id
  never leaves the database, so a look-up does not unlock the device-bound view or anything else.

### The customer's screen

- `OrderLookupForm` on the order page (`/<cc>/order/<anything>`; `/<cc>/order/track` is the address to link to). Two
  labelled fields (order number; phone: `type=tel`, `inputmode=tel`, `autocomplete=tel`, 16 px, `dir=ltr`), each with
  its example and its own error; one `btn-primary`. An order number in the address is filled in.
- States: idle; loading (button disabled, said to screen readers); found (the same `OrderStatusTimeline`, and "look
  up another order"); not found or mismatch (one sentence, `lookupNotFound`); too many tries (`lookupLimited`: "about
  an hour", no clock); unavailable (`lookupUnavailable`). Words: `shop-copy.ts`, the `lookup…` block, the same in all
  five stores except the country's word for a mobile.
- Nothing typed is kept in the browser. The browser that placed the order still sees its status at once, without the form.
- **While ordering is off (today): the form is not shown.** The order page asks `order_checkout_state` and draws the
  form only in a store whose order submission is on; with it off no order exists and a form that can find nothing
  would look broken. Today's page is unchanged in all five stores, and the help centre's "how do I follow my order?"
  answer (`customerServiceCopy.tracking`) is unchanged because it is still true.
- **Without the migrations, or before the function is deployed** (only reachable with ordering on): the form answers
  "unavailable" in one quiet sentence. The function as deployed before this change reads the request as an order and
  answers 400 `invalid`; a database without the migration makes the new function answer 503; the browser treats both,
  and every other surprise, as "unavailable". Never an error page.

### Switching it on, in order

1. Merge. With **Staging SQL**: `20261229070000_order_status_tracking.sql`, then
   `20261229080000_order_status_lookup.sql` (it calls `public_order_status`, so this order matters). Then run
   `docs/order-status-tracking-test.sql` and `docs/order-status-lookup-test.sql` there (both rollback-only).
2. The order function deploys on merge (`Deploy Yawmiyati Brain`, it watches `_shared/order/**`). Check its log.
   `BLACKLIST_HASH_KEY` is already one of its secrets (orders need it); without it the look-up answers "not configured".
3. Nothing more: the form appears in a store when the owner switches its ordering on.
4. When ordering goes on, add the links (not added now, so that nothing points at a page that shows no form): the
   footer and the help centre → `/<cc>/order/track`, and one sentence at the end of `customerServiceCopy.tracking`
   and in the privacy page (both sentences are in the session's report).

### Known limits

1. Someone who knows an order number can lock its look-up for an hour with five wrong phones, and someone who knows a
   phone can lock that phone's look-ups with ten wrong numbers. The browser that placed the order is not affected.
2. Customers behind one shared address (a mobile carrier's gateway) share the 20-an-hour limit.
3. The caller's address is the first `x-forwarded-for` entry the Edge Function receives, as for orders.
4. If ordering is switched off again after orders exist, the form hides with it (the device-bound view stays).
5. A phone number that passes the store's pattern at the order site but not ours cannot be looked up; the order form
   and the look-up use the same pattern, so this needs an order placed outside our storefront.
6. With ordering on, the page's heading on another device is still the order page's own («لم نجد بيانات هذا الطلب»,
   `page-copy.ts`) until a look-up succeeds; worth rewording when ordering goes on.

### Files

| What | Where |
|---|---|
| Migration | `supabase/migrations/20261229080000_order_status_lookup.sql` |
| Database test | `docs/order-status-lookup-test.sql` (`scripts/local-db/run.sh test order-status-lookup`, CI job `database`) |
| Order function | `supabase/functions/_shared/order/status-lookup.ts`, action `status` in `yawmiyati-order/index.ts` |
| Customer side | `src/lib/store/order-lookup.ts`, `src/components/store/OrderLookupForm.tsx`, `StoreCommerceGuard.tsx`, words in `shop-copy.ts` |
| Unit tests | `src/test/order-lookup.test.ts`, `src/test/order-lookup-form.test.tsx` |
