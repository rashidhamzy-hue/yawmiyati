# Outside watch: UptimeRobot (28 December 2026)

Why: our own alerts run inside Supabase. When Supabase is down, they cannot speak. A watcher outside must.

**Do this after the final name is chosen** (2 January) and the domain works. Put the final domain where this page says `DOMAIN`.
Needed first: pull request 833 with the safety net merged, the migration `20270107091000_public_health.sql` applied, and the storefront deployed.

## Which plan

UptimeRobot's [pricing page](https://uptimerobot.com/pricing/) and [help page on integrations](https://help.uptimerobot.com/en/articles/11361285-uptimerobot-integrations-basic-information-overview), read on 28 December 2026:

| | Free | Solo, from $12 a month (paid yearly) |
|---|---|---|
| Monitors, how often | 50, every 5 minutes, business use allowed | 10, every minute |
| Alert by e-mail | yes | yes |
| **Alert on Telegram** | **no** | yes |

**Suggestion:** begin with Free and e-mail alerts. Telegram needs Solo, which costs money: your decision. Our own bot already tells you on Telegram about a store that shows nothing; only an
outage of Supabase or of the whole site needs UptimeRobot.

## The seven monitors

All of the kind **HTTP(s)**, interval 5 minutes. None needs a key, a password or a special header.

| Name | Address | Red means |
|---|---|---|
| Health | `https://DOMAIN/api/health` | the store shows no products, the database does not answer, or the page copy is older than 3 hours |
| Orders | `https://DOMAIN/api/health/orders` | the function that takes orders does not answer |
| Saudi Arabia | `https://DOMAIN/sa` | this home page does not open |
| UAE | `https://DOMAIN/ae` | same |
| Oman | `https://DOMAIN/om` | same |
| Egypt | `https://DOMAIN/eg` | same |
| Iraq | `https://DOMAIN/iq` | same |

"Orders" goes through our own address on purpose: the function answers only to our shop, and the free plan may not send what it asks for. The check places no order.
It does not test the order sites; our own bot does that ("Ordering problem").

## The clicks

Labels can differ a little; UptimeRobot changes them.

1. `uptimerobot.com` → sign up with the shop's e-mail address, not with another project's account. Confirm the e-mail.
2. **Monitoring** → **New monitor** → type **HTTP / website monitoring**.
3. Paste the address, type the name, interval **5 minutes**, tick **E-mail** under the alerts → **Create monitor**. Repeat for all seven.
4. Open "Health": it must be green ("Up").
5. Only with Solo: **Integrations** → **Telegram** → **Add** → follow the link → press **Start** in Telegram. Choose "Down" and "Up". Then open each monitor → **Edit** → tick Telegram.
   This is UptimeRobot's own bot, not ours.
6. Test it once: make an eighth monitor with the address `https://DOMAIN/api/health/test-alarm`. That page does not exist, so the alarm must come within about 10 minutes. Then delete it.

## Reading the health address

Open it in a browser. `"ok":true` is good. For each store: `snapshot_minutes` is the age of the pages' copy, `sync_hours` the age of the last Taager sync, `sync` is `fresh`,
`late` (ads paused) or `closed` (ordering stopped). A late sync does not turn the monitor red: the store works, and Telegram has told you.
Anybody can open this address. It holds no number of products, no price, no stock, no order.

## If the monitor is red but the shop opens

- Cloudflare may have stopped the robot. Today "Bot Fight Mode" is off and no rule blocks it (read on 28 December). **Leave Bot Fight Mode off**: on the free plan it cannot make an exception for our watcher.
- Otherwise send Claude the red monitor's name and the text of the health address.
