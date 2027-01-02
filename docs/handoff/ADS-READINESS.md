# Ads readiness: Snapchat and Meta, Pixel and Conversions API (built, switched off)

Written 25 Dec 2026 (Meta in the morning, Snapchat added the same day). Status: **CI-PASSED on fixtures; nothing was sent to
Snapchat or Meta and nothing was checked live.** No launch before 15 January 2027; switching this on needs the owner's explicit yes.

Snapchat is the main ad channel, so it comes first below. Meta (Facebook and Instagram) works the same way next to it.

## 1. What is built

Each shopping event is sent to an ad platform twice, once from the visitor's browser (the platform's Pixel) and once from our
server (its Conversions API), with **one shared event id**, so the platform counts it once. When both channels are on, the same
id goes to all four places.

| When | Snapchat event | Meta event | Carries |
|---|---|---|---|
| every page | `PAGE_VIEW` | `PageView` | nothing else |
| a product page is opened | `VIEW_CONTENT` | `ViewContent` | the product, its shown price |
| a product or set is added | `ADD_CART` | `AddToCart` | the product, the shown total, pieces |
| the order screen is opened with products in it (once per opening) | `START_CHECKOUT` | `InitiateCheckout` | the products, the basket value, pieces |
| the order function accepted the order | `PURCHASE` | `Purchase` | the products, the order total, pieces, the order number |

- **Product ids** are product slugs, the same ids as the catalogue feeds (`/feeds/meta-<store>.xml`). Snap Pixel: `item_ids`;
  both Conversions APIs and the Meta Pixel: `content_ids` with `content_type: "product"`.
- **Value and currency** are the price the shopper was shown, in the store's currency (SAR, AED, EGP with 2 decimals; OMR with 3;
  IQD as whole dinars: the store keeps IQD with 3 minor digits, so 25000000 is sent as 25000). Snap Pixel: `price`; elsewhere
  `value`. Never a supplier cost or a profit.
- **A purchase** has the id `purchase.<order number>` (for example `purchase.SA-1000001`) on every side, and the order number
  travels with it (Snap Pixel `transaction_id`, Conversions APIs `order_id`). A reload, a second tab or a retry cannot count the
  order twice: the browser remembers the ids it sent per channel, and each platform drops a repeated id (Snap also matches on
  the order number).
- An owner test order never sends a purchase.
- **The server adds** the visitor's IP address and browser name. For Snapchat: the click id of the ad (`ScCid` in the address the
  ad opens, kept by the landing for up to 30 days) as `sc_click_id`, and the Snap Pixel's own first-party cookie `_scid` as
  `sc_cookie1` when the Pixel has written it. For Meta: its `_fbp` / `_fbc` cookies, or the click id from the address.

### How the parts fit (the shared spine)

```
page → track() in analytics.ts
     → consent "granted"? (else held in memory for this page, dropped on «أرفض»)
     → ads-dispatch.ts: waits for load + idle, makes ONE event id
         ├─ snap-events.ts → Snap Pixel (client_dedup_id = id)   and  POST /api/snap-events → Snap Conversions API (event_id = id)
         └─ meta-events.ts → Meta Pixel (eventID = id)           and  POST /api/meta-events → Meta Conversions API (event_id = id)
```

- `ads-event.ts` decides once what an event is (product ids, value, pieces, order number, the purchase id); a channel only renames it.
- `ads-route.server.ts` holds what both server routes share: same origin only, 4 KB, 90 events a minute per visitor address,
  consent stated, a page of that store, the purchase rules.
- **One route per channel**, on purpose: each checks only its own event names (the Snap route refuses a Meta event and the other
  way round), one platform being slow or down never delays the other, a channel that is not set up causes no request at all, and
  each answers with its own header (`x-snap-capi`, `x-meta-capi`). The price is two small requests per event when both are on.

Files (`src/lib/analytics/`): `ads-switch.ts` (the switch), `ads-channels.ts` (which channels are set up), `ads-event.ts`,
`ads-dispatch.ts`, `ads-route.server.ts`, `in-app-browser.ts`; Snapchat: `snap-settings.ts`, `snap-events.ts` (browser),
`snap-capi.server.ts` (route `POST /api/snap-events`), `snap-hash.ts`; Meta: `meta-settings.ts`, `meta-events.ts`,
`meta-capi.server.ts` (route `POST /api/meta-events`), `meta-hash.ts`, `meta-order-status.ts` (section 7).
Tests (`src/test/`): `ads-switch-off.test.ts`, `ads-dispatch.test.ts`, `snap-events.test.ts`, `snap-hashed-contact.test.ts`,
`meta-events.test.ts`, `meta-hashed-contact.test.ts`.

### In-app browsers (Snapchat, Instagram, Facebook)

Ad traffic opens inside the app's own browser. What was done for it:

- **Nothing blocks the first paint.** No Pixel is written into the page's head. An event waits until the page has loaded and the
  browser is idle (at most 2 s after load; iPhone web views have no idle signal, there it is the first moment after load), then the
  Pixel script is added `async`. If the visitor leaves earlier, what waits is sent at that moment.
- **No third-party cookie is needed.** Our server gets the events from our own address; the Snap click id travels through our own
  storage and server.
- **Not `sendBeacon` alone.** When it is missing, refuses or throws, the same event goes with `fetch` and `keepalive`.
- **Old web views** without `crypto.randomUUID` still get a proper event id.
- `inAppBrowser(userAgent)` names the Snapchat, Instagram or Facebook in-app browser. It is an analytics label only
  (`in_app_browser` on PostHog events): the shopper gets the same page whatever it says.

## 2. The one switch

`src/lib/analytics/ads-switch.ts`:

```ts
export const ADS_LIVE=false as boolean;
```

One switch for both channels; there is no Snapchat switch and no Meta switch. While it is `false`: no Snap or Meta script is
loaded, no request leaves the browser or the Worker towards either, no `_scid`, `_fbp` or `_fbc` cookie is written, and
`/api/snap-events` and `/api/meta-events` answer 204 without reading what they were sent. This holds whatever settings are present.
`src/test/ads-switch-off.test.ts` proves each point for both channels and **fails while the constant is not `false`**, so switching
on is a deliberate change of two lines (the constant and the guard), merged and deployed like any other change.

With the switch on, **a channel is active only when its own settings exist**:

| Settings present | What runs |
|---|---|
| Snap Pixel ID + `SNAP_CAPI_TOKEN` only | Snapchat alone |
| Meta Pixel ID + `META_CAPI_TOKEN` only | Meta alone |
| both | both, with one event id |
| a Pixel ID without its token | that channel's browser Pixel only; its server route answers `not-configured` |
| none | nothing, and no consent prompt for ads |

A setting that is missing or malformed never throws: that channel stays silent.

## 3. The settings to add (owner, later)

### Snapchat (main channel)

| Setting | What | Where |
|---|---|---|
| `VITE_SNAP_PIXEL_ID` | the Snap Pixel ID for all five stores. It looks like `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` (Snapchat Ads Manager → Events Manager → the Pixel). | **Public build setting.** Cloudflare dashboard → Workers & Pages → `yawmiyati-storefront-staging` → Settings → Build → Variables and secrets → Add (plain text). It is read when the site is built, so a new build is needed after adding it. |
| `VITE_SNAP_PIXEL_ID_SA`, `_AE`, `_OM`, `_EG`, `_IQ` | optional: one store's own Snap Pixel; it wins over the shared one for that store | same place |
| `SNAP_CAPI_TOKEN` | the Conversions API token (Snapchat Ads Manager → Business details → Conversions API tokens → generate; the menu's wording may differ) | **Secret, never in the repository or in chat.** Cloudflare dashboard → the same Worker → Settings → Variables and Secrets → Add → type **Secret**. Or from a terminal: `npx wrangler secret put SNAP_CAPI_TOKEN`. Not run by Claude. |
| `SNAP_TEST_EVENT_CODE` | optional, only while testing (section 5): any short word, letters and digits | the same Worker → Settings → Variables and Secrets (plain text). Remove it after testing. |

### Meta

| Setting | What | Where |
|---|---|---|
| `VITE_META_PIXEL_ID` | the Pixel ID for all five stores (digits only) | public build setting, same place as the Snap Pixel ID |
| `VITE_META_PIXEL_ID_SA`, `_AE`, `_OM`, `_EG`, `_IQ` | optional: one store's own Pixel | same place |
| `META_CAPI_TOKEN` | the Conversions API access token | **Secret**, same place as `SNAP_CAPI_TOKEN`. Or `npx wrangler secret put META_CAPI_TOKEN`. |
| `META_TEST_EVENT_CODE` | optional, only while testing (section 5) | plain text on the Worker. Remove it after testing. |

A Pixel ID is public (every page that uses it shows it). The tokens are read only by the Worker (`snapCapiSettings(env)`,
`capiSettings(env)`); a test fails if either token's name appears in any file the browser can load or in the built browser files.

## 4. Privacy

- **Consent.** (Words changed 28 Dec 2026, `TRACKING.md`.) The prompt asks «هل توافق على مشاركة أحداث التسوّق مع أدوات القياس ومنصات الإعلان؟» ("ad platforms": it
  covers Snapchat, TikTok and Meta alike). Events go to a platform only after «أوافق». Before an answer, the
  current page's events wait in memory and are sent once if the visitor accepts; «أرفض» drops them. Without consent nothing reaches
  a platform from the browser or from the server (each server route refuses an event that does not state consent), and no Pixel
  cookie exists.
- **Only our own pages.** Each route accepts five event names, from the same origin, for a page of the named store, at most 4 KB,
  at most 90 events a minute per visitor address. The page address is sent without its query string.
- **Nothing stored, nothing personal logged.** The Worker keeps no event. A refusal by a platform logs the status number only.
  Snap takes its token inside the request address, so that address is never logged either.
- **Nothing about a person goes to a Pixel.** The Snap Pixel is started with the Pixel ID alone (no e-mail, no phone).
- **Phone: hashed only, at purchase (owner's yes, 26 Dec 2026: "Hashed phone to ad platforms at purchase: yes, hashed only, and
  say so on the privacy page").** `ADS_HASHED_CONTACT=true` in `ads-switch.ts`; `ADS_LIVE` is still `false`, so nothing is sent
  today. With ads on, exactly this happens and nothing more:
  1. only with a `PURCHASE` / `Purchase` (an order the order function accepted), and only for a shopper who answered «أوافق»
     (the browser sends no ad event without consent, and each server route refuses an event that does not state it);
  2. the browser posts the phone typed in the order form to our own route (`/api/snap-events`, `/api/meta-events`), never to a
     Pixel, PostHog or storage. The name of the order form is dropped in the browser and never reaches the route;
  3. the Worker normalises the phone (digits with the country code, no leading zero) and sends its SHA-256 hash as `ph` to the
     Conversions API of each active channel. The number itself never leaves our server and is never logged;
  4. no name, address, e-mail or country is hashed or sent: that code was removed (`fn`, `ln`, `country` for Meta, `em` for
     Snap), and a crafted request that carries them is ignored (`meta-hashed-contact.test.ts`, `snap-hashed-contact.test.ts`).
  The privacy page says so in all five stores (`pages.privacyGroups`, «رقم الهاتف وقياس الإعلانات»):
  «عندما نعلن عن المتجر على سناب شات أو ميتا (فيسبوك وإنستغرام)، نشارك مع المنصة عند إرسال طلبك رمزًا مشفّرًا لرقم هاتفك لا يمكن
  معرفة الرقم منه، لقياس نتائج الإعلان. لا نشارك الرقم نفسه ولا الاسم ولا العنوان. ولا يحدث ذلك إلا بعد موافقتك على مشاركة أحداث
  التسوّق مع منصات الإعلان، ويمكنك الرفض.» It begins «عندما نعلن», so it is true today (no ads) and after switch-on.
  The consent prompt's own line names the coded phone number too (`chrome.consentOptional`).

## 5. How to test after launch approval

### Snapchat

1. Add `VITE_SNAP_PIXEL_ID` and `SNAP_CAPI_TOKEN` (section 3) and, for the test, `SNAP_TEST_EVENT_CODE` (for example `ymtest1`).
2. Merge the two-line switch change (`ADS_LIVE=true` and the guard) and let it deploy.
3. Open a store **from a phone, inside Snapchat if possible** (send yourself the store link in a chat and tap it), accept the
   consent prompt, open a product, add it, open the order screen.
4. In Snapchat Ads Manager → Events Manager → the Pixel → **Test Events** (enter the same test code): each event should appear
   from the browser (Pixel) and from the server (Conversions API), and be shown as de-duplicated, with the same event id. Snap's
   **Pixel Helper** extension for desktop Chrome shows the browser half: `PAGE_VIEW`, `VIEW_CONTENT`, `ADD_CART`,
   `START_CHECKOUT`, each with `client_dedup_id`.
5. In Events Manager → the Pixel's overview, after some hours: what Snap reports about matching, and that events are not doubled.
   A `PURCHASE` can be seen only with a real order (ordering on).
6. Remove `SNAP_TEST_EVENT_CODE`. While it is set, server events are test events only and do not count for campaigns.

The route answers with a header `x-snap-capi`: `off`, `not-configured`, `sent`, `failed` or `limited`, which says what happened
without showing any data (browser developer tools → Network → `snap-events`).

### Meta

1. Add `VITE_META_PIXEL_ID` and `META_CAPI_TOKEN` (section 3).
2. In Events Manager → the Pixel → **Test Events**, copy the test code (like `TEST12345`) and add it as `META_TEST_EVENT_CODE`.
3. With the switch on, do the same walk. In Test Events each event should appear **twice, marked "Browser" and "Server", then
   "Deduplicated"**.
4. Remove `META_TEST_EVENT_CODE`. While it is set, server events are shown in Test Events only.

The route answers with a header `x-meta-capi` with the same five words.

## 6. To verify before switching on

The Snapchat half was built from Snap's public documentation as read on 25 Dec 2026 (Conversions API: "Using the API",
"Parameters", "Deduplication") and from the standard Pixel snippet. **Nothing was sent to Snap.** Each line below is an assumption
until the first test event confirms it:

| # | Assumption | In the code | How to confirm |
|---|---|---|---|
| 1 | The Conversions API address is `https://tr.snapchat.com/v3/<Pixel ID>/events?access_token=<token>`, `POST`, JSON `{"data":[event]}` | `snap-capi.server.ts` | header `x-snap-capi: sent` and the event in Test Events |
| 2 | The token is accepted as the `access_token` address parameter (documented), and is the long-lived "Conversions API token" | same | same |
| 3 | Event names `PAGE_VIEW`, `VIEW_CONTENT`, `ADD_CART`, `START_CHECKOUT`, `PURCHASE` on both sides (documented) | `snap-events.ts`, `snap-capi.server.ts` | Test Events |
| 4 | De-duplication: the server's top-level `event_id` equals the Pixel's `client_dedup_id`, same event name, same Pixel, within 48 hours; for a purchase also `order_id` = Pixel `transaction_id` (documented) | `ads-dispatch.ts` | Test Events shows one event, not two |
| 5 | `action_source: "WEB"`, `event_time` in seconds, `event_source_url` with `https://` (documented; the examples use seconds) | `snapCapiPayload` | no warning in Test Events |
| 6 | `user_data`: `client_ip_address`, `client_user_agent`, `sc_click_id` (the `ScCid` value), `sc_cookie1` (the `_scid` cookie), unhashed; `ph` as a list of SHA-256 hashes (documented; `em` is not sent since 26 Dec 2026) | same, `snap-hash.ts` | event match quality in Events Manager |
| 7 | `custom_data`: `content_ids` (list), `content_type: "product"`, `value` as a number, `currency`, `num_items` **as text** (the parameter list says text; one example shows `value` as text too), `order_id` | same | no field warning; value and currency shown right for each store, IQD as whole dinars |
| 8 | Test mode is `test_event_code` at the top of the request, next to `data` (documented) | same | events appear under Test Events only |
| 9 | The Pixel script is `https://sc-static.net/scevent.min.js`, started with `snaptr("init", id)` and sent with `snaptr("track", name, {...})`; parameters `price`, `currency`, `item_ids` (list), `number_items`, `transaction_id`, `client_dedup_id`. **The Pixel page of Snap's documentation could not be opened (404); this is from the standard snippet and Snap's help pages.** | `snap-events.ts` | Pixel Helper shows the event and its parameters |
| 10 | The Pixel writes `_scid` as a first-party cookie, 8 to 100 letters, digits, `.`, `_`, `-` | `snap-capi.server.ts` | `sc_cookie1` present on server events after the first page |
| 11 | A Snap Pixel ID is a UUID with dashes | `snap-settings.ts` | the ID from Events Manager is accepted (else the channel stays silent: tell Claude) |
| 12 | `snaptr("track")` has no "this Pixel only" form, so one page load starts ONE Snap Pixel. Only matters with per-store Pixel IDs: a shopper who changes country without a reload gets server events for the second store, no browser Pixel events | `snap-events.ts` | not needed with one shared Pixel |
| 13 | A failed request answers with a non-2xx status (we report `failed` and log the number only). If Snap answers 200 with `"status":"INVALID"`, the header would say `sent` | `handleSnapEvents` | compare the header with Test Events on the first test |
| 14 | In the Snapchat in-app browser the address the ad opens carries `ScCid` and the consent prompt can be answered | whole flow | the walk of section 5 inside Snapchat |

Also to check then, for both channels: the catalogue's product ids equal the event ids (slugs); the country's own in-app browser
(Snapchat on iPhone and on Android) shows events from both browser and server.

## 7. Delivered orders (designed and tested, not wired)

**Since 2 January 2027 `_shared/ads/sales-back.ts` does this from the database instead: confirmed, delivered and refused, with the ad's click number and no phone (`SESSION-M11.md`, section 6). The text below is the older design.**

A cash-on-delivery store earns on delivered orders. `meta-order-status.ts` holds a tested function, `orderStatusEvent(change)`,
that turns a later status change into a **server-only** event that names the same order as the `Purchase` did:

| Status | Event | Event id |
|---|---|---|
| delivered | `OrderDelivered` | `delivered.<order number>` |
| refused | `OrderRefused` | `refused.<order number>` |
| returned | `OrderReturned` | `returned.<order number>` |
| placed, confirmed, shipped | nothing | |

Each carries `order_id` (the order number), value, currency, products and pieces, `action_source: "system_generated"`, and the
hashed phone as its only match key (since 26 Dec 2026 the function hashes nothing else) (no IP address, no cookie). The id is fixed per order and status, so the nightly read of the
order sites can see the same order every night and Meta still counts it once. Meta accepts events up to 7 days old; older ones are
not built. Ads Manager can then optimise for the custom conversion "OrderDelivered" instead of "Purchase".

Not done on purpose: no database table, no job and no route calls this function. Wiring it needs (a) the status names proven by a
first real order, (b) the hashed-phone decision of section 4, (c) a sender in the nightly loop (an Edge Function with its own copy
of the token as a Supabase secret).

A Snapchat twin of this function is not built yet (section 8): Snap's Conversions API takes custom events only under fixed names
(`CUSTOM_EVENT_1` … `CUSTOM_EVENT_5`), so the mapping is a decision for the week before launch.

## 8. Deliberately not built

- Anything switched on, any live check, any request to Snapchat or Meta.
- A second switch per channel: a channel is chosen by adding or leaving out its settings.
- Delivered / refused / returned events for Snapchat (section 7 is Meta's design only).
- Sending the name or the country to Snap, hashed: the phone is the match key that counts, and the exact shape of those fields
  is not shown in Snap's examples.
- Snap's Pixel "advanced matching" (e-mail or phone given to the Pixel in the browser): nothing about a person goes to a Pixel.
- A Snapchat catalogue feed of its own. The event ids already equal the ids in the existing feeds; whether Snap's catalogue
  accepts that feed format as it is was not checked.
- The catalogue upload, campaigns, budgets, audiences: the owner's, in each Ads Manager.
- `SEARCH`, `ADD_TO_WISHLIST` and other events: only the four the owner named, plus the page view, are sent.
- A browser test with the switch forced on: it would need a second build flag that could switch ads on outside the one switch.
  The flow is covered by unit tests with the switch mocked on.
- Durable rate limiting (a Cloudflare rate-limit rule or KV): the in-memory brake is per Worker instance and per channel. If a
  route is abused after launch, add a Cloudflare rate-limiting rule for `/api/snap-events` and `/api/meta-events`.
- Ad landing pages or any visual change (a separate task).
