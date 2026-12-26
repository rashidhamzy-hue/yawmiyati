# Oman market-check queue: products hidden for their picture (16 Dec 2026)

Session 17 re-judged the Oman products hidden for their picture under the owner's picture rule of 15 Dec 2026. Under the
owner's rule of 16 Dec, a product goes back on sale only with a market verdict on file. None of these 28 has one, so
they wait here for Duet. They were published before (pages exist), so a pass lets the session bring them back after a
full-size picture look, with no new page.

**Rule** (owner, 14 and 15 Dec 2026): a product fails if our lowest possible door price (Taager's minimum selling price
+ the store's delivery fee, OMR 3.000) is more than 1.15 x (cheapest identical item at a real shop + its delivery).
Shops: any real shop that delivers in Oman (for example Noon or Amazon listings that ship to Oman); no Noon store of its own. If the only cheaper identical Noon listing is Sourced Globally, compare with the cheapest one that ships
from inside the country. Identical means the same brand and model, or for generic items the same moulding, parts, count
and size judged from the pictures. Souq Waffar, other Taager sellers and dropship sellers are not a market check. Write
no Taager price into the verdict file. Names, SKUs and Taager's prices: `taager_catalog` (market `om`) or
`brain_listings` (store `om`), read-only. Also drop anything never sold (CLAUDE.md, section 3) and say why.

Answer in `docs/handoff/market-check-verdicts-om-<date>.md`: one line per Taager id, `pass`, `pass (no identical item)`,
`fail <shop> <price> <link>`, `drop <reason>` or `unchecked`. Picture-ready rows first.

**Picture column** (`scripts/picture-check.py`, 16 Dec, on every Taager photo): `n of m` photos pass the automatic check;
0 means the product stays hidden even after a pass, until Taager adds a photo that passes.

| # | Taager id | SKU | Product | Section | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|---|---|
| 1 | 14022 | OM030107NM0099 | مكنسة روبوت ذكية برذاذ مرطّب لتنظيف الأرضيات | appliances | 6 of 8 | pass (whole black round robot vacuum on wood floor, no text, 600px) | 2d5e4c7d |
| 2 | 21155 | OM030101FC0099 | جهاز تنظيف بالبخار بخزان 1200 مل مع فرش ومكشطة للزجاج | appliances | 2 of 6 | no picture: raw photos have hands, watermark, text or box only; studio cutouts lose hose/accessories, watermark, edge |  |
| 3 | 12794 | OM040501IP0099 | كريم يدين بالكولاجين من سادوير – عبوتان لترطيب ونعومة اليدين | beauty | 4 of 6 | no picture: photos show one tube or two tiny tubes with sales text, arm and collage panels |  |
| 4 | 15720 | OM040104AZXN99 | فرشاة تدليك فروة الرأس 2 في 1 مع خزان للزيت العطري | beauty | 1 of 4 | no picture: mismatch: breo brush, no oil tank seen; photos have text, two units, box and pouch |  |
| 5 | 16179 | OM040105WQ0099 | فرشاة استحمام كهربائية دوّارة مع 5 رؤوس ومقبض طويل | beauty | 1 of 2 | no picture: both photos carry Arabic/English text, badges, circles and collage of heads |  |
| 6 | 16929 | OM040304OILS99 | زيت شعر عشبي هندي بمزيج 108 أعشاب لترطيب الشعر ونعومته | beauty | 1 of 1 | no picture: only photo has big Arabic title text and herb props around bottle |  |
| 7 | 22174 | OM04040100LOAF00 | ليفة سيليكون للظهر بوجهين ومقبضين بطول 70 سم | beauty | 1 of 8 | no picture: all photos have drawn text, dimension lines or hands; studio cutout cut at photo edge |  |
| 8 | 11593 | OM030101UNYS99 | غالق الأبواب الأوتوماتيكي بالتركيب اللاصق دون ثقب | home | 4 of 5 | pass (door closer unit, cable and clear adhesive pad on door frame, no text) | 6084923e |
| 9 | 16176 | OM030104ARBA99 | عربة نقل قابلة للطي تتحول إلى طاولة للتسوق والرحلات | home | 2 of 5 | no picture: cart photos cropped, or beach umbrella/chair/groceries props, or Arabic title text |  |
| 10 | 20349 | OM030107FOAM99BUNDLE | طقم تنظيف البيت: مكنسة لاسلكية 3 في 1 مع معجون ومنظف رغوي | home | 1 of 4 | no picture: set needs vacuum, foam spray and grout bottle together; only photo with all has text |  |
| 11 | 21244 | OM030106MG0099 | غطاء طاولة شفاف يحمي السطح من الخدوش والبقع | home | 3 of 3 | no picture: photos show hand, table with props, or crumpled bag; transparent cover not clearly shown |  |
| 12 | 22271 | OM030501WBM899 | طقم تنظيف للبيت والسيارة: جهاز بخار 2500 واط مع مكنسة لاسلكية | home | 4 of 7 | no picture: no clean photo with steam unit and vacuum together; set photos have text/hands/labels |  |
| 13 | 18826 | OM030401PE0099 | قفل باب الثلاجة لحماية الأطفال يُركّب بلاصق دون حفر | kids | 1 of 6 | no picture: locks small and partly hidden by child, two units shown; other photos text/collage |  |
| 14 | 11590 | OM030401TJ0099 | عصارة حمضيات لاسلكية قابلة للشحن بمنفذ USB-C | kitchen | 3 of 6 | no picture: juicer photos have glass, laptop, phone or text; studio cutout keeps props/edge cuts |  |
| 15 | 11678 | OM030303VB0099CONS | مطحنة كهربائية للقهوة والهيل بشفرة من الستانلس ستيل | kitchen | 1 of 7 | pass (whole blue grinder, hand pressing lid, beans nearby, no text) | fec7bafc |
| 16 | 15712 | OM030401KADR99 | قدر كهربائي DENX متعدد الاستخدامات للطبخ والشوي بدون غاز | kitchen | 3 of 5 | no picture: raw photos have Arabic/English text or crop base; studio cutout erodes base edge |  |
| 17 | 17027 | OM030401LTRO99 | قطاعة كهربائية KRYPTON بأربعة ملحقات وشفرات فولاذية | kitchen | 2 of 6 | pass (KRYPTON slicer, 4 attachments beside it, food bowls on counter, no text) | 5c3ecef5 |
| 18 | 18550 | OM030501KHMF99 | خلاط 4500 واط مع طاحونة ومفرمة لحوم كهربائية 3 لترات | kitchen | 6 of 8 | no picture: no clean photo shows blender, jar and chopper together; studio drops blender jug |  |
| 19 | 19170 | OM030401SANY99 | صينية تسخين الطعام الكهربائية من السيليكون بثلاث درجات حرارة | kitchen | 2 of 11 | pass (whole warming mat top view with food, no drawn text) | ccdde812 |
| 20 | 21254 | OM030402QWM299 | مفرمة وقطاعة كهربائية بقوة 500 واط بوعاء زجاجي | kitchen | 1 of 4 | pass (whole green chopper with glass bowl on counter, no text) | 14443358 |
| 21 | 16580 | OM030401QUAY99 | حامل تخزين معدني قابل للطي بعجلات و4 رفوف | organize | 2 of 9 | no picture: raw photos have logos, dimensions or shelf items; studio cuts wheels or drops open shelf |  |
| 22 | 16040 | OM050201PALIS99 | لوح تمارين متعدد للبطن والذراعين في البيت | wellness | 2 of 8 | no picture: all photos have text or collage; studio result leaves dimension arrow remnants |  |
| 23 | 19354 | OM050201ARBT99 | أربطة مقاومة للأرجل والأرداف لتمارين المنزل | wellness | 1 of 1 | no picture: single collage: model's leg plus cuffs, bands and bag, no clean product shot |  |
| 24 | 15992 | OM050201POOL99 | مسبح عائلي قابل للنفخ مع منفاخ لمرح الأطفال في الفناء | None | 0 of 3 | no picture: pool cropped at edges with kids; other photo has Arabic text and scene graphics |  |
| 25 | 21176 | OM030104FNZ999 | مكنسة كهربائية بقوة 1600 واط وخزان غبار 2 لتر | appliances | 0 of 2 | no picture: both photos carry text, spec graphics and the retail box |  |
| 26 | 19485 | OM050301ASAA99 | لعبة العصي المغناطيسية للأطفال لبناء الأشكال وتنمية التفكير | kids | 0 of 7 | no picture: text, collages and kids; best photo cropped with page-curl graphic, studio partial |  |
| 27 | 16571 | OM040108AOOP99 | جهاز مساج للرقبة والكتفين بالعجن والتدفئة | wellness | 0 of 7 | no picture: all photos have text, collage or model; no clean product shot |  |
| 28 | 22094 | OM050AL200100 | طقم أربطة مقاومة للتمارين المنزلية بمقاييس من 4.5 إلى 13.6 كجم | wellness | 0 of 2 | no picture: clean photo crops the bands and omits anchor; other has man collage |  |

## Also: hidden as not on the order site, no verdict on file (1)

| Taager id | SKU | Product | Picture verdict | Taager photo |
|---|---|---|---|---|
| 21289 | OM030401KN0000BH | DLC electric cooker 1250 W for home and camping |  |  |
