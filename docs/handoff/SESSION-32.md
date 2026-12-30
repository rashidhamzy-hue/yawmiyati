# Session 32 (30 December 2026): the name in one place, the domain move, search, places for pictures, inside the apps

Read `CLAUDE.md` first. **Ordering and indexing are still off in every store. Nothing was changed in the database, in prices, offers, dates, the order path or the owner's pages. No DNS, no spending, no contact with Taager.**
Session 31 (`SESSION-31.md`) ran beside this one and owned the database, prices and dates.

## 1. The five points

| | What it does | Pull request | Guide |
|---|---|---|---|
| 1 | The name, domain, slogan, contact, helper's name, logo files and colours stand in one file; a rename is one small pull request, proven on every pull request with an invented name | [919](https://github.com/rashidhamzy-hue/yawmiyati/pull/919) | `BRAND-RENAME.md` |
| 2 | A later move to another domain: one line, OFF; run sheet and way back | [921](https://github.com/rashidhamzy-hue/yawmiyati/pull/921) | `DOMAIN-MOVE.md` |
| 3 | Search words per country, title and description patterns, section guides, structured data, llms.txt, About page, product lists checked against each platform's rules, a check in CI | [924](https://github.com/rashidhamzy-hue/yawmiyati/pull/924) | `SEARCH-KEYWORDS.md`, `TRACKING.md` section 5 |
| 4 | Places for our own pictures, all empty | [926](https://github.com/rashidhamzy-hue/yawmiyati/pull/926) | `PICTURE-PLACES.md` |
| 5 | The store inside TikTok, Snapchat and Instagram: walked and repaired | [928](https://github.com/rashidhamzy-hue/yawmiyati/pull/928) | `IN-APP-BROWSERS.md` |

## 2. What was tested

| Proof | Result | Where |
|---|---|---|
| Invented name and domain in all five stores | the old name is found nowhere a customer can see it | `scripts/brand-rename-proof.mjs`, CI job `brand-rename` |
| Pictures before and after point 1 | 111 of 111 identical | local shop, 360, 390 and 1280 px |
| The move with two invented domains | passes | `scripts/domain-move-proof.mjs`, the same job |
| Titles, canonical addresses, structured data, three clicks | 718 pages, 0 problems | `scripts/search-check.mjs`, the same job |
| The search check itself | a double title, a missing canonical and broken structured data, put in on purpose, each fail it | by hand, 30 December |
| Empty picture places, with point 5 on top | 111 of 111 identical (two only in a second, quieter run) | local shop, 360, 390 and 1280 px |
| Places filled with coloured shapes | 8 pages at 360, 390 and 1280 px: none broken, no sideways scroll, layout movement at most 0.003. The thank-you page's picture was not walked | local shop |
| Inside the apps | 0 problems after the repairs | `scripts/in-app-walk.cjs`: Chromium with the apps' names and limits, not the apps themselves |
| **VERIFIED LIVE** after the last deploy | the usual pages and a shopper's journey in all five stores: 184 checks, 0 with problems | "Staging storefront QA (live)", run 52801953064 |
| Live, our own look | 105 page views in five stores at 360, 390 and 1280 px: 0 problems; 83 pages through the search check: 0 problems | 30 December, 17:23 to 17:30 UTC |
| An early tap, live, with TikTok's name, two stores on slow internet | the product was in the cart in all five stores | the same |
| Ordering and indexing | off: the cart says so in all five stores, no send button is drawn, robots.txt closes the store, every page says noindex | the same |
| Lighthouse, 26 pages, the same address before and after (runs 52772894327 and 52806442228) | middle value 99 before, 98.5 after; the main content after 2.1 s both times; accessibility 100. Single low readings: Saudi home 84 before, 83 after; three pages 94 or 95 | `lighthouse-staging.yml` |
| Those pages again, the version before today beside today's, several times each on one machine | product 98 and 98, offers 99 and 99, search 98 and 97, Saudi home 97 and 96 (middle values) | local shop |
| Lighthouse on yawmiyati.shop itself | 94 to 99, one reading of 91. There Cloudflare adds its own counter to every page (10 KB); no earlier run on that address was compared, so it says nothing about before and after | run 52804953443 |

About 10 KB more code per page than this morning (of about 385), part of it from session 31.

## 3. Not proven

- The real apps on real phones.
- The product lists inside Google, TikTok, Snapchat and Meta: they are off, nothing was submitted. They were compared with the platforms' published rules.
- Search volumes: no free source gives them for these countries, so none is stated.
- What a search engine makes of the pages: indexing is off.

## 3b. Seen on the way: the two minutes of a deploy

A look at the live store in the very moment of a storefront deploy found pages asking for code files that answered 404: Cloudflare was serving the old and the new version side by side. In 57 of 105 page views at least one file was missing.
About two minutes later all 105 were clean. In that time a page is drawn, but its buttons may not work until it is opened again. No customer can order today, so nobody is affected.
Before ads run: deploy at quiet hours, or keep the previous version's files available for a while (not built).

## 4. For the session that owns the order path

`IN-APP-BROWSERS.md`, section 3, has the exact lines. In short: (1) **an iPhone before iOS 15.4 or an Android browser before version 92 cannot order at all**: the button stays on "sending" and nothing leaves;
(2) where the app refuses storage, the page after a good order says the order was not found; (3) what she typed is lost if the phone throws the page away during a call.
`DOMAIN-MOVE.md`, last section, has the points for a move.

## 5. For a session that may change the database

1. The catalogue's answer gives no page text: descriptions in the product lists repeat the title, and there is one picture per product. It needs a description and the gallery's ids.
2. `brand_verified`: a confirmed maker per product. Without it TikTok and Snapchat refuse the products.
3. Set names are stored cut after five words; the page's heading and the cart still show the cut name.
4. Words for titles and for the search box: `SEARCH-KEYWORDS.md`, last section.

## 6. The owner decides

1. **TikTok and Snapchat lists.** Both want a maker on every product, and none is confirmed. Recommended: send only products with a confirmed maker to these two. The other way is a neutral "no brand" value.
2. **What she typed, during a call.** Keep it in the browser until the order is sent, or lose it when the phone closes the page (today, for privacy).
3. **The repair for old phones** in the order path (section 4, number 1). It should be done before ordering opens.
