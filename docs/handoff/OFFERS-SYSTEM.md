# One offer system for all five stores: log

Owner's decision of 26 December 2026. Built on the unmerged pricing pull request 799 (`claude/fervent-cannon-6bmre2`), on the branch
`claude/elegant-pasteur-wntgt4`. No Supabase reads or writes before 29 December: local builds, the local database and fixtures only.

**Approval (owner, 26 Dec, question card):** merge my own pull requests once `verify`, `database` and `responsive` pass. Never pull request 799, nor
anything that deploys to Supabase or applies a migration before 29 December.

## The system

| | Delivery shown separately (switch off) | Delivery included (switch on) |
|---|---|---|
| Top strip | «التوصيل X لكل طلب · مجاني للطلبات من Y · الدفع نقدًا عند الاستلام» | «الأسعار شاملة التوصيل · الدفع نقدًا عند الاستلام» |
| Product price | price, «+ التوصيل X لكل طلب» under it | one price, «شامل التوصيل» |
| Delivery | once per order | once per order, «التوصيل مرة واحدة: −X» for each extra product |
| Free delivery | one threshold per store, every product counts | none |
| Quantity ladder | 1, 2, 3 pieces on featured products, cheaper per piece | same, on delivered prices |
| Sets | «وفّر X مقارنة بشراء القطع منفردة» | same, delivery counted once |
| Daily offers | real price cuts; crossed-out price only if it was the real price for 30 days | same |
| Gone | free-delivery days, "eligible products", per-product free delivery, timed sales, timers, "limited quantity", coupons | same |

## Log

- **26 Dec, 1.** Read CLAUDE.md, PRICING-V2.md and FABLE-SITE.md, branched from pull request 799, started the local database (384 migrations).
- **26 Dec, 2.** Pictures of the old store taken from the local shop (`scripts/local-shop/offers-shots.cjs`).
- **26 Dec, 3.** Shared rules: `_shared/pricing/offer-rules.ts` holds the one fee and the one free-delivery amount of each store; the ladder, sets and
  daily price cuts are planned from them. Removed: free-delivery days, per-product and per-pair free delivery, delivery put inside a single product's own price, daily quantity deals, 4-piece deals.
- **26 Dec, 4.** Migration `20261230100000_one_offer_system.sql` written, run on the local database only. It closes every offer of a removed type, sets the
  five amounts, and makes the database refuse a removed type from then on. SQL test: `docs/offer-system-test.sql`.
- **26 Dec, 5.** Storefront, cart, order page, feeds, structured data, assistant, Pixel and `scripts/ad-candidates.ts` read the same functions.
- **26 Dec, 6.** `src/test/offer-system.test.tsx`: every store, switch off and on, fails if the strip, product, set, cart, checkout, the order sent to Taager, the
  feeds, the Pixel or the ad tool disagree. Checked by raising one fee by 1 riyal: 10 tests failed. The tests also found a real fault: a "2 for" price that was dearer than the way the same product
  is sold in a bigger pack; the ladder now leaves such a step out.
- **26 Dec, 7.** New pictures taken and compared. Fixed from them: the strip on a phone breaks between two facts, never inside one; the line under
  the price and the order bar now say the same when the cart already has free delivery. The local shop's data (`fixtures/`) is in the new shape; one set each in Saudi Arabia, Egypt and Iraq
  is an example made from products in the fixtures, so that the picture has a full set.
- **26 Dec, 8.** Cloudflare: preview builds switched off for the Worker `yawmiyati-storefront-staging` (`previews_enabled: false`). Builds of `main` are unchanged.
- **26 Dec, 9.** Pull request 801 opened as a draft: `verify`, `database` and `responsive` passed, and Cloudflare's failing preview check is gone. It waits for 29 December.

## Free-delivery amounts

**Replaced on 26 December 2026 (evening) by the owner's fixed amounts; the full log is `OFFERS-FINAL-2026-12-26.md`.**
The amounts are no longer worked out and no step raises them. Every price, quantity price, set and daily offer keeps at
least **12.5%** of what the shopper pays; 12.5% of each amount is more than the delivery fee plus the cost of undelivered
orders, so an order that reaches the amount pays its own delivery.

| Store | Delivery fee | Free delivery from |
|---|---|---|
| Saudi Arabia | 28 SAR | **239 SAR** (US$64) |
| UAE | 19 AED | **159 AED** (US$43) |
| Oman | 3 OMR | **24.900 OMR** (US$65) |
| Egypt | 105 EGP | **999 EGP** (US$21) |
| Iraq | 7,000 IQD | **59,000 IQD** (US$45) |

A product on sale that keeps less than 12.5% is re-priced or hidden by the nightly price step; the migration and the
night only name it.

## On 29 December, in this order

**Replaced by the one list in `ADS-SOCIAL-2026-12-28.md`.** Kept for its details.

0. First make sure every migration already on `main` is applied. On 26 December `brain_listings.not_featured` was not in the database yet, so `20261229060000_s22_not_featured_and_prepared_publish.sql` and the three migrations after it come first, in file order.
1. `20261230090000_pricing_ladder.sql` (pull request 799) with Staging SQL.
2. `20261230100000_one_offer_system.sql` with Staging SQL. Read its notices: they give each store's fixed amount and name any product on sale that keeps under 12.5%.
3. Merge pull request 818 in place of 801 (it contains 799 and 801; use a merge commit, then GitHub marks 799 merged too). It deploys the storefront and the functions.
4. Refresh the prepared snapshots, or wait for the night's run; then the live QA sample.
