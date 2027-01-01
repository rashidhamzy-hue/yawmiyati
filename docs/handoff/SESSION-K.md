# Session K, 1 January 2027: attack everything built since 30 December

Every attack ran on a practice copy with the real code. Nothing was sent, ordered or opened; the catalogue pause stayed on. Status of the repairs at this commit: CI on the practice copy; not applied to the real database yet.

## 1. The result

| # | Attack | Before | Now |
|---|---|---|---|
| 1 | End of the pause: sync after ten days, button before, during, twice, never | 41 of 51 right | 51 of 51 (`scripts/pause-end-sim.ts`) |
| 2 | First hour: 300 orders in ten minutes, two stores, a viral product, order site slow, down, back | no order lost, doubled or oversold, cap exact; about 51 messages to the owner | the same, 39 messages, the cap told once near and once reached (`launch-hour-sim.ts`, 11 of 11) |
| 3 | First night with each step failing once | green when all is well; second half missing is red and tried again | 164 of 164 (`first-night-sim.ts`, three parts); nine quiet steps, see section 3 |
| 4 | One order in every state, in every place that speaks of it | the e-mail draft and "delete my data" did not know an order that waits to be sent again | 587 of 587 (`one-order-sim.ts`); no name, address or phone in Telegram |
| 5 | Strangers | rights, secrets, mail and order privacy held; strange input could turn the gate red or block look-ups | repaired (`strange-input.test.ts`, `strangers-close-nothing`) |
| 6 | Big stop, gate, test window | a store hidden while it took orders came back open without the gate | repaired; gate, window, cap, open, stop and both run sheets pass |
| 7 | The way back | nine undo files did harm when used alone; the restore test failed on every newer backup | repaired; 47 undo files back and in again, 4,239 things compared. Restore: a made-up dump came back with 222 of 222 tables equal; the real newest backup is tried once this is on main |
| 8 | The old address | redirect works for every kind of page; the guide's last step would have broken it | the guide now says do not; list in section 4 |
| 9 | 5,000 visitors on free plans | Cloudflare ends first, after about 1,300 to 1,500 visitors; the copy for a stopped database did not exist | the copy exists (`outage-proof.mjs`); the limit is the owner's decision, section 2 |
| 10 | Stored texts of SESSION-J, section 7 | | corrected (`20270129130000`), old pages kept with `page_copy_keep`; the UAE search title was whole already. New pairs never share a name (`pairs.ts`), nothing rebuilt |
| | Tests with a fixed date | three files red from 8 February to 11 March (Ramadan sentence) | fixed day, and a Ramadan case |

Migrations: `20270129090000` file after a pause, `100000` strangers close nothing, `110000` day cap told once, `120000` waiting order known, `130000` texts of session J, `140000` held orders in the daily copy. Each has its undo in `docs/handoff/undo/` and a test.

## 2. The owner's decision before 25 January

**Cloudflare Workers Paid (5 dollars a month).** The free plan ends at 100,000 requests a day for the whole account. One visitor with five pages makes 64 to 75 (measured on the built store with made-up data), so it ends after about 1,300 to 1,500 visitors; until 03:00 Riyadh time every new visitor of all five stores, and `/admin`, then sees Cloudflare's English error 1027. An order sent from an open page is still taken, but its thank-you page shows the error. The plan itself could not be read; free is assumed.

Also the owner's: a read-only key as `CLOUDFLARE_FIGURES_KEY`, or the warning at 60% and 80% comes late (it guesses from page views); auto-renewal of **yawmiyati.shop** (ends 30 November 2027: the five order sites live on it); souqhana.com in Supabase's sign-in addresses; the kitchen set EG030501LLLD99: Taager's poster shows four silver and four gold plates, its text and other photos only silver.

## 3. Open, by weight

1. **Session L**: the Worker's bucket and background work reach only the public answers and the error count (`workerParts` in `src/server.ts`). Pictures are still not kept in the bucket, and the first HTML does not use its copy. Use `own.env` and `own.ctx` there too, after measuring.
2. **Session L**: a set's page adds Taager's piece pictures, some with sales text, to the gallery, and shows its contents twice.
3. Supabase traffic on a launch day was not measured; the daily reading works again and will show it.
4. The daily total of the message form can be used up by one stranger; the same holds for the helper's weekly lists.
5. A test window row deleted by hand with full database rights leaves the store open. Only the owner has those rights.
6. Nine nightly steps stay green when they alone fail: `reporting_rates`, `brain_ai_paused`, `store_read_once`, `store_daily_offers`, `brain_daily_offer_inputs_day`, `brain_daily_offers_topup`, `calendar_dates`, `store_page_integrity_rows`, `public_snapshot_changes`. Nothing wrong is sold; the day has fewer offers or a check less.
7. Malformed order numbers share one counter; 23 instead of 20 look-ups at the same instant; the owner function answers `alert_ready` yes or no to an unsigned token; `cf-connecting-ip` is believed first. None shows anybody's data.
8. `dashboard_customer_orders` still names a column that is gone; `tables.txt` of the backup names no new tables (the restore counts them all).
9. Simulations were not run with a February clock, except the unit and SQL tests.

## 4. The old address

Must stay: `move` and `connectorDomain` in `_shared/brand.ts`, the old routes in `wrangler.jsonc`, both addresses in `YAWMIYATI_ALLOWED_ORIGINS` and Turnstile. Out of the list of allowed addresses, only a page still open on the old name fails ("try again"). Routes out: old links, ads and Telegram links die.

## 5. Way back

`docs/handoff/undo/README.md`: newest first, a new time and name to put something in again. After a whole restore run `scripts/backup/after-restore.sql` first: a backup comes back with the stores open and the jobs running.
