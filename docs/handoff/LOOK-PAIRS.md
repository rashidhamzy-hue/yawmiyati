# Pairs the pages do not show, and the tents (30 Dec 2026, look session)

For the session that owns the offers and the catalogue. Nothing here was changed in the database: the pairs still exist and
still price the cart; the pages only stopped *presenting* them as "goes well with".

## The rule on the pages

A pair is shown (home page, product page) only when `pairReason(main, second)` in `src/lib/store/pair-reason.ts` finds a reason a
shopper would name, and the page says that reason in one line (`pairReasons` in `page-copy.ts`). It is also hidden while either
product is nearly out (`offers.low`). Read on Saudi Arabia's public answers of 30 Dec 2026: 59 pairs, 46 shown, 13 left out.
The product page no longer fills the place with "two products of paired sections" when a product has no pair: that fallback
put a clothes spray and a bathroom handle beside a luggage set (LOOK-WALK.md, point 9).

## The 13 pairs left out (Saudi Arabia)

| Main product | Second product | Pair | Why it is not shown |
|---|---|---|---|
| سجادة لعب للأطفال 5 في 1 ببيانو وبروجكتور وقوس ألعاب | لعبة بناء مغناطيسية للأطفال بالعصي والكرات 42 قطعةً | `pair-0a9d960e88-aede3b82d0` | a toy beside a play mat: the same age, but neither needs the other |
| ممسحة أرضيات إسفنجية ذاتية العصر بطول 130 سم | منظف رغوي متعدد الاستخدام GETSUN بفرشاة مدمجة 650 مل | `pair-33e5f431fd-378d98c3ba` | a foam cleaner for surfaces, not a floor liquid for this mop |
| آلة رش الطلاء الكهربائية بقوة 625 واط للجدران والأثاث | شريط لاصق مقاوم للماء والحرارة من مطاط البوتيل بطول 5 أمتار | `pair-4405df860d-5ac24d540d` | paint and a sealing tape are two different jobs |
| ممسحة كهربائية دوارة لاسلكية برشاش ماء و4 قطع قماش | منظف رغوي متعدد الاستخدام GETSUN بفرشاة مدمجة 650 مل | `pair-4452ccbae2-378d98c3ba` | the same foam cleaner; the mop takes water only |
| خلاط يدوي 4 في 1 من LAC مع مفرمة وخفّاقة | ميزان مطبخ رقمي حساس بشاشة واضحة وزر تصفير | `pair-4a9c65eeeb-19ce2d4a38` | a scale does not serve a hand blender |
| عصارة بطيئة REBUNE مع وحدة حمضيات وصانعة آيس كريم | موزع مشروبات غازية للقارورة المقلوبة بصنبور شفاف | `pair-58e667a6e6-47956cabb7` | a juicer and a soda dispenser: two drinks, no link |
| محول كهرباء للسيارة 300 واط بأربعة منافذ USB وشاشة رقمية | حامل هاتف مغناطيسي مع شحن لاسلكي للسيارة والمكتب | `pair-737546976a-de2e991fe9` | an inverter that already charges phones, with a charging holder |
| محول كهرباء للسيارة 300 واط بمخرجين 220 فولت ومنافذ شحن | حامل هاتف مغناطيسي مع شحن لاسلكي للسيارة والمكتب | `pair-782523563c-de2e991fe9` | the same, the second inverter |
| طاولة رسم للأطفال بجهاز إسقاط ضوئي وسبورة مغناطيسية وكرسي | كتاب تعليمي إلكتروني عن الصلاة والأدعية للأطفال | `pair-9773da4756-cb2bf3d6e8` | a drawing table and a prayer book: both for children, nothing else in common |
| قلاية هوائية وشواية 2 في 1 من DENX بسعة 4.5 لتر | واقي رذاذ الزيت للمقالي بشبكة ستانلس ستيل 33 سم | `pair-9ad3454a9b-75c6114d3f` | a splatter screen is for a pan on the stove, not an air fryer |
| خلاط يدوي 8 في 1 بقوة 700 واط مع كوب ومفرمة | ميزان مطبخ رقمي حساس بشاشة واضحة وزر تصفير | `pair-b5e8488158-19ce2d4a38` | a scale does not serve a hand blender |
| غطاء سيارة أوتوماتيكي يفتح ويُغلق بجهاز التحكم عن بعد | جل تلميع الإطارات GETSUN بلمعة واضحة 500 مل | `pair-bf80fddfd5-904b03de00` | a car cover and a tyre gel: both for the car, no shared use |
| كاميرا سيارة 5 قنوات بشاشة وواي فاي مع كاميرا خلفية | حامل هاتف مغناطيسي مع شحن لاسلكي للسيارة والمكتب | `pair-d9e4c7493b-de2e991fe9` | a dash cam and a phone holder: both for the car, no shared use |

What the offers session can do with them: give the main product a second product that completes it (a floor liquid for the
mop, a blender bottle for the blender), or leave the pair as a quiet cart price. If a pair here does have a reason I did not see,
add one rule to `PAIR_RULES` and one sentence to `pairReasons`; the page shows it from then on.

The other four stores were not read (the first stop is Saudi Arabia); `bun` with the same function over their public offers gives their lists.

## The 46 shown, by reason

hair styling 8 · closet 4 · road 3 · sink 3 · tent 3 · outdoor 3 · floors 3 · workout 3 · cooking 2 · frying 2 · car trip 2 · leak 2 · baby outing 2 ·
charging 1 · car wash 1 · weight 1 · phone in the car 1 · cold drinks 1 · car tidy 1.

## The tents in "home and decor"

Not a matter of looks. In Saudi Arabia the section `home` holds 268 products, and three of its first nine by rank are camping tents:

| Place in the section | Product | Address |
|---|---|---|
| 4 | خيمة عائلية كبيرة بمظلة أمامية وتهوية جانبية | `family-camping-tent-6-8-persons-17607` |
| 6 | خيمة رحلات أوتوماتيكية عائلية 210 × 210 × 140 سم | `automatic-family-camping-tent-210x210x140-18717` |
| 9 | خيمة تخييم أوتوماتيكية 2 × 1.5 متر مع حقيبة حمل | `automatic-camping-tent-2x1-5m-grey-23293` |

Two desert air coolers stand at places 5 and 8. So a shelf called "home and decor" opens with luggage, tents and coolers: a shopper
who taps it for a lamp or a cushion sees camping first. The new home page shows fewer section shelves (two instead of six), which
hides this on the home page but not on the section page. Options for the catalogue session: a sub-section "trips and camping"
inside `home` that the section's first row does not lead with, another section for outdoor products, or a rank that puts home
decor first in this section. The look session changed none of this.
