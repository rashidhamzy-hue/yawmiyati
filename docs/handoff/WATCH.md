# The watcher and the one list of problems (session 33, 30 December 2026)

Nothing breaks in silence. One function looks, one table remembers the last look, one list holds what is wrong, and one message tells the owner. There is no daily "everything is fine".

```
every 5 minutes: watch_tick()  →  is anything due?  →  yawmiyati-watch  →  looks  →  watch_put()  →  owner_channel_problems  →  Telegram + /admin
```

| What | How often | Told after | Where |
|---|---|---|---|
| Dry order, store open | 15 minutes | 2 failures in a row (at most about 30 minutes) | `dryOrder` in `_shared/watch/look.ts` |
| Dry order, store closed | 6 hours; a first failure is tried again after 15 minutes | 2 in a row | the same |
| Order site answers, our key works, our file is there in the right version, it can search | 30 minutes | 2 in a row | `orderSite`, and `/look` in `tools/connector/yawmiyati-orders.php` |
| WordPress, WooCommerce and plugin updates; certificates that end within 14 days | once a day | at once | the same, `daily` |
| Errors of the functions and of the shop's pages, background tasks that never came back | 10 minutes | many in half an hour | `watch_errors` |
| Free limits | every 6 hours (database), hourly (Cloudflare, PostHog), daily (traffic, function calls, backup space) | once at 60%, once at 80% | `watch_usage_own`, `usage`, `scripts/usage-read.mjs` |

The frequencies and "how many in a row" are rows of `watch_rules`. Words: `_shared/watch/problem-words.ts`, the same for Telegram and `/admin`. Off switch: `update public.watch_rules set enabled = false where kind = '…'` (a migration), or the clock: `cron.unschedule('yawmiyati-watch')`.

## The dry order

It opens a product page as a visitor does, reads the price on it, works out the total, and sends an order to the real order function, with the scheduler's secret in the header. The function takes every real step: form, safety checks, live price, stock with its locks, the encrypted safe copy, the order number. All database work happens in `order_dry`, which calls the real `order_begin_safe` inside a step that always ends in an error, so the database itself undoes everything. Then the order site is asked for that number with the real key: it must answer, and must not know it. Nothing is handed over, and no measuring event is sent (no browser is involved).

- A product that has just sold out or changed is not a fault: up to three products are tried.
- A store closed for a late sync is not a fault: the late sync has its own message.
- No paid service is used: the robot check is skipped (it needs a browser), nothing else costs money.
- During the nightly work (03:10 to 04:20 UTC) closed stores are left alone.

Load, with all five stores open: at most 480 dry orders a day, about 960 function calls and 480 page views. Free limits: 500,000 function calls a month (6% used by this) and 100,000 Cloudflare requests a day (under 1%). Traffic: a few KB each.

## Order sites

`ORDER_FILE` in `look.ts` is the start of the SHA-256 of `tools/connector/yawmiyati-orders.php`; a test fails when they differ. **After any change to that file: put the new value there, merge, and upload the file to all five sites the same hour**, or the watcher says "not the right version". `/look` needs a key that may write (the right an order needs) and changes nothing.

## Free limits: what is measured and what is a guess

| Service | Free limit | Figure |
|---|---|---|
| Supabase database | 500 MB | exact |
| Supabase picture storage | 1 GB | exact |
| Supabase traffic | 5 GB a month, from the 29th | estimate from the last 24 hours of the log, added up day by day, plus 230 MB for each backup |
| Supabase function calls | 500,000 a month | counted from the log, day by day |
| Cloudflare requests | 100,000 a day, for **all** sites of the account together | no figure without a key. Estimate: page views × 25. Exact when `CLOUDFLARE_FIGURES_KEY` (a key that may only read figures) is a function secret |
| Cloudflare backup space | 10 GB, shared by the account | exact for this shop's bucket only |
| E-mails | 3,000 a month | exact (what we sent) |
| PostHog events | 1,000,000 a month | exact |
| Sentry errors | 5,000 a month | no figure without a key. Estimate: four times our own count of the last 7 days |
| GitHub robot minutes | none while the repository is public; 2,000 a month if it becomes private | no figure |

On 30 December 2026 the account had about 60,000 Cloudflare requests in one day, nearly all from the live checks and speed measurements of our own sessions. That is over 60% of the day's limit: do not run several full live checks on one day.

## Proof

`bun scripts/alarms-sim.ts [day|orders|sites|errors]`: everything is broken in turn on a practice copy of the real size, with the real code. A good day with two open stores gives no message and leaves no row; each fault gives one message, in time, and closes by itself. `docs/watch-test.sql`, `src/test/watch.test.ts`, `scripts/order-site-test.ts` (the real file on a real WordPress).

## Putting it on

1. `20270113100000_watch.sql` (Staging SQL), then the functions (deploy on merge; the Telegram, message and owner functions by hand).
2. The file to the five order sites.
3. `20270113101000_watch_on.sql` starts the clock.
