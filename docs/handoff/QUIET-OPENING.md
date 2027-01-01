# Quiet opening, and a store where nobody can receive a test order (session M1, 1 January 2027)

Opening a store to orders and starting ads are two separate events. Two switches of the owner help with the first; both are **off** and neither opens a store or goes
round the launch gate. `/admin` → Settings → Stores and ordering → the store's line.

## 1. Quiet opening

While it is on, every order from a phone **without an earlier delivered order in that store** waits for the owner's tap. A parcel that was sent back does not count as delivered.

| | |
|---|---|
| Customer | the order is taken, with its number, and the thank-you page; nothing says that it waits for a tap |
| Where it waits | with us, sealed in the safe copy. Nothing is at the order site or at Taager |
| Stock | none is kept. On the tap the pieces are checked and reserved again; too little stock is told and the owner chooses |
| Telegram | one message for each order, with the reason "first order" and two buttons, no name, phone or address. At once from 08:00 to 23:00 Beirut; night orders at 08:00 |
| "Send to Taager" | it is on the order site within two minutes. Two taps at once count once. It also works after a test window has closed |
| Never | cancelled by itself. The sealed details live 7 days; a day before that an unanswered order goes to the order site **as a held one** (on-hold, not sent to Taager), so nothing is lost |
| With the daily cap | both reasons are named. Above the cap known customers wait too, for the cap alone |
| Ads | refused in that store while it is on |
| The gate, the watcher, "orders not sent" | do not count such an order as a fault. After the tap the usual two hours begin |
| In a test window | the same, so the real test orders prove "Send to Taager" |
| Switching it off | the owner only. Orders that already wait keep waiting |

## 2. "Nobody here can receive a test order"

Only Oman, Egypt and Iraq; the database refuses it for Saudi Arabia and the UAE. The gate's line "one real test order was delivered" is then green only when **all** of this holds:

1. every kind of offer the store uses is watched (`taager_offer_watch`) or confirmed: the first five orders of each kind are compared with what Taager charged, the owner says
   Right or Wrong, and one Wrong switches that kind off there;
2. a daily cap is written;
3. a real test order of another store was delivered.

If one of them is lost the line is red again. All other lines stay as they are.

## 3. Words about a closed store

«الطلب يُفتح قريبًا» and every sentence like it stand only in a closed store. An open page asks again when the customer comes back to it or after a while, and changes by itself
when the store opens (`whenItOpens` in `order-client.ts`, `src/test/opens-by-itself.test.tsx`).

## Proof and way back

`bun scripts/quiet-opening-sim.ts` (practice copy, CI): 40 orders, 30 of them new people, two taps at once, the cap reached, a Wrong in watch mode, the clock against a store
opened by hand; 52 checks. `scripts/g1-rehearsal.ts` plays both run sheets with it on. Undo: `docs/handoff/undo/quiet-opening-undo.sql`.
