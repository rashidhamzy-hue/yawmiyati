# Words audit, 25 December 2026

Every customer-visible Arabic string of the storefront, read against the owner's rules: one standard Arabic in the general
address, nothing fake, confirmed facts only. **Nothing was changed**: this document is the list of changes for another session to
apply. Local files only; no live page, no database.

What was read: the ten dictionary sources (`src/lib/store/{chrome,shop,page,assistant,meta,customer-service}-copy.ts`,
`market-experience.ts`, `brand-story.ts`, `market-policy-pages.ts`, `policy-facts.ts`), `market-local.ts`,
`supabase/functions/_shared/payment-policy.ts`, every `.ts`/`.tsx` file under `src` that holds an Arabic character (60 files,
tests left out), the components that render each signal, and the SQL that fills `is_new`, `trending` and `stock_signal`.
`bun scripts/check-market-dictionaries.ts --report` passes today (773 strings per market, 779 in Egypt); everything below is what
the guard does not catch.

How to read a location: `shop.lowStock` is the key `lowStock` in the `shop` part of the market dictionary (`dictionary.ts`:
`shop` = `shop-copy.ts`, `pages` = `page-copy.ts`, `chrome` = `chrome-copy.ts`, `assistant` = `assistant-copy.ts`,
`experience` = `market-experience.ts`, `service` = `customer-service-copy.ts`, `story` = `brand-story.ts`, `meta` = `meta-copy.ts`).

---

## 1. Summary

### Counts

| Verdict | Count | What |
|---|---|---|
| Reword | 35 dictionary keys | Section 7, key by key. Four more short labels are offered at the end of section 7 as optional |
| Remove from the page | 4 keys | `shop.lowStock`; `pages.mostPopular` (a sort that sorts by nothing); `pages.lowestPrice` and `pages.highestPrice` (wrong meaning as field labels; the right words already exist) |
| Delete, never rendered | 18 keys | Section 7, "Keys nothing renders" |
| New keys needed | 5 | `shop.freeDeliveryProgress`, `service.shippingStrip`, `chrome.formCity`, `assistant.feeTo`, `assistant.priceWhere` (`chrome.rights`, counted under reword, becomes a function of the year) |
| Rename only (text stays) | 1 | `pages.popularNow` → `pages.youMayLike` |
| Keep, with a note | 17 of the 25 signal rows | Section 2 (the note says what data the words rest on). The other 8 rows: 6 reword, 2 remove |
| Hard-coded outside the dictionaries | 14 places, about 95 strings | Section 6. Two matter: the assistant's section list, and the preview pages anyone can open with `?catalog=preview` |
| Needs the owner's word before it stays | 9 sentences | Section 3, marked "owner" |
| Dialect words found | 0 | |
| Spelling, hamza or tanween faults in the dictionaries | 0 | 4 in the hard-coded preview pages, more in the dead `catalog.ts` |
| Feminine forms in the dictionaries | 6 | 3 nouns on the privacy and terms pages, 3 in the WhatsApp words |
| Feminine forms outside the dictionaries | 15 in the preview pages (reachable), more in `catalog.ts` (dead code) | Section 4.13, 4.14, 4.18 |

Signals: of the 25 rows of section 2 (demand, scarcity, novelty, rank, saving, end times), **2 rest on the supplier's stock and
read as ours** (`trending`, `stock_signal`), 1 option sorts by a field nothing fills, 1 overstates free delivery, and 21 rest on
our own prices and approved offers or are true whenever shown; four of those 21 get a clearer wording.

### The ten most important changes

1. **«مطلوبة هذه الأيام» (home shelf) is not our demand.** It is the top fifth of stock movement at the supplier, across every
   seller it serves, read from stock buckets. Reword to «من اختيارات يومياتي» or drop the shelf (2.1).
2. **«الكمية محدودة» (product page) is the supplier's low-stock flag**, shared by all its sellers, with a threshold we do not
   know. Remove the chip (2.2).
3. **The assistant lists sections the store does not have.** `shop-assistant.ts:16` holds a fixed list of seven that includes
   «الأزياء والإكسسوارات» (fashion, which is never sold) and leaves out cleaning, appliances, grooming, tools and car. Build the
   list from the store's listed sections (6.1).
4. **Three feminine nouns on the privacy and terms pages**: «لجميع العميلات», «بصفتك مستهلكة» (twice). The guard looks for verbs
   and pronouns and misses them (4.1 to 4.3).
5. **«الطلب يُفتح قريبًا»** promises a launch with no date while launch is not before 15 January 2027; another key already says
   the true sentence («الطلب عبر الموقع غير متاح الآن»). One sentence for one state (3.1).
6. **«توصيل مجاني للطلبات من X فأكثر»** reads as every order; only products that count toward the rule do (the cart and the
   assistant say so). Reword (2.14).
7. **The preview pages are public and feminine.** `?catalog=preview` on any store address shows `OfferProductPanel` and
   `OfferCartPage`: «اشتري الآن», «أضيفي إلى السلة», «اختاري العبوة», «تأكيد الطلب» as the send button. Close the switch on the
   live host, or move the words into a dictionary in the general address (6.2).
8. **Two promises about the confirmation call nobody has confirmed**: «إذا لم تردّ نعاود الاتصال» and «احتفظ برقم الطلب، فسنذكره لك
   عند الاتصال». The supplier makes the call; whether it calls again or knows our order number is not known before the G1 test
   (3.2, 3.3).
9. **The privacy page says order data reaches «شركة التوصيل» only.** It reaches the fulfilment partner that confirms by phone,
   packs and ships, and its order site. Say «شريك تجهيز الطلبات وشركة التوصيل» (3.4).
10. **The 500 page is English and left to right** (`src/lib/error-page.ts`), and the footer says «© 2026» from a fixed string that
    is wrong in seven days (6.9, 7 chrome).

Also worth the owner's eye: the top strip is 48 to 56 characters at 11 px (it wraps on a 320 px phone, 7 service); «الأم والطفل»
as the name of the children's section addresses mothers in a store for everyone (7 shop); the WhatsApp keyword is «موظّفة» (4.4).

---

## 2. Signals: demand, scarcity, novelty, rank, saving

What each signal really rests on, from the code. "Ours" means Yawmiyati's own prices, offers or orders.

| # | Key / location | Current text | Where it appears | Real data source | Verdict | Proposed text |
|---|---|---|---|---|---|---|
| 2.1 | `shop.trendingShelfTitle` (`shop-copy.ts:52`); rendered `HomeShelves.tsx:39,48` | «مطلوبة هذه الأيام» | Home page, a shelf of up to 6 products, shown with 4 or more | `trending` from `store_listing_perks` (`20261129090000_brain_commerce_v2.sql:394-395`): `percent_rank ≥ 0.8 and per_day ≥ 3` over `taager_stock_velocity`, which is pieces a day leaving **the supplier's** stock in 14 days, computed from the lower bound of stock buckets (`from_10_to_50` …), at most one reading a day. Every seller the supplier serves moves that stock. Not one Yawmiyati order is in it. Ordering is off, so we have no sales at all | **Reword** (or remove the shelf) | «من اختيارات يومياتي» |
| 2.2 | `shop.lowStock` (`shop-copy.ts:81`); rendered `ReleasedProductPage.tsx:51` | «الكمية محدودة» | Product page, a chip above the title | `stock_signal = 'low'` when the supplier's variant says `availability = 'available_with_low_qty'` (`20261204090000_public_snapshot.sql:149`). Supplier-wide stock, a threshold we do not know, no count. It is a scarcity cue the shopper cannot check and we cannot stand behind | **Remove** the chip (keep `low_stock` in the `product_viewed` event if wanted) | none. If the owner wants it kept: «كمية قليلة متاحة» |
| 2.3 | `shop.newChip` (`shop-copy.ts:52`); `ProductTile.tsx:22,37` | «جديد» | Product card, only when the card has no set, free-delivery or offer badge | `is_new` = `created_at > now() - 30 days`, where `created_at` is the supplier's own `createdAt` for the listing (`brain_commerce_v2.sql:187,393`). Not our publish date. It cannot be older in our store than at the supplier, so a flagged product has been with us 30 days at most: the word is true when shown. What it misses: a product the supplier has had for months and we added yesterday is not marked | **Keep**. Better data: our own first-publish date | (unchanged) |
| 2.4 | `shop.newShelfTitle` (`shop-copy.ts:52`); `HomeShelves.tsx:40,49` | «وصل حديثًا» | Home page shelf, with 4 or more | Same `is_new` | **Reword**: «وصل» says stock arrived with us; we hold no stock | «أُضيف حديثًا» |
| 2.5 | `assistant.newHint` (`assistant-copy.ts:17`); `ShoppingAssistant.tsx:44` | «جديد» | Assistant's product card | Same `is_new` | Keep | |
| 2.6 | `shop.sortNewest` (`shop-copy.ts:30`); `section-browse.ts:32` | «الأحدث» | Section page sort | `is_new` first, then the supplier's product number, highest first. "Newest at the supplier", not "added to our store last" | Keep the word; change the sort to our own publish date when that date is exposed | (unchanged) |
| 2.7 | `shop.sortFeatured` (`shop-copy.ts:29`), `experience.collectionTitle`, `pages.moreChoices` | «اختيارات يومياتي», «اختيارات تناسب يومك», «اختيارات أخرى من يومياتي» | Section sort (default), home first shelf title, home closing grid | `rank` from `public_catalog`: the brain's score, lifted by up to 30% by the supplier's stock movement (`brain_commerce_v2.sql:445-446`). It is our ranking; the words claim a choice, not sales | Keep | |
| 2.8 | `pages.mostPopular` (`page-copy.ts:17`); `ApprovedProductExperience.tsx:80` | «اختيارات يومياتي» | Search page, first sort option (value `popular`) | Sorts by `popularity_rank`, which no public function fills: the order is whatever came back. The key name says "most popular" | **Remove** the option; default to `sortRelevance` | none |
| 2.9 | `pages.popularNow` (`page-copy.ts:56`); `ApprovedProductExperience.tsx:72,97` | «قد يعجبك» | Search page with no result: four products | The first four featured products by the same empty `popularity_rank` (so: catalogue order). The text claims nothing; the key name does | Keep the text; **rename** the key `youMayLike`; pick the four by `rank` | (unchanged) |
| 2.10 | `shop.relatedTitle`, `shop.completeSet`, `shop.completeSetHint`, `shop.viewedTitle`, `shop.addOnsTitle` | «قد يعجبك أيضًا», «أكمل الطقم», «قطع تناسب اختيارك», «شاهدتها مؤخّرًا», «أضف إلى طلبك» | Product page rails, cart | Title similarity and sections (`recommendations.ts`), the shopper's own browser history, approved offers. No popularity claim | Keep | |
| 2.11 | `shop.offerChip` (`shop-copy.ts:16`); `ProductTile.tsx:36` | «وفّر أكثر» | Card badge on the offers page (`showOffer`) | `offer = true`: an approved quantity offer exists for the listing (ours). True, but it does not say what the offer is | **Reword** for clarity | «عرض الكمية» |
| 2.12 | `shop.bestValue` (`shop-copy.ts:81`); `BuyBox.tsx:44,66` | «الأكثر توفيرًا» | Product page quantity choice, on one option, only with 3 or more options | Our approved quantity prices: the option with the lowest price per piece | **Reword** to the rule it applies | «أقل سعر للقطعة» |
| 2.13 | `shop.save`, `shop.youSave`, `shop.addSecond`, `shop.unitEach`, `shop.unitEachAbout` | «وفّر X», «وفّرت», «أضف قطعة ثانية ووفّر X», «X للقطعة», «نحو X للقطعة» | Quantity options, cart lines and summary | `priceForQuantity` (`shop-cart.ts:73-83`): our single price × pieces minus our approved offer total. The per-piece figure is rounded up, never down | Keep | |
| 2.14 | `shop.freeDeliveryFrom` (`shop-copy.ts:78`), `shop.freeFromShort` (`:65`); `FreeDeliveryBar.tsx:44,49` | «توصيل مجاني للطلبات من X فأكثر», «ومجاني من X» | Home page under the service strip; home delivery card | The approved free-delivery rule's threshold (ours). But only products that clear the rule's margin count (`free_delivery` per listing); `shop.freeDeliveryPartial` and `assistant.freeDeliveryYes` say so | **Reword**: it must not read as every order | «توصيل مجاني من X للمنتجات المؤهّلة» and «ومجاني من X للمنتجات المؤهّلة» (check the card's one line at 320 px; if it does not fit, drop the card line and keep the link) |
| 2.15 | `shop.freeDeliveryLeft`, `freeDeliveryReached`, `freeDeliveryWithChoice`, `freeDeliveryLeftWithChoice`, `reachesFreeDelivery`, `freeDeliveryPartial` | «بقي X لتحصل على توصيل مجاني» … | Cart and product page progress bar | The same rule, computed on the cart's counting products | Keep. Fault beside it: the bar's `aria-label` is `freeDeliveryReached` («حصل طلبك على توصيل مجاني») while it is not reached (`FreeDeliveryBar.tsx:26`) | new key `shop.freeDeliveryProgress`: «التقدّم نحو التوصيل المجاني» |
| 2.16 | `shop.deliveryIncludedChip`, `shop.deliveryIncludedNote`, `assistant.deliveryFreeHint`, `shop.dailyFreeDelivery` | «توصيل مجاني», «التوصيل مجاني مع هذا المنتج، وتدفع سعره فقط عند الاستلام.», «توصيل مجاني اليوم» | Card badge, product page, assistant card, daily offer | An approved `delivery_included` offer or a free-delivery day: the price is unchanged and the store carries the fee (`offers.ts:345`: `profit = before - fee`). Really free | Keep | |
| 2.17 | `shop.dailyTitle`, `dailyNav`, `dailySeeAll`, `dailyEmptyTitle`, `dailyEmptyBody` | «عروض الثلاثاء», «عروض اليوم», «كل عروض اليوم» … | Home section, `/offers/today` | `public_daily_offers`: offers made for this calendar day in the market's time zone, re-checked against cost on every read (`daily-offers.ts`) | Keep | |
| 2.18 | `shop.dailyIntro` (`shop-copy.ts:68`); `meta.todayOffersDescription` | «أسعار خاصة بهذا اليوم فقط، تنتهي عند منتصف الليل.» | `/offers/today` header; page description | True that they end at midnight. «فقط» adds pressure and is not guaranteed: the same product can carry an offer again (the brain keeps `last_offered`), and a free-delivery day is not a "price". The guard already bans «عرض اليوم فقط» | **Reword** | «عروض هذا اليوم، وتنتهي عند منتصف الليل.» · meta: «عروض اليوم في يومياتي السعودية، وتنتهي عند منتصف الليل. الدفع نقدًا عند الاستلام.» (the store name comes from `store`) |
| 2.19 | `shop.dailyEndsIn` (`shop-copy.ts:72`) | «تنتهي العروض بعد 5 ساعات و12 دقيقة» | Daily offers heading | `ends_at` from the database: midnight in the market. A parsed day longer than 25 hours is refused | Keep: the one honest countdown | |
| 2.20 | `shop.offerUntil`, `shop.offerEndsIn`, `shop.priceUntil`, `shop.priceToday` | «العرض حتى 31 ديسمبر», «ينتهي العرض بعد 3 أيام», «بهذا السعر حتى …», «سعر اليوم» | Product page under the price; card | `sale.ends_at` of an approved time-limited price. «العرض» is used only when a usual price can be quoted; otherwise the line names the price (`FreeDeliveryBar.tsx:36`) | Keep | |
| 2.21 | Crossed-out price (`<s>`), `shop.dailyOff` | «-15%» | Daily offer chip (from 5%), card, product page | `was_price_minor`: present only when the database confirms the product was on the store at that price before (a full day at least). The percent is rounded down | Keep. Note for the owner: one full day at the higher price is the whole basis; a longer look-back (the lowest price of the last 30 days) would be the stricter standard | |
| 2.22 | `shop.insteadOf`, `shop.dailyQuantity` | «بدلًا من X», «3 قطع بسعر X» | Daily quantity deals, sets | `regular_minor`: what the same pieces cost on the store today without the offer; for a set, the sum of its pieces' own prices | Keep | |
| 2.23 | `shop.setSavingTitle`, `setPiecesSeparately`, `setPriceLabel`, `setYourSaving`, `shop.setSingleA` | «حساب التوفير», «القطع منفردة», «سعر الطقم», «توفيرك», «… وسعر الطقم أقل من مجموع أسعار قطعه منفردة.» | Set page | Our prices: pieces separately minus the set price | Keep | |
| 2.24 | `shop.filterOffers`, `shop.sortOffers`, `shop.quantityDealsTitle`, `shop.offersIntro`, `assistant.offerHint` | «عليه عرض», «العروض أولًا», «وفّر عند شراء أكثر من قطعة», «أطقم جاهزة وأسعار أقل عند شراء أكثر من قطعة.», «سعر أقل عند شراء أكثر من قطعة» | Section page, offers page, assistant | `offer`, `sale`, `kind = bundle` flags from our approved offers | Keep | |
| 2.25 | `shop.setChip`, `ourSetsTitle`, `readySetsTitle`, `bundleChip`, `inThisSet` | «طقم يومياتي», «أطقم يومياتي», «أطقم جاهزة», «طقم», «3 قطع في طقم واحد» | Offers page, cards | Sets we build against supplier-declared bundles; a set is 2 or more different real pieces (`bundle-pieces.ts`) | Keep. The difference between «أطقم يومياتي» and «أطقم جاهزة» is not explained to the shopper: see section 5 | |

Not found anywhere in the dictionaries: "best seller", "most wanted", sold counts, ratings, reviews, stars, "only N left", a
countdown not tied to a real end, "original", a warranty, a medical or slimming word. Found only in dead code: `catalog.ts:31`
carries `badge: "الأكثر طلباً"` and `compareAt` prices (section 6.3).

---

## 3. Unconfirmed promises

"Owner" in the last column means the sentence may stay as it is once the owner says the fact is confirmed.

| # | Key / location | Current text | What is not confirmed | Verdict | Proposed text |
|---|---|---|---|---|---|
| 3.1 | `shop.orderingSoonShort` (`shop-copy.ts:41`), `shop.orderingSoon` (`:54`) | «الطلب يُفتح قريبًا، واختياراتك تبقى في سلتك.» · «الطلب من هذا المتجر يُفتح قريبًا. اختياراتك تبقى في سلتك على هذا المتصفّح.» | "Soon" with no date; launch is not before 15 Jan 2027 and needs the G1 test. The guard bans the same idea in other words («قريبًا في يومياتي»). `service.preCheckoutNotice` already says it truthfully, so one state has two sentences | Reword | «الطلب غير متاح الآن، واختياراتك تبقى في سلتك.» · «الطلب من هذا المتجر غير متاح الآن. اختياراتك تبقى في سلتك على هذا المتصفّح.» |
| 3.2 | `assistant.callAnswer` (`assistant-copy.ts:20`); shown on section pages, help page, terms, assistant | «بعد إرسال الطلب نتصل بك على رقمك لتأكيده قبل الشحن. إذا لم تردّ نعاود الاتصال، ولا يُشحن الطلب قبل التأكيد.» | That the supplier's call centre calls again after a missed call | Reword until the G1 test shows it (owner) | «بعد إرسال الطلب نتصل بك على رقمك لتأكيده، ولا يُشحن الطلب قبل التأكيد.» |
| 3.3 | `shop.orderKeepNumber` (`shop-copy.ts:89`) | «احتفظ برقم الطلب، فسنذكره لك عند الاتصال.» | That the caller knows and says our order number (orders reach the supplier by SKU through the connector site) | Reword (owner) | «احتفظ برقم الطلب لتذكره عند أي سؤال عن طلبك.» |
| 3.4 | `pages.privacyGroups[0][1]` (`page-copy.ts:68`) | «… وتصل إلى شركة التوصيل لهذا الغرض وحده.» | It is not only a courier: the data goes to the fulfilment partner (its order site, its confirmation call, its packing) and then the courier | Reword | «عند إرسال الطلب نحتاج إلى اسم مَن يستلمه ورقمه وعنوانه. نستخدم هذه البيانات لتأكيد الطلب وتوصيله ومتابعته فقط، وتصل إلى شريك تجهيز الطلبات وشركة التوصيل لهذا الغرض وحده.» |
| 3.5 | `shop.privacyOrdersText` (`shop-copy.ts:93`), shown on the privacy page | «… بعد طلب لم يُستلم نطلب تأكيدًا على واتساب للطلب التالي …» | There is no WhatsApp number and `WHATSAPP_CONFIRMATIONS = false` | Reword until the number exists | «نحتفظ برمز مشفّر لرقم الهاتف لا يمكن معرفة الرقم منه، ومعه عدد الطلبات التي لم تُستلم فقط، دون الاسم أو العنوان. بعد طلب لم يُستلم قد نطلب تأكيدًا إضافيًّا للطلب التالي، وإذا تكرّر ذلك فقد نعتذر عن استقبال طلبات جديدة على الرقم نفسه. يمكنك التواصل معنا لمراجعة ذلك.» |
| 3.6 | `shop.privacyOrdersText` last sentence; `assistant.humanYes`, `humanLink`, `waHandover` | «يمكنك التواصل معنا لمراجعة ذلك.» · «في هذا الموضوع تواصل مع فريقنا على واتساب.» | No contact channel exists (`SUPPORT_WHATSAPP` empty). The assistant lines are shown only with a number (`shop-assistant.ts:90`), so they are safe; the privacy sentence is shown today and names no way to reach us | Keep the assistant lines. Privacy: leave until the number exists, then add the link (owner's list, FABLE-SITE item 17) | |
| 3.7 | `service.eg.returns`, `service.iq.returns` (`customer-service-copy.ts:61,67`) | «… يمكنك طلب استرجاعه أو استبداله خلال 14 يومًا … احتفظ بالفاتورة.» (Iraq adds «وبرقم الطلب، واذكر العيب في طلبك») | CLAUDE.md records the window (14 days, defective or different). A replacement («أو استبداله») and an invoice in the parcel («احتفظ بالفاتورة») are not in that record. Oman's sentence promises neither | Owner. If not confirmed: | «إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه خلال 14 يومًا من استلام الطلب. احتفظ برقم الطلب.» (Egypt keeps «لا يمكن فتح الطرد قبل الدفع.» at the end) |
| 3.8 | `service.sa.delivery`, `service.ae.delivery`, `service.eg.delivery` (`:42,48,60`) | «… يصل عادةً خلال يومين إلى 3 أيام في الرياض وجدة والدمام، وخلال 4 إلى 5 أيام في بقية المناطق.» · «… خلال 24 إلى 48 ساعة.» · «… خلال يومَي عمل في القاهرة …» | Hedged with «عادةً», and `commerce-facts.ts` carries matching ranges (sa 2 to 5, ae 1 to 2, eg 2 to 5). Whether these are the owner-confirmed rows of `taager_market_facts` could not be read (no database) | Keep; confirm the source (section 8) | |
| 3.9 | `service.om.delivery`, `service.iq.delivery` (`:54,66`) | «تختلف مدة التوصيل من ولاية إلى أخرى.» · «… من محافظة إلى أخرى.» | Nothing: `deliveryDays` is null for both and the sentence states no time. Correct. The question above it is «متى يصل الطلب؟», and the answer gives no day | Keep. Do not add a time until one is confirmed | |
| 3.10 | `shop.orderNow` (`shop-copy.ts:79`); `BuyBox.tsx:76,82` | «اطلب الآن» | Ordering is off in every store. The button adds to the cart and opens the cart, where the shopper learns it | Code, not words (FABLE-SITE item 7): while ordering is off show only «أضف إلى السلة» with the line from 3.1 beside it | |
| 3.11 | `service.payment` = `paymentAnswer` (`supabase/functions/_shared/payment-policy.ts:2`) | «الدفع عند الاستلام فقط. لا يتوفّر الدفع الإلكتروني عبر الموقع.» | It does not say **cash**, while 10 other strings do («الدفع نقدًا عند الاستلام»). A shopper may expect to pay the courier by card. Also «يتوفّر» against the house word «متاح» | Reword (owner confirms cash only) | «الدفع نقدًا عند الاستلام فقط. الدفع الإلكتروني غير متاح عبر الموقع.» (README repeats this sentence: `readme-policies.test.ts`) |
| 3.12 | `story.lead`, `story.origin`, `story.ending` (`brand-story.ts:18,19,28`) | «بدأت يومياتي مساحةً للمحتوى والأفكار اليومية …» · «سنواصل مشاركتك الأفكار التي تلهمنا …» | That Yawmiyati began as a content space, and that it publishes ideas today. The file's own rule is "no invented founders, dates, awards, reviews or metrics"; an origin is a claim too | Owner. If there is no content channel, the ending becomes: | «نعمل على تقديم اختيارات أقرب إلى ما تحتاج إليه. فكل يوم يستحق لمسة أجمل.» |
| 3.13 | `chrome.rights` (`chrome-copy.ts:31`) | «© 2026 يومياتي. جميع الحقوق محفوظة.» | The year is typed in; wrong from 1 January 2027 | Reword as a function | `rights:(year:number)=>"© "+year+" يومياتي. جميع الحقوق محفوظة."` |
| 3.14 | `chrome.consentAlways` (`chrome-copy.ts:36`) | «… دون كشف هويتك، ودون ملفات تعريف الارتباط.» | That the basic measuring sets no cookie. Not checked against `src/lib/analytics/` in this audit | Keep; verify (section 8) | |
| 3.15 | `experience.heroStart`, `experience.heroDescription`, `chrome.chooserLead` | «كل ما يحتاج إليه بيتك» · «… كل ما تحتاج إليه العائلة في متجر واحد.» | A store of 93 to 222 products is not "everything". The hero line is the owner's own (FABLE-SITE section 4); the claim then repeats in the line under it and on the store chooser | Keep the hero line. Reword the description so the claim is said once | «للمطبخ والبيت والتنظيف والعناية ومستلزمات الأطفال، باختيارات نراجعها واحدًا واحدًا.» (owner: only if "every product has been looked at" is to be said to shoppers) |
| 3.16 | Warranty | none in any dictionary | The assistant answers a "warranty" question from a product page's own specs when a spec label matches «ضمان» (`assistant-page.ts:22`). Page texts live in the database and were not read | Keep the code; check the pages (section 8) | |
| 3.17 | `supabase/functions/_shared/assistant/core.ts:87` | (a rule, no text) | The words «ألم», «ظهر», «رقبة» in a question send the shopper to the wellness section with «وجدتُ لك هذه الاختيارات:». Offering products as the answer to pain is close to a medical suggestion | Owner: drop «الم» from the rule, or answer pain questions with `assistant.dontKnow` | |
| 3.18 | `src/lib/seo/endpoints.ts:165` | `<g:brand>يومياتي</g:brand>` | The shopping feed tells Meta and Google that every product's brand is Yawmiyati. They are the supplier's unbranded goods | Owner, before ads: omit `g:brand` (the item already says `identifier_exists: no`) | |
| 3.19 | `pages.sectionIntro.*` (`page-copy.ts:40`) | «مكانس وغسالات صغيرة ومراوح ومدافئ …», «منظّفات وأدوات تنظيف …», «لمسات ديكور وإضاءة ومفارش …» | Each line names product types. Whether every store's section holds them (a UAE section of 3 products) needs the catalogue | Keep; check per store (section 8) | |

---

## 4. Address form, dialect, spelling

Dialect: none in the dictionaries. Hamza, tanween, shadda, digits and punctuation: none wrong in the dictionaries (the guard
holds). The faults are feminine nouns the guard does not look for, a bare «المساعدة», and everything in the files outside the
dictionaries.

| # | Location | Current | Proposed | Why |
|---|---|---|---|---|
| 4.1 | `pages.privacyGroups[2][1]` (`page-copy.ts:70`) | «لا ننشئ ملفًّا شخصيًّا عنك، والأسعار والعروض واحدة لجميع العميلات.» | «لا ننشئ ملفًّا شخصيًّا عنك، والأسعار والعروض واحدة لجميع العملاء.» | Feminine plural for the customers |
| 4.2 | `pages.termsNote` (`page-copy.ts:76`) | «راجع وصف كل منتج ومعلوماته قبل إرسال الطلب. حقوقك بصفتك مستهلكة محفوظة.» | «راجع وصف كل منتج ومعلوماته قبل إرسال الطلب. حقوقك بصفتك مستهلكًا محفوظة.» | Assumes the reader is a woman |
| 4.3 | `pages.termsGroups` → «الاسترجاع» (`page-copy.ts:82`) | «… لا تنتقص هذه الشروط من حقوقك المقرّرة بصفتك مستهلكة.» | «… لا تنتقص هذه الشروط من حقوقك المقرّرة بصفتك مستهلكًا.» | Same |
| 4.4 | `assistant.waHumanWord` (`assistant-copy.ts:42`) | «موظّفة» | «موظف» | The word the shopper types to reach a person is feminine. `whatsapp.ts:91` matches by `includes`, and the intent rule already matches «موظف», so both spellings keep working |
| 4.5 | `assistant.waOrderNotFound` (`:38`) | «… تأكّد من رقم الطلب، أو اكتب «موظّفة» لنساعدك.» | «… تأكّد من رقم الطلب، أو اكتب «موظف» لنساعدك.» | Same |
| 4.6 | `assistant.waStatusClosed` (`:40`) | «هذا الطلب مغلق الآن. اكتب «موظّفة» إذا أردت المساعدة.» | «هذا الطلب مغلق الآن. اكتب «موظف» إذا أردت المساعدة.» | Same |
| 4.7 | `assistant.closeDialog` (`:9`) | «إغلاق المساعدة» | «إغلاق مساعدة يومياتي» | ARABIC-STYLE: never a bare «المساعدة» for the assistant |
| 4.8 | `pages.privacyNote` (`page-copy.ts:66`) | «لا تكتب أي معلومات حسّاسة في البحث أو في محادثة المساعدة.» | «لا تكتب أي معلومات حسّاسة في البحث أو في محادثة مساعدة يومياتي.» | Same |
| 4.9 | `pages.privacyGroups[4][0]` (`:72`) | «البحث والمساعدة» | «البحث ومساعدة يومياتي» | Same |
| 4.10 | `pages.noMatchFor` (`:56`) | «لم نجد منتجات لـ«…»» | «لم نجد منتجات تطابق «…»» | A tatweel joins the preposition to the quotation mark; the style bans tatweel |
| 4.11 | `pages.lowestPrice`, `pages.highestPrice` (`:17`), used as the `aria-label` of the two price fields (`ApprovedCategoryProductGrid.tsx:93`, `ApprovedProductExperience.tsx:86-87`) | «الأقل سعرًا», «الأعلى سعرًا» | use `shop.priceFrom` «السعر من» and `shop.priceTo` «السعر إلى» as the labels; delete the two keys | "The cheapest" and "the dearest" are not the names of a from/to field; a screen reader hears a different thing from what is printed |
| 4.12 | `shop.sectionNames.kids` (`shop-copy.ts:95`), repeated in `seo-planning.ts:33` | «الأم والطفل» | «الأطفال والرضّع» | A section named for mothers in a store for everyone (the set was already renamed «للطفل ووالديه» in `bundles.ts:62`). Changes the section's page title and feed `product_type` |
| 4.13 | `src/components/preview/OfferProductPanel.tsx:63,67,94,98,99,109` | «اختاري منطقة التوصيل لعرض الإجمالي عند الاستلام.», «اختاري العبوة», «اختاري منطقة التوصيل لعرض الإجمالي.», «اشتري الآن» (twice), «أضيفي إلى السلة» | «اختر منطقة التوصيل لعرض المجموع عند الاستلام.», «اختر العبوة», «اختر منطقة التوصيل لعرض المجموع.», «اطلب الآن», «أضف إلى السلة» | Feminine imperatives; reachable with `?catalog=preview` (section 6.2) |
| 4.14 | `src/components/preview/OfferCartPage.tsx:17,18,39,43,63,65,70,79` | «احذفيه من السلة», «احذفيه وأعيدي اختياره», «اختاري المنطقة», «تصفّحي الأقسام …», «استكشفي الأقسام», «اختاري منطقة التوصيل», «راجعي العناصر المعلّمة», «أكملي بيانات التوصيل أولاً», «أضيفي» | «احذفه من السلة», «احذفه وأعد اختياره», «اختر المنطقة», «تصفّح الأقسام …», «تصفّح الأقسام», «اختر منطقة التوصيل», «راجع العناصر المعلّمة», «أكمل بيانات التوصيل أولًا», «أضف» | Same |
| 4.15 | `OfferCartPage.tsx:17,70,76`; `OfferProductPanel.tsx` | «معروضاً», «أولاً», «نقداً» | «معروضًا», «أولًا», «نقدًا» | Tanween after the alif |
| 4.16 | `OfferCartPage.tsx:68` | «تأكيد الطلب» as the send button | «إرسال الطلب» | The shopper's action is «إرسال الطلب»; «تأكيد الطلب» is the call |
| 4.17 | `OfferCartPage.tsx:75`; both files | «متابعة التسوق»; «الإجمالي عند الاستلام», «مشمول», «لا تتوفر صورة معتمدة», «غير متاحة» | «متابعة التسوّق»; «المجموع عند الاستلام», «مجاني», «الصورة غير متاحة» | Missing shadda; three words the dictionaries do not use (section 5) |
| 4.18 | `src/lib/store/catalog.ts:9-38` (dead code) | Arabic-Indic digits («٢–٥ أيام عمل», «١٥ ثانية»), «دفئاً», «أينما كنتِ», «نظّفي», a fashion section, `badge: "الأكثر طلباً"`, `compareAt` | delete the file with `cart.tsx` | Nothing imports it (section 6.3) |
| 4.19 | `docs/DESIGN-SYSTEM.md:20,27` | «أضيفي إلى السلة», «اطلبي الآن», «وفّري» as the examples for buttons and offer text | «أضف إلى السلة», «اطلب الآن», «وفّر» | The design document still shows the feminine forms |
| 4.20 | `docs/ARABIC-STYLE.md` §2 table | Oman's delivery area «المحافظة»; city field «الإمارة / المدينة», «الولاية / المدينة», «المحافظة / المدينة» | Oman «الولاية» (as `market-local.ts:18`); city field «المدينة / الحي» in all five (as `cod-checkout.ts:25`) or, after 6.6, «المدينة» | The standard and the code disagree |

Not a fault, recorded so nobody "fixes" it: «مساعدة يومياتي» is the assistant's fixed name, so «لتقترح عليك» (feminine verb for
the assistant itself) is right; the assistant's own first person («وجدتُ», «حوّلتُ») marks no gender; `core.ts:49` lists feminine
imperatives («اقترحي», «رشحي») only to recognise what shoppers type.

---

## 5. Terminology: one word per thing

| Concept | Chosen | Variants found, and where | Action |
|---|---|---|---|
| Delivery (the service, its fee) | «التوصيل», «رسوم التوصيل» | Consistent in the dictionaries. «قبل الشحن» is used only for the moment the parcel leaves (17 strings), as the standard says. Code keys are named `shipping*` | None |
| Free delivery | «توصيل مجاني» | «مشمول» in the preview pages (`OfferCartPage.tsx:11`, `OfferProductPanel.tsx:14,91`) | Preview: «مجاني» |
| Total | «المجموع عند الاستلام» | «المجموع مع التوصيل» (`pages.totalWithShipping`, fallback product page); «الإجمالي عند الاستلام» (preview, 6 times); «المجموع قبل التوصيل» is a different amount and stays | `pages.totalWithShipping` → «المجموع عند الاستلام»; preview the same |
| Payment | label «الدفع عند الاستلام»; in a sentence «الدفع نقدًا عند الاستلام» | Label without «نقدًا»: `paymentLabel`, `chrome.chooserCod`, `experience.heroAccent`, `experience.footerDescription`. With it: `chrome.formCod`, `chrome.chooserLead`, `meta.*`, `pages.metaDescription`, `pages.privacyGroups[1]`. The answer to «كيف أدفع؟» lacks it (3.11) | Only 3.11 |
| Cart | «السلة», «سلتك» | Consistent. Two titles for the empty cart: `shop.cartEmptyTitle` «سلتك فارغة» and `pages.cartTitle` «سلتك في انتظار اختياراتك»; two bodies: `shop.cartEmptyBody` «تصفّح الأقسام واختر ما يناسبك.» and `pages.browseHint` «تصفّح الأقسام واختر ما يناسب ذوقك.» | `pages.cartTitle` → «سلتك فارغة»; `pages.browseHint` → «تصفّح الأقسام واختر ما يناسبك.» |
| Order (the thing) | «الطلب» | Consistent | None |
| Send the order (her action) | «إرسال الطلب» | `shop.confirmOrder` holds «إرسال الطلب» (right text, misleading key name); «تأكيد الطلب» as a button in the preview (4.16); `shop.continueToOrder` «أكمل الطلب» is the step before and is fine | Rename the key `sendOrder` when convenient |
| Confirm the order (the call) | «تأكيد الطلب» | Consistent in the dictionaries | None |
| Section | «القسم», «الأقسام» | Consistent. «تصنيف», «فئة» appear only in what the assistant recognises | None |
| Offer | «عرض», «العروض», «عروض اليوم» | «وفّر أكثر» as the badge for a quantity offer (2.11); «عليه عرض» as the filter | 2.11 |
| Set | «طقم», «الأطقم» | «طقم يومياتي» / «أطقم يومياتي» (sets we put together) beside «طقم» / «أطقم جاهزة» (bundles the supplier ships as one). To a shopper both are a set; the offers page shows the two headings one under the other with no line saying how they differ | Owner: one heading «الأطقم» for both, or a line under each |
| The assistant | «مساعدة يومياتي» | Bare «المساعدة» three times (4.7 to 4.9) | Section 4 |
| The help page | «مركز المساعدة» | Consistent (4 keys hold the same text: `chrome.tabHelp`, `chrome.footerHelp`, `assistant.helpLink`, `pages.linkHelp`) | Keep one key |
| The story | «قصتنا», «قصة يومياتي» | «قصتنا» (`chrome.navStory`, `pages.storyCrumb`, `meta.storyTitle`, `experience.storyLinkLabel`, `story.endingTitle`) against «حكاية يومياتي» (`story.kicker`), «من حكايتنا» (`experience.storyEyebrow`, `pages.journey`), «كيف بدأت حكاية يومياتي؟» (`pages.storyTitle`) | `story.kicker` → «قصة يومياتي»; `pages.journey` → «من قصتنا» (`experience.storyEyebrow` holds the same text and is not rendered: delete it); `pages.storyTitle` → «كيف بدأت قصة يومياتي؟» |
| Home (the house) | «البيت» in sentences | Sentences say «البيت»; section names say «المنزل والديكور», «أدوات المنزل», «الأجهزة المنزلية»; picture descriptions say «منزلي» | None: names and adjectives may differ from the running word |
| Customer | «العملاء» (rarely needed) | «العميلات» once (4.1) | 4.1 |
| Whoever receives the order | «مَن يستلم الطلب» | Consistent | None |
| Phone | «الجوال» (sa, ae, om), «الموبايل» (eg, iq); «الهاتف» in the privacy text only | As the standard says | None |
| Delivery area | «المنطقة» (sa), «الإمارة» (ae), «الولاية» (om), «المحافظة» (eg, iq) | The standard's table says «المحافظة» for Oman (4.20) | Fix the document |
| Available | «متاح» | «لا يتوفّر الدفع الإلكتروني» (3.11); «لا تتوفر صورة معتمدة», «غير متاحة» mixed in the preview | 3.11, 4.17 |
| "Show more" | «عرض المزيد» | One text for two actions: more products (`shop.loadMore`) and the rest of a description (`shop.readMore`); `pages.loadMore` «عرض المزيد من المنتجات». «عرض» is also the word for an offer | Low priority: `shop.readMore` → «اقرأ المزيد» |
| Brand | «يومياتي» | Written as a literal in 3 dictionaries (`shop.brand`, `chrome.brand`, `pages.brand`) and 8 code lines (6.8) | One constant |

Duplicated sentences across keys (same text, several keys; a change must be made in each until they are merged):
«تصفّح الأقسام» (3 keys), «كل المنتجات» (3), «مسار الصفحة» (3), «إعادة المحاولة» (3), «الرئيسية» (3), «اختيارات يومياتي» (3),
«نتصل بك لتأكيد الطلب قبل الشحن» (`shop.reassureCall`, `chrome.formCall`), «السعر: من الأقل إلى الأعلى» and its pair (2 each),
«أضف إلى السلة» and «تمت الإضافة إلى السلة» (`shop`, `assistant`), «الدفع والتوصيل والاسترجاع» (2), «تفاصيل صغيرة تجمّل يومك» (2).
On the home page's first screen «الدفع عند الاستلام» is read three times: the top strip, the hero's second line and the first
promise card.

---

## 6. Hard-coded Arabic outside the dictionaries

The customer components under `src/components/store`, `src/components/analytics` and `src/routes` hold **no** Arabic literal:
every hit there is a code comment. The 404 and the in-app error page read `chrome.notFound*` and `chrome.error*`. What is left:

| # | File:line | Text | Seen by a shopper? | Proposed home |
|---|---|---|---|---|
| 6.1 | `src/lib/store/shop-assistant.ts:16` (used at `:40` and `:93`) | `groups`: «المنزل والديكور», «المطبخ والقهوة», «الأم والطفل», «الجمال والعناية», **«الأزياء والإكسسوارات»**, «الراحة والاسترخاء», «التنظيم الذكي» | **Yes**: the assistant's answer to "what sections do you have?" in every store. It names fashion (never sold) and omits cleaning, appliances, grooming, tools, car, and it lists sections a store may not hold | No literal: the store's listed sections (`listed-sections.ts`: 3 or more products) with names from `shop.sectionNames`, as the WhatsApp path already does (`whatsapp.ts:102`: `facts.sections`) |
| 6.2 | `src/components/preview/OfferProductPanel.tsx:10-109` (26 strings) and `OfferCartPage.tsx:11-79` (45 strings) | Full list in 4.13 to 4.17, plus: «بيئة اختبار: المنتجات والأسعار ورسوم التوصيل هنا تجريبية، ولا يُرسل أي طلب.», «لماذا الطلب آمن», «نتصل لتأكيد طلبك», «الإجمالي واضح قبل الطلب», «مراجعة الطلب», «عبوة غير متاحة», «الكمية / العبوة», «استقبال الطلبات غير مفعّل في هذه البيئة …», «اختيارات إضافية قد تعجبك», «إضافة للإجمالي: » | **Yes, by address**: `previewCatalogActive()` (`offer-source.ts:32-38`) turns on with `?catalog=preview` on any host and stays for the browser session. The pages then show sample products with a test notice | First choice: refuse `catalog=preview` on the live host (as `fixtureHostAllowed` does for fixtures). Otherwise a `preview-copy.ts` in the dictionary, in the general address, with the corrections of section 4 |
| 6.3 | `src/lib/store/catalog.ts:5-38`, with `src/lib/store/cart.tsx` | Sample Saudi catalogue: eight products, six sections including «إكسسوارات» (fashion), `badge: "الأكثر طلباً"`, `compareAt`, «٢–٥ أيام عمل», feminine lines | No: only `cart.tsx` imports it and nothing imports `cart.tsx` | Delete both files (the comment in `approved-product-experience.ts:3` already forbids importing it) |
| 6.4 | `src/lib/store/shop-assistant.ts:10` | `SHOP_ASSISTANT_SUGGESTIONS`: «كيف أختار القسم المناسب؟», «ما المنتجات المتاحة؟», «كيف أعرف السعر؟», «كم رسوم التوصيل؟» | No: only two tests read it; the assistant shows `assistant.suggestions` | Delete, and point the tests at `assistant.suggestions` |
| 6.5 | `src/lib/store/shop-assistant.ts:24` | «رسوم التوصيل إلى » + place + amount | **Yes** (Egypt, a delivery question that ends with a governorate) | `assistant.feeTo:(place:string,amount:string)=>"رسوم التوصيل إلى "+place+" "+amount+"."` |
| 6.6 | `src/lib/store/cod-checkout.ts:25` | `cityLabel`: «المدينة / الحي» for all five | **Yes**: the order form's city field. The address field's hint also asks for the district («الحي، الشارع، رقم المبنى أو أقرب معلم»), so the district is asked twice | `chrome.formCity`: «المدينة» |
| 6.7 | `src/lib/store/shop-assistant.ts:46` | «يظهر سعر كل منتج في صفحته بعملة المتجر. لا أذكر سعرًا أو خصمًا غير المعروض هناك.» | No: `localShopAnswer` is kept for its tests | `assistant.priceWhere`, or delete `localShopAnswer` with its tests |
| 6.8 | `src/lib/seo/endpoints.ts:112,122,165,173`; `share-meta.ts:21`; `structured-data.ts:16,21,30`; `seo-editorial-schema.ts:28-30` | «يومياتي», «يومياتي » + country | **Yes**: share cards (`og:site_name`), structured data, the feed title, `llms.txt` | `shop.brand` and `meta.store` (both exist) |
| 6.9 | `src/lib/error-page.ts:1-30` | English, `lang="en"`, left to right: "This page didn't load", "Something went wrong on our end. You can try refreshing or head back home.", "Try again", "Go home" | **Yes**: the server's 500 answer (`server.ts`, `start.ts`) | Arabic, `lang="ar" dir="rtl"`, from the texts that exist: title `chrome.errorTitle` «حدث خطأ غير متوقع», body `chrome.errorBody` «تعذّر عرض الصفحة الآن. حاول مرة أخرى أو عد إلى الرئيسية.», buttons `chrome.errorRetry` «إعادة المحاولة» and `chrome.errorHome` «العودة إلى يومياتي» (the page has no market: use the Saudi dictionary, the four texts are the same in all five) |
| 6.10 | `src/lib/store/seo-planning.ts:33-36` | `categoryNames`: the eleven section names again | In section page drafts (planning code); the names must not drift from the dictionary | `shop.sectionNames` (one list; 4.12 changes it) |
| 6.11 | `src/lib/store/shop-assistant.ts:15`, `src/lib/store/market-policy-pages.ts:13` | `POUND`: «جنيه واحد», «جنيهان», «جنيهات», «جنيهًا», «جنيه» (twice) | Yes, inside Egypt's fee sentences | `NOUNS.pound` in `supabase/functions/_shared/arabic.ts`, with the other counted nouns |
| 6.12 | `src/fixtures/preview-catalog-data.ts`, `src/fixtures/storefront-offers.ts` | Sample product titles and pack labels | Only through 6.2 | Test data: stays, once 6.2 is closed |
| 6.13 | `supabase/functions/_shared/brain/bundles.ts:20-62` | Set names and lines: «روتين العناية بالشعر», «كل ما يحتاج إليه شعرك في طلب واحد», «ركن القهوة», «قهوتك المفضّلة في البيت», «وقت الاسترخاء», «راحة تستحقها في آخر اليوم», «للطفل ووالديه» … (10 sets) | **Yes**: set titles on the offers and set pages. Outside `src`, and not in the dictionary guard's list. All ten read correctly in the general address | Leave in place; add the file to `check-market-dictionaries.ts` so the guard reads it |
| 6.14 | `src/lib/store/market-identity.ts:3-7`, `egypt-shipping-evidence.ts:22-29`, `supabase/functions/_shared/order/regions.ts` | Country names, currency labels, governorates, towns | Yes | Data, not sentences: stay. `market-identity.ts` repeats the country names of `market-local.ts` (one source would do) |

Not customer text (left as they are): the word lists that search, "similar products", sub-sections, the assistant's intent rules
and the opened-categories filter match against (`smart-search.ts`, `sub-sections.ts`, `recommendations.ts`, `assistant-page.ts`,
`opened-categories.ts`, `verified-merchandising.ts`, `offer-recommendations.ts`, `core.ts`); the owner's dashboard
(`src/components/owner`, English by design); `src/lib/store/simulation/*` (tests only).

---

## 7. Change list by dictionary

Only keys that should change. "Current → proposed", then the reason. Function keys show the Arabic the function builds.

### `src/lib/store/shop-copy.ts`

| Key (line) | Current | Proposed | Reason |
|---|---|---|---|
| `trendingShelfTitle` (52) | «مطلوبة هذه الأيام» | «من اختيارات يومياتي» | 2.1: supplier stock movement, not our demand |
| `lowStock` (81) | «الكمية محدودة» | remove the key and the chip (`ReleasedProductPage.tsx:49-51`) | 2.2 |
| `newShelfTitle` (52) | «وصل حديثًا» | «أُضيف حديثًا» | 2.4 |
| `offerChip` (16) | «وفّر أكثر» | «عرض الكمية» | 2.11: says what the offer is |
| `bestValue` (81) | «الأكثر توفيرًا» | «أقل سعر للقطعة» | 2.12: the rule the code applies |
| `dailyIntro` (68) | «أسعار خاصة بهذا اليوم فقط، تنتهي عند منتصف الليل.» | «عروض هذا اليوم، وتنتهي عند منتصف الليل.» | 2.18: no «فقط» |
| `freeDeliveryFrom` (78) | «توصيل مجاني للطلبات من X فأكثر» | «توصيل مجاني من X للمنتجات المؤهّلة» | 2.14 |
| `freeFromShort` (65) | «ومجاني من X» | «ومجاني من X للمنتجات المؤهّلة» | 2.14 |
| `freeDeliveryProgress` (new) | (the bar's label uses `freeDeliveryReached`) | «التقدّم نحو التوصيل المجاني» | 2.15: the label said "reached" before it was |
| `orderingSoonShort` (41) | «الطلب يُفتح قريبًا، واختياراتك تبقى في سلتك.» | «الطلب غير متاح الآن، واختياراتك تبقى في سلتك.» | 3.1 |
| `orderingSoon` (54) | «الطلب من هذا المتجر يُفتح قريبًا. اختياراتك تبقى في سلتك على هذا المتصفّح.» | «الطلب من هذا المتجر غير متاح الآن. اختياراتك تبقى في سلتك على هذا المتصفّح.» | 3.1 |
| `orderKeepNumber` (89) | «احتفظ برقم الطلب، فسنذكره لك عند الاتصال.» | «احتفظ برقم الطلب لتذكره عند أي سؤال عن طلبك.» | 3.3 |
| `privacyOrdersText` (93) | «… بعد طلب لم يُستلم نطلب تأكيدًا على واتساب للطلب التالي …» | «… بعد طلب لم يُستلم قد نطلب تأكيدًا إضافيًّا للطلب التالي …» (full text in 3.5) | 3.5: no WhatsApp yet |
| `sectionNames.kids` (95) | «الأم والطفل» | «الأطفال والرضّع» | 4.12 |

Keep as they are, though they were questioned: `newChip`, `sortNewest`, `sortFeatured`, `save`, `youSave`, `addSecond`, `insteadOf`,
`dailyOff`, `dailyEndsIn`, `offerUntil`, `offerEndsIn`, `priceUntil`, `priceToday`, `deliveryIncludedChip`, `deliveryIncludedNote`,
`dailyFreeDelivery`, `setSingleA` (section 2). `orderNeedsConfirm`, `orderConfirmButton` speak of WhatsApp and are shown only when
the server asks for a WhatsApp confirmation, which is off.

### `src/lib/store/page-copy.ts`

| Key (line) | Current | Proposed | Reason |
|---|---|---|---|
| `privacyGroups[2][1]` (70) | «… واحدة لجميع العميلات.» | «… واحدة لجميع العملاء.» | 4.1 |
| `termsNote` (76) | «… حقوقك بصفتك مستهلكة محفوظة.» | «… حقوقك بصفتك مستهلكًا محفوظة.» | 4.2 |
| `termsGroups` «الاسترجاع» (82) | «… المقرّرة بصفتك مستهلكة.» | «… المقرّرة بصفتك مستهلكًا.» | 4.3 |
| `privacyGroups[0][1]` (68) | «… وتصل إلى شركة التوصيل لهذا الغرض وحده.» | «… وتصل إلى شريك تجهيز الطلبات وشركة التوصيل لهذا الغرض وحده.» | 3.4 |
| `privacyNote` (66) | «… أو في محادثة المساعدة.» | «… أو في محادثة مساعدة يومياتي.» | 4.8 |
| `privacyGroups[4][0]` (72) | «البحث والمساعدة» | «البحث ومساعدة يومياتي» | 4.9 |
| `noMatchFor` (56) | «لم نجد منتجات لـ«…»» | «لم نجد منتجات تطابق «…»» | 4.10 |
| `mostPopular` (17) | «اختيارات يومياتي» | remove the key and the `popular` option | 2.8 |
| `popularNow` (56) | «قد يعجبك» | same text, key renamed `youMayLike` | 2.9 |
| `lowestPrice`, `highestPrice` (17) | «الأقل سعرًا», «الأعلى سعرًا» | remove; the fields use `shop.priceFrom`, `shop.priceTo` | 4.11 |
| `cartTitle` (48) | «سلتك في انتظار اختياراتك» | «سلتك فارغة» | One title for the empty cart (section 5) |
| `browseHint` (48) | «تصفّح الأقسام واختر ما يناسب ذوقك.» | «تصفّح الأقسام واختر ما يناسبك.» | Same sentence as `shop.cartEmptyBody` |
| `storyTitle` (46) | «كيف بدأت حكاية يومياتي؟» | «كيف بدأت قصة يومياتي؟» | One word for the story |
| `journey` (46) | «من حكايتنا» | «من قصتنا» | Same |
| `totalWithShipping` (34) | «المجموع مع التوصيل» | «المجموع عند الاستلام» | One word for the total |

### `src/lib/store/assistant-copy.ts`

| Key (line) | Current | Proposed | Reason |
|---|---|---|---|
| `closeDialog` (9) | «إغلاق المساعدة» | «إغلاق مساعدة يومياتي» | 4.7 |
| `callAnswer` (20) | «… لتأكيده قبل الشحن. إذا لم تردّ نعاود الاتصال، ولا يُشحن الطلب قبل التأكيد.» | «بعد إرسال الطلب نتصل بك على رقمك لتأكيده، ولا يُشحن الطلب قبل التأكيد.» | 3.2 |
| `waHumanWord` (42) | «موظّفة» | «موظف» | 4.4 |
| `waOrderNotFound` (38) | «… أو اكتب «موظّفة» لنساعدك.» | «لم أجد طلبًا بهذا الرقم مرتبطًا برقمك على واتساب. تأكّد من رقم الطلب، أو اكتب «موظف» لنساعدك.» | 4.5 |
| `waStatusClosed` (40) | «… اكتب «موظّفة» إذا أردت المساعدة.» | «هذا الطلب مغلق الآن. اكتب «موظف» إذا أردت المساعدة.» | 4.6 |
| `askAboutProduct` (25) | «هل لديك سؤال عن هذا المنتج؟ اسأل مساعدة يومياتي» | «اسأل مساعدة يومياتي عن هذا المنتج» | 47 characters on one full-width button with an icon: two lines on a 320 px phone |
| `feeTo` (new) | (literal in `shop-assistant.ts:24`) | `(place,amount)=>"رسوم التوصيل إلى "+place+" "+amount+"."` | 6.5 |
| `priceWhere` (new, or delete with `localShopAnswer`) | (literal in `shop-assistant.ts:46`) | «يظهر سعر كل منتج في صفحته بعملة المتجر. لا أذكر سعرًا أو خصمًا غير المعروض هناك.» | 6.7 |

### `src/lib/store/chrome-copy.ts`

| Key (line) | Current | Proposed | Reason |
|---|---|---|---|
| `rights` (31) | «© 2026 يومياتي. جميع الحقوق محفوظة.» | `(year:number)=>"© "+year+" يومياتي. جميع الحقوق محفوظة."` | 3.13 |
| `formCity` (new) | (`cityLabel` in `cod-checkout.ts:25`: «المدينة / الحي») | «المدينة» | 6.6 |

### `src/lib/store/meta-copy.ts`

| Key (line) | Current | Proposed | Reason |
|---|---|---|---|
| `todayOffersDescription` (18) | «عروض اليوم في يومياتي السعودية: أسعار خاصة بهذا اليوم تنتهي عند منتصف الليل، والدفع نقدًا عند الاستلام.» | `"عروض اليوم في "+store+"، وتنتهي عند منتصف الليل. الدفع نقدًا عند الاستلام."` | 2.18: with `dailyIntro` |

### `src/lib/store/customer-service-copy.ts` and `supabase/functions/_shared/payment-policy.ts`

| Key (line) | Current | Proposed | Reason |
|---|---|---|---|
| `paymentAnswer` (`payment-policy.ts:2`) | «الدفع عند الاستلام فقط. لا يتوفّر الدفع الإلكتروني عبر الموقع.» | «الدفع نقدًا عند الاستلام فقط. الدفع الإلكتروني غير متاح عبر الموقع.» | 3.11. README repeats it; the edge functions read the same constant |
| `topStrip` (73), with a new `shippingStrip` per market | «الدفع عند الاستلام · التوصيل 28 ريالًا للطلب كله» (sa 48 characters, ae 48, eg 51, om 55, iq 56) | `paymentLabel+" · "+shippingStrip`, where `shippingStrip` is: sa «التوصيل 28 ر.س», ae «التوصيل 19 د.إ», om «التوصيل 3 ر.ع», eg «التوصيل من 95 ج.م», iq «التوصيل 7,000 د.ع» (33 to 38 characters) | The strip is 11 px, one line. Not measured in a browser here: measure at 320 px before and after |
| `facts.eg.returns` (61), `facts.iq.returns` (67) | see 3.7 | see 3.7, only if the owner does not confirm the replacement and the invoice | 3.7 |

No change: `shipping`, `delivery`, `returnsShort`, `tracking`, `confirmation`, `preCheckoutNotice`, `orderNote`. The differences
between the five stores in this file are the fee, the time, the window and Egypt's parcel note, and nothing else; each is a local
fact. The return windows match CLAUDE.md word for number: sa 7, ae 7, om 15 (defective or different), eg 14 and iq 14 (defective
or different).

### `src/lib/store/market-experience.ts`

| Key (line) | Current | Proposed | Reason |
|---|---|---|---|
| `heroDescription` (59) | «للمطبخ والبيت والتنظيف والعناية ومستلزمات الأطفال… كل ما تحتاج إليه العائلة في متجر واحد.» | owner's choice, see 3.15 | The hero's claim said twice |

### `src/lib/store/brand-story.ts`

| Key (line) | Current | Proposed | Reason |
|---|---|---|---|
| `kicker` (17) | «حكاية يومياتي» | «قصة يومياتي» | One word for the story |
| `ending` (28) | «سنواصل مشاركتك الأفكار التي تلهمنا، ونعمل على تقديم اختيارات أقرب إلى ما تحتاج إليه. فكل يوم يستحق لمسة أجمل.» | owner's choice, see 3.12 | A promise of content |

### `src/lib/store/market-policy-pages.ts`, `src/lib/store/policy-facts.ts`

No text change. `POUND` moves to `arabic.ts` (6.11).

### Keys nothing renders (18): delete after one more search

A search of `src`, `supabase/functions` and `scripts` (tests left out) finds no reader for: `experience.announcement`,
`experience.discoverDescription` (two tests read it), `experience.storyEyebrow`, `service.deliveryHeading`, `shop.videoChip`,
`shop.picksTitle`, `shop.freeDeliveryCounts`, `shop.setSave`, `shop.viewSet`, `shop.orderConfirmButton` (keep if WhatsApp
confirmations are coming), `shop.productNotFoundTitle`, `shop.productNotFoundBody`, `shop.moreFrom`, `chrome.tabHelp`,
`chrome.flagOf`, `chrome.focusedNote`, `assistant.viewProduct`, `pages.loadFailed`. Dead text is still proofread by the guard and
still misleads the next audit (`picksTitle`, `mostPopular`).

### Long labels on a 320 px phone (character counts; not measured in a browser)

| Key | Text | Characters | Where | Proposal |
|---|---|---|---|---|
| `service.topStrip` | see above | 48 to 56 | strip above the header | above |
| `assistant.askAboutProduct` | «هل لديك سؤال عن هذا المنتج؟ اسأل مساعدة يومياتي» | 47 | product page button | above |
| `assistant.searchEmptyAsk` | «لم تجد ما تبحث عنه؟ اسأل مساعدة يومياتي» | 39 | search panel button | «اسأل مساعدة يومياتي» |
| `pages.seePolicies` | «كل تفاصيل الدفع والتوصيل والاسترجاع» | 35 | link under the questions | «تفاصيل الدفع والتوصيل» |
| `shop.removeUnavailable` | «احذف المنتجات غير المتاحة للمتابعة» | 34 | cart alert (text, wraps) | keep |
| `shop.addSecond` | «أضف قطعة ثانية ووفّر 12.50 ر.س» | about 30 | cart button | keep; check it at 320 px |
| `chrome.placeStay` | «سأطلب لشخص داخل هذا البلد» | 25 | country notice button | keep; check |
| `shop.sortLow`, `shop.sortHigh` | «السعر: من الأقل إلى الأعلى» | 26 | sort menu | «السعر: الأقل أولًا», «السعر: الأعلى أولًا» |

---

## 8. What could not be checked, and why

1. **Product pages, titles, bullets, FAQ and alt texts** (what the brain and the sessions wrote) are in the database; no database
   and no live page was opened. The words "original", warranty, medical and slimming claims are checked there by `parseContent`
   and `language-rules.ts`, not by this audit. Section 3.16 depends on it.
2. **What the data looks like today**: how many products carry `trending`, `is_new` or `stock_signal = 'low'` per store, whether
   any shelf shows at all, and whether a supplier listing's `createdAt` ever resets (which would mark an old product «جديد»).
3. **Whether the delivery times of Saudi Arabia, UAE and Egypt, the replacement in Egypt and Iraq, and the invoice are the
   owner-confirmed rows** of `taager_market_facts` (3.7, 3.8). The return windows and fees do match CLAUDE.md.
4. **Rendered length**: nothing was built or opened in a browser, so the 320 px findings are character counts. Measure the top
   strip, the product page's assistant button, the cart's «أضف قطعة ثانية …» button and the home delivery card after 2.14.
5. **«دون ملفات تعريف الارتباط»** (3.14): `src/lib/analytics/` was not read for cookies or storage.
6. **The edge functions' own texts**: `supabase/functions` was searched for Arabic (24 files) but only the assistant's shared
   rules, the WhatsApp planner, the payment sentence and the set names were read. The page writer's prompts and
   `taager-facts.ts` were not audited; the paid assistant is off.
7. **Section intro lines against each store's real sections** (3.19), and whether every store's «أطقم جاهزة» and «أطقم يومياتي»
   are both non-empty.
8. **Non-TypeScript files**: `src/styles.css`, `public/`, HTML templates and the connector site's files were not searched for
   Arabic.
9. **The origin story** (3.12): only the owner knows whether Yawmiyati began as a content space.
10. **The unused-key list** rests on a name search; a key read through a computed name would be missed (`pages.browseFrothers`
    and its three siblings are read that way in `MarketPreview.tsx:46` and were taken off the list for that reason).

---

## 9. Applied on 25 Dec 2026

Applied on a local build only (no live page, no database). Row numbers are this document's. Checks after the change: `bun run build`
exit 0, every test passes, `bun scripts/check-market-dictionaries.ts` passes (827 strings per market: the preview pages' words are now
in the dictionary), the TypeScript error count did not rise.

### 9.1 Applied

**Section 2 (signals)**
- 2.1 `shop.trendingShelfTitle` → «من اختيارات يومياتي» (the shelf stays).
- 2.2 The «الكمية محدودة» chip and the key `shop.lowStock` are removed from the product page; `low_stock` stays in the
  `product_viewed` event.
- 2.4 `shop.newShelfTitle` → «أُضيف حديثًا».
- 2.8 The `popular` option is gone from the search page's sort (the default was already `sortRelevance`); `pages.mostPopular` deleted.
  The `popular` value stays in `approved-product-experience.ts` because a test sorts by it.
- 2.9 `pages.popularNow` renamed `pages.youMayLike` (text unchanged); the four products are picked by `rank`.
- 2.11 `shop.offerChip` → «عرض الكمية».
- 2.12 `shop.bestValue` → «أقل سعر للقطعة».
- 2.14 `shop.freeDeliveryFrom` → «توصيل مجاني من X للمنتجات المؤهّلة». The home delivery card's line (`shop.freeFromShort`,
  `FreeDeliveryShort`) is **dropped**, as the row says for a line that does not fit: the card's text column is about 78 px wide on a
  320 px phone and the new sentence is about 33 characters at 11 px. The link line (`HomeFreeDelivery`) stays.
- 2.15 New key `shop.freeDeliveryProgress` «التقدّم نحو التوصيل المجاني» is the progress bar's `aria-label`.
- 2.18 `shop.dailyIntro` → «عروض هذا اليوم، وتنتهي عند منتصف الليل.»; `meta.todayOffersDescription` → «عروض اليوم في {store}، وتنتهي عند
  منتصف الليل. الدفع نقدًا عند الاستلام.»
- Every "Keep" row is unchanged (2.3, 2.5, 2.6, 2.7, 2.10, 2.13, 2.16, 2.17, 2.19 to 2.25).

**Section 3 (only the six rows the owner's instruction covers)**
- 3.2 `assistant.callAnswer` → «بعد إرسال الطلب نتصل بك على رقمك لتأكيده، ولا يُشحن الطلب قبل التأكيد.»
- 3.3 `shop.orderKeepNumber` → «احتفظ برقم الطلب لتذكره عند أي سؤال عن طلبك.»
- 3.4 `pages.privacyGroups[0][1]` → «… وتصل إلى شريك تجهيز الطلبات وشركة التوصيل لهذا الغرض وحده.»
- 3.5 `shop.privacyOrdersText` → «… بعد طلب لم يُستلم قد نطلب تأكيدًا إضافيًّا للطلب التالي …»
- 3.13 `chrome.rights` is built from the current year (`rightsLine(year)` in `chrome-copy.ts`). It stays a string in the dictionary,
  made from the year at the moment the page is made, so `StoreChrome.tsx` is not touched.
- 3.15 `experience.heroDescription` → «للمطبخ والبيت والتنظيف والعناية ومستلزمات الأطفال، في متجر واحد.» (the claim "everything the family needs" is said once, in the hero line; no new claim added).
  condition stands for the owner: the sentence says every product is looked at one by one.

**Section 4 (address form, dialect, spelling)**
- 4.1 to 4.3 «العملاء», «مستهلكًا» (twice). 4.4 to 4.6 «موظف». 4.7 to 4.9 «مساعدة يومياتي». 4.10 «لم نجد منتجات تطابق «…»».
- 4.11 in `ApprovedProductExperience.tsx`: the two price fields are labelled `shop.priceFrom` and `shop.priceTo`.
- 4.12 `shop.sectionNames.kids` → «الأطفال والرضّع» (also the title in `smart-search.ts`; `seo-planning.ts` now reads the dictionary).
- 4.13 to 4.17 The preview pages: every string is in the new `src/lib/store/preview-copy.ts` (part of the dictionary, read by the
  guard) in the general address, with «إرسال الطلب», «المجموع عند الاستلام», «مجاني», «الصورة غير متاحة», «متابعة التسوّق», and the
  tanween before the alif. The two components hold no Arabic.
- 4.18 `catalog.ts` and `cart.tsx` deleted (6.3). 4.19 `docs/DESIGN-SYSTEM.md`. 4.20 `docs/ARABIC-STYLE.md` (Oman «الولاية»; city field
  «المدينة»).
- **Guard** (`language-rules.ts`, `check-market-dictionaries.ts`), extended, nothing loosened: new `HOUSE_ADDRESS` (feminine nouns
  for the shopper or the staff: عميلة، عميلات، مستهلكة، متسوّقة، زبونة، موظّفة، سيدتي، عزيزتي; and «اشتري», «استكشفي»); new
  `HOUSE_SPELLING` rows (a bare «المساعدة» for the assistant, «حكاية يومياتي / حكايتنا», «الإجمالي», «الأم والطفل», any tatweel,
  «مطلوبة هذه الأيام / الأكثر طلبًا / الكمية محدودة / وصل حديثًا», «اليوم فقط», «نعاود الاتصال / فسنذكره لك»); the set names of
  `bundles.ts` are read by the guard; `src/components/preview` is under the hard-coded-Arabic ceiling (0). These are dictionary
  rules: the page checker (`feminineAddress`, `SPELLING`, `BANNED_WORDING`) is unchanged, so no live product page is judged
  differently.

**Section 5 (terminology)**
- Total: `pages.totalWithShipping` → «المجموع عند الاستلام»; preview the same. Free delivery in the preview: «مجاني».
- Cart: `pages.cartTitle` → «سلتك فارغة»; `pages.browseHint` → «تصفّح الأقسام واختر ما يناسبك.»
- Send the order: key `shop.confirmOrder` renamed `shop.sendOrder` (text unchanged); preview button «إرسال الطلب».
- The assistant: section 4. The story: `story.kicker` → «قصة يومياتي», `pages.journey` → «من قصتنا», `pages.storyTitle` → «كيف بدأت قصة
  يومياتي؟», `experience.storyEyebrow` deleted.
- "Show more": `shop.readMore` → «اقرأ المزيد». Brand: one constant `BRAND` (`market-local.ts`) read by `shop`, `chrome`, `pages` and
  `seo-editorial-schema.ts`.

**Section 6 (hard-coded Arabic)**
- 6.1 The assistant's section list is the store's listed sections (`useListedSections`, names from `shop.sectionNames`); no list is
  written in `shop-assistant.ts`; no fashion section. Without the store's list it names every section of the dictionary.
- 6.2 The words moved to `preview-copy.ts` (the row's second choice). The switch `?catalog=preview` is unchanged.
- 6.3 `catalog.ts` and `cart.tsx` deleted: a search of the repository found no import of either.
- 6.4 `SHOP_ASSISTANT_SUGGESTIONS` deleted; its one test reads `assistant.suggestions`.
- 6.5 `assistant.feeTo`. 6.6 `chrome.formCity` «المدينة» (`cityLabel` removed from `cod-checkout.ts`). 6.7 `assistant.priceWhere`
  (`localShopAnswer` kept: three test files use it).
- 6.8 only in `seo-editorial-schema.ts` (the rest is in `src/lib/seo/`, see 9.3).
- 6.9 The 500 page is Arabic, right to left, from `chrome.error*`. 6.10 `seo-planning.ts` reads `shop.sectionNames`.
  6.11 `NOUNS.pound` in `arabic.ts`. 6.13 the guard reads `bundles.ts`. 6.12 and 6.14: stay, as the rows say.

**Section 7 (per dictionary)**: every row above, plus `assistant.askAboutProduct` → «اسأل مساعدة يومياتي عن هذا المنتج», and the top
strip: new `service.shippingStrip` per market («التوصيل 28 ر.س», «التوصيل 19 د.إ», «التوصيل 3 ر.ع», «التوصيل من 95 ج.م», «التوصيل 7,000
د.ع») and `service.topStrip` = «الدفع عند الاستلام · » + that (33 to 38 characters). Not measured in a browser.

**Keys nothing renders: 16 of the 18 deleted** after a search of `src` (tests included), `scripts`, `supabase/functions`, `tools`,
`docs` and the workflows: `experience.announcement`, `experience.storyEyebrow`, `service.deliveryHeading`, `shop.videoChip`,
`shop.picksTitle`, `shop.freeDeliveryCounts`, `shop.setSave`, `shop.viewSet`, `shop.productNotFoundTitle`,
`shop.productNotFoundBody`, `shop.moreFrom`, `chrome.tabHelp`, `chrome.flagOf`, `chrome.focusedNote`, `assistant.viewProduct`,
`pages.loadFailed`. Also deleted because this change left them unused: `shop.lowStock`, `shop.freeFromShort`, `pages.mostPopular`.

### 9.2 Not applied: waits for the owner

- 3.1 `shop.orderingSoonShort`, `shop.orderingSoon`: «الطلب يُفتح قريبًا، واختياراتك تبقى في سلتك.» · «الطلب من هذا المتجر يُفتح قريبًا. اختياراتك تبقى في سلتك على هذا المتصفّح.» → proposed «الطلب غير متاح الآن، واختياراتك تبقى في سلتك.» · «الطلب من هذا المتجر غير متاح الآن. اختياراتك تبقى في سلتك على هذا المتصفّح.»
- 3.6 `shop.privacyOrdersText`, last sentence: «يمكنك التواصل معنا لمراجعة ذلك.» → proposed: leave until a contact number exists, then add the link.
- 3.7 `service.eg.returns`, `service.iq.returns`: «… يمكنك طلب استرجاعه أو استبداله خلال 14 يومًا من استلام الطلب. احتفظ بالفاتورة …» → proposed, if the replacement and the invoice are not confirmed: «إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه خلال 14 يومًا من استلام الطلب. احتفظ برقم الطلب.»
- 3.8 `service.sa.delivery`, `service.ae.delivery`, `service.eg.delivery`: «… يصل عادةً خلال يومين إلى 3 أيام في الرياض وجدة والدمام …» · «… خلال 24 إلى 48 ساعة.» · «… خلال يومَي عمل في القاهرة …» → proposed: keep; confirm the source.
- 3.9 `service.om.delivery`, `service.iq.delivery`: «تختلف مدة التوصيل من ولاية إلى أخرى.» · «… من محافظة إلى أخرى.» → proposed: keep; add no time until one is confirmed.
- 3.10 `shop.orderNow`: «اطلب الآن» while ordering is off → proposed (code): show only «أضف إلى السلة» with the "ordering is not open" line beside it.
- 3.11 `service.payment` (`payment-policy.ts`): «الدفع عند الاستلام فقط. لا يتوفّر الدفع الإلكتروني عبر الموقع.» → proposed «الدفع نقدًا عند الاستلام فقط. الدفع الإلكتروني غير متاح عبر الموقع.»
- 3.12 `story.lead`, `story.origin`, `story.ending`: «سنواصل مشاركتك الأفكار التي تلهمنا، ونعمل على تقديم اختيارات أقرب إلى ما تحتاج إليه. فكل يوم يستحق لمسة أجمل.» → proposed, if there is no content channel: «نعمل على تقديم اختيارات أقرب إلى ما تحتاج إليه. فكل يوم يستحق لمسة أجمل.»
- 3.14 `chrome.consentAlways`: «… دون كشف هويتك، ودون ملفات تعريف الارتباط.» → proposed: keep; verify against `src/lib/analytics/`.
- 3.16 Warranty: no text in any dictionary → proposed: keep the code; check the pages in the database.
- 3.17 `assistant/core.ts:87`: the words «ألم», «ظهر», «رقبة» send the shopper to the wellness section → proposed: drop «الم» from the rule, or answer with `assistant.dontKnow`.
- 3.18 `src/lib/seo/endpoints.ts`: `<g:brand>يومياتي</g:brand>` → proposed: omit `g:brand` before ads.
- 3.19 `pages.sectionIntro.*`: «مكانس وغسالات صغيرة ومراوح ومدافئ …» and the others → proposed: keep; check each store's sections.
- Section 5, sets: «أطقم يومياتي» beside «أطقم جاهزة» → proposed: one heading «الأطقم» for both, or a line under each (the row is marked "owner").
- 3.15, the two other places of the claim: `experience.heroStart` «كل ما يحتاج إليه بيتك» (the owner's own line) and `chrome.chooserLead` «… وكل ما تحتاج إليه العائلة …» are unchanged; the row proposed a text only for the description.

### 9.3 Skipped for another reason

- 4.11 and section 7, `pages.lowestPrice` / `pages.highestPrice`: **kept**, because `ApprovedCategoryProductGrid.tsx` still reads them
  and that file was being edited by another change. There the two fields' `aria-label` should become `shop.priceFrom` /
  `shop.priceTo`, then the two keys can go.
- 6.8 in `src/lib/seo/endpoints.ts`, `share-meta.ts`, `structured-data.ts` (the literal «يومياتي»): not touched, the folder was being
  edited by another change. Use `BRAND` from `market-local.ts` and `meta.store`.
- 2.6 (sort by our own publish date) and 2.3 (our own first-publish date for «جديد»): `section-browse.ts` was being edited, and
  the date is not exposed by the database.
- Keys nothing renders, two kept: `experience.discoverDescription` (a test reads it: `market-experience.test.ts`), and
  `shop.orderConfirmButton` (the row says keep it if WhatsApp confirmations are coming; `orderNeedsConfirm` beside it is rendered).
- Section 5, the help page ("keep one key"): `chrome.footerHelp`, `assistant.helpLink`, `pages.linkHelp` still hold the same text
  «مركز المساعدة» (`chrome.tabHelp` is deleted). Merging them changes no word and touches `StoreChrome.tsx`, which the footer change
  was editing.
- 6.2, first choice (refuse `?catalog=preview` on the live host): not done; the words were moved instead, as decided. The switch
  still opens sample products with the test notice on any host.
- 6.12 `src/fixtures/storefront-offers.ts`: the sample add-on labels «أضيفي خطّاف تنظيم», «أضيفي مشبك شعر» and «محلياً» in the sample
  descriptions stay. They are test data whose text is part of the approval fingerprint the M12 tests check (changing them failed 13
  tests); they are seen only through the preview switch.
- 2.8, the `popular` sort value in `approved-product-experience.ts`: kept (a test sorts by it); no page offers it.
- "Long labels on a 320 px phone", the optional rows (`assistant.searchEmptyAsk`, `pages.seePolicies`, `shop.sortLow`,
  `shop.sortHigh`): skipped as decided.
- Nothing was measured in a browser: the top strip, the product page's assistant button and the home delivery card (now without
  its free-delivery line) should be looked at on a 320 px phone at the next local screenshots.

---

## 10. Owner decisions of 25 Dec 2026, applied

Applied on a local build only (no live page, no database). Decision 4 (the brand story, row 3.12) is not decided yet:
`brand-story.ts` is untouched. Tests for every decision below: `src/test/owner-decisions-2026-12-25.test.ts`.

**1. «الطلب يُفتح قريبًا»: keep it until launch (row 3.1).** No change. `shop.orderingSoonShort` and `shop.orderingSoon` stay as they
are; the proposal of row 3.1 is closed.

**2. Egypt and Iraq returns: only what the confirmed record says (row 3.7).** The record is CLAUDE.md, "The windows the stores state
today": Saudi Arabia and UAE 7 days; Oman 15 days, Egypt and Iraq 14 days, for a defective or different product.
- `service.eg.returns`: «… يمكنك طلب استرجاعه أو استبداله خلال 14 يومًا من استلام الطلب. احتفظ بالفاتورة. لا يمكن فتح الطرد قبل الدفع.» →
  «إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه خلال 14 يومًا من استلام الطلب. احتفظ برقم الطلب. لا يمكن فتح الطرد قبل الدفع.»
- `service.iq.returns`: «… يمكنك طلب استرجاعه أو استبداله خلال 14 يومًا من استلام الطلب. احتفظ بالفاتورة وبرقم الطلب، واذكر العيب في طلبك.» →
  «إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه خلال 14 يومًا من استلام الطلب. احتفظ برقم الطلب.»
- Oman, Saudi Arabia and UAE were checked against the same record and say nothing beyond it (window, condition, «احتفظ برقم الطلب»).
  One sentence is left for the owner: Saudi Arabia ends with «وحقوقك النظامية محفوظة». It is not a promise of ours or of the
  supplier (it says the law still applies), so it was kept; say so if it should go.
- In step: `README.md` (both tables; "return or exchange" is now "return"), the policy page (`market-policy-pages.ts` reads the
  dictionary), the assistant and `/api/store-facts` (they quote the dictionary), `policy-facts.ts` (its templates never named a
  replacement or an invoice), structured data (`returnPolicy`: a window only for sa and ae, unchanged).
- Files: `src/lib/store/customer-service-copy.ts`, `README.md`.

**3. Payment is cash on delivery (row 3.11).**
- `paymentAnswer` (`service.payment`, the policy page, the help page, the assistant, `/api/store-facts`, llms.txt):
  «الدفع عند الاستلام فقط. لا يتوفّر الدفع الإلكتروني عبر الموقع.» → «الدفع نقدًا عند الاستلام فقط. الدفع الإلكتروني غير متاح عبر الموقع.»
- `shop.orderThanksBody`: «… وتدفع عند الاستلام.» → «… وتدفع نقدًا عند الاستلام.»
- `experience.footerDescription`: «… والدفع عند الاستلام.» → «… والدفع نقدًا عند الاستلام.»
- Labels stay short: `paymentLabel` «الدفع عند الاستلام» (top strip, headings, the store chooser's `chooserCod`) and the hero's
  accent «والدفع عند الاستلام» (the owner's own line). `shop.deliveryIncludedNote` («وتدفع سعره فقط عند الاستلام») is about what is
  paid, not how, and is unchanged.
- Files: `supabase/functions/_shared/payment-policy.ts`, `src/lib/store/shop-copy.ts`, `src/lib/store/market-experience.ts`.

**5. The assistant never answers a health question with products (row 3.17).**
- Old rule: the words «ألم», «ظهر», «رقبة» pointed to the wellness section and the answer was «وجدتُ لك هذه الاختيارات:» with products.
- New rule (`asksForHealthAdvice` in `supabase/functions/_shared/assistant/core.ts`, intent `health`, checked before everything
  else): a question about pain, an illness, symptoms, a treatment, a medicine, pregnancy, losing weight, or a benefit asked of a
  part of the body («هل هو مفيد للركبة؟») gets one fixed sentence, no product, no page fact and no link, and is never sent to the
  paid model. New key `assistant.healthAnswer`:
  «لا أستطيع تقديم نصيحة صحية، والأفضل أن تسأل الطبيب. إذا كنت تبحث عن منتج، فاكتب اسمه وسأعرض عليك المتاح منه.»
- A plain product request («أريد وسادة للرقبة», «مدلّك», «حزام دعم الظهر») is answered with products as before. The pain word and the
  parts of the body are gone from the "need → section" table, so they open no section.
- Same rule on the site (`assistantAnswer`, `localShopAnswer`), on WhatsApp (`planMessage`; the sentence reaches it through
  `/api/store-facts` as `assistant.health`) and in the paid model's instructions (`buildPrompt`).
- The line: a request that names a product type is a product request even when it names a condition or a part of the body
  («مدلّك لآلام الظهر», «وسادة للحامل», «حزام للظهر»): it gets the ordinary list («وجدتُ لك هذه الاختيارات:»), which makes no health
  claim. The health sentence is for a question that asks for advice or whether something treats, suits or is safe («ظهري يؤلمني
  ماذا أفعل», «ما علاج ألم الرقبة», «هل ينفع للحامل», «هل يناسب مرضى السكري»), and for one that names only the condition or
  "something" («شيء لآلام الظهر», «دواء للسعال»). «حامل» alone (a stand) and «الأم» (the mother) are not health words.
- Also: «متى يصل الطلب؟» (the policy page's own question) was not read as a delivery question by the assistant; it is now.
- Files: `supabase/functions/_shared/assistant/core.ts`, `whatsapp.ts`, `src/lib/store/assistant-copy.ts`, `shop-assistant.ts`,
  `src/lib/seo/endpoints.ts`.

**6. Shopping feed: no brand unless the product page confirms it is genuine (row 3.18).**
- `<g:brand>يومياتي</g:brand>` is removed from both feeds (Google Merchant and Meta); `identifier_exists: no` stays. Product
  structured data never carried a brand.
- The hook for a later products session: `brand_verified?: string` on `PublicListing` and `verifiedBrand(row)` in
  `src/lib/seo/verified-brand.ts`. When a catalogue row carries a confirmed maker's name, the feed writes `g:brand` and the
  Product node writes `brand`; the store's own name is refused whatever the row says. Nothing sets the field today.
- Files: `src/lib/seo/endpoints.ts`, `structured-data.ts`, `verified-brand.ts`, `src/lib/store/public-catalog.ts`.

**7. Delivery times: only where a record confirms one (rows 3.8, 3.9).** The only written record of delivery times in the
repository is `docs/archive/SUPPLIER-POLICIES-2026-11-20.md` (the supplier's own country policies, supplied by the owner on
20 Nov 2026; the file says they were not revalidated since). CLAUDE.md and README record no delivery time.

| Store | Time | Record |
|---|---|---|
| Saudi Arabia | kept: 2 to 3 days in Riyadh, Jeddah and Dammam, 4 to 5 days elsewhere | `SUPPLIER-POLICIES-2026-11-20.md` line 9 |
| UAE | kept: 24 to 48 hours | same file, line 16 |
| Egypt | kept: 2 working days (Cairo, Giza, Alexandria), 3 (Lower Egypt, Qalyubia), 2 to 5 elsewhere; the last now says «أيام عمل» as the record does | same file, line 28 |
| Oman | none shown («تختلف مدة التوصيل من ولاية إلى أخرى.»; no `deliveryTime` in structured data) | same file, line 24: "No clearly established Oman delivery SLA" |
| Iraq | none shown («تختلف مدة التوصيل من محافظة إلى أخرى.»; no `deliveryTime`) | same file, line 39: "No verifiable nationwide delivery ETA" |

- `service.eg.delivery`: «… وخلال يومين إلى 5 أيام في بقية الوجهات.» → «… وخلال يومين إلى 5 أيام عمل في بقية الوجهات.»
- The record is cited in a comment in `customer-service-copy.ts` and `commerce-facts.ts`. For the owner: if the supplier's
  20 November policies are not what "confirmed" means, say so and the three times come out in one line each
  (`delivery` in `customer-service-copy.ts`, `deliveryDays: null` in `commerce-facts.ts`).
- Files: `src/lib/store/customer-service-copy.ts`, `src/lib/seo/commerce-facts.ts`.

**8. The sample catalogue only on staging and for the signed-in owner (row 6.2, first choice).**
- `previewCatalogActive()` (`src/lib/store/offer-source.ts`) now asks `previewCatalogAllowed(host, ownerSignedIn)` first. On the
  store's public address (`yawmiyati.shop`, `www`, and any other name under the store's domains) `?catalog=preview` and a flag
  left in the tab do nothing for a visitor. They work for a tab that holds the owner's session from /admin (`owner-session.ts`,
  the same session the owner's test order uses), and for anyone on a host that is not the public address (staging, a preview, a
  local build).
- It is still a display switch, not a lock: the samples hold no secret.

**Also: the 404 and 500 pages.**
- 404 (`__root.tsx`): Arabic, right to left, general address, never indexed (the root's default), a way back (inside a store:
  its home and its sections; outside the stores: the five stores by name). Nothing to fix.
- 500 inside the app (`ErrorComponent`): the same, with "try again" and the store's home. Nothing to fix.
- The standalone 500 (`src/lib/error-page.ts`): it was black on grey with one link. Now the brand's colours (the tokens of
  `styles.css` as hex with their oklch values), the brand line, "try again", home, and the five stores by name; 44 px targets;
  `noindex,nofollow`; no request to any address (no stylesheet, font, picture or script file).

## 11. Owner decisions of 26 December

The owner's words, and what changed. Everything was done and checked locally (the stand-in, no live site, no database).
Status: **CI-PASSED locally**, not deployed.

**A. "Remove the story"** (the claim that the store began as a content space is not confirmed; rows 3.12 and decision 4 of 25 Dec).
- Removed: the five `/<cc>/story` routes, `StoreStoryPage`, `brand-story.ts` (24 strings per store), the home page's story block
  and its photograph, the links in the header menu, the phone menu and the footer, the sitemap entries, the llms.txt line, the
  page's title and description (`meta.storyTitle`, `storyPageMetadata`), the analytics page type, and the "same page in your
  store" rule for that address. The assistant, the store facts, the help page, the chooser, the 404 page and the Organization
  structured data never told the story; a test now holds that.
- Strings removed per store, besides the 24: `experience.storyLinkLabel`, `storyBrowseLabel`, `storyTitle`, `storyDescription`;
  `chrome.navStory`; `meta.storyTitle`; `pages.storyCrumb`, `journeyLabel`, `altCoffee`, `altHome`, `altBeauty`, `worldAlt`,
  `journey`, `storyTitle`, `storyIntro`, `difference`, `question`.
- `/sa/story` (and the other four) answers **404** with the store's own "page not found" (no pattern for retired addresses
  exists in the repository, so no redirect).
- Home page: the two photo banners are now followed directly by the questions block. Nothing was put in the story block's place.
- Kept: the neutral description of the store (what it sells, cash on delivery, one store per country) and the writer's
  spelling rule «حكاية» → «قصة» in `language-rules.ts` (a rule for product pages, not a story).

**B. "Delivery times from the 20 November supplier-policy file: yes, treat them as confirmed, shown as 'usually X–Y days'."**
Source of every time: `docs/archive/SUPPLIER-POLICIES-2026-11-20.md`, confirmed by the owner on 26 Dec 2026 (rows 3.8, 3.9 and
decision 7 are closed). One full sentence and one short form per country:

| Store | Full sentence (`service.delivery`, unchanged) | Short form (`service.deliveryShort`, new) |
|---|---|---|
| sa | «بعد تأكيد الطلب، يصل عادةً خلال يومين إلى 3 أيام في الرياض وجدة والدمام، وخلال 4 إلى 5 أيام في بقية المناطق.» | «يصل الطلب عادةً خلال يومين إلى 5 أيام» |
| ae | «بعد تأكيد الطلب، يصل عادةً خلال 24 إلى 48 ساعة.» | «يصل الطلب عادةً خلال 24 إلى 48 ساعة» |
| eg | «بعد تأكيد الطلب، يصل عادةً خلال يومَي عمل في القاهرة والجيزة والإسكندرية، وخلال 3 أيام عمل في الوجه البحري والقليوبية، وخلال يومين إلى 5 أيام عمل في بقية الوجهات.» | «يصل الطلب عادةً خلال يومين إلى 5 أيام عمل» |
| om | no time: «تختلف مدة التوصيل من ولاية إلى أخرى.» | none (empty) |
| iq | no time: «تختلف مدة التوصيل من محافظة إلى أخرى.» | none (empty) |

- The full sentences already said «عادةً» and the file's numbers; they are unchanged. The short form is the whole range of the
  full sentence. It is shown in the delivery row of the facts box on product and set pages (`DoorFacts`); the full sentence,
  with the city split, is in that box's fold, and stays everywhere else (home questions, policy page, help, assistant,
  WhatsApp facts, llms.txt, store facts). Structured data keeps the same ranges (`deliveryDays`).

**C. "Keep «وحقوقك النظامية محفوظة» in the Saudi returns sentence."** No change; a test holds the sentence word for word.

**D. "Hashed phone to ad platforms at purchase: yes, hashed only, and say so on the privacy page."**
- `ADS_HASHED_CONTACT=true`; `ADS_LIVE` stays `false` (nothing is sent today). The code now hashes the phone only: the hashed
  name and country (Meta) and e-mail (Snap) were removed. Details: `docs/handoff/ADS-READINESS.md`, section 4.
- New privacy group in all five stores (`pages.privacyGroups`), title «رقم الهاتف وقياس الإعلانات»:
  «عندما نعلن عن المتجر على سناب شات أو ميتا (فيسبوك وإنستغرام)، نشارك مع المنصة عند إرسال طلبك رمزًا مشفّرًا لرقم هاتفك لا يمكن
  معرفة الرقم منه، لقياس نتائج الإعلان. لا نشارك الرقم نفسه ولا الاسم ولا العنوان. ولا يحدث ذلك إلا بعد موافقتك على مشاركة أحداث
  التسوّق مع منصات الإعلان، ويمكنك الرفض.»
- Open: the consent prompt's line (`chrome.consentOptional`) does not mention the phone; unchanged, for the owner to decide.

**E. "Top strip: yes, «الدفع نقدًا عند الاستلام»."** (`service.topStrip`; the label «الدفع عند الاستلام» stays everywhere else.)

| Store | Strip | Width of the text at 320 px (288 px free) |
|---|---|---|
| sa | الدفع نقدًا عند الاستلام · التوصيل 28 ر.س | 208 px, one line |
| ae | الدفع نقدًا عند الاستلام · التوصيل 19 د.إ | 198 px, one line |
| om | الدفع نقدًا عند الاستلام · التوصيل 3 ر.ع | 194 px, one line |
| eg | الدفع نقدًا عند الاستلام · التوصيل من 95 ج.م | 222 px, one line |
| iq | الدفع نقدًا عند الاستلام · التوصيل 7,000 د.ع | 220 px, one line |

The store chooser shows the same line under each store's name.

**Counts.** 868 → 830 strings per store: 41 removed (A), 3 added (`service.deliveryShort`, the privacy group's title and text).
Tests: `src/test/owner-decisions-2026-12-26.test.tsx`.
