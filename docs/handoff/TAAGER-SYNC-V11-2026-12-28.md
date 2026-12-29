# Taager Sync v13 and Taager Add All v9 (28 and 29 December 2026)

**v13 (29 December)**: anything the owner page could not store makes the box red ("Not stored", with the name of the list) and the file is sent once
more at the end; v12 said "Everything is complete" although all six Saudi lists were missing. The database stores each list on its own, allows
5,000 products in one (`20261231194000_taager_lists_each.sql`), and "in sync with Taager" and the message after the sync say what is missing.
A downloaded file that was imported before can be loaded again: only what is missing gets in, a newer reading always stays.

**v12 (28 December, evening)** differs from v11 in one point: a list or category that comes back empty although it had products in the last 7 days is "not sure", never "complete", and what we held of it stays. In the owner's v11 test the UAE list "featured" was empty although v9 had read products there an hour before. A v11 file is still read.

Status: tested against a pretend Taager only (`scripts/taager-sync-run-qa.cjs`, `taager-sync-qa.cjs`, `taager-add-all-qa.cjs`) and the local database. Taager's real answers are proven by the owner's test (below).

## What broke in v9 and what holds now

| On the real site | Now |
|---|---|
| The login ended after 16 minutes; four countries failed on page 1 | On 401 the login is renewed in a hidden page and the same request is asked again; also every 8 minutes. After 3 failures it stops at that request: "Sign in to Taager again" and **Continue** |
| A stopped run began again from zero | Every product page is kept in this browser at once. Another click, a closed tab or a stop continues; pages read in the last 24 hours are not read again. The box shows how many are left and the time |
| One discount per product in the listing hid sales | Every product with any `discountType`, a running sale, or a place in an offers list is opened on every quick run |
| Only the main listing was read | The category tree is found from Taager's answers, menus and the products; every category is read to its last page |
| Lists compared with a broken listing | Compared only with a listing read to its end |
| Best sellers: 1 instead of 25 | Read again when under half of last time; still short: "not sure", the old list stays (at most 7 days) |
| Lists stopped without a reason | Each reading keeps its reason and status code; 401, 429 and server errors are tried again |

**Complete** means: the main listing was read to its last page, every category found was read, and no product that a category or list shows is unexplained. A product missing from the main listing is looked up, read in detail and added; the difference is in the file (`countries[].diff`) and in `taager_reads`. The table is green only when the lists and product pages were read too.

**On the database side** (`20261231156000_taager_categories.sql`, test `docs/taager-categories-test.sql`): an unfinished country updates what was read and takes nothing off sale; a list or category under half of a reading of the last 7 days, or broken off, never replaces it; the listing's discount fields are compared with the sale and second-product prices we hold and never become a price. Categories: `taager_categories` (number, name, parent, the products in it). White Friday, offers, Gomla, bundles and seasonal ones are known by name (`taager_category_kind`) and give points in the deal list. Gomla counts only where several pieces really cost less each.

## Add All v9

Works through a list on each product's own page. The list and each result are kept in the browser, so a crash or closed tab continues. Before a press it remembers the press: an unanswered press is never repeated in the same run; its page is opened afresh and Taager's own button says whether it arrived. Each variant is chosen and added by itself; a choice that is not found on the page is reported. 50 products a run, then reload and click again. At the end the owner page compares the list with the order site (it answers **only after this pull request is live**): added, already there, failed with the reason, missing; the failed ones are copied as a new `ym:` list. The old "0 = only record facts" is gone: the sync reads those facts.

## Every field

Stored where: T = `taager_catalog` (one row per SKU: `listing` and `detail` hold Taager's whole answer).

| Field | Stored where | Used by |
|---|---|---|
| Cost `originalPrice`, minimum `price`, profit | T, `financials` | prices, profit floor, offers, ads |
| Maximum `pricingRange.max` / `maxPrice` | T | price ceiling |
| Quantity prices `tieredPricing` | T | quantity offers, dearer-tier rule, deal list |
| Sale with dates `discounts[sale]` | T, column `sale` | daily offers, deal list, changes, ads |
| Second product `discounts[second_placement]` | T | profit of sets, changes, list comparison |
| Confirmation call `discounts[second_confirmation]` | T | nothing, on purpose (`TAAGER-DISCOUNTS.md`: five questions for Taager) |
| One discount in the listing `discountType`, `discountedPrice`, `discountStartsAt`, `discountExpiresAt` | T | which pages a quick run opens; comparison with what we hold |
| Stock range `stockBucket` | T, `taager_stock_history` | speed of sale, nearly out, ads |
| Exact pieces `merchantInfo.remainingQuantity` | T | ads: 14 days of stock, lock suggestion |
| Availability, `orderable`, `active` | T, column `orderable` | hiding what cannot be ordered |
| A bundle's own `stockBucket` and `remainingQuantity` | T | nothing: they are always "not_available" and 0. A bundle's stock comes from Taager's `orderable` and from its pieces (columns `orderable`, `stock_pieces`, `pieces_unknown`) |
| Lock flags `lockInfo` | T | only noticing a change; see below |
| Preorder `merchantInfo.preorderable` | T | nothing, on purpose. **It never means in stock**: only `orderable` and `availability` decide |
| Variants | one row per SKU | product families; Add All |
| Bundle contents `bundleItems` | T | page text, contents check, changes |
| Categories | `taager_categories`; `categoryId` in T | deal list, proof of completeness |
| Confirmation and delivery rate | T | choosing products, deal list, ads |
| Alternatives | T | duplicates |
| Pictures, videos | T; chosen ones in `brain_listings` | pages, video list for ads |
| Description, specifications, how to use, questions | T | page writer and page check |
| Warranty `warrantyEligible` | T | not used |
| Weight | T | not used |
| Created date `createdAt` | T | new products, demand |

### Not used yet

| Field | Worth using? |
|---|---|
| `lockInfo` | Yes, small: a product locked for another seller should not be advertised. First see what it holds in the test file |
| `warrantyEligible` | Later: never promised to a shopper before Taager confirms its terms |
| `weight` | Little: delivery is one fee per order. Useful as a fact on pages if it is the product's weight and not the parcel's |
| `upsellables` | Later: ideas for sets; many point to products not in the catalogue |
| `second_confirmation` | Only after Taager answers how the call offer works |
| `isPrimary` | No: every SKU is its own row |
| Discounted profit in the listing | No: the product page holds the same with its cost |
| Taager's price tools (`product-prices`, `pricing-calculator`) | Not in the button: they send data, and the buttons only read |

The full list of field names comes with the test file: `fields` counts every name in Taager's answers and how often it is filled, never a value. It is kept in `taager_reads.fields`.

## The owner's test (before the merge)

1. Open the **new Sync code** (branch link in the pull request), press **Copy raw file**.
2. In Chrome: Cmd+Shift+B, right-click **Taager sync** → **Edit** → empty the URL box → paste → **Save**. Do the same with the Add All code and **Taager add all**.
3. Sign in to Taager, open `taager.com/sa/explore/products`, click **Taager sync**. The title must say **v13** (v11 while the Saudi test of 28 December still runs).
4. Type `test`, press OK. Leave the tab open. The UAE is read completely, the others only their categories and first pages. Nothing is sent to the store.
5. When it says "Finished", press **Download file** and give the file to Claude. If it asks to sign in, sign in in another tab and press **Continue**.
6. To test continuing: close the tab during a `full` run of one country, open Taager again, click **Taager sync** and press OK.
