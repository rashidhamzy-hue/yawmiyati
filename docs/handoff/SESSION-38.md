# Session 38 (31 December 2026): the quantity-price calculation is light

Read `CLAUDE.md` first, then `LIGHT-NIGHT.md`: the measurements, the steps after "The database is free", the tent. Nothing was applied, merged or deployed in this session; the real database was only read.

| Point | State |
|---|---|
| Quantity prices, offers and daily offers from one reading (`20270128090000`), with a check inside that stops at one different row | DATABASE-TESTED |
| Warning before the night reaches its limit (`20270128100000`, `daily.ts`) | DATABASE-TESTED |
| The Saudi tent `SA05103410099` (`20270128110000`), two pictures | DATABASE-TESTED with a made-up copy of the product; not applied |
| Undo files, back and forth | DATABASE-TESTED |

Saudi Arabia at 17:00 UTC (`store_state_report`): 1,032 on sale, 546 hidden, ordering off, last night red for the store check, catalogue pause on since 10:09 UTC, database 267 MB of 500.

## Not proven
- The night's new length: worked out from the practice copy. No night runs while the catalogue is paused.
- The times on the real database after the change: the new reading was imitated there, not applied.
- That the store check stays under its 60 seconds when the server stands still, as on 31 December at 08:51.

## Left alone on purpose
- `brain_listing_state_base`: a faster text changed the order of rows in some cases, for about 5%.
- Splitting the Saudi night into three calls: not needed at the worked-out length. If the warning comes, that is the next step.
