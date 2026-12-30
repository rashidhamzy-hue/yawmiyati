# Risk audit: what the earlier plans missed (30 December 2026)

Read by a team that saw Yawmiyati for the first time. **Read only: nothing was changed, deployed, merged or switched on, and nobody was contacted.**
Code read at commit `23b076d`; database, Cloudflare, Hostinger, Supabase, Sentry and UptimeRobot read on 30 December.

- This repository is public. Weak points in security, fraud limits and customer data are written here in general words; the owner has the details from the chat.
- "Not known" means nobody proved it; the way to find out stands beside it.
- **I did not run the project's own tests again.** "Covered and proven" rests on their existing results or on a run named in the row.
- No order has ever been sent by a customer, so everything after "the order site has it" is unproven in all five countries.

**The one sentence to remember:** the shop window is strong and the order counter behind it is not ready. Measured today, a Saudi order would run out of time before it is saved; and when an order fails for any reason, nobody keeps the customer's phone number.

Proof is given as `file:line`. Migrations are written by their number (`20261231140000:180` = `supabase/migrations/20261231140000_*.sql`, line 180). `submit.ts`, `woo-order.ts` and `order-status.ts` are in `supabase/functions/_shared/order/`.

---

## A. All scenarios

**States:** **PROVEN** = covered and proven (practice copy or real) · **NOT PROVEN** = covered, never proven for real · **PARTLY** · **MISSING**.
"Now" in the notice column means within minutes by Telegram. Costs are described, never in figures.

### 1. Supplier data and prices

| # | What if | State | What happens today, and the proof | Who notices, how fast | What it costs | Smallest fix | Test that proves it |
|---|---|---|---|---|---|---|---|
| 1 | The sync brings half a list | PROVEN | A read with errors, or far smaller than the last full one, counts as partial; products are called "gone" only after full reads (`20261231120000:167`) | Owner, at the end of the sync | Little | None | Existing: `taager-sync-run-qa.cjs`, `taager-deals-sim.ts` |
| 2 | **All prices arrive ten times too low** | **MISSING** | The import takes any figure (`20261127090000:41`). The check for impossible figures compares a product with others **of the same file** (`20261210090000:199`), so a mistake in the whole file looks normal, and it looks only for *too high* a cost. New prices are then applied by the rules with no limit on the size of a change (live `brain_reprice_apply_rules`; `after-sync.ts:48`). I ran the real `reprice()` with made-up figures: a tenfold drop lowers the selling price by **64 to 79% in all five countries**, and calls it "a lower price now fits" | Nobody is stopped. The price audit judges by the same wrong cost, so it shows 0 flags | A loss on every order until somebody looks, or orders Taager refuses | Compare each file with the previous one: if the middle change of a store is over about 25%, or a single product more than halves or doubles, keep the old price, hold the file, ask the owner | A sync file with all figures ÷10, ×10, and one product ÷10: no selling price moves |
| 3 | All prices arrive ten times too high | PARTLY | The current price no longer earns, so products are hidden and nothing is sold at a loss (same run: "pause"). A whole store can empty itself | Owner, by the empty store or next audit | A day or more of sales, ads running to hidden pages until they stop | Same as 2 | Same as 2 |
| 4 | Taager changes the shape of its pages | PARTLY | The bookmark reports missing fields; runbook 9. Depends on a person reading it | Owner, at the next sync | Sales stop after 72 hours without a sync | Fine as it is; add 6 | Existing QA with changed pages |
| 5 | The sync is late | PROVEN | Ads pause after 24 h (Iraq) or 48 h; ordering stops after 72 h (`20270107090000:35`, `:59`) | Telegram and a GitHub reminder | Sales stop | The order page does not yet say why it is closed (open in `SESSION-25.md`) | Existing `late-sync` test |
| 6 | The only person or computer that can sync is gone | PARTLY | One owner, one Chrome, one Taager login. `HELPER-SYNC.md` exists; no helper has ever done it | Reminder, but nobody to act | All five stores stop taking orders after 3 days | One helper does one real sync while the owner watches | Sync done from another computer |
| 7 | Taager's rules change without notice (fee, minimum, coverage) | PARTLY | Fees and limits are fixed figures in our store facts; only the test order compares them | Not known until a payout is wrong | Small loss on every order of that country | Monthly look at Taager's fee pages, with a "last checked" date in the gate (part D) | Date older than 35 days turns the line red |

### 2. Product, page, offer, visit

| # | What if | State | What happens today, and the proof | Who notices, how fast | What it costs | Smallest fix | Test that proves it |
|---|---|---|---|---|---|---|---|
| 8 | **A product goes viral, Taager runs out** | NOT PROVEN | On `main`: at most 6 pieces a line and nothing counts earlier orders. [PR 879](https://github.com/rashidhamzy-hue/yawmiyati/pull/879) closes it (reserve, safety stock, rush alarm); it is a draft, off, not merged | Today: customers, by an unhappy call | Orders that cannot be delivered, wasted ads | Merge 879 after the owner's yes; Taager's moment of taking stock comes from the test order | Its 500-order simulation; then the real test order |
| 9 | Other sellers empty Taager after our last count | PARTLY | 879 lowers it, cannot remove it; it says so itself. Iraq shows no counts at all | After the call | Same, smaller | More stock reads in a rush; ask Taager whether pieces can be promised | Real rush |
| 10 | A dangerous product was already sold to many people | **MISSING** | Taking it off sale is quick and tested. **There is no list "who bought it" and no way to tell them**: our database keeps only a code of the phone; the phone is on the order site. A customer who reports a shock or fire does reach the owner at any hour | Owner, by the first report | Injury, claims, trust | A recall button: hide in all stores, stop its ads, stop its unsent orders, list its orders and buyers for the owner, prepared Arabic text, note who was reached | A pretend product with 30 orders in 3 stores: all 30 listed, 0 others |
| 11 | A page makes a claim that is not true | PARTLY | Word rules, page check and picture rule on every publish. No licensed person ever read the health-type and electrical pages | A customer or an authority | Fine or removal (lawyer, part E) | Lawyer's sample of 20 pages | Written answer |
| 12 | 100 times more visitors | PARTLY | Pages are served from copies: 60 s fresh, 30 minutes when the database is silent (`public-edge.server.ts:6-10`). No visitor load has been measured on the real plan | See 40 | Empty pages | See 40 | Load test on a preview, never on the live store |
| 13 | Database down for more than 30 minutes | PARTLY | Catalogue copies end after 30 minutes; ordering, helper, forms, Telegram and `/admin` stop at once | **Nobody:** the Telegram bot lives in the same database, and no outside watch exists (row 38) | Every sale, plus running ads | Outside watch (38) | Watch pointed at a dead address rings the phone |
| 14 | A new release breaks the shop at night | PARTLY | Release goes out on merge; checks come before it, the live check after it is started by hand. Rolling back is in the runbook | Owner, by chance | Hours of sales | The outside watch and the canary (row 25) cover it | A broken preview is caught |

### 3. Cart and order

| # | What if | State | What happens today, and the proof | Who notices, how fast | What it costs | Smallest fix | Test that proves it |
|---|---|---|---|---|---|---|---|
| 15 | **One normal order, today** | **MISSING** | **A Saudi order cannot finish.** The order function gives each database question 10 seconds (`yawmiyati-order/index.ts:50`). Measured today on the real database with nothing else running: the prices for **one** product take **17 to 18 s** in Saudi Arabia (`order_catalog`, twice) and 5.6 s in Egypt; the offers question before it takes 8.2 s in Saudi Arabia. The answer would be "try again" for ever (`submit.ts:141-146`). Cause: both work out the offers of the whole store for each single order (`20261230100000:427`, `:555`). UAE, Oman, Iraq: not measured | **Nobody.** Ordering is off, no order was tried, and the health address does not run this step | Every Saudi sale; the test orders too | Work out only the products in the basket, or read the prepared copy and check each product live | Practice copy of real size: one order under 1 s, 50 at once under 3 s. A speed limit in the checks so it cannot come back |
| 16 | **Hundreds of orders in the same minutes** | **MISSING** | Because of row 15 every order keeps the small shared database busy for seconds. In Egypt two or three at once would already pass 10 s (estimate from the 5.6 s; not measured). All five stores, the nightly work, the sync and Telegram share this database | Customers | The best day of the shop becomes its worst | Row 15 first; then answer the customer from our own record and send to the order site afterwards | 300 orders in 5 minutes on a practice copy with a pretend order site: 0 lost, 0 double |
| 17 | **The order site fails or is slow in a rush** | **MISSING** | Name, phone and address are sent only to the order site; we keep a code of the phone (`submit.ts` header; `20261231140000:180`). If the site fails, the customer reads "try again", the order is marked failed, a case opens after 5 minutes (`20270103090000:292`). **The owner sees a number and no person: nobody can call, nothing is sent again** | Owner, now, but cannot repair it | The sale and the ad money of every order in that time | Keep the details encrypted in our database until the order site confirms (then delete), and send again by itself: after 1, 5, 15 minutes, then hourly | Order site off for 2 hours with 50 orders: all 50 arrive later, once each |
| 18 | All five order sites fail together | PARTLY | They are five sites in **one** hosting account; each is its own site only in name | As row 17 | All countries at once | Row 17 makes it a delay instead of a loss | As row 17, all five off |
| 19 | The order was taken, the customer is told "try again" | PARTLY | The browser waits 45 s; the server's steps can take longer together (10 s each, 15 s to create, up to 3 × 12 s to search: `woo-order.ts:65`, `:79`) | Nobody | Double order, or a customer who leaves although a parcel comes | With row 17 the answer comes in 1 to 2 s from our own record | Slow order site (14 s): customer sees one clear answer |
| 20 | Pressed twice | PROVEN | Same attempt number, one order (`20261231140000:180`, `:225`) | – | – | None | Existing `order-safety-sim.ts` |
| 21 | Page reloaded after "try again", then pressed again | PARTLY | The attempt number lives only in the page's memory (`use-order-send.ts:44`); a reload makes a new one. The second order is held as a repeat, not joined | Owner, as a waiting order | A call too many, or a double parcel | Keep the attempt number in the tab's storage until an answer comes | Reload in the middle: one order |
| 22 | More than 300 orders on one order site while a retry searches | PARTLY | The search reads at most 300 orders, then gives up (`woo-order.ts:74-88`) and answers "try again" for ever for that order | Owner, as "not sent" | Exactly the orders of a viral hour | Search by our order number, not by time | 1,000 orders, the 5th is found |
| 23 | One product of the order is gone | PARTLY | At checkout the whole order is refused without naming the product (`submit.ts:150`; `use-order-send.ts:89`) | Nobody | The other products are not sold either | Answer with the product's name and "remove it and continue" | Basket of 3, one closed: named, 2 sold |
| 24 | One product is gone **after** the order | **MISSING** | No partial order: nothing says whether Taager ships the rest, cancels, or what happens to free delivery and pair prices | Customer | A dispute at the door | Owner's rule (part E), then one case with three buttons: ship the rest, swap, cancel | Practice order with one missing line |
| 25 | Ordering breaks and nobody tries it | **MISSING** | `/api/health/orders` only asks whether the function answers, not whether an order could be made; the order sites are looked at once a night | First customer who complains; there is no phone number to call | Hours or days of ads without orders | A "dry order" every 15 minutes per open store: all steps up to, but without, saving. Two failures: Telegram, ads stop | Break one step on the practice copy: alarm within 30 minutes |
| 26 | Price, cost or offer changes between page and order | PROVEN | The order is priced again and a different total is shown before anything is sent (`submit.ts`) | Customer | – | None | Existing tests |
| 27 | Cost or minimum changes **after** the order | NOT PROVEN | We send a fixed total. Whether Taager accepts it, charges the new cost, or changes the amount at the door: **not known.** All 20 lines of `taager_offer_trust` still say "listed" | Owner, in the wallet, days later | Profit of these orders, or a wrong amount at the door | Test order; then compare every order's charge with ours by itself | Row 30's comparison |
| 28 | The owner opens ordering for the test on 5 January | PARTLY | The steps written in `G1-RUN-SHEET-UAE.md` **will be refused**: a later guard (`20270102090000:188`, live) stops opening while any offer kind in use is only "listed", and that is so in all five stores today. The guard is right, the sheet is old | Claude, on the test day, with the tester waiting | The test day | Update the sheet: mark each kind as "first five orders are compared" for that store first (`taager_offer_watch`). The owner's own test order cannot replace it: by design it never goes to the order site (`submit.ts:9-13`) | Rehearse on the practice copy |

### 4. Order site → Taager → call → delivery

| # | What if | State | What happens today, and the proof | Who notices, how fast | What it costs | Smallest fix | Test that proves it |
|---|---|---|---|---|---|---|---|
| 29 | **The order reaches the order site but never Taager** | **MISSING** | "Sent" means only that the order site has it. Statuses are read **once a night** (`yawmiyati-daily/index.ts:117`); a "stuck" case opens after **4 days**, or one "no news" case per store after 36 hours (`20270103090000:299-306`). Ads go on | Owner, after 1½ to 4 days | Every order in between: nobody calls the customer. Runbook: "no call within a day" is the promise | Read the order sites every 30 minutes; if Taager's mark is missing 60 minutes after an order: alarm; 3 in a row: stop ads and ordering in that store | Pretend order site whose Taager plugin is off: alarm within 90 minutes |
| 30 | Taager charges something else than we counted | NOT PROVEN | `taager_order_charged` compares the first five orders **when a person types them in** | Owner, if they type it | Small loss on many orders | Compare every order from the payout list | Payout list with one wrong line |
| 31 | Taager's plugin or WordPress updates itself | PARTLY | The Saudi site has updates waiting for WordPress and two plugins; the plugin list shows no known weakness. Whether they update by themselves: not known (Hostinger → the site → WordPress → Updates). A changed plugin can change status names or break the hand-over. Other four sites not read | Nobody | As row 29 | Update by hand, one store at a time, after a backup; row 29's alarm catches the rest | Dry order after each update |
| 32 | Taager's status names are different from what we expect | NOT PROVEN | Unknown names are kept, not guessed; the real names are not known (`order-status.ts`) | Owner in `/admin` | Wrong "where is my order", ads judged on wrong numbers | Test order settles them | Test order through every state |
| 33 | The call centre is slow or does not call | PARTLY | Case after 4 days. Nothing measures the time to the first call | Customers | Cold orders are refused at the door | Show "hours to confirmation" per store; alarm when the middle one passes 24 h | Practice orders with old dates |
| 34 | The courier stops for Eid, or a city is not served | PARTLY | The seasonal plan ends its push 6 days before Eid (`learn/seasonal.ts`), but the delivery sentences are fixed: Saudi Arabia, UAE and Egypt name days (`customer-service-copy.ts:75`, `:82`, `:96`), Oman and Iraq do not | Customers | A promise broken in the week of gifts | Dates per country that change the delivery sentence, the "late" alarm and the ads together | Clock set to 5 March: new sentence, no false "late" |
| 35 | Refused at the door more than planned | PARTLY | Ads of a product stop after refusals (`20261231141000:72`), judged from once-a-night statuses. Egypt is the only country with a stated charge; the others are counted as free, which is not proven (question 11 to Taager) | Owner, next day | Ads for parcels nobody takes | Row 29's faster reading | Existing `order_ad_stops` test |

### 5. Return, refund, support

| # | What if | State | What happens today, and the proof | Who notices, how fast | What it costs | Smallest fix | Test that proves it |
|---|---|---|---|---|---|---|---|
| 36 | A customer must get cash back | NOT PROVEN | Cases and reminders exist. **How** the money goes back in Egypt, who pays the return, and after how many days are 13 open questions to Taager (`SUPPORT-2026-12-28.md`, section 4) | Owner | Anger, and the law (lawyer) | Get the answers before the first order in that country | One real return in the UAE test |
| 37 | **A flood of messages** | **PARTLY** | Beyond a fixed number a day per store the form refuses **everybody**, also a customer with a dangerous product (`20261231110000:614-625`). Telegram joins many cases into one summary, which is good. There is no telephone, WhatsApp or mailbox beside the form | Owner sees the number, not who was refused | The people with the worst problem cannot reach anyone | Limit the sender, not the store; an order number with the right phone, or a safety word, always passes; a notice on all pages in a crisis | 500 messages in an hour, 10 about injury: all 10 arrive first |

### 6. Watching, limits, backups

| # | What if | State | What happens today, and the proof | Who notices, how fast | What it costs | Smallest fix | Test that proves it |
|---|---|---|---|---|---|---|---|
| 38 | **Something breaks at 3 at night** | **MISSING** | The health address and its instructions exist (`UPTIME.md`), but **no monitor for Yawmiyati is in the account** (read today). All our alarms are sent by the database that may be the broken part | Nobody, until morning | A night of ads and orders | Two monitors with a loud alarm on the phone (part E, 5 minutes) | Pause one on purpose: the phone rings |
| 39 | Supabase limits (Free plan) | PARTLY | Data out 5 GB a month: passing it closes all five stores, and it ran out once in December. Size: 259 MB of 500 today. The nightly record keeps the size; **no alarm at 60% was found for any limit** | Owner, when the shop is dark | All stores for days | Paid plan before the first order; a daily line per limit with 60% and 80% alarms | Pretend figure of 61%: one Telegram message |
| 40 | Cloudflare limits | PARTLY | 1,092 to 9,024 requests a day last week with almost no visitors. If the account is on the free Workers plan the limit is 100,000 a day, **shared with every other project of the account**, and the slowest pages use far more computing time than that plan allows. Which plan: **not known** (part E) | Nobody | Error pages in the middle of a campaign | See the plan; paid plan before ads; the same alarm | Count requests of one real visit × planned visitors |
| 41 | Hostinger limits | PARTLY | One shared plan carries five shops. How many orders a minute it takes: **not known.** Never test on it; read "Resources usage" after the test orders | Nobody | As row 17 | Row 17; ask Hostinger for the limits of the plan | Support answer, usage page |
| 42 | **Backups once real orders exist** | PARTLY | Copies are made and one was opened and restored in a test on 29 December. On the Free plan only on the **1st and 15th** (`DATABASE-BACKUP.md`): up to 17 days of orders, cases and refunds lost. A full move to a new project was never rehearsed | Owner | Who ordered, who is owed money | Paid plan (daily copies), plus a small daily copy of only the order tables | Restore the small copy into an empty database |
| 43 | The order sites are lost | NOT PROVEN | They alone hold names and addresses. No backup of ours; whether Hostinger keeps daily ones and whether they restore: not known | Owner | Open orders without a person | Confirm Hostinger's backups; restore one empty site once | Restored site shows an order |
| 44 | The nightly run fails for days | PARTLY | Three stores have an open "nightly" problem since 29 December. It is told once and then easy to get used to | Owner, by Telegram | Prices and hiding rely on it | Repair before launch; repeat the alarm daily | Two red nights: a second message |
| 45 | Errors in the order function | PARTLY | The storefront reports to Sentry. That the order function's errors reach anybody: not proven | Nobody | Silent loss | Count "try again" answers per store; 3 in 10 minutes: alarm | Force 3 errors |

### 7. Attack, mistakes, accounts, customer data

| # | What if | State | What happens today, and the proof | Who notices, how fast | What it costs | Smallest fix | Test that proves it |
|---|---|---|---|---|---|---|---|
| 46 | False orders by a rival or a robot | PROVEN | Several signs, robot check, hold, owner's buttons (`20261231140000:78-180`) | Owner, now | Some calls | None | Existing 147 cases |
| 47 | **Real shoppers held or refused in a rush** | **PARTLY** | Many phones of one mobile network share one address, and phones of one model look alike. The signs count per connection with fixed numbers, whatever the traffic. In a campaign real customers are slowed down or held. **With "decide for me" on, such held orders are cancelled after a day** (`20261231141000:113`), although the customer was told the order is received. Most likely in Iraq and Egypt. That the caller's true address reaches the function is not proven either | Owner sees held orders by day, not the reason "rush" | Paid visitors turned away, promises broken | Numbers that grow with the store's traffic; a connection sign alone never cancels: it sends, or it waits for the owner | 200 real-looking orders behind one address in an hour: 0 cancelled; 200 robots: held |
| 48 | A stolen account | PARTLY | A few accounts together control everything (e-mail, GitHub, Supabase, Cloudflare, Hostinger, Taager, Telegram, ad accounts). Two-step sign-in is not on everywhere it should be. Details in the chat | Nobody | The whole business and all customer data | Part E, 30 minutes | Sign in from a new device asks for the second step in each |
| 49 | Stolen names and addresses from the order sites | PARTLY | Five public WordPress sites hold them; one key opens each; removal after 180 days is built and off by the owner's choice. Details in the chat | Nobody | Customers harmed, reports to authorities | Two-step sign-in, one more lock before the login page, switch on removal once tested; keep no more than needed | Login page refuses a stranger; one test order is emptied |
| 50 | Somebody changes the code | PARTLY | Merges go live by themselves; the main branch has no lock in GitHub | Nobody at once | Shop changed or data sent away | Protect the branch (part E) | Direct push is refused |
| 51 | A lost phone | PARTLY | Telegram approvals, second steps and the alarm all sit on it | Owner | No way to stop anything | Recovery codes on paper; a second device; one trusted person | Stop ordering without the phone |
| 52 | Domain or hosting runs out | PROVEN | Both renew by themselves in November 2027 (read at Hostinger). The payment card's end date: not known | Hostinger mail | Everything | Reminder 60 days before; check the card | Calendar entry |
| 53 | A bill cannot be paid | PARTLY | Several services, one card. No list of bills and dates was found | A mail nobody reads | One service stops | A list of bills with dates (part E) | – |

### 8. Money, ads, posts

| # | What if | State | What happens today, and the proof | Who notices, how fast | What it costs | Smallest fix | Test that proves it |
|---|---|---|---|---|---|---|---|
| 54 | **Ads spend while something is broken** | **PARTLY** | Strong list of stops: ordering off, page down, late sync, stock, refusals, no numbers, limits (`20261231170000:64-80`). Not in it: visits without any order, failed orders rising, orders that never reach Taager, very slow pages. **And the stop itself lives in the same database: if that is down, no stop can be sent** | Owner in the morning | Up to the day's limit, every day | Three more stops; a ceiling and an end date set **inside each ad platform**, so that the platform stops without us | Pretend day: 200 visits, 0 orders: stopped. Database off: platform cap holds |
| 55 | The free ad credit ends | PROVEN | Ads stop and do not move to a card (`20261231170000:70`) | Owner, now | – | None | Existing `ads-month-sim.ts` (not with a real account) |
| 56 | The ad account is blocked | PARTLY | Runbook 6. One account per platform | Owner | Days without sales | Own the page and the account separately from any helper | – |
| 57 | **The dollar moves** | PARTLY | Two sets of rates. The one for the owner's figures says 54 Egyptian pounds and 1,515 dinars; the one that sets **prices and profit floors** is fixed in code at 48 and 1,310 (`markets.ts:49`, `:52`). So the promised profit floor is in truth about 11% lower in Egypt and 14% lower in Iraq. No warning when a rate gets old. Saudi Arabia, UAE, Oman: tied to the dollar | Nobody | A little on every order, more if a currency falls overnight | One place for the rate, a date on it, a warning at 7 days or 5% | Rate moved 10%: floors follow, prices change step by step |
| 58 | Which rate Taager pays out | NOT PROVEN | Not known | Owner, first payout | As 57 | First payout compared | Payout line |
| 59 | **Taager does not pay** | PARTLY | A case opens when money is owed for 10 days. No line-by-line comparison. All money of five countries sits with one partner | Owner, after 10 days | Everything delivered and not paid | Withdraw often; compare each payout; a limit on what may be owed before ads slow down | Payout list with a missing order |
| 60 | A post or video promises what the page no longer says | PARTLY | Approval by the owner; an ad stops when its product's price or state changes. Published posts are not taken back | A customer | Complaint | Posts without prices | – |

### 9. The partner, the calendar, the law

| # | What if | State | What happens today, and the proof | Who notices, how fast | What it costs | Smallest fix | Test that proves it |
|---|---|---|---|---|---|---|---|
| 61 | **Taager closes the account or leaves a country** | **MISSING** | Products, photos, prices, order numbers, call centre, delivery and cash all come from Taager. Runbook 9 covers changes, not the end. Zambeel appears nowhere in the plans, only in an archive note and a test | Owner, by a mail | One country or all, and the money still owed | A one-page plan: stop ads and ordering, withdraw, export open orders, tell customers | Table exercise: "UAE is closed tomorrow" |
| 62 | Zambeel as plan B | **MISSING** | **Not known**: countries, product overlap, fees, whether it confirms by phone, whether photos may be reused. Our products are tied to Taager's SKU, so a change means matching each product again | – | Weeks, if started only then | Five questions to Zambeel (owner's yes), then a list: which of our 30 best products do they have? | 1 product ordered through both |
| 63 | Chinese New Year, 6 February | **MISSING** | It is not in `learn/seasonal.ts`. Factories pause for weeks around it; stock that runs out in late January may not return before March. Whether Taager's stock depends on it: likely, not proven | Nobody | Ads for a winner that disappears | Add it to the calendar; before scaling a product ask Taager about stock until March | Plan shows it 35 days before |
| 64 | Ramadan from about 8 February | PARTLY | Selling plan exists. Missing: later evening shopping, shorter call and delivery hours, ad prices, a message rhythm at night. If ads start 15 January, their first real results arrive as Ramadan begins | Owner | Wrong decisions from unusual weeks | Mark these weeks in the reports; ask Taager for its hours | – |
| 65 | Seller identity, consumer law, tax | **MISSING** | The terms page names no seller, address or registration (`page-copy.ts:89-100`). Whether each country asks for it: for a lawyer (part E) | An authority or an ad platform | Fine, closed store, blocked ads | Lawyer first, then one line in the footer | Lawyer's written answer |
| 66 | The privacy page against what really happens | PARTLY | It is honest about the main points. It does not name the countries where data is kept, and says nothing about how long an order's name and address stay (today: for ever) | – | As 65 | After the lawyer | Page compared with `CUSTOMER-DATA.md` |
| 67 | The brand name must change after ads began | PARTLY | `BRAND-RENAME.md`; the decision is planned for 2 January | Owner | Ads and trust start again | Decide before the first ad account; check the name in the trademark registers | – |

### 10. Two things at once

| # | What if | State | What happens |
|---|---|---|---|
| 68 | Viral product **and** late sync | PARTLY | Limits of the last count go on for up to 48 hours. 879 adds a larger safety stock with age |
| 69 | Rush **and** slow orders **and** retries | **MISSING** | Every "try again" makes the shopper press again. Each press costs the database the same seconds and counts as one more sign against the shopper (rows 15, 16, 47). The three problems feed each other |
| 70 | Order site down **and** 3 at night | **MISSING** | Orders fail until morning, ads go on: nothing closes ordering by itself, and the "ordering down" alarm depends on a nightly look (rows 17, 25) |
| 71 | Wrong prices **and** owner away three days | **MISSING** | Runbook 10 says that prices go on by themselves; a helper's bad sync would be applied with nobody looking (row 2) |
| 72 | Database down **and** ads running | PARTLY | No stop, no alarm (rows 13, 38, 54) |
| 73 | Dangerous product **and** message limit reached | **MISSING** | The warning itself is refused (rows 10, 37) |

### How the countries differ

| | Saudi Arabia | UAE | Oman | Egypt | Iraq |
|---|---|---|---|---|---|
| Biggest own risk | Orders time out today (15) | The test order carries the proof for all | Few products, one refusal rule | Order speed near the limit; refund way not known; refusals cost money | No stock counts; no test order possible; first real customers are the test |
| Sync late: ads stop | 48 h | 48 h | 48 h | 48 h | 24 h |
| Currency | Tied to the dollar | Tied | Tied | Floats | Official and market rate differ |
| Delivery promise | Days, per city | 24 to 48 h | "Differs" | Working days | "Differs" |
| Shoppers sharing one address (47) | Some | Some | Some | Many (assumed) | Many (assumed) |

---

## B. What must be fixed, and when

### Before the first real order (the test orders of 5 January included where marked T)

| Rows | What | Why it cannot wait |
|---|---|---|
| **15 (T)** | Order speed | Without it no Saudi order can be made. Try the UAE before the 5th with the owner's own test order, which goes nowhere |
| **28 (T)** | Correct the test-day sheet | The written steps will be refused |
| **17, 19, 21, 22** | Keep the customer's details until the order arrives, send again by itself | It is the only risk where a customer is lost for good, and it is worst on the best day |
| **29, 25** | Order to Taager checked every 30 minutes; a dry order every 15 | Otherwise the first sign of a break is a customer after days |
| **2, 3** | Limit on price jumps | One bad file sells the store at a loss within minutes |
| **38 (T)** | Outside monitor | Five minutes of clicks, and the only alarm that works when the rest is dead |
| **39, 42** | Paid Supabase plan, daily copy of the orders | From the first order on, the database holds what we owe people |
| **48, 49, 50** | Two-step sign-in, order-site lock, branch protection | From the first order on there are addresses to steal |
| **47** | No automatic cancel on connection signs alone | A promise "order received" must not end in silence |
| **8** | [PR 879](https://github.com/rashidhamzy-hue/yawmiyati/pull/879) | Owner's rule: ordering opens only after stock control |
| **36, 65** | Refund way per country; lawyer's answers for the first country | A customer has rights from the first parcel |

Oman, Egypt and Iraq can follow later, each with its own line of proof.

### Before the first ad

| Rows | What | Why then |
|---|---|---|
| 16 | 300 orders in 5 minutes on a practice copy | Ads are what makes a rush |
| 40, 41 | Know the Cloudflare plan; measure one visit | A campaign can use up a day's limit |
| 54 | Three more stops, caps inside the platforms | Money leaves only when ads run |
| 10, 37 | Recall list, message limit per sender | With hundreds of buyers, not with five |
| 23, 24 | Missing product in an order | Costs sales, not trust, while orders are few |
| 57 | One dollar rate, Iraq and Egypt | Ad decisions use it; the owner already asked for it before Iraq |
| 34, 63, 64 | Calendar: Chinese New Year, Ramadan, Eid | Ads would start only three weeks before |
| 6, 51 | One helper has done one sync and can stop the shop | You cannot be the only one while money runs |

### Can wait

Rows 30, 33, 35, 45, 59 (first weeks of orders, while a person still looks at each one) · 43 rehearsal of a full move · 61, 62 Taager exit and Zambeel (write the one-page plan in January, build nothing) · 7, 11, 31, 53, 56, 60, 66, 67. They grow with volume or need facts that only real orders give.

---

## C. The fixes in as few sessions as possible

| Session | Contains (rows) | After | Beside it |
|---|---|---|---|
| **0. Owner's clicks** | 38, 39, 40, 48, 50, 51, 52, 53 (part E) | now | everything |
| **1. Orders that cannot be lost** | 15 first and alone, as its own small pull request; then 17, 19, 21, 22, 23, 16 | 879 merged, because both change `order_begin` | 2 |
| **2. Wrong figures cannot spread** | 2, 3, 71, 57, and the calendar 34, 63, 64 | now | 1 |
| **3. Seeing and stopping** | 25, 29, 32, 44, 45, 54, 70, limits alarm 39/40, and the launch gate (part D) | 1 (it checks the new sending) | 4 |
| **4. Fair in a rush, reachable in a crisis** | 47, 37, 10, 24, 73 | 1 (same order functions) | 3, if 3 leaves `order_risk` alone |
| **5. Data and backup** | 42 (small daily copy), 43, 49, 66 | 1 (it adds a table with customer details) | 3 or 4 |
| **Later** | 30, 33, 59, 61, 62 | 20 delivered orders | – |

Shortest safe way: **speed fix (row 15) → 879 → session 1 and 2 together → session 3 and 4 together → 5.** The UAE test needs only the speed fix, the corrected sheet and the monitor. Real customers need sessions 1, 2, 3, the auto-cancel part of 4 and the data part of 5. That is a lot before 15 January; if one slips, the date should slip, not the list.

New risk made by session 1: customer details stay in our database for a short time. So: encrypted with a key that is not in the database, deleted once Taager's mark is seen, at the latest after 7 days, never in a log or in Telegram, and named on the privacy page.

---

## D. The launch gate (design only)

**Idea.** Ordering in a store cannot be switched on while one critical line has no fresh proof. It extends the trigger that is already there (`taager_offer_opening_guard`), so no page, script or person can go around it by mistake.

**One table, `launch_proofs`:** store, line, state (`ok`, `missing`, `expired`, `waived`), what proved it, when, valid until.
**One function, `launch_gate(store)`:** all lines with a reason. `/admin` shows it as red and green; the trigger refuses with the red ones by name.
**Rules.** A line turns green only by a machine's result, except those marked *owner*. A proof grows old. No answer = red. A waiver needs the owner, a reason and an end date of at most 7 days, and is shown in `/admin`; the lines marked **!** cannot be waived, except lines 3 and 4 in the test window below.

| # | Line | How it proves itself | Valid |
|---|---|---|---|
| 1 ! | A dry order passes in under 3 s | Robot order, all steps without saving, last 10 tries | 30 min |
| 2 ! | Order site down does not lose an order | Result of the CI test, stored with the code version that is live | until the order code changes |
| 3 ! | The order reached Taager | Test order with Taager's mark; from then on the last real order | 30 days, or the last order |
| 4 ! | Each kind of offer in use is confirmed or compared | Existing `taager_offer_trust` | as today |
| 5 ! | No jump in supplier figures waits for an answer | Session 2's check | each sync |
| 6 ! | Sync is fresh | Existing `store_sync_step` | as today |
| 7 | Stock control is on | `stock_rules` of 879 | always |
| 8 ! | Two outside monitors have called in the last 10 minutes | The monitor's own request, seen at the health address | 10 min |
| 9 | The owner's phone answered a test alarm | A button in Telegram | 30 days |
| 10 ! | A copy of the order tables from the last 26 hours, and one opened in the last 35 days | Backup workflow writes its result | 26 h / 35 days |
| 11 | Every limit under 80% | Daily reading of size, data out, requests, function calls | 26 h |
| 12 ! | The nightly run was green twice in a row | `brain_health` | 26 h |
| 13 | Status names of Taager settled | No unknown name in the last 30 days | rolling |
| 14 | Price audit 0 flags, rate younger than 7 days | Existing audit, rate date | 26 h |
| 15 | *Owner:* two-step sign-in on all accounts | Ticked per account, with a date | 90 days |
| 16 | *Owner:* lawyer's answer for this country, refund way known | File name and date | 1 year |
| 17 | *Owner:* a second person can stop the shop | Name (not in the repository) and date of the exercise | 90 days |

**After opening.** Lines 1, 5, 8 and 12 go on working. Line 1 red for 30 minutes, or 3 orders in a row without Taager's mark: ads stop first, then ordering pauses with an honest sentence, by the same way the late sync uses (`order_checkout_state`), and opens again by itself when green. One red line of the others: a message, no closing.
**Ads** get the same gate with four more lines: caps set inside the platform, one counted purchase, three stops tested, rush test passed.
**The first real test order** needs an open store before lines 3, 4 and 13 can be green. So the gate has a *test window*: one store, at most 2 hours, the owner's yes, only these three lines waived, all others green; it closes by itself.
**The owner's own test order** (signed in, `order_test_owner`) needs no gate, because it never goes to the order site. It runs the same price step, so it is the cheapest way to see row 15, and the base for the dry order of line 1.
**Test of the gate itself:** for each line make it red on the practice copy and try to open: refused, with the right name; also by plain SQL and through `/admin`.

---

## E. What only the owner can do or answer

Menus can have moved a little since. Nothing here goes into this repository.

### Clicks, most important first

1. **Alarm from outside (5 minutes, free).** UptimeRobot → *New monitor* → type *HTTP(s)* → address `https://yawmiyati.shop/api/health` → every 5 minutes → your phone app and e-mail on → *Create*. The same again with `/api/health/orders`. In the phone app allow critical alerts, so that it rings at night. Then follow the test in `UPTIME.md`.
2. **Two-step sign-in (30 minutes).** With an authenticator app, not SMS, and the recovery codes on paper:
   your e-mail account first · GitHub → *Settings → Password and authentication* · Supabase → *Account → Security* · Cloudflare → *My Profile → Authentication* · Hostinger → *Profile → Security* · Telegram → *Settings → Privacy and Security → Two-Step Verification* · Taager, Meta, Snapchat, TikTok, if they offer it.
3. **Supabase paid plan** before the first order (costs money): *Organization → Billing → Change plan → Pro*. Leave the spend cap **on**. Then tell Claude: the backup days change with it.
4. **Which Cloudflare plan?** Cloudflare → *Workers & Pages → Plans*. Send Claude one word: Free or Paid.
5. **Protect the code.** GitHub → repository → *Settings → Branches → Add rule* → `main` → *Require status checks* (`verify`, `database`) and *Do not allow force pushes*. Not "require approvals": Claude could then not merge any more.
6. **Order-site backups.** Hostinger → *Websites → ops-sa… → Dashboard → Backups*: is there one from last night? The same page: *WordPress → Updates*: are automatic updates on? Send a picture without names.
7. **Cards and bills.** One list, kept privately: service, card, end date of the card, day of payment. Hostinger renews by itself in November 2027.
8. **One helper.** They do one sync while you watch, and once press "Stop ordering".

### Decisions

1. May we keep a customer's name, phone and address encrypted for up to 7 days, so that a failed order can be sent again? (Row 17 needs a yes.)
2. An order loses one of three products after it was placed: ship the rest at the agreed price, call first, or cancel?
3. Held orders nobody decided: may they be sent to Taager when the only sign is a busy connection?
4. Which dollar rate sets prices in Iraq and Egypt, and how often is it renewed?
5. May Claude read the order sites every 30 minutes and close a store by itself when orders do not reach Taager?
6. If a fix is not ready by 15 January: does the date move? We advise yes.

### Questions for Taager (only after your yes)

The 13 in `SUPPORT-2026-12-28.md`, and: How do we see that an order arrived at Taager? What if one product of an order is missing? What happens to open orders and our money if an account is closed? Can pieces be promised to us? What are the calling and delivery hours in Ramadan and Eid? Which dollar rate is used for payouts?

### Questions for Zambeel (only after your yes)

Which of the five countries? Do they call to confirm? Fees for delivery, refusal and return? Do they have our best products? May we use their photos? How and when do they pay?

### Questions for a lawyer (per country; this is a list, not advice)

1. Who is the seller by law: the owner, a company, or Taager? Is a registration needed to sell there from abroad?
2. What must stand on the page: name, address, number, tax number, a telephone?
3. Must the shopper be able to return without a reason, for how many days, and who pays? Are our published rules enough? They differ: any reason in Saudi Arabia and the UAE, only faulty or wrong products in Oman, Egypt and Iraq.
4. Is a warranty required, for example for electrical devices?
5. VAT or another tax: who declares it when Taager collects the cash? And income tax where the owner lives?
6. Is an invoice needed, in which language, and who issues it?
7. Which products need a certificate: electrical, children's, cosmetic, massage, cameras?
8. Who is liable when a product hurts somebody, and who must be told?
9. Names, phones and addresses are kept abroad and passed to partners: which consent, contract or registration is needed? How long may or must they be kept?
10. Do ads need a licence, also when somebody else runs them?
11. Is the brand name free in each country?

---

## F. Second pass: what we had missed

We read the table again as five different people. Added:

| Read as | Added or changed |
|---|---|
| The customer whose order failed | 21 (reload makes a second order), 19 (told "try again" although it was taken), 69 (rush, retries and signs feed each other) |
| The owner at 3 at night | 70 and 72. The stop for ads lives in the same database as the fault, so caps inside the platforms were added to 54 |
| Someone who opens ordering tomorrow with the documents in hand | 28: the test-day sheet and the live guard contradict each other |
| A helper who runs the sync | 71. We then ran the price rule instead of only reading it: "ten times too low" is worse than "too high", because nothing hides |
| An accountant | 57: two dollar rates, and the profit floor uses the old one. 58, 59: all money with one partner |
| An authority | 66, and lawyer questions 6 and 10 |
| A factory in China | 63: the holiday was in no calendar |
| Our own fixes | The outbox of session 1 brings customer data into our database: rules added in part C. The branch rule must not lock Claude out: part E, 5 |
| The rush with several stores | 18: five order sites are one hosting account. 40: one Cloudflare account carries other projects too |

**Looked at and found good:** the same order pressed twice, half a sync list, late sync, prices checked again at the order, false-order signs, end of the ad credit, renewals, "say it once" and honest wording, pages from copies when the database is silent for up to 30 minutes.

**Still not known**

| What | How to find out |
|---|---|
| Order speed in the UAE, Oman and Iraq | The owner, signed in, places one test order per store (it goes nowhere): over 10 seconds or "try again" means yes, it is slow |
| How many orders at once the real server takes | Practice copy of real size with a time limit; never the live store |
| When Taager takes stock, its status names, its charges | Test order |
| Cloudflare plan, Hostinger's limits and backups, automatic updates | Part E |
| Requests per real visit | Count one visit in the browser, home → product → cart |
| Whether the caller's true address reaches the order function | One owner test order; compare the code of two different networks |
| Whether errors of the order function reach Sentry | One forced error after the owner's yes |
| Zambeel, the law, tax | Part E |

**A note on method.** Timing the order prices took four reads of 5 to 18 seconds on the real database (three for Saudi Arabia, one for Egypt), which is more than "light". They were run outside the nightly window, the slowest was repeated with nothing else running, and they were not repeated for the other stores.
