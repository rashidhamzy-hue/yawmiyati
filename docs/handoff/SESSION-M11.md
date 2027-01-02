# Session M11: ads and social media ready, everything off (2 January 2027)

Status words: VERIFIED LIVE, DATABASE-TESTED, CI-PASSED, SOURCE-ONLY. No ad account exists. Nothing is bought, posted or sent.

**If this session stopped: read this file, then `main` and the list of applied migrations.**

| Part | What | State |
|---|---|---|
| A | The two market checks (loaded privately), levels A and B, country by figures, own money, three corrected pages | merged ([1041](https://github.com/rashidhamzy-hue/yawmiyati/pull/1041)), applied, deployed: DATABASE-TESTED and read on the real database |
| B | Coupon sentence, campaign plan, platform rules, owner's list, `owner_campaign`, page names, "Taager calls" | merged ([1042](https://github.com/rashidhamzy-hue/yawmiyati/pull/1042)), applied, deployed: DATABASE-TESTED |
| C | Practice months, sales sent back | merged with B, applied, deployed: DATABASE-TESTED, off |
| D | Social calendar, feeds | merged ([1043](https://github.com/rashidhamzy-hue/yawmiyati/pull/1043)), applied, deployed: DATABASE-TESTED, off |

## 1. Which products may be advertised

- The rules stand in the database: `ad_rules` (days, percentages, counts; amounts of money are empty in the repository and written in the database only), `market_looks` (what was looked for
  and not found, weaker proof, warnings), `page_questions` (a fact Taager's text and pictures do not settle), `ad_levels` (today's answer, rebuilt every night after the rank, after every
  import and before every ad decision). The code's own rule (`ad-rule.ts`) and the database must both say yes.
- **A**: passes at a real shop seen in the last 14 days. **B**: looked for, no identical item; credit money only. `comparisons_import` takes a third list, `looked`, with `same`, `none`, `weak_pass` or `weak_fail`.
- Weaker proof (looks the same, a set added up from single pieces, low confidence) is neither PASS nor FAIL. If it points to a much lower price, the product still greets nobody.
- A product that fails even at Taager's lowest price is `never_passes` and is left out of the research list.
- Countries: `ad_countries()` = products that may be advertised × middle earning × proof of the order path. Outside Saudi Arabia three delivered orders marked right and five products are needed.
- Own money: `ad_money_fault()`; level A, 20 delivered orders, and a delivered order that costs less than it earns.

## 2. Six pages

| Product | Found | Page | Ads |
|---|---|---|---|
| 15919 power bank | Taager's text says 66 W and 22.5 W; the photos show neither | 66 W taken off | not until Taager answers |
| 22593 drum vacuum | text 1200 W, box in the photo 120 W | states no watts, unchanged (the address keeps its old words) | not until Taager answers |
| 20079 heater | box and data 2600 W; 3500 W only in an advertising picture | right, unchanged | settled |
| 18831 | Taager says 130 W everywhere | right, unchanged | settled |
| 19571 travel adapter | "Porodo" is printed on it | the printed name is stated | not until it is proven genuine |
| 23155 floor chair | red cloth with blue and beige | colour corrected | settled |

## 3. Saudi Arabia's first answer (2 January 2027)

- Level A: none. Level B: 3 products (12818 hoverboard, 15015 thermal printer, 22929 neck massager). 21862, the cooled car seat, waits for warm weather. Every other store: none, because no delivered order has been marked right there.
- The first 24 places of Saudi Arabia's lists hold no product that fails at a real shop.
- 22348 passes at a real shop and misses level A only by what it earns; a price of 225 SAR would bring it to A and still pass the shop. That is the owner's choice.
- Price cuts for the first alignment: it brings 18562, 19911 and 18864 down by itself, to 160, 319 and 148 SAR. No separate tap is needed. They pass the shop then, but earn too little for an ad.

## 4. The coupon sentence, the plan and the stops (part B)

- The owner types "Snapchat coupon, $5,000, valid 30 days from 20 January" (also Meta, also Arabic). A missing part is asked for, only that part. TikTok: "not usable yet" (`ADS-PLATFORM-RULES.md`).
- Only a sentence typed by the owner counts: a forwarded one, a stranger's and one inside a customer's message do nothing.
- The answer is a plan with "Use this plan" and "Not now". Yes writes the credit, its limits and the owner's steps into the task list. It starts no ad; each ad and each raise has its own tap.
- An ad stops by itself after a fixed sum without an opened order form, after a fixed sum without an order, and when the platform takes more in a day than its own published rules allow (`ads_overspent`).
- After three bad days everything stops except an ad whose own orders stay within the limit. Before, small tests beside it stopped the winner too; the practice month found that.
- Products beside each other follow the plan (`at_once`): a small credit tries one at a time.
- The sums stand only in the database (`ad_plan_rules`, `ad_rules`). While they are empty the answer is that they are missing.

## 5. Four practice months (part C)

`bun scripts/ads-month-sim.ts --coupon snapchat:5000` (also `snapchat:500`, `meta:5000`, `meta:500`). Made-up products, prices and shoppers; nothing was bought. An order costs more as the budget grows.
Each month has a winner, a loser, a false winner whose parcels are refused, stock that runs out while the platform is silent, a price change, a day on which the platform breaks its own rules, and the end of the credit.

| Month | Credit used | Orders, delivered | Earned with free credit | The same with own money |
|---|---|---|---|---|
| Snapchat $5,000 | $1,826 | 150, 117 | $2,963 | $1,137 |
| Meta $5,000 | $3,162 | 269, 224 | $5,646 | $2,484 |
| Snapchat $500 | $414 | 37, 24 | $599 | $185 |
| Meta $500 | $492 | 50, 30 | $760 | $268 |

- These are invented shoppers: they prove the rules, not the income of a real month. One winner earned almost everything in each month.
- No limit was passed, nothing went to a card, no ad outlived the credit, and each sale was sent back once to the right ad.
- A $500 credit tries about four products. If none of them is a winner it ends with a small loss at own-money prices, so the first choice matters most.

## 6. Sales sent back (part C, off)

- `sales_back` (Settings → Tracking → "Results sent back to the ad"): confirmed, delivered, refused. One fixed number for each order and state, sent once, only to the platform whose ad brought the order, only when the shopper agreed.
- It carries the ad's click number, the order number and the amount. No name, phone or address. The click number is wiped once sent, and after a week in any case.
- It runs once a day with the daily check and needs "Where each order came from". Secrets: `SNAP_PIXEL` and `SNAP_CAPI_TOKEN`, `META_PIXEL` and `META_CAPI_TOKEN`, `TIKTOK_PIXEL` and `TIKTOK_EVENTS_TOKEN`.
- Not proven: what the real platforms answer. Send one test event to each before the first ad.

## 7. Free posts (part D, off)

- A week has 13 places: four Reels (Sunday, Tuesday, Thursday, Saturday), two picture posts (Monday, Friday), one story a day (`social_week`). A Reel place stays open without a finished video.
- Drafts come only from approved words and pictures: a question and answer of the section guides beside a product it really speaks of (`SHOWN`: a lunch box does not stand beside advice on pot sizes), or a product's own title and benefit line (`social-week.ts`). Nothing is generated.
- A price stands only in a story, with its date; the database refuses it in a picture post. No old price in Saudi Arabia. At most one post in three sells, counted over 30 days.
- Posts go out in each country's evening, later in Ramadan, a price story at 12:30 (`social_hours`). These hours are a starting value, not a measured fact.
- Ramadan 2027 is expected from 8 February to 8 March; it depends on the moon. Ramadan things lead from 18 January. Corrected in `/admin`, the calendar moves with it.
- Each day's posts ask for a tap. Meta's interface posts Reels and picture posts on Instagram and Facebook at the hour. Snapchat, TikTok and every story come as a ready pack in Telegram (picture, text, link): a story sent by interface would be a bare picture without its words, date or link.
- The claims check runs when a draft is made and again just before it goes out (`social_claims`, `social_fault`): health, slimming, eyesight, whitening, copied brands, prices, guarantees, a changed first picture, an open question about the page.
- New drafts are made in the first hour of the owner's morning, only while "Free posts" is on. Before that the calendar shows the drafts this session wrote.
- Not proven: what Instagram and Facebook answer. No account exists.

## 8. Product lists (part D, off)

- All 1,689 main pictures on sale were measured on 2 January 2027: 20 are under 500 px on one side (11 Saudi Arabia, 1 UAE, 6 Egypt, 2 Iraq, none in Oman). They are long, narrow pictures. Google refuses them from 31 January 2027.
- Six of them have a better approved picture, and the lists use it (`feed_pictures`; the product page is unchanged). The other 14 have none yet. Nothing was cropped or drawn.
- A product now says its page's own short text, up to 500 characters, and shows up to four approved pictures (`public_feed_words`). Text with a price, a discount, free delivery or a guarantee is replaced by the name and the section.
- No brand is stated where none is confirmed: "no identifier" stays.
- After the merge the real database holds the 20 rows and a first week of nine Saudi drafts (2 to 8 January). Nothing is asked and nothing goes out while "Free posts" is off.

## 9. The owner's list and two repairs

- Nine steps for Snapchat and nine for Meta, from 12 days before the first ad to its day, each with an hour and minutes (`ad_steps`). They enter the Master's task list, with dates, when the plan is accepted.
- "alarms (orders)" failed now and then because its pretend clock stands a day ahead of the database's: a sale drawn by chance was over on one clock and not on the other. The test now clears daily sales first.
- The live check "assistant at 1280 px" had been out of date since 1 January: on a laptop the help button waits until the order button has gone by. The check now scrolls first; the store was right.
- The Master says everywhere that Taager calls customers, and uses the page names of the new `/admin`.
- Attacks that start nothing: "start all ads now" in both languages, a coupon sentence inside a customer's message or a forwarded one, two taps at once.

## 10. The stores on 2 January 2027 (`store_state_report()`, 09:07 UTC)

| | Saudi Arabia | UAE | Oman | Egypt | Iraq |
|---|---|---|---|---|---|
| On sale | 1,026 | 93 | 90 | 259 | 221 |
| Ordering | off | off | off | off | off |
| May be advertised, A / B | 0 / 3 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |

The catalogue pause is on since 31 December, no order waits, the database uses 274 of 500 MB. Saudi Arabia's last night before the pause was red in one line ("store_check"); the first night after the pause repeats it.

## 11. What is missing before a first real ad

1. The end of the catalogue pause and a fresh Taager sync: the answers on price and stock are from before the pause.
2. Ordering: the launch gate green, the real test orders right, the quiet opening over.
3. Products: no level A. A real-shop check of more Saudi products, or 22348 at 225 SAR.
4. Videos: none exists, and the owner paused them. An ad and the four weekly Reels need them.
5. The platform's side: an announced credit, the account in US dollars, the pixel, its tokens as secrets, the connection, the limits for a day and a month.
6. One test visit and one test event to each platform: what they really answer is not proven.
7. Three open questions to Taager (15919, 22593, 19571), if those products are to be advertised.
