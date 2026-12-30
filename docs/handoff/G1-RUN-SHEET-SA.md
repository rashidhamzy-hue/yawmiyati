# G1 run sheet: the first real order, Saudi (30 Dec 2026)

The first real cash-on-delivery order goes through the Saudi store, placed by a person the owner knows there ("the tester"). It proves what no practice
copy can: that an order from yawmiyati.shop/sa reaches the order site `ops-sa.yawmiyati.shop`, that Taager takes it, calls, ships and collects, and what
Taager charges for two pieces, for a pair and for delivery. **Nothing in this sheet is switched on, ordered or asked until the owner says yes.**

`bun scripts/g1-rehearsal.ts sa` reads the three SQL files **out of this page** and plays the whole test on the practice copy, return included, in every
pull request. So change them here only, and copy them from here. The UAE sheet is `G1-RUN-SHEET-UAE.md`; it goes first. What it taught is written here before the Saudi day.

## 0. Everything the owner must click, in order

**The day before**
1. Tell Claude: **"Yes, switch stock control on in Saudi Arabia."** Claude applies file 1 and says which products it calls low or closed.
   It changes the store: from the counts of 30 December about 250 to 290 products low (no quantity price, at most 2 pieces) and about 210 closed; those 210 cannot be ordered at Taager today either.
   In `/admin` → Settings → Stores and ordering, under this store, write how many **orders a day** you allow (Claude suggested a figure in the chat). Without it no store opens.
2. In Chrome, signed in to Taager's **Saudi** account: run the bookmarklet **sync** (v14) until it says it has finished, then one **stock** run.
3. Same account: run the bookmarklet **Taager add all**, so every product is on the order site.
4. Ask the tester for a time when he can order within 30 minutes, answer Taager's call, and later give one product back.

**On the day**

5. Run **sync** again, then one **stock** run. **Reading 1:** write down Taager's number of pieces of each product (its own page in Taager), section 5.
   Then tell Claude: **"Yes, open the Saudi test window."** Or press it yourself: `/admin` → Settings → Stores and ordering → Saudi Arabia → **Open a test window**.
   Nothing is switched on without one of the two. The database refuses while a line of the launch gate is red, and says which.
6. When Claude says ordering is on, send the tester section 3 and the word "now".
7. When Claude says the order arrived, ordering is switched off again: nothing to click.
8. Taager dashboard (Saudi) → **Orders**: the order is there with the same products and pieces. Send Claude a screenshot. **Reading 2**, right then.

**After**

9. After the confirmation call, open the order in Taager: screenshot the price of **each product**, the delivery fee and the amount to collect. **Reading 3.**
10. When Taager shows it as shipped: **Reading 4.** The reading at which the numbers drop is when Taager takes the pieces: `/admin` → Settings → Stock control →
    Saudi: choose that moment.
11. After delivery: Taager dashboard → **Wallet**: screenshot the profit of this order. Compare the charges with Claude (section 6).
12. The return (section 7): you are told in Telegram; the clicks stand there.

## 1. What is switched on, and for how long

| Switch | Now | During the test | How |
|---|---|---|---|
| Saudi ordering (`stores.checkout_enabled`, code `sa`) | off | **on**, at most 2 hours | the test window: file 2 with Staging SQL, or the button in `/admin`. It closes by itself |
| Saudi stock control (`stock_rules.enabled`) | off | **on**, from the day before, and it stays on | file 1. It cannot go off while the store takes orders (`ordering_open`) |
| Saudi offers in use (`taager_offer_trust`) | listed | **watching**, and they stay so | file 2: each kind counts for its first five orders; the sixth gets no such offer until those five are compared |
| Ordering in the other four stores; indexing; ads; paid AI; "Taager discounts proven" (Settings → Taager sync → More) | off | off | untouched |

**Window:** on only when the tester is ready with the page open, and **off again as soon as his order is on the order site** (stage 2), normally within 30
minutes. Hard limit: **2 hours**, kept by the database itself: after that no order is taken, also from a page that is still open (`LAUNCH-GATE.md`). While it is on, anyone who opens /sa can order (the store is not indexed, so few people will); every order in that window
is real. An order that is taken but not yet sent when ordering goes off is still sent by itself (`ORDER-NEVER-LOST.md`).

Three files, each a migration made from this page only after the owner's yes. Files 2 and 3 go in the same pull request, merged but not applied, so that
switching off never waits for checks.

**File 1, the day before: stock control on.** Nothing opens. The last line shows how many products it calls low or closed.
```sql
-- G1, Saudi, 1 of 3: stock control on (owner's yes on <date>). No store opens without it.
update public.stock_rules set enabled = true, changed_at = now() where store_code = 'sa' and not enabled;
select public.stock_counts_refresh('sa');
select public.stock_follow('sa');
select public.stock_steps_refresh('sa');
select public.stock_mark('sa');
select step, count(*) from public.stock_steps where store_code = 'sa' group by step;
-- A test message in Telegram, and a fresh look at the order site, the test order and the customers' pages. The answer says which lines are still red.
select public.launch_check_now('sa');
```
**File 2, on the day: the test window.** The launch gate must be green, all lines but the delivered test order, which is what this test makes. If it is refused, nothing of the file stays.
```sql
-- G1, Saudi, 2 of 3: the test window (owner's yes on <date>). It closes by itself after 2 hours; file 3 closes it earlier.
-- Refused, with the red lines named, while one line of the launch gate is red. Each kind of offer in use is watched from now on: its first five orders are compared.
select public.launch_window_open('sa', 120);
select public.order_checkout_state('sa');
```
**File 3, the moment stage 2 passes or the window ends: ordering off.** Stock control stays on, so the order's pieces are followed.
```sql
-- G1, Saudi, 3 of 3: ordering off again after the test order; the window ends with it.
update public.stores set checkout_enabled = false where code = 'sa';
select public.order_checkout_state('sa');
```

What the answers mean: `launch_gate: <lines>` = these lines are red; `select public.launch_gate('sa', true);` says why, and `/admin` says what to do; `stock_control_off` = file 1 was not applied;
`checkout: false, why: sync` = the last sync is over 72 hours old, so shoppers cannot order although the switch is on.

## 2. The basket (chosen 30 Dec 2026 from the store; looked at again on the day)

| Line | Product (on /sa) | Pieces | On 30 Dec | What it proves |
|---|---|---|---|---|
| 1 | Dish brush with soap dispenser (`/sa/p/soap-dispensing-dish-brush-steel-scrubber-22623`) | **2** | SAR 129 (one: 69) | does Taager charge its two-piece price on our order? This is also the product that goes back (section 7) |
| 2 | Hanging closet organiser, five shelves (`/sa/p/hanging-closet-organizer-5-shelves-21950`) | 1 | with line 3: SAR 169 | the main product of a **pair** |
| 3 | five-bar trouser hanger (`5-bar-pants-hanger-closet-organizer-15973`), by «أضفه مقابل …» on the page of line 2 | 1 | (alone: 99 + 89) | does Taager charge its second-product price, and for which of the two? |

**Total SAR 298 (about US$79), delivery free**, paid in cash at the door. The nightly re-price can move it a little: the total on the order page
is the one to compare.

- **Delivery is free on purpose.** A pair and a quantity price together pass SAR 239 in this store. Our order then asks nothing for delivery, so the total
  the caller says shows at once whether Taager collects our total or adds its own fee (section 4).
- **None of the three may be "low"** in stock control on the day: a low product has no quantity price and no pair, and then the order proves nothing about them.
  On 30 Dec Taager showed 84, 69 and 35 pieces; the hanger is the one to look at.
- If one is out of stock, low or hidden, Claude names another with the same purpose; the basket always keeps one quantity price and one pair.

## 3. What the tester does

1. On his phone, open **yawmiyati.shop/sa** when the owner says ordering is on. He must **not** be signed in to /admin (an owner's order is always a test
   that never reaches Taager).
2. Open product 1, choose **2 pieces**, add to cart. Open product 2, and under its buttons add product 3 with **«أضفه مقابل …»**.
3. Cart → order. His real name, his **Saudi mobile number**, his region, city and full address.
4. Note the total on the page (delivery must say free) and send the order. Screenshot the thank-you page: it shows the order number.
   If the page says "try again", he may press again or reload: it stays one order.
5. **Answer Taager's confirmation call** (usually within a day) and confirm. Write down: the total the caller says, **whether delivery is named apart and how
   much**, whether the caller offers more, and the delivery day.
6. When the parcel comes: pay the courier, keep the receipt, photograph the parcel, the label and the receipt. One parcel or two? **Do not open product 1.**
7. Send the owner the screenshot, the notes, the photos and the amount paid. Then the return, section 7, **the same day**.

## 4. What is checked at each stage

| Stage | Who | Check | Pass |
|---|---|---|---|
| 0. The day before | Claude | Taager read under 24 h old; a database backup from the last 24 hours; file 1 applied; `launch_gate('sa', true)` has no red line; the three products in stock, none low in `stock_steps`, shown and on the order site; `woo_connections` for `sa` read/write; the nightly checks `order_site` and `order_lookup` green; price audit 0; the safe copy of orders on (`order_copy_rule`) | all true, or a replacement basket named |
| 1. Switch on | Claude (owner's yes) | file 2 applied, its answer says when the window ends; every kind in `taager_offer_types_used('sa')` is `watching`; `order_checkout_state('sa')` answers `checkout: true`; the /sa cart shows the order button | button visible |
| 2. Order sent | Claude | `store_orders`: `status = 'sent'`, `gate_action = 'allow'`, a `connector_order_id`, total = the total he saw; its line in `order_copies` is gone (nothing personal is kept once the order site has it); `stock_holds` holds 2, 1 and 1 pieces; `taager_order_charges` has the kinds `quantity` and `second_product`; the order at ops-sa is **processing**, cash on delivery, three products | all true → **switch off at once** |
| 2b. Switch off | Claude | file 3 applied; `order_checkout_state('sa')` answers `checkout: false` | off |
| 3. Taager takes it | owner | the order is in the owner's Taager dashboard with the same products and pieces; Claude writes down the status names the plugin gives | within 24 h |
| 4. Confirmation call | tester → owner | the total said on the call | see below |
| 5. Taager's prices | owner, then Claude | the price of the two pieces, of each product of the pair, and the delivery fee | section 6 |
| 6. Delivery | tester | parcels, amount paid at the door | our total |
| 7. Settlement | owner, then Claude | the wallet's profit for this order against the profit our pricing planned | the same, or explained |
| 8. The return | tester, owner, Claude | section 7 | written down |

**If stage 2 fails.** Not sent: do nothing for 15 minutes, it is sent again by itself after 1, 5 and 15 minutes, never twice; after 2 hours the owner gets a Telegram
message. Switch ordering off meanwhile. `on-hold` or waiting in `/admin`: switch off; the owner decides there. Never ask the tester to order a second time.

**Who charges delivery** (`docs/handoff/PRICING-V2.md` needs the answer; it holds for this store only)

| The caller and the courier ask for | Meaning | What Claude sets (`TAAGER_DELIVERY` in `pricing/switch.ts`) |
|---|---|---|
| SAR 298, our total | **(a)** Taager collects our order's total | `"order_total"` (as it is today) |
| SAR 326, 28 more | **(b)** Taager adds its own delivery fee. **Stop:** no store opens with free delivery until this is solved. Is there a "free shipping" setting in Taager? (Look; do not change it.) | `"taager_adds"` |
| another amount | write it down; Claude works out which lines were counted | – |

**What this order cannot show:** whether Taager also collects our delivery fee of SAR 28 on an order below SAR 239 (a quantity price and a pair together
are always above it here). So of the first real orders after opening, the first one that pays delivery is compared in Taager before the next step is taken.

## 5. The four stock readings

Taager's own number of pieces on each product's page. The moment it drops is when Taager takes the pieces.

| Reading | When (date, hour) | Product 1 | Product 2 | Product 3 |
|---|---|---|---|---|
| 1. Before the order | | | | |
| 2. Right after the order is in Taager | | | | |
| 3. After the confirmation call | | | | |
| 4. After it is shipped | | | | |

Other sellers buy too: a drop of 2 on product 1 and 1 on the others at the same reading is ours. If it cannot be told apart, the setting stays on "shipped", which is
always safe. After the return is back, look once more: do the pieces come back?

## 6. Comparing what Taager charged

**A charged amount is a supplier cost: never in a file, a pull request or an issue of this public repository.** The owner sends the screenshots; Claude prepares
the lines, the owner runs them in Supabase → SQL Editor. Amounts in halalas.

- Two pieces of product 1: `select public.taager_offer_tested('sa', 'quantity', <Taager's listed price for 2>, <charged for the 2>, 'G1');`
- The pair: `select public.taager_offer_tested('sa', 'second_product', <listed: ordinary price of one + second-product price of the other>, <charged for the two>, 'G1');`
- The same amount (half a percent either way) confirms that kind of offer; another amount switches it off in this store at once and tells the owner.
- Nothing more is needed for the order itself. Do not also run `taager_order_charged`: it would judge both kinds by one sum.

Bundles and sales are not part of this order: they stay "watching" and their first five orders are compared.

## 7. One return

The store promises 7 days for any reason, so the tester gives back product 1, unopened, on the day it arrives. It shows the way for every later customer.

1. **Tester:** yawmiyati.shop/sa → the helper («اسأل …») → writes that he wants to give back one product, with the order number and his phone. The helper says the 7 days and
   gives him a case number.
2. **Owner:** Telegram says so within minutes; the same case stands in `/admin` → Orders. Ask Taager for the return (your own yes: it contacts Taager), then press
   **"Sent to Taager"**. It asks again after 2 days.
3. Write down what Taager answers: who collects the product, when, **who pays the way back**, whether one product of an order can go back at all, and how the
   customer gets his money (its page says: bank account).
4. Taager agrees: press **"Refund agreed"**. When the tester has the money: in `/admin`, **another amount**, SAR 129 (not "the products only": that is the whole
   order). Taager says no: "No refund is due", and the published 7 days must be looked at before the store opens.
5. **Claude checks:** the case is closed with the right amount, the order's status at the order site, the money tables in `/admin`, and the pieces at Taager.

## 8. Afterwards

1. `select code, checkout_enabled from stores` shows every store `false`.
2. Claude writes a "Results" section here (each stage, pass or fail, the four readings, the status names, the return; **no charged amounts, no name, phone or
   address**), and updates `TAAGER-DISCOUNTS.md` (matched or not), `CONNECTOR-SITES.md`, `STOCK-CONTROL.md` and `SUPPORT-2026-12-28.md`.
3. The owner decides, separately, when ordering opens for good.
