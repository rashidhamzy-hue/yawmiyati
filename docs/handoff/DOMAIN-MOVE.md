# Moving the store to another domain (prepared 30 December 2026, OFF)

No new domain is chosen here. **Everything is off** behind one line, `move` in `supabase/functions/_shared/brand.ts`:

```ts
move: { to: "", stage: "off" }        // today: no request, page or script is different
move: { to: "NEW", stage: "answers" } // step 1: the store also opens on NEW; the old address stays the real one, NEW is not indexed
move: { to: "NEW", stage: "moved" }   // step 2: NEW is the address everywhere; every old page answers 301 to the same page there
```

`domain` keeps the old address during the whole move. After each change of the line: `bun scripts/check-brand.ts --write`, then a pull request.
**Done on 31 Dec 2026**: `yawmiyati.shop` → `souqhana.com`, step 1 and step 2 the same day (`SESSION-37.md`). The addresses the order function and the message form accept are
written by the workflow "Allowed origins (both domains)". Live proof: `node scripts/live-name-check.mjs`.

Changing the **name** is another thing (`BRAND-RENAME.md`); do it in the same pull request as step 2 or on another day, never between the two.

## What happens by itself

- One step, one redirect: `old/sa/p/x?a=1` → `new/sa/p/x?a=1`, also from `www.old`. Order-status links, ad links, `/admin`, sitemaps, feeds and picture addresses too.
- Canonical addresses, the five-country links, sitemaps, `robots.txt`, `llms.txt`, feeds, share cards, structured data, Telegram's links and the texts kept in the database say the new address.
- The old address goes on answering `/api/…` and `/i/…` and everything that is *sent* (not read), so a page left open during the change can still show prices, measure and be ordered from.
- The `workers.dev` address is never redirected. The **Taager sync bookmark** sends its data there, so it works before, during and after the move, unchanged.
- The five **order sites** stay at `ops-<store>.<old domain>` (`connectorDomain`). So the old domain must be renewed for as long as they are there.

## Carts: what comes along, and what is lost (honestly)

A browser keeps a cart for one address; another domain cannot read it.

- **Comes along**: the carts of all five stores and the store chosen on the first page, for every browser that opened the store during **step 1** with something in them. It works through one small cookie of ours with no content but "has a cart".
- **Lost**: the cart of someone whose last visit was before step 1. She reaches the right page with an empty cart. The longer step 1 lasts, the fewer: two weeks is good, before launch one day is enough.
- **Asked again**: the consent question. **Starts empty**: "viewed before". **The owner signs in again** once.
- A cart that is already on the new address is never overwritten.

## Run sheet

Each step waits for the one before. **(owner)** needs your yes or your hands: a domain, DNS and money are never touched by Claude alone.

### A. Before anything (days earlier)

1. **(owner)** Buy the domain; set both domains to renew by themselves for years.
2. **Cloudflare**: add the new domain as a site in the same account; wait until it is "Active". Copy no records of the order sites.
3. **Supabase → Edge Functions → Secrets**: `YAWMIYATI_ALLOWED_ORIGINS` = `https://OLD,https://www.OLD,https://NEW,https://www.NEW,https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev`. This one list lets the **order function** and the message form accept both addresses, and it is also the list of hosts the robot check believes. If it is not set, orders sent from the new address are refused (403) until the functions are deployed again, and from an old open page after that. Keep it until section D.
   `STOREFRONT_ORIGIN` (links the WhatsApp function writes): only if it is set today, change it at step 2. `BRAIN_ALLOWED_ORIGINS`: nothing, the owner's pages take both addresses from the setting.
4. **Cloudflare → Turnstile → the store's widget → Hostname management**: add NEW and www.NEW, keep the old ones.
5. Supabase **Authentication → URL Configuration → Redirect URLs**: add `https://NEW/admin`; leave the Site URL.

### B. Step 1, "answers"

6. Pull request: the line `move` with `answers`, and in `wrangler.jsonc` two more `routes` (`NEW`, `www.NEW`, `custom_domain: true`). **Never remove the old two.** Merge; Cloudflare makes the certificates.
7. Deploy the functions once: workflows "Deploy Yawmiyati Brain", "Deploy owner pages function", "Deploy owner channel functions", "Deploy ads function" (a change of `brand.ts` starts none of them by itself).
8. Check: `https://NEW/sa` opens and says "noindex"; `https://NEW/api/health` and `/api/health/orders` say ok; `/admin` opens on both.
9. **PostHog → Settings → Authorized URLs**: add `https://NEW`. **Sentry → project → Security & Privacy → Allowed Domains**: only if a list is there, add NEW. **UptimeRobot**: a second "Health" monitor for `https://NEW/api/health`.
10. Wait (above: two weeks, or a day before launch).

### C. Step 2, "moved" (a quiet hour; not 03:15-04:05 UTC; no ad running)

11. Pull request: `stage: "moved"`, `--write`. CI plays both steps on a copy. Merge, wait for Cloudflare's build.
12. Deploy the four function workflows again: from then on Telegram, the helper, ad links and the order function's own default say NEW.
13. Check: `curl -I https://OLD/sa/info/help` says `301` and `location: https://NEW/sa/info/help`; sitemap, one product, one old order link, a cart on a phone; the live QA workflow; Lighthouse.
14. **UptimeRobot**: change the seven addresses to NEW; keep one monitor on `https://OLD/sa` (it must go on redirecting).
15. **Search**: Google Search Console: add NEW, then in the old property Settings → Change of address (only when indexing was on); send the new sitemap; the same in Bing.
16. **Ads and product lists**: verify NEW at Meta, TikTok, Snapchat and in Merchant Center; change each feed address to `https://NEW/feeds/…` (product ids stay the same); Google Analytics → web stream address.
17. **Telegram**: nothing to set; the bot's links follow step 12. Bot name or picture: @BotFather. **Order sites and Taager**: nothing. **Sync bookmark**: nothing.
18. **(owner)** Sign in at `https://NEW/admin`.

### D. A month later

19. Leave the redirect and the old domain in place for good (people keep links; the order sites live there).
20. **Do not do the tidy-up** (`domain: "NEW"`, `move` back to off, the old name into `former`; tried on 1 January 2027, session K). The redirect is made by `move`: without it the old address serves a second, indexable copy of the whole store instead of sending people on, and the brand check stays green. Also leave the old routes in `wrangler.jsonc`, both addresses in `YAWMIYATI_ALLOWED_ORIGINS` and in Turnstile, and **keep yawmiyati.shop paid**: the five order sites live on it (`connectorDomain`); when it ends, no order reaches Taager.

## The way back

- **From step 1**: put `off` back, merge. Nobody was sent anywhere. The two new `routes` may stay.
- **From step 2, the same day**: put `answers` back, merge, deploy the functions. Browsers remember our redirect for **one hour** at most (`cache-control: max-age=3600`), then the old address opens again. Carts filled on NEW in between stay on NEW.
- **After search engines have followed** (some days): do not go back; a second move costs more than any fault. Repair forward.
- Steps 3, 4, 5, 9 only *added* addresses, so nothing there has to be undone.

## How it is proven

`scripts/domain-move-proof.mjs` (CI job `brand-rename`): a copy of the store moves between two invented domains through both steps in Cloudflare's own
runtime, with a browser that keeps its storage: 87 addresses answer as before, every old page redirects once to the same page, nothing on the new pages
names the old address, an old open page still gets its prices, a cart comes along once and is never overwritten, and the loss above is really the only one.
Rules one by one: `src/test/domain-move.test.ts`. What only the real accounts can show is in the run sheet.

## For the session that owns the order path

Nothing has to change. To know: the order function reads its default addresses from `BRAND_ORIGIN` and `BRAND_WWW_HOST`, which name **one** domain; that is why step 3 comes first.
