# The catalogue pause (owner, 31 December 2026)

The owner stopped Taager syncs, nightly prices, offers and stock updates until shortly before the launch. One switch, `catalogue_pause`, makes the rest of
the system know it. Migrations `20270124090000_catalogue_pause.sql` (the switch) and `20270124091000_catalogue_pause_on.sql` (on, where cron job
`yawmiyati-brain-daily` is already off). Undo: `docs/handoff/undo/catalogue-pause-undo.sql`. Test: `docs/catalogue-pause-test.sql`.

## While it runs

| What | How |
|---|---|
| The night does not start | `brain_daily_kick` and `brain_daily_rerun` do nothing; the cron job is off as well |
| No late-sync, missed-night or "products lost" message, and no such problem on `/admin` | `store_sync_step` answers `paused`; `owner_channel_checks` skips the three; the hourly GitHub reminder asks nothing |
| One calm line | "Catalogue work is paused." on Home, and at the end of the morning message in Telegram |
| Pages and products stay | no product hides because its sync is old. Stock control (Saudi Arabia, UAE) closes nothing more: its guess of what others sold since Taager's last count stands still at the moment the pause began (`20270124092000_pause_stock_stands_still.sql`, undo `pause-stock-undo.sql`) |
| Offers | a day without offers leaves its section out (as before); "two together" and the sets stay. `/offers/today` shows the pairs, or sends the shopper to the offers page; never an empty list |
| No store can open | lines `taager_file`, `prices_offers` and `night` of the gate are red with the reason `paused`, for customers and for a test window. The pause itself refuses to start while a store is open |
| Ads | they ask for a `fresh` sync, so they stay stopped |

It does not touch: database and order backups, the watcher (order sites, dry orders, errors, free limits), order protection. The deeper nightly comparison of
the products on each order site is a part of the night, so it rests too.

## Ending it

1. The owner runs a Taager sync. It works during the pause.
2. The owner presses "End the pause" on `/admin`. It asks once and says: run a Taager sync first.

The button (`owner_catalogue_resume`, the owner only) also switches the night's cron job on again. The first night that is judged is the next one. Without a
new sync the store is "late" or "closed" at once, as it would be without the pause. The gate turns green again only after a good sync and a good night.

SQL tests that describe the normal state lift the pause inside their own rolled-back run (`update public.catalogue_pause set since = null where one;`).

## After the pause: one line of the store

When the syncs and the nightly price work run again, set `DAILY_CHECKS_RUN` to `true` in `src/lib/store/daily-checks.ts` and merge: only then may the About page say that prices and stock are reviewed every day (session M6, 1 Jan 2027).
