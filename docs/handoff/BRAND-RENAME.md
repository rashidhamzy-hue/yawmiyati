# Renaming the brand (25 Dec 2026, made one command on 30 Dec 2026)

The brand is **SouqHana (سوق هنا)** since 31 Dec 2026 (before: Yawmiyati, يومياتي; the tables below were written under the old name). `docs/handoff/SESSION-37.md`. Since 25 Dec 2026 the name,
the Latin name, the domain, the slogan, the description, the logo file paths, the social links and the support
numbers are written **once**, in one file:

**`supabase/functions/_shared/brand.ts`** (block `CONFIG` at the top)

The storefront reads it through `src/lib/brand.ts`; the Supabase edge functions read the same file directly (they
run on Deno and cannot import from `src/`; this is the pattern `payment-policy.ts` already uses). There is no second copy.

**In short (30 Dec 2026), one small pull request:**

```bash
bun scripts/check-brand.ts --rename "<Arabic name>" "<Latin name>" [domain]   # configuration, tests, README; today's name goes into `former`
bun scripts/check-brand.ts --write                                            # manifest, colour tokens, workflow addresses
bun scripts/check-brand.ts --phrases                                          # read these once with the new name (section 3)
```

then the six logo files (section 2). Leave the domain out if only the name changes; a move to another domain has its own run sheet, `DOMAIN-MOVE.md`.
**After the merge deploy every edge function once**: `deploy-brain.yml` does not start by itself for `brand.ts`, and the owner, channel and
ads functions are always deployed by hand. Until then the helper, Telegram and the page writer still say the old name.

**The proof** is the CI job `brand-rename` (`scripts/brand-rename-proof.mjs`): it does exactly this on a copy with an invented name and
domain, on store data that still holds the old name, opens every page type in the five stores with the helper open, reads every sitemap,
feed, `llms.txt`, `robots.txt`, the manifest and the store facts, and fails when the old name or domain is in any of them. Then it runs
the unit tests of the renamed copy.

A rename is four steps. Steps 1 and 2 are the whole code change.

## 1. Edit the configuration (one file)

| Field | Today | What reads it |
|---|---|---|
| `nameAr` | يومياتي | the wordmark (header, footer, store chooser, 404, both error pages), every dictionary phrase that names the store, page titles («… \| يومياتي السعودية»), `og:site_name`, Organization and WebSite structured data, breadcrumbs, the feeds' titles, the manifest, the assistant's name, the language rules that name the store |
| `nameLatin` | Yawmiyati | Organization `alternateName`, `llms.txt`, `robots.txt`, the owner pages (`/admin`), the WooCommerce consent screen's app name, the owner's WhatsApp alert, the prompts of the page writer, the product screener and the paid assistant |
| `wordmarkMark` | `.` | the full stop after the name in the wordmark. The wordmark is **text**, not a picture. `""` removes the mark |
| `domain` | yawmiyati.shop | `SITE_ORIGIN` (canonical addresses, hreflang, sitemaps, feeds, structured data, share cards), the hosts that may be indexed, the www redirect, Sentry's "production", the origins the owner endpoints and the order endpoint accept, product links sent on WhatsApp |
| `otherDomains` | yawmiyati.com | hosts that count as the real store (the sample catalogue never opens there) |
| `connectorDomain` | yawmiyati.shop | the five hidden order sites `ops-<cc>.<this>`. **Leave it** on a rename until the sites themselves move (section 4) |
| `offersSlogan` | كل يوم عرض جديد | the second line, only where offers are shown: the offers pages, the home page's promise, the thank-you page |
| `slogan` | هنا… السعر أحلى | the store chooser's headline, the root page's title, each store's home title |
| `description(name)` | يومياتي: متجر للبيت والمطبخ… | description and share text of pages without their own |
| `descriptionEn(name)` | Yawmiyati is an Arabic online lifestyle store… | the first paragraph of `llms.txt` |
| `assets` | `/favicon.svg` … | the icon links in every page's head and the manifest (step 2) |
| `former` | empty | names the store had before. Texts kept in the database are shown with today's name (`brandText`), so no page has to be rewritten on the day |
| `assistant(name)` | هنا | the helper's name, everywhere. In a running sentence «مساعدتنا الذكية «هنا»», because «هنا» alone also means "here"; buttons say «اسأل هنا» |
| `assistantLatin` | Hana | her name in her English answers |
| `guideName` | هنا | the woman in the store's pictures: the same person as the helper (an AI helper, never a person). Her name tag: `GuideMoment.tsx` |
| `contact` | hi@souqhana.com | the address customers may write to: help, delivery and returns, privacy, About, the country page and every footer (`StoreEmail.tsx`) |
| `colours` | nine colours | the manifest, the standalone error page and the colour tokens of `src/styles.css` (`--write` copies them, `--check` compares) |
| `social` | four accounts | round buttons in the footer, on the thank-you page, About and the country page (`SocialButtons.tsx`; their Arabic labels come from here) and `sameAs` in the Organization structured data. Empty: nothing is drawn, nothing is sent |
| `supportWhatsapp` | none in any store | the "talk to a person" link of the assistant (`SUPPORT_WHATSAPP`). No number exists yet |

After editing: `bun scripts/check-brand.ts --write` (rewrites `public/site.webmanifest` from the configuration), then
`bun scripts/check-brand.ts --check`, `bun scripts/check-market-dictionaries.ts`, `bun run build`, `bun run test`.
Tests and fixtures say «يومياتي» on purpose (46 test files assert today's words): they are updated in the same
change by search and replace; `src/test/brand-config.test.tsx` already proves the storefront under another name.

## 2. Replace the logo files (10 files in `public/`, same names)

The logo is drawn since 31 Dec 2026: the sign with the name beside it (`wide`), under it (`stacked`) or alone (`symbol`). The name is inside the first two drawings and inside
the share picture, so a rename needs new files, or empty `logo` places in `brand.ts`: then the written name stands again.

| File | Format and size | Used for |
|---|---|---|
| `public/favicon.svg` | SVG, square viewBox, the sign as paths (no font reference) | browser tab |
| `public/favicon.ico` | ICO holding 16×16, 32×32 and 48×48 | old browsers |
| `public/apple-touch-icon.png` | PNG 180×180, no transparency | iPhone home screen |
| `public/icon-192.png` | PNG 192×192 | Android home screen (manifest) |
| `public/icon-512.png` | PNG 512×512 | Android splash (manifest) |
| `public/logo/wide.svg`, `stacked.svg`, `symbol.svg` | SVG, paths only; their own width and height stand in `brand.ts` | header, footer, country page, 404, error page, owner's pages |
| `public/share.jpg` | JPEG 1200×630, under 300 KB | share card of every page without its own picture |
| `public/site.webmanifest` | written by `bun scripts/check-brand.ts --write`, never by hand | name and icons for "add to home screen" |

A page's share picture is its own photograph (a product, a section) or `public/share.jpg` (`src/lib/seo/share-meta.ts`). The name on a share card is the title text and `og:site_name`, both from the configuration.

## 3. Phrases a person must read again (Arabic grammar and wordplay)

`bun scripts/check-brand.ts --phrases` prints every customer phrase that carries the name: **95 per store today**
(82 different sentences; the other four stores differ only in country words). Each phrase is a whole sentence in its
dictionary with the name set in (`${B}`), so it can be reworded where a new name needs it. Most are a noun followed
by the name («سلة يومياتي», «أقسام يومياتي», «البحث في يومياتي») and work with any proper name. These need a look:

> **26 Dec 2026:** the owner removed the brand story ("Remove the story"). `brand-story.ts`, the story page and every line of it named in rows 1, 2, 3 and 6 below, and the story line of row 4, no longer exist; those rows are history.

| # | Phrase | Where | Why |
|---|---|---|---|
| 1 | «بدأت يومياتي مساحةً للمحتوى والأفكار اليومية…» and «لم تكن يومياتي مجرد صور جميلة…» | `brand-story.ts` (`lead`, `origin`) | the verb is feminine because «يومياتي» is; a masculine name needs «بدأ», «لم يكن» |
| 2 | «هذه قصتنا… والبقية من يومياتك» | `brand-story.ts` (`endingTitle`) | a play on the name; it is not the name itself, so the configuration does not change it |
| 3 | The whole story (`brand-story.ts`) | story page | it tells how *this* brand began (a content space that became a store). A new name may need a new story; it must stay true (owner decision 4 of 25 Dec is still open) |
| 4 | «تفاصيل صغيرة تجمّل يومك» (the slogan), «اكتشف ما يناسب يومك», «بدأنا نحكي عن تفاصيل يومك» | `brand.ts` `slogan`; `page-copy.ts`, `brand-story.ts` | they echo «يوم» in the name |
| 5 | «مساعدة يومياتي» (16 phrases) | `brand.ts` (`BRAND_ASSISTANT`) | the assistant's name, built once. It stays feminine («تقدّم مساعدة …»); change the one line if the assistant is renamed |
| 6 | «قصة يومياتي», «كيف بدأت قصة يومياتي؟», «روح يومياتي», «عالم يومياتي», «رحلة يومياتي» | `brand-story.ts`, `page-copy.ts` | fine for any name, but read them aloud with the new one; a name that begins with «ال» reads differently after «في» and «من» |
| 7 | «طقم يومياتي», «أطقم يومياتي», «اختيارات يومياتي», «من اختيارات يومياتي» | `shop-copy.ts`, `meta-copy.ts` | labels on products; a long name may not fit a chip (check at 320 px) |
| 8 | «يومياتي السعودية» (`brandStore`) | titles, header label, structured data | name + country; a name that already contains a place reads badly |
| 9 | The wordmark «يومياتي.» | header, footer | the size steps of the header were tuned for seven letters (`StoreChrome.tsx`, 1.45 to 2 rem); check a longer name at 320 px beside the country button |
| 10 | The language rules that name the store | `language-rules.ts` | they follow the configuration («قريبًا في …», «حكاية …» → «قصة …»); nothing to do, listed for completeness |

## 4. What the configuration does NOT cover, and what each costs

| Thing | Why not | What a rename costs |
|---|---|---|
| **The domain itself**: registration, DNS, Cloudflare custom domains | outside the code. `wrangler.jsonc` `routes` name `yawmiyati.shop` and `www.yawmiyati.shop` (Cloudflare reads that file; it cannot import) | buy the domain, add it to Cloudflare, edit the two `routes` lines, deploy; keep the old domain and redirect it (301) for as long as any link exists. Needs the owner's yes (DNS) |
| **The five connector sites** `ops-<cc>.yawmiyati.shop` (Hostinger) | separate WordPress sites with Taager's plugin; their address is stored in the database and in Taager | nothing, if they stay: they are hidden and keep working on the old domain (`connectorDomain` stays). Moving them means five new sites or five domain changes at Hostinger, new WooCommerce keys, the Taager plugin re-linked, and a new G1 test per store |
| **Taager store names** | set in Taager's own dashboard | the owner renames them there (or asks Taager). Contacting Taager needs the owner's yes |
| **Product pages already written** (database: `content`, `seo.title` such as «… \| يومياتي») | data, not code; the name is inside stored text | nothing on the day: the storefront shows such a text with today's name (`former`). A later database session may rewrite the stored texts (`brain_revise_page_core`); 150 live pages read on 30 Dec 2026: about 6 in 100 name the store |
| **Supabase function names** `yawmiyati-brain`, `-daily`, `-order`, `-shopping-assistant`, `-whatsapp`, `-woo-connect` | identifiers: the cron jobs, the storefront, the connector callback and the WhatsApp webhook call them by address | not shown to customers. Renaming = new functions, every caller and cron job changed, secrets set again. Not worth it |
| **Database objects** (`yawmiyati_daily_url`, `yawmiyati_cron_secret`, cron job names, settings like `yawmiyati.snapshot_build`) | identifiers inside migrations | never shown. Leave |
| **Environment variables** `VITE_YAWMIYATI_SUPABASE_URL`, `VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY`, `YAWMIYATI_ALLOWED_ORIGINS`, `YAWMIYATI_ASSISTANT_*`, `YAWMIYATI_FIXTURES` | set in Cloudflare, GitHub and Supabase | never shown. Renaming means setting each again in three places; a miss breaks the store. Leave |
| **Keys in visitors' browsers** `yawmiyati.cart.v1.<cc>`, `yawmiyati.consent.v1`, `yawmiyati.store`, `yawmiyati.viewed.v1.<cc>`, `yawmiyati.place.*`, `yawmiyati.destination.*`, `yawmiyati.order.placed`, `yawmiyati.offer_version.v1`, `yawmiyati.meta.sent`, `yawmiyati-offer-cart:v1`, `yawmiyati-owner-access`, `yawmiyati-owner-refresh`, `yawmiyati-catalog-preview` | existing visitors hold them | never shown. Renamed, every visitor would lose the cart, the consent answer, the chosen country and the recently viewed list, and the owner would be signed out. Leave |
| **Event names, DOM ids, body classes, CSS prefix** (`yawmiyati:open-search`, `yawmiyati-market-options`, `body.yawmiyati-product-page`, `ym-…`, the font name "Yawmiyati Fallback") | internal wiring; the QA scripts and tests select by them | never shown. Leave |
| **Cloudflare Worker name** `yawmiyati-storefront-staging`, its `workers.dev` address, the R2 bucket `yawmiyati` | Cloudflare resources | a new Worker and bucket (all pictures copied), the workers.dev address in the edge functions' allowed origins. Leave |
| **The browser code** holds the former name (list `former`) and the order sites' domain (`connectorDomain`) | the configuration is one file, read by both sides | never drawn; seen only by someone who reads the program. The owner's page needs the second one |
| **The order sites' own pages** (plugin names in `tools/connector/*.php`) | read only by the owner inside WordPress | nothing. Order numbers (`SA-…`) carry no name |
| **The Telegram bot's own name and picture** | set in Telegram | the owner renames it with @BotFather. The texts it sends follow the configuration |
| **Repository and workflow names**, the Sentry organisation and project, the PostHog project | accounts | cosmetic; renaming the repository changes every clone address and badge. Leave, or rename later |
| **Ad accounts, Meta Pixel, Snap Pixel, catalogues, Merchant Center** | created under the brand and the domain | none exist yet for the store's customers (ads are off). Create them under the final name and domain; a pixel is bound to a verified domain, so decide the name before verifying |
| **WhatsApp Business number and display name** | Meta approves the display name against the business | none yet. Register it with the final name |
| **Search engines** | indexing is off (`INDEXING_LIVE`) | no loss before launch. After launch a domain change needs 301s and a change of address in Search Console |
| **Legal and policy texts** (privacy, terms, returns) | they name the store through the configuration, but who the seller *is* (a legal entity, a commercial registration) is not in the code | if a registration number or company name is ever shown, it is added by hand |
| **Owner tools outside the app**: Taager bookmarklets (`tools/taager/*.js`: "Yawmiyati sync"), the connector plugin (`tools/connector/yawmiyati-hidden.php`), QA scripts and workflows whose default address is `https://yawmiyati.shop` (the ones a workflow runs read `scripts/brand-value.cjs` since 30 Dec 2026), CLAUDE.md, handoff docs | plain JavaScript, PHP and YAML that cannot import the configuration; documents | search and replace when the name is final (the bookmarklets must then be rebuilt and saved again in the owner's Chrome) |
| **Colours and fonts** | a rename is not a redesign | none. A new look is `src/styles.css` tokens through `colours` in `brand.ts` |

## How it is guarded

- `bun scripts/check-brand.ts --check` (CI, job `verify`): reads every string, template, JSX text and regular
  expression of `src/` and `supabase/functions/` through the TypeScript parser and fails when the Arabic name, the
  Latin name or the domain is written outside the configuration (it looks for today's configuration **and** for
  «يومياتي» / Yawmiyati / yawmiyati.shop, so both a forgotten old literal and a newly typed one are caught). A lowercase
  `yawmiyati` passes only inside an identifier class listed in `scripts/brand-scan.ts`. It also checks that the
  manifest says what the configuration says and that each logo file exists. Comments, tests and fixtures are not read.
- `src/test/brand-config.test.tsx`: swaps the configuration for «نوارة» / Nawara / nawara.example and checks that the
  home page, header, footer, store chooser, both 404s, the server's 500 page, page titles and share tags, a product
  page's head and structured data, Organization / WebSite / breadcrumbs, robots.txt, the sitemaps, llms.txt, both
  feeds, the store facts, the manifest, the www redirect, the order-site check and the page writer's rules carry the
  new name and none of the old (technical names excluded by a list in the test).
