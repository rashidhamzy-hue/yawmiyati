# Road to 10 (30 December 2026)

**Read and plan only.** Nothing was merged, migrated, deployed, switched, sent or bought. This file replaces the order of work of every older plan (master plan of 28 December, risk audit part C, `SESSION-25.md` "order of work"). The rules in `CLAUDE.md` still hold.

- Read at commit `463e401` (main, after pull request 879). Database, UptimeRobot and the live store read on 30 December between 10:50 and 11:30 Beirut, with light reads only.
- This repository is public. Security weak points, fraud limits, costs, profits and customer data are **not** in this file. The owner has them in the chat. Where a figure is left out it says "(chat)".
- Marks: **[A]** = already in the risk audit, **[N]** = new here, **[C]** = found by attacking the plan as a competitor, **[D]** = found as a disappointed customer.
- Deadlines: **O** = before the first real order, **Ad** = before the first ad, **M1** = in the first month, **Never**.

**The picture in three sentences.** The shop window is good (about 7 of 10). The counter behind it has never served anyone: 0 orders, 0 order attempts and 0 owner test orders in the database. And nothing yet brings a buyer in or back: no name decided, no social account, no ad account, no way to reach a customer after the order.

---

## A. The scores

Overall today: **about 4.5 of 10.** A score is my judgment; the evidence is fact.

| # | Area | Score | Evidence (30 Dec) | What 10 looks like | Missing |
|---|---|---|---|---|---|
| 1 | Product choice | 6 | On sale: sa 1,061, eg 264, iq 221, ae 93, om 90 (`public_snapshot`). Strong rules. No sale ever, so no product is proven. Iraq's home leads with a portable sink, and shows air coolers and a cooling umbrella in December | Each store's top 20 come from our own delivered orders, are in season, and have stock for 30 days | Season in the ranking; a first list of 10 ad products per country checked for price and stock |
| 2 | Prices | 5 | Never-a-loss rules and a nightly audit. Old market evidence on 95 products (sa 58, eg 22, ae 12, iq 2, om 1). Two dollar rates live at once in Egypt and Iraq (`store_commerce_facts` against `reporting_rates`). Three price systems in the code (floor, flexible level, smart pricing off and unfinished). No check against a sync file with wrong figures | One rate with a date, one price system, a guard on jumps, ad products checked against real shops and against other Taager sellers | Jump guard, one rate, ad-product checks |
| 3 | Offers | 6 | Only Taager's real offers, no fake discount: no crossed-out product price anywhere except 4 real Taager sales in Saudi Arabia. All 20 lines of `taager_offer_trust` say "listed": none is proven. 703 Saudi quantity prices where the rule gives about 238 | Every kind of offer proven by an order; quantity choice only where people buy several | Proof by test order; the 238 rule |
| 4 | Pictures | 8 | 0 unapproved, 0 broken, 0 look-alikes; four picture steps applied today; weak ones never featured (4 to 10% of a store) | The same, plus a short video on every ad product | Video on ad products |
| 5 | Arabic | 7 | Dictionaries and guards per market. No native speaker has read a page or the helper's dialects | Read once by a native reader in each ad country | Two readers (Saudi, Iraqi) |
| 6 | Home | 6 | First shelf right under the hero, sections, daily offers, questions. Same hero and headline in all five countries. Consent bar sits on the lower shelf on a phone. The first shelf leads with products at 399 and 799 SAR while the daily offers are 55 to 95 SAR | In season, per country, first shelf at prices most people pay | Season, a country line in the hero |
| 7 | Search | 8 | Measured: precision at 5 of 0.95 or more on 263 queries in five stores | Also measured on words real shoppers type | Real queries after launch |
| 8 | Product page | 7 | Clear "total at the door", fixed order bar, gallery, benefits, questions, helper. The page I walked (sa 12949) showed no similar products at all. One-step order is built and off | Order form on the page, a shelf of true alternatives, video on ad products | Switch on one-step; never an empty end of page |
| 9 | Cart | 5 | A 55 SAR gas gauge is offered three camping items at 189 SAR each as "add to your order": chosen to reach free delivery, not because they fit | Add-ons from the same need, cheaper than the main product, or none | Rule for add-ons |
| 10 | Order | 2 | `orders` 0, `order_attempts` 0, `store_test_orders` 0, `ordering_switch_log` 0. The audit measured that a Saudi order runs out of time; the fix is running | 30 real orders with 0 lost, 0 double, each under 3 seconds | Everything in sessions S1 and S5 |
| 11 | After the order | 3 | Thank-you page, order lookup and status timeline are built, off or unproven. `order_status_map` holds 7 guessed names. No message ever goes to the customer | The customer always knows the next step without asking | Proven statuses; "we tried to call you" |
| 12 | Delivery news | 2 | Statuses are read once a night. Oman and Iraq state no delivery time | Status within the hour; a date range per city | Faster reading; real times from the first 30 orders |
| 13 | Returns | 4 | Windows are published. Who pays for the way back is not said. Saudi Arabia and UAE refund "to the bank account" (who asks a cash customer for it?). Egypt's refund way unknown. 13 open questions to Taager | One real return done in each open country | Return inside the UAE test; Taager's answers |
| 14 | Support | 5 | Helper, message form and cases are on; 3 messages ever, 0 cases. One person. A daily limit per store refuses everybody once reached | Sender-based limit, safety messages always pass, answer inside a day | Audit rows 37, 73 |
| 15 | Repeat purchases | 1 | No way to reach a buyer again. A rating can only be given from the browser that ordered, and most ad visitors order inside an app's own browser | A buyer hears from us once after delivery and can follow us | Follow links on the thank-you page; later one-way messages |
| 16 | Trust | 3 | Honest wording is a real strength. No seller name, address or contact on any page; no reviews; no social account; new domain | A named seller, a contact, real counts of delivered orders, real ratings | Seller line (lawyer), contact, real counters |
| 17 | Speed | 6 | Lab figures only; `/sa/offers/today` scores 80 with a layout jump of 0.437. No measurement on a real phone in Iraq or Egypt | Real-phone figures per country, green | Field data from the first visitors |
| 18 | Accessibility | 7 | Skip link, labelled fields, contrast script, right-to-left review of 26 December | Tried once with a phone's screen reader | One spoken walk |
| 19 | SEO | 5 | Structured data, sitemaps, correct 404, 410 and 301 are built. Indexing off. New domain, same products as other Taager sellers, name may change | Indexed under the final name | The name |
| 20 | Ads | 3 | Rules, limits and stops built and simulated. No account, no video, no pixel live, credit not here, name open | One product per country that earns after ads | Accounts, creatives, caps inside the platforms |
| 21 | Social | 0 | No account exists | A profile that looks alive when an ad is tapped | The name, then nine first posts |
| 22 | Tracking | 5 | Built; eight switches off. Never compared with one real order | One purchase counted once per platform, equal to our database | Test mode in S6 |
| 23 | Learning | 3 | Scorecards and reports exist; nothing to learn from | Decisions from 20 finished orders per product | Orders |
| 24 | Stock | 6 | Stock control is merged and its tables are in the database (so `CLAUDE.md` section 2 is out of date); off in all five stores; the moment Taager takes a piece is unproven; Iraq has no counts | On in every open store, moment proven | Test order; one stock rule for doubtful orders **[C]** (chat) |
| 25 | Sync | 5 | Good checks on half lists. One Mac, one person. No jump guard. "In sync" said no in five stores on 29 December | A second person has done it; a bad file is held | Helper's first sync; jump guard |
| 26 | Admin | 6 | One short page, analytics, products, desk | The gate in red and green on top | Gate view (S3) |
| 27 | Telegram | 7 | On. Lives in the same database as the things it warns about | A loud alarm from outside as well | Phone alarm from the monitors |
| 28 | Security | 4 | (chat) | (chat) | (chat) |
| 29 | Privacy | 5 | Honest page. It does not say how long an order's name and address are kept or where; the 180-day clean-up is off | Page equals practice | Two sentences; clean-up on |
| 30 | Backups | 5 | Every two weeks on the free plan; one restore tested on 29 December. Order sites' own backups unknown | Daily copy of the order tables; one order-site restore | S3; owner's picture from Hostinger |
| 31 | Costs | 7 | Inside the owner's limit (chat). No alarm before a free limit is reached | Alarm at 60 and 80% of each limit | S3 |
| 32 | Money | 3 | No payout ever; every payout line typed by hand; all cash of five countries sits with one partner; the way from five wallets to one bank account is unproven | Each payout compared line by line; one withdrawal arrived | First payout; comparison |
| 33 | Legal | 2 | No seller identity on the site. Saudi law asks for it also from sellers abroad (sources below). No lawyer asked yet | Written answer per open country, and the page follows it | One hour with a lawyer |
| 34 | Calendar | 4 | Ramadan and Eid are in `learn/seasonal.ts`. Chinese New Year is not. Delivery sentences never change. The launch now lands on Ramadan | Dates move the ranking, the ads, the delivery sentence and the alarms together | S2 |

### The walks, short

**Five shoppers on a 500-pixel screen (ordering is off, so each walk ends at the cart; the rest is read from code).**

| Shopper | What works | Where she stops |
|---|---|---|
| Riyadh, from a Snapchat ad | Picture, price, total at the door and "order now" are on the first screen | "Ordering opens soon". With ordering on: two pages to order, because one-step is off. Nobody says who sells |
| Dubai, from Google | Clean page, 24 to 48 hours stated | Not findable: indexing off. 93 products |
| Muscat | Fee and returns clear | No delivery time at all |
| Cairo | Honest line "the parcel cannot be opened before paying" | That line plus no reviews and no named seller is a hard sell. Refund way unknown |
| Baghdad | Pairs with a real saving on the home page | Summer products in winter; no delivery time; nobody can test this country |
| All, after the order | Thank-you text about the call is written | An unknown number calls; no message; a missed call ends silently; second purchase starts from zero |

**The owner.**

| Day | Works | Breaks |
|---|---|---|
| Normal | Sync, Telegram, short admin page | Three stores had a red nightly line this morning (`brain_health`: eg, om, sa) and it is easy to get used to |
| Viral | Stock control math is proven on a practice copy | It is off; statuses come once a night; the order site and the Taager link are unwatched; a retry storm is untested |
| Sick | Runbook 10; late-sync rules | No helper has ever done a sync; a helper's bad file would be applied |
| Month end | Desk and reports exist | Nothing to compare: payout lines are typed by hand, rates differ, no list of bills |

### Research, with sources

- **Seller identity is law in Saudi Arabia, also for sellers abroad.** The E-Commerce Law (Royal Decree M/126) asks a shop to show its name or an identifying mark, its address unless it is registered with an authentication body, its contact details and its register name and number if it has one. Law text: https://misa.gov.sa/app/uploads/2025/07/E-Commerce-Law.pdf · reach abroad: https://tamimi.com/law-update-articles/add-to-cart-new-e-commerce-law-in-saudi-arabia · summary: https://docs.zonos.com/landed-cost/saudi-arabia-ecommerce-law . This is not legal advice; it is the reason the lawyer comes before the first Saudi order.
- **Ramadan is expected to begin on Monday 8 February 2027, Eid al-Fitr on 9 or 10 March**, both subject to the moon sighting. https://gulfnews.com/living-in-uae/ask-us/ramadan-2027-eid-al-fitr-eid-al-adha-uae-public-holidays-1.500712923
- **Chinese New Year is Saturday 6 February 2027.** Freight forwarders describe a slowdown from about 9 to 16 January and a real stop of four to six weeks. https://www.sekologistics.com/en/resource-hub/knowledge-hub/china-to-uk-shipping-lunar-new-year-2027/ · https://www.newbuyingagent.com/resources/chinese-new-year-2027-february-6-the-china-production-schedule-survival-guide . Whether Taager's stock depends on it is not proven.
- **Ramadan is a peak and it moves to the night.** DHL reports Gulf online sales 30 to 50% higher in Ramadan: https://www.dhl.com/discover/en-ae/e-commerce-advice/e-commerce-trends/ramadan--a-season-of-opportunity-within-e-commerce . Visa's data show the share of Saudi card spending between 22:00 and 04:00 rising from 17.6% to 35.0%: https://usa.visa.com/partner-with-us/visa-consulting-analytics/economic-insights/bustling-ramadan-night-time-economy.html
- **Messages after a cash order.** Only sellers of such tools publish figures (for example 30 to 40% fewer returned parcels: https://www.egrow.com/en/blog/whatsapp-cod-order-confirmation-guide). No independent figure was found. So this plan does not rely on it; our own delivered share decides (item 27).
- **The named competitor.** Souq Waffar's Saudi listing shows a crossed-out price and a "-50%" badge on every product and a "golden hour" banner, with no seller name, no phone and no visible reviews (read 30 December). We will not copy the badges. It means our honest price looks dearer beside theirs in the same ad feed, so ad products must be chosen where our delivered total wins without a badge (item 17).

### The audit, challenged

**Out of date since it was written**
1. Row 38 "no outside monitor": two exist and are up (`/api/health`, `/api/health/orders`). They alarm by e-mail only; the phone part is still open.
2. Row 8 "879 is a draft": it is merged, and its tables are in the database. `CLAUDE.md` section 2 still says "not applied". Documents drift within hours; item 9.
3. "Name decided on 2 January": the decision is postponed without a date.

**Exaggerated**
1. Row 16, "300 orders in 5 minutes before the first ad". A first ad test brings a handful of orders a day. The test belongs before any budget is raised, not before the first ad.
2. Rows 61 and 62, a second supplier. Agreed that nothing is built. One page of "what if Taager stops" in the first month is enough.
3. The gate with 17 lines and waivers. One person will not keep 17 lights green. Part G cuts it to 9 machine lines and 3 owner lines.
4. Row 2, prices ten times too low. Real and cheap to close, but unlikely: the figures come from Taager's own pages. It is not among the top five.

**Missed**
1. Nobody ever pressed the owner's own test order, in any store. It goes nowhere, costs nothing, and would have shown the slow order weeks ago.
2. Whether the business earns: break-even ad cost against the delivered share, delivery fee beside cheap products, the dollar rates (chat).
3. The name blocks ad accounts, social accounts, e-mail, indexing and trust, and it has no date.
4. All paid visitors arrive inside an app's own browser, where storage is lost. The rating and the order lookup depend on that storage.
5. One stock point found by thinking as a rival. **[C]** (chat)
6. No limit on orders per day in a country that nobody can test (Iraq, Oman, Egypt). The first customers are the test, without a cap.
7. No return inside the test order. No word on who asks a cash customer for a bank account.
8. Repeat purchases: nothing at all.
9. The cart's add-ons and the missing season.
10. The public repository gives a competitor the whole playbook, this file included. **[C]**
11. The helper's answers on returns are promises. They were tested on 315 pretend talks and never read by a native speaker.

---

## B. Everything missing, ranked

Ranked by money or risk against effort. Effort: S = hours, M = a day, L = several days.

| # | Item | Why | Effort | When | Session |
|---|---|---|---|---|---|
| 1 | Owner's own test order in all five stores, today's speed written down **[N]** | Free proof of the whole price step | S | O | owner + S1 |
| 2 | Orders cannot be lost: keep the customer's details encrypted until the order site confirms, send again by itself, one answer in 2 seconds **[A 17, 19, 21, 22]** | The only fault that loses a customer for good, worst on the best day | L | O | S1 |
| 3 | Test-day sheet corrected; a test window in the gate **[A 28]** | The written steps are refused by the live guard | S | O | S1 |
| 4 | One-step order on in Saudi Arabia and UAE before the test order **[N]** | The test must use the form customers will use | S | O | S1 |
| 5 | A connection sign alone never cancels an order **[A 47]**; one stock rule for doubtful orders **[C]** (chat) | A promise "received" must not end in silence | M | O | S1 |
| 6 | Test orders: UAE, then Saudi Arabia: two products, one quantity price, one pair, one return **[N: the return]** | Proves charge, delivery fee, status names, stock moment, refund way | M | O | S5 |
| 7 | Seller line and contact on every store, as the lawyer words it **[A 65, N: the law]** | Law in Saudi Arabia; ad platforms and shoppers look for it | S | O | owner + S4 |
| 8 | Dry order every 15 minutes; order sites read every 30 minutes; alarm when Taager's mark is missing **[A 25, 29]** | Otherwise the first sign is a customer after days | M | O | S3 |
| 9 | One "state" report from the database that every session reads first; `CLAUDE.md` section 2 points to it **[N]** | Documents were wrong the same morning | S | O | S2 |
| 10 | Guard on jumps in a sync file **[A 2, 3, 71]** | One bad file reprices a store | M | O | S2 |
| 11 | One dollar rate with a date for Egypt and Iraq **[A 57]** | Floors are lower than believed (chat) | S | O for those stores | S2 |
| 12 | The launch gate, cut to 12 lines (part G) **[A]** | A rule nobody can step around | M | O | S3 |
| 13 | Daily copy of the order tables; alarms at 60 and 80% of each plan limit; phone alarm **[A 39, 40, 42]** | Orders are what we owe people | M | O | S3 + owner |
| 14 | A cap on orders per day in a store without a proven delivery **[N]** | First customers are the test in Iraq, Oman, Egypt | S | O for those stores | S3 |
| 15 | Account safety and code lock **[A 48, 50]** | (chat) | S | O | owner |
| 16 | The name, final **[N]** | Blocks accounts, social, e-mail, indexing | owner | Ad | owner |
| 17 | Ten ad products per country: fresh price check at real shops **and** at other Taager sellers in the ad libraries; stock until 15 March; a video **[N] [C]** | Our price must win in the feed without a badge; Chinese New Year and Ramadan fall together | M | Ad | S6 |
| 18 | Walk in the in-app browsers of Snapchat, TikTok and Instagram on two real phones **[N]** | Every paid visitor arrives there | S | Ad | S6 + owner |
| 19 | Caps and end dates inside each ad platform; three more stops (visits without orders, failed orders rising, Taager mark missing) **[A 54]** | Our own stop lives in the database that may be down | M | Ad | S6 |
| 20 | Cart add-ons that fit **[N]** | Today they look careless and add nothing | S | Ad | S4 |
| 21 | Season in the ranking; a country line in the hero **[N]** | Summer goods in winter waste the first screen | M | Ad | S4 |
| 22 | Calendar: Chinese New Year, Ramadan hours, Eid delivery sentences and "late" alarms **[A 34, 63, 64]** | Ads start three weeks before | M | Ad | S2 |
| 23 | Recall list; message limit per sender; safety words always pass **[A 10, 37, 73]** | Needed with hundreds of buyers | M | Ad | S3 |
| 24 | Native readers, Saudi and Iraqi: 20 pages and 30 helper answers each **[N]** | Promises in dialect nobody read | owner | Ad | owner |
| 25 | Quantity choice only where people buy several (703 to about 238 in Saudi Arabia); the 26 page figures without a source **[planned]** | Fewer choices on an ad page; honesty | S | Ad | S2 |
| 26 | Repository private **[C]** | The playbook is public | S | Ad | owner + S6 |
| 27 | Measure the delivered share on the first 30 orders; if it is under the break-even share (chat), add one-way order messages **[N]** | The largest lever on profit, but only our own figure may decide | M | M1 | later |
| 28 | Thank-you page: follow links; real counters "delivered orders" once 50 exist **[N] [D]** | The only free way back to a buyer | S | M1 | S4 (links), later (counters) |
| 29 | Rating by order number and phone, not only from the ordering browser **[N] [D]** | Otherwise almost no rating ever arrives | S | M1 | later |
| 30 | Payouts compared line by line; a limit on what Taager may owe before ads slow down **[A 30, 59]** | All cash sits with one partner | M | M1 | later |
| 31 | One missing product after the order: owner's rule, then three buttons **[A 24]** | Rare while orders are few | M | M1 | later |
| 32 | 300 orders in 5 minutes on a practice copy **[A 16]** | Before a budget is raised | M | before scaling | later |
| 33 | Admin in blocks; clearer Telegram texts; phone check in the message form **[planned]** | Comfort, not safety | M | M1 | later |
| 34 | The prepared products (about 1,870), UAE first, then Iraq, Egypt **[planned]** | Ads sell a handful; the UAE is thin | L | M1, when no other database session runs | later |
| 35 | One page "if Taager stops" **[A 61]** | One partner for everything | S | M1 | later |
| 36 | Smart pricing: finish or delete, decided on real payout figures **[N]** | A third price system nobody runs | M | M1 | later |

### Remove or simplify

| What | Why | When |
|---|---|---|
| `/admin/details` and the old owner components behind it | A second admin nobody opens | S4 |
| About 50 merged branches; pull requests 835, 838, 864 (content is on main) | Noise; a session already pushed to a wrong branch once | S2 |
| The scheduled task "Yawmiyati daily product wave" | It carries rules of 15 December | owner, today |
| Function `yawmiyati-whatsapp` while there is no number | Unused door | S3 checks if it is deployed, then removes it |
| Eight tracking switches | One switch per platform is enough | S6 |
| The 17-line gate with waivers | Part G | S3 |
| Daily "decide for me" on held orders | Replaced by item 5 | S1 |
| Refresh every 20 minutes (`20261231160000`) | On hold since 29 December and not needed | delete the file in S2 |

### Never, and why

- Fake discounts, timers, invented reviews: the owner's rule, and the honest page is our difference from the named competitor.
- Keeping a visitor's details before she sends the order: no way to contact her, and a privacy cost.
- Online payment, accounts, wishlist, loyalty: decided on 13 December; nothing has changed.
- Our own stock or samples: decided.
- A second supplier built now: weeks of matching for a risk that one page covers.
- A tag manager, session recording: weight and privacy for nothing we need.

### Two of the owner's fixed choices, argued

1. **"The company name is not shown publicly."** Planned with it: the brand name as identifying mark, an address and a contact e-mail. But Saudi law lists name or mark, address and contact as duties also for sellers abroad (sources above), and adds the register name "if any". Whether the brand alone is enough is the lawyer's answer, not ours. If the answer is no, Saudi ordering does not open without the name.
2. **"No WhatsApp number for now."** Planned with it. Item 27 says when it comes back to the table: only if our own first 30 orders show a delivered share under break-even. A send-only number needs no one to answer it.

---

## C. The one order of work

Seven sessions. **Only S1, S2, S3 and S5 change the real database, and never two at once.** S4 and S6 touch the storefront and documents only and may run beside them.

| Step | Session | Changes the database | May run beside |
|---|---|---|---|
| 0 | Order speed fix (running; not planned here) | yes | nothing |
| 1 | **S1** Orders that cannot be lost | yes | S4 |
| 1 | **S4** The shopper's side | no | S1, S2, S3 |
| 2 | **S2** Right figures, right dates | yes | S4 |
| 3 | **S3** Seeing, stopping, the gate | yes | S4, S6 (code only) |
| 4 | **S5** Test orders, with the owner present | yes | nothing |
| 5 | **S6** Ready for ads | no (switches only, with the owner's yes) | later sessions |
| later | Products, admin blocks, payouts, rush test | yes, one at a time | – |

All sessions: Opus 5.6. No Fable session is needed: nothing here is a design or language judgment that the tests and two native readers do not cover.

---

## D. The prompts

Each prompt is complete. Paste it into a new Claude Code session on this repository.

### S1: Orders that cannot be lost

```
Model: Opus 5.6. Repository rashidhamzy-hue/yawmiyati. You may change the real database through Staging SQL; no other session may do so while you work. Never between 03:15 and 04:05 UTC.

GOAL: from now on no order can be lost, doubled, or cancelled in silence, and the test day of 5 January works.

READ FIRST: CLAUDE.md; docs/handoff/ROAD-TO-10.md (parts B and G); docs/handoff/RISK-AUDIT.md on branch claude/elegant-pascal-9r6o5i, rows 15 to 28 and 47; STOCK-CONTROL.md; ORDER-SAFETY-2026-12-27.md; ONE-STEP-ORDER.md; G1-RUN-SHEET-UAE.md. Trust the code and the database over any document. Confirm first that the order speed fix is merged and applied; if not, stop and say so.

WORK, each as its own pull request, in this order:
1. Outbox: the customer's name, phone and address are kept encrypted (key outside the database) from the moment she sends until the order site confirms; then deleted, at the latest after 7 days; never in a log or in Telegram. Send again by itself after 1, 5 and 15 minutes, then hourly. The customer gets one clear answer within 2 seconds from our own record.
2. The attempt number survives a reload (tab storage). The retry finds an order by our own number, not by time.
3. A basket with one closed product names it and offers "remove and continue".
4. A sign of connection alone never cancels an order: it is sent or it waits for the owner. Remove the automatic decision after a day. Apply the stock rule for doubtful orders that the owner pastes below this prompt.
5. The sentence for a late sync reaches the order page.
6. Rewrite G1-RUN-SHEET-UAE.md for the live guards (taager_offer_watch first), add the Saudi sheet, and add to both: a second product, a quantity price, a pair, the four stock readings of STOCK-CONTROL.md section 6, and one return.
7. ONE_STEP_ORDER on for sa and ae.

TESTS: order site off for 2 hours with 50 orders: all 50 arrive later, once each. Reload in the middle: one order. 1,000 orders, the 5th is found. 200 real-looking orders behind one address: 0 cancelled. order-safety-sim, stock-control-sim (oversold 0), order-journey-sim, support-eval, basket-sim, access-closed all pass. On a like-live practice copy one order takes under 1 second, 50 at once under 3.

STOP AND ASK when: the owner has not written yes to keeping details for up to 7 days; a test needs a real order; a migration fails twice; anything would switch ordering on.

UNDO: every migration has its undo file in docs/handoff; the outbox has an off switch that returns to today's behaviour.

REPORT: docs/handoff/SESSION-27.md with what changed, the test numbers, what is not proven, the owner's exact clicks. Update CLAUDE.md. Never write a supplier figure, a fraud limit or a weak point into the repository.
```

### S4: The shopper's side (storefront only)

```
Model: Opus 5.6. Repository rashidhamzy-hue/yawmiyati. You change NO database: storefront code, dictionaries and documents only. Other sessions are changing the database; do not run Lighthouse or a live check beside a nightly run.

GOAL: the things a shopper sees that cost orders or trust today.

READ FIRST: CLAUDE.md; docs/handoff/ROAD-TO-10.md (part A rows 6, 8, 9, 15, 16, 29 and part B); docs/ARABIC-STYLE.md; DESIGN-SYSTEM.md; cart-closer.ts, recommendations.ts, seasonal.ts, page-copy.ts, customer-service-copy.ts.

WORK:
1. Cart "add to your order": only products of the same need (section or measured relation), never dearer than the dearest product in the cart; when none fits show the store's pairs, or nothing. Keep the free-delivery line.
2. Season: a product marked for another season never leads the home page or a first shelf (use seasonal.ts and the section data; no model call). One short country line in each hero.
3. A product page never ends empty: when no true alternative exists, show the section's best four.
4. Prepare, switched off, one place for the seller line and the contact address in the footer, terms and privacy pages; the words come from the owner after the lawyer's answer. Add two privacy sentences: how long order details are kept, and in which countries. Add the sentence on who pays for a return only when the owner confirms it.
5. Thank-you page: follow links, shown only when an account exists in brand config.
6. Remove /admin/details and the components only it uses.
7. Fix the layout jump on /sa/offers/today.

TESTS: verify, responsive, offer-system, said-once, search-relevance (both), related-products, market dictionaries, contrast. New tests: a cart with one cheap product never shows a dearer add-on; a winter date never puts a summer product first. Shop probe before and after; pictures to qa-shots at 390 and 500 pixels for all five stores.

STOP AND ASK when: a change needs a migration; a sentence would state something not confirmed; a test must be weakened to pass.

UNDO: each point is its own pull request; revert the pull request.

REPORT: docs/handoff/SESSION-28.md, with before and after pictures and the probe numbers.
```

### S2: Right figures, right dates

```
Model: Opus 5.6. Repository rashidhamzy-hue/yawmiyati. You may change the real database through Staging SQL only after session S1 has reported done; write code before that. Never between 03:15 and 04:05 UTC.

GOAL: a wrong file, an old rate or an old document cannot move a price or mislead a session; the calendar moves the store.

READ FIRST: CLAUDE.md; docs/handoff/ROAD-TO-10.md; RISK-AUDIT.md (branch claude/elegant-pascal-9r6o5i) rows 2, 3, 34, 57, 63, 64, 71; TAAGER-SYNC-V11-2026-12-28.md; after-sync.ts; markets.ts; learn/seasonal.ts; SESSION-25.md points 3 and 4.

WORK:
1. Jump guard: each sync file is compared with the one before. If the middle change of a store is large, or one product more than halves or doubles, the old price stays, the file is held and the owner is asked once on Telegram. Limits live in the database, not in the repository.
2. One dollar rate per store with a date, used by prices, floors, reports and ads. A warning when it is older than 7 days or has moved 5%. A changed rate moves prices by the existing 5%-a-night rule. Do not choose Iraq's or Egypt's rate yourself: ask the owner.
3. Calendar: add Chinese New Year (6 Feb 2027) to seasonal.ts; per country, dates that change the delivery sentence, the "late" alarm and the ad push together for Ramadan and Eid; a mark on the reports for those weeks.
4. A function store_state_report() that returns every switch, trust line, stock rule, rate, last sync, last nightly result and open gate line for the five stores. CLAUDE.md section 2 is replaced by "run store_state_report()" plus the few facts that are not in the database.
5. Quantity choice only for products people buy several of (quantity-type.ts); the 26 page figures without a source: record the source or remove the figure.
6. Delete merged branches except main, brain-session, qa-shots; close pull requests 835, 838, 864; delete migration file 20261231160000 (never applied).

TESTS: a file with all figures divided by 10, multiplied by 10, and one product divided by 10: no selling price moves. Rate moved 10%: floors follow, prices step. Clock set to 5 March: new delivery sentence, no false "late". price-audit 0 new flags; smart-pricing-sim, one-change-sim, basket-sim, taager-deals-sim, daily-loop pass. Compare all five stores before and after as in SESSION-24 section 4.

STOP AND ASK when: S1 is not done; a store's product count on sale changes by more than 2%; a rate must be chosen.

UNDO: undo file per migration; the guard has an off switch.

REPORT: docs/handoff/SESSION-29.md.
```

### S3: Seeing, stopping, the gate

```
Model: Opus 5.6. Repository rashidhamzy-hue/yawmiyati. Database changes through Staging SQL, only after S2 has reported done.

GOAL: we see a break within 30 minutes, ads stop without us, and ordering cannot open without proof.

READ FIRST: CLAUDE.md; docs/handoff/ROAD-TO-10.md part G; RISK-AUDIT.md rows 10, 25, 29, 37 to 45, 54, 70, 73 and part D; UPTIME.md; DATABASE-BACKUP.md; OWNER-CHANNEL-2026-12-27.md.

WORK:
1. Dry order every 15 minutes per open store: every step without saving. Two failures: Telegram, ads stop.
2. Order sites read every 30 minutes; Taager's mark missing 60 minutes after an order: alarm; three in a row: ads stop and ordering pauses with an honest sentence.
3. The gate of part G: table launch_proofs, function launch_gate(store), the existing opening guard refuses with the red lines by name; a test window (one store, 2 hours, owner's yes); red and green on top of /admin.
4. A cap on orders per day for a store whose first delivery is not proven; the number is set in /admin.
5. Daily encrypted copy of the order tables to R2; one restore test in CI.
6. One daily line per plan limit (database size, data out, requests, function calls) with alarms at 60 and 80%. A red nightly line is said again every day until green.
7. Recall: one function that hides a product in all stores, stops its ads and unsent orders, and lists its orders for the owner. Message form: limit per sender, never per store; an order number with the right phone or a safety word always passes.
8. Check whether yawmiyati-whatsapp is deployed; if so, remove it.

TESTS: break one order step on the practice copy: alarm within 30 minutes. Pretend order site without Taager's mark: alarm within 90 minutes. For each gate line: make it red, try to open by /admin and by plain SQL: refused with the right name. 500 messages with 10 about injury: all 10 arrive first. Pretend limit at 61%: one message. access-closed passes.

STOP AND ASK when: anything would open ordering or contact a customer; a monitor would need a paid plan.

UNDO: undo file per migration; cron.unschedule for each new job.

REPORT: docs/handoff/SESSION-30.md, and the owner's clicks for the phone alarm.
```

### S5: Test orders (owner present)

```
Model: Opus 5.6. Repository rashidhamzy-hue/yawmiyati. The owner is in the chat and has written yes for each real order. Only this session touches the database.

GOAL: prove with real parcels what no test can: charge, fee, statuses, stock moment, refund.

READ FIRST: CLAUDE.md; ROAD-TO-10.md parts E and G; the two run sheets rewritten in S1; STOCK-CONTROL.md section 6; SUPPORT-2026-12-28.md section 4; TAAGER-ONLY-OFFERS-2027-01-02.md.

WORK, UAE first, Saudi Arabia two days later:
1. Before: launch_gate(store) green except the three test lines; backup by hand; open the test window.
2. The owner's friend orders on a phone through the one-step form: two products, one with a quantity price, one pair, a second phone number. Write down every screen, the seconds, and Taager's stock number at the four moments.
3. Follow it: order site, Taager's mark, the call (time, number shown, what was asked), each status name, the amount at the door, the day the wallet shows it, the amount.
4. In the UAE the friend returns one product: how, who pays, how the money comes back.
5. Set from proof only: status names, stock moment, each offer kind's trust, delivery times. Anything that differs from our page: fix the page first.

STOP AND ASK when: any amount differs from the page; the order does not reach Taager within 60 minutes; a status name is unknown.

UNDO: close the test window; taager_offer_trust_set(store, kind, 'off', note).

REPORT: docs/handoff/SESSION-31.md with a table "expected / seen" and the gate lines that turned green. No amount of cost or profit in the repository.
```

### S6: Ready for ads

```
Model: Opus 5.6. Repository rashidhamzy-hue/yawmiyati. No database migration; switches only with the owner's written yes.

GOAL: the first ad can run without hurting the store or the money.

READ FIRST: CLAUDE.md; ROAD-TO-10.md parts B, E, G; ADS-SOCIAL-2026-12-28.md; ADS-READINESS.md; TRACKING.md; BRAND-RENAME.md; market-check-verdicts-ads-2026-12-26.md.

WORK:
1. Ten ad products for Saudi Arabia, then Iraq, UAE: a fresh delivered-price check at real shops, a look at what other Taager sellers ask for the same product in the platforms' public ad libraries, stock enough until 15 March at the measured rate, a video from Taager's own material. A product that fails one is not advertised.
2. Tracking in test mode: one purchase counted once per platform and equal to our database. One switch per platform instead of eight.
3. A cap and an end date inside each platform for every ad; three more stops: visits without any order, failed orders rising, Taager's mark missing.
4. With the owner on two real phones: the full walk inside the Snapchat, TikTok and Instagram browsers: consent, order form, thank-you, order lookup after closing the app.
5. The rename, if the name is final: BRAND-RENAME.md end to end.
6. Count this month's build minutes and make the repository private if they fit the free allowance.

TESTS: ads-month-sim, ads-stops-first, tracking-once, tracking-feeds, reconcile pass. A pretend day of 200 visits and 0 orders: stopped. Database off: the platform's own cap holds.

STOP AND ASK when: any step would spend money, publish a post, or open an account.

REPORT: docs/handoff/SESSION-32.md with the ten products per country and why each passed.
```

---

## E. The calendar

**15 January moves. The honest date for the first real customer is Monday 25 January 2027, in Saudi Arabia and the UAE.**

Why: (1) the proof chain of a test order is long: order, call within up to 3 days, delivery in 2 to 5 days, wallet a day later, and the return after that; a test on 5 January is fully proven around 16 to 18 January. (2) Four sessions must change the order path first, one at a time. (3) The ad credit is not expected before the end of January, and the name is open, so 15 January would open a shop that nobody can reach. Moving the date costs no sale.

| Date | What | Who |
|---|---|---|
| Wed 30 Dec | Owner's clicks 1 to 5 of part F. Speed fix finishes | owner |
| Thu 31 Dec | Sync before 17:10 Beirut. Start S1 and S4 | owner |
| Sat 2 Jan | S1 done. Start S2 | |
| Sun 3 Jan | Owner's own test order in all five stores (it goes nowhere) | owner, 10 minutes |
| Mon 4 Jan | S2 done. Start S3 | |
| Tue 5 Jan | UAE test order (S5) | owner + friend in Dubai |
| Thu 7 Jan | Saudi test order | owner + friend in Riyadh or Jeddah |
| Fri 8 Jan | S3 done. Lawyer's hour this week | owner |
| 9 to 16 Jan | Parcels arrive, wallet compared, UAE return. Slowdown before Chinese New Year begins | S5 |
| Sun 17 Jan | **Last day for the name.** Without a decision the store launches as Yawmiyati and keeps that name for at least six months | owner |
| Mon 18 Jan | Ad and social accounts created under the final name. Start S6 | owner |
| Sun 24 Jan | Go or no-go from `launch_gate('sa')` and `('ae')`. Paid database plan | owner |
| **Mon 25 Jan** | **Ordering and indexing on: Saudi Arabia, UAE.** A small learning budget of the owner's own money on two products (amount in the chat) | owner's yes |
| Mon 1 Feb | Ads on credit in Saudi Arabia, if the credit has arrived and one product has delivered. Iraq opens with the daily cap | |
| Sat 6 Feb | Chinese New Year: no product is scaled that lacks stock until 15 March | |
| Mon 8 Feb | Ramadan expected. Ads and the owner's check move to the evening; reports marked | |
| Mon 15 Feb | Oman and Egypt open with the daily cap and no paid ads, if Taager has answered the refund question for Egypt | |
| Wed 3 Mar | Last day of the Eid push (6 days before, as `seasonal.ts` says). Delivery sentences change | |
| 9 or 10 Mar | Eid al-Fitr. Couriers pause | |
| Mon 15 Mar | Review of the first seven weeks. Decision on Egypt ads, messages (item 27), products | owner |
| Sun 21 Mar | Arab Mother's Day | |

If a line slips, the date slips. The list does not get shorter.

---

## F. The owner's tasks

**Today (40 minutes)**
1. Two-step sign-in with an authenticator app, recovery codes on paper: your e-mail first; GitHub → Settings → Password and authentication; Supabase → Account → Security; Cloudflare → My Profile → Authentication; Hostinger → Profile → Security; Telegram → Settings → Privacy and Security → Two-Step Verification.
2. GitHub → the repository → Settings → Branches → Add rule → `main` → tick "Require status checks" (`verify`, `database`) and "Do not allow force pushes". Do not tick "Require approvals".
3. UptimeRobot app on your phone → sign in → Settings → Notifications on → open each of the two Yawmiyati monitors → Alert contacts → add the phone. Pause one monitor for six minutes: the phone must ring.
4. Cloudflare → Workers & Pages → Plans: send one word, Free or Paid.
5. Claude → Scheduled tasks → "Yawmiyati daily product wave" → Delete.
6. Write in the chat: "Yes, an order's name, phone and address may be kept encrypted for up to 7 days."

**This week**
7. Sun 3 Jan: sign in to `/admin`, then in each of the five stores put one product in the cart and send the order. The order page says "test mode": nothing goes to Taager. Count the seconds until the answer and write them in the chat.
8. Book one hour with a lawyer who knows Saudi and UAE consumer law. Take the 11 questions of the audit, part E, and the first source in part A.
9. Hostinger → Websites → `ops-sa` → Backups: is there one from last night? WordPress → Updates: are automatic updates on? One picture, no names.
10. Tell your two friends the days: Dubai 5 January, Riyadh or Jeddah 7 January.
11. One helper does one sync while you watch and presses "Stop ordering" once.

**By 17 January**: the name. **18 January**: the accounts, with the clicks of `ADS-SOCIAL-2026-12-28.md` section 6. **24 January**: Supabase → Organization → Billing → Change plan → Pro, spend cap on. **Before the first ad**: GitHub → Settings → General → Danger Zone → Change visibility → Private, when S6 says the minutes fit. Two native readers.

---

## G. The launch gate

Ordering in a store opens only when every line is green. No waiver, except the test window for lines 3, 4 and 5.

| # | Proof | Proves itself by |
|---|---|---|
| 1 | A dry order passes in under 3 seconds | the robot order, last 10 tries |
| 2 | An order survives a dead order site | the CI result stored with the live code version |
| 3 | A real order reached Taager and was charged as our page said | S5, then the last real order |
| 4 | Every kind of offer in use is confirmed | `taager_offer_trust` |
| 5 | Status names are settled; the stock moment is proven | S5 |
| 6 | Stock control on; sync fresh; no sync file held | existing rules, S2 |
| 7 | Nightly run green twice in a row | `brain_health` |
| 8 | A copy of the order tables from the last 26 hours | backup workflow |
| 9 | Every plan limit under 80% | daily line |
| 10 | *Owner:* the phone rang in a test alarm in the last 30 days | button |
| 11 | *Owner:* two-step sign-in everywhere; a second person can stop the shop | ticked with a date |
| 12 | *Owner:* the lawyer's answer for this country is on file and the page follows it; the refund way is known | date |

**Ads** need four more: a counted purchase equal to our database; a cap inside the platform; one product that passed item 17; one delivered order in that country (Iraq: the daily cap instead).

---

## H. What I could not check

| What | How to find out |
|---|---|
| Whether the order speed fix is merged: no open pull request shows it | The running session's report |
| The order form, thank-you page and lookup on a real phone: ordering is off | S5 |
| The store inside the Snapchat, TikTok and Instagram browsers | S6, two phones |
| Real speed on a phone network in Iraq and Egypt | First visitors; PostHog timings |
| The other four home pages in full, category and search pages by eye: I walked Saudi Arabia and Iraq | S4's pictures |
| The policy pages as served (the reader was refused by robots rules); I read their source | S4's pictures |
| What other Taager sellers ask for our products | S6, ad libraries |
| Cloudflare's plan; Hostinger's limits, backups and updates; GitHub build minutes | Part F, points 4 and 9; S6 |
| When Taager takes stock, its status names, its charges, its refund ways, its Ramadan and Eid hours, the payout rate, how five wallets pay into one account | S5, the first payout, and the questions to Taager after the owner's yes |
| Whether Taager's stock depends on Chinese New Year | Taager, same letter |
| Whether the brand alone satisfies the Saudi duty to name the seller; tax; each other country | The lawyer |
| Whether the name "Yawmiyati" is registered as a mark in the five countries | The lawyer, or each country's public register |
| The project tests: I did not run them again | Each session runs its own |
