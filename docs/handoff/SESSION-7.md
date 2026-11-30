# Session 7 handoff — 30 Nov 2026 (storefront: colour, phone layout, ordering, a store that does not show "couldn't load")

PRs #245–#249. Migrations `20261204090000`, `20261204100000` and `20261204110000` are on staging
`skhtunkknshvolturqlm`, each applied with the `Staging SQL` workflow after its rollback-only test passed on the local
PostgreSQL harness. **Money spent by Claude: $0.031** (one live smoke test after the function deploy; the limit was
$0.50). No build was started by Claude. Taager and WooCommerce were not contacted. Claude switched no owner switch:
checkout, fulfilment and every other switch are as the owner left them (Saudi "visible" on, everything else off).

Status words: VERIFIED LIVE (seen working on deployed staging, with the real Saudi products), DATABASE-TESTED
(rollback-only test passed locally and the migration is applied to staging), CI-PASSED (unit tests and build),
BROWSER-CHECKED (real browser, local build, fixtures), NOT DONE.

## Read this first: Claude's mistake this session
**For an hour and a quarter (10:14–11:29 UTC, 30 Nov) the Saudi store on staging showed no products.** The new
Worker route that keeps the last good copy of the catalogue asked the database with an option
(`redirect:"error"`) that the Cloudflare Workers runtime refuses and the local Node server accepts. Every read failed,
there was no last good copy yet, and the page showed the error state. All tests and the fixture browser checks were
green, because none of them runs inside the Workers runtime. It was caught by the new live check
("Staging storefront QA (live)"), which Claude ran an hour after the deploy instead of right after it.
Fixed in #248: the option is gone, the test double now refuses what the runtime refuses, and the browser asks the
database directly once if the Worker has no answer after its quiet retry, so a broken Worker route can no longer empty
the store. **Rule added to `CLAUDE.md`: after a storefront deploy, run the live check before anything else.**

## What the owner saw on his phone, and what happened to each
| What he saw | What was done | Status |
|---|---|---|
| "I tried to complete an order but it didn't work" | With ordering off, "اطلبي الآن" adds to the cart and lands there; the cart says once «الطلب من هذا المتجر يُفتح قريبًا…» and shows no order button; `/checkout` goes back to the cart. A signed-in owner can place a test order (below). | Shopper side **VERIFIED LIVE** at 500 and 1280 px, and by the live check at 390 px. Owner test order: DATABASE-TESTED + CI-PASSED, **not yet placed on staging** (needs your sign-in) |
| "تعذّر تحميل المنتجات الآن" | The database answers from a prepared snapshot; the Worker keeps the last good answer; the browser retries quietly. | **VERIFIED LIVE**: catalogue 317 ms → 2.5 ms and 19,163 → 529 buffers on staging; smoke test "sa: 4 products in 78 ms (prepared)" |
| "Black is everywhere" | Berry rose, blush, gold for offers, set in the tokens. | **VERIFIED LIVE** |
| See-through header | Solid ivory header, soft shadow once scrolled. | **VERIFIED LIVE** |
| Assistant not full screen, breaks with the keyboard, "إخفاء المحادثة" over content | Full-screen sheet on phones, close button in its header, sized to the area above the keyboard, focus returns. | Sheet **VERIFIED LIVE**; keyboard behaviour BROWSER-CHECKED with a shrunken screen (a real phone keyboard cannot be opened from here: **please check on your iPhone**) |
| Three things floating at the bottom | One at a time: tab bar, or buy bar, or order bar. No chat bubble on phones; «اسألي» is in the tab bar. | **VERIFIED LIVE** |
| Cash-on-delivery line twice | It was on the order page three times (form, summary, page foot). Now once per page. | BROWSER-CHECKED (the order page is not reachable signed out while ordering is off) |
| Riyal sign as an empty box | Every price is written by `money.ts`: Western digits + «ر.س» / «د.إ» / «ر.ع» / «ج.م» / «د.ع» on every device. | **VERIFIED LIVE** |
| 20 owner functions answering 401 to a `node` client | `owner-dashboard-polish.test.tsx` mocked one client and not the other, so each CI run called the real staging owner functions with a made-up token. Unit tests can no longer reach the network at all. | CI-PASSED |

## 1. Colour
Tokens in `src/styles.css`; nothing per component. `docs/DESIGN-SYSTEM.md` lists every token and its use.
Ivory page and white cards; **berry rose** `oklch(0.5 0.15 5)` for every main button, link, active tab, focus ring and
the announcement bar; **blush** for bands, the footer and the assistant's header; **gold** only for offers (daily
offers band and countdown, offer chips, free-delivery labels); warm near-black for text. The wordmark is black, dot
included. The footer is blush with dark text (it was a black slab). `scripts/contrast.cjs` checks 37 text/background
pairs for WCAG AA in CI and at the start of `design-qa.cjs`; the lowest is 5.24:1.

Before / after (fixtures, same pages; the hero photograph does not load in the build sandbox, so it shows as a dark
box in both; the live pictures below show it):
`session-7/before-after-{home,product,cart,offers}-{390,1280}.jpg`.

## 2. Phones
- Header, bars: above. Tab bar is الرئيسية · الأقسام · البحث · اسألي · السلة (the cart is always the fifth tab; help is
  in the menu and the footer).
- One assistant per page, mounted with the tab bar, so «اسألي» works on every page (it was missing on offers, story and
  the cart). A tap before the assistant's code has arrived is replayed, so the first tap always opens it.
- Checked by `design-qa.cjs` on every page: one floating thing, no chat bubble, tap targets ≥ 44 px in the bars, header
  and forms, a solid header, no currency sign, each service line once, no order button while ordering is off. Also at
  360 and 414 px, in landscape and at 130% text size (Saudi; `QA_STRESS_ALL=true` for all five).

**Everything else fixed while going through the pages at 390 px:**
1. The out-of-country notice ("هذا المتجر يوصّل داخل السعودية فقط…") was laid over the page and covered the page title
   and the first lines on a phone. It is now in the page's flow. You saw it on every page because you are in Lebanon.
2. A section page whose products failed to load looked like an empty section. It now says so, with retry and the
   other sections.
3. `/checkout` and `/cart` showed the "your cart is empty" page for a moment before the stored cart arrived. They show
   a skeleton until it has.
4. The order page had no button within thumb reach. It has the order bar (total + إرسال الطلب).
5. The assistant's suggestion chips and links were under 44 px.
6. The assistant's input was 14 px, which makes iPhone Safari zoom the page when it is tapped. It is 16 px on phones.
7. The load-error state had a retry button only. It has retry, the sections and the offers.
8. The fifth tab switched between "cart" and a two-line "مركز المساعدة". It is always the cart.

## 3. Ordering
**Shoppers, while checkout is off:** as in the table. Nothing is drawn until the page knows whether ordering is on,
so no button appears and then disappears.

**Owner test orders.** Sign in at `/admin`, then open the store from **step 3 → Test orders → "Open the store to
place a test order"** (same tab: the session is kept per tab). The cart and the order page then work, with a line
saying it is test mode.
- The server decides, never the browser: `yawmiyati-order` puts the request's own session token to the database as
  that user (`order_test_owner`: JWT + store membership) and `order_test_begin` checks the owner again by id.
- Same path as a real order: form validation, server pricing from the live database, the price-changed answer, the
  quality filter and the blacklist. The last two are only read (`order_gate_preview` writes nothing).
- Saved in `store_test_orders`, its own table: real orders, tracking, scorecards, the blacklist, the attempts counter
  and the brief never read it. Never handed to WooCommerce or Taager (the connector is not called). No
  `order_submitted`, so no Purchase reaches PostHog, the Pixel or the server event.
- No name, phone, address or phone hash is kept. Deleted after 7 days (`yawmiyati-test-orders-purge`, hourly).
- The thank-you page is the customer's page plus one owner-only line. `/admin` step 3 lists the test orders: time,
  products, total in US dollars, and what a real order would have done next.
- A signed-in owner's order is always a test, also once checkout is on, so you cannot send yourself a real parcel by
  accident. To place a real order later, sign out first.
- Tests: `src/test/owner-test-orders.test.ts` (refused without a valid owner session; nothing from the browser makes
  an order a test; the connector gets zero calls; `order_begin`, `order_gate` and `order_finish` are never reached),
  `docs/owner-test-orders-test.sql` (who is an owner; orders, attempts, quality queue, confirmations and tracking
  unchanged; no personal column; deleted after 7 days), `src/test/cart-ordering-off.test.tsx`.

**NOT DONE: Claude did not place a test order on staging.** That needs your password, which Claude must not type or
ask for. Steps are under "What you should do next".

## 4. A storefront that does not show "couldn't load"
**What read 18,640 buffers for 2 products:** every visitor request recomputed the offer rules four times and every
listing's cost six times, and read the supplier's whole 14-day stock history twice (7,002 buffers each) to rank
products and mark "in demand". Loaded locally at the size we are heading for (500 listings per store, 25,000 analysed
products, 6 stock readings per product): catalogue 490 ms and 58,931 buffers, product page 698 ms and 86,172.

**Database (#245, #248).** `public_snapshot` / `public_snapshot_pages` hold the finished public answers per store,
computed once by the same rule functions (nothing is re-implemented) and rebuilt by the scheduler every minute when
something changed, 90 seconds before a time limit inside them (an offer starts or ends, the store's day ends, the sync
turns too old), and at least every 10 minutes. A visitor is served from the snapshot only while it is safe; otherwise
the old live computation answers. An owner or brain change (approve, pause, an offer, a switch) makes visitors get the
live computation until the next rebuild, so it shows at once as before; a supplier sync does not. Stock movement comes
from a small precomputed table. The visitors' 3 s limit is unchanged.

| Read, 500 listings per store, after a restart (local) | Before | After |
|---|---|---|
| Catalogue, 100 products | 490 ms, 58,931 buffers | 5–8 ms, 351 buffers |
| Product page | 698 ms, 86,172 buffers | 1 ms, 108 buffers |
| Search | 58 ms | 4 ms |
| A rebuild (scheduler, not a visitor) | — | about 1.4 s per store |

On staging (4 products): catalogue 317 ms → 2.5 ms, 19,163 → 529 buffers; product page 362 ms → 0.6 ms. A rebuild takes
0.4–0.5 s, and took 4.3 s once while the 100-product build was writing. `scripts/local-db/run.sh scale` loads the big
store and fails over 150 ms; it runs in the `database` CI job.

**Worker (#247, #248).** The browser reads the catalogue, product pages, offers and delivery facts through
`/api/public/*`. Fresh for 60 s; if the database errors or times out, the last good answer is served for at most 30
minutes, then an error. The copy lives in the Worker's private R2 bucket, because the edge cache does nothing on a
`workers.dev` address. A product hidden before the failure stays hidden (the last good answer is "no such product").
Search, the checkout switch and orders are never served from a copy. **A stale price can never be charged:** the order
endpoint prices from the live database (`public_store_offers_live`, `order_catalog`) and shows a different total
before anything is sent (`src/test/public-edge.test.ts`).

**Browser.** One quiet retry after half a second, then the database directly once, then the error state with retry
and the sections. A page that already has products keeps them for 30 minutes if a refresh fails.

**Health.** The smoke test (every function deploy, Monday and Thursday, and the owner's button) times the catalogue of
every visible store and fails over 1.5 s or on a rebuild error. `/admin` step 3 shows **Store speed**: how many
products are ready, how long preparing them took, and in red a rebuild error or shopper page loads that got no
products. The Worker reports each failed read (counts only, by store and hour).

**What was VERIFIED LIVE of this part:** the snapshot path, the Worker route and the smoke check. **Not verified
live:** the last-good copy after a database failure (CI-PASSED only; Claude did not break staging's database to try
it), and the Store speed line signed in.

## 5. Checked on the real site
- **"Staging storefront QA (live)"** (`.github/workflows/staging-qa.yml`, new): `design-qa.cjs` and `admin-qa.cjs`
  against the staging site, signed out, nothing intercepted. Last run, on the fixed deploy: **36 checks, 0 problems**:
  13 public pages at 390 and 1280 px, then a shopper's journey at both sizes (product, assistant, add to cart, cart,
  order page going back to the cart), and `/admin` signed out (sign-in form shown, no owner function called).
  Its screenshots are in the run's artifact `staging-qa` (kept 14 days); Claude could not download them from the
  build sandbox, so the live pictures here were taken in a cloud browser, whose narrowest window is 500 px.
- Live pictures: `session-7/live-home-500.png`, `live-product-500.png`, `live-cart-ordering-off-500.png`,
  `live-cart-ordering-off-1280.png`, `live-assistant-sheet-500.png`, `live-assistant-1280.png`.
- Fixture pictures for what cannot be reached signed out: `fixture-order-page-390.png`,
  `fixture-assistant-keyboard-up-390.png`, `fixture-thank-you-390.png`, `fixture-load-error-390.png`.
- **Not pictured live:** a product with an offer and the daily-offers page with offers (the store has none approved
  today), search results, and a test-order thank-you page (needs your sign-in).
- Fixtures: `design-qa.cjs`, 262 pages over five markets, 0 problems; `admin-qa.cjs` with the new step-3 blocks.

**Lighthouse, mobile, staging (after the fix):**

| Page | Performance | Accessibility | LCP | CLS |
|---|---|---|---|---|
| Store chooser | 94 | 100 | 2.7 s | 0 |
| `/sa` | 84 | 100 | 3.9 s | 0 |
| `/sa/c/kitchen` | 84 | 100 | 3.9 s | 0 |
| `/sa/cart` | 84 | 100 | 3.4 s | 0.106 |
| `/sa/p/…` (first real product page audit) | 59 | 100 | 5.5 s | 0.328 |

Session 4 measured 79–89 on these pages, so home, section and cart are where they were. **Two things to know:** the
product page had never been audited, so 59 has no "before", and it is the weakest page; and the 0.106 layout shift on
the cart is the out-of-country notice, which now pushes the page down instead of covering it (the audit runs from
outside Saudi Arabia; a shopper in the country does not get the notice). See known issues.

## Known issues
- **The owner test order has not been run on staging.** First thing to do (steps below).
- **Product page: Lighthouse 59, layout shift 0.328.** The page is drawn in the browser after two reads. Next session:
  render it on the server.
- **Out-of-country visitors get a layout shift** (0.106) from the notice. In-country shoppers do not.
- The keyboard behaviour of the assistant sheet is checked with a shrunken screen, not a real phone keyboard.
- The consent question still sits above the tab bar on a first visit (two things at the bottom until it is answered).
- A snapshot rebuild took 4.3 s once during the 100-product build (0.5 s otherwise). Store speed turns red at 8 s.
- For up to a minute after an owner or brain change, visitors get the slower live computation (as before session 7).
- The last-good copy and the Store speed line are not yet seen working live (see part 4).
- `focusedNote` in `chrome-copy.ts` is no longer shown anywhere.
- Everything listed as open in `SESSION-6.md` that this session did not touch.

## What Claude added on its own initiative, and why
1. **A prepared snapshot instead of an index** for the slow read: no index removes "the same rules computed ten times
   per visitor".
2. **"Staging storefront QA (live)"**: the fixture runs were green while the real store was empty.
3. **Unit tests are offline**, so no test can ever call staging again.
4. **The browser's direct fallback**, after the Worker mistake.
5. **Failed reads counted for `/admin`** (`public_read_report`), so "couldn't load" is visible to you, not only to a shopper.
6. **A signed-in owner's order is always a test**, also after checkout is switched on.
7. **Lighthouse now audits a real product page.**
8. **`run.sh scale`** in CI: the 150 ms target is enforced, not remembered.
9. The eight phone fixes listed under part 2.

## What you should do next
1. **Place a test order** (2 minutes, free): `/admin` → sign in → Saudi → step 3 → Test orders → **Open the store to
   place a test order** → open a product → اطلبي الآن → أكملي الطلب → fill the form with any Saudi mobile (05xxxxxxxx)
   and address → إرسال الطلب. You should land on the thank-you page with the line «طلب تجريبي…», and `/admin` step 3
   should list it. Tell Claude what you see either way.
2. **On your iPhone:** tap «اسألي», type a question, and check the input stays above the keyboard.
3. **The 100 pages from your build are waiting:** `/admin` → step 2. Read two, then **Approve all**.
4. Then the purchase gate (domain, hosting, the Saudi connector site, G1), as in the tracker.
