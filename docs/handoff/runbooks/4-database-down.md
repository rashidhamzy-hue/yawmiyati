# 4. The database is down

**You see:** the health monitor is red, `/admin` does not load. Telegram is **silent**, because our bot lives there too.

**What happens by itself**

- Visitors go on seeing the last good copy of the pages, for a limited time.
- Ordering does not work: the customer is told to try again. No order is lost silently, because none is confirmed.
- Nightly work is skipped and done the next night.

**What you do**

1. Look at `status.supabase.com`. A problem there: wait. Nothing you press makes it faster.
2. Open Supabase → the project. Read the bar at the top:
   - **"Paused"** → **Restore project**. (The free plan pauses a project that nobody uses.)
   - **"Exceeding usage limits"** → the monthly allowance is used up. It comes back on the 29th, or at once with the Pro plan. That costs money: your decision.
   - **Read-only, disk full** → tell Claude.
3. Pause the ads in the Snapchat and Meta apps.
4. Tell Claude what the bar says.

**Data lost or destroyed?** Touch nothing, delete nothing, make no new project. Tell Claude: "restore from the backup". The newest copy is in Cloudflare R2; your passphrase opens it
([DATABASE-BACKUP.md](../DATABASE-BACKUP.md)). What came after that copy is lost; orders are still on the order sites and at Taager.

**Finished when:** the health address says `"database":"ok"` and Telegram answers `stores`.
