# Video plan: the first 30 videos (28 December 2026)

A plan. Nothing here is published and no ad account was touched. Log of the test videos: `VIDEOS-2026-12-28.md`. Tools: `scripts/videos/`.
All examples are Saudi. Arabic is at most 6 words on screen at a time ("/" = next text).

## Rules for every video

- **Name of the file**: `product-or-theme_country_ad-or-reel_opening_version.mp4`, for example `21986-glass-air-fryer_sa_ad_B_v1.mp4`. The builder makes it.
- **Ad**: 0-2 s the product already working, 2-6 s one benefit shown, 6-9 s price, delivery, cash on delivery, "order now". Then the 1 s brand card.
- **Reel**: 12-20 s, a useful idea, a soft ending, no price.
- **Name**: only on the last card. Name, logo and colours are in `settings.json` ("brand"); they come last. The brand videos (27 to 30) are scripts only until then.
- **Five countries**: one scene list. `build.py --country eg` puts in that country's price, currency, delivery words and dialect. It refuses to build without a price. The product must be on sale in that country, and a native reader checks the words of the UAE, Oman, Egypt and Iraq first.
- **True only**: see the last section. No customers, reviews, numbers or results we do not have. Never the word warranty.
- **Price drops**: only a price that was really charged before.
- **Where**: "Ads" = Snapchat, TikTok and Instagram paid. "Reels" = Instagram Reels, TikTok and Snapchat Spotlight, free posts. Paid only after ordering is open.
- **Credits** are Creatify credits, from the prices of 28 December: a start picture 0.71, a 5 s shot 1.35 (0.65 in the cheaper quality). Add about 30% for shots that must be made again.

## 1 to 9. Product ads: 3 products, 3 openings

Goal: find which first 2 seconds sell. **Only the opening changes; seconds 2 to 10 are identical**, so the ads system compares openings and nothing else. Where: Ads.

| # | File | First 2 seconds | Opening text | Footage | Credits |
|---|---|---|---|---|---|
| 1 | 21986 A **made** | Chicken browning behind the glass | شوف أكلك وهو يتحمّر | Creatify | 0 more |
| 2 | 21986 B | Pale fries turn golden, close up | من بطاطس نية لذهبية | Shot already made, new cut | 0 |
| 3 | 21986 C | A hand sets the food on the rack and closes the head | حط أكلك وسكّر عليه | Creatify from our photo | 2.1 |
| 4 | 19998 A **made** | Water pushes dust off a white car | شوف الغبار وهو ينزل | Creatify | 0 more |
| 5 | 19998 B | Foam covers the front of the car | غطّ سيارتك رغوة | Shot already made, new cut | 0 |
| 6 | 19998 C | Water clears sand from yard tiles | الحوش قبل السيارة | Creatify from our photo | 2.1 |
| 7 | 21985 A **made** | The robot goes down the window by itself | يمشي على الزجاج لحاله | Creatify | 0 more |
| 8 | 21985 B | A thumb presses the remote, the robot turns | اضغط الزر وهو يتحرك | Taager's video | 0 |
| 9 | 21985 C | Close: the pads turn on the glass | قماشتين تدور على الزجاج | Creatify from our photo | 2.1 |

Scenes and text of the identical part:
- **21986**: large bowl, small bowl (Taager's video): «وعاء كبير للعائلة 4 لتر» / «ووعاء صغير 1.5 لتر» / «299 ريال + 28 ريال توصيل» / «الدفع عند الاستلام. اطلب الحين».
- **19998**: foam, the machine with gun and bottle, rinse: «رغوة وغسيل عند باب بيتك» / «مع المسدس وعلبة الرغوة» / «279 ريال + 28 ريال توصيل» / «الدفع عند الاستلام. اطلب الحين».
- **21985**: robot turning, remote in the hand (Taager's video), window: «ينظّف وهو يتحرك» / «وتوجّهه بالريموت» / «229 ريال + 28 ريال توصيل» / «الدفع عند الاستلام. اطلب الحين».

## 10 to 18. Product reels

Goal: useful, so people save and share it; it also warms people up before the ads. Where: Reels.

| # | Reel | First 2 seconds | Scenes and text | Footage | Credits |
|---|---|---|---|---|---|
| 10 | 21986 A **made** | A limp fry droops | ليش البطاطس تطلع طرية؟ / لأنها مكوّمة فوق بعضها / وزّعها طبقة وحدة / اضبط الحرارة / وتابعها من الزجاج / جرّبها الليلة | Creatify, Taager | 0 more |
| 11 | 21986 B | A greasy glass bowl in the sink | كيف تنظّف وعاء القلاية؟ / خلّه يبرد أول / ماء وإسفنجة ناعمة / نشّفه وركّبه / وجاهز للطبخة الجاية | Creatify 2 shots, Taager bowl | 3.4 |
| 12 | 21986 C | Two bowls, one big, one small | لك وحدك أو للعائلة؟ / الصغير لوجبة شخص / الكبير للعائلة / نفس الجهاز / بدّل الوعاء بس | Taager, 1 Creatify shot | 2.1 |
| 13 | 19998 A **made** | A dry cloth on a dusty car | لا تمسح الغبار وهو ناشف / ممكن يخدش الصبغ / ماء أول / ركّب علبة الرغوة / غطّها بالرغوة / اشطفها من فوق لتحت / وكله عند بيتك | Creatify, Taager | 0 more |
| 14 | 19998 B | Sand on the yard tiles | الحوش مليان رمل؟ / ابدأ من الجدار / وامشِ لجهة التصريف / لا تقرّب من الكهرباء / وخلّه ينشف | Creatify 2 shots | 3.4 |
| 15 | 19998 C | A hose going into a bucket | ما عندك حنفية قريبة؟ / حط الخرطوم في سطل / شغّل الجهاز / واغسل بهدوء | Taager hose, 1 Creatify shot | 2.1 |
| 16 | 21985 A **made** | An arm that cannot reach a high window | الشباك العالي ما توصله؟ / امسح الغبار أول / رطّب القماش / اربط حبل الأمان / وخلّه يمشي لحاله / وأنت ارتاح | Creatify, Taager | 0 more |
| 17 | 21985 B | A dirty pad comes off | القماش صار أسود؟ / فكّه من الحلقة / اغسله وخلّه ينشف / ركّب الثاني / وكمّل الشباك | Taager (pads, rings), 1 Creatify shot | 2.1 |
| 18 | 21985 C | The clip of the safety rope closes | قبل لا تشغّله / اربط الحبل بشي ثابت / وصّل الكهرباء / جرّبه من تحت / وبعدها خلّه يطلع | Taager only | 0 |

## 19 to 22. Collections

Goal: show there is more than one product, and learn which one people tap. Where: Reels first, then the best one as an ad to the section page.
Each: 15 s + card, five products, 2.5 s each, one use per product, the count on screen, no prices. All 20 were on sale in Saudi Arabia in the ads plan of 26 December: check each page again on the day, and drop any product that is out of stock or marked "not featured". 15661 and 4988 are dearer than a rival's ad, so if a collection becomes a paid ad, swap them first.
Footage: Taager's videos and our clean photos, plus two Creatify shots each. Credits: 4.1 each.

| # | Theme | First 2 seconds | Products and text |
|---|---|---|---|
| 19 | Car: «5 أشياء تفيدك في السيارة» | A soft tyre fills with air | 15661 نفّاخة رقمية للكفرات / 13078 منفاخ يطيّر الغبار / 19998 غسيل عند البيت / 13493 مبخرة للسيارة / 23092 فانوس للطوارئ |
| 20 | Kitchen: «5 أشياء تختصر وقت المطبخ» | Vegetables fall into the cutter | 16772 قطّاعة خضار كهربائية / 18816 مفرمة ثوم صغيرة / 22525 مقص الورقيات / 13558 عجّانة ومفرمة / 21986 قلاية زجاجية |
| 21 | Home: «5 أشياء تريّحك في البيت» | The robot on the window | 21985 روبوت الشبابيك / 4988 ممسحة مع سطل / 21169 فرشاة الأرضيات / 19955 كشاف للحوش / 13482 مكنسة برميل |
| 22 | Travel: «5 أشياء للبر والسفر» | The air bed rises | 22348 فراش بمنفاخ داخلي / 17871 كرسي ينطوي / 21178 ترمس 4 لتر / 23256 كشاف يشحن الجوال / 23092 فانوس بالشمس |

## 23 to 26. Weekly offers

Goal: a reason to come back every week. Where: Reels and stories every Thursday, and as an ad only to people who visited.
10 s: three products, 2.5 s each, then the card. **The products and prices come from that week's offers on our own pages, never typed from memory.** If fewer than three real offers run, there is no video that week.
- First 2 s: the strongest offer, product in use, its price large.
- Text: «عروض هالأسبوع» / «{المنتج} {السعر}» three times / «+ 28 ريال توصيل» / «الدفع عند الاستلام». Say «ينتهي {التاريخ}» only when the page shows that end date. A crossed-out price only if the page shows one.
- Footage: Taager's videos, our photos, shots we already have. Credits: 0 to 1.4 each.

Themes: 23 kitchen, 24 car, 25 home and cleaning, 26 the most ordered of the first month (**only when we have real orders to count; until then "new this week", «وصل حديثًا»**).

## 27. How to order and pay at the door (first version made, no name in it)

- Goal: remove the fear of paying first. Where: pinned on every profile, answers to comments, and an ad to people who opened the order page and left.
- First 2 s: a product page and «ما تدفع شي قبل ما يوصلك».
- Scenes: product, tap, form, send, order number and total. Text: اضغط اطلب الآن / بدون بطاقة وبدون حساب / اكتب اسمك وعنوانك / أرسل الطلب / نتصل بك للتأكيد / الدفع عند الاستلام.
- Footage: our own store on a local copy, made-up shopper. Credits: 0. Record again after the new name and colours (two commands, about two minutes).

## 28. Trust video (script only)

- Goal: answer "who are you and what if something is wrong?". Where: pinned, and an ad to people who visited but did not order. 15 s + card.
- First 2 s: a doorbell, a hand opens a home door to a parcel. «تخاف تطلب من متجر جديد؟»
- Scenes and text: a phone rings on a table «نتصل بك قبل الشحن» / a parcel on the doorstep «عادةً خلال يومين إلى 5 أيام» (Saudi only) / cash and a parcel change hands, hands only «وتدفع عند الباب» / the parcel on a table, the returns page of our store on a phone «الاسترجاع خلال 7 أيام» / the card.
- Footage: Creatify, hands and objects only, plain parcel. **No face, no "customer", no speech**: an actor saying they are happy would be an invented review. Credits: 8.
- By country: UAE «عادةً خلال 24 إلى 48 ساعة» and 7 days; Oman and Iraq no delivery time; Oman 15 days, Egypt and Iraq 14 days, all three only for a defective or different product: «لو وصل تالف أو مختلف». Egypt also: the parcel cannot be opened before paying, so never show anyone opening it at the door.

## 29. Launch video, 15 to 20 seconds (script only)

- Goal: say what the store is, in one feeling: small things that make the day easier. Where: Ads on launch day for one week at a small budget, pinned after that. Product ads keep most of the money: a launch video makes people know us, it rarely sells by itself.
- First 2 s: three quick real moments in one home, no logo: dust slides off a car, fries turn gold behind glass, the robot moves on a window.
- Scenes: 2-5 s small problems (a high window, a sandy yard, limp fries) «يومك مليان أشياء صغيرة» / 5-12 s the answers, five products, 1.4 s each, cut on the beat «كل شي له حل» / 12-15 s a parcel at the door, hands and cash «يوصلك وتدفع عند الباب» / 15-17 s card: new name, «متجر لكل البيت».
- Footage: two thirds from the shots we have, four new Creatify shots. Music: one track kept for all brand videos. Credits: 8.
- Do not produce before the name, logo and colours are final (2 January) and ordering is open.

## 30. Ramadan video (script only)

- Goal: orders for the kitchen and home before Ramadan. Ramadan 2027 is expected around 8 February, by moon sighting: **ready 15 January, runs from about 20 January**, because delivery takes days. Where: Ads and Reels. 15 s + card.
- First 2 s: a kitchen just before sunset, food browning behind glass. «باقي ساعة على الأذان؟»
- Scenes and text: «حط السمبوسة في القلاية» / the rack in one layer «طبقة وحدة بس» / the cutter with vegetables «والشوربة خضارها جاهز» / a family table, hands only, dates and water «واجلس مع أهلك» / «جهّز مطبخك قبل رمضان» / the card.
- Rules: calm music without heavy beats, no religious text or Quran as decoration, no health or fasting claims, no "arrives before Ramadan" promise. Food on screen must be food the fryer is shown cooking.
- Footage: four Creatify shots with our fryer and cutter. Credits: 8.
- By country the food changes: Egypt «السمبوسك», Iraq «البورك», UAE and Oman «السمبوسة».

## Credits and order of work

| Group | Videos | Credits |
|---|---|---|
| Product ads (6 still to make) | 9 | 6 |
| Product reels (6 still to make) | 9 | 13 |
| Collections | 4 | 16 |
| Weekly offers | 4 | 3 |
| How to order | 1 | 0 |
| Trust, launch, Ramadan | 3 | 24 |
| Shots made again (about 30%) | | 19 |
| **All** | **30** | **about 81** |

1. Before 2 January: nothing to pay. Videos 2, 5, 8 and 18 need no credits.
2. After the name is final: the three openings per product (1 to 9), the reels, the new recording of 27.
3. 10 to 15 January: Ramadan (30), trust (28), launch (29), car and kitchen collections.
4. After launch: weekly offers, then more videos only for the openings that sell.

## Promises checked against our store pages (28 December 2026)

From `src/lib/store/customer-service-copy.ts` and `supabase/functions/_shared/payment-policy.ts`.

| | Delivery fee | Time we may say | Returns we may say |
|---|---|---|---|
| Saudi Arabia | 28 SAR for the whole order | usually 2 to 5 days | within 7 days |
| UAE | 19 AED | usually 24 to 48 hours | within 7 days |
| Oman | 3 OMR | none | defective or different, 15 days |
| Egypt | from 95 EGP | usually 2 to 5 working days | defective or different, 14 days |
| Iraq | 7,000 IQD | none | defective or different, 14 days |

All five: cash on delivery, no card and no account, we call to confirm before shipping. Never say: free returns, order tracking, warranty, "delivery included", "original", an exact arrival day.
