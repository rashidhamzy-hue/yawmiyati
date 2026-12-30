# A wrong Taager file can never move a price (session 31, 30 December 2026)

Status: see `SESSION-31.md`. Migration `20270112090000_held_files.sql`, undo `docs/handoff/undo/held-files-undo.sql`.

## What happens to a file now

1. The page sends the rows. They wait in `taager_file_rows`; nothing is in the catalogue yet.
2. When all of them are there, the whole file is compared with the last good figures (`taager_file_compare`). The verdict is on the batch: `passed` or `held`.
3. A **passed** file goes in, 400 products at a time (`taager_import_go`, then `taager_import_finish`). If the page is closed in between, the minute clock finishes it (`taager_file_tick`).
4. A **held** file changes nothing: no price, stock, offer, list, category or page, and it is no sync (`completed_at` stays empty), so the late-sync rules go on counting.
   One Telegram message, and two buttons on Home: **Accept** and **Throw away**. A newer held file takes the place of the old one without a new message; a newer good
   file ends the question. Undecided for 72 hours: thrown away. An upload that broke off is never used.
5. **One product** that jumped (price, cost, a price of several, a sale or a second-product price, 2.5 times or more, or the price vanished): the rest of the file goes in; this
   product keeps its last good row in `taager_price_holds` and is hidden with the reason `price_to_confirm`. Home lists it. It comes back when a later file shows a normal price, or
   when the owner says the new price is right (then the work after a sync prices it again).

A file older than the last one and the same file twice are refused as before, without a message. Stock runs (bookmark mode `stock`) go through the same gate.
Taager's file has no currency field: another currency shows as "every price so many times higher or lower"; another store shows by its product codes (no code is in two stores).

## The limits (`taager_file_limits`, one line per store) and what they would have done to the real files

171 real imports, 29 November to 30 December 2026. The history keeps each product's last change, so older shares are lower bounds.

| Limit | Value | Ordinary days, at most | Would have stopped |
|---|---|---|---|
| Middle change of the whole store | 10% | under 1% | Oman, 1 Dec (1 file) |
| Products that moved by more than 10% | 10% of the store | 2.7% | Oman, 1 Dec; Egypt, 24 Dec (3 files) |
| Products that moved at all | 30% of the store | 4.2% | the same 3 files |
| Missing against the last full read | 20% | 9% | half reads: Saudi Arabia, 14 and 25 Dec; Egypt, 24 Dec |
| Never seen in this store | 40% of the file | 13% | none |
| Single product | 2.5 times | none | 18 products in 6 files, one by one; the files go in |

On 1 and 24 December Taager really changed many prices: the owner would have had one message each and pressed Accept. The two halves of a read that broke off are held on purpose.
Shares are judged only from 20 products on.

## Where

`src/lib/store/taager-import.ts` (`FileHeld`), `TaagerImport.tsx`, `OwnerHeld.tsx` on Home, functions `owner_held_files`, `owner_file_decide`, `owner_price_hold_accept`.
After any change to the import: `bun scripts/held-files-sim.ts` (wrong files of ten kinds in five stores; no wrong price may move) and `docs/taager-partial-read-test.sql`.
To change a limit: a migration that updates `taager_file_limits`, with the reason.
