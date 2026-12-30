# G1 run sheet: the first real order, UAE (written 15 Dec, brought up to date 30 Dec 2026)

The first real cash-on-delivery order goes through the UAE store, placed by the owner's friend in the UAE ("the
tester"). It proves, for the UAE, what no fixture can: that an order from yawmiyati.shop/ae reaches WooCommerce on
`ops-ae.yawmiyati.shop`, that Taager's plugin takes it, that Taager calls, ships and collects, and what Taager charges
for 2 pieces and for a second product. **Nothing in this sheet is switched on until the owner says yes.**

**Corrected 30 Dec 2026.** The old steps would have been refused: since then the database opens a store only when stock control is on there
(`stock_control_off`) and when no kind of offer it uses is merely "listed" (`taager_offers_not_confirmed`; the UAE uses quantity prices, second-product
prices and bundles). The three SQL files below do both, in the right order. `bun scripts/g1-rehearsal.ts` reads them **out of this page** and plays the
whole test on the practice copy, in every pull request; so change them here only, and copy them from here.

**Before anything else:** `20270110090000_order_basket.sql` must be on the real database and the order function deployed after it
(`docs/handoff/ORDER-SPEED.md`), and each store measured once. Without it an order can time out.

## 0. Everything the owner must click, in order

**The day before**
1. Tell Claude: **"Yes, switch stock control on in the UAE."** Claude applies file 1 and looks at the products it calls low or closed.
   It changes the store: from the counts of 30 December about 48 products low (no quantity price, at most 2 pieces) and 1 closed.
2. In Chrome, signed in to Taager's **UAE** account: run the bookmarklet **sync** (v14) and wait until it says it has finished, then one **stock** run.
3. Same account: run the bookmarklet **Taager add all**, so every UAE product is on the order site.
4. Ask the tester for a time when he can order within 30 minutes and answer Taager's call.

**On the day**

5. Run **sync** again, then one **stock** run. Write down Taager's number of pieces for **both products** (their own pages in Taager).
   Then tell Claude: **"Yes, switch UAE ordering on for the test."** Nothing is switched on without this sentence.
6. When Claude says ordering is on, send the tester section 3 and the word "now".
7. When Claude says the order arrived, ordering is switched off again: nothing to click.
8. Taager dashboard (UAE) → **Orders**: check that the order is there with the same products and pieces; send Claude a
   screenshot. **Write down the number of pieces of both products again**, right after the order arrives there.

**After**

9. After the confirmation call, open that order in Taager: screenshot the price Taager charges for each product and the
   delivery fee. **Write down both numbers of pieces a third time, and a fourth time after it is shipped.** The moment they drop is
   when Taager takes the pieces; then `/admin` → Settings → Stock control → UAE: choose that moment.
10. After delivery, Taager dashboard → **Wallet**: screenshot the profit for this order.
11. Compare the charge with Claude (section 6). A right charge confirms the quantity prices; a wrong one switches them off in the UAE.

## 1. What is switched on, and for how long

| Switch | Now | During the test | How |
|---|---|---|---|
| UAE ordering (`stores.checkout_enabled`, code `ae`) | off | **on** | one migration (below), applied with Staging SQL |
| UAE stock control (`stock_rules.enabled`) | off | **on**, from the day before, and it stays on | file 1. It cannot be switched off while the store takes orders (`ordering_open`) |
| UAE offers in use (`taager_offer_trust`) | listed | **watching**, and they stay so | in file 2: each kind counts for its first five orders; the sixth gets no such offer until those five are compared |
| Ordering in sa, om, eg, iq | off | off | untouched |
| Indexing (`INDEXING_LIVE`) | off | off | untouched: the store stays out of search engines |
| WhatsApp confirmations | off | off | untouched: orders go straight to the order site |
| Paid AI | paused | paused | untouched |
| Taager discounts proven (UAE; Settings → Taager sync → More) | off | off | untouched: it decides re-pricing only, and has nothing to do with opening |

**Window:** ordering is switched on only when the tester is ready with the page open, and **off again as soon as
his order is on the order site** (stage 2), normally within 30 minutes. Hard limit: **2 hours**. If he has not ordered
by then, switch off and pick another time. While the switch is on, anyone who opens /ae can order (the store is not
indexed, so few people will); every order in that window is real.

Three files, each a migration made from this page only after the owner's yes (the file name carries the time it is made). Files 2 and 3 go in the same pull
request, merged but not applied, so that switching off never waits for checks.

**File 1, the day before: stock control on.** Nothing opens. The last line shows how many products it calls low or closed.
```sql
-- G1, UAE, 1 of 3: stock control on (owner's yes on <date>). No store opens without it.
update public.stock_rules set enabled = true, changed_at = now() where store_code = 'ae' and not enabled;
select public.stock_counts_refresh('ae');
select public.stock_follow('ae');
select public.stock_steps_refresh('ae');
select public.stock_mark('ae');
select step, count(*) from public.stock_steps where store_code = 'ae' group by step;
```
**File 2, on the day: ordering on.** If one line is refused, nothing of the file stays.
```sql
-- G1, UAE, 2 of 3: ordering on for the test order (owner's yes on <date>). Switched off again by file 3.
do $$ begin
  if public.store_sync_step('ae') <> 'fresh' then raise exception 'the UAE sync is late: run the bookmarklet first'; end if;
  if not exists (select 1 from public.woo_connections c where c.store_code = 'ae') then raise exception 'the UAE order site is not connected'; end if;
  if not exists (select 1 from public.woo_site_checks w where w.store_code = 'ae' and w.hooks->>'ok' = 'true') then raise exception 'Taager is not listening on the UAE order site'; end if;
end $$;
-- Every kind of offer the store uses today: its first five orders are compared with what Taager charges. A kind already judged stays as it is.
select u.offer_type, public.taager_offer_watch('ae', u.offer_type, 'G1: the first five orders are compared')
  from public.taager_offer_types_used('ae') u join public.taager_offer_trust t on (t.store_code, t.offer_type) = ('ae', u.offer_type) where t.state = 'listed';
update public.stores set checkout_enabled = true where code = 'ae';
select public.order_checkout_state('ae');
```
**File 3, the moment stage 2 passes or the window ends: ordering off.** Stock control stays on, so the order's pieces are followed.
```sql
-- G1, UAE, 3 of 3: ordering off again after the test order.
update public.stores set checkout_enabled = false where code = 'ae';
select public.order_checkout_state('ae');
```

What the answers mean: `stock_control_off` = file 1 was not applied; `taager_offers_not_confirmed: <kinds>` = the watch lines are missing;
`checkout: false, why: sync` = the last sync is over 72 hours old, so shoppers cannot order although the switch is on.

## 2. The basket (chosen 15 Dec; checked on 22 and 30 Dec; checked again on the day)

**The order must hold two different products** (owner, 26 Dec 2026): one product alone cannot show whether delivery is
charged once per order. If one of the two is out of stock on the day, it is replaced, never dropped.

| Line | Product (on /ae) | Pieces | Why |
|---|---|---|---|
| 1 | EELHOE mint breath freshener 30 ml (`/ae/p/eelhoe-mint-breath-freshener-30ml-14154`) | **2** | Taager has a 2-piece price for it: proves whether Taager charges its tier price on our order |
| 2 | Waterproof aluminium repair tape 10 m (`/ae/p/waterproof-butyl-aluminum-foil-repair-tape-10m-9245`) | **1** | a second product in the same order: proves how Taager prices it and whether both ship as one parcel |

On 30 Dec, as on 22 Dec, the store holds the 2 sprays at **AED 89** (AED 49 for one) and the tape at **AED 59**. With the AED 19
delivery fee the order is about **AED 167 (about US$45)**, paid by the tester in cash at the door. The nightly re-price can
move this by a few dirhams: the order page shows the exact total before he sends it, and that total is the one to compare.
Both are on sale and orderable in Taager's data of 30 Dec, with more than 20 pieces; the UAE order site is linked read/write.
Two things to look at on the day:
- **Neither may be "low"** in stock control: a low product has no 2-piece price, and then the order proves nothing about it.
- **The products together must stay under AED 159**, today AED 148: from there delivery is free, and section 4b has no delivery line to look for.

If either is out of stock or hidden on the day, Claude names a replacement with the same purpose.

## 3. What the tester does

1. On his phone, open **yawmiyati.shop/ae** when the owner says ordering is on. He must **not** be signed in to
   /admin (an owner's order is always a test that never reaches Taager).
2. Open the first product, choose **2**, add to cart. Open the second product, add **1**.
3. Open the cart → order. Fill in his real name, his **UAE mobile number**, his emirate, city and full address.
4. Check the total on the page, note it, and send the order. Take a screenshot of the thank-you page (it shows the
   order number).
5. **Answer Taager's confirmation call** (from a UAE number, usually within a day). Confirm the order. Write down:
   the total the caller says, **whether the caller names delivery apart from the products and how much it is**, whether the caller offers a second item or a discount (Taager's upsell), and the
   delivery day given.
6. When the parcel comes: pay the courier in cash, keep the receipt, and photograph the parcel, the label and the
   receipt. Note whether both products came in one parcel.
7. Send the owner: the thank-you screenshot, the notes from the call, the photos and the amount paid.

## 4. What is checked at each stage

| Stage | Who | Check | Pass |
|---|---|---|---|
| 0. The day before | Claude | UAE Taager read under 24 h old; a database backup from the last 24 hours; the order speed fix is live (`ORDER-SPEED.md`); file 1 applied; both SKUs in stock, neither low in `stock_steps`, shown and on the order site; `woo_connections` for `ae` linked read/write; the nightly order-site check green; price audit 0 | all true, or a replacement basket named |
| 1. Switch on | Claude (owner's yes) | file 2 applied; every kind in `taager_offer_types_used('ae')` is `watching`; `order_checkout_state('ae')` answers `checkout: true`; the /ae cart shows the order button | button visible |
| 2. Order sent | Claude | `store_orders` (ae) has his order: `status = 'sent'`, `gate_action = 'allow'`, a `connector_order_id`, total = the total he saw; `stock_holds` holds 2 and 1 pieces for it; `taager_order_charges` has its line with the kind `quantity`; the WooCommerce order on ops-ae is **processing**, cash on delivery, both SKUs, right pieces | all true → **switch off at once** |
| 2b. Switch off | Claude | file 3 applied; `order_checkout_state('ae')` answers `checkout: false`; the cart shows the "ordering opens soon" line again | off |
| 3. Taager takes it | owner | the order appears in the owner's Taager merchant dashboard (UAE) with the same SKUs and pieces; the WooCommerce order's status changes (Claude records the status names the plugin writes: the order-lifecycle reader needs them) | order in Taager within 24 h |
| 4. Confirmation call | tester → owner | the total said on the call equals the total on our page; any upsell offer noted | same total |
| 5. Taager's prices | owner, then Claude | in Taager's dashboard: the price Taager charges us for the **2 pieces** (tier or 2 × single?) and for the **second product** (regular or second-product price), and the delivery fee Taager counts. Claude compares with what was expected (section 6) | recorded; quantity prices confirmed or switched off |
| 5a. When Taager takes the pieces | owner | the four numbers of pieces: before the order, after it arrives, after the call, after shipping | the moment they drop is chosen in Settings → Stock control |
| 5b. Who charges delivery | tester + owner | section 4b: the total on the call, at the door and in Taager; delivery counted once for two products | (a) or (b) written down |
| 6. Delivery | tester | parcel arrives, one or two parcels, amount paid at the door = our total | same amount |
| 7. Settlement | owner, then Claude | Taager's wallet shows the profit for this order; Claude compares it with the profit our pricing planned for it | within a few dirhams, or the difference explained |

If stage 2 fails (no `sent` row, a `failed` row, or no WooCommerce order): switch off at once, keep the tester's
screenshot, and Claude reads `store_orders.failure` and the order function's log. If the order is `on-hold`
(the quality filter held it): switch off, and the owner decides whether to release it in WooCommerce; whether Taager's
plugin takes on-hold orders is itself one of the G1 answers.

## 4b. Who charges delivery: version (a) or version (b) (added 26 Dec 2026)

The owner's delivery-included prices (`docs/handoff/PRICING-V2.md`) need one answer from Taager:

- **(a)** Taager collects **our order's total**, our delivery line included; or
- **(b)** Taager ignores our delivery line and **adds its own fee**.

With the basket above our order carries: 2 sprays AED 89, tape AED 59, delivery line AED 19, total **AED 167**.
**The amounts are the ones of 22 Dec: use the figures on the thank-you page instead.**

**Check at the door and on the call (tester)**

| The caller and the courier ask for | Meaning |
|---|---|
| AED 186 (our total plus another 19) | (b), and delivery is charged **twice**. Stop: no store opens until this is fixed |
| AED 167 | (a), **or** (b) with the same fee: Taager's UAE fee equals ours, so this alone does not decide. Do order 2 below |
| another amount | write it down; Claude works out which lines were counted |

Also from the tester: a photo of the label and receipt. Is there one amount, or products and delivery apart? One parcel or two?

**Check in Taager (owner)**: open the order. Screenshot the price of **each of the two products**, the delivery fee and the amount to
collect. Is delivery counted once for the two products? Is there a setting named "free shipping", or one that lets the
merchant's price include delivery? (Look; do not change it.)

**Order 2, only if order 1 says AED 167 (a second real order: it needs its own yes from the owner).** The same two
products for the same tester, with a delivery line of **0**. It is typed by hand on the order site (WooCommerce → Orders → Add
order: both SKUs, the same line prices, no shipping, cash on delivery, Processing). The tester only listens to the total on the
confirmation call, then says he no longer wants this one, so nothing is shipped.

| The caller says | Answer | What Claude sets for the UAE (`TAAGER_DELIVERY` in `pricing/switch.ts`) |
|---|---|---|
| AED 148 (the products only) | **(a)** Taager collects our total | `"order_total"` (as it is today) |
| AED 167 (products + 19) | **(b)** Taager adds its own fee | `"taager_adds"`: the store **cannot** show delivery-included prices |
| AED 167, and Taager offers a free-shipping setting the owner has switched on, and a repeat then says 148 | **(b) with free shipping** | `"taager_free_shipping"`: delivery travels inside the first product's price |

The answer holds for the UAE only. Each other store needs its own two-product order before its prices change.

## 5. Switching back, and after

1. Switch off (stage 2b) as soon as stage 2 passes, or when the 2-hour window ends, whichever comes first.
2. Check: `select code, checkout_enabled from stores` shows every store `false`.
3. Claude writes the results into this file (a "Results" section: each stage, pass or fail, the numbers, the status
   names), updates `TAAGER-DISCOUNTS.md` with what Taager charged, and `CONNECTOR-SITES.md` with what the plugin did.
4. Then the owner decides, separately, when ordering opens for good.

## 6. Comparing what Taager charged

The order is a line in `taager_order_charges` (kind `quantity`) with the amount Taager's list says. **The charged amount is a supplier cost: never in a file, a pull
request or an issue of this public repository.** The owner sends the screenshot; Claude prepares the line and the owner runs it in Supabase → SQL Editor:

- the 2 sprays, amounts in fils: `select public.taager_offer_tested('ae', 'quantity', <Taager's listed price for 2>, <what Taager charged for the 2>, 'G1');`
  The same amount (half a percent either way) confirms quantity prices in the UAE. Another amount switches them off there at once and tells the owner.
- the whole order, only if the tape was charged at its ordinary price: `select public.taager_order_charged('ae', '<order number>', <charged for the products>);`
- if Taager gave the **tape** its cheaper second-product price by itself, that is in our favour but not the expected sum, and the line above would switch quantity
  prices off by mistake. Then: `select public.taager_order_not_charged('ae', '<order number>', 'second product was charged cheaper');`

**This order proves quantity prices only.** Second-product prices and bundles stay "watching": before the UAE opens for good, the owner knows that the first five
orders of each are compared, and that the sixth gets no such offer until they are.

Not part of this test: any other store, indexing, WhatsApp, order tracking for shoppers.
