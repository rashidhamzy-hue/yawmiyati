# Ads readiness: Meta Pixel and Conversions API (built, switched off)

Written 25 Dec 2026. Status: **CI-PASSED on fixtures; nothing was sent to Meta and nothing was checked live.**
No launch before 15 January 2027; switching this on needs the owner's explicit yes.

## 1. What is built

Each shopping event is sent to Meta twice, once from the visitor's browser (the Pixel) and once from our server
(the Conversions API), with **one shared event id and the same event name**, so Meta counts it once.

| Meta event | When | Carries |
|---|---|---|
| `PageView` | every page | nothing else |
| `ViewContent` | a product page is opened | the product, its shown price |
| `AddToCart` | a product or set is added | the product, the shown total, pieces |
| `InitiateCheckout` | the order screen is opened with products in it (once per opening) | the products, the basket value, pieces |
| `Purchase` | the order function accepted the order | the products, the order total, pieces, the order number |

- `content_ids` are product slugs, the same ids as the catalogue feed `/feeds/meta-<store>.xml`, with `content_type: "product"`.
- `value` and `currency` are the price the shopper was shown, in the store's currency (SAR, AED, EGP with 2 decimals; OMR with 3;
  IQD as whole dinars: the store keeps IQD with 3 minor digits, so 25000000 is sent as 25000). Never a supplier cost or a profit.
- A `Purchase` has the id `purchase.<order number>` (for example `purchase.SA-1000001`) on both sides. A reload, a second tab or a retry
  cannot count the order twice: the browser remembers the ids it sent, and Meta drops a repeated id.
- An owner test order never sends a `Purchase`.
- The server adds the visitor's IP address and browser name, and Meta's own `_fbp` / `_fbc` cookies when the Pixel has written them
  (for an ad's first page view the click id is taken from the address).

Files: `src/lib/analytics/ads-switch.ts` (the switch), `meta-settings.ts` (Pixel IDs), `meta-events.ts` (browser), `meta-capi.server.ts`
(server route `POST /api/meta-events`), `meta-hash.ts` (hashing), `meta-order-status.ts` (design for delivered orders, section 6).
Tests: `src/test/ads-switch-off.test.ts`, `meta-events.test.ts`, `meta-hashed-contact.test.ts`.

## 2. The one switch

`src/lib/analytics/ads-switch.ts`:

```ts
export const ADS_LIVE=false as boolean;
```

While it is `false`: no Meta script is loaded, no request leaves the browser or the Worker towards Meta, no `_fbp` / `_fbc` cookie is
written, and `/api/meta-events` answers 204 without reading what it was sent. This holds whatever settings are present.
`src/test/ads-switch-off.test.ts` proves each point and **fails while the constant is not `false`**, so switching on is a deliberate
change of two lines (the constant and the guard), merged and deployed like any other change.

With the switch on but a setting missing (no Pixel ID for the store, or no token), everything stays silent and nothing throws.

## 3. The settings to add (owner, later)

| Setting | What | Where |
|---|---|---|
| `VITE_META_PIXEL_ID` | the Pixel ID for all five stores (digits only) | **Public build setting.** Cloudflare dashboard → Workers & Pages → `yawmiyati-storefront-staging` → Settings → Build → Variables and secrets → Add (plain text). It is read when the site is built, so a new build is needed after adding it. |
| `VITE_META_PIXEL_ID_SA`, `_AE`, `_OM`, `_EG`, `_IQ` | optional: one store's own Pixel; it wins over the shared one for that store | same place |
| `META_CAPI_TOKEN` | the Conversions API access token | **Secret, never in the repository or in chat.** Cloudflare dashboard → the same Worker → Settings → Variables and Secrets → Add → type **Secret**. Or from a terminal: `npx wrangler secret put META_CAPI_TOKEN`. Not run by Claude. |
| `META_TEST_EVENT_CODE` | optional, only while testing (section 5) | the same Worker → Settings → Variables and Secrets (plain text). Remove it after testing. |

A Pixel ID is public (every page that uses it shows it). The token is read only by the Worker (`capiSettings(env)` in
`meta-capi.server.ts`); a test fails if its name appears in any file the browser can load or in the built browser files.

## 4. Privacy

- **Consent.** The prompt asks «هل توافق على تسجيل جلسة التصفّح ومشاركة أحداث التسوّق مع منصات الإعلان؟». Events go to Meta only
  after «أوافق». Before an answer, the current page's events wait in memory and are sent once if the visitor accepts; «أرفض» drops them.
  Without consent nothing reaches Meta from the browser or from the server (the server refuses an event that does not state consent).
- **Only our own pages.** The route accepts five event names, from the same origin, for a page of the named store, at most 4 KB,
  at most 90 events a minute per visitor address. The page address is sent without its query string.
- **Nothing stored, nothing personal logged.** The Worker keeps no event. A refusal by Meta logs the status number only.
- **Phone and name: built, locked.** Meta matches orders to people better with a hashed phone. The hashing is built to Meta's rules
  (SHA-256 of the phone as digits with the country code, of the lower-cased first and last name, of the country code) and the phone
  and name would travel only with a `Purchase`, only to our own server, which hashes them before anything leaves; never to the Pixel,
  never to PostHog. **It is locked off** by `ADS_HASHED_CONTACT=false` in the same file as the switch, because the consent prompt
  promises "shopping events" and "an anonymous id" and does not mention a phone number. To use it: first change the prompt's sentence
  and the privacy page (proposal in the session report), then set the lock to `true`. This is the owner's decision.

## 5. How to test after launch approval (Meta's Test Events)

1. Add `VITE_META_PIXEL_ID` and `META_CAPI_TOKEN` (section 3).
2. In Events Manager → the Pixel → **Test Events**, copy the test code (like `TEST12345`) and add it as `META_TEST_EVENT_CODE`.
3. Merge the two-line switch change (`ADS_LIVE=true` and the guard) and let it deploy.
4. Open a store, accept the consent prompt, open a product, add it, open the order screen. In Test Events each event should appear
   **twice, marked "Browser" and "Server", then "Deduplicated"**. A `Purchase` can be seen only with a real order (ordering on).
5. Remove `META_TEST_EVENT_CODE`. While it is set, server events are shown in Test Events only.

The route answers with a header `x-meta-capi`: `off`, `not-configured`, `sent`, `failed` or `limited`, which says what happened
without showing any data.

## 6. Delivered orders (designed and tested, not wired)

A cash-on-delivery store earns on delivered orders. `meta-order-status.ts` holds a tested function, `orderStatusEvent(change)`,
that turns a later status change into a **server-only** event that names the same order as the `Purchase` did:

| Status | Event | Event id |
|---|---|---|
| delivered | `OrderDelivered` | `delivered.<order number>` |
| refused | `OrderRefused` | `refused.<order number>` |
| returned | `OrderReturned` | `returned.<order number>` |
| placed, confirmed, shipped | nothing | |

Each carries `order_id` (the order number), value, currency, products and pieces, `action_source: "system_generated"`, and the
hashed phone as its only match key (no IP address, no cookie). The id is fixed per order and status, so the nightly read of the
order sites can see the same order every night and Meta still counts it once. Meta accepts events up to 7 days old; older ones are
not built. Ads Manager can then optimise for the custom conversion "OrderDelivered" instead of "Purchase".

Not done on purpose: no database table, no job and no route calls this function. Wiring it needs (a) the status names proven by a
first real order, (b) the hashed-phone decision of section 4, (c) a sender in the nightly loop (an Edge Function with its own copy
of the token as a Supabase secret).

## 7. Deliberately not built

- Anything switched on, any live check, any request to Meta.
- Ad landing pages or any visual change (a separate task).
- The catalogue upload in Commerce Manager, campaigns, budgets, audiences: the owner's, in Ads Manager.
- `Search` and other events: only the four the owner named, plus `PageView`, are sent.
- A browser test with the switch forced on: it would need a second build flag that could switch ads on outside the one switch.
  The flow is covered by unit tests with the switch mocked on.
- Durable rate limiting (a Cloudflare rate-limit rule or KV): the in-memory brake is per Worker instance. If the route is abused
  after launch, add a Cloudflare rate-limiting rule for `/api/meta-events`.
