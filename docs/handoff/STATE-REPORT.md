# One true state report (30 Dec 2026, session 31)

`select public.store_state_report();` or, faster, `select public.store_state_report('sa');`. It only reads. **From session 31 on, every handoff takes its figures from this report**, never from an
older document. Migration `20270112140000_state_report.sql`, test `docs/state-report-test.sql`, undo `docs/handoff/undo/state-report-undo.sql`.

| Per store | What it says |
|---|---|
| `shown`, `ordering`, `stock_control` | the three switches |
| `on_sale`, `hidden`, `hidden_why` | the same rule the storefront uses (`brain_listing_state`): `retired`, `out_of_stock`, `in_family` (shown inside another product's page), `missing_from_catalogue`, `paused: <reason>`, `unpublished` |
| `last_sync`, `sync_age_hours`, `sync_step` | the last Taager file that was **accepted**; a held file does not count (`HELD-FILES.md`) |
| `held_files`, `held_products` | files waiting for the owner; products waiting because of one extreme price |
| `problems`, `night` | the open problems the owner was told about, and the last nightly run with the names of failed steps |
| `rate` | the dollar rate, its date and its age (`DOLLAR-RATE.md`) |
| `orders_waiting`, `oldest_waiting` | orders older than five minutes that have not reached the order site |

For everything: `database` (size against the free plan's 500 MB) and `other_problems`.

Who may read it: a signed-in owner sees their own stores; a session that reads the database directly sees all. A visitor, a signed-in stranger and the website's own keys are refused.
No cost, profit, limit, key or customer is in it, and the test fails if one of those words appears.
