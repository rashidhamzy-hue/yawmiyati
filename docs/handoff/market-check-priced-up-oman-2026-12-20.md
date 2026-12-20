# Market check, Oman: priced-up products and the products published on 20 Dec 2026 (session 18)

Owner's fill-week rules (20 Dec 2026): products go on sale first and Duet checks them afterwards; a product **priced up**
(more than 40% over Taager's minimum) needs Duet's pass before it is published.

## Priced up (more than 40% over Taager's minimum): none

No Oman product published or held in session 18 is priced more than 40% over Taager's minimum: every one is at
1.03-1.16x the minimum. Nothing waits for Duet before publishing in Oman.

## Published on 20 Dec 2026, for the background check (fill-week rule 1)

**Rule** (owner, 20 Dec 2026): fail if our door price (the price below + OMR 3.000 delivery) is more than **1.30 x** the
cheapest identical item at a real shop that delivers in Oman + its delivery. Shops: any real shop that delivers in Oman
(Noon or Amazon listings that ship to Oman); "Sourced Globally" only when no identical listing ships from inside the
region; never Souq Waffar, other Taager sellers or dropship sellers. Identical means the same brand and model, or for
generic items the same moulding, parts, count and size judged from the pictures. "No identical item" is a pass.
Names and SKUs: `brain_listings` (store `om`), read-only. Write no Taager price into the verdict file.

Answer in `docs/handoff/market-check-verdicts-om-<date>.md`: one line per Taager id, `pass`, `pass (no identical item)`,
`fail <shop> <price with delivery> <link>` or `unchecked`. A fail is retired as "dearer than market".

49 products. Price = our shown price in OMR (delivery OMR 3.000 is added at the door). Section `car` and `tools` are the
categories the owner opened on 20 Dec.

| Taager id | SKU | Product | Section | Our price (OMR) |
|---|---|---|---|---|
| 14022 | OM030107NM0099 | مكنسة روبوت ذكية برذاذ مرطّب لتنظيف الأرضيات | appliances | 11.900 |
| 19016 | OM030301DENX99 | جهاز تنظيف بالبخار المضغوط بقوة 2500 واط | appliances | 14.500 |
| 19492 | OM030401AX0099 | مكواة بخار صغيرة قابلة للطي للسفر | appliances | 9.500 |
| 19825 | OM030301DRAF99 | جهاز تنظيف بالبخار محمول للمطبخ والحمام والأريكة | appliances | 15.500 |
| 21176 | OM030104FNZ999 | مكنسة كهربائية بقوة 1600 واط وخزان غبار 2 لتر | appliances | 25.900 |
| 21250 | OM030107KLA499 | غسالة ملابس محمولة 3 في 1 للغسيل والشطف والعصر بسعة 3 لترات | appliances | 11.900 |
| 21256 | OM030302IGJ899 | مكيف صحراوي ميني برذاذ الماء وثلاث سرعات للمكتب وغرفة النوم | appliances | 24.900 |
| 11637 | OM040104LG0099CONS | فرشاة سشوار 4 في 1 للتنشيف والفرد وإضافة الحجم | beauty | 8.500 |
| 12794 | OM040501IP0099 | كريم يدين بالكولاجين من سادوير – عبوتان لترطيب ونعومة اليدين | beauty | 7.500 |
| 16179 | OM040105WQ0099 | فرشاة استحمام كهربائية دوّارة مع 5 رؤوس ومقبض طويل | beauty | 8.500 |
| 21765 | OM040304OBM099 | شامبو صبغة Bubble Mousse لتلوين الشعر الأبيض بالأسود | beauty | 8.500 |
| 22174 | OM04040100LOAF00 | ليفة سيليكون للظهر بوجهين ومقبضين بطول 70 سم | beauty | 8.500 |
| 11533 | OM050101CCHE99 | حامل أكواب للسيارة مع صينية طعام يدور 360 درجة | car | 10.500 |
| 11665 | OM050101DZ0099CONS | ماكينة تلميع السيارة 12 فولت لتلميع الطلاء وتشميعه | car | 8.500 |
| 15718 | OM050106FAOM99 | مسدس غسيل السيارة اللاسلكي بالفوم وبطارية 48 فولت | car | 11.900 |
| 15722 | OM030302FRED99 | ثلاجة صغيرة محمولة 8 لترات للسيارة تبرّد وتسخّن | car | 14.500 |
| 15984 | OM050105FBVC99 | مرآة سيارة بشاشة لمس 10 بوصة وكاميرا أمامية وخلفية | car | 10.900 |
| 16573 | OM050201ZNXB99 | مسند يد للسيارة مع حامل أكواب وعلبة مناديل | car | 9.500 |
| 16574 | OM050201AKKJ99 | مرتبة هوائية للمقعد الخلفي في السيارة مع مضخة ومسندي رأس | car | 11.900 |
| 19353 | OM050102MOGG99 | مجدد بلاستيك السيارة يعيد اللون الغامق واللمعة 100 مل | car | 7.500 |
| 22566 | OM050701WCR999 | جامب ستارتر لتشغيل السيارة مع مكنسة سيارة لاسلكية 3 في 1 | car | 19.500 |
| 21108 | OM030104TFV499 | منشر غسيل قابل للطي بأربع عجلات ومستويات متعددة | cleaning | 16.500 |
| 11401 | OM050401AB0099 | منظار ثنائي مكبر للرحلات البرية والصيد | home | 10.900 |
| 11546 | OM030303RY0000 | ناموسية قابلة للطي لشخصين تُفتح دون تركيب | home | 10.500 |
| 11593 | OM030101UNYS99 | غالق الأبواب الأوتوماتيكي بالتركيب اللاصق دون ثقب | home | 7.500 |
| 18988 | OM010403SMRK99 | مقبض باب ذكي يفتح بالرقم السري والبصمة والتطبيق | home | 22.500 |
| 20399 | OM030101GJ0099 | عاكس هواء شفاف للمكيف بطول وزاوية قابلين للتعديل | home | 7.500 |
| 21244 | OM030106MG0099 | غطاء طاولة شفاف يحمي السطح من الخدوش والبقع | home | 9.500 |
| 21251 | OM030101YU0006 | مصيدة ناموس كهربائية DLC بضوء LED لغرف النوم والصالات | home | 10.500 |
| 19485 | OM050301ASAA99 | لعبة العصي المغناطيسية للأطفال لبناء الأشكال وتنمية التفكير | kids | 8.500 |
| 11590 | OM030401TJ0099 | عصارة حمضيات لاسلكية قابلة للشحن بمنفذ USB-C | kitchen | 8.900 |
| 11678 | OM030303VB0099CONS | مطحنة كهربائية للقهوة والهيل بشفرة من الستانلس ستيل | kitchen | 7.900 |
| 17010 | OM030401SHAT99 | شواية كهربائية عمودية مع 12 سيخًا للشاورما والمشاوي | kitchen | 30.500 |
| 17026 | OM030303FTIW99 | فلتر مياه للصنبور سهل التركيب لماء أصفى | kitchen | 8.900 |
| 17027 | OM030401LTRO99 | قطاعة كهربائية KRYPTON بأربعة ملحقات وشفرات فولاذية | kitchen | 18.900 |
| 17482 | OM030401ASAR99 | عصارة فواكه وخضار كهربائية بالطرد المركزي بقوة 800 واط | kitchen | 11.900 |
| 18823 | OM030401KZ0099 | ماكينة كريب كهربائية 800 واط بسطح غير لاصق قطره 20 سم | kitchen | 10.900 |
| 18827 | OM030401EL0099 | قطاعة خضار يدوية بشفرات متعددة لتقطيع الشرائح والجوليان | kitchen | 8.500 |
| 19170 | OM030401SANY99 | صينية تسخين الطعام الكهربائية من السيليكون بثلاث درجات حرارة | kitchen | 16.500 |
| 21254 | OM030402QWM299 | مفرمة وقطاعة كهربائية بقوة 500 واط بوعاء زجاجي | kitchen | 13.500 |
| 21288 | OM030401PTP999 | وعاء غسل وتجفيف الخضار والسلطة بسعة 5 لترات | kitchen | 8.900 |
| 16956 | OM050403TOOL99 | سلم 4 درجات قابل للطي مع منشر ملابس علوي | tools | 33.500 |
| 18824 | OM050402MNSH99 | منشار سلسلة صغير لاسلكي يعمل ببطارية لقطع الخشب | tools | 11.900 |
| 21106 | OM051001TT0099 | منفاخ هواء لاسلكي يعمل ببطارية لتنظيف السيارة والتخييم | tools | 13.500 |
| 16040 | OM050201PALIS99 | لوح تمارين متعدد للبطن والذراعين في البيت | wellness | 16.500 |
| 16571 | OM040108AOOP99 | جهاز مساج للرقبة والكتفين بالعجن والتدفئة | wellness | 10.900 |
| 19354 | OM050201ARBT99 | أربطة مقاومة للأرجل والأرداف لتمارين المنزل | wellness | 8.900 |
| 19391 | OM050202BDDL99 | جهاز بدالات للتمرين قابل للطي بشاشة LCD للتمرين وأنت جالس | wellness | 13.500 |
| 22094 | OM050AL200100 | طقم أربطة مقاومة للتمارين المنزلية بمقاييس من 4.5 إلى 13.6 كجم | wellness | 10.500 |
