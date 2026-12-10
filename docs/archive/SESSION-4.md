# Session 4 handoff — 28 Nov 2026 ("premium pages, Taager's own rules, close the gaps")

PRs #214–#221, all merged to `main` on green CI `verify`. Every session-4 migration is applied to staging `skhtunkknshvolturqlm` with the `Staging SQL` workflow and its rollback-only test passed there. Every release flag, checkout flag, assistant switch, WhatsApp switch, autopilot and "Taager discounts proven" is **off**. Money spent: **$0**. Taager was not contacted.

Status words: VERIFIED LIVE (seen working on deployed staging), DATABASE-TESTED (rollback-only test passed on staging), CI-PASSED (unit tests and build), FIXTURE-ONLY (runs only on made-up data), SOURCE-ONLY (written, never run), NOT BUILT.

| Step | PR | What | Status |
|---|---|---|---|
| 1 Store chooser | #214 | New first page: wordmark, one warm line, one editorial photograph from our own storage, five large country rows (Arabic name, currency, cash on delivery, delivers inside the country), no emoji flags, the last store she chose shown first, a quieter "order for family" line | VERIFIED LIVE (staging, 1280 px); 390 px checked on the local build |
| 2 Taager information pages | #215 | Private, versioned store of the pages; facts extracted with source page and date; a fact that disagrees with ours waits for the owner in `/admin` → Taager's rules; the dearer figure is used by the money guards at once; the morning brief lists every disagreement; customer policy sentences in each dialect, never naming the supplier | DATABASE-TESTED; extraction rules **FIXTURE-ONLY** (no real v5 file yet) |
| 3 Performance | #216 | Stylesheet inlined by the server, two Arabic font files preloaded, our own font faces, far content rendered lazily, chooser added to the Lighthouse run | VERIFIED LIVE: 79–89 on staging, **target 90 not reached** (scores below) |
| 4 Design pass | #217 | Header without flags, compact listing toolbar, search page keeps the typed query, product page reads in the buying order, section strip in one row, tighter tiles, answers first on policy pages; 130 pages checked for overflow and one h1 | CI-PASSED; home and section VERIFIED LIVE |
| 5 Language | #218 | Hard-coded strings 407 → **0** (ceiling file is `{}`), 584 strings per market in the dictionary, story / policy / help proofread per dialect, real privacy and terms pages, section intro copy that answers buyer questions plus more internal links, unused components deleted | CI-PASSED; section copy VERIFIED LIVE (Egypt) |
| 6 Daily loop | #219 | Stale research (older than 14 days) refreshed inside the daily cap (a quarter of it, 12 products a day at most); autopilot auto-approval with the same never-a-loss checks, a 15% daily price-move limit, a log and a block in the morning brief | DATABASE-TESTED; refresh never run with the paid API; autopilot **off** |
| 7 COD order submission (G3) | #220 | Order endpoint `yawmiyati-order`: server prices the basket again with the cart's rules, `order_begin` (checkout flag, same-event protection, order-quality gate, blacklist, order number), order handed to the market's back-office order system with number, phone and traffic source in its meta, `order_submitted` and Meta `Purchase` with one shared event id, thank-you page | DATABASE-TESTED (SQL); end to end **FIXTURE-ONLY** (fixture connector); checkout **off** in all five markets |
| 8 Browser check, docs | #221 | Staging check, `.com` leftovers removed, empty-section heading in dialect, this file | VERIFIED LIVE (list below) |

## Lighthouse on staging (mobile, two runs on final `main`)
| Page | Run 1 | Run 2 | LCP 1 | LCP 2 |
|---|---|---|---|---|
| /?choose=1 | 88 | 89 | 3.1 s | 3.2 s |
| /ae | 86 | 86 | 3.5 s | 3.5 s |
| /ae/c/kitchen | 83 | 84 | 3.9 s | 3.9 s |
| /ae/cart | 88 | 88 | 3.3 s | 3.3 s |
| /eg | 87 | 86 | 3.3 s | 3.5 s |
| /eg/c/kitchen | 83 | 92 | 4.0 s | 3.2 s |
| /eg/cart | 87 | 89 | 3.3 s | 3.2 s |
| /iq | 87 | 83 | 3.3 s | 3.9 s |
| /iq/c/kitchen | 83 | 84 | 4.0 s | 3.9 s |
| /iq/cart | 86 | 88 | 3.5 s | 3.3 s |
| /om | 79 | 82 | 4.5 s | 4.1 s |
| /om/c/kitchen | 84 | 85 | 3.8 s | 3.8 s |
| /om/cart | 87 | 89 | 3.4 s | 3.1 s |
| /sa | 84 | 81 | 3.8 s | 4.2 s |
| /sa/c/kitchen | 83 | 85 | 3.9 s | 3.7 s |
| /sa/cart | 87 | 88 | 3.5 s | 3.3 s |
| /sa/info/shipping-returns | 89 | 84 | 3.1 s | 3.7 s |
| /sa/search?q= | 87 | 85 | 3.3 s | 3.5 s |
| /sa/story | 86 | 87 | 3.6 s | 3.4 s |

**Target (≥ 90 on mobile) not reached on staging: 79–89, one page at 92.** Session 3 was 73–86, so the work moved every page up, and the same build scores 93–95 when served locally, but staging is what counts. What is left is not in the page: the largest element paints at 3.1–4.2 s because (a) every page is rendered by the Worker on each request (about 0.47 s before the first byte) and (b) Cloudflare's edge cache does nothing on a `workers.dev` address, so neither our page HTML nor our own picture copies are served from cache on staging. Both go away on a real domain; the picture cache is already written, a short page cache is the next step and can only be measured there. One real saving remains in the page itself: the section banner downloads a picture about four times larger than the strip it shows.

Product page: not measured (no released product on staging).

## Checked in a real browser on staging (1280 px)
- Store chooser at `/?choose=1`: new design, photograph served from our own storage, five rows, Egyptian wording on Egypt's row.
- Saudi home: header without flags, the "الأم والطفل" tile links to `/sa/c/kids`, section strip in one row, delivery line.
- Egypt `/eg/c/kids`: the country bar appears for a visitor outside our five countries, section intro and the five buyer questions are in Egyptian, links to offers and policies work.
- Not checked from the cloud browser: 390 px (its minimum width is 500 px; 390 px was checked on the local production build for all five markets) and the `x-media-source: own-copy` header on a second picture request (the browser tool cannot read response headers; pictures do load from `/media/`).

## Contradictions between Taager's pages and our "Known commercial facts"
From the **fixture** pages only (made-up text in the v5 shape), so these show the mechanism, not real disagreements:
- Iraq, return window: page says 3 days, ours says none.
- Egypt, delivery time: page says 1–5 days, ours says 2–5.
The real list appears in `/admin` → Taager's rules and in the morning brief after the first real v5 import. A page wins only after the owner confirms it there; until then the dearer of the two figures protects every price.

## Known issues
- **Performance target missed on staging** (see above).
- The `responsive` browser check failed on #218 and #219 and I merged them on a green `verify` without noticing: my language change had broken the check's own selectors (it looked controls up by their Saudi label). Fixed in #220; the check is green again. Nothing customer-facing was broken.
- Cloudflare's edge cache is inactive on `workers.dev`, so the "second request comes from our own copy" picture check cannot pass on staging in the way session 3 expected; it needs the real domain.
- Taager fact extraction is tuned on fixture pages. The first real v5 file will probably need rule fixes (the panel shows the page text next to each fact, so a misread is visible).
- Static policy prose is not rewritten automatically when a fact is confirmed: `/api/store-facts` and the assistant pick it up at once, and the brief lists which pages to update.
- About 45 page titles and descriptions in route files and 8 legacy gallery fallback strings sit outside the dictionary guard.
- Order submission: a retry after the back office timed out can create a second back-office order if the first one was in fact created (the fixture connector de-duplicates by order number; WooCommerce does not). The owner sees both under the same `ym_order_number`.
- Orders the quality filter holds, and orders waiting for a WhatsApp tap, are created "on hold" in the back office. Whether Taager's plugin leaves on-hold orders alone is unknown until G1 (question added to `claude/taager-questions-for-launch.md`).
- `brain_store_orders` (latest storefront orders for the owner) has no panel in `/admin` yet.
- `docs/store-offers-test.sql` fails on the local Postgres harness (it passes on staging); not investigated.
- The Cloudflare "Workers Builds" PR preview check still fails on every PR; staging itself deploys from `main`.

## What the owner must do
1. Buy `yawmiyati.shop` (not bought; the `.com` was taken) and confirm it.
2. In his own Chrome, run Taager Sync v5 for each market and import the file in `/admin` → Taager import. Then open `/admin` → Taager's rules and confirm or reject each waiting fact.
3. Add the Supabase function secrets when ready: `ANTHROPIC_API_KEY` (daily research refresh, inside the $10/day cap), `BLACKLIST_HASH_KEY` (32+ random characters, never changed afterwards), and per market `WOO_<MKT>_URL/KEY/SECRET` once the connector sites exist.
4. Decisions that stay his alone: release flags, `checkout_enabled` per market, autopilot (switch in the morning brief, asks for confirmation), assistant AI, WhatsApp sending, "Taager discounts proven".
5. Run the $3 paid brain test and "Build store with 10 real Saudi products" from `/admin` (needs his session).

## What is next
0. Performance on the real domain: confirm the picture cache works there, add a short page cache, crop the section banner picture; measure twice.
1. G1: first connector site (Saudi) with Taager's plugin; one real test order by hand to learn the plugin's status names and whether on-hold orders are left alone.
2. First real v5 import; fix extraction rules against real pages; update static policy prose from confirmed facts.
3. Owner panel for storefront orders; WhatsApp confirmation link on the thank-you page once a number exists.
4. Product page in the Lighthouse run once a product is released on staging.
5. Route titles and descriptions into the dictionary guard.

## Secrets (none are in the repo)
Unchanged from session 3, plus nothing new: the order endpoint reuses `BLACKLIST_HASH_KEY` and `WOO_<MKT>_*`. Optional `YAWMIYATI_ALLOWED_ORIGINS` for the order endpoint (defaults to the staging host and `yawmiyati.shop`).

## Read next
`TAAGER-BROWSER-SYNC.md` (information pages section), `YAWMIYATI-BRAIN.md`, `CONNECTOR-SITES.md`, and the tracker (project doc `claude/handover-and-build-plan-2026-11-26.md`).
