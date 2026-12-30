# 3. The store is down

**You see:** Telegram "Store down", or an e-mail from UptimeRobot that a home page is down.

**What happens by itself**

- When only the database is slow, visitors go on seeing the last good copy of the shop.
- Telegram tells you once, also at night, and again when it works.
- Ads do **not** always stop by themselves here: they pause when their product is not shown, but not when the whole site is unreachable.

**What you do**

1. Open the shop on your phone with Wi-Fi off. It opens? Then it was short or only one network. Wait 10 minutes.
2. It does not open: stop the ads. Settings → Ads → Set up ads → **Stop all ads**. If `/admin` does not open either, pause them in the Snapchat and Meta apps.
3. Look at `cloudflarestatus.com`. If Cloudflare itself has a problem, only waiting helps.
4. Tell Claude: which store, since when, what the page says.
5. Did something go live in the last hours? Claude puts the earlier version back. In an emergency you can: Cloudflare → **Workers & Pages** → the storefront → **Deployments** → the version before → **Rollback**.

**"Store hidden" is something else:** somebody pressed "Hide store". Settings → Stores and ordering → **Show store**, if it was you.

**Finished when:** all five home pages open and the health address says `"ok":true`. Then switch the ads on again.
