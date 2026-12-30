# The final plan for a perfect, connected store (30 December 2026)

Answer to the owner's 12-point brief of 30 December. **Plan only: nothing was changed.** It sits on top of `ROAD-TO-10.md` (same branch) and the corrections in the project doc `road-to-10-corrections-2026-12-30.md`: those keep the order path, the gate and the launch date (25 January). This file adds what the brief asks beyond them.

- Checked today in the code at `78f29b6` and with light database reads. Figures of cost, profit, limits and weak points are in the chat, not here.
- The store's name lives in one file (`supabase/functions/_shared/brand.ts`) and a check fails if it is written anywhere else. Nothing below depends on the name.
- Laws are quoted from public sources and are **not legal advice**; the lawyer's hour of `ROAD-TO-10.md` part F covers them.

## Order of priority

| # | Brief point | Why this place | When | Session |
|---|---|---|---|---|
| 1 | 12 Operations (orders, stock, alarms) | Nothing else matters if an order is lost | before the first order | S1, S2, S3, S5 (running) |
| 2 | 2 Customer data and consent | Consent must be asked from order number one; it cannot be collected afterwards | before the first order | C1 |
| 3 | 5 and 6 Design, landing page, recommendations; 4 Brand story | Every paid visitor lands here | before the first ad | D1 |
| 4 | 7 Assistant | It is the only support there is | before the first ad | A1 |
| 5 | 9 Analytics; 1 one place for errors | Money without measuring is blind | before the first ad | S3, S6 |
| 6 | 11 Ads, videos, social | Needs 3 to 5 first | from 11 January | V1, S6 |
| 7 | 10 SEO, AEO, GEO | Slow, so it starts now, but it earns late | before indexing, then monthly | SEO1 |
| 8 | 3 Pricing as one system; 8 Daily operator | They need real orders and a real payout to steer by | first month | PR1 |

## 1. Goal and core principle

**Today.** One database feeds site, admin, Telegram, feeds and ads; "one change everywhere" is tested (`one-change-sim.ts`). An ad stops when its video's price differs from the page. Problems go to one list (`owner_channel_problems`) and Telegram.
**Weak.** Three places still report on their own: Sentry (storefront errors), UptimeRobot (e-mail only), GitHub (failed checks and backups). A published post is never taken back when a price changes. No order has ever run, so "measured from day one" is unproven.
**Decision.** One inbox: every error from anywhere becomes a line in `owner_channel_problems` with the same four fields (what, where, since, what to do), shown in `/admin` and sent once to Telegram. Prices appear only in ads and in stories that end after 24 hours, never in a lasting post or reel. Every measuring switch is tested with the test orders, so day one is not the first try.
**Plan.** S3 adds the Sentry, monitor and workflow lines. S6 proves the measuring.

## 2. Database, security, customer data

**Today.** `customers` has four columns and 0 rows. Name and address live only on the order sites. No marketing consent is asked anywhere. No profile is kept, by the rule of 28 November. Removal after 180 days is built and off.
**Weak.** The brief reverses the rule of 28 November. Marketing by SMS, e-mail or calls needs consent given beforehand in Saudi Arabia, the UAE and Egypt (sources at the end). Without a consent box on the first order form, the first customers can never be contacted.
**Decision: one customer record, encrypted, with consent per channel.**

| Part | Decision |
|---|---|
| Collected at the order | name, phone (checked per country), optional second phone, region from a list, city from a list where Taager gives one, address, note. Taager's call confirms them |
| Asked, never pre-ticked | two boxes under the form: "send me offers on WhatsApp or SMS" and "show me our ads" (hashed lists to ad platforms). E-mail is optional and asked on the thank-you page, with its own box |
| Kept | one record per phone per store: contact details encrypted with a key outside the database; first and last order, counts of placed, delivered, refused; amount delivered; sections bought; source (campaign, ad, video); each consent with date and the exact sentence shown; "do not contact" |
| Not collected | gender, age, anything guessed about a person. Sections bought say more, and asking lowers orders |
| Segments | country → region → city; new, one order, repeat, lapsed (90 days); value in three bands; by section bought; by source; refused twice; consent per channel |
| How long | until consent is withdrawn or 24 months without an order; the order sites' copy 180 days (switch the clean-up on) |
| Used for | retargeting and look-alike audiences (consented only); a rating request after delivery; refill reminders for products that run out; win-back after 90 days; delivery times per city; choosing products per city; the refused-parcel list |
| Never | selling or sharing lists; a different price for a known customer |

**Plan.** C1, after S3: tables, encryption, the two boxes, the segment views, the withdraw link, the privacy page. Nothing is sent to anyone until a channel exists and the owner says yes. The lawyer is asked one more question: keeping Saudi customers' data outside the Kingdom.

## 3. Taager sync, pricing, discounts, offers

**Today.** Sync reads cost, minimum, maximum, stock, sales, quantity prices, second-product prices and bundles. Prices follow rules every night. Three price systems exist side by side (floor per product, flexible level, smart pricing off). Offers are only Taager's, plus free delivery from a fixed amount.
**Weak.** No guard on a wrong file (S2). Two dollar rates (S2). Market evidence is old on 95 products. The owner's wish for 30 to 40% discounts meets two facts: our margin band rarely leaves that much room, and in Saudi Arabia a shop needs a discount licence before it announces a price reduction, and must show the price before and after (sources at the end). We have no Saudi registration to apply with.
**Decision: one price system, and discounts only where they are real.**

1. *One corridor per product.* Bottom: the highest of Taager's minimum, cost plus the profit level, and the share we always keep. Top: the lowest of Taager's maximum, the same item delivered from a real shop, and the cap for featured products. One role per product (attract, normal, profit, add-on) places the price inside it. This is smart pricing, finished; the other two systems are removed when it is switched on.
2. *Day to day.* At most 5% a night, one change per product at a time, judged on 20 finished orders, undone if worse. Down when a real shop is cheaper or a page gets visits and no orders; up when it sells and stock is short.
3. *Competitors.* Weekly per country for the ad products and the 50 best sellers at real shops; for ad products also what other Taager sellers ask (to choose what to advertise, never to hide a product).
4. *Discounts.* A big cut exists only when Taager cuts: its sale is passed on in full the same night. Our own cut is allowed after 30 days at the higher price, inside the corridor. A "was" price is shown only then.
5. *Saudi Arabia.* No "was" price, no percentage and no word "discount" until the lawyer says how a shop without a Saudi registration may show one. The lower price is simply the price.
6. *Free delivery.* One amount per store. After the first 30 orders it is set a little above the middle basket, and reviewed monthly.
7. *Selling more.* Up: Taager's quantity price, only on products people buy several of. Across: Taager's second-product price as one pair card, and add-ons of the same need in the cart. Savings are shown as money ("save 15"), which is true in every country.

**Plan.** S2 (guard, one rate) before the first order. PR1 in the first month, once a payout has proven the rate and the charges.

## 4. Brand story

**Today.** No story on the site; the hero says "everything your home needs, cash on delivery" in all five stores.
**Decision.** Say what is true and can be shown: a store run by a system that works every night, with people behind it.

| Place | Arabic (a native reader checks it before it goes live) |
|---|---|
| Hero line | «متجر يعمل لأجلك كل ليلة: نراجع الأسعار والعروض، ونخفي ما نفد، وتدفع عند الاستلام.» |
| Three proofs under it | «أسعار تُراجَع كل يوم» · «عروض حقيقية فقط» · «نتصل بك قبل الشحن» |
| "How it works" page | four steps: the system reviews prices and stock every night → you choose → a person calls you to confirm → you pay at the door |
| Button | «تسوّق عروض اليوم» |

Not claimed: "first AI store", "cheapest", "we compare with every shop" (true only for checked products; the page says "selected products"), a team of our own (the calls and delivery are our partner's, and the page says "our delivery partner").
**Plan.** D1 puts it on home, the "how it works" page, the footer and the ads' last frame.

## 5. Landing page and design

**Today (phone, 30 December).** Hero, a first shelf, sections, six pair cards, daily offers, six section shelves, another shelf, two banners, questions. The home page is many screens long. Daily offers on a computer leave empty places with four offers.
**Decision.**

| Question | Answer |
|---|---|
| Home on a phone | at most six screens: short hero with the story line and search → today's offers → sections as small tiles → eight best picks → two pairs → three proofs → three questions |
| Pairs | one compact card: two pictures joined by a plus, two short names, one total, the saving in money, one button. Two on home, the rest on the offers page |
| Today's offers | never an empty place: 1 = one wide card; 2 or 3 = one row; 4 or more = a row that slides on a phone and as many columns as offers (up to five) on a computer; more than five = slide |
| Featured products | in season, in stock for 14 days, approved picture, never a product marked too dear; best seller once orders exist, Taager's rank before |
| Section pages | no new design. Add one line of introduction, sub-section chips and the season order |
| Product page | one-step form, video for ad products, a true alternatives shelf or the section's best four |
| Stock on the product page | yes, in words only: "few left at the supplier" when an exact count is under the low level and the sync is fresh. Never a number (other sellers share the stock), never a timer |
| Speed | a budget: main picture on screen in 2.5 seconds on a middle phone; measured before and after by the existing probe and Lighthouse |
| Colours and text | one accent colour for actions, one for savings; nothing else coloured |

**Plan.** D1, storefront only, after S4 reports done. One session on Fable: this is the one place where the judgment of look decides.

## 6. "Goes well with this product"

**Today.** `completeTheSet` picks from neighbouring sections (`SECTION_AFFINITY`: wellness → beauty, home). That is why a leg massager offers an aroma diffuser.
**Decision.** A product goes with another only through one of three proofs, in this order: Taager lists them as a pair; they share a need from a small written list (warmth, massage, sleep, coffee, baby feeding, car cleaning and so on, about 40 needs, each product in one or two); or, later, our own orders show them bought together. Never dearer than the product on screen. With no proof the shelf is not shown.
**Plan.** D1 writes the needs list and a test with the owner's example and 60 others across the five stores.

## 7. The assistant

**Today.** It answers from the store's published facts. The paid model call exists in the code and is off. No reply cache was found. A human hand-over opens a case and tells Telegram; the e-mail copy is off. Dialects were tested on 315 pretend talks and never read by a native speaker.
**Decision.**

| Part | Decision |
|---|---|
| Brain | the small fast Claude model for answers, the larger one only for a complaint or a refund; the store's facts and the product list are cached so each question costs little; a daily limit (chat) after which it falls back to today's free answers |
| Knowledge | policies, every product page, today's offers and stock state, order status by number and phone. Rebuilt after each night's run |
| Learning | every question it could not answer is listed weekly; the owner approves a new answer once; it never learns a fact by itself |
| Recommends | from the same proofs as point 6 and the real ranking; never a price that is not on the site |
| Hand-over | on anger, injury, money back, or two failed answers: a case, Telegram at once, and e-mail once the store has a sending address |
| Collects | name and phone only when a case needs them, into the same customer record, with the same consent boxes |
| Look | one sheet from the bottom on a phone, product cards inside it, three starter questions per page |

**Plan.** A1, after C1. Before it goes on: 50 real questions per ad country read by the native readers.

## 8. The daily operator

**Today.** Nightly rules, a morning brief, Telegram approvals for 15 kinds of action. No order to learn from.
**Decision.**

| Does it alone | Needs the owner's tap | Never |
|---|---|---|
| Price moves inside the corridor, at most 5% a night, at most a tenth of a store's products a night | Starting an ad or raising a budget | Go under Taager's minimum or the profit level |
| Passing on Taager's sales and ending them | A new country | Show a "was" price that was not charged |
| Hiding and bringing back by stock, picture and price rules | A price move over 5%, or outside the corridor | Contact a customer or Taager |
| Ranking, featured products, daily offers, pairs | A post | Delete data |
| Stopping an ad | Sending a held order; a refund | Spend money |

Every action is one line in a log (what, old, new, why, how to undo), readable in `/admin`. Telegram gets one message on days when something changed or needs him: "do" and "do not" lists, three lines each at most.
**Plan.** The limits and the log in PR1. It steers by real orders, so it starts with the first 20 finished ones.

## 9. Analytics and attribution

**Today.** The order keeps its source and the ad click; a table by source exists; eight switches are off; nothing was compared with a real order.
**Weak.** Paid visitors come inside app browsers that forget storage; a video or post has no id of its own.
**Decision.** Every ad, video and post gets its own short link with one id; the id travels with the order on the server, not in browser storage. One daily table: placed, confirmed, delivered and cash received, by country, campaign, ad, video and post. "Revenue" means delivered cash, counted when Taager pays.
**Plan.** S6 (links, test mode); the cash column in PR1 after the first payout.

## 10. SEO, AEO, GEO

**Today.** Structured data, sitemaps and correct page answers are built; indexing is off; no keyword or content plan was found.
**Decision.** The only edge over other Taager sellers with the same products is text and usefulness of our own.

| When | What |
|---|---|
| Before indexing | a keyword map per section and country (standard Arabic and the local spelling); titles and descriptions built from it; an 80 to 120 word introduction per section; breadcrumb and question data; links section ↔ sub-section ↔ guide; a plain summary file for AI engines and clean product feeds |
| Months 1 to 6 | two buying guides a week per ad country, written from our own product facts, each linking to five to eight products; product questions taken from what shoppers ask the assistant; real ratings in the data once they exist |
| Links from outside | the social profiles, free product listings at Google, honest local directories, a few articles at the rename. No bought links |
| At the rename | every address moves with a permanent redirect (`BRAND-RENAME.md`) |

Honest expectation: little for six months, then slow growth; it is in no money plan before month six.
**Plan.** SEO1, storefront only, beside the other sessions.

## 11. Ads, videos, social

**Today.** Ad rules, limits and stops are built; videos are paused by the owner; no account exists.
**Decision.**

| Question | Answer |
|---|---|
| Ads | 9 to 20 seconds, upright, the product in use in the first 2 seconds, two openings per product, the price on screen (the system stops the ad if it changes), last frame "order now, pay at the door" |
| Reels | useful, not selling: how to use, before and after, three ideas. No price. One a day once accounts exist |
| Other posts | three picture carousels a week; a daily story with today's offers (prices allowed: it ends in a day) |
| Do not make | talking heads, invented reviews, anything that changes how the product looks, music from an app's library in an ad |
| The name | nothing burnt into a video: no logo, no name, no address. The name sits in the account and the caption, so every video survives the rename |
| Judging | by our own delivered orders per ad; the stops and steps of `LAUNCH-PLAN.md` |

**Plan.** V1 from 11 January if the owner restarts videos; S6 for accounts and tracking.

## 12. Operations

| Area | Who decides | Rule |
|---|---|---|
| Logistics | Taager, watched by us | status read every 30 minutes; alarm when an order has no Taager mark after an hour (S3) |
| Inventory | the system | `stock_left` is the one answer; low = no ads and two pieces an order; none = hidden, page kept |
| Hiding a product | the system; the owner by Telegram `hide` | hidden, never deleted; back by itself when the reason ends |
| Finance | the owner, monthly | each payout compared line by line; one month page; a limit on what may be owed before ads slow (PR1) |
| Notifications | the system | one message per problem, no daily "all fine"; a loud phone alarm from outside |
| Recall | the owner, one button | hide everywhere, stop ads and unsent orders, list the buyers (S3) |

## Rules this plan changes

| Old | New | Why |
|---|---|---|
| No customer record, no e-mail (28 Nov) | One encrypted record with consent per channel | Owner, 30 Dec; consent cannot be collected later |
| The assistant's paid answers stay off | On at launch with a daily limit | Owner, 30 Dec; it is the only support |
| No page says how much is left | "Few left" in words, from a real count only | Owner asked; true scarcity is not fake scarcity |
| Three price systems | One corridor | One system was the brief's first line |
| Neighbouring sections decide "goes well with" | A proven pair or a shared need | Owner's example |
| Prices may appear in posts | Only in ads and one-day stories | A post cannot be taken back |
| The name is needed by 17 January | Launch under the current name; nothing burnt in | Owner, 30 Dec |

## The new sessions

One database session at a time still holds. D1 and SEO1 touch the storefront only.

| Session | Model | Changes the database | Starts after |
|---|---|---|---|
| D1 Design, story, "goes well with" | Fable | no | S4 done |
| SEO1 Search and AI engines | Opus | no | D1's home page merged |
| C1 Customer record and consent | Opus | yes | S3 done |
| A1 Assistant | Opus | small | C1 done |
| V1 Videos and posts | Opus | no | the owner's restart, from 11 January |
| PR1 One price system, operator, money | Opus | yes | first payout compared (mid February) |

## Sources

- Saudi discount licence, price before and after: https://mc.gov.sa/en/mediacenter/News/Pages/26-09-22-01.aspx · https://help.salla.sa/en/article/discount-license-before-a-sale/hzlj3bucgngiyzyxjre6k5rh
- Marketing consent, Saudi Arabia: https://resourcehub.bakermckenzie.com/en/resources/global-data-and-cyber-handbook/emea/saudi-arabia/topics/cookies-online-tracking-and-direct-marketing · UAE: https://resourcehub.bakermckenzie.com/en/resources/global-data-and-cyber-handbook/emea/uae/topics/cookies-online-tracking-and-direct-marketing · Egypt: https://cms.law/en/are/legal-updates/egypt-s-pdpl-executive-regulations-issued-one-year-compliance-countdown-begins
- Oman and Iraq were not researched: the same opt-in rule is applied there as the careful choice.

## Not checked

The home page's real weight and load time on a phone; the desktop layout (I walked a phone-size screen); the assistant's present answers in dialect; what a discount licence would need from a seller abroad; data storage abroad under Saudi law.
