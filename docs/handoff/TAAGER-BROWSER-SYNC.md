# Taager → Yawmiyati: how products and their data get in (27 Nov 2026)

Status: **owner-tested tools + verified data map.** Add-all and the recorder were run by the owner on the live
Taager merchant site (Saudi). The full-sync button (`tools/taager/sync.js`) is tested against mocked responses
only until its first real run. Nothing here places orders or contacts Taager.

**Since 1 January 2027 (v15)** the button asks the owner page what is due and does only that: `SYNC-RHYTHM.md`.

## 1. What does NOT work (do not retry)
| Route | Result | Evidence |
|---|---|---|
| Taager API / bulk import | None public. Old WordPress plugin `taager` closed 28 Aug 2024 (security); current `taager-addon` only creates shipping zones. Linked-store modal: products are added one by one via the store icon. | wordpress.org pages, owner screenshot |
| Claude cloud browser login | Taager answers every login (Google, email+password, ~8 hours apart) with "try again after one hour". Datacenter sign-ins are refused. | 26–27 Nov, 4 attempts |
| Google sign-in in a remote browser | Owner's Google account offers passkey only → impossible off his own device. | 26 Nov |
| Claude in Chrome / Claude desktop built-in browser | taager.com is in Claude's default blocked categories (financial). The same site list governs both. Users cannot unblock it. | "This site is blocked by your site permissions"; support.claude.com troubleshooting + admin docs |
| Claude desktop app on the owner's Mac | Needs macOS 13+; the Mac is a 2017 MacBook Pro on Monterey 12.1 (max Ventura); owner declined to update. | 27 Nov |
| Hidden Taager session token on a server | Rejected: Taager blocks server logins and it risks the owner's only supplier account. | decision 27 Nov |

## 2. What works: owner-run buttons in his own Chrome
Bookmarklets the owner clicks while signed in to taager.com in his own Chrome (his IP, his session, normal pace).
Sources in `tools/taager/`; `node tools/taager/build-bookmarklets.mjs` prints the one-line versions.

| Tool | What it does | Proven |
|---|---|---|
| `sync.js` (v14, 30 Dec) | **Ready for the owner: the server side is live since 30 Dec, the bookmark is replaced by the owner.** Adds the mode `stock`: only prices and stock from the main lists, five countries in about 5 to 6 minutes, repeats by itself, never counts as a sync. `STOCK-CONTROL.md`, section 5 | Pretend Taager only |
| `sync.js` (v13, 29 Dec) and `add-all.js` (v9), 28 Dec | **Current.** Login renewal, continuing after a stop, every category, "not sure", result table, test mode; Add All continues, never presses twice, compares with the order site. `TAAGER-SYNC-V11-2026-12-28.md` | Pretend Taager only |
| `add-all.js` (v8, replaced) | **v8, 21 Dec:** at most 50 products a run (a 405-pick Saudi run crashed Chrome with "out of memory" four times on the owner's Mac). A pick list goes straight to the product pages one by one (no scrolling of Taager's card page); after 50 it stops and copies the rest as a new `ym:` list: reload the page, run again, paste. A typed number is capped at 50, and card scrolling stops at 800 cards. **v7, 9 Dec:** /admin copies only the products NOT yet on the store's order site (`pick_list` action: reads the `ops-<cc>` SKUs; the full list when the site cannot be read; "0 missing" = nothing to do), and the bookmarklet stops scrolling once every pick is found or at 1,500 cards (a 274-pick Saudi run crashed Chrome twice at ~4,000 cards), then opens the remaining picks one by one.  Pick-list mode: paste `ym:<country>:<ids>` from /admin to add exactly the approved products; picks not on the open page are opened one by one in a hidden frame (`/<country>/products/<id>`) and added there (v4, 30 Nov: v3 found 1 of 60 picks on one page); unconfirmed picks are copied back as a new list. Otherwise on any Taager listing page: for each card opens the store icon box, clicks **WooCommerce ⊕** when enabled, skips greyed-out (already added) and risky titles (regex), 1.2–2.6 s between adds, Stop button, auto-scroll. Typing **0** = record card facts only. Records card text per product (price, crossed price, piece offers, stock range) to localStorage → "Download facts". | 5/5 then 100/100 ×3 added on 27 Nov; store went 94 → ~400 products |
| `recorder.js` (v2) | Records the Taager web app's own merchant-API responses (+ header *names*, auth scheme and length only — never the token) for mapping. Skips auth/wallet/payout/payment URLs, blanks emails/phones. | 2 recordings 27 Nov |
| `sync.js` (v10, replaced) | **v10:** also looks at `/<country>/recommendations` after the six lists: an extra list when it shows products, only read, nothing pressed. **v9:** reads the six fixed lists of every country to their last page (offers, quantity discounts, second product, new arrivals, best sellers, featured) and notes a page that a country does not have. **v8:** also notes the name and address of every other list, banner, offers or campaign page it meets (never a query, a private page or the login token) and reads up to 8 other product lists. A quick run reads every running sale again, bundles every 3 days, and the 120 oldest details. | Pretend Taager only (`scripts/taager-sync-qa.cjs`) |
| `sync.js` (v7, 14 Dec) | **A list page that fails on a network or server error no longer ends the read.** Each request is still tried 4 times (2 s apart); a list page that still fails is tried 3 more times, waiting 10, 30 then 60 seconds (the box says "Page N did not answer. Trying again in … seconds"). If it still fails it is recorded as an error and skipped, and the read goes on to the next page (at most 3 skipped pages, then it stops); a read with a skipped page stays marked partial, so the server's partial-read guard still holds. Before v7 both Saudi reads of 14 Dec ended at pages 34 and 48 with 1,600-2,350 of ~4,350 rows. Also v6 (5 Dec): Taager's best-seller and featured lists. | Tested against a mocked API (`runCountry` extracted with a fake clock): a page failing 8 times then answering → all 5 pages read, complete; a page that never answers → skipped after 10+30+60 s, the other 4 read, partial; clean read unchanged. v6 under the same test ended at the failing page. SOURCE-ONLY until the owner's first run. |
| `sync.js` (v5) | Catalogue read for one, several or all five countries in one click (same login; the `country` header is switched per request). **full** = every product in detail; **quick** = every listing (prices, stock, lock state) plus detail only for products that are new or whose listing changed since the last run in this browser (fingerprints in `localStorage` `ym_taager_fp_<country>`, no prices sent anywhere else). Optional automatic repeat every N hours while the tab stays open. Results go either to a download (`countries:[...]` file) or straight to the owner page through a **Live link** (`window.open` + `postMessage`; the /admin page accepts only `https://taager.com` / `www.taager.com` and answers with an ack). v3 single-country files still import. **v5 (28 Nov):** starts by itself on any Taager page (scrolls the page, then opens Taager's products page `/<cc>/explore/products` in a hidden same-origin frame to pick up the sign-in headers; the click is only a last resort), and reads Taager's information pages per country (`/<cc>/info`, `/<cc>/loyalty` and linked info/help/policy/fees pages, up to 10) as page text plus their non-personal merchant-API responses (auth, wallet, payout, payment, order, profile URLs skipped; emails and long numbers blanked). Saved as `pages` in the file, at most once every 20 hours in repeat mode. Since session 4 the owner page stores `pages` with the import (file upload and Live link): see "Information pages" below. | v3 live on Iraq (749 SKUs); v4 mocked test (2 countries, quick re-run fetched only the changed product). v5: SOURCE-ONLY, syntax-checked; first real run by the owner. Owner hit v4's "Getting ready" hang on a product page, 28 Nov. **v5 live run 29 Nov:** all five countries complete (SA 4,163 listed / 4,141 detailed, AE 225, OM 267, EG 804 / 703, IQ 748 / 746, no errors); the first info page (`/sa/info`: order stages, confirmation-call hours, delivery times, 28 SAR shipping, 7-day returns, VAT rule, market-closure API) was read, every later page failed ("could not open") because the frame was reused. **v5.1:** a fresh hidden frame per page, `final_path` recorded. |

Card DOM facts (for add-all): store icon `button#store-actions-button` (ids are not unique) opens a Radix popover
(`aria-controls`); inside it `button#add-to-store-stores.wooCommerce-btn` — **enabled = not added (⊕), `disabled` = already in store (✓)**.
Cards: `a[id^="product-<24hex>-image-link"]`, title `a[id$="-title-link"] p`, card root `div.flex.size-full`.

## 3. Taager merchant API (private, used by taager.com; observed 27 Nov, app version 2.265.0)
Base `https://merchant.api.taager.com`. Requests are XHR with headers `Authorization: Bearer <JWT ~1950 chars>`,
`country: SAU|ARE|OMN|EGY|IRQ`, `platform: web`, `version`, `ui-session-key`, `taagerId`, `Accept-Language: en|ar`;
`withCredentials=false` (token auth, not cookies).

| Call | Use |
|---|---|
| `GET /api/products/variants?pageSize=25&page=N&sortBy=introducedAt&sortOrder=descending&query=&categoryId=C` | Listing: productId, sku, name, `type` product/bundle, thumbnail, `financials` (price, profit, originalPrice, maxPrice, tieredPricing, pricingRange, discountType/discountedPrice), stockAvailability, createdAt |
| `GET /api/products/{productId}/merchant-info` | Full detail: variants[] with sku, description, specifications, howToUse, financials (incl. dated `discounts`), stock (`merchantInfo.remainingQuantity`, buckets), `analytics.confirmationRate/deliveryRate`, images[], videos[], attributes[], `bundleItems[{productId,sku,quantity}]`, weight |
| `GET /api/products/{productId}/merchant-info/alternatives` | Taager's own "EXACT" alternatives (same item, other SKU) with their financials → duplicate detection |
| `POST /admin/orders/product-prices` body `{country, taagerId, products:[{productId:SKU, quantity, desiredPrice}]}` | Taager's own price validation: priceWithoutProfit, finalProfit, vat, netProfitPerItem, validity |
| `POST /api/products/{SKU}/pricing-calculator` body `{productId, price, netDeliveryRate}` | Taager's break-even CPA for a price and delivery rate |
| `GET /api/stores` | Linked stores: `{storeId:"defeatedwindow.s3-tastewp.com", provider:"WOOCOMMERCE", market:"SAU"}` |

### Field meanings, verified on SKU `SA051001NELY299` (4-in-1 garden set, product 22241)
- `originalPrice` 305 = Taager's regular cost to us (`priceWithoutProfit`).
- `profit` 75 = Taager's **minimum** profit; `price` 380 = default selling price = cost + min profit.
- `discounts[{type:"sale", price:365, profit:75, startsAt, expiresAt}]` = temporary sale: during it the min selling
  price is 365 and the cost 290 (page shows 290 with 305 crossed). Sales expire → never treat as permanent (M11).
- `tieredPricing[{quantity:2, price:631, profit:85}]` = Taager's quantity offer: min price and min profit for 2 pieces in one order.
- `maxPrice` / `pricingRange` = Taager's **maximum** allowed selling price (exists on many products; must be respected).
- Saudi VAT: `vat = 15% × (selling price − min selling price)`. At 380: 15 × 0.15 = 2.25 → net 87.75 (profit 90 = 380 − 290). Confirms brain rule.
- `analytics` confirmation 0.909 / delivery 0.583 (0 = no data yet) → expected profit per order.
- Other discount types: `second_placement`, `second_confirmation` (call-centre second-item upsell; e.g. price 22 profit 3).
- Bundles (`type:"bundle"`) carry `bundleItems` — component SKUs and quantities **declared by Taager** (M11-safe). Example
  21900 = 4 items; 21416 = 2 × SA050401UHV899. Many bundle names/descriptions are "." in English → read with `Accept-Language: ar`.
- Images/videos: `https://media.taager.com/<uuid>.<ext>`; sizes via `/360x360/`, `/100x100/` path prefixes.

### WooCommerce side (what the Taager store icon creates)
Simple product, Arabic name + description, **all images copied to the Woo site**, SKU = Taager SKU, category, in stock.
No cost, no tiers, no Taager id in public data. Woo price (garden set 408 SAR) matches none of Taager's numbers → the brain
ignores Woo prices and uses Taager financials. Matching key Woo ↔ Taager: **SKU**.

## 4. Operating model (all five stores)
1. Owner opens Taager in his Chrome → **Taager sync** → `all` → `full` (first time) → OK for Live link → signs in once in the owner window that opens, Live link on. Without Live link: Download, then `/admin` → Settings → **Taager sync** → More → "Upload a file instead".
2. Import stores everything per market+SKU in `taager_catalog` (private; RPCs `taager_import_*`, owner membership checked). Quick imports never erase stored detail; listing-price changes set `price_changed_at`; SKUs missing from the latest full read are counted. **A read counts as full only when the server agrees (14 Dec 2026)**: its file reports no read errors and it holds at least 90% of the last full read's products; otherwise it is stored as partial whatever the "full read" tick says (a broken Saudi read imported as full hid 177 products as "missing from the catalogue"; migration `20261218108000_taager_partial_read_not_full.sql`).
3. Brain run reads `taager_catalog` first (provider `taager_api`): exact cost / minimum / maximum, tiers, sale window, upsell discounts, declared bundles, success rate, media, text. WooCommerce stays the fallback source and is only needed for SKU presence.
4. When products are missing on the order site, `/admin` → Home says so: **Copy block** (at most 50 a time; before 26 Dec 2026 "Copy pick list") (`ym:<country>:<taager product ids>`, approved only) → on Taager's all-products page for that country runs **Taager add all** (v3) and pastes it: only those products are added to WooCommerce (auto-scroll until all are found; the risky-title filter is skipped because the owner approved them).
**Replacing the bookmark (once per sync version).** Copy the line in `tools/taager/sync.bookmarklet.txt` (built by `tools/taager/write-bookmarklets.sh`; a unit test keeps it equal to the source). In Chrome: show the bookmarks bar (Ctrl+Shift+B, Cmd+Shift+B on a Mac) → right-click the **Taager sync** bookmark → **Edit** → select everything in the URL box and delete it → paste the new line (it must start with `javascript:`) → **Save**. To check: open any Taager page and click it; the box's title says **Yawmiyati Taager sync v15**.
5. Ongoing: **quick** sync for all countries, by hand or the automatic repeat (e.g. every 6 hours with the tab open). The owner page renews its sign-in in memory (refresh token never stored), so it stays signed in while open; if renewal fails it says "sign in again" and the Taager tab keeps the data for Download.
## 5. Only a real test order can prove (G1)
What Taager actually charges/credits for a 2–3 piece order placed through WooCommerce; final delivered profit; refusal handling.

## 6. Related blocker (27 Nov)
Supabase org "Yawmiyati" (free) is **restricted**: egress 6.55/5 GB, log ingestion 6.04/1 GB → every API request returns
402 (owner sign-in, brain). Current traffic is tiny (~3k small requests/day), so the overage predates this week.
Billing period resets on the 29th (lifts automatically, short delay possible). The owner's free-project limit (2) is reached,
so a second free project is not possible; second accounts would breach Supabase fair use. Direct SQL (MCP) still works.
Pro ($25/mo) becomes mandatory before real orders.

## Information pages (session 4, FIXTURE-ONLY until the first real v5 file)

`pages[<market>] = [{path, title, read_at, text, links, api[]}]` from sync v5 is handled in three steps:

1. **Clean** (owner's browser, `cleanPages` in `supabase/functions/_shared/brain/taager-facts.ts`): only `/<cc>/...` information paths, text redacted again (e-mails, long numbers), account-like paths and personal API calls dropped. The database refuses the same things a second time.
2. **Store** (`taager_pages_import`, migration `20261201090000_taager_info_pages.sql`): private table `taager_info_pages`, one row per market + page + version. An unchanged page adds no version; `/admin` → Settings → Taager sync → More → "Taager's rules" → "Pages stored" → "What changed" shows the changed lines.
3. **Read into facts** (`extractMarketFacts`, rules not AI): delivery fee and zones, delivery time, cash on delivery, confirmation call, refusal charge, return fee, return window, what cannot be returned, limits, VAT, payout rule, loyalty tiers (and our level when shown), other rules. Each fact keeps its page, read date and the sentence it came from (`taager_market_facts`).

A fact **agrees** (same as our figure), or **waits** for the owner when it contradicts "Known commercial facts" or changed since the last sync. "Use the page" makes the page win; "Keep ours" ignores it. While a **dearer** figure waits, the database's price guards (`store_commerce_facts`) and the brain already use it, so no price, offer or free-delivery rule can lose money in the meantime; a cheaper figure is never used before it is confirmed. A figure far outside what is plausible (a misread page) is ignored by the guards and stays in the list.

Customers see only `public_market_facts` (delivery fee, delivery days, return window, facts in use only) through `/api/store-facts/<market>.json`; a confirmed number that differs from our written sentence is written with the market's own dialect template (`src/lib/store/policy-facts.ts`). The morning brief has a "Taager's fees and rules" block: changes since the last sync, every open contradiction, and written customer pages that need the same change.

The extraction rules were written against the September 2026 policy text and a made-up loyalty page (`supabase/functions/_shared/learn/fixtures/taager-pages.ts`). Expect rule fixes after the first real file.
