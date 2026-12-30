# The safety net (28 December 2026)

Two pull requests: **837** (backup, from `main`) and this one (from the branch of 833, merge after it).
Status of this one: **DATABASE-TESTED** on a local copy, with a pretend order site. Nothing was applied, deployed or written to the real database.

| Part | Where |
|---|---|
| Backup and restore test | `DATABASE-BACKUP.md` (pull request 837) |
| Late Taager sync, step by step | `20270107090000_late_sync.sql`, test `late-sync` |
| Health address `/api/health` and `/api/health/orders` | `src/lib/health.server.ts`, `20270107091000_public_health.sql`, test `public-health` |
| Outside watch | `UPTIME.md` |
| Supabase advisors | `ADVISORS-2026-12-28.md`, `20270107092000_advisor_fixes.sql`, test `access-closed` |
| Customer data, 180 days, **off** | `CUSTOMER-DATA.md`, `20270107093000_customer_data.sql`, `learn/forget-customers.ts`, test `customer-data` |
| Ten one-page runbooks | `runbooks/` |
| Note for a helper | `HELPER-SYNC.md` |

## The rule for a late sync

"Last sync" is when the middle one of the products on sale was last read, so a half-finished sync does not count as one.

| Since the last sync | What happens |
|---|---|
| Iraq 24 hours, elsewhere 48 | Ads pause, new tests are refused. Products nearly out at the last sync are hidden. Everything else sells |
| 72 hours | Ordering stops. The pages stay. The owner's own ordering switch is not touched, so ordering returns with the next sync |

- One product that the last syncs did not bring any more is still hidden after 72 hours (`stale_sync`), as before, while the rest of its store goes on.
- The visitors' copy is rebuilt at each step, so it is not an hour behind.
- When ads stop, Telegram sends the existing "ads stopped" message with their names, and once the message about the sync.

## What the merge session must do

**Order.** Merge after 833. Then **Staging SQL**, after 833's own migrations and before 03:15 UTC of the same night, one at a time:
`20270107090000`, `20270107091000`, `20270107092000`, `20270107093000`. Then `kind=test`: `late-sync-test.sql`, `public-health-test.sql`, `access-closed-test.sql`, `customer-data-test.sql`, and again
`ads-stock-test.sql`, `owner-channel-test.sql`, `product-page-status-test.sql`.
Until `091000` is applied the health address answers 503; until `093000` the nightly run reports `old_customer_data` as failed (nothing else is affected).
Then open `/api/health` and `/api/health/orders` once. No new workflow is needed: the storefront and the nightly function deploy by themselves.

**`.github/workflows/commerce-checks.yml`**, job `database`, the list of SQL tests: add `late-sync public-health access-closed customer-data`.

**`.github/workflows/sync-reminder.yml`**: only its first comment is old: a late sync no longer hides the whole store (see the rule above).

**`CLAUDE.md`**
- Section 2, a row: `Personal data of orders finished 180+ days ago | Removal built, OFF (customer_data_rule.enabled); the owner says yes first (docs/handoff/CUSTOMER-DATA.md)`.
- Section 3, "Money": `Late sync (owner, 28 Dec 2026): after 24 hours in Iraq and 48 elsewhere ads pause, new ad tests are refused and products nearly out are hidden (few_left_old_sync); after 72 hours ordering stops (order_checkout_state answers why "sync") and the pages stay. store_sync_step(store) is the one place that decides.`
- Section 3, "Engineering": `A new table or function is closed to visitors in its own migration; docs/access-closed-test.sql calls every owner function as a stranger and must pass.`
- Section 4: `Health address | src/lib/health.server.ts, docs/handoff/UPTIME.md`; `When something goes wrong | docs/handoff/runbooks/`; `Database backup | docs/handoff/DATABASE-BACKUP.md`; `Helper's sync | docs/handoff/HELPER-SYNC.md`.

**Words in files outside this session's folders**
| File | Change |
|---|---|
| `supabase/functions/_shared/channel/stop-words.ts` | add `sync_late: "The Taager sync is late (24 hours in Iraq, 48 elsewhere). Run Taager sync first."` (today the message would say "sync late.") |
| `supabase/functions/_shared/channel/messages.ts`, `HIDDEN` | add `few_left_old_sync: ["nearly out, and the sync is late", "Run the Taager sync."]`; `stale_sync`: "missing from the last Taager syncs". The kind `sync_late` there is not sent any more |
| `supabase/functions/_shared/owner/products.ts` (about line 54) and `src/lib/store/brain-client.ts` (about lines 90 and 133) | the same two reasons in words; "hours left" now means: until ordering stops |
| `src/lib/store/order-client.ts` with `shop-copy.ts` | see below |

**The customer's sentence when ordering stopped for a late sync.** (Done 30 Dec 2026: `ORDER-NEVER-LOST.md`, section 8.) The database already says why (`order_checkout_state` → `why: "sync"`). The page today shows its general sentence
«الطلب عبر الموقع غير متاح الآن. يمكنك تصفّح المنتجات والأقسام.», which is true and plain. A better one, to be put in the dictionary:
«توقّف استقبال الطلبات مؤقتًا إلى أن نحدّث توفّر المنتجات. يمكنك تصفّح المتجر، والعودة إلى الطلب لاحقًا.»

**When order statuses are read on a schedule** (`order-status.ts`, not scheduled today): it must go on reading while `why` is `sync`; running orders still need their status.

## Changed tests

Three existing SQL tests expected the old rule (everything hidden late, ads stopped at 72 hours) and now expect the new one: `ads-stock`, `owner-channel`, `product-page-status`. No test was removed or skipped.

Three simulation files (check `ads-month`):
- `ads-month-sim.ts` jumped the clock two days without a sync, so the ads now paused, rightly. The pretend owner syncs after each jump.
- `one-change-sim.ts` failed after 13:00 UTC on any branch: it mixed the real clock with a pretend noon. **833 has the same fault until this is merged**: a red `ads-month` there in the afternoon with "looked at again every hour" is only that.
- `local-db/sim-db.ts` is the same file as in 836 (commit fcde5c1): Bun sometimes read a picture as program text.

## Not proven

- Anything on the real database, the real order sites, real Telegram and real ad accounts.
- That Taager's plugin ignores an order that is cleared after 180 days. Clear the UAE test order once by hand first.
- UptimeRobot's exact button names; nothing was created there. Its free plan has no Telegram alert.
