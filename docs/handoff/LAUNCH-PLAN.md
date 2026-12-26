# Launch plan: 29 December 2026 to the first week of ads

Written 26 December 2026. Nothing here is switched on by this file. No supplier cost, minimum price or profit figure is in it (public repository).
**Launch: 15 January 2027 at the earliest.** That date holds only if the four dates in bold below hold. If one slips, the launch slips with it.

Who: **Owner**, **Claude**, **Duet** (market checks), **Tester** (Hussein, UAE). **YES** = Claude does not start it without the owner's written yes on that day.

## The steps

| Date | Step | Who | Done when |
|---|---|---|---|
| | **1. Publishing** | | |
| Tue 29 Dec | The owner writes that publishing may start; Claude confirms that the Supabase monthly allowance has reset | Owner, Claude | **YES** received |
| Tue 29 Dec | Take the 13 products off sale, prepare the database, publish the first Egypt wave of 50 (with ad candidates 19927 and 22286) | Claude | All checks show 0; 30 live pages looked at |
| Wed 30 Dec | Saudi wave 1 (with 19466) and Iraq wave 1 (with 13509 and 23050), so that every ad candidate has a page | Claude | The 5 "ready" candidates are on sale |
| 30 Dec to 3 Jan | The other waves, one store at a time: Egypt (9 in all), Saudi Arabia (21), Iraq (5), Oman (2), UAE (2); stop before the database reaches 400 MB | Claude | About 39 waves, or the 400 MB stop |
| After each day's waves | Run "Taager add all" for the new products, at most 50 ids per block | Owner | Order-site check shows 0 missing |
| | **2. Supabase Pro** | | |
| **Mon 4 Jan** | Upgrade Supabase to Pro (costs money) | Owner | Pro shows in the account |
| 4 to 8 Jan | Publish what the 400 MB stop held back, then one full check of the live store | Claude | All 1,886 prepared products decided or live |
| | **3. Test orders** | | |
| Mon 4 Jan | Run Taager "sync" and "Taager add all" in the UAE account; agree a time with the tester | Owner | The UAE products are on the order site |
| **Tue 5 Jan** | UAE test order: ordering on for at most 2 hours, order placed, ordering off again (`G1-RUN-SHEET-UAE.md`) | Owner **YES**, Claude, Tester | The order is in Taager with the right products and total |
| 5 to 12 Jan | Confirmation call, delivery, cash paid, then a look at Taager's prices, delivery fee and wallet for that order | Tester, Owner | The amount paid at the door equals our page |
| By 13 Jan | One small test order each in Saudi Arabia, Iraq and Egypt, because each store has its own order site; needs a person in each country | Owner **YES**, Claude | Three orders reach Taager correctly |
| Same Iraq order | It contains one delivery-included product: this is the proof the ten Iraqi prices wait for. The UAE order alone proves it only if it holds such a product too | Owner **YES**, Claude | The shopper pays one amount, with no second delivery fee |
| After the UAE order | Connect order status to Taager's real status names; send the questions held for Taager | Claude; Owner **YES** for contacting Taager | Status of the test order is right in /admin |
| | **4. Market checks (Duet)** | | |
| **Sun 3 to Fri 8 Jan** | Check the 30 candidates, 16 of them at their new price; the ten for the first videos first (`market-check-ads-2026-12-26.md`) | Duet | 30 verdicts written |
| By 7 Jan | Make the nightly price step keep prices the owner approved, and count a delivery-included fee once in a pair | Claude | A nightly run leaves them unchanged |
| By 9 Jan | Put the passed new prices and their pairs live; replace failed products with a reserve | Claude | Price audit shows 0 flags |
| After the Iraq proof | Switch on the delivered prices for the Iraqi candidates that passed (`session-22/iq-delivery-included.sql`) | Owner **YES**, Claude | Page, basket and order show one price |
| | **5. Name and ad accounts** | | |
| **Sat 2 Jan** | Choose the final brand name and its domain; a new domain costs money and needs a DNS change | Owner **YES** | Name and domain written to Claude |
| 3 to 8 Jan | Change the name in the store, logo files, stored pages and Taager buttons (`BRAND-RENAME.md`) | Claude | No old name left on a page |
| Sat 9 Jan | Create the Snapchat and Meta business accounts, pages, ad accounts and Pixels under the new name; add the payment card | Owner | Two Pixel IDs given to Claude; access tokens saved only in Cloudflare |
| By 12 Jan | A WhatsApp number for customers, or a decision to launch without one (`WHATSAPP-CONNECT.md`) | Owner | Number connected, or "launch without" |
| | **6. Videos for the first 10 products** | | |
| Mon 4 Jan | Order one sample of each of the ten, in the order that Duet passes them (costs money) | Owner **YES** | Samples ordered |
| 4 to 6 Jan | A native speaker reads the scripts for Saudi Arabia, Iraq and Egypt | Owner | Lines corrected in the ads plan |
| 8 to 13 Jan | Film and cut 3 videos per product, 30 in all, from the scripts in `ADS-PLAN-2026-12-26.md`; the last card carries the new name | Owner; Claude checks words and prices | 30 videos that match their pages |
| | **7. Switches** | | |
| Tue 12 Jan | Pixels on in test mode (`ADS-READINESS.md`, section 5) | Owner **YES**, Claude | Page, product and basket events arrive once each |
| Wed 13 Jan | Checkout on in the ad countries whose test order passed | Owner **YES**, Claude | Order screen opens and an order reaches Taager |
| Wed 13 Jan | Check the purchase event with an ordinary order that is then cancelled (an owner test order sends no purchase event), and remove the test codes | Owner **YES**, Claude | One purchase counted once on each platform |
| Thu 14 Jan | Upload the videos for review, with the ads paused; check every price in a video against its page | Owner, Claude | All approved by the platforms |
| Thu 14 Jan | Indexing on, so search engines may list the store | Owner **YES**, Claude | robots, sitemap and one page per store checked |
| Thu 14 Jan | Go or no-go: the list below | Owner **YES** | Every line is "yes" |
| | **8. Launch** | | |
| **Fri 15 Jan** | First ads on, not earlier | Owner **YES** | Ads running |
| 15 to 21 Jan | The first 7 days, by the rules below; a short report each morning | Owner, Claude | A stop, keep or scale decision per product |
| Fri 22 Jan | Look at confirmed and delivered orders, then plan week 2 | Owner, Claude | Week 2 budget decided |

## The first 10 products

| Country | Products |
|---|---|
| Saudi Arabia (4) | 16772 vegetable cutter, 4989 furniture lifter, 21983 hand steam cleaner, 22517 spray mop |
| Iraq (3) | 16701 steam cleaner, 13631 window vacuum, 18243 wireless charger |
| Egypt (3) | 19927 travel backpack, 17016 espresso maker, 19847 hot air brush |

A product that fails its market check is replaced before its sample is ordered. Saudi reserve: 21178 thermos. Otherwise the next candidate of the same country.

## Go or no-go, 14 January

1. The test order in each ad country reached Taager with the right products, price and total.
2. The amount paid at the UAE door was the amount on our page.
3. Every advertised product passed the market check, is in stock, and has its final price on the page.
4. Every price and claim in a video matches its page.
5. A purchase is counted once on Snapchat and once on Meta.
6. The new name is on every page, account and video.
7. The owner knows who answers a customer who writes or calls.

If a country fails line 1, it waits and the others start. If line 2, 5 or 6 fails, nobody starts.

## The first 7 days of ads

**Budget (a proposal; the owner sets the final amounts).** Snapchat is the main channel. If a platform's own minimum is higher, start fewer products instead of spending more.

| Days | Snapchat | Meta | Most per day |
|---|---|---|---|
| 1 and 2 (15, 16 Jan) | 10 products, US$10 a day each, the 9 s video | nothing yet | US$100 |
| 3 to 7 (17 to 21 Jan) | the products still running, US$10 a day each | the same products, US$5 a day each, videos A and B | US$150 |

The most this plan can spend in the 7 days is US$950. Money moved to a winner comes from stopped products: the daily total never rises.

**The measure.** The *target* is the most we want to pay in ads for one order. The owner has the figure per country; it is not in this file. Count orders from our own `/admin`, not from the ad platforms. Decide once a day, in the morning, per product and country.

| Decision | When | What to do |
|---|---|---|
| **Stop now** | Out of stock, page or checkout broken, price in the video no longer true, or the platform rejects the claim | Pause at once, fix, then start again |
| **Stop** | Spent 3 times the target with no order; or 5 or more orders at more than 1.5 times the target each | Turn the product off for the week |
| **Change the video** | Spent 1.5 times the target with no order, and few people watch past the first 2 seconds or open the page | New first scene; the total limit above still counts |
| **Keep** | Anything between stop and scale | Leave budget and video alone |
| **Scale** | 5 or more orders at or under the target, over at least 2 days, and at least half of the finished confirmation calls said yes | Raise its budget by 30% a day, at most to double by day 7 |

- **An order is not a sale yet.** With cash on delivery only a delivered order earns. No product goes above double its budget before its first deliveries are known, about 22 January or later.
- **One change per product per day**, so that we can see what it did.
- **Whole campaign off:** 3 days in a row with a total cost per order above 1.5 times the target.

## What can move the launch

- **Name not chosen by 2 January:** accounts, video end cards and the domain all wait for it. Each day of delay moves the launch by a day.
- **UAE order not delivered by 12 January:** the money part is not proven, so the launch waits.
- **No tester in Saudi Arabia, Iraq or Egypt:** that country cannot start.
- **Samples late:** start with the products already filmed, not with all ten.
- **New ad accounts can be held for review by the platform:** creating them on 9 January leaves little room; earlier is better if the name is ready.
