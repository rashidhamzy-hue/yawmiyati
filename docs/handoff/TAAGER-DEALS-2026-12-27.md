# Taager deals: every change noticed, handled safely, used to sell (owner, 27 Dec 2026)

**Status:** DATABASE-TESTED (a throw-away local database, made-up data). Nothing is live: no migration applied, no function deployed, no live check,
the real database untouched. The pull request is a draft, to be merged after 827. No Taager figure is in this file.

## Before and now

| | Before | Now |
|---|---|---|
| Changes | Only "the listing price changed", new products and missing products were kept | `taager_changes`: cost, minimum and maximum up or down; sale started, changed, ended; quantity prices; second-product price; bundle contents; new, back, nearly out, out, gone; new in best sellers or featured |
| After a sync | Our prices and offers were judged again at the nightly run (03:20 UTC) | Within a minute or two, one store after the other: supplier data, prices, quantity prices and sets, deal list, daily offers, price audit. Between the import and that work the database itself already hides a product outside Taager's limits or under 12.5% |
| A sale that ends or gets shorter | Standing sale offers ended, daily offers did not know about it | Daily offers end with it too. A sale read more than 72 hours ago is not counted on |
| A bundle whose contents change | Stayed on sale with the old page | Hidden (`bundle_contents_changed`) until the page is changed and `brain_bundle_page_confirm(store, listing)` is run |
| Same file twice, older file, half a file | An older file could put old prices back | Refused with a plain note; half a file updates what it holds and takes nothing off sale |
| Deals | Daily offers were chosen by room for a cut | `brain_deals`: one ranked list per store with reasons. It feeds the daily offers (home and offers page) and is ready for the ads and social session: `brain_deal_list(store, limit)` |
| On sale at Taager, not sold by us | Not looked for | First in the build queue and in `scripts/session-pick.sql`, under the normal rules |
| Taager's other lists, banners, offers pages | Not noticed | Sync button v9 reads six fixed lists in every country to their last page ("Fixed lists" below), notes any other list it meets (`taager_places`) and reads up to 8 of those |
| Telegram | Nothing after a sync | One short message after each sync; a line in the morning message when none arrived for 24 hours |

## How it works

1. `taager_import_*` compares each row with the one before. The first sync of a store writes no changes: there is nothing to compare with.
2. `taager_after_sync_tick()` (every minute, stops 03:15 to 04:05 UTC) takes one store at a time and calls `yawmiyati-daily` with `after_sync`
   (scheduler secret only). Each of the six steps is recorded, so a broken run continues where it stopped, at most 5 times; then the message says so.
3. **Deal list** (`_shared/brain/deal-list.ts`): Taager sale, real saving against a price held 30 days, profit, stock, Taager's confirmation and delivery
   rates (neutral when absent), market price, best seller lists, video. Never on it (`brain_deal_allowed`, asked again on every read): no approved
   main picture, flexible profit, low stock, `not_featured`, over 1.30x the market, hidden.
4. **Owner's switch "Taager discounts proven"** (Settings → Taager sync → More) off (all stores today): every offer must earn at the full cost. On: half of Taager's saving goes to the shopper.
5. A product re-priced today has no daily offer until its price has held a full day (existing rule).

Nothing here is readable by visitors or by a signed-in stranger (`docs/taager-changes-test.sql`).

## Fixed lists (owner, 28 December)

For each country, `taager.com/<sa|ae|om|eg|iq>/explore/products/...`: `offers`, `discount-on-quantities`, `second-in-placement`, `new-arrivals`, `best-seller`, and the featured list.

- Every page of a list is read, not only the first screen. How it ended is kept per list (`taager_list_reads`): read, empty, no such page in this country, or failed. A missing page is a note, not an error.
- After each sync a list is compared with the sale, quantity and second-product prices we hold (`taager_list_checks`). Differences are told in one line of the message after the sync.
- **A price seen in a list never enters the catalogue.** It is only compared, so the price Taager gives for two or more pieces cannot become the price of one. A tile that names several pieces is never read as a single price.
- Limited time offers and quantity discounts go first in the deal list, only while the list was really read.

Migration `20261231153000_taager_lists.sql`, tests `docs/taager-sections-test.sql` and `node scripts/taager-sync-qa.cjs` (five countries, made-up pages). Not proven: Taager's real pages; the first full sync shows it.

## Tests (27 December, local)

- `bun scripts/taager-deals-sim.ts`: two made-up syncs in each of the five stores through the real functions (price up, price down, sale starting, ending early,
  bundle changed, product gone, half a file, the same file twice). 607 checks, 191,238 baskets, none loses.
- `node scripts/taager-sync-qa.cjs`: the button in a real Chromium against a pretend Taager: other lists and banners noted, private pages not, no part of the login token in the file,
  a sale that ended is seen in a quick run, nothing invented where there is nothing. Not proven: Taager's real pages.
- All rollback-only SQL tests, 2,169 unit tests, `owner-channel-sim.ts` (49 checks), the scale check. `basket-sim.ts` needs the private export and was not run.
- Pictures of the messages (made-up data): `taager-deals-shots/`.

## 29 December, step by step

**Replaced by the one list in `ADS-SOCIAL-2026-12-28.md`.** Kept for its details.

Before the first sync, and all on one day before 03:15 UTC (the merge deploys the nightly code by itself).

1. Merge 827 with its own steps (`OWNER-CHANNEL-2026-12-27.md`). Then bring `main` into this branch, wait for green checks, merge.
2. Workflow **Staging SQL**, `kind=migration`: `20261231120000_taager_changes.sql`, then `20261231121000_taager_after_sync.sql`.
3. **Staging SQL**, `kind=test`: `taager-changes-test.sql` (it rolls back).
4. Check that **Deploy Yawmiyati Brain** is green for the merge. Run **Deploy owner pages function** and **Deploy owner channel functions** once more.
5. Only now: **Staging SQL**, `kind=migration`: `20261231122000_taager_after_sync_on.sql`. It switches the work after a sync on. (With the old function
   deployed, each sync would start a whole nightly run.)
6. The owner replaces the **Taager sync** bookmark (below).
7. The owner runs the sync: stores `all`, mode `full`, Live link on. This first run fills the starting point; the change list begins with the second sync.
8. Compare the Telegram message with `/admin`, and look at `taager_places` for lists worth reading. Later syncs: `quick`, once a day.
9. Storefront QA, 30 pages per store at most.

**Undo:** `select cron.unschedule('yawmiyati-after-sync')` (a migration) stops the work after a sync; the nightly run goes on as before.

### Replacing the bookmark (the owner, once)

The old one keeps working, but does not read the other lists and can miss a sale that ended early.

1. Open `https://github.com/rashidhamzy-hue/yawmiyati/blob/main/tools/taager/sync.bookmarklet.txt` and press **Copy raw file** (the two squares, top right).
2. In Chrome show the bookmarks bar: Cmd+Shift+B on a Mac, Ctrl+Shift+B on Windows.
3. Right-click **Taager sync** → **Edit**. In the URL box select everything, delete it, paste. It must start with `javascript:`. **Save**.
4. Open a Taager page while signed in and click the bookmark. The box must say **Yawmiyati Taager sync v13**.

## Still needs the owner's yes

Ordering, spending money, contacting Taager, the launch switches, and "Taager discounts proven" for each store after a real order.
