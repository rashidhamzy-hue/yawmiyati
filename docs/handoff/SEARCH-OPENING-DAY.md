# The day the store opens to search engines (written 1 Jan 2027, session M9)

Everything below waits for the owner's word. Until then every page says `noindex`, `robots.txt` closes everything, and nothing was sent to Google or Bing.

## 1. Before you start (a session does this, after your yes)

1. `INDEXING_LIVE` in `src/lib/seo/indexing-switch.ts` becomes `true`, with its guard tests, and is deployed.
2. The session opens `https://souqhana.com/robots.txt` and sees `Allow: /`, the names of the search engines and assistants, and the closed pages
   (`/admin`, cart, order form, order pages, search).
3. `LIVE=1 BASE=https://souqhana.com PAGES=25 node scripts/search-check.mjs` shows no problem (the script expects the store to be closed: that one line changes with the switch).
4. Good order: open ordering first, then indexing. Google refuses free product listings of a shop where nobody can order.

## 2. Google Search Console (about 10 minutes, then waiting)

1. Open `https://search.google.com/search-console` and sign in with the Google account that should own the store's figures.
2. Top left, press the property list → **Add property**.
3. Choose **Domain** (the left box), write `souqhana.com`, press **Continue**.
4. Google shows a line that starts with `google-site-verification=`. Press **Copy**.
5. In a second tab open `https://dash.cloudflare.com` → `souqhana.com` → **DNS** → **Records** → **Add record**: Type **TXT**, Name `@`, Content: paste the line, **Save**. Change no other record.
6. Back in Search Console press **Verify**. If it says "not found", wait 10 minutes and press again.
7. Left menu → **Sitemaps** → write `https://souqhana.com/sitemap.xml` → **Submit**. It names five files, one per store. Within a day it should say "Success".
8. Top bar: paste `https://souqhana.com/sa` → Enter → **Request indexing**. The same for `/ae`, `/om`, `/eg`, `/iq`. Nothing else by hand: the sitemap brings the rest.
9. After a week look at **Pages** (how many are in Google, and the reasons for those that are not) and at **Merchant listings** and **Breadcrumbs** under "Shopping" and "Enhancements". Send a session a picture of anything red.

The old address: in Search Console add `yawmiyati.shop` as a second Domain property in the same way, then in that property **Settings → Change of address** → choose `souqhana.com`.
Do it only if Google ever showed pages of the old address; it was never open to search engines, so most likely there is nothing to move.

## 3. Bing (also feeds Copilot and, in part, other assistants; about 3 minutes)

1. Open `https://www.bing.com/webmasters` and sign in.
2. Choose **Import from Google Search Console** → **Import** → allow → tick `souqhana.com` → **Import**. Nothing has to be added to the DNS.
3. Left menu → **Sitemaps**: `https://souqhana.com/sitemap.xml` should be there. If not: **Submit sitemap**, paste it.
4. **URL Inspection**: paste `https://souqhana.com/sa` → **Request indexing**. The same for the four other stores.

## 4. AI assistants

Nothing to register. `robots.txt` names the crawlers that answer people's questions (ChatGPT, Claude, Perplexity, DuckDuckGo, Mistral, Meta, Amazon) and
`https://souqhana.com/llms.txt` tells them the story, the five stores, how to order, delivery and returns. Crawlers that only collect text to train models
(GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, meta-externalagent, Amazonbot) are not named, so the general rule lets them in. **If you do not want that, say so**: it is one line each.
In Cloudflare look at **Security → Bots** (or **AI Crawl Control**) that no "Block AI bots" switch is on: it would stop them before they reach our file.

## 5. Google free product listings (only when ordering is open)

1. `/admin` → Settings → Tracking → "Product list for Google" on.
2. `https://merchants.google.com` → new account → country **Saudi Arabia**, website `souqhana.com` (Search Console has already proven it is yours).
3. **Products → Data sources → Add product source → from a file** → `https://souqhana.com/feeds/google-sa.xml`, language Arabic, currency SAR, daily.
4. **Shipping and returns**: type the store's delivery fee and the 7 days of the returns page.
5. The same for the UAE, Oman and Egypt, each with its own file. **Iraq is not in Google's list of countries** (read 1 Jan 2027).

Google's pages do not say whether a shop that takes cash only is accepted. Start with Saudi Arabia alone and read the answer before adding the others.
From 31 January 2027 Google refuses pictures under 500 x 500 px.
