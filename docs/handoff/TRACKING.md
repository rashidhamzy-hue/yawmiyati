# Tracking: every event, every link, every platform (28 Dec 2026)

Status: **DATABASE-TESTED and tested on made-up answers. Nothing is deployed, no migration is applied, every switch is off.** No platform
account has received or answered anything from this code yet. Branch `claude/peaceful-bell-ifefvr`, made from pull request 833.

Our own orders are the truth. A platform's figure only ever stands beside them.

**Decided (owner, 30 Dec 2026, session 33):** the product lists for TikTok and Snapchat stay as they are. The first ads do not need them.

## 1. What is switched where

`/admin` → Settings → **Tracking**: eight switches in the table `tracking_switches`, all off after the migration.

| Switch | Key | What it starts | Also needed |
|---|---|---|---|
| Where each order came from | `order_source` | first and last source, click ids and the consent answer in the order | nothing. **Switch it on before the first visitor: what is not kept that day cannot be found later** |
| Table by country and source | `source_report` | the table on the Analytics page | best together with `order_source` |
| Google Analytics | `ga4` | the five events to Google Analytics 4 | `VITE_GA4_ID` |
| TikTok | `tiktok` | the five events to TikTok | `ADS_LIVE`, `VITE_TIKTOK_PIXEL_ID`, `TIKTOK_EVENTS_TOKEN` |
| Product list for Google / Snapchat / TikTok | `feed_google`, `feed_snapchat`, `feed_tiktok` | the feed address answers | nothing |
| Daily check of the platforms | `reconcile` | the daily comparison | `order_source` on; a connected platform |

`ADS_LIVE` (`src/lib/analytics/ads-switch.ts`, still `false`) stays the one switch over Snapchat, Meta **and TikTok**. It is a code change plus its
guard `ads-switch-off.test.ts`. Google Analytics is not an ad platform and does not depend on it. A switch that cannot be read never counts as on.
The Worker and the browser keep the answer for a short time, so a change can take about ten minutes to reach an open page.

## 2. The five events

| When | PostHog (our own) | Snapchat | Meta | TikTok | Google Analytics 4 |
|---|---|---|---|---|---|
| every page | `$pageview` | `PAGE_VIEW` | `PageView` | `Pageview` | `page_view` |
| a product page opens | `product_viewed` | `VIEW_CONTENT` | `ViewContent` | `ViewContent` | `view_item` |
| a product or set is added | `add_to_cart` | `ADD_CART` | `AddToCart` | `AddToCart` | `add_to_cart` |
| the order form opens with products | `checkout_viewed` | `START_CHECKOUT` | `InitiateCheckout` | `InitiateCheckout` | `begin_checkout` |
| the order is accepted | `order_submitted` | `PURCHASE` | `Purchase` | `Purchase` | `purchase` |

`checkout_started` (PostHog only) is the first letter typed in the form. The owner's table and the funnels call that "order form started".

### Parameters

| Parameter | Snapchat, Meta | TikTok | Google Analytics 4 |
|---|---|---|---|
| shared event id | as in `ADS-READINESS.md` | `event_id` in the Pixel and on the server | `event_id` (information only) |
| product ids (the slug) | `item_ids` / `content_ids` | `contents[].content_id`, `content_type: product` | `items[].item_id` |
| pieces | yes | `contents[].quantity`, one product only | `items[].quantity`, one product only |
| value and currency | the price the shopper saw, store currency | the same | the same; **Iraq in US dollars** (Google has no Iraqi dinar), at the store's fixed rate of 1,310 |
| order number | purchase only | `order_id` | `transaction_id` |
| ad click id | `ScCid` / `fbclid` | `user.ttclid`, server only | Google reads `gclid`, `gbraid`, `wbraid` from the address |
| phone | purchase only, SHA-256, server only | `user.phone`, the same, with the leading `+` | never |
| visitor's address and browser name | server only | `user.ip`, `user.user_agent`, and its own cookie `_ttp` | Google's own script |
| page address | without what follows `?` | without what follows `?` | only `utm_*` and Google's click ids; an order page is `/sa/order`, without the number |
| country store | separate per Pixel, if set | the same | `store` |

Never sent anywhere: name, address, e-mail, the phone itself, a supplier cost, a profit.

A purchase's id is `purchase.<order number>` on every platform. Other events get one new id, shared by the browser and the server.

### Consent
- Before an answer nothing goes to Snapchat, Meta, TikTok or Google; not even our own switches are asked for. The page's events wait in memory. "Yes" sends
  them once. "No" drops them, with the phone and the ad's click id. If the visitor goes to another page without answering, that page's waiting events are gone.
- PostHog works before an answer without a cookie, as before. Session recording is now off in the code for everybody, and the consent text no longer mentions it.
- Google runs in consent mode: everything denied first, then measuring alone allowed. The three advertising permissions stay denied.
- The consent prompt and the privacy page now name measuring tools, Google and TikTok (`chrome-copy.ts`, `page-copy.ts`).

### Once per platform
- Reload, second tab, retry of an **order**: the browser remembers the order per platform, and the platform drops a repeated id.
- A reloaded **page** is a new page view and a new product view, on every platform. That is how each of them counts.
- Google has no server half here. A purchase it has not confirmed is tried again on the visitor's next page, under the same order number.
- An owner test order is never reported.
- A visitor who leaves before PostHog has started (six seconds, or the first tap) used to be lost. The waiting events now leave in one last message.

## 3. Links

As `_shared/ads/links.ts` makes them. Lower case, letters, digits and hyphens.

| Parameter | An ad | A free post |
|---|---|---|
| `utm_source` | `snapchat`, `meta`, `tiktok` | `instagram`, `facebook`, `snapchat`, `tiktok` |
| `utm_medium` | `paid` | `organic` (never `social`: that is read as an ad) |
| `utm_campaign` | video, platform, day: `16772-sa-ad-a-v1-snapchat-28dec26` | `posts-2026-12` |
| `utm_content` | the video: `16772-sa-ad-a-v1` | the video |

A Google ad, when there is one, uses `utm_source=google&utm_medium=paid` and the same campaign and content names. Click ids read from the address: `ScCid`, `ttclid`,
`fbclid`, `gclid`, `gbraid`, `wbraid`. Each platform's newest one is kept for 30 days by itself.

## 4. What an order keeps

`store_orders.source`, cleaned by the order function and again by the database (`order_source_keep`).

| | Before | Now, with `order_source` on |
|---|---|---|
| last source, medium, campaign, content, which platform's ad | kept | kept |
| first source | the name only | also medium, campaign, content |
| click ids | thrown away | `click_ids`, up to 500 characters each, known names only |
| consent answer | not kept | `consent`: granted, denied or unknown |

The way: `attribution.ts` reads the landing address, `order-client.ts` sends both touches with the order, `_shared/order/submit.ts` checks them,
`order_begin` stores them. The order site (WooCommerce) gets the source names as before and **no click id**. After a refusal the click id is
forgotten; that an ad on that platform was clicked stays, for our own count.

## 5. Feeds

`https://yawmiyati.shop/feeds/<google|snapchat|tiktok|meta>-<sa|ae|om|eg|iq>.xml`. One source for all four, so they cannot differ. Only products on
sale and in stock, with their own picture, at the price the shopper sees, plus delivery. Sets are in while every product in them is on sale. Off = 404. Prices or
switches that cannot be read = 503 and "try again", never an empty list.

- The id is the product's slug, shortened when it is over 50 characters (`feed-id.ts`; 41 were, and Google refuses them), exactly as in the events. `tracking-feeds.test.ts` compares both for every platform and store.
- **Checked against each platform's public rules on 30 Dec 2026** and repaired: each platform's own word for "in stock"; delivery as one line for Meta and TikTok; TikTok's `sku_id`; the sale's dates to the minute;
  Google's category number; "no identifier" only where no maker is named; sets described by what is in them; at most ten kinds for Snapchat. Meta and TikTok take only JPEG and PNG, and the supplier's pictures are
  WebP: those two get `/media/j/<id>.jpg`, the same picture converted once and kept in R2.
- **Would still be refused, and is not a repair for the code**: TikTok requires a brand and Snapchat a brand, GTIN or MPN on every product, and no product has a confirmed one (`brand_verified`): the owner decides.
  Google needs a page where the order can be placed: keep its feed off until ordering and indexing are on. Google has no Iraq, TikTok names no Iraqi dinar. From 31 January 2027 Google wants 500 px on each side.
- **Needs the database**: a description that is not the title (the catalogue's answer has no page text), more pictures per product, `brand_verified`.
- **Changed**: Google's id was `sa-<slug>`. No product had been submitted there, so nothing is lost. The Meta feed now also holds the sets.
- The stores are `noindex` until launch. Google may refuse products on such pages until indexing is on.

## 6. Daily comparison

The cron job `yawmiyati-reconcile` runs at 06:38 UTC (09:38 in Riyadh) and looks at the last days again. It compares each platform's count with **our orders whose customer said
yes**, because the others are never sent. More than 10% apart, in either direction: one Telegram line per platform and day, once.

| Platform | Where its count comes from |
|---|---|
| Meta | read by itself: server purchases of the Pixel. Secrets `META_ADS_TOKEN` and `META_PIXEL` (Supabase, the ones the ads clock uses) |
| Google Analytics | read by itself, order by order. Secrets `GA4_PROPERTY_ID`, `GA4_CLIENT_EMAIL`, `GA4_PRIVATE_KEY` |
| Snapchat | it only gives programs the purchases it credits to its ads, not those it received. The owner types the figure from Events Manager (Analytics → What the platforms counted) |
| TikTok | no confirmed way to read it was found. The owner types the figure |

## 7. The owner's table

Analytics → **By country and source**: visitors, product views, order forms started, orders placed, confirmed, delivered, ad cost, cost per visitor, per placed order, per delivered
order, sales, profit after ads. In US dollars. Every empty cell has its reason under the row.

- Visitors, views and forms come from PostHog. Everything about orders comes from `store_orders` and the Taager status, for orders **placed** in the period, so recent days still grow.
- Sales is what customers paid for delivered orders. Profit is after refused parcels and ads.
- Ad cost is what is typed or read under Ads. Ads and free visits from one platform are two rows.
- One person who came from two places counts once in each.

## 8. PostHog

Dashboard [Yawmiyati: from product to order](https://us.posthog.com/project/769490/dashboard/2569771): product viewed, order form started, order placed, last 30 days, 14 days to finish, test
visits left out. Funnels: Saudi Arabia `YQqdMOW4`, UAE `rAOmkdwb`, Oman `pbBkn3nj`, Egypt `5l5HD0gq`, Iraq `rnd0hd42`. Session recording is off in the project and in the code.

## 9. Names of settings and secrets (values are never in this repository)

| Name | Where | Secret |
|---|---|---|
| `VITE_TIKTOK_PIXEL_ID` (or `_SA`, `_AE`, `_OM`, `_EG`, `_IQ`), `VITE_GA4_ID` | Cloudflare, **build** variables of the storefront | no |
| `TIKTOK_EVENTS_TOKEN` | Cloudflare, Worker secret | yes |
| `TIKTOK_TEST_EVENT_CODE` | Cloudflare, Worker secret, only while testing, then delete it | yes |
| `GA4_PROPERTY_ID`, `GA4_CLIENT_EMAIL`, `GA4_PRIVATE_KEY` | Supabase, Edge Function secrets | the key is |

Snapchat's and Meta's own are in `ADS-READINESS.md`.

## 10. What the owner must do

**Google Search Console, by DNS** (wait with asking Google to index until launch)
1. Open search.google.com/search-console, **Add property**, choose **Domain**, type `yawmiyati.shop`, Continue.
2. Copy the text that starts with `google-site-verification=`.
3. In the place that manages the DNS of `yawmiyati.shop` (Cloudflare → the domain → DNS → Records): **Add record**, Type **TXT**, Name `@`, Content = the text, Save. Change nothing else.
4. Back in Search Console: **Verify**. It can take minutes, sometimes two or three days. Never delete the record.

**Bing** (after Google)
1. Open bing.com/webmasters, sign in, **Import from Google Search Console**, allow, choose `yawmiyati.shop`, Import. Nothing more is needed.
2. Without the import: add the site, choose **CNAME**, and add in DNS Type **CNAME**, Name = the long code Bing shows, Target `verify.bing.com`, proxy **off** (grey cloud).

A DNS change needs the owner's yes; Claude makes none by itself. Sources: [Google](https://support.google.com/webmasters/answer/9008080),
[Bing](https://blogs.bing.com/webmaster/september-2019/Import-sites-from-Search-Console-to-Bing-Webmaster-Tools).

**Google Analytics**: analytics.google.com → Admin → Create property (time zone Riyadh, currency US dollar) → Web stream `https://yawmiyati.shop` → copy the ID that starts with `G-`. In the
stream's **Enhanced measurement**, open the gear and switch **"Page changes based on browser history events" off**, or pages count twice. For the daily check: Google Cloud → a service account
with the **Google Analytics Data API** on → its e-mail as **Viewer** in the property → its key into the three Supabase secrets.

**TikTok**: ads.tiktok.com → Tools → Events → Web events → create a Pixel, manual setup with Events API → copy the Pixel ID and generate the access token.

**Order of switching on**: 1. `order_source` and `source_report` right after the migrations and deploys. 2. `ga4`. 3. The feeds, when the catalogue is set up. 4. `ADS_LIVE` and `tiktok` with the launch
decision. 5. `reconcile` last.

## 11. For the merge session

1. Pull request 833 first; this branch contains it.
2. Apply, in this order, with Staging SQL: `20270106090000_tracking_settings`, `20270106091000_tracking_reconcile`, `20270106092000_source_report`. They need the migrations of 833. The first replaces
   `order_begin`: run `cod-orders`, `order-safety` and `tracking` after it.
3. Then deploy by hand "Deploy owner pages function" and "Deploy ads function". `yawmiyati-order` changed too; "Deploy Yawmiyati Brain" deploys it: check that it ran.
4. Then the storefront. After it: live QA and one look at the consent prompt, whose words changed.
5. `.github/workflows/commerce-checks.yml`, job `database`, "Rollback-only SQL tests": add `tracking` after `taager-bundle-stock` in the list.
6. `CLAUDE.md`, section 2, new row:
   `| Tracking: TikTok, Google Analytics, three product feeds, order source, daily check, table by source | Built, OFF, eight switches in Settings → Tracking (TikTok also needs ADS_LIVE). docs/handoff/TRACKING.md |`
7. `CLAUDE.md`, section 4, new row:
   `| Tracking (28 Dec 2026): events, links, feeds, order source, daily check | src/lib/analytics/, OwnerTracking.tsx, OwnerSources.tsx, _shared/ads/reconcile.ts, _shared/owner/sources.ts, migrations 20270106090000-092000; tests tracking-once, tracking-feeds, tiktok-events, ga4-events, reconcile, owner-sources and docs/tracking-test.sql; docs/handoff/TRACKING.md |`
8. `CLAUDE.md`, section 3, one rule: `- A feed's product id is the slug, the same id every event sends (tracking-feeds.test.ts). Session recording stays off.`

## 12. What was tested, what is not proven

Tested (28 Dec 2026): unit tests with pretend platforms (once per platform on reload, second tab and retry; nothing before consent; nothing for a test order; a refusal drops what was held), the three
migrations and an order through the real database functions in a throw-away database, the owner pages in a real browser at 1280 and 390 px with made-up figures.

Not proven:
- That TikTok accepts our events. Its public pages do not confirm the success code `0`, the header name or the currencies OMR, EGP and IQD. One test event with `TIKTOK_TEST_EVENT_CODE` shows it.
- That Google shows the five events: check with its DebugView. That Meta's and Google's counts arrive in the shape we expect.
- That any platform accepts a feed: upload one and read its report.
- Google Analytics misses visitors who block its script. That is normal and one reason its count may differ.
- The last message of a visitor who leaves at once: PostHog's live page has not been seen receiving one.
