# Quantity prices only where people buy several, and offers Taager no longer gives (30 Dec 2026)

Migration `20270112120000_quantity_and_lists.sql`, undo `docs/handoff/undo/quantity-and-lists-undo.sql`, tests `docs/quantity-and-lists-test.sql` and `src/test/quantity-type.test.ts`.

## 1. The rule

A product shows a quantity price only when **all** of these hold; in doubt it shows none:

1. its title starts with something people use up, wear out, give, or need several of (`SEVERAL_PATTERN`);
2. nothing in the title says it is a machine, a holder or a larger piece a home has once (`ONE_PER_HOME_PATTERN`);
3. one piece costs at most the store's limit (`SEVERAL_MAX_SINGLE`);
4. everything that already held: Taager's own price for that many pieces, enough stock, the profit rules, not in `store_singles_only`.

The words live in `supabase/functions/_shared/pricing/quantity-type.ts`. The database holds the same words in `bought_in_several(store, title, price)`, asked at the one place
every card, page and order reads (`store_quantity_offers_compute`). A test fails when the two differ. **To change a word**: change the file, then a migration that replaces the function.

| 30 Dec 2026 | Products with a quantity price before | Kept | Removed |
|---|---|---|---|
| Saudi Arabia | 415 (703 prices: 2 and 3 pieces) | 105 | 310 |
| UAE | 9 | 9 | 0 |
| Oman | 6 | 6 | 0 |
| Egypt | 15 | 13 | 2 |
| Iraq | 20 | 17 | 3 |

Counted in the live stores after the change. In Saudi Arabia about 20 products pass on their name (a perfume oil, a cream, a serum) and lose it only because we sell one piece for more than 99 SAR: rule 3, unchanged since 26 December.

The single price of no product changes.

### Saudi Arabia: 20 kept (picked by chance)
- زجاجة ماء 600 مل مع منظّم حبوب أسبوعي
- مشابك لتثبيت شرشف السرير على زوايا المرتبة، 4 قطع
- صابون الكركم للوجه والجسم قالب 100 غرام
- كشاف جداري بالطاقة الشمسية بحساس حركة
- طقم بودرة تلوين شعر مؤقتة للأطفال، 8 ألوان
- شريط لاصق شفاف ذو وجهين بتصميم شبكي 12 مم × 2 متر
- غسول الرماد البركاني للجسم والوجه، 250 مل
- بلسم ملوّن زهري للشفاه والوجنتين بعامل حماية SPF 50
- غسول كير كول للمناطق الحساسة بالعكر الفاسي 215 مل
- منظم جداري لاصق بثلاثة جيوب لتنظيم الأغراض
- مصباح خارجي بالطاقة الشمسية مع مستشعر حركة
- زيت كيشافار الهندي للشعر 25 مل للتغذية والترطيب
- سلة تعليق معدنية لتنظيم أدوات المطبخ والحمام
- شريط ألومنيوم بوتيل لاصق للعزل وسد الشقوق بطول 5 أمتار
- لصقات العناية بالجبهة 10 قطع بتصميم منحني مرن
- ورق تجليد رخامي ذاتي اللصق للمطبخ بمقاس 60 سم × 3 أمتار
- زيت الأرجان المغربي Entalia للبشرة والشعر 100 مل
- ليفة ظهر أفريقية طويلة بمقبضين للتقشير والاستحمام
- صابونة دودو أوسون السوداء للوجه والجسم – 150 غرامًا
- بخاخ إزالة الشعر للجسم Cloud Sense مع أداة مسح 140 مل

### Saudi Arabia: 20 removed (picked by chance)
- فرشاة توزيع الزيت والسيروم على فروة الرأس بأربع كرات دوّارة
- ماكينة تنعيم الذقن Kemei KM-T10 قابلة للشحن
- منفاخ هواء نفاث لاسلكي بأربع سرعات وكشاف LED مع حقيبة حفظ
- جهاز إغلاق الأكياس الحراري المحمول مع قاطع، يُشحن عبر USB
- مفرش تجفيف رمادي مع رف بلاستيكي لتنظيم الأطباق
- فرشاة تمليس الشعر الحرارية بحرارة قابلة للتعديل
- جهاز تعطير محمول للسيارة بشحن USB
- سيارة روبوت ذكية بثماني عجلات مع جهاز تحكم وساعة تحكم
- خزانة تخزين بلاستيكية بأربعة طوابق وأبواب
- ماكينة مثلجات الفواكه المجمدة بقدرة 200 واط
- مفرمة لحم وخضار يدوية بشفرتين وقاعدة شفط مطاطية
- فرشاة تصفيف حرارية بشاشة رقمية وقطر 38 مم
- مجفف شعر 3000 واط بثلاث درجات حرارة وسرعتين
- موقد ودفاية غاز متنقلة 2 في 1 للتخييم والرحلات
- حزام كاحل دافئ ومدلّك لاسلكي بخمس درجات حرارة
- أداة شفط لسحب صدمات وبعجات السيارة بقطر 12 سم
- غطاء للمكيف الجداري ضد الغبار، قطعتان
- مسدس تدليك صغير مع 4 رؤوس تدليك و5 سرعات
- قطاعة بطاطس يدوية ستانلس ستيل بشفرتين 9 و12 ملم
- طائرة نفاثة بجهاز تحكم عن بعد وإضاءة ليد ملوّنة

### UAE: all 9 that had one are kept, none is removed
- جل QUARXERY لتقشير الجسم بلطف وملمس أنعم
- زيت الشعر 108 عشبة الهندي لتغذية الشعر وترطيبه - 250 مل
- شريط ألومنيوم لاصق مقاوم للماء لسد التسريبات بطول 10 أمتار
- قلم تلميع الأسنان NICE SMILE لابتسامة لامعة
- قناع الوجه الأسود بالفحم والبامبو لتنظيف المسام
- كريم صبغة الشعر باللون الأسود مع فرشاة، 80 مل
- لفة مناديل مايكروفايبر قابلة للغسل لتنظيف المطبخ والسيارة
- مزيل خدوش السيارات لتلميع الطلاء
- معطر الفم بنكهة النعناع من EELHOE، عبوة 30 مل

## 2. Why Taager's lists and ours differed

Taager's lists were read to their end; the reading was not cut short. Three causes:

| Cause | Offers | What happens now |
|---|---|---|
| Taager took the product out of its catalogue. The stores hide such a product already | 222 | not compared any more |
| **The list is incomplete**: Taager shows a product under one heading only, and leaves some out. The product's own page, read the same morning, still states the offer | 106 | counted as `confirmed_by_page`, not as a difference |
| The offer is **probably over**: not in the list, not the product's discount in the main listing, and its page was read more than 12 hours before the list | 44 | marked in `taager_catalog.offers_over`: not shown, not used in an order, until its page is read again and still states it |

Egypt's 64 "other prices" were 32 products counted twice: their page states **two** second-product prices and the list shows the lower one. The check now accepts either. We count
with the dearer one, because Taager does not say which it charges (before, the first in the text was used: for 96 products that was the cheaper one).

`taager_offers_over(store)` does the marking: before the work after each sync, and with every comparison. A list that is not complete, or older than three days, decides nothing.

## 3. What a customer could see on 30 Dec 2026

Of the 372 offers not in Taager's lists, 57 belonged to a product on sale: 48 are confirmed by Taager's own page, **9 were in doubt** (Egypt 7 and Saudi Arabia 1 second-product
price, Oman 1 quantity price).

A product being on sale does not mean its offer is on the page. **Of those 9, a customer could really see one**: the Egyptian drill-bit set EG050402TLLS99, offered at a
second-product price beside four other products. After this change it is offered there no more, until its Taager page is read again and still states the price.
