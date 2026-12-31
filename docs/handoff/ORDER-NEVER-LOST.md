# No order is lost, doubled, or cancelled in silence (started 30 December 2026)

Ordering is still OFF in every store. This page is the one description of what happens between "she pressed send" and "the order site has it".

## 1. The safe copy

Before: name, phone and address went through the order function to the order site and nowhere else. If the site did not answer, they were gone; only the shopper could
save her order, by pressing again.

Now (owner's yes, 30 December 2026: encrypted, up to 7 days, only to send the order again):

1. The order function puts name, phone, city, address, note and region into one encrypted box (`_shared/crypto/sealed.ts`, `_shared/order/safe-copy.ts`; AES-256-GCM).
2. `order_begin_safe` saves the box together with the order, in one step: both or neither. Table `order_copies`.
3. The moment the order is marked "sent", the box is deleted (a trigger, so it does not matter who marks it). A refused order never has one.
   Pressed again in that very moment, the copy does not come back: before it is written, the order's row is locked and read once more (30 December, migration `20270111140000`).
4. After 7 days it is deleted in any case (`order_copies_old`, every 10 minutes). The database refuses a longer time.

| Question | Answer |
|---|---|
| Where is the key? | Only as the secret `ORDER_COPY_KEY` of the edge functions. The workflow "Order copy key" made it at random and showed it to nobody. The database never holds it |
| Who can read a box? | Only our order functions. Whoever holds the database, a backup or Supabase's table view sees letters without meaning |
| Is it in the backups? | No. The backup leaves the content of `order_copies` out (`scripts/backup/dump.sh`), because a backup is kept 14 days |
| Can a box be moved to another order? | It does not open: store and order are bound to it |
| Off switch | `/admin` → Settings → Order protection → "Safe copy of each order". Off: orders go straight to the order site, the old way. Boxes already kept stay until their order is sent, 7 days at most |
| Key missing or broken | The order is still taken, without a copy |
| Changing the key | A box says which key closed it, and `open` takes several keys. Set the new key, keep the old one readable for 7 days. Not needed today |

**For a later customer record (not built, needs its own consent):** use `seal(value, key, "customer-record", [store, id])`. Another purpose name gives another key by itself, so
an order's box and a customer record never open as each other. Use a key of its own, because its life is longer than 7 days.

## 2. Sent again by itself

1. She presses send. The order function checks, prices and saves the order with its safe copy, and **answers her from our own record**: she has her order number whatever the
   order site does. The order site gets the order in the background (`hand-over.ts`).
2. A row in `order_copies` = an order the order site has not confirmed. `next_at` says when it is tried again: 1, 5 and 15 minutes after the order, then every hour, until 7 days
   are over. When one order gets through, the store's other waiting orders go at once.
3. Every minute `order_send_tick` looks whether something is due, and only then calls the function `yawmiyati-order-send` (`send-due.ts`).
4. **Never twice.** One sender at a time (a lease of 90 seconds in the database). A second try first looks whether the site has the order. If the look itself fails, nothing is sent.
   After a try without a clear answer nobody sends before the lease has ended.
5. While it waits: her order page shows the order, pressing again gives the same number, the same basket again counts as a repeat, and its pieces stay kept.
6. A held order the owner decides before it arrived: "send" goes as an ordinary order; "cancel" is never sent, but if an earlier try may have made it the site is asked first, and
   then it is cancelled there.

With the safe copy switched off, or without the key, everything is as before 30 December: she waits for the order site, and "try again" is her job.

Proof: `bun scripts/order-never-lost-sim.ts` (about a minute, on every pull request) and `docs/order-send-again-test.sql`.

## 3. What the owner is told

| When | What |
|---|---|
| First two hours | Nothing. The order is being sent again by itself |
| After two hours | One Telegram message: how many, store and order number. Never a name, a phone or an address. Orders that reach two hours within the same hour come together |
| Any time | `/admin` → "Orders not sent yet" (only there while one waits): the products, why, and how long the details are kept. **Show names and phones** opens them for this one look, and the look is written into the log. **Try now** sends it at once. **Stop this order**: it is never sent; if the site has it already, the page says so |
| One day before the seven days end | One Telegram message: call now, then the details are deleted |
| After seven days | The copy is deleted in any case. The order becomes a case "did not reach Taager" |

The key is not in the database, so the names are opened by the function `yawmiyati-order-send` with the owner's own session (`owner_order_boxes` decides who is an owner).
An order without a copy (switch off) is told at once, as before.

## 4. One attempt is one order, also after a reload

- **In the browser** (`src/lib/store/order-attempt.ts`): the attempt id is kept in this tab for a day, until there is an answer. The same basket and phone, sent again after the
  page was read again, carry the same id, so the server answers with the order it has. Only a fingerprint is written down, never the phone. Another total is still the same
  attempt: a price that changed after a lost answer gives her the order she has, at the total she confirmed first.
- **At the order site** (`tools/connector/yawmiyati-orders.php`): `GET /wp-json/wc-ym/v1/order?number=SA-1234567` finds an order by our own number, whatever its age and however
  many orders are there (bin and cancelled included), and answers only id, attempt and count. "I could not look" is an error, never "it is not here".
- **The site refuses a second order with the same number** (409 with the id of the first), also when two arrive at the same moment.
- A site without the file is read page by page (at most 5,000 orders); the nightly step `order_lookup` is red until the file is there.
- **Put it on a site**: workflow "Connector site files (Hostinger)", then `node scripts/check-connector-hidden.mjs https://ops-<cc>.yawmiyati.shop`. To take it away: delete
  `wp-content/mu-plugins/yawmiyati-orders.php`.
- **Proof**: `scripts/local-woo/up.sh <empty folder> hpos` (and `posts`), then `bun scripts/order-site-test.ts`: a real WooCommerce on this machine, 1,000 orders, the 5th is found
  with one question; eight at the same moment make one order.

## 5. A basket with a closed product

The server answers with every line that cannot be ordered now and which product inside it is the reason (`closedLines`, `linesHolding` in `price-order.ts`); a product with no
piece left says the same. The order page names them and offers "remove and continue"; what she typed stays, the new total is shown, and only her next press sends the order. A
pair of which the second product is closed becomes the first product alone. What the page itself already knows to be closed is said the same way before she sends, on the cart too.

## 6. A shared connection, and orders that wait

One internet address can be a whole mobile network. So the connection and the kind of phone never count towards a refusal, not even beside a failed robot check: such an order is
sent, or it waits for the owner. What was typed (a joke name on a made-up number) and two refused parcels in 90 days still refuse. The door of the order function counts presses per
phone number; per address it has only a ceiling against a program that keeps the server busy (`callLimit`, `caller.ts`).

No waiting order is cancelled by itself any more. The owner is reminded after some hours and then once a day, one message for all, until each is decided. The owner's own rule only
sends orders on that are merely unusual. Proof: `docs/shared-connection-test.sql` (twelve days, every ten minutes) and part 4b of `scripts/order-never-lost-sim.ts` (200 orders behind one address).

## 7. Doubtful orders and the stock

- **While it waits** an order keeps no piece from other customers. It is only checked that the pieces are there when she sends it; pressing again changes nothing.
- **When it is sent on** (in `/admin`, in Telegram, or by the owner's rule) its pieces are checked and reserved in the same step (`order_stock_take`). Too few left: nothing is
  decided. The owner sees "Only 1 of 3 pieces are left ... Send it anyway?" and decides; the owner's rule never sends such an order. "Anyway" counts all its pieces, so the
  product closes and nothing more is sold. In Telegram only the button under that question counts as "anyway" (31 Dec 2026, `20270125110000`): the first "Yes" pressed twice changes nothing.
- **A limit on reserved pieces counts per phone number only**, never per connection. Above it an order waits; it is not refused. The exact limit is in the database (`order_safety_rules`).
- **Proof**: `docs/held-no-stock-test.sql`; `scripts/stock-control-sim.ts`, scene 11b (forty doubtful orders sent on at the same moment).

## 8. When a late sync stops ordering

After 72 hours without a Taager sync a store takes no new order (`SAFETY-NET.md`). The cart, the product page, the order page and the helper now say that: ordering is paused until
the stock is up to date, and her choices stay in the cart. Before, they said "opens soon", which is wrong for a store that was open. The reason (`why: "sync"`) comes from the
database; any other answer keeps the old sentence. The page "your order" keeps its search form during such a pause.

## 9. Undo

One file for each step in `docs/handoff/undo/` (newest first). `scripts/local-db/undo-test.sh` applies every undo and then the migrations again, and compares every function, table, right,
trigger and scheduled job with a database that never had them. It runs on every pull request.
