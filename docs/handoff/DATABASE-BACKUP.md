# The database backup (28 December 2026)

Two workflows. Neither one changes the database.

| Workflow | When | What it does |
|---|---|---|
| **Database backup** | On its days at 05:17 UTC (below), and by hand | Copies the whole database, encrypts it inside the job, stores it in the private Cloudflare bucket `yawmiyati-backups`, compares it with the original, removes copies older than 14 days, but never the 3 newest |
| **Backup restore test** | By hand | Fetches the newest backup, opens it with the passphrase, restores it into a throw-away database inside the job, prints the number of tables and the rows of ten tables |

| **Orders copy (daily)** (30 December 2026) | Every day at 05:41 UTC, only when something in the order tables is new | Copies the 11 order tables alone, encrypted the same way, to the same bucket (`orders-…`), 14 days, the 3 newest always. A few KB |
| **Order back from the copy** | By hand | `look`: counts the orders that are in the newest copy and missing in the database. `put-back`: puts them back, one order or all missing ones |

**One lost order.** Actions → **Order back from the copy** → `look`, then `put-back` with the order number. The order comes back with its state, its reserved pieces and its cases, in one step or not at all. An order that is still there is never
touched, no message is sent and nothing goes to the order site. Name and phone are **not** in the copy: they are at the order site, and for orders under way in the sealed safe copy, which is deleted after 7 days at the latest. An order that is older than 30
hours and in no copy is one Telegram message ("The daily copy of the orders is missing"). Proof: `scripts/backup/order-back-test.sh` loses one order on a copy of the practice database and reads it back letter for letter.

**The days (owner, 29 December 2026).** On Supabase's Free plan: the 1st and the 15th of each month. On a paid plan: Monday and Thursday. One copy sends about 230 MB out of Supabase, and on the Free plan Supabase stops all five stores at 5 GB a month. The workflow wakes every day, reads the plan itself and copies only on its days: after the move to Pro nothing has to be changed. If the plan cannot be read, it counts as Free. A run by hand always copies.

**Also by hand, before any session that applies several database changes.** If a backup made by hand is less than 24 hours old and nothing important has changed since, that one is used. The restore test uses none of the allowance.

## Is it safe to reset the database password? Yes

Checked on 28 December 2026: the repository (main and pull request 833), all its workflows, the 7 functions running on Supabase (one, `sa-supplier-sync`, is not in the repository; it is a closed stub), the settings of the two Yawmiyati workers on Cloudflare, Cloudflare's database connections (none exist) and the functions inside the database. None uses the database password. They use Supabase's own keys, which a reset does not change. A program on your own computer that you gave the password to would need the new one.

## The owner's clicks (about 20 minutes)

Keep a password manager open. **Never paste any of these values into a chat, an issue or a file.**

**A. Is there room in the allowance?** Supabase → organization **Yawmiyati** → **Usage** → **Egress**. Less than 0.5 GB left: do steps B to E now, and step F only after the reset on 29 December. More: go on.

**B. The bucket.** Cloudflare → **Storage & databases** → **R2** → **Overview** → **Create bucket**. Name: `yawmiyati-backups`. Change nothing else → **Create bucket**. Never switch on "Public Development URL" or a custom domain for it.

**C. Its key.** R2 → **Overview** → **API Tokens: Manage** → **Create Account API token**.
1. Name: `yawmiyati-backups`. Permission: **Object Read & Write**.
2. **Apply to specific buckets only** → choose `yawmiyati-backups` and nothing else.
3. No end date. **Create**.
4. Leave the page open: it shows the **Access Key ID**, the **Secret Access Key** and the **endpoint** (`https://….r2.cloudflarestorage.com`) only once.

**D. The database address.** Supabase → project **yawmiyati-staging**.
1. **Database** → **Settings** → **Reset database password**. Use a long password of **letters and digits only**. Save it in the password manager.
2. **Connect** (top of the page) → **Session pooler**. Copy the address. It begins with `postgresql://postgres.skhtunkknshvolturqlm:` and has `:5432/`. The "Direct connection" does not work from GitHub, and the one with `6543` is the wrong one.
3. In the copied text replace `[YOUR-PASSWORD]`, brackets included, with the new password.

**E. The five secrets.** GitHub → repository **yawmiyati** → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**, five times:

| Name (exactly) | Value |
|---|---|
| `SUPABASE_DB_URL` | the address from D3 |
| `BACKUP_PASSPHRASE` | a new password of 40 letters and digits, made by the password manager |
| `R2_BACKUP_ENDPOINT` | the endpoint from C4 |
| `R2_BACKUP_ACCESS_KEY_ID` | the Access Key ID from C4 |
| `R2_BACKUP_SECRET_ACCESS_KEY` | the Secret Access Key from C4 |

> **Save `BACKUP_PASSPHRASE` in the password manager before you press "Add secret".** GitHub never shows it again. Without it no backup can be opened, by anybody. If you ever change it, keep the old one until the three newest backups were all made with the new one (on the Free plan up to six weeks): the older backups still need it.

**F. The first backup.** GitHub → **Actions** → **Database backup** → **Run workflow** → branch `main` → **Run workflow**. It takes a few minutes. The last line of the step "Copy, encrypt and store" must be `BACKUP DONE.`

**G. The restore test.** **Actions** → **Backup restore test** → **Run workflow**. The last line must be `RESTORE TEST PASSED.` Then write to Claude: "backup and restore test ran". The go-live of 29 December waits for this line.

If a run is red, its last line says what to correct in plain words. GitHub also sends an e-mail when the scheduled run fails.

## What a backup holds, and what it does not

- **It holds** every table of the database: products, prices, pages, offers, settings, orders, customers, the owner's login, the list of scheduled jobs.
- **It does not hold**: the picture files (they are in Supabase Storage, Cloudflare R2 and at Taager; the backup has only their names), the secrets of the functions, and the code (it is on GitHub).
- The order-site keys are in it, but locked with a key that only this Supabase project has. In a **new** project they must be typed in again.

## To use a backup for real

A Claude session does this with the owner; it is not a button. Make a new Supabase project of the same database version, restore the newest backup into it with the passphrase, type the order-site keys and the functions' secrets in again, publish the functions, then point the website to the new project. This whole path has **not been rehearsed**: the restore test proves that the data comes back, not the move to a new project. Allow half a day. What was written after the last backup is lost: up to 17 days on the Free plan (from the 15th to the 1st), up to four days on a paid plan, less when a backup was made by hand in between.

**Straight after the restore, before anything else**: run `scripts/backup/after-restore.sql` in the new database. A backup brings the stores back as they were at that minute: open, with the scheduled jobs running and with old messages waiting. The launch gate does not stop this. The file closes the stores, stops the jobs and keeps old messages from going out again. Then the customer orders on their way at that time are looked up by hand at the order sites: their sealed copies are not in a backup, on purpose, so they cannot be sent by themselves.

## Why nothing private can reach the public log

- All output of every tool goes to a private file that is deleted at the end. One function writes to the log, and only fixed sentences and whole numbers. It withholds any line that holds a secret.
- The copy goes straight from the database into the encryption (AES-256). There is no readable file, not even on GitHub's machine. In the restore test the readable copy exists only inside that machine, which GitHub destroys after the run.
- No artifact, no cache, no summary, no outside action. Both workflows run from `main` only, and the restore test does not know the database's address.
- **Proof**: `scripts/backup/test.sh`, run by the workflow "Backup self-test" on every change. Known words are planted in made-up customer rows and in every secret; a backup, a restore and eleven kinds of failure are run; everything printed is searched for the words, also in base64, hex and percent form. The stored file is searched too.
- The connection to Supabase is encrypted, but Supabase's own certificate is not checked against a stored copy.
