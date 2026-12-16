# Saudi market-check queue: products hidden for their picture (16 Dec 2026)

Session 17 re-judged every Saudi product hidden for its picture under the owner's picture rule of 15 Dec 2026. Under the
owner's rule of 16 Dec, a product goes back on sale only with a market verdict on file (Duet's files in `docs/handoff`
or the 14 Dec Saudi audits). The 204 below have none, so they wait here for Duet. They were published before
(pages exist), so a pass lets the session bring them back with a full-size picture look and no new page.

**Rule** (same as `market-check-sa-queue-2026-12-15.md`): a product fails if our lowest possible door price (Taager's
minimum selling price + 28 SAR) is more than 1.15 x (cheapest identical Noon item + 28 SAR). If the only cheaper identical
listing is Sourced Globally, use the cheapest identical listing that ships from inside Saudi Arabia. Identical means the
same brand and model, or for generic items the same moulding, parts, count and size judged from the pictures. Souq Waffar,
other Taager sellers and dropship sellers are not a market check. Write no Taager price into the verdict file. Names,
SKUs and Taager's prices: `taager_catalog` (market `sa`) or `brain_listings` (store `sa`), read-only. Also drop anything
never sold (CLAUDE.md, section 3) and say why.

Answer in `docs/handoff/market-check-verdicts-sa-<date>.md`: one line per Taager id, `pass`, `pass (no identical item)`,
`fail <price> <link>`, `drop <reason>` or `unchecked`. **Batch A first**: those with a Taager photo that passes the
automatic check, so a pass can go back on sale at once.

**Picture column** (`scripts/picture-check.py`, 16 Dec, on every Taager photo): `n of m` photos pass the automatic check.
Automatic only: the session still looks at each picture at full size before a product is shown.

## Batch A: a Taager photo passes the automatic check (129)

| # | Taager id | SKU | Product | Section | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|---|---|
| 1 | 7563 | SA030302TAKE99 | مبرد هواء صغير 3 في 1 للتبريد والترطيب مع إضاءة ليلية | appliances | 2 of 8 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 2 | 9869 | SA030302CHCR99 | دفاية جدارية كهربائية 2000 واط بهواء دافئ وبارد | appliances | 1 of 6 | no picture: market pass (Duet, 16 Dec) but the photos show a Cyber Silver Crest heater while the title says DLC |  |
| 3 | 12671 | SA030101UF0099 | مكنسة كهربائية محمولة لاسلكية للمراتب والأريكة والسجاد | appliances | 2 of 6 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 4 | 17220 | SA030201MBBM99 | منظف بخار كهربائي Denx مع عصا طويلة وفوهات متعددة | appliances | 3 of 4 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 5 | 18284 | SA0303010303099 | دفاية كوارتز كهربائية بخمس جهات تدفئة و5 مستويات طاقة | appliances | 1 of 6 | no picture: market pass (Duet, 16 Dec) but added text |  |
| 6 | 18904 | SA030303HIR099 | مجفف ملابس كهربائي قابل للطي مع غطاء قماشي | appliances | 5 of 7 | pass (restored 16 Dec) | 6fb0f94d |
| 7 | 21171 | SA030107TOJ499 | مكواة بخار يدوية محمولة مع رأس فرشاة للقماش | appliances | 1 of 6 | no picture: market pass (Duet, 16 Dec) but a two-year warranty badge |  |
| 8 | 21187 | SA03010DVS0099 | مروحة سقف بإضاءة مدمجة وجهاز تحكم تُركّب في قاعدة لمبة E27 | appliances | 1 of 6 | no picture: market pass (Duet, 16 Dec) but added text card |  |
| 9 | 21879 | SA030107DMN699 | مكنسة لاسلكية محمولة بثلاث فوهات للزوايا والمساحات الصغيرة | appliances | 1 of 4 | no picture: market pass (Duet, 16 Dec) but added text |  |
| 10 | 23086 | SA030301VMO099 | مدفأة كوارتز كهربائية Ruay بأربعة أنابيب ومستويين للحرارة | appliances | 1 of 8 | no picture: market pass (Duet, 16 Dec) but added text |  |
| 11 | 9415 | SA040305VJ0099 | مقص أظافر كهربائي بشاشة رقمية يقص ويبرد الأظافر | beauty | 3 of 8 | no picture: market pass (Duet, 16 Dec) but every photo is a collage with circle insets |  |
| 12 | 11553 | SA040301OP0099 | مورد سائل للخدود والشفاه بلون زهري 40 غرام | beauty | 1 of 6 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 13 | 13088 | SA040103GH0099 | مجفف شعر WTZEZO T30 بثلاث درجات حرارة وسرعتين | beauty | 1 of 4 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 14 | 14121 | SA040103OY0099BH | مجفف شعر قابل للطي من دينكس بقوة 500 واط | beauty | 3 of 6 | no picture: market pass (Duet, 16 Dec) but the main photo adds a 'Folding Type' inset; the rest are close crops |  |
| 15 | 15047 | SA040304WC0099BH | مكواة تجعيد الشعر 5 في 1 برؤوس قابلة للتبديل وقفاز حراري | beauty | 1 of 8 | no picture: market pass (Duet, 16 Dec) but the only passing photo carries a two-year warranty badge |  |
| 16 | 15477 | SA040303HX00998 | ماسك الفحم الأسود لتنظيف المسام والرؤوس السوداء | beauty | 2 of 5 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 17 | 16782 | SA040301ND0099 | كريم الريتينول للوجه بحمض الهيالورونيك وفيتامين هـ | beauty | 1 of 7 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 18 | 17526 | SA04050100M300 | زيت المشاط الأحمر للشعر 3 عبوات | beauty | 1 of 2 | no picture: market pass (Duet, 16 Dec) but photos show one bottle while three are sold, and the page claims hair growth |  |
| 19 | 18473 | SA04050100D2FF00 | كريم أساس ستيك بفرشة مدمجة، عصاتان للتغطية والدمج | beauty | 1 of 4 | no picture: market pass (Duet, 16 Dec) but photos add numbered insets |  |
| 20 | 18851 | SA04030300EQBLUE00 | سيروم هيالتوين المرطّب للوجه من إيكوالبيري 30 مل | beauty | 4 of 6 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 21 | 18916 | SA04030300EQBP00 | سيروم إيكوالبيري بالباكوتشيول بديل الريتينول 30 مل | beauty | 2 of 8 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 22 | 19043 | SA04010800VLIFT00 | جهاز تدليك الوجه بالتيار الدقيق برأسين و5 مستويات | beauty | 4 of 5 | pass (restored 16 Dec) | ae0ff283 |
| 23 | 19465 | SA040110L0RUAY09 | فرشاة تصفيف الشعر بالهواء الساخن 2 في 1 بقوة 1200 واط | beauty | 6 of 7 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 24 | 21540 | SA040501VCOMS999H | مشط كهربائي لإزالة القمل مع شامبو السيلينيوم ضد القشرة | beauty | 1 of 3 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 25 | 21761 | SA04050800HSB00 | فرشاة حرارية لفرد الشعر وتجعيده مع سيروم زيت الشعر فينو | beauty | 1 of 5 | no picture: market pass (Duet, 16 Dec) but no photo shows the serum included in the set |  |
| 26 | 21796 | SA04030800HST003 | 3 فرش تمليس بالبخار لاسلكية مع بخاخ مدمج للشعر | beauty | 2 of 3 | no picture: market pass (Duet, 16 Dec) but photos show one brush; three are sold |  |
| 27 | 22483 | SA040303JMZ999 | جوارب سيليكون مرطبة للقدمين للعناية بالكعبين الجافين | beauty | 1 of 4 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 28 | 22663 | SA04030300NCB00 | قلم زيت اللافندر لترطيب الجلد المحيط بالأظافر | beauty | 1 of 11 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 29 | 23109 | SA040302AQO899 | عطر درهم أو دو بارفيوم 100 مل مع بخاخ جسم 50 مل برائحة شرقية | beauty | 1 of 8 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 30 | 21043 | SA050101ILY499 | غطاء الزجاج الأمامي للسيارة من قماش أكسفورد مع أغطية المرايا | car | 3 of 5 | pass (restored 16 Dec) | 029ed0bd |
| 31 | 21498 | SA050101BQA199 | مكنسة سيارة لاسلكية محمولة للشفط والنفخ ببطارية قابلة للفصل | car | 1 of 7 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 32 | 13155 | SA050106UN0099 | فرشاة تنظيف كهربائية دوارة لاسلكية مع عصا طويلة ورؤوس متعددة | cleaning | 2 of 3 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 33 | 13207 | SA030108EQ0099 | ممسحة نوافذ بذراع يمتد حتى 155 سم ورأس يدور 180 درجة | cleaning | 3 of 8 | no picture: market pass (Duet, 16 Dec) but every photo is a two-panel collage or carries text |  |
| 34 | 13433 | 030107BY0099EC | كريم تنظيف الأحذية البيضاء والجلدية مع إسفنجة | cleaning | 4 of 6 | no picture: market pass (Duet, 16 Dec) but no photo shows the jar with its sponge without shoes or added text |  |
| 35 | 15633 | SA03010J10099 | ممسحة بخاخة بقماش مايكروفايبر لترش وتمسح في خطوة واحدة | cleaning | 3 of 6 | no picture: market pass (Duet, 16 Dec) but photos add rotation arrows or carry a watermark mark |  |
| 36 | 17329 | SA030303REW099 | ممسحة كهربائية لا سلكية بنظام دوران وخزان ماء 290 مل | cleaning | 3 of 8 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 37 | 17764 | SA030107S00U99 | أقراص تنظيف المرحاض الزرقاء تذوب تدريجيًا برائحة منعشة | cleaning | 2 of 8 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 38 | 19595 | SA030107HCQ099 | مناديل مبللة لتنظيف المطبخ، عبوة 40 منديلًا | cleaning | 3 of 4 | pass (restored 16 Dec) | a93d3e0d |
| 39 | 21679 | SA051001HXT699 | شطافة محمولة قابلة للشحن بخزان 2.3 لتر للسفر والرحلات | cleaning | 1 of 5 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 40 | 7036 | SA040101KM13208 | ماكينة حلاقة الجسم للرجال كيمي KM-3208 مع قاعدة شحن | grooming | 1 of 8 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 41 | 12739 | SA040301UP0099 | ماكينة حلاقة كيمي KM-MAX5090 لاسلكية مع 4 أمشاط لتحديد الطول | grooming | 1 of 4 | no picture: Supplier photos: text, dimension lines, box-only or hand with title banner; no clean shot |  |
| 42 | 5896 | SA030108THADOT | سجادة صلاة بنقش ورد ملون وشراريب بيضاء | home | 3 of 6 | no picture: market pass (Duet, 16 Dec) but photos carry added calligraphy or are close crops |  |
| 43 | 12307 | SA051001UG0099 | عربة صندوق قابلة للطي بعجلات ومسند للقدمين | home | 4 of 6 | pass (restored 16 Dec) | 83289e05 |
| 44 | 13205 | SA030101ZX0099 | طاولة كي صغيرة قابلة للطي مع حامل معدني للمكواة | home | 4 of 4 | pass (restored 16 Dec) | 5564d537 |
| 45 | 15347 | SA010403HX0099 | مظلة قابلة للطي بفتح وإغلاق تلقائي بزر للشمس والمطر | home | 4 of 8 | pass (restored 16 Dec) | b0eeb010 |
| 46 | 18444 | SA03010M700P99 | رول مناشف مايكروفايبر وردية قابلة للغسل وإعادة الاستخدام | home | 4 of 8 | pass (restored 16 Dec) | 25098106 |
| 47 | 18604 | SA030103IMY299 | مكتب قابل للطي 100×50 سم بعجلات وفرامل للعمل والدراسة | home | 2 of 4 | no picture: market pass (Duet, 16 Dec) but photos show a laptop and cup that are not included, open and folded desks side by side, or added text |  |
| 48 | 20042 | SA030106VBA0099 | 10 عبوات ألواح جدارية بنقش الرخام ذاتية اللصق، 20 لوحًا 30×60 سم | home | 4 of 6 | pass (restored 16 Dec) | 9631e08d |
| 49 | 21453 | SA030107QYS699 | علبة صابون للغسيل برولات توزّع الرغوة على الملابس | home | 1 of 6 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 50 | 21994 | SA010TAB4 | طاولة جانبية متنقلة بعجلات ورف سفلي وجيب تخزين | home | 1 of 7 | no picture: market pass (Duet, 16 Dec) but added icons and measurements |  |
| 51 | 22326 | SA030108IGT899 | غطاء أريكة مبطّن بوجهين بني وبيج يُغسل في الغسالة | home | 1 of 8 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 52 | 22351 | SA030108YLW399 | فلاتر دش معطرة بأربع روائح: لافندر وساكورا وليلي وياسمين | home | 1 of 8 | no picture: market pass (Duet, 16 Dec) but the only passing photo is the box; the filters are not shown |  |
| 53 | 22935 | SA030303AYS499 | موزع صابون رغوة أوتوماتيكي بحساس دون لمس وخزان 350 مل | home | 1 of 8 | not judged: retired 16 Dec (Duet fail/drop, or 110 V) |  |
| 54 | 23017 | SA010SA3A0099 | ساعة مكتب ببطاقات تقليب تلقائية وأرقام كبيرة واضحة | home | 2 of 8 | no picture: market pass (Duet, 16 Dec) but added text |  |
| 55 | 4177 | SA040108KB | فرشاة أسنان للأطفال على شكل حرف U بتصميم سيارة تاكسي | kids | 1 of 7 | no picture: market pass (Duet, 16 Dec) but the only passing photo carries added text |  |
| 56 | 10568 | SA050302VI0099 | عوامة أطفال بمظلة تحمي من الشمس أثناء السباحة | kids | 2 of 6 | pass (restored 16 Dec) | 0f479b85 |
| 57 | 11452 | SA030401PE0099 | قفلان لباب الثلاجة يمنعان الأطفال من فتحها | kids | 1 of 6 | pass (restored 16 Dec) | 8856ae77 |
| 58 | 14723 | SA050502SP0099 | سلم تدريب الحمام للأطفال مع يدين جانبيتين ومسند قدم | kids | 2 of 3 | pass (restored 16 Dec) | ff30b4ae |
| 59 | 15305 | SA030101HX114 | حوض استحمام للأطفال قابل للطي من عمر 0 إلى 4 سنوات | kids | 4 of 7 | no picture: market pass (Duet, 16 Dec) but the main photo is the box only; the others show different colours or an inset |  |
| 60 | 15951 | SA050311010099 | سكوتر كهربائي للأطفال Kingplay بمحرك 250 واط وثلاث سرعات | kids | 2 of 8 | pass (restored 16 Dec) | 454b2807 |
| 61 | 16443 | SA0301010VN099 | أريكة أطفال قابلة للطي بغطاء قطني تتحول إلى سرير صغير | kids | 5 of 10 | pass (whole folding sofa, plain, no text) | c0a8d1f5 |
| 62 | 17227 | SA05100810092 | قطار الدومينو الآلي للأطفال مع 60 قطعة دومينو ملوّنة | kids | 2 of 8 | pass (train with tower and dominoes, child playing, no text) | 69d87f4e |
| 63 | 17313 | SA050302TY0099 | ساحة لعب للأطفال من فينيسين 200 × 180 سم مع بساط | kids | 5 of 7 | no picture: all photos show ball pit balls not included, or drawn text |  |
| 64 | 17336 | SA05030250099 | أرجوحة أطفال معدنية 3 في 1 قابلة للطي بمقعد أمان | kids | 2 of 3 | no picture: drawn Arabic text or dimension badge on both photos |  |
| 65 | 19037 | SA02050300DIAPER00 | حقيبة أم كبيرة لمستلزمات الطفل مع حصيرة تغيير | kids | 5 of 8 | pass (bag with changing mat, grey backdrop, no text) | 04245caf |
| 66 | 19601 | SA050301NVS099 | خيمة لعب للأطفال قابلة للطي مع حقيبة تخزين | kids | 2 of 5 | pass (whole tent with carry bag and pole box, no text) | be61b4da |
| 67 | 21189 | SA04050100CEVP00 | مجموعة عناية للطفل: جهاز تعقيم للهّايات بالأشعة فوق البنفسجية مع منظف أذن مضيء | kids | 2 of 6 | no picture: no text-free photo shows both sterilizer and ear cleaner |  |
| 68 | 5626 | SA030402CLEN99 | جهاز شطف الأكواب لحوض المطبخ بضغطة واحدة | kitchen | 4 of 6 | pass (whole cup washer with glass on white, no text) | d5953b81 |
| 69 | 12422 | SA030401CT0101 | مطحنة بهارات بضغطة زر مع إضاءة ونافذة شفافة | kitchen | 1 of 8 | no picture: every photo has added Arabic text or icon graphics |  |
| 70 | 13313 | SA030403XP0099 | عربة مطبخ معدنية بيضاء بـ 3 رفوف وعجلات دوارة | kitchen | 3 of 4 | no picture: carousel arrows/dots baked in, or text badge; extra items |  |
| 71 | 13535 | SA030701MP0099 | خلاط Gold Crest بقوة 6500 واط مع جرة 2.5 لتر وكأس طحن | kitchen | 2 of 4 | no picture: mismatch: photos show box only, other brand Falmer, or text |  |
| 72 | 14074 | SA030401ZQ0099 | قطاعة ملفوف يدوية بمقبض دوار و3 شفرات معدنية | kitchen | 2 of 6 | pass (whole cabbage cutter in use, no text) | 641507d1 |
| 73 | 14076 | SA030402KY0099 | مقلاة كهربائية ستانلس ستيل 6 لترات بحرارة قابلة للضبط | kitchen | 2 of 2 | no picture: nuggets inset collage or drawn text and badge |  |
| 74 | 14383 | SA030401LX0000 | آلة صنع مكعبات الثلج المنزلية بخزان 1.3 لتر | kitchen | 2 of 4 | pass (whole ice maker being filled, no text, slightly soft) | 3f564435 |
| 75 | 15008 | SA030401WH0099BH | غلاية ستانلس ستيل 2 لتر مع إبريق شاي زجاجي على قاعدة واحدة | kitchen | 6 of 11 | pass (kettle, glass teapot and base on counter, no text) | 7ce5d9ca |
| 76 | 15162 | SA030402PE0099BH | مطحنة كهربائية للبهارات والقهوة بسعة 200 غرام وقوة 1200 واط | kitchen | 1 of 4 | no picture: logo/text overlays or box only |  |
| 77 | 15214 | SA030101HX112 | خلاط يدوي 8 في 1 بقوة 700 واط مع كوب ومفرمة | kitchen | 5 of 9 | pass (full 8-in-1 set with printed box on white) | 2715465a |
| 78 | 15263 | SA030101HX115 | سلة طهي بالبخار من الاستيل قابلة للطي والتمدد | kitchen | 1 of 8 | no picture: all photos have drawn text, or basket hidden in pot |  |
| 79 | 15956 | SA03045Y010099 | شواية كهربائية عمودية بقوة 1800 واط مع 11 سيخًا | kitchen | 3 of 6 | no picture: clean photo shows only 6 skewers, not 11; others collage/text |  |
| 80 | 15975 | SA03040100X99 | وعاء مصفاة الزيت من الستانلس ستيل بسعة 1.3 لتر مع غطاء | kitchen | 4 of 8 | no picture: drawn text, thumbnails collage, dimensions, or cluttered shelf photo |  |
| 81 | 16110 | SA03040100L99 | كوب حراري ستانلس ستيل 1200 مل بمقبض وشفاطة وغطاء بثلاث وضعيات | kitchen | 8 of 12 | pass (whole cup with straw on counter, no text) | 43e23bdb |
| 82 | 16318 | SA030401XR0099CONS | ماكينة طحن التوابل وتحضير العصائر بالتسخين سعة 600 مل | kitchen | 3 of 6 | pass (whole maker on white with soy milk, no text) | 77f06361 |
| 83 | 16375 | SA030101V10099 | طقم كوب ستانلس 1.18 لتر مع 3 علب غداء حرارية وحقيبة عازلة | kitchen | 8 of 17 | no picture: no clean photo shows cup, 3 lunch boxes and bag together |  |
| 84 | 17310 | SA030402QWM299 | محضرة طعام كهربائية 500 واط بوعاء زجاجي للتقطيع والفرم والبشر | kitchen | 2 of 5 | pass (chopper with blades and discs on white, no text) | 087186fb |
| 85 | 17370 | SA0304020099 | لوح بيتزا خشبي منزلق لنقل البيتزا دون أن تلتصق | kitchen | 2 of 7 | no picture: drawn text, insets, arrows or steps on all photos |  |
| 86 | 18090 | SA03040108099 | قطاعة بطاطس وخضروات كهربائية مع شفرتين 12 و9 ملم | kitchen | 2 of 6 | pass (slicer with both blades and fries, no added text) | 2bb46efc |
| 87 | 18153 | SA030401KKR399 | قطّاعة خضار كهربائية محمولة قابلة للشحن بشفرات للتقطيع والبشر | kitchen | 4 of 5 | pass (whole handheld chopper in hand, kitchen scene, no text) | 4e88ce76 |
| 88 | 18247 | SA03010410099 | صندوق غداء كهربائي يسخّن الطعام دون ماء بسعة 1 لتر | kitchen | 5 of 6 | pass (whole closed lunch box on table, no text) | 22a60676 |
| 89 | 18509 | SA030501RAF99M | مقشرة كهربائية لاسلكية مع خلاط يدوي وقطاعة للتحضير السريع | kitchen | 1 of 3 | no picture: mismatch/count: no photo shows peeler plus blender; all have text |  |
| 90 | 18786 | SA03040PURC9GI | محضر طعام وخلاط 6 في 1 مع قطاعة مندولين 4 في 1 | kitchen | 2 of 3 | no picture: no photo shows processor plus mandoline together cleanly; text/collage |  |
| 91 | 18816 | SA030401WBD099 | مفرمة كهربائية لاسلكية للثوم والخضار مع 4 أوعية | kitchen | 2 of 6 | no picture: 4 bowls never shown cleanly; text, badges, dimension lines |  |
| 92 | 18856 | SA030401OPX899 | صانعة ميني بان كيك DLC تحضّر 14 قطعة بسطح غير لاصق | kitchen | 1 of 5 | pass (DLC pancake maker with its box, white background, no added text) | 6d07bcc5 |
| 93 | 18863 | SA030401PIT099 | مقشرة خضروات يدوية بنصل مزدوج وأنبوب تخزين | kitchen | 3 of 6 | pass (whole peeler with tube on counter, no text) | 40d7b885 |
| 94 | 18967 | SA030401SDS999 | وعاء الطبخ الكهربائي 1.5 لتر مع سلة تبخير للسكن والسفر | kitchen | 1 of 4 | pass (pot with lid and steamer basket on white, no text) | ff13a08f |
| 95 | 19583 | SA030401TZX899 | خلاط 4 في 1 للعصير والخلط وطحن البن وفرم اللحم | kitchen | 4 of 7 | pass (whole 4-in-1 set with jars, manuals, spatula on counter, no text) | aa32cf30 |
| 96 | 19774 | SA030401SSF199 | موزع مشروبات باردة مزدوج شفاف بحنفيتين | kitchen | 3 of 4 | pass (both dispensers with taps on counter, no text) | 4319a923 |
| 97 | 20229 | SA030401UBH699 | صاج كهربائي دائري 30 سم بطبقة مانعة للالتصاق ومنظم حرارة | kitchen | 3 of 7 | pass (pan with thermostat cord and manuals on white, no text) | 04108f5a |
| 98 | 21408 | SA030303OOR599 | علبة غداء كهربائية 1.5 لتر لتسخين الطعام في البيت والسيارة | kitchen | 1 of 10 | no picture: every photo has drawn text, dimension lines or collage |  |
| 99 | 21732 | SA030109NFT799 | ملاقط إغلاق أكياس الطعام مع فوهة سكب، قطعتان | kitchen | 1 of 9 | no picture: drawn text/icons everywhere; only single clip clean, not 2 pieces |  |
| 100 | 22685 | SA030402KXY099 | أداة يدوية لتفتيت الدجاج واللحم المطبوخ للحشوات | kitchen | 1 of 9 | no picture: all photos carry drawn text or callouts |  |
| 101 | 22719 | SA030401OQQ299 | خفاقة كهربائية يدوية 850 واط بـ5 سرعات مع مضربين وخطافين للعجن | kitchen | 1 of 5 | no picture: all photos carry drawn text, icons or badges |  |
| 102 | 22897 | SA030501KUQ199 | أكياس ألمنيوم لحفظ المجمدات 24 كيسًا مع 400 قفاز للاستخدام مرة واحدة | kitchen | 1 of 1 | no picture: only photo is a sales graphic with text and badges |  |
| 103 | 23059 | SA030401UBU699 | خلاط يدوي 4 في 1 بقوة 340 واط مع كوب خلط ووعاء فرم وخفاقة | kitchen | 1 of 7 | no picture: all photos carry drawn text overlays |  |
| 104 | 23062 | SA030401KJC099 | غلاية ماء كهربائية قابلة للطي للسفر بسعة 600 مل | kitchen | 1 of 8 | no picture: all photos carry drawn text overlays |  |
| 105 | 23077 | SA030401RUB699 | خفاقة حليب كهربائية لاسلكية برأسين و3 سرعات للقهوة والبيض | kitchen | 1 of 9 | no picture: all photos carry drawn text, callouts or collage |  |
| 106 | 12979 | SA030403SK0099 | منظم المقالي والأغطية قابل للتعديل بـ 7 فواصل | organize | 2 of 3 | pass (whole organizer on white, no text) | a13de12d |
| 107 | 13193 | SA030104ZA0099 | خزانة الحمام الدوارة 360 درجة لتنظيم زوايا الحمام بلا حفر | organize | 3 of 5 | pass (cabinet with fixing kit and manual, no text) | b51e1712 |
| 108 | 13296 | SA030101IA0099 | حامل أدوات مطبخ دوار 360 درجة مع 8 خطافات يُثبّت دون ثقوب | organize | 2 of 7 | no picture: text overlays, two racks shown, utensils; others cropped |  |
| 109 | 15973 | SA0301014R0099 | شماعة بناطيل بخمسة قضبان قابلة للسحب لترتيب الخزانة | organize | 4 of 7 | pass (whole 5-rod hanger with leaflet on grey, no text) | a839fef3 |
| 110 | 18563 | SA030103OKM099 | حامل ملابس معدني مزدوج برفوف جانبية وخطافات | organize | 2 of 6 | no picture: text/callouts, clothes on stand, or unassembled parts |  |
| 111 | 19912 | SA030104VDD499 | رف زاوية شفاف يُثبَّت بالشفط مع 4 خطاطيف دون حفر | organize | 2 of 4 | pass (corner shelf with 2 suction cups and hooks in shower, no text) | 46a4a6b9 |
| 112 | 19913 | SA030104JUX899 | منظم أحذية معلّق على الباب بعشرة طوابق، أبيض | organize | 4 of 4 | pass (whole 10-tier door shoe rack on plain wall, no text) | 0caa620a |
| 113 | 21257 | SA030104YJS099 | منظم جداري شفاف بقواعد شفط وجزء دوّار للفرش دون ثقب الجدار | organize | 1 of 6 | no picture: all photos have Arabic text, dimension lines or collage |  |
| 114 | 21767 | SA030104CSNEW0099 | منظم زاوية بأربعة أرفف للحمام والمطبخ قابل لتعديل الارتفاع | organize | 2 of 6 | pass (whole 4-shelf corner pole organizer on white, no text) | 16499066 |
| 115 | 21950 | SA030104UFH199 | منظم ملابس معلق بخمسة رفوف لتوفير مساحة الخزانة | organize | 1 of 10 | no picture: all photos carry Arabic text, icons or before/after panels |  |
| 116 | 22137 | SA030303JKA199 | حامل فرش أسنان جداري بكأس شفط دون ثقب الجدار | organize | 1 of 5 | no picture: all photos have drawn text, icons or collage |  |
| 117 | 21285 | SA030303GBL499 | وصلة صنبور دوّارة 1080 درجة بوضعين لتدفق الماء | tools | 1 of 7 | no picture: text overlays; clean photo shows 3 extenders, faucet and box (extra items) |  |
| 118 | 10166 | SA030108WT0099 | وسادة جسم كبيرة بشكل U لدعم الرقبة والظهر والبطن | wellness | 2 of 4 | pass (whole U-shaped pillow with woman lying on it, no text) | fb79953b |
| 119 | 15590 | SA050701HX0000 | مجموعة تمارين منزلية: قضيب بيلاتس مع كرة 65 سم وقفاز أصابع | wellness | 3 of 4 | no picture: collage, text and insets; no photo shows all three pieces cleanly |  |
| 120 | 15866 | SA040107MTP0099 | وسادة تدليك بالحرارة للرقبة والظهر تعمل في البيت والسيارة | wellness | 5 of 9 | pass (whole massage pillow on car seat, no text) | f4e5d100 |
| 121 | 16266 | SA050201HLX0099 | مجموعة بيلاتيس منزلية بأشرطة مقاومة وبار وعجلة للبطن | wellness | 1 of 7 | pass (whole set: bands, handles, bar, wheels, mat on floor, no text) | ea483ce2 |
| 122 | 16422 | SA04011ESM00099 | جهاز تدليك فروة الرأس لاسلكي قابل للشحن | wellness | 4 of 8 | no picture: all photos have text, insets, arrows or collage |  |
| 123 | 16463 | SA05100100UY993 | حقيبة رياضية مغناطيسية مع زجاجة ستانلس ستيل | wellness | 1 of 4 | pass (gym bag with bottle mounted at gym, no text) | bb176d49 |
| 124 | 18186 | SA04010700PILL00 | وسادة رقبة من الفوم الميموري مع قناع للعين | wellness | 5 of 8 | no picture: no photo shows the eye mask the title includes |  |
| 125 | 18582 | SA04010800SMD00 | جهاز تدليك الرقبة بالنبضات والحرارة مع 4 أوضاع و9 مستويات | wellness | 2 of 9 | no picture: text overlays, collages, or cropped/red colour mismatch to silver title |  |
| 126 | 18947 | SA050202QIE899 | ترامبولين لياقة 45 إنش بمقبض قابل للتعديل وتشغيل هادئ | wellness | 2 of 5 | pass (whole trampoline with handle on white, no text) | ef9dd498 |
| 127 | 19072 | SA04010800WAISTBAG00 | مدفأة يد كهربائية على شكل كابيبارا قابلة للشحن بشاشة رقمية | wellness | 1 of 6 | pass (hand holding animal hand warmer, whole, no text) | 70502f4d |
| 128 | 20301 | SA04010800MMAT00 | مرتبة تدليك حراري لكامل الجسم بحرارة وأوضاع متعددة | wellness | 4 of 4 | no picture: mismatch: photos show multi-piece massage set, title sells one mat |  |
| 129 | 20685 | SA040507KMM00992 | جهازا مساج الركبة بالحرارة والاهتزاز، قطعتان لكلتا الركبتين | wellness | 3 of 5 | pass (two knee massagers worn on both knees, no text) | 19ad7207 |

## Batch B: no Taager photo passes yet (73)

Even with a pass these stay hidden until Taager adds a photo that passes; a verdict now saves a second round later.

| # | Taager id | SKU | Product | Section | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|---|---|
| 130 | 14576 | SA030107CG0099 | مكنسة لاسلكية لتنظيف السرير والمفارش بإضاءة بنفسجية | appliances | 0 of 9 | pass (bed vacuum with box, cable, brush, manual, no added text) | 2c9a921c |
| 131 | 18562 | SA030301EGS499 | مدفأة كهربائية بأنبوبي كربون 900 واط مع دوران أفقي | appliances | 0 of 6 | no picture: all photos have Arabic text, badges or icons |  |
| 132 | 20364 | SA050101QCW199 | ثلاجة صغيرة 4 لترات للتبريد والتسخين في البيت والسيارة | appliances | 0 of 6 | no picture: all photos have text, icons or collage |  |
| 133 | 21255 | SA030302VAC899 | مروحة مكتب محمولة تعمل بالشحن بخمس سرعات وشاشة رقمية | appliances | 0 of 7 | no picture: all photos have text, icons, before/after or collage |  |
| 134 | 21535 | SA030104ENPC099 | مكنسة جاف ورطب 10 لترات مع منظف بخار لتنظيف البيت | appliances | 0 of 3 | no picture: all photos are sales graphics with text and badges |  |
| 135 | 22936 | SA030107AVG099 | جهاز تنظيف بالبخار DSP بقدرة 1200 واط مع فرش وفوهات متعددة | appliances | 0 of 8 | no picture: All photos are DSP sales graphics with logos, icons, badges and Arabic text |  |
| 136 | 23044 | SA030107DTY999 | مكنسة روبوت 2 في 1 تكنس وتمسح الأرضيات تلقائيًا | appliances | 0 of 9 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 137 | 15954 | SA04011FS00099 | جهاز تنظيف البشرة بالموجات فوق الصوتية بثلاثة أوضاع | beauty | 0 of 6 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 138 | 17543 | SA040301OILLY0099 | جل تقشير لطيف للوجه بمستخلص زهرة الساكورا 50 غرام | beauty | 0 of 5 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 139 | 17889 | SA04050MUS0099 | فرشاة تدليك كهربائية لفروة الرأس مع زيت المشاط للشعر | beauty | 0 of 2 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 140 | 18507 | SA04030100DFF00EC | كريم أساس ستيك 2 في 1 بفرشاة دمج مدمجة | beauty | 0 of 1 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 141 | 22177 | SA040503DHLU0099 | جل تقشير بخلاصة الخوخ مع ليفة الظهر الأفريقية الشبكية | beauty | 0 of 1 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 142 | 22436 | SA04030300AMA00 | قناع قفازات لليدين بالكرز والنياسيناميد للترطيب والنعومة | beauty | 0 of 5 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 143 | 22545 | SA04050300AJMA00 | طقم العناية بالبشرة: قفازات تقشير وزيت الورس اليمني وقناع اليدين | beauty | 0 of 1 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 144 | 22582 | SA04030500HCC00 | مشط قص وتخفيف الشعر 2 في 1 للغرة والأطراف | beauty | 0 of 6 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 145 | 22656 | SA040303JNU099 | موس تثبيت الشعر بزيت الزيتون وجوز الهند للتموّجات | beauty | 0 of 7 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 146 | 22661 | SA040304KZB299 | قلم صبغة مؤقتة بمشط لتغطية الشيب باللون الأسود | beauty | 0 of 8 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 147 | 22704 | SA04030500HFS00 | فرشاة شعر صغيرة قابلة للطي مع مرآة | beauty | 0 of 4 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 148 | 22859 | SA04030300OPL00 | قناع الفقاعات بالريحان المقدس لتنظيف المسام بعمق، 100 غرام | beauty | 0 of 8 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 149 | 22864 | SA040107CJN899 | كريم الوجه والرقبة 120 غرام برأس تدليك دوار للترطيب | beauty | 0 of 8 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 150 | 22865 | SA040304QDF399 | فرشاة فرد الشعر الحرارية SL008 بخمس درجات حرارة وشاشة رقمية | beauty | 0 of 7 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 151 | 4988 | SA030107NEWMOP | ممسحة ذاتية العصر مع دلو للغسيل والتجفيف دون لمس اليدين | cleaning | 0 of 8 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 152 | 12476 | SA030107RG0099 | ممسحة دوارة ذاتية العصر برأس ألياف ماصة وطول 134 سم | cleaning | 0 of 7 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 153 | 15949 | SA0301077U0099 | بخاخ إزالة بقع الملابس 120 مل لمعالجة البقع قبل الغسيل | cleaning | 0 of 7 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 154 | 16822 | SA030107WR0099 | أوراق التقاط الألوان للغسيل Colour Magnet، 20 ورقة | cleaning | 0 of 7 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 155 | 19584 | SA030107PIF599 | منشر ملابس كهربائي قابل للطي بـ18 قضيبًا للتجفيف السريع | cleaning | 0 of 5 | pass (whole electric airer with cord on plain floor, own box beside, no text) | b68dd99b |
| 156 | 21418 | SA030109KIR899 | مناشف تنظيف مايكروفايبر 20 قطعة في كيس سهل السحب | cleaning | 0 of 7 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 157 | 21424 | SA030109ZLU699 | مناشف رغوية لتنظيف المطبخ برائحة الليمون، علبة 40 قطعةً | cleaning | 0 of 6 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 158 | 21431 | SA030109SPL899 | رول مناديل تنظيف للمطبخ 40 منديلًا للاستخدام الجاف والرطب | cleaning | 0 of 8 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 159 | 16746 | SA04010F20099 | ماكينة حلاقة R.VIHAN لتحديد اللحية والشعر بشاشة رقمية و4 أمشاط | grooming | 0 of 3 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 160 | 20023 | SA04040100NHR00 | ماكينة تهذيب شعر الأنف والأذن مقاومة للماء بشاشة رقمية | grooming | 0 of 8 | no picture: every photo has drawn Arabic text, badges, collage or infographic overlays |  |
| 161 | 22340 | SA04030500ACC00 | ماكينة حلاقة محمولة 3 في 1 بشفرتين وبخاخ ماء وصابونة ترطيب | grooming | 0 of 5 | no picture: every photo has Arabic/English sales text; first is a collage with model and insets |  |
| 162 | 5591 | SA030101AUTTRA | سلة مهملات ذكية بحساس حركة وغطاء تلقائي سعة 6 لترات | home | 0 of 6 | no picture: all six photos carry drawn Arabic slogans; one adds dimension lines and spec icons |  |
| 163 | 5836 | SA030101THADOT | مبخرة مكعبة بنقشة رخامية مع وعاء ذهبي للفحم والعود | home | 0 of 4 | no picture: every photo has overlaid Arabic slogans; the uses photo adds incense, oils, coal not included |  |
| 164 | 18603 | SA030101IMY899 | بطانية حرارية قابلة للارتداء بـ 3 مستويات تعمل عبر USB | home | 0 of 7 | no picture: all photos have Arabic caption badges; last is a collage with colour insets and model cutout |  |
| 165 | 20021 | SA0102540034 | ساعة حائط ومنبه رقمية LED بجهاز تحكم تُظهر حرارة الغرفة | home | 0 of 6 | no picture: all photos have drawn Arabic headlines; the retail box is shown beside the clock |  |
| 166 | 21611 | SA010TAB3 | طاولة جانبية للابتوب بارتفاع قابل للتعديل | home | 0 of 6 | no picture: all photos have drawn Arabic text; laptop shown on table; last has cashback badge |  |
| 167 | 21701 | SA030109KBT099 | كيس حراري لحفظ الطعام ساخنًا أو باردًا مع مقبض للحمل | home | 0 of 7 | no picture: all photos have drawn Arabic text; scenes add food, pizza box, people; last two have badges |  |
| 168 | 21807 | SA030102LKH599 | عمود إضاءة أرضي RGB بجهاز تحكم و16 لونًا يتفاعل مع الموسيقى | home | 0 of 10 | no picture: all photos have drawn Arabic text; layouts include before/after, split panels, flat-lay with remote text |  |
| 169 | 22519 | SA030109BDR799 | علبة امتصاص روائح الثلاجة بالكربون النشط | home | 0 of 9 | no picture: all photos have drawn Arabic text, callout labels or badges; one is before/after split |  |
| 170 | 22646 | SA040107QMR499 | وسادة مقعد ومسند ظهر من الميموري فوم للجلوس الطويل | home | 0 of 6 | no picture: all photos have drawn Arabic text, callouts, warranty badge; others add chair/car; one has inset |  |
| 171 | 22652 | SA030103SZM599 | مشابك لتثبيت شرشف السرير على زوايا المرتبة، 4 قطع | home | 0 of 4 | no picture: all photos have drawn Arabic text; infographic, spec icons and instruction steps; no clean photo |  |
| 172 | 22873 | SA030303TSL999 | طقم شرشف سرير بمطاط ساتان مقلم مقاس كينج مع كيسي وسادة | home | 0 of 7 | no picture: all photos have drawn Arabic text, spec tables or step collages; set shown inside a bag |  |
| 173 | 23014 | SA010GRENLET0099 | كشاف حدائق شمسي أرضي بإضاءة دافئة ولوح شمسي قابل للتوجيه | home | 0 of 8 | no picture: every photo has drawn Arabic headline or spec labels; one is a day/night split panel |  |
| 174 | 18814 | SA050301NSN099 | جهاز ووكي توكي بالفيديو للأطفال، مجموعة من جهازين بمدى 300 متر | kids | 0 of 12 | pass (both blue walkie-talkies with lanyards in forest scene, no text, 600px) | 1b46968e |
| 175 | 21593 | SA050301WQG599 | كرة ضغط لاصقة مضيئة في الظلام للتسلية | kids | 0 of 10 | no picture: every photo has Arabic headlines or labels; others are collages or Day/Night graphic panels |  |
| 176 | 9296 | SA030402PD0099CONS | مذوّب الطعام المثلج بمروحة وصينية مخرّمة لتذويب أسرع | kitchen | 0 of 8 | no picture: all photos have drawn Arabic headlines or labels; food and cards or items shown beyond product |  |
| 177 | 12603 | SA030403CX0099 | آلة صنع الفشار DLC دون زيت بقوة 1200 واط | kitchen | 0 of 3 | no picture: photos have text/1200W/warranty badge; the clean one is a cropped close-up of corn scoop |  |
| 178 | 13170 | SA030501BK0099 | محضّرة طعام كهربائية DLC بقوة 800 واط مع وعاء 3 لترات | kitchen | 0 of 3 | no picture: photos have drawn text and warranty badge; the plain one is a retail box, not the product alone |  |
| 179 | 14586 | SA030401LE0099 | ماكينة آيس كريم منزلية لتحضير حلوى مجمّدة من الفواكه | kitchen | 0 of 8 | no picture: all photos have drawn Arabic headlines; scenes add fruit bowls, nuts and wrong brand box |  |
| 180 | 18862 | SA030401PTP999 | مجفف خضار وفواكه دوّار يدوي لغسلها وتجفيفها بسعة 5 لترات | kitchen | 0 of 7 | no picture: all photos have drawn Arabic headlines or captions over kitchen scenes |  |
| 181 | 21365 | SA030109PEW299 | ورق زبدة دائري للقلاية الهوائية والفرن، 50 قطعة | kitchen | 0 of 4 | no picture: all photos have drawn Arabic text, icon lists or badges; one has a model and extra items |  |
| 182 | 21421 | SA030109YBA799 | أغطية سيليكون تتمدد لتغطية أوعية الطعام، 6 أغطية | kitchen | 0 of 7 | no picture: all photos have drawn Arabic headlines, size labels or collage panels |  |
| 183 | 21439 | SA030401RSR499 | غلاية سفر كهربائية صغيرة 0.8 لتر مع حامل لسلق البيض | kitchen | 0 of 6 | no picture: all photos have drawn Arabic headlines, badges or callouts; one is a collage |  |
| 184 | 21457 | SA030109OCJ799 | فلتر حنفية للمطبخ يخفّف رائحة الكلور وطعمه في الماء | kitchen | 0 of 5 | no picture: all photos have drawn Arabic headlines, icons or infographics; one shows two filters in blister |  |
| 185 | 21508 | SA030501WDF799 | كوب حافظ للحرارة مع كوب خلط أوتوماتيكي للمشروبات | kitchen | 0 of 1 | no picture: only one photo, a collage with text, icons, people; not the two products alone |  |
| 186 | 21654 | SA030401TGI999 | موقد سيراميك راف كهربائي بقوة 3500 واط مع مقبض وشاشة LED | kitchen | 0 of 3 | no picture: All 3 photos carry Arabic headlines, spec icons or callouts over the RAF cooker |  |
| 187 | 21696 | SA030109XIL699 | حاجز ألمنيوم قابل للطي يمنع تطاير الزيت حول الموقد | kitchen | 0 of 6 | no picture: Every photo has Arabic headline text; last is a collage with icons and before/after |  |
| 188 | 21697 | SA030403PAY699 | أكياس شبكية لمصفاة حوض المطبخ 200 قطعة | kitchen | 0 of 7 | no picture: All photos have Arabic overlay text; best bag shot has '200' badge, last is a collage |  |
| 189 | 21702 | SA030109SZN799 | أكياس ألمنيوم بسحاب لحفظ الطعام في الفريزر، 24 كيسًا | kitchen | 0 of 5 | no picture: All photos have Arabic headlines; last is a sales collage with icons and a person |  |
| 190 | 21708 | SA030109HGV999 | أكياس شواء للفرن والميكروويف 18 كيسًا مقاس كبير مع أربطة | kitchen | 0 of 6 | no picture: Every photo has Arabic headlines or spec callouts; none is clean of added text |  |
| 191 | 21890 | SA030101ZSJ999 | ميزان قهوة رقمي بدقة 0.1 غرام مع مؤقت لتحضير V60 والإسبريسو | kitchen | 0 of 7 | no picture: Every photo has Arabic overlay text; photo 3 adds cards, and LC/DLC branding varies |  |
| 192 | 22005 | SA030403ZKE099 | حافظة طعام كهربائية محمولة بالبخار مع 4 أوعية ستانلس ستيل | kitchen | 0 of 8 | no picture: All 8 photos have Arabic headlines; last is a collage with person and icons |  |
| 193 | 22205 | SA030109POJ199 | فرشاة تنظيف الصحون مع خزان صابون وقاعدة حفظ | kitchen | 0 of 6 | no picture: All photos have Arabic text; photo 5 adds callout icons and lines, photo 6 contents list |  |
| 194 | 22744 | SA030303ZWY099 | حاجز فجوات البوتاجاز قابل للتمديد من الستانلس ستيل – قطعتان | kitchen | 0 of 8 | no picture: All photos have Arabic text or dimension lines; box-only and size-diagram shots fail |  |
| 195 | 22939 | SA030401PIO699 | شواية راكليت كهربائية بلوح حديد ولوح رخام مع 8 صوانٍ صغيرة | kitchen | 0 of 8 | no picture: Every photo carries Arabic headline text over scenes; none is text-free |  |
| 196 | 23082 | SA030402CVL599 | مصفاة شاي كروية من الستانلس ستيل بمقبض زنبركي مع علبة حفظ | kitchen | 0 of 8 | no picture: All photos have Arabic headlines; last has callout lines and labels on the strainer |  |
| 197 | 23111 | SA030401XYD999 | غلاية Ruay الكهربائية 0.5 لتر للقهوة والشاي | kitchen | 0 of 8 | no picture: Every Ruay kettle photo has an Arabic headline or spec text drawn over it |  |
| 198 | 8976 | SA030103BTST99 | رف فوق الغسالة بثلاثة أرفف لتنظيم الحمام | organize | 0 of 3 | no picture: All 3 photos have Arabic headlines; photos 1 and 3 add labels and callout words |  |
| 199 | 21884 | SA030104APZ499 | رف زاوية شفاف للحمام والمطبخ بفتحات لتصريف الماء | organize | 0 of 7 | no picture: All photos carry Arabic headlines; photo 4 is a before/after split collage |  |
| 200 | 23083 | SA030109HAM199 | مثبتات زوايا السجاد المانعة للانزلاق، 4 قطع قابلة للغسل | tools | 0 of 6 | no picture: Every photo has Arabic overlay text; none shows the 4 grippers text-free |  |
| 201 | 22938 | SA040108VBY699 | مسدس تدليك صغير مع 4 رؤوس تدليك و5 سرعات | wellness | 0 of 7 | no picture: All photos have Arabic text; last shows set with icons, others add text or inset |  |
| 202 | 22976 | SA040107NEWKMM0099 | جهاز تدليك الركبة اللاسلكي بالحرارة والاهتزاز | wellness | 0 of 8 | no picture: Every photo has Arabic headlines or icons; photo 4 is a collage of insets |  |

## Batch C: no verdict on file, outside the picture hides (3)

| Taager id | Listing | Product | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|
| 22936 | 4df45075-0e3f-4fe8-8455-b79cc96c598a | DSP steam cleaner 1200 W with brushes and nozzles | new Taager photos (8) | no picture: All photos are DSP sales graphics with logos, icons, badges and Arabic text |  |
| 12739 | e72b0902-545f-4d60-8f0d-d74ad92f798f | Kemei KM-MAX5090 cordless clipper with 4 guards | new Taager photos (4) | no picture: Supplier photos: text, dimension lines, box-only or hand with title banner; no clean shot |  |
| 22858 | SA04030300WMP00 | GECOMO two-shade brow powder with stamps and a dual brush (hidden: not on the order site) | not looked at | no picture: All photos have Arabic text, callouts, before/after or discount banner; none clean |  |

## Not queued
- 18559 steamer stand and 14523 kids tricycle hold a verdict from the 14 Dec audits but no Taager photo passes the
  picture rule; they stay hidden until Taager adds one.
- 17612 gym package: hidden on 16 Dec for its picture (no photo shows the whole package without added items or text).
