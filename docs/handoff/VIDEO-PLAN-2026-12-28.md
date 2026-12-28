# Video plan: the first 30 videos (28 December 2026)

A plan. Nothing here is published and no ad account was touched. Log of the test videos: `VIDEOS-2026-12-28.md`. Tools: `scripts/videos/`.
**Corrected the same day by the owner's review**: free delivery from an amount, no AI-made cleaning results, 19998 only in free reels, new 21985 script.
**Nothing may be published before pull request 833 is live**: the delivery words are the ones it brings.
All examples are Saudi. Arabic is at most 6 words on screen at a time ("/" = next text).

## Rules for every video

- **Name of the file**: `product-or-theme-country-ad-or-reel-opening-version.mp4`, for example `21986-glass-air-fryer-sa-ad-b-v1.mp4`. The builder makes it. Only small letters, digits and hyphens, at most 50 characters: the ads system (pull request 833) refuses anything else.
- **Ad**: 0-2 s the product already working, 2-6 s one benefit shown, 6-9 s price, delivery, cash on delivery, "order now". Then the 1 s brand card.
- **Reel**: 12-20 s, a useful idea, a soft ending, no price.
- **Name**: only on the last card. Name, logo and colours are in `settings.json` ("brand"); they come last. The brand videos (27 to 30) are scripts only until then.
- **Five countries**: one scene list. `build.py --country eg` puts in that country's price, currency, delivery words and dialect. It refuses to build without a price. The product must be on sale in that country, and a native reader checks the words of the UAE, Oman, Egypt and Iraq first.
- **Never an AI-made before and after, or an AI-made cleaning result, for any product** (owner, 28 Dec 2026). An AI shot may show the product moving or working on something ordinary; a result is shown only when it was really filmed.
- **Delivery** is chosen by the builder from the product's price: at or above the store's amount «توصيل مجاني», below it the fee. A video with several products says «توصيل مجاني من 239 ريال».
- **No text over a product's logo.**
- **True only**: see the last section. No customers, reviews, numbers or results we do not have. Never the word warranty.
- **Price drops**: only a price that was really charged before.
- **Where**: "Ads" = Snapchat, TikTok and Instagram paid. "Reels" = Instagram Reels, TikTok and Snapchat Spotlight, free posts. Paid only after ordering is open.
- **Credits** are Creatify credits, from the prices of 28 December: a start picture 0.71, a 5 s shot 1.35 (0.65 in the cheaper quality). Add about 30% for shots that must be made again.

## 1 to 9. Product ads: 3 products, 3 openings

Goal: find which first 2 seconds sell. **Only the opening changes; seconds 2 to 10 are identical**, so the ads system compares openings and nothing else. Where: Ads.
**A product gets ads only after it passes the profit and market checks at its price with free delivery.** No market check for 21986 or 21985 was found in `docs/`: both need one before money is spent.

| # | File | First 2 seconds | Opening text | Footage | Credits |
|---|---|---|---|---|---|
| 1 | 21986 A **made** | Chicken browning behind the glass | شوف أكلك وهو يتحمّر | Creatify | 0 more |
| 2 | 21986 B | Golden fries sizzle behind the glass, close up | بطاطس ذهبية قدام عينك | Shot already made, new cut | 0 |
| 3 | 21986 C | A hand sets the food on the rack and closes the head | حط أكلك وسكّر عليه | Creatify from our photo | 2.1 |
| 4 to 6 | **empty** | 19998 was taken out of the ads (owner, 28 Dec 2026) | | A new product, after it passes both checks | about 7 |
| 7 | 21985 A | The robot moves on an ordinary window by itself | يمشي على الزجاج لحاله | Creatify shot r1, below | 2.1 |
| 8 | 21985 B | A thumb presses the remote, the robot turns | اضغط الزر وهو يتحرك | Taager's video | 0 |
| 9 | 21985 C | Close: the two pads turn, seen through ordinary glass | قماشتين تدور على الزجاج | Creatify from our photo | 2.1 |

Scenes and text of the identical part:
- **21986**: browned chicken close up, 2 s of the two bowls (Taager's video), golden fries: «تشوفه من الزجاج بدون ما تفتحها» / «معها وعاءين 4 لتر و1.5 لتر» / «299 ريال، توصيل مجاني» / «الدفع عند الاستلام. اطلب الحين».
- **21985**: below.

### 21985, new version (script ready in `gen_list.py`, not made: it waits for credits)

The first ad and reel are rejected: the hard-edged clean strip looked fake and showed a result nobody filmed. The builder refuses to make these two until the new shots exist.

| Seconds | Ad scene | Text | Footage |
|---|---|---|---|
| 0 to 2 | The robot goes down an ordinary, already clean window; view and light do not change behind it | يمشي على الزجاج لحاله | Creatify r1 |
| 2 to 3.3 | The two white pads | بقماشتين ناعمتين | Taager's video |
| 3.3 to 4.8 | The remote in the hand, the robot turns | وتوجّهه بالريموت | Taager's video |
| 4.8 to 6 | The safety rope and its clip | وحبل أمان معه | Taager's video |
| 6 to 9 | The robot on the window again | 229 ريال + 28 ريال توصيل / الدفع عند الاستلام. اطلب الحين | Creatify r1 |

Reel, 15.6 s: r2 «قبل لا تشغّل روبوت الشبابيك» / pad «1. ركّب القماش» / spray «2. رطّب القماش» / rope «3. اربط حبل الأمان» / remote «4. شغّله بالريموت» / r1 «وخلّه يمشي لحاله» / r2 «وأنت ارتاح».

**r1**: the robot, from our clean photo, upright on a normal clean window in daylight, cord and rope attached, moving slowly down. **r2**: the same from inside a living room, wider. In both: no dust, no water marks, no strip, no difference between where it was and where it is. Refuse the shot if anything on the glass changes. Cost: two start pictures and two shots, 4.1 credits, about 5.4 with one retake in four.

## 10 to 18. Product reels

19998 stays here, in free posts only. Goal: useful, so people save and share it; it also warms people up before the ads. Where: Reels.

| # | Reel | First 2 seconds | Scenes and text | Footage | Credits |
|---|---|---|---|---|---|
| 10 | 21986 A **made** | A limp fry droops | ليش البطاطس تطلع طرية؟ / لأنها مكوّمة فوق بعضها / وزّعها طبقة وحدة / اضبط الحرارة / وتابعها من الزجاج / جرّبها الليلة | Creatify, Taager | 0 more |
| 11 | 21986 B | A hand lifts the glass bowl off the base | كيف تنظّف وعاء القلاية؟ / خلّه يبرد أول / ماء وإسفنجة ناعمة / نشّفه وركّبه / وجاهز للطبخة الجاية | Creatify 2 shots, Taager bowl | 3.4 |
| 12 | 21986 C | Two bowls, one big, one small | لك وحدك أو للعائلة؟ / الصغير لوجبة شخص / الكبير للعائلة / نفس الجهاز / بدّل الوعاء بس | Taager, 1 Creatify shot | 2.1 |
| 13 | 19998 A **made** | A dry cloth on a dusty car (one held picture) | لا تمسح الغبار وهو ناشف / ممكن يخدش الصبغ / رشّها بالماء أول / ركّب علبة الرغوة / غطّها بالرغوة / بدّل الرأس واشطفها / وكله عند بيتك | Creatify, Taager | 0 more |
| 14 | 19998 B **made** (the former ad, with price) | Foam goes on the car | غطّ سيارتك رغوة / غسيل عند بيتك / مع المسدس وعلبة الرغوة / 279 ريال، توصيل مجاني / الدفع عند الاستلام. اطلب الحين | Creatify, Taager | 0 more |
| 15 | 19998 C | A hose going into a bucket | ما عندك حنفية قريبة؟ / حط الخرطوم في سطل / شغّل الجهاز / واغسل بهدوء | Taager hose, 1 Creatify shot | 2.1 |
| 16 | 21985 A | The robot on a living room window | Script above | Creatify r2 (and r1), Taager | 2.1 |
| 17 | 21985 B | A pad comes off its ring | كيف تغيّر القماش؟ / فكّه من الحلقة / اغسله وخلّه ينشف / ركّب الثاني / وجاهز | Taager only | 0 |
| 18 | 21985 C | The clip of the safety rope closes | قبل لا تشغّله / اربط الحبل بشي ثابت / وصّل الكهرباء / جرّبه من تحت / وبعدها خلّه يطلع | Taager only | 0 |

## 19 to 22. Collections

Goal: show there is more than one product, and learn which one people tap. Where: Reels first, then the best one as an ad to the section page.
Each: 15 s + card, five products, 2.5 s each, one use per product, the count on screen, no prices. All 20 were on sale in Saudi Arabia in the ads plan of 26 December: check each page again on the day, and drop any product that is out of stock or marked "not featured". 15661 and 4988 are dearer than a rival's ad, so if a collection becomes a paid ad, swap them first.
Footage: Taager's videos and our clean photos, plus two Creatify shots each; a cleaning product is shown in Taager's own footage or simply at work, never with an AI-made result. Credits: 4.1 each.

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
- Text: «عروض هالأسبوع» / «{المنتج} {السعر}» three times / «توصيل مجاني من 239 ريال» / «الدفع عند الاستلام». Say «ينتهي {التاريخ}» only when the page shows that end date. A crossed-out price only if the page shows one.
- Footage: Taager's videos, our photos, shots we already have. Credits: 0 to 1.4 each.

Themes: 23 kitchen, 24 car, 25 home and cleaning, 26 the most ordered of the first month (**only when we have real orders to count; until then "new this week", «وصل حديثًا»**).

## 27. How to order and pay at the door (first version made, no name in it)

- Goal: remove the fear of paying first. Where: pinned on every profile, answers to comments, and an ad to people who opened the order page and left.
- First 2 s: a product page and «ما تدفع شي قبل ما يوصلك».
- Scenes: product, tap, form, send, order number and total. Text: اضغط اطلب الآن / بدون بطاقة وبدون حساب / اكتب اسمك وعنوانك / أرسل الطلب / نتصل بك للتأكيد / الدفع عند الاستلام.
- Footage: our own store on a local copy, made-up shopper. Credits: 0. Recorded from the store of pull request 833: one air fryer, 299 SAR, free delivery, 299 SAR at the door. Record again after the new name and colours (two commands, about two minutes).

## 28. Trust video (script only)

- Goal: answer "who are you and what if something is wrong?". Where: pinned, and an ad to people who visited but did not order. 15 s + card.
- First 2 s: a doorbell, a hand opens a home door to a parcel. «تخاف تطلب من متجر جديد؟»
- Scenes and text: a phone rings on a table «نتصل بك قبل الشحن» / a parcel on the doorstep «عادةً خلال يومين إلى 5 أيام» (Saudi only) / cash and a parcel change hands, hands only «وتدفع عند الباب» / the parcel on a table, the returns page of our store on a phone «الاسترجاع خلال 7 أيام» / the card.
- Footage: Creatify, hands and objects only, plain parcel. **No face, no "customer", no speech**: an actor saying they are happy would be an invented review. Credits: 8.
- By country: UAE «عادةً خلال 24 إلى 48 ساعة» and 7 days; Oman and Iraq no delivery time; Oman 15 days, Egypt and Iraq 14 days, all three only for a defective or different product: «لو وصل تالف أو مختلف». Egypt also: the parcel cannot be opened before paying, so never show anyone opening it at the door.

## 29. Launch video, 15 to 20 seconds (script only)

- Goal: say what the store is, in one feeling: small things that make the day easier. Where: Ads on launch day for one week at a small budget, pinned after that. Product ads keep most of the money: a launch video makes people know us, it rarely sells by itself.
- First 2 s: three quick real moments in one home, no logo: foam lands on a car, golden fries behind glass, the robot moves on an ordinary window.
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
| Product ads (5 to make, 3 places empty until a product passes) | 9 | 6 + about 7 |
| Product reels (6 to make) | 9 | 10 |
| Collections | 4 | 16 |
| Weekly offers | 4 | 3 |
| How to order | 1 | 0 |
| Trust, launch, Ramadan | 3 | 24 |
| Shots made again (about 30%) | | 20 |
| **All** | **30** | **about 86** |

1. Before 2 January: nothing to pay. Videos 2, 17 and 18 need no credits (8 needs shot r1 for its ending).
2. After the name is final: the three openings per product (1 to 9), the reels, the new recording of 27.
3. 10 to 15 January: Ramadan (30), trust (28), launch (29), car and kitchen collections.
4. After launch: weekly offers, then more videos only for the openings that sell.

## Promises checked against our store pages (28 December 2026)

As they are in pull request 833 (`src/lib/store/customer-service-copy.ts`, `supabase/functions/_shared/pricing/offer-rules.ts`). The live store differs until it is merged: Egypt still says "from 95" there.

| | Delivery fee, whole order | Free delivery from | Time we may say | Returns we may say |
|---|---|---|---|---|
| Saudi Arabia | 28 SAR | 239 SAR | usually 2 to 5 days | within 7 days |
| UAE | 19 AED | 159 AED | usually 24 to 48 hours | within 7 days |
| Oman | 3 OMR | 24.900 OMR | none | defective or different, 15 days |
| Egypt | 105 EGP, every governorate | 999 EGP | usually 2 to 5 working days | defective or different, 14 days |
| Iraq | 7,000 IQD | 59,000 IQD | none | defective or different, 14 days |

All five: cash on delivery, no card and no account, we call to confirm before shipping. Never say: free returns, "free delivery" without the product reaching the amount, order tracking, warranty, "delivery included", "original", an exact arrival day.
