# Ads and social media: one system, everything off (owner, 28 December 2026)

**Status:** DATABASE-TESTED (a throw-away local database, made-up products, pretend platforms). Nothing is live: no migration applied, no function deployed, no account connected, no money spent, no post made. One draft pull request, merged alone on 29 December in place of 799, 801, 812, 818, 826, 827, 831 and 832, which it contains.

The earning levels, the target per order and every other figure of the ad rule are in `supabase/functions/_shared/pricing/ad-rule.ts`; no Taager figure is in this file. Pictures with made-up data: `ads-social-shots/`.

## 1. What it does

| Part | How it works | Where |
|---|---|---|
| What may be advertised | One rule: enough earned per delivered order at today's price and full Taager cost, after the delivery we pay when the piece alone reaches the free amount; stock for 14 days of expected ad orders (section 10); clean main picture, not flexible, not in `order_ad_stops`, a market check at most 14 days old at a shop that does not sell Taager's products, or two close look-alikes that are not clearly cheaper. Every refused product carries its reasons | `ad-rule.ts`; `bun scripts/ad-candidates.ts` |
| Ranking | `brain_deal_list`, Taager's offers and quantity discounts first, and Taager's delivery rate | `product_facts(store)` |
| Dollars | A reporting rate per country with its date, editable in Settings, for every dollar the owner sees and every ad decision. Prices and price floors keep their own rate | `reporting_rates` |
| Connections | Creatify first (through a Claude session), the platforms' own second, a list of clicks third. New campaigns are made paused | `_shared/ads/`, `ADS-CREATIFY.md` |
| Money limits | A day and a month, per platform and in total. Empty = no spending. Credit and own money apart; when a credit ends its ads stop and never move to a card | `ad_limits`, `ad_holds` |
| Decisions | Once a day by `LAUNCH-PLAN.md`. Stops are automatic; a new test or a higher budget waits for a tap on Telegram | `decide.ts` |
| Judging | Our own orders: placed, confirmed, then what delivered orders leave after the ads. "Too early" until there is enough | `ads_table_rows` |
| Videos | One list; the price or offer in each is compared with the page every day, and at every tick while its ad runs | `ad_videos` |
| Posts | One reel a day, stories from the daily offers, at most one post in three selling, each after a tap. Instagram and Facebook by the system, Snapchat and TikTok by hand from Telegram | `social.ts`, `posting.ts` |
| Links | `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` as `order_ad_stops` expects | `links.ts` |
| Taager sale or new deal | The story and its text are asked the same day, and the ad test too when its video exists; otherwise the message says that a video is needed. When it ends, the ad stops and the posts are taken down (Facebook) or named for deleting (the others) | `run.ts`, `social_watch` |
| What the owner sees | The morning message; in Analytics one table per product and one per video | `OwnerAdTables.tsx` |

## 2. Why the limit cannot be passed

A platform may spend more than a daily budget on one day: Snapchat and TikTok up to 25% more, Meta up to 75%. So:

1. Each campaign holds its worst possible day, not its budget. All holds together stay under the day limit.
2. Each campaign has a cap for its whole life on the platform itself. All caps together stay under the month limit and under the credit that is left.
3. Room is given back only when the platform confirms a pause, and never on the same day.
4. Two taps at the same moment are taken one after the other; the second finds the room that is really left.

What follows: on Meta about 57% of the limit can be set as budgets. Meta accepts a campaign cap only from about US$100, so a new Meta campaign needs about US$105 free in the month.

**Not under our control:** a platform that ignores its own cap, and anything changed by hand in its ads manager. So: no card on the Snapchat account, or a spending limit on the account itself. Snapchat's help says that when a coupon is used up, the next dollar goes to the second way of paying.

## 3. Testing rules (owner)

- Openings A and B of one video: same price, audience and budget (US$5 a day each). Opening C replaces the loser. The database refuses two openings that differ in anything else.
- Snapchat first, a winner is proposed for Meta. TikTok cannot be switched on before a first winner.
- Views and clicks only explain a result.
- Brand videos: at most 15% of the running budgets, only to past visitors who agreed. The list of visitors has to be made on the platform and its number typed in Settings; TikTok needs at least 1,000 people in it. The smallest size for Meta and Snapchat was not confirmed.
- Every Sunday one lesson per video and the next five videos, by file name: product or theme, country, ad or reel, opening, version: `16772-sa-ad-a-v1`.
- **Iraq:** at most US$10 on the worst day until three real orders are marked "Right" on Telegram. Snapchat's smallest daily budget is US$5 and it may take 25% more, so only **one** opening fits at first; B joins when Iraq is fully open. Each of the first five orders is asked about; one "Wrong" stops every Iraqi ad.
- **TikTok:** a campaign needs more than US$50 a day ([TikTok on budgets](https://ads.tiktok.com/help/article/budget?lang=en)). From 1 January 2027 sales campaigns have an average daily budget, no total budget and no end date there, so a prepaid balance without automatic top-up is the only hard limit.

## 4. The first products: most do not pass

From the market check of 26 December (`market-check-verdicts-ads-2026-12-26.md`):

| Country | Fail | Not checked | No identical item |
|---|---|---|---|
| Saudi Arabia | 16772, 21983 (also 20023, 18150, 4319, 19466, 19705) | 4989 | 22517 (look-alikes are partly cheaper), 21799 (not to be advertised) |
| Iraq | 16701 | 13631 | 18243 (look-alikes clearly cheaper) |
| Egypt (waits) | 19847 | | 19927, 17016; 12158 and 21804 pass |

All of these checks are older than 14 days from 9 January, before the launch. **Next:** after the sync, run `scripts/ad-candidates.ts`, take the best products it lets through, and have Duet check those first. Videos are made only for products that pass.

How many products fall under the ad level at the real rate is shown in Settings → Dollar rates, per store, beside the number at the rate behind the prices. It needs the real database, so the first figures appear on 29 December.

## 5. The first list of videos

Migration `20261231154000_ads_first_videos.sql` puts in drafts: 30 free reels, and openings A and B for each of the seven products planned first. A draft is never posted or advertised; it needs its file. The ad lines are in spoken Saudi and Iraqi as in the ads plan and wait for a native reader; the reels are in the stores' standard Arabic.

**The first 30 days, one reel a day, from the day "Free posts" is switched on.** With several reels ready the system takes useful ones first, a light one every third day, and changes between the open countries. No reel sells; the selling part is the story of a daily offer or a new deal, at most one post in three.

| Day | Reel (file name) | Day | Reel | Day | Reel |
|---|---|---|---|---|---|
| 1 | Tidy one drawer in a minute (`tidy-drawer-sa`) | 11 | One place for every charger (`cable-place-iq`) | 21 | Who tries the new thing first (`who-first-iq`) |
| 2 | Cut onions with fewer tears (`cold-onion-sa`) | 12 | The missing sock (`lost-sock-sa`) | 22 | Leave the washer door open (`washer-door-sa`) |
| 3 | Everybody looks for the remote (`tv-remote-sa`) | 13 | Mop towards the door (`mop-order-sa`) | 23 | Five things for the car (`car-box-iq`) |
| 4 | How cash on delivery works (`cash-on-delivery-sa`) | 14 | Roll clothes for a trip (`roll-clothes-sa`) | 24 | One percent battery (`one-percent-sa`) |
| 5 | Clean behind heavy furniture (`behind-sofa-sa`) | 15 | Went out for three things (`three-things-iq`) | 25 | What goes in front in the fridge (`fridge-order-sa`) |
| 6 | The cat takes the box (`cat-box-sa`) | 16 | Measure before you order (`measure-first-sa`) | 26 | Clean small gaps (`oven-steam-sa`) |
| 7 | Glass without lines (`clear-glass-sa`) | 17 | Grease on the stove (`stove-grease-iq`) | 27 | The third glass of tea (`third-cup-iq`) |
| 8 | Glass without lines, with the window vacuum (`clear-glass-iq`) | 18 | The drawer with everything in it (`everything-drawer-sa`) | 28 | A place for each towel (`towel-place-sa`) |
| 9 | The kitchen five minutes before guests (`before-guests-sa`) | 19 | Herbs that stay fresh longer (`dry-herbs-sa`) | 29 | Write the address so the driver finds it (`order-check-iq`) |
| 10 | Same-size pieces cook together (`same-size-sa`) | 20 | Where the desk lamp goes (`desk-light-sa`) | 30 | Weekend plans (`weekend-plan-sa`) |

Every file name goes on with `-reel-a-v1`.

## 6. Accounts and permissions: exact clicks

All accounts in the **final** brand name (due 2 January), in **US dollars**, time zone **Asia/Riyadh**. Currency and time zone cannot be changed later. Labels move; where a label was not confirmed it says so.

**Meta (Instagram, Facebook)**
1. `business.facebook.com` → the dropdown under Home → **Create a business portfolio**.
2. Create the Facebook Page. On Instagram: Settings → Account type and tools → **Switch to professional account** → Business. Then Edit profile → Public business information → Page → **Connect**.
3. Settings → Accounts → **Ad accounts** → Add → Create a new ad account: USD, Riyadh (labels not confirmed). In its billing settings set an **account spending limit**.
4. Events Manager → create the Pixel; its number goes to Claude (it is public).
5. Only for the way "Directly" and for posting by the system: `developers.facebook.com/apps/creation` → **Create & manage ads with Marketing API** → Business. Then Settings → Users → **System users** → Add → give it the Page, the Instagram account, the ad account and the app → **Generate new token** with: `ads_management`, `ads_read`, `business_management`, `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`. The token is shown once.
6. Supabase → the project → Edge Functions → Secrets: `META_ADS_TOKEN`, `META_AD_ACCOUNT`, `META_PAGE`, `META_INSTAGRAM`, `META_PIXEL`. Never in a chat.

**Snapchat**
1. `ads.snapchat.com` → sign up as a business. Ad Accounts → **+ New Ad Account**: USD, Riyadh.
2. Menu → **Public Profiles** → Create Profile (ads need it).
3. Check that the free credit is in this account, its amount, its end date and that it works for Saudi Arabia and Iraq. **Add no card**; if one is demanded, set the account's spending limit to the credit.
4. Only for "Directly": Business Dashboard → Business Details → **OAuth Apps** → + OAuth App (needs the role Organization Admin; the secret is shown once). Its permission `snapchat-marketing-api` covers reading and writing. The one-time sign-in for the refresh token is done together with Claude.
5. Secrets: `SNAP_CLIENT_ID`, `SNAP_CLIENT_SECRET`, `SNAP_REFRESH_TOKEN`, `SNAP_AD_ACCOUNT`, `SNAP_ORGANIZATION`, `SNAP_PROFILE`, `SNAP_PIXEL`.

**TikTok (now only for free posts)**: Profile → Menu → Settings and privacy → Account → **Switch to Business Account**. An ad account only after the first winner; then Business Center → Accounts → TikTok accounts → Add, with "Deliver ads".

**Creatify**: connect the Snapchat and Meta ad accounts inside Creatify, only this shop's. Then the key `ADS_SESSION_KEY` as in `ADS-CREATIFY.md`.

**Posting:** Instagram and Facebook can be posted by the system. Snapchat opens posting to approved partners only, and TikTok is unlikely to approve an app for one shop, so for these two Telegram sends the file, the text and the link.

**Music:** none, our own, or licensed for ads. Never an app's own music library in an ad.

## 7. 29 December: the ONE list

It replaces the step lists of `OFFERS-SYSTEM.md`, `PRODUCT-PAGE`, `ADMIN-PAGES`, `OWNER-CHANNEL` (827), `TAAGER-DEALS` (832), `ORDER-SAFETY` (831) and gives `MAIN-PICTURES-2026-12-27.md` its place. All database steps with the workflow **Staging SQL**, one at a time, `kind=migration` unless it says test. **Never between 03:15 and 04:05 UTC.** Stop at the first failure.

**A. Begin**
1. Owner: write that the work may start.
2. Claude: confirm that the Supabase allowance has reset, read the database size (limit 400 MB), and see that every "Studio pictures upload" run ended with 0 failed.
3. Claude: list the migrations already applied; skip those below.

**B. Off sale first**
4. `20261229060000`, `070000`, `080000`, `090000`, `100000`, `110000`, `111000`, `113000` (all beginning with 20261229). **Leave out `20261229112000`**: it would approve sa 21359, which stays off the store.

**C. The system** (C in one go, finished before 03:15 UTC: the merge publishes the nightly code by itself)

5. Bring `main` into this pull request if it moved, wait for green checks, take it out of draft, merge it. Close 799, 801, 812, 818, 826, 827, 831 and 832 if GitHub has not marked them merged.
6. Migrations in this order: `20261230090000`, `20261230100000` (read its notices: products under 12.5%), `20261231090000`, `20261231100000`, `20261231110000`, `20261231120000`, `20261231121000`.
7. See that **Deploy Yawmiyati Brain** is green for the merge. Only then `20261231122000`: it switches the work after a sync on.
8. `20261231140000`, `20261231141000`, `20261231150000`, `20261231151000`, `20261231152000`, `20261231153000`, `20261231154000`, `20261231155000`, `20261231156000`, `20261231157000` (stock of bundles; bundles that were hidden by mistake come back), `20261231158000` (one version per store), `20261231159000` (in sync with Taager). The order matters: 159000 reads what 157000 adds.
9. Workflows, in this order: **Deploy owner pages function**, **Deploy owner channel functions**, **Deploy ads function**.
10. `kind=test`: `product-page-status-test.sql`, `owner-channel-test.sql`, `taager-changes-test.sql`, `order-safety-test.sql`, `taager-sections-test.sql`, `ads-core-test.sql`, `ads-stock-test.sql`, `taager-categories-test.sql`, `taager-bundle-stock-test.sql`. All roll back.
    Found by `ads-core` on the real database (29 December): apply `20261231170000_ads_stops_first.sql`, then run `ads-core`, `ads-stops-first`, `ads-stock`, `taager-categories` and `taager-bundle-stock`. Stops run first and wait for no price check; a price that could not be checked is "not confirmed" and its video does not start.
11. **ON HOLD (owner, 29 December): do NOT apply `20261231160000_snapshot_timing_back.sql`.** It would put the snapshot timing back (`revert-egress-2026-12-29.sql`). Its file is already on main, but it waits for the owner's yes. Since part C a refresh of all five stores takes about 34 seconds instead of 12 to 16. Leave it out and go on with step 12. The faster refresh is live since 29 December; the owner said again that step 11 stays on hold: `SESSION-24.md`, section 4.
12. Storefront QA with at most 30 pages per store, the shopping probe, Lighthouse. Open `/admin`, Analytics, Products: ordering off in five stores, ads and posts off, every amount empty. Settings → "Taager sync" → More says "Not checked yet" until the first sync.

**D. Owner's settings, about 30 minutes**

13. Telegram: create the bot, save `TELEGRAM_BOT_TOKEN`, Settings → Connect Telegram (`OWNER-CHANNEL-2026-12-27.md`). Type `help`, `stores`, `stock`; compare two figures with `/admin`.
14. Switch the customer form on, send one message from one store, press "Done" in Telegram.
15. Settings → Order protection: read the limits, decide on "Decide waiting orders for me". Set up the robot check (`ORDER-SAFETY-2026-12-27.md`, section 5).
16. Settings → Dollar rates: check Egypt 54 and Iraq 1515 and their date; read how many products fall under the ad level.

**E. Corrections and pictures** (`MAIN-PICTURES-2026-12-27.md`, steps 2 to 7)

17. The two functions in one pull request, then the lists store by store: UAE, Oman, Iraq, Egypt, Saudi Arabia; in each store corrections, corrections 2, main pictures. Count after each list. Leave sa 21359 out of `corrections/6-sa.sql`.
18. The extra pictures, then after each store `store_integrity_check` and `store_picture_check` must show 0; at most 30 live pages per store.
19. Hide sa 14562 and sa 21508 (`main-pictures/7-hide-two.sql`).

**F. Taager**

20. Owner: replace both Taager bookmarks (`TAAGER-SYNC-V11-2026-12-28.md`, after its test was read by Claude); the boxes must say **sync v12** and **add-all v9**.
21. Owner: sync, stores `all`, mode `full`, Live link on. About 3 hours; it continues if it is interrupted. This fills the starting point; changes are told from the second sync on.
22. Claude: compare the Telegram message with `/admin`; read the result table of each country: complete, or why not. Later syncs: `quick`, once a day.

**G. New products**

23. The prepared products, one store at a time, Egypt first, waves of 50 (`SESSION-22.md`, line 35), with its checks after the first wave. Owner: "Taager add all" after each day.
24. Run `scripts/ad-candidates.ts`; the best go to Duet for the market check.

**Not on 29 December, each needs the owner's yes:** ordering, any amount for ads, the ads and posts switches, Creatify credits, contacting Taager, indexing. The Saudi and UAE test orders follow `LAUNCH-PLAN.md`; **there is no Iraqi test order**.

**Undo:** switches off in Settings stop ads and posts at once (with Creatify, also pause by hand). `cron.unschedule('yawmiyati-ads')` and `cron.unschedule('yawmiyati-after-sync')` in a migration stop the clocks.

## 8. To switch ads on later, in this order

1. The accounts of section 6 are ready, the Pixel works (`ADS-READINESS.md`), ordering is on in Saudi Arabia, two openings of a product that passes are in the list.
2. Settings → Ads → Set up ads: who runs Snapchat; the free credit (left, end date); Snapchat a day and a month; all together a day and a month; then "Start ads".
3. Telegram asks "Start a test". Nothing runs before "Start it" and the second yes.

## 9. Tests

| What | Result (28 December, local) |
|---|---|
| `bun scripts/ads-month-sim.ts`: a pretend month with the real decision code and the real database functions, against greedy pretend platforms. A winner, a loser, a false winner whose orders are refused, a price change at noon, stock running out, the credit ending, a platform down, two taps at once, a wrong Iraqi order, Creatify, clicks | about 67,100 checks over 711 pretend hours, 774 orders, all passed |
| The most that was spent against each limit (made-up limits) | Snapchat 79.99 of 80 a day; Meta 99.98 of 100 a day; together 158.65 a day; card 0.00 |
| 83 rollback-only SQL tests on all 409 migrations | passed |
| Unit tests | 2,244 passed |
| `taager-deals-sim.ts` | 607 checks, 191,238 baskets, none loses |
| `order-safety-sim.ts`, `owner-channel-sim.ts` | 147 cases and 49 checks passed |
| `taager-sync-qa.cjs`, `taager-sync-run-qa.cjs`, `taager-add-all-qa.cjs`: both Taager buttons in a real browser, five countries, made-up pages | passed |
| `owner-pages-qa.cjs`, `admin-simple-qa.cjs`: the admin pages in a real browser at 1280 and 390 px | 0 problems |
| Guards, build, `deno check` of all nine functions, visitors' reads at 500 products per store | passed; slowest read 5 ms |

New checks on every pull request: the pretend month (job `ads-month`), `ads-core-test.sql`, and the sync button.

Not proven until real accounts exist: the platforms' real answers, Creatify's real answers, Taager's real list pages, and every figure against real data.

## 10. Delivery, stock and locks (owner's five points, 28 December, later)

1. **The delivery we pay.** The profit for ads loses one delivery fee as soon as one piece alone reaches the store's free amount. If the live amount cannot be read, the fixed one counts; if a daily price runs, the lower result counts. Two faults were found and corrected: without the live amount the fee was not taken off, and the profit of a **real** delivered order never lost the delivery we paid.

| Product | Price today | Reaches 239 SAR alone | So |
|---|---|---|---|
| SA 21986 | 299 SAR | yes | we pay 28 SAR of delivery (about $7.47), taken off before the $12 test |
| SA 19998 | 279 SAR | yes | the same |
| SA 21985 | 229 SAR | no | the shopper pays delivery, nothing is taken off |

   Prices are from the store's page data. The test uses these prices with made-up costs. **Whether each product passes is not known yet**: Taager's cost is only in the real database. Step 24 says it on 29 December.
2. **Pieces left** (`taager_pieces`): Taager's `remainingQuantity` where it fits the listing's range, else the lower end of the range. Expected orders a day: our real sales, or the ad budget divided by the most the owner pays per order, whichever is more. Under 14 days: no new ad and no higher budget. The older rules stay: at least 20 pieces, and 7 days at the speed Taager sells it.
3. **Running low** (`ads_stock_watch`): one Telegram message a week per advertised product. With real daily orders (at least 5 pieces on 3 different days of the last 7) it suggests a lock at Taager: the link, and 14 days of real sales but never more than what is left. The owner sends it. No code sends or presses anything at Taager.
4. **Iraq** has no quantity: every question and page says "quantity unknown". An ad starts only when Taager was read in the last 24 hours; that is checked in the daily choice, at the tap, and again when Creatify or Snapchat makes the ad. A running ad does not stop because the sync grows old. **For the owner: sync in the morning on days when an Iraqi ad may start.**
5. **Sync button v10**: after the six lists, read exactly as in v9, it opens `/<country>/recommendations` and only scrolls. With products it is kept as the extra list `list:recommendations`; empty is normal. It changes no rank. After the owner's test of v9 the button became v11: `TAAGER-SYNC-V11-2026-12-28.md`.

## 11. Open questions

- **For Taager, later:** at which rate does Taager pay out Egyptian pounds and Iraqi dinars in dollars? Unknown; it changes what an order really earns.
- How long does a Snapchat sign-in last without use? Not found in its documentation. If it ends, Telegram says that Snapchat does not answer.
- Smallest visitor list for Meta and Snapchat ads: not confirmed.

## 12. Bundles, one change everywhere, in sync (owner's eight points, 28 December, evening)

All details, the table of places and the list of offers that are not Taager's: `ONE-CHANGE-2026-12-28.md`.

1. **Bundles** (`20261231157000`): stock from Taager's flag and from the pieces, recalculated when a piece changes; "pieces unknown" is sold, never advertised.
2. **Sync v12**: an empty list that had products in the last 7 days is "not sure" and keeps the old one.
3. **Preorder** is `merchantInfo.preorderable`; it never means in stock.
4. **One version per store** (`20261231158000`): no two places show different figures. Tested by `scripts/one-change-sim.ts`: 14 changes and 8 failing steps in 5 stores, 17 places.
5. **In sync with Taager** (`20261231159000`): in `/admin` (Settings → Taager sync → More) and in the Telegram message after a sync.
6. **Offers that are not Taager's** are listed for the owner's decision; nothing was deleted.
