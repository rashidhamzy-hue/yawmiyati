# The owner's pages: Today, Analytics, Products (27 December 2026)

Status: **CI-PASSED at most**. Nothing is applied to the real database, no function is deployed, no switch was touched, no live check was made.

## What each page answers

| Page | Question |
|---|---|
| `/admin` Today | What must I do today? |
| `/admin/analytics` Analytics | What should I do about visitors and ads, and where do shoppers leave? At most three sentences on top |
| `/admin/products` Products | What do we sell, what does each product earn, is it dearer than the shops, and why is one hidden? Read-only |

Added to Today: "missing product" tasks count only products still in Taager's latest full sync (and only those ids are copied); Settings has Start / Stop
ordering per store; Settings has the order e-mail alert, off.

## How it is built

- **Migration `20261231090000_owner_pages.sql`** (prepared, NOT applied; numbered after pull requests 818 and 812). Owner-only functions for product
  facts, orders of a period, missing products, the ordering switch with its log, typed ad costs and limits, the kept analytics answer, the alert. Test:
  `docs/owner-pages-test.sql`, passed on this branch alone and with the two waiting migrations of pull request 818 in place.
- **Function `yawmiyati-owner`**, logic in `supabase/functions/_shared/owner/`. Reads run with the owner's own sign-in; the PostHog key stays in the
  server's secrets. It is deployed only by hand (workflow "Deploy owner pages function"), so a merge deploys nothing.
- **Rules come from the shared modules**: profit `economics.ts`, ad verdict `ad-rule.ts`, delivery `markets.ts`, `switch.ts` and `delivered.ts`. Campaign
  verdicts follow "The first 7 days of ads" in the launch plan.
- **Cost of opening a page**: analytics are kept 15 minutes (today) or 60 minutes (7 and 30 days); products 10 minutes in the function's memory.
- **Before the update** the two pages, the ordering switch and the alert say "Available after Tuesday's update". The missing-product count stays as it was.
- **Taager's product address** is `https://taager.com/<country>/products/<Taager id>`: it is the page the "Taager add all" bookmark works with
  (`tools/taager/add-all.js`). A product without a Taager id gets no link; its SKU can be copied.
- **Ordering is refused** while the store is hidden, its order site is not connected, or Taager is not listening to that site. Stopping always works.

## What the tools cannot tell

- **People, exactly.** A visitor who refuses cookies is counted but not remembered, so visitors and visits are somewhat high and "came back" somewhat low.
- **What ads cost.** No ad account is connected: the owner types the amount and the most he pays per order. Without both there is no Stop verdict on cost.
- **Delivered orders of one ad.** Our orders keep the source and campaign, not the ad's name. Saving it needs the order code pull request 818 changes: a
  later step.
- **City** is a guess from the internet address; often missing. No age, gender or interests.
- **"No identical item exists"** after a market check is not stored as a fact, so such a product shows "No shop price" and is not "Ready for ads".
- Snapchat's and Meta's own order counts are not read; the page counts our own orders.

## The order alert needs an e-mail sender

The only connected e-mail account belongs to another business and was not touched. Switching the alert on needs: a sender for Yawmiyati (a DNS record, so
the owner's yes), the secrets `ALERT_EMAIL_API_KEY` and `ALERT_EMAIL_FROM`, the Vault entry `yawmiyati_owner_url`, then the owner's address in Settings.
The e-mail holds the store, the order number and the kind of problem; nothing about the customer.

## 29 December, step by step

**Replaced by the one list in `ADS-SOCIAL-2026-12-28.md`.** Kept for its details.

1. Merge and apply pull request 818's migrations first (its own session).
2. Run the workflow **Staging SQL** with `20261231090000_owner_pages.sql`. It switches nothing on. It adds one scheduled job every 10 minutes that reads one
   row while the alert is off.
3. Run the workflow **Deploy owner pages function**.
4. Open `/admin/products`, then `/admin/analytics`. Compare three products with Taager and check that Settings says ordering is off in all five stores.

Undo: the pages go back to "Available after Tuesday's update" when the function is removed. Ordering and the alert stay off throughout.

## Tests

`src/test/owner-pages.test.ts`, `owner-simple-page.test.tsx`, `docs/owner-pages-test.sql`, and `scripts/owner-pages-qa.cjs` (real browser, real server code, made-up data:
0, 1 and 2,000 products, before launch, 30 days of orders, before the update; 1280 and 390 px).
