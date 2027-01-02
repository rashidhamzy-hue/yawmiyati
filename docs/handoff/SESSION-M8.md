# Session M8: a new /admin (1 and 2 January 2027)

Status words: VERIFIED LIVE, CI-PASSED, SOURCE-ONLY. The owner's own guide is `ADMIN-GUIDE.md`. No migration, no database write, and no real switch was pressed.

**State, 2 January 2027: all three pull requests are merged and deployed.** VERIFIED LIVE signed out: all ten addresses answer, ask for the sign-in and show nothing else; the five shops
answer as before (1,363 requests). CI-PASSED with made-up data: everything behind the sign-in.

## 1. What stands where

| Page | Address | Main files | Pull request |
|---|---|---|---|
| Frame, Today, chat | `/admin` | `OwnerShell`, `OwnerChat`, `OwnerSimple`, `DayClock`, `Numbers` | [1035](https://github.com/rashidhamzy-hue/yawmiyati/pull/1035) |
| Orders, with the opening of each store | `/admin/orders` | `OwnerOrders`, `OwnerLaunch`, `OwnerTestOrders` | [1037](https://github.com/rashidhamzy-hue/yawmiyati/pull/1037) |
| Customers | `/admin/customers` | `OwnerCustomers`, `OwnerCustomer`, `OwnerDesk` | 1037 |
| Products | `/admin/products` | `OwnerProducts`, `OwnerPlace` | 1037 |
| Money, with what the stores cost | `/admin/money` | `OwnerMoney`, `OwnerCosts` | 1037 |
| Marketing: Ads, Content, Links | `/admin/marketing` (`#ads`, `#content`, `#links`) | `OwnerMarketing`, `OwnerAds`, `OwnerAdAdvice`, `OwnerAdTables` | [1038](https://github.com/rashidhamzy-hue/yawmiyati/pull/1038) |
| Insights | `/admin/insights` (`/admin/analytics` still works) | `OwnerAnalytics`, `OwnerLearned`, `StoreAndDays` | [1038](https://github.com/rashidhamzy-hue/yawmiyati/pull/1038) |
| Settings in five groups | `/admin/settings` | `OwnerSettings`, `OwnerMaster` | [1038](https://github.com/rashidhamzy-hue/yawmiyati/pull/1038) |

- Moved, not copied: the ads card from Settings to Marketing; ad verdicts and typed costs from Insights to Marketing; the gate from Settings to Orders; cases from Orders to Customers; free limits from Today to Money.
- **Nothing lost**: `src/test/owner-nothing-lost.test.ts` follows every function of `owner-pages-client.ts` to one of the eight pages and every function of `brain-client.ts` to a page the
  owner can open, and checks the old addresses. Four functions of `brain-client.ts` were used by no page before this session either; the test names them.
- Only on `/admin/details` (Settings, last line, "Older tools"): the helper's paid answers, the monthly AI budget, builds and approvals of the paid way, the switches of the nightly rules, taking off one offer, the wide table of rates.
- New question to PostHog: the page a visit began on and whether the visitor opened another (`entryQuery`). Pages that began fewer than 30 visits are not judged.

## 2. What was tested

- `scripts/owner-day-walk.cjs` with made-up data: five situations (building, open without ads, 80 orders with ads, a store is down, nothing at all), ten page views and the chat, at 360, 390, 768, 1280 and 1920 px:
  nothing scrolls sideways, every target can be tapped, no technical word, no "Reading…" that stays, no page error, nothing written without being asked. Signed out, no page shows anything or asks the database.
- `scripts/admin-simple-qa.cjs` and `scripts/owner-pages-qa.cjs`: 0 problems.
- The walk found and this session repaired: "Delivered" and "Ad spend" that stayed on "Reading…" when the Master's figures could not be read; "$0.00" where nothing was spent; small tap targets; "13 of 16 points green" in red.
- The new PostHog question was run once on the real data, read only: it answers.
- Two seconds: on the development server every page view but one stood within two seconds (the first Settings, 2.9 s, while the server was still compiling it). Signed in on the live site it is **not measured**: a session has no owner sign-in.

## 3. For session M11

- `owner_campaign(what, args)` is asked for with `plan`, `coupons`, `practice`, `calendar`. A card shows only when it answers `{says?: string, rows?: [{title, says?, at?, state?}]}`.
- The Master's texts still say "/admin → Ads", "Home" and "Type orders". `src/lib/store/master-words.ts` turns them into today's places on `/admin`; Telegram shows the old words until you take the new names over.

## 4. Open

- After every change in `_shared/owner/` the owner function must be deployed by hand (workflow "Deploy owner pages function"). Last done 2 January 2027, 06:22 UTC.
- **Signed in on the live site nothing was looked at**: a session has no owner sign-in. The owner's first look is the last test.
- The workflow "Staging storefront QA (live)" and the Lighthouse audit were not run after this deploy: nothing in the shops changed, and Cloudflare's daily requests are shared.
- The AI limit of each skill (`owner_master_ai`) has no field on the page: the paid model is off.
- Subscriptions have no amounts: nothing here can read those bills. Each has a link to its bill.
- Real orders, payouts and ads have never filled these pages: every busy picture is made-up data.

## 5. Honest score per page

| Page | Of 10 | Why not more |
|---|---|---|
| Today | 9 | the Master answers only by fixed rules |
| Orders | 8 | "Correct one order" is still a tool for a guide, not for a first look |
| Customers | 8 | never used with a real case |
| Products | 7 | long on a phone; 50 rows a page |
| Money | 8 | no amounts for subscriptions |
| Marketing | 7 | mostly empty until ads and posts run; the plan waits for M11 |
| Insights | 8 | the results of decisions need orders |
| Settings | 8 | twelve cards are many, though in five groups; some tools are still on the older page |
