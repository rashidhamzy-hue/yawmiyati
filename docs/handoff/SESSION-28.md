# Session 28: what a shopper sees (30 December 2026)

Storefront code, dictionaries and documents only. No database change, no order code, no stock file. The seven points of the owner's task, each as its own pull request.
To undo a point, revert its pull request; none needs another one.

| Point | Pull request | On the live store |
|---|---|---|
| 1. Cart, "add to your order" | [884](https://github.com/rashidhamzy-hue/yawmiyati/pull/884) | Live. A 55 SAR gas gauge no longer brings camping items at 189 SAR |
| 2. Season, and one country line in the hero | [886](https://github.com/rashidhamzy-hue/yawmiyati/pull/886) | Live in all five stores |
| 3. A product page never ends empty | [887](https://github.com/rashidhamzy-hue/yawmiyati/pull/887) | Live in all five stores |
| 4. Seller line, contact, two privacy sentences | [888](https://github.com/rashidhamzy-hue/yawmiyati/pull/888) | Nothing to see: switched off and empty |
| 5. Follow links on the thank-you page | [890](https://github.com/rashidhamzy-hue/yawmiyati/pull/890) | Nothing to see: no account exists |
| 6. The jump on today's offers | [891](https://github.com/rashidhamzy-hue/yawmiyati/pull/891) | Live. The jump is gone |
| 7. What only the old owner page can do | section 4 | a list, nothing removed |

## 1. What changed

1. **Cart.** A suggestion must be of the same section as a product in the cart and never dearer than the dearest one in it. The free-delivery line stays, and closing the gap only decides
   between products that fit equally well. When nothing fits, only the pairs that belong to a product in the cart are shown (they were there already), else nothing: a cart with only the cheapest product of a store shows no suggestion. An unrelated pair of the
   store is not shown: that would bring the fault back.
2. **Season** (`src/lib/store/season.ts`). `seasonal.ts` knows occasions, not summer and winter, and the catalogue carries no season mark, so the product's own title decides (air cooler,
   heater, camping sink, Ramadan lantern). Out of season now: summer goods November to March, winter goods April to October, outdoor trips December to February in Iraq and June to August in the Gulf,
   Ramadan things outside the weeks before and in Ramadan. Such a product is only moved after the others on the home page, in the day's offers and among the pairs. It is never hidden, and its
   section, search and own page do not change. A title that does not name its season is not caught.
   **Hero line**: the published delivery time in Saudi Arabia, the UAE and Egypt. Oman and Iraq have no confirmed time, so the line says the currency and that delivery is inside the country.
3. **End of a product page.** Nothing truly similar: the best four of its own section, under the heading «منتجات متاحة من القسم نفسه». Alone in its section: the store's first products. The rule for "similar" is as strict as before.
4. **Seller** (`src/lib/store/seller.ts`). Seller line, contact address, days kept, countries: all empty and off. How to switch on is written at the top of the file. Two things first:
   the lawyer's words, and for the number of days the clean-up of `CUSTOMER-DATA.md` must be on, or the sentence would not be true. Nothing is said about who pays for a return.
5. **Follow links.** The accounts are `social` in `supabase/functions/_shared/brand.ts`, one place for the footer, search engines and the thank-you page.
6. **The jump.** On a day without a sale the message stood first and the pairs arrived later, above it. Now the server sends them together, and the page is at least a screen tall.

## 2. Numbers, before and after

Live catalogues of 30 December:

| | sa | ae | om | eg | iq |
|---|---|---|---|---|---|
| Product pages that ended without another product, before | 179 of 1,061 | 49 of 93 | 46 of 90 | 77 of 264 | 82 of 221 |
| after | 0 | 0 | 0 | 0 | 0 |
| Carts of one product that offered a dearer product, after (every product tried) | 0 | 0 | 0 | 0 | 0 |
| Out-of-season products among the first eight of the home page, after | 0 | 0 | 0 | 0 | 0 |

Layout shift of `/offers/today`, live, phone at 390 and 500 px (under 0.1 is good):

| | sa | ae | om | eg | iq |
|---|---|---|---|---|---|
| Before | 0.00 (had offers) | 0.23 / 0.25 | 0.23 / 0.25 | 0.44 / 0.45 | 0.44 / 0.45 |
| After | 0.00 (had offers) | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |

Shop probe (`scripts/shop-probe.cjs`, live, 390 px): the same in every store.

| | Before | After |
|---|---|---|
| Hero height | 188 px | 204 px (the country line) |
| First product starts at | 367 px | 383 px |
| Products that start in the first screen | 8 | 8 |
| Consent bar | 66 px, covers nothing | the same |
| Unknown addresses, sitemaps, robots | | every answer the same |

Pictures of all five stores at 390 and 500 px, before and after: 90 pictures, given to the owner in the session as ten sheets (home, today's offers, cart, product, end of a product page).
They are not in the repository: they show Taager's photos, and the repository is public. The sheets for the end of a product page show only "after".

## 3. Tests

- Pull requests 884, 886, 887, 888, 890 and 891: `verify`, `database`, `responsive` and the other jobs green before each merge. That includes offer-system, said-once, both search-relevance tests, related-products, the
  market dictionaries and contrast. No test was weakened.
- New tests: a cart with one cheap product never shows a dearer add-on (`cart-assistant-views`), a winter date never puts a summer product first, `page-end`, `seller`, `follow-links`, `today-page`.
- One red run, on pull request 887: a cart of twelve took 182 ms on GitHub's machine, limit 150 ms (code of point 1). Repaired by reading each title once; same answers in 3,380 comparisons on the live products.
- Live check after the last deploy ("Staging storefront QA (live)", run 52732550750): 184 pages in five stores, 0 with problems.
- Lighthouse after the last deploy: performance 94 to 100 on every page measured, layout shift 0.00, accessibility 100 (this morning, before: 64 to 100).

## 4. What only `/admin/details` can do, and which guide sends the owner there

Nothing was removed. "Named in" is where a guide tells someone to use it; several guides still say only "`/admin`", where the tool no longer is.

| Tool on `/admin/details` | What it does | Database function | Named in | Move it? |
|---|---|---|---|---|
| **Order status by product**: settle a status name; correct one order; CSV | Says what an unknown Taager status name means; without it orders stay "placed" | `brain_order_status_map_set`, `brain_order_status_correct` (the report itself is read by the new page too) | `ORDER-STATUS.md` sections 4, 5, 6.3 and 7, `SUPPORT-2026-12-28.md` step 7, `FABLE-SITE.md` | **First: needed on the day of the first test order** |
| **Taager discounts proven** (Bundles, discounts and offers) | Per store: may Taager's lower price count | `brain_set_discounts_proven` | `TAAGER-DISCOUNTS.md`, `G1-RUN-SHEET-UAE.md` step 11 and stage 5, `TAAGER-DEALS-2026-12-27.md` | **First: decided after the test order** |
| **Link the order system** | Connects a store's order site with its keys | `yawmiyati-woo-connect` | no guide names the button | **Before launch**: the only button for a broken link |
| **Unblock a customer** (order quality) | Lets a refused customer order again | `brain_customer_unblock` | no guide; the Telegram bot can do it too | Before launch |
| **Taager's rules**: "Use the page", "Keep ours", "What changed" | Settles a fact Taager states differently from ours | the facts client in `TaagerRules.tsx` | `CLAUDE.md` section 3 (returns), `TAAGER-BROWSER-SYNC.md` | Yes |
| **Orders by product** | Orders and results per product, 7 to 90 days | `brain_order_report` | `CLAUDE.md` section 4, `SESSION-20.md` | Yes, or point the guides to Analytics |
| **Assistant's paid answers**: switch and daily cap | Spends money when on | `assistant_owner_status` and its setter | no guide names the button | Yes, before it is ever switched on |
| **Monthly AI budget**, "Test the AI" | The limit for all stores | `brain_set_monthly_budget` | `AI-COSTS.md` ("Results") | Yes, before the paid API returns |
| **Yawmiyati Brain**: start, continue or stop a build, approve picks, publish, take all off | The paid way to add products; sessions do this without it | `brain_decide`, `brain_publish_approved`, `brain_unpublish` | `YAWMIYATI-BRAIN.md`, `TAAGER-BROWSER-SYNC.md` step 4 | Only if the paid API returns |
| **Morning brief**: run the daily loop, by-rules and pause switches, resume a paused product | Runs by itself every night | `brain_brief`, `brain_set_daily_loop`, `brain_set_autopilot`, `brain_set_paused` | none found | The two switches, as an emergency stop |
| **Daily offers**, **Offers**: approve, take off, put back | The rules decide every night (owner's rule) | `brain_daily_decide`, `brain_offers_list`, `brain_set_daily_offers_by_rules`, `brain_set_offers_by_rules` | `TAAGER-DISCOUNTS.md` | "Take off" only |
| Commercial review, editorial import, account offers, action queue, offer preview | First design of 2026 | `dashboard-client.ts` | `ADVISORS-2026-12-28.md` | No: delete with the page |

The new page already has: Taager sync with the file upload, missing products, show or hide a store, held orders (release, cancel), order protection, stock control, measuring, Telegram, cases and refunds.
When a tool moves, change the guides in its row in the same pull request.

## 5. Found on the way, not changed

1. The empty 503 answers of the store's data address: found here too, repaired the same morning by the session of `SESSION-27.md` (section 4).
2. Guides that say "`/admin`" for tools that are only on `/admin/details`: listed in section 4.

## 6. For the owner

1. The seller line and the contact address, after the lawyer's answer.
2. Yes or no to the 180-day clean-up; only then can the privacy page state a number of days.
3. The addresses of the social accounts, when they exist.
