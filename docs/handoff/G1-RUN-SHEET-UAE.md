# G1 run sheet: the first real order, UAE (planned for 12 January 2027; rewritten 1 January 2027)

The first real cash-on-delivery order goes through the UAE store, placed by a person the owner knows there ("the tester"). It proves what no practice
copy can: that an order from souqhana.com/ae reaches the order site `ops-ae.yawmiyati.shop`, that Taager takes it, calls, ships and collects, that **"Send to
Taager"** sends an order that waited, what Taager charges for two products ordered together at its second-product price, and whether it respects **free delivery**.
**Nothing in this sheet is switched on, ordered or asked until the owner says yes.**

`bun scripts/g1-rehearsal.ts ae` reads the three SQL files **out of this page** and plays the whole test on the practice copy, return included, in every
pull request. So change them here only, and copy them from here. The Saudi sheet is `G1-RUN-SHEET-SA.md`; this one goes first.

## 0. Everything the owner must click, in order

**Two or three days before**
1. Chrome, signed in to Taager's **UAE** account: run the bookmarklet **sync** (v15: when its box opens press **Choose myself**, then type `quick`; the same wherever this sheet says sync, and `stock` for a stock run) until it says it has finished, then one **stock** run.
2. `/admin` → **End the pause** (only after the sync). The night after it must be green: until then the gate stays red.
3. **Database backup: ask Rasheed.** He switched that workflow off, and the gate wants a full backup of the last 24 hours. He decides when it runs again; it must run on the day itself.

**The day before**
4. Run **sync** and **stock** again, then **Taager add all**, so every product is on the order site.
5. `/admin` → Settings → Stores and ordering → UAE: **orders a day** is written there, and switch **Quiet opening** on. From now on the first order of every
   phone waits for your tap.
6. `/admin` → Settings → Launch: press the **test message** and see it arrive in Telegram. (Or Claude applies file 1, which does the same.)
7. Ask the tester for a time when he can order within 30 minutes, answer Taager's call, and later give something back.

**On the day, before 23:00 Beirut** (a message after that hour comes at 08:00)

8. Run **sync** again, then one **stock** run. **Reading 1**, section 5: write down Taager's number of pieces **with the hour**.
   Then tell Claude: **"Yes, open the UAE test window."** Or press it yourself: `/admin` → Settings → Stores and ordering → UAE → **Open a test window**.
   The database refuses while a line of the launch gate is red, and says which.
9. Send the tester section 3 and the word "now".
10. Telegram: an order waits, reason **first order**. Look at it, then press **Send to Taager** (there, or in `/admin` → Orders). If it says that the reading of its products is old, run the small sync first (one click on the bookmark), then press again. It is on the order site within two minutes.
11. When Claude says it is there, ordering is switched off again: nothing to click. Your tap in step 10 also works after the window has closed.
12. Taager dashboard (UAE) → **Orders**: the order is there with the same products and pieces. Screenshot to Claude. **Reading 2**, right then.

**After**

13. After the confirmation call, open the order in Taager: screenshot the price of each product of the pair, and the delivery fee and the amount to collect. **Reading 3.**
14. When Taager shows it as shipped: **Reading 4.** The reading at which the number drops is when Taager takes the pieces: `/admin` → Settings → Stock control →
    UAE: choose that moment.
15. After delivery: Taager dashboard → **Wallet**: screenshot the profit of this order. Compare the charges with Claude (section 6).
16. The return (section 7): you are told in Telegram; the clicks stand there.

## 1. What is switched on, and for how long

| Switch | Before | During the test | How |
|---|---|---|---|
| UAE ordering (`stores.checkout_enabled`, code `ae`) | off | **on**, at most 2 hours | the test window: file 2 with Staging SQL, or the button in `/admin`. It closes by itself |
| UAE quiet opening (`store_opening.quiet`) | off | **on**, from the day before, and it stays on | the owner's switch in `/admin`; only he can switch it (`QUIET-OPENING.md`) |
| UAE stock control (`stock_rules.enabled`) | on since 31 December | on | it cannot go off while the store takes orders (`ordering_open`) |
| UAE offers in use (`taager_offer_trust`) | listed | **watching**, and they stay so | file 2: each kind counts for its first five orders; the sixth gets no such offer until those five are compared |
| Ordering in the other four stores; indexing; ads; paid AI; "Taager discounts proven" (Settings → Taager sync → More) | off | off | untouched |

**Window:** on only when the tester is ready with the page open, and **off again as soon as his order is written down** (stage 2), normally within 30
minutes. Hard limit: **2 hours**, kept by the database itself: after that no order is taken, also from a page that is still open (`LAUNCH-GATE.md`). While it is
on, anyone who opens /ae can order (the store is not indexed, so few people will). A stranger's order waits for your tap like the tester's: do not send it, tell Claude.

Three files, each a migration made from this page only after the owner's yes. Files 2 and 3 go in the same pull request, merged but not applied, so that
switching off never waits for checks.

**File 1, the day before: stock control on** (it is since 31 December; the file changes nothing then) **and every check run afresh.** Nothing opens.
```sql
-- G1, UAE, 1 of 3: stock control on (owner's yes on <date>). No store opens without it.
update public.stock_rules set enabled = true, changed_at = now() where store_code = 'ae' and not enabled;
select public.stock_counts_refresh('ae');
select public.stock_follow('ae');
select public.stock_steps_refresh('ae');
select public.stock_mark('ae');
select step, count(*) from public.stock_steps where store_code = 'ae' group by step;
-- A test message in Telegram, and a fresh look at the order site, the test order and the customers' pages. The answer says which lines are still red.
select public.launch_check_now('ae');
```
**File 2, on the day: the test window.** The launch gate must be green, all lines but the delivered test order, which is what this test makes. If it is refused, nothing of the file stays.
```sql
-- G1, UAE, 2 of 3: the test window (owner's yes on <date>). It closes by itself after 2 hours; file 3 closes it earlier.
-- Refused, with the red lines named, while one line of the launch gate is red. Each kind of offer in use is watched from now on: its first five orders are compared.
select public.launch_window_open('ae', 120);
select public.order_checkout_state('ae');
```
**File 3, the moment stage 2 passes or the window ends: ordering off.** Stock control stays on, so the order's pieces are followed.
```sql
-- G1, UAE, 3 of 3: ordering off again after the test order; the window ends with it.
update public.stores set checkout_enabled = false where code = 'ae';
select public.order_checkout_state('ae');
```

What the answers mean: `launch_gate: <lines>` = these lines are red; `select public.launch_gate('ae', true);` says why, and `/admin` says what to do; `stock_control_off` = stock control is off;
`checkout: false, why: sync` = the last sync is over 72 hours old, so shoppers cannot order although the switch is on.

## 2. The basket (chosen 1 January 2027 from the store; looked at again on the day)

One cheap product with its partner at Taager's second-product price («أضفه مقابل …» on its page), the two together just over AED 159, so delivery is free.

| | Main product + partner (Taager product ids) | Together | On 1 January |
|---|---|---|---|
| **A** | 21225 portable 7.5 l car fridge + 22801 car window sunshade set | AED 179 | the partner is "low": not offered today |
| **B** | 22791 portable car washer + 10920 car scratch remover | AED 209 | the partner is "low": not offered today |
| **C** | 18615 cordless vegetable slicer + 22828 electric lunch box | AED 239 | the partner is "low": not offered today |
| **Spare, works today** | 21225 portable 7.5 l car fridge + 7585 folding windscreen sunshade (AED 149), **and one** 21590 washable towel roll (AED 59) | AED 208 | all three well in stock |

The store has five such pairs; these are all whose two products come over AED 159. Taager showed few pieces of each partner on its last reading, and the store
hides a pair while one of its products is low. Claude takes the first line that is offered after the sync of the day before, else the spare one, and says
which in the chat. The tables below are written for A: **AED 179, delivery free**.

- **Delivery is free on purpose**: the total the caller says shows at once whether Taager collects our total or adds its own fee (section 4).
- The nightly re-price can move a price a little: the total on the order page is the one to compare.

## 3. What the tester does

1. On his phone, open **souqhana.com/ae** when the owner says ordering is on. He must **not** be signed in to /admin (an owner's order is always a test
   that never reaches Taager).
2. Open the main product and, under its buttons, add the partner with **«أضفه مقابل …»**. (Spare basket: then also one towel roll.)
3. His real name, his **UAE mobile number**, his emirate, city and full address.
4. Note the total on the page (delivery must say free) and send the order. Screenshot the thank-you page: it shows the order number.
   If the page says "try again", he may press again or reload: it stays one order.
5. **Answer Taager's confirmation call** (usually within a day) and confirm. Write down: the **day and hour** of the call, the total the caller says, **whether delivery
   is named apart and how much**, whether the caller offers more, and the delivery day.
6. When the parcel comes: the **day and hour**, pay the courier, keep the receipt, photograph the parcel, the label and the receipt. One parcel or two? **Open nothing.**
7. Send the owner the screenshot, the notes, the photos and the amount the courier collected. Then the return, section 7, **the same day**.

## 4. What is checked at each stage

| Stage | Who | Check | Pass |
|---|---|---|---|
| 0. The day before | Claude | Taager read under 24 h old; a database backup from the last 24 hours; `launch_gate('ae', true)` has no red line; the basket in stock, not low in `stock_steps`, shown and on the order site; quiet opening on; `woo_connections` for `ae` read/write; the nightly checks `order_site` and `order_lookup` green; price audit 0; the safe copy of orders on (`order_copy_rule`) | all true, or the next basket of section 2 |
| 1. Switch on | Claude (owner's yes) | file 2 applied, its answer says when the window ends; every kind in `taager_offer_types_used('ae')` is `watching`; `order_checkout_state('ae')` answers `checkout: true` | the order button is visible |
| 2. Order taken, waiting | Claude | `store_orders`: `status = 'received'`, `gate_action = 'hold'`, `gate_reasons` = `first_order`, total = the total he saw; one line in `order_copies`; nothing at ops-ae; **no** line in `stock_holds` | all true → **switch off at once** |
| 2b. Switch off | Claude | file 3 applied; `order_checkout_state('ae')` answers `checkout: false` | off |
| 2c. The owner's tap | owner, then Claude | after "Send to Taager": `status = 'sent'`, a `connector_order_id`; its line in `order_copies` is gone; `stock_holds` holds 1 and 1 pieces; `taager_order_charges` has the kind `second_product`; the order at ops-ae is **processing**, cash on delivery, two products | within two minutes |
| 3. Taager takes it | owner | the order is in the owner's Taager dashboard with the same products and pieces; Claude writes down the status names the plugin gives | within 24 h |
| 4. Confirmation call | tester → owner | the total said on the call | see below |
| 5. Taager's prices | owner, then Claude | the price of each product of the pair, and the delivery fee | section 6 |
| 6. Delivery | tester | parcels, amount paid at the door | our total |
| 7. Settlement | owner, then Claude | the wallet's profit for this order against the profit our pricing planned | the same, or explained |
| 8. The return | tester, owner, Claude | section 7 | written down |

**If stage 2c fails.** Not sent: do nothing for 15 minutes, it is sent again by itself after 1, 5 and 15 minutes, never twice; two hours after the tap the owner gets a
Telegram message. "Too little stock" after the tap: nothing is decided yet, the owner chooses there. Never ask the tester to order a second time.

**Who charges delivery** (`docs/handoff/PRICING-V2.md` needs the answer; it holds for this store only)

| The caller and the courier ask for | Meaning | What Claude sets (`TAAGER_DELIVERY` in `pricing/switch.ts`) |
|---|---|---|
| AED 179, our total | **(a)** Taager collects our order's total | `"order_total"` (as it is today) |
| AED 198, 19 more | **(b)** Taager adds its own delivery fee. **Stop:** no store opens with free delivery until this is solved. Is there a "free shipping" setting in Taager? (Look; do not change it.) | `"taager_adds"` |
| another amount | write it down; Claude works out which lines were counted | – |

**What this order cannot show:** what happens with our delivery fee on an order that pays one. The Saudi order does that the next day.

## 5. What the owner writes down, always with the hour

Taager's own number of pieces stands on each product's page. The moment it drops is when Taager takes the pieces.

| Taager's stock number | Day and hour | Main product | Partner |
|---|---|---|---|
| 1. Before the order | | | |
| 2. Right after the order is in Taager | | | |
| 3. After the confirmation call | | | |
| 4. After it is shipped | | | |

| Also | Day and hour | What |
|---|---|---|
| The call: what was said, the total, delivery named apart? | | |
| **Every status word** Taager shows for this order, one line each, exactly as written | | |
| Shipped | | |
| At the door: days since the order | | |
| What the courier collected | | |

Other sellers buy too: a drop of 1 on both at the same reading is ours. If it cannot be told apart, the setting stays on "shipped", which is
always safe. After the return is back, look once more: do the pieces come back?

## 6. Comparing what Taager charged

**A charged amount is a supplier cost: never in a file, a pull request or an issue of this public repository.** The owner sends the screenshots; Claude prepares
the line, the owner runs it in Supabase → SQL Editor. Amounts in fils.

- The pair: `select public.taager_offer_tested('ae', 'second_product', <listed: ordinary price of one + second-product price of the other>, <charged for the two>, 'G1');`
- The same amount (half a percent either way) confirms that kind of offer; another amount switches it off in this store at once and tells the owner.
- Nothing more is needed for the order itself. Do not also run `taager_order_charged`.

Quantity prices, bundles and sales are not part of this order: they stay "watching" and their first five orders are compared.

## 7. One return

The store promises 7 days for any reason, so the tester gives back the partner product, unopened, on the day it arrives. It shows the way for every later customer.

1. **Tester:** souqhana.com/ae → the helper («اسأل …») → writes that he wants to give the partner product back, with the order number and his phone. The helper says the 7 days and
   gives him a case number.
2. **Owner:** Telegram says so within minutes; the same case stands in `/admin` → Orders. Ask Taager for the return (your own yes: it contacts Taager), then press
   **"Sent to Taager"**. It asks again after 2 days.
3. Write down what Taager answers: who collects it, when, **who pays the way back**, whether one product of an order can go back at all, and how the
   customer gets his money (its page says: bank account).
4. Taager agrees: press **"Refund agreed"**. When the tester has the money: in `/admin`, **another amount**, what the partner cost in the pair (not "the products only": that is the whole order). Taager says no: "No refund is due", and the published 7 days must be looked at before the store opens.
5. **Claude checks:** the case is closed with the right amount, the order's status at the order site, the money tables in `/admin`, and the pieces at Taager.

## 8. Afterwards

1. `select code, checkout_enabled from stores` shows every store `false`.
2. Claude writes a "Results" section here (each stage, pass or fail, the tables of section 5, the return; **no charged amounts, no name, phone or
   address**), and updates `TAAGER-DISCOUNTS.md` (matched or not), `CONNECTOR-SITES.md`, `STOCK-CONTROL.md` and `SUPPORT-2026-12-28.md`.
3. Delivered: the gate's last line turns green here, and it is the "test order of another store" for Oman, Egypt and Iraq (`QUIET-OPENING.md`).
   The owner decides, separately, when ordering opens for good.
