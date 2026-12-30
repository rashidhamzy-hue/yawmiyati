# Session 30 (30 December 2026): no order can be lost, doubled, or cancelled in silence

Read `CLAUDE.md`, then `ORDER-NEVER-LOST.md` (how it works now). **Ordering was not opened in any store. No real order was sent, and Taager was not contacted.**

## 1. The ten pieces, and three more

| | What it does | Pull request | State |
|---|---|---|---|
| 1 | Name, phone and address are kept encrypted until the order site has the order, 7 days at most; the key is not in the database; off switch in Settings → Order protection | 895 | live |
| 1b | Repair of 1: pressed again in the very moment the order is confirmed, her details no longer come back after they were deleted | 914 | live |
| 2 | An order that did not arrive is sent again after 1, 5 and 15 minutes, then every hour; the site is asked first; the customer has her answer from our own record | 897 | live |
| 3 | After two hours one Telegram message; names and phones only for the signed-in owner on `/admin`; a warning one day before the seven days end | 899 | live |
| 4 | One attempt is one order, also after a reload; the order sites find an order by our own number and refuse a second one | 904 | live, the file is on all five order sites |
| 5 | A basket with a closed product names it: "remove and continue" | 906 | live |
| 6 | A shared connection never refuses an order; nothing that waits is cancelled by itself, the owner is reminded | 908 | live |
| 7 | An order that waits for the owner keeps no stock; on release it is checked and reserved again; too little left: the owner decides; the limit counts per phone | 910 | live |
| 8 | "Ordering is paused for now" instead of "opens soon" when the last sync is too old | 912 | live |
| 9 | Run sheets for the UAE and Saudi Arabia: a quantity price, a pair, four stock readings, one return | 913 | documents and a test |
| 10 | The one-step order changes nothing while a store is closed | 915 | live |
| 11 | The order form's phone: one repeated digit (0555555555) is refused politely with an example, every other doubtful number is taken and held; Iraq takes 070 to 079 on the page and on the server | 916 | live |
| 12 | One-step order switched **on for Saudi Arabia and the UAE** (owner, 30 December); off in Oman, Egypt and Iraq. Ordering stays closed, so the product pages look as before | 917 | live |

Migrations applied with Staging SQL: `20270111090000`, `20270111100000`, `20270111110000`, `20270111120000`, `20270111130000`, `20270111140000`. Each has a tested undo file in `docs/handoff/undo/`.
Backup before the first one: run 52597372768, 29 December 19:32 UTC; before the last three: run 52754462574, 30 December 12:56 UTC.

## 2. What was proven, and where

| Proof | Result | Where |
|---|---|---|
| Order site off for two hours, 50 orders | 50 arrived, once each, the last 15 minutes after it came back | practice copy as large as the real stores, pretend order site (`order-never-lost-sim.ts`, 81 checks) |
| The site accepts the order, its answer is lost | one order | the same |
| Reload in the middle | one order | the same |
| 300 orders in 5 minutes while one try in three fails | 300 arrived, none double | the same |
| 200 real-looking orders behind one connection | none refused, none cancelled: each one was sent on or waited for the owner | the same |
| 1,000 orders on the site, the 5th is looked for | found with one question; eight identical requests at the same moment make one order | a real WooCommerce on this machine (`order-site-test.ts`, 18 checks) |
| Stock | 54 checks, nothing oversold through our fault, also when 40 held orders are released at once | `stock-control-sim.ts` |
| Order safety | 152 cases, each with the lowest and the highest limits | `order-safety-sim.ts` |
| Order journey | 1,115 checks, 100 pretend orders | `order-journey-sim.ts` |
| Speed | one order 354 to 405 ms (slowest of nine 557 ms); 50 at once: none lost, none double, slowest 2.1 s | `order-speed-sim.ts --speed`, 506 checks |
| Baskets | 200,000, none loses money | `basket-sim.ts` |
| Access | every owner function refuses a stranger | `access-closed-test.sql` |
| Helper | 315 conversations, 0 untrue, 0 unsafe | `support-eval.ts` |
| Run sheets | both played to the end with the SQL written in them | `g1-rehearsal.ts` |
| One-step order while closed | the page is letter for letter the same with the switch on; eight whole pages identical to the pixel | `one-step-order.test.tsx`, a real browser on the local shop |

**VERIFIED LIVE after the last deploy (30 December, 14:43 UTC), ordering closed in all five stores:** the usual pages and a shopper's journey in Saudi Arabia and the UAE, 76 checks, 0 with problems (run 52770953901);
four products in each of the five stores, 45 checks, 0 with problems (run 52772186638). The privacy pages of Saudi Arabia and the UAE name the optional second number, Oman's does not.
Lighthouse on 26 pages (run 52772894327): speed 96 to 100 and accessibility 100, except two single readings of 84 (the Saudi home page and the store chooser); measured again three times each, both gave 99 to 100. The low SEO mark is the "noindex" of today.

## 3. Found on the way

- **Her details came back after they were deleted** (seen once by session 29). She presses again in the very moment the order site confirms the first press: the second press wrote the encrypted copy back,
  and it stayed up to 7 days. Never a second parcel. Repaired as 1b, with a test that makes that moment every time. No order existed, so nobody was affected.
- **A press in the moment the one-step form appears lost "complete your details"** (session 29 found the cause). Repaired with piece 10; its test failed before.
- **A real number pasted from a contact list was refused by the form** when it carried unseen marks or dots; the server took it. Repaired with 11. The page and the server now judge 50,000 numbers alike (`order-phone.test.tsx`).
- **One-step order.** Switched on as it was, a closed store would first have shown an empty box where the order button belongs, and no free-delivery line. Repaired before anything was switched on.
- **Order sites.** On 30 December the nightly check named five products that are not on their order site, so the store hides them: `SA030104KHZNA99`, `SA030402BVO199`, `OM030401KN0000BH`,
  `03BACO99`, `EG030501NAAF99`. "Taager add all" brings them back.
- **The G1 basket cannot show everything.** A quantity price and a pair together always reach free delivery, so whether Taager also collects our delivery fee is seen on the first real order that pays one.

## 4. Not proven

- A real order. None has gone from our store to Taager yet: this waits for the owner's yes and the run sheets.
- That Taager's own plugin takes an order that arrives hours late as it takes a fresh one.
- The search by our number **with the store's own key** on the real sites: from outside it is there and refuses strangers; the nightly step `order_lookup` (03:20 to 03:56 UTC) asks it with the key.
- When Taager takes the pieces from its count (the four readings of the run sheet), and how a return works there.

## 5. What blocks launch, and what only the owner does

1. "Taager add all" for Saudi Arabia, Oman and Egypt: it brings the five products of section 3 back.
2. The real test orders, UAE first, then Saudi Arabia: `G1-RUN-SHEET-UAE.md`, `G1-RUN-SHEET-SA.md`. They start only with the owner's yes. The sheets name every step.
3. After them: ordering on, then indexing on. Both are the owner's switches.

## 6. For the next session

- Look at the nightly step `order_lookup` in all five stores: green means the order sites answer with the key.
- When ordering opens in Saudi Arabia or the UAE the order form appears on the product page by itself. Off again: `false` in `src/lib/store/one-step-order.ts` and in the first test of `one-step-order.test.tsx`.
- A later session builds the permanent customer record with consent: `ORDER-NEVER-LOST.md`, section 1, says how to reuse the encryption. It was not built.
