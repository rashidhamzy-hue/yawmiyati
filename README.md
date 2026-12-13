# Yawmiyati (يومياتي): status

One Arabic cash-on-delivery store per country, on one domain. This page is the authoritative status; details and
rules are in [`CLAUDE.md`](CLAUDE.md). Last rewritten: 10 Dec 2026; policies and checks brought up to date 13 Dec 2026 (session 15).

## Where it runs

| | |
|---|---|
| Store address | https://yawmiyati.shop (`/sa`, `/ae`, `/om`, `/eg`, `/iq`); also the Worker's `workers.dev` address |
| Storefront | TanStack Start on a Cloudflare Worker (`yawmiyati-storefront-staging`), deployed from `main` |
| Database and functions | Supabase project `skhtunkknshvolturqlm` (Frankfurt). It is called "staging" but it is the only one: there is no separate production database yet |
| Order sites | `ops-sa|ae|om|eg|iq.yawmiyati.shop`: hidden WooCommerce sites on Hostinger with Taager's plugin |
| Product pictures | Cloudflare R2 bucket `yawmiyati` (private, served by the Worker) |

"Staging" and "production" are the same system today. Launch is a set of owner switches, not a second deployment.

## What is on, what is off

| On | Off |
|---|---|
| All five stores are shown (not indexed) | Ordering and checkout, in every store |
| Nightly loop without AI: prices, re-prices, offers, daily offers, free-delivery days, price audit, store check, order-site check, out-of-stock hiding | Search-engine indexing |
| Product growth in session mode (owner's Claude Max plan, no API cost) | Paid Anthropic API (paused until the owner recharges) |
| Assistant answering from the store's published facts | Assistant's paid answers, WhatsApp |
| Owner dashboard `/admin` | Order tracking, reviews (not built) |

## The five markets

| Store | Currency | Delivery fee | Returns stated on the store (short form on the cards) | Profit floor per delivered order |
|---|---|---|---|---|
| Saudi Arabia `/sa` | SAR | 28 SAR per order | within 7 days of receiving the order («خلال 7 أيام») | US$5 |
| UAE `/ae` | AED | 19 AED per order | within 7 days of receiving the order («خلال 7 أيام») | US$3 |
| Oman `/om` | OMR | 3 OMR per order | a defective or different product, within 15 days («للمعيب أو المختلف خلال 15 يومًا») | US$3 |
| Egypt `/eg` | EGP | 95, 100 or 105 EGP by governorate | a defective or different product, return or exchange within 14 days; a parcel cannot be opened before payment («للمعيب أو المختلف خلال 14 يومًا») | US$3 |
| Iraq `/iq` | IQD | 7,000 IQD per order | a defective or different product, return or exchange within 14 days («للمعيب أو المختلف خلال 14 يومًا») | US$3 |

The exact customer wording lives in `src/lib/store/customer-service-copy.ts` and nowhere else; this page repeats it word
for word, and `src/test/readme-policies.test.ts` fails when the two differ.

| Store | Delivery fee, as the store says it | Returns, as the store says it |
|---|---|---|
| `/sa` | رسوم التوصيل داخل السعودية 28 ريالًا للطلب كله. | يمكنك طلب الاسترجاع خلال 7 أيام من استلام الطلب. احتفظ برقم الطلب، وحقوقك النظامية محفوظة. |
| `/ae` | رسوم التوصيل داخل الإمارات 19 درهمًا للطلب كله. | يمكنك طلب الاسترجاع خلال 7 أيام من استلام الطلب. احتفظ برقم الطلب. |
| `/om` | رسوم التوصيل داخل عُمان 3 ريالات عُمانية للطلب كله. | إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه خلال 15 يومًا من استلام الطلب. احتفظ برقم الطلب. |
| `/eg` | رسوم التوصيل 95 جنيهًا للقاهرة والجيزة والإسكندرية، و100 أو 105 جنيهات لبقية الوجهات، وتجد قائمتها في صفحة «الدفع والتوصيل والاسترجاع». تُحسب الرسوم مرة واحدة للطلب كله. | إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه أو استبداله خلال 14 يومًا من استلام الطلب. احتفظ بالفاتورة. لا يمكن فتح الطرد قبل الدفع. |
| `/iq` | رسوم التوصيل داخل العراق 7,000 دينار عراقي للطلب كله. | إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه أو استبداله خلال 14 يومًا من استلام الطلب. احتفظ بالفاتورة وبرقم الطلب، واذكر العيب في طلبك. |

Payment is cash on delivery in every store, and Taager confirms every order by phone before it ships. There is no
online payment, no customer account and no review or rating on the store (none is real yet; none is ever invented).

Product counts change every night; `/admin` and `select * from owner_home()` hold the live numbers.
The store is for everyone (men, women, families) and sells no fashion (owner decisions, 10 Dec 2026).

## Integrations that work

- **Taager catalogue in**: the owner's "Taager sync" bookmarklet (no Taager API exists).
- **Products onto each order site**: the owner's "Taager add all" bookmarklet; checked every night (a product missing
  from its order site is hidden until it is there).
- **WooCommerce ↔ Taager**: linked once per store, one active `order.created` webhook each.
- **Cloudflare** (Worker, R2, DNS), **Supabase** (database, cron, edge functions), **GitHub Actions** (CI, QA,
  Lighthouse, Staging SQL), **Sentry**, **PostHog** (consent-based), **Hostinger** (order sites).
- Built but switched off: order submission, WhatsApp assistant, Meta Pixel/CAPI feeds.

## What blocks launch

1. **G1**: the owner's small real order through each store, to prove the order reaches Taager with the right
   product, region, price and delivery fee (and whether Taager's quantity prices apply).
2. A WhatsApp support number.
3. The owner's switches: ordering on, indexing on.
4. Paid AI back on (optional for launch; needed for research refresh and page reviews).

## Working on it

```sh
bun install --frozen-lockfile
bun run build      # generates the route tree
bun run test
bun scripts/check-market-dictionaries.ts
```

Only public values may use `VITE_` variables. Secrets live in Supabase and GitHub secrets, never in this repository.
