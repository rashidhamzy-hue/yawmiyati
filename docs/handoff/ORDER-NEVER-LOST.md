# No order is lost, doubled, or cancelled in silence (started 30 December 2026)

Ordering is still OFF in every store. This page is the one description of what happens between "she pressed send" and "the order site has it".

## 1. The safe copy

Before: name, phone and address went through the order function to the order site and nowhere else. If the site did not answer, they were gone; only the shopper could
save her order, by pressing again.

Now (owner's yes, 30 December 2026: encrypted, up to 7 days, only to send the order again):

1. The order function puts name, phone, city, address, note and region into one encrypted box (`_shared/crypto/sealed.ts`, `_shared/order/safe-copy.ts`; AES-256-GCM).
2. `order_begin_safe` saves the box together with the order, in one step: both or neither. Table `order_copies`.
3. The moment the order is marked "sent", the box is deleted (a trigger, so it does not matter who marks it). A refused order never has one.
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

## 2. Undo

`docs/handoff/undo/order-safe-copy-undo.sql`. `scripts/local-db/undo-test.sh` applies every undo and then the migrations again, and compares every function, table, right,
trigger and scheduled job with a database that never had them. It runs on every pull request.
