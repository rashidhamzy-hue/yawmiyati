# Market check, Egypt: priced-up products and the products put on sale on 20 Dec 2026 (session 18)

Owner's fill-week rules (20 Dec 2026): products go on sale first and Duet checks them afterwards; a product **priced up**
(more than 40% over Taager's minimum) needs Duet's pass before it is published.

**Rule** for both lists (owner, 20 Dec 2026): fail if our door price (the price below + EGP 105 delivery) is more than
**1.30 x** the cheapest identical item at a real shop + its delivery (EGP 100 where the shop's fee is not shown). Shops:
Noon Egypt and Jumia Egypt; a "Sourced Globally" listing only when no identical listing ships from inside Egypt; never
Souq Waffar, other Taager sellers or dropship sellers. Identical means the same brand and model, or for generic items the
same moulding, parts, count and size judged from the pictures. "No identical item" is a pass. Names and SKUs:
`brain_listings` (store `eg`, read-only) for the second list; the first list is not on sale yet. Write no Taager price
into the verdict file.

Answer in `docs/handoff/market-check-verdicts-eg-<date>.md`: one line per Taager id, `pass`, `pass (no identical item)`,
`fail <shop> <price with delivery> <link>` or `unchecked`. A pass on the first list is published at the price below; a
fail there stays out. A fail on the second list is retired as "dearer than market".

## 1. Priced up (more than 40% over Taager's minimum): 48, NOT on sale until Duet passes them

Pages are written. 20711 (gel insoles for shoes) also needs the owner's word on the no-fashion rule before it is published.

| Taager id | SKU | Product | Section | Our price (EGP) |
|---|---|---|---|---|
| 4811 | EG30101NAMS99 | صاعق ناموس كهربائي | appliances | 269 |
| 7501 | EG030303NOKB99 | صاعق ناموس إلكتروني Nova | appliances | 349 |
| 8098 | EG050301MARW99 | مروحة مكتب قابلة للطي والشحن مع كشاف LED | appliances | 549 |
| 9521 | EG030301DFJG99 | دفاية كهربائية محمولة صغيرة بشاشة رقمية | appliances | 449 |
| 10519 | EG050301FASP99 | مروحة مع فوّاحة عطر | appliances | 399 |
| 4023 | EG040109DW0099 | قلم تبييض الأسنان | beauty | 279 |
| 20551 | EG040104BVRE99 | مكواة شعر صغيرة بألواح سيراميك للفرد والتموجات | beauty | 349 |
| 259 | 06PVCP99 | مكنسة سيارة كهربائية محمولة تعمل من ولاعة السيارة | car | 269 |
| 2525 | 050101CV0099 | مكنسة سيارة لاسلكية صغيرة بفلتر قابل للغسل وفرشاة | car | 399 |
| 2779 | 050101URMM99 | حامل الهاتف لمرآة السيارة بدوران 360 درجة | car | 289 |
| 5272 | EG050101CDCF01 (+CDCF05/06/07/08 colours) | غطاء مقود السيارة كاربون فايبر، قطعتان | car | 399 |
| 302 | 03SBLR99 | ماكينة إزالة الوبر من الملابس قابلة للشحن | cleaning | 349 |
| 840 | 03WTSB99 | مسحوق تسليك الأحواض مع سلّاكة ثعبان 160 سم | cleaning | 209 |
| 4538 | EG030107MSHH99 | ممسحة أرضيات ثلاثية الرؤوس مع بخاخ مدمج | cleaning | 399 |
| 7409 | EG050401RAMO99 | مسدس مياه ورغوة 4 في 1 | cleaning | 449 |
| 23105 | EG030405MSCS99 | الإسفنجة السحرية | cleaning | 349 |
| 605 | 03ZSWY01 | حامل فرش الأسنان الجداري مع ضوء تعقيم | home | 399 |
| 1748 | 03SSFL99 | كشاف صغير بالطاقة الشمسية | home | 269 |
| 2787 | 030106FW0099 | بكرة لاصق ديكور للأرضيات والحوائط مقاوم للماء | home | 259 |
| 7151 | EG050901KRYST99 | أباجورة كريستال تعمل باللمس بـ 16 لونًا | home | 449 |
| 12065 | EG030201LAMH99 | كشاف يدوي Hand Lamp | home | 449 |
| 13643 | EG030102USBL99 | شريط LED بريموت كنترول USB ملوّن | home | 399 |
| 14029 | EG030102LADD99 | ستارة إضاءة LED بنجوم وأهلّة بطول 3 أمتار و8 أوضاع | home | 449 |
| 15655 | EG050801PURSH99 | فرشاة إزالة شعر الحيوانات الأليفة وتعطيرها | home | 349 |
| 18484 | EG030106RA99 | رانر مع غطاءي وسادة، بيج بنجوم | home | 549 |
| 18486 | EG030106EED99 | طقم كنبة مع مفرشين رمضان | home | 449 |
| 18517 | EG030102EEA99 | فرع إضاءة رمضان بفقاعات | home | 349 |
| 2550 | 050301FBDP99 | كرة الطبق الطائر | kids | 279 |
| 4445 | EG050601MB0099 | سبورة بيضاء لاصقة 2 متر × 60 سم مع 3 أقلام | kids | 289 |
| 9686 | EG050301TABL99 | طبلة المسحراتي للأطفال بألوان متعددة | kids | 279 |
| 13361 | EG050301PARE99 | طائرة فلين | kids | 209 |
| 619 | 03DSPAK0 | سكين مطبخ DSP بشفرة مفرّغة تقلّل التصاق الطعام | kitchen | 349 |
| 2850 | 030402MN0099 | قطّاعة مندولين 6 في 1 | kitchen | 399 |
| 3009 | 030402VE0099 | قطاعة خضار دوارة يدوية مع 3 شفرات لأشكال تقطيع مختلفة | kitchen | 299 |
| 4372 | EG030402DSPN99 | موزّع عصير للثلاجة | kitchen | 349 |
| 7695 | EG030402GLOV99 | قفاز تقشير الخضار | kitchen | 399 |
| 9004 | EG030401MANT99CONS | مطحنة كهربائية للتوابل والقهوة بشفرات من الفولاذ المقاوم للصدأ | kitchen | 449 |
| 10020 | EG030402GEHZ99 | موزّع غلاف بلاستيكي للطعام مع قاطع مدمج | kitchen | 449 |
| 15535 | EG030401NSILS99 | قطّاعة خضار يدوية بعلبة تخزين من ستانلس ستيل | kitchen | 399 |
| 19923 | EG050201GWMS99 | زجاجة رياضية حرارية سوداء 800 مل من الفولاذ المقاوم للصدأ | kitchen | 399 |
| 20168 | EG030501NNNI99 | سكين إيرو، قطعتان | kitchen | 449 |
| 23095 | EG030405UMCS99 | قالب كب كيك سيليكون 6 فتحات | kitchen | 349 |
| 23096 | EG030405SWCS99 | قالب وافل سيليكون | kitchen | 349 |
| 23099 | EG030405SICS99 | قالب ثلج سيليكون | kitchen | 349 |
| 23103 | EG030405SSCS99 | طقم قوالب سيليكون، قطعتان | kitchen | 349 |
| 17589 | EG030401TAG99 | حقيبة تخزين كبيرة بسحّاب ومقابض لحفظ المفروشات والملابس | organize | 289 |
| 3595 | 030101FMAH99 | حامل لنقل الأثاث بعجلات وطول قابل للتعديل، زوج | tools | 449 |
| 20711 | EG040107BTWL99 | فرش جل للحذاء ضد الصدمات | wellness | 349 |

## 2. On sale since 20 Dec 2026, for the background check (fill-week rule 1): 69

Every one is at 1.00-1.40x Taager's minimum. Sections `car` and `tools` hold the categories the owner opened on 20 Dec
(car accessories, dash cams, power tools).

| Taager id | SKU | Product | Section | Our price (EGP) |
|---|---|---|---|---|
| 10532 | EG030302ULTR99 | مبرد هواء Ultra Air Cooler بثلاث سرعات يعمل بمنفذ USB | appliances | 599 |
| 10875 | EG030302MIFF99 | مروحة يد صغيرة محمولة قابلة للشحن Mini Fan | appliances | 549 |
| 11178 | EG030302BANK99NEW | مروحة متنقلة قابلة للشحن بارتفاع قابل للتعديل | appliances | 649 |
| 11179 | EG030302DOOB99NEW | مروحة مكتب بمروحتين مع فواحة عطر، تعمل عبر USB | appliances | 749 |
| 12866 | EG030301WOND99 | دفاية Wonder Warm صغيرة بقوة 400 واط للبيت | appliances | 499 |
| 15693 | EG010303WF00 | بروجيكتور فيديو محمول بالواي فاي بدقة 1080P مع جهاز تحكم | appliances | 2,199 |
| 19622 | EG050102SMR99 | منظف بخار محمول 2500 واط للبيت والسيارة | appliances | 1,899 |
| 21747 | EG0105030MBGS00 | باور بانك VOLTIX VT-100 أسود بسعة 10000 مللي أمبير ساعة | appliances | 699 |
| 8050 | EG040102KEME99 | ماكينة إزالة الشعر KM-672 تعمل بالبطاريات مع مشط وفرشاة | beauty | 649 |
| 20552 | EG040304BVRE99 | بروكاب حراري للشعر مع كابل كهرباء ومنظّم حرارة | beauty | 349 |
| 20714 | EG040401BVWM99 | فرشاة أسنان كهربائية سيليكون بتنظيف 360 درجة | beauty | 699 |
| 20976 | EG040303SOAP99 | مجموعة صابون شاي ولافندر وشوفان وقهوة، القطعة 40 غرام | beauty | 499 |
| 7612 | EG050101MAMO99 | مروحة سيارة برأسين وسرعتين تعمل بمنفذ USB | car | 449 |
| 9104 | EG050102CABL99CONS | كابل تشغيل بطارية السيارة بطول 2 متر مع مشابك | car | 549 |
| 10018 | EG050101HAES99 | إشارة يد مضيئة LED لزجاج السيارة مع جهاز تحكم عن بعد | car | 849 |
| 12535 | EG050101MONZ99 | منظم شبكي مرن للسيارة يحفظ الأغراض مرتبة | car | 349 |
| 21804 | EG050101DCAR99 | كاميرا داشكام للسيارة بـ3 كاميرات أمامية وخلفية وداخلية | car | 1,249 |
| 8069 | EG030107CLAN99 | رغوة Cool Clean لتنظيف مكيف السيارة والبيت | cleaning | 349 |
| 11050 | EG030107MNJH99 | منفضة ريش بيد قابلة للتمديد للأماكن المرتفعة | cleaning | 349 |
| 13163 | EG050801CAQO99 | مجرفة فضلات الحيوانات الأليفة مع أكياس للتنظيف بيد واحدة | cleaning | 499 |
| 22272 | EG030501BKMT00 | طقم سجادتين فائقتي الامتصاص مع ممسحة بخاخة 2 في 1 | cleaning | 549 |
| 9658 | EG040101SANY99 | ماكينة حلاقة SOKANY SK-LF-16003 مع 4 أمشاط | grooming | 599 |
| 13812 | EG040101XJUY99 | ماكينة حلاقة Home Gold بشاشة LED وبطارية قابلة للشحن | grooming | 649 |
| 4944 | EG030101FOGS99 | بخاخ تعتيم الزجاج 425 مل يمنح النوافذ مظهر الزجاج المصنفر | home | 399 |
| 9742 | EG010503PCOV99 | شاحن متنقل مغناطيسي Earldom PD20 بسعة 10000 مللي أمبير | home | 949 |
| 13701 | EG030102RAMA99 | شبكة إضاءة LED ملونة 2 × 2 متر لتزيين البيت | home | 499 |
| 13813 | EG03010WARMR99 | ستارة إضاءة هلال ونجمة بضوء أبيض دافئ بطول 3 أمتار | home | 549 |
| 13936 | EG030201POLG99 | كشاف High Light يدوي وشاحن متنقل 2 في 1 | home | 799 |
| 15283 | EG050901FWAH99 | فواحة المطر بإضاءة 7 ألوان وصوت قطرات الماء، سعة 600 مل | home | 799 |
| 15599 | EG051002BESW99 | مرتبة هوائية لشخص واحد 188 × 99 × 22 سم بسطح مخملي | home | 1,199 |
| 15826 | EG0104015IN10 | سماعة بلوتوث 5 في 1 مع راديو FM وكشاف وشحن شمسي | home | 749 |
| 15961 | EG050106BINBG99 | أريكة هوائية قابلة للنفخ دون مضخة مع حقيبة حمل | home | 549 |
| 16130 | EG010401SA0000 | مكبر صوت بلوتوث على شكل رائد فضاء بإضاءة LED | home | 599 |
| 18649 | EG030108FDA99 | غطاء لحاف فرو جاكار جامبو مع دفاية وغطاءي وسادة بيج | home | 1,749 |
| 19139 | EG051001CSL99 | فانوس تخييم LED مع سلسلة أضواء طولها 10 أمتار | home | 699 |
| 19788 | EG050301ELRS99 | لوح أكريليك مضيء بقاعدة LED مع 7 أقلام ماركر قابلة للمسح | home | 399 |
| 20582 | EG010401WSJA99 | مكبر صوت بلوتوث محمول WSJAR L-025 أسود | home | 549 |
| 21353 | EG030501PK99 | موقد غاز للرحلات قابل للطي مع مسدس لهب للمعادن | home | 749 |
| 6479 | EG050301SABO99 | سبورة لاصقة سوداء للأطفال، مقاس 2 متر × 50 سم، قابلة لإعادة الاستخدام | kids | 499 |
| 12721 | EG050701BYKO99 | بيت الكور للأطفال مع كيس كرات ملونة | kids | 599 |
| 14719 | EG050301BNAA99 | مكعبات بناء مع مسار كرات للأطفال لتنمية الإبداع | kids | 399 |
| 16055 | EG050301WINGG99 | عصا فقاعات مضيئة بأجنحة للأطفال تعمل بزر | kids | 649 |
| 16056 | EG050301BBBL99 | لعبة ماكينة فقاعات على شكل وردة قابلة للشحن | kids | 549 |
| 18629 | EG050701BATB99 | لعبة معركة البقاء للأقوى، قطعتان للمنافسة بين لاعبين | kids | 599 |
| 21160 | EG0503RACT99 | مضارب تنس شاطئي ملونة مع كرة خفيفة للأطفال | kids | 349 |
| 21805 | EG050501BNST99 | سرير أطفال محمول قابل للطي لحديثي الولادة | kids | 749 |
| 1158 | 03BMPB99 | آلة البيتي فور اليدوية مع أقراص تشكيل لأشكال متعددة | kitchen | 549 |
| 10666 | EG030401GRIL99C8 | شواية جريل كهربائية DSP بقوة 2000 واط | kitchen | 1,849 |
| 10667 | EG030401DSPG99C8 | جريل كهربائي DSP بقدرة 750 واط | kitchen | 899 |
| 12246 | EG030104FOLL99 | حامل خشبي ثلاثي لرولات الفويل وغلاف الطعام | kitchen | 599 |
| 13577 | EG030401KHLT99 | خلاط Well's بإبريق 2 لتر مع مطحنة للتوابل والقهوة | kitchen | 1,349 |
| 17194 | EG030401BOTG9 | بوتجاز كهربائي بلوحة لمس رقمية وإطار بنقشة خشبية | kitchen | 1,249 |
| 18220 | EG030303EZG99 | رف تجفيف أطباق من الاستيل بإطار خشبي بطابقين | kitchen | 749 |
| 12461 | EG050103HOTO99 | حامل هاتف مقاوم للماء بشاشة لمس وجيب للبطاقات | organize | 499 |
| 9383 | EG050402TTOO99 | مثقاب لاسلكي TOTAL ببطارية قابلة للفك وشحن Type-C | tools | 1,199 |
| 9440 | EG050401DREO99 | طقم مفكات ولقم ومفاتيح سداسية مع مفتاح ربط وكمّاشة 34 قطعة | tools | 849 |
| 9570 | EG050401TAKM99 | طقم مفك متغير السنون مع لقم ويد مربع 1/4 من APT | tools | 599 |
| 13702 | EG050401SHEN99 | محوّل لقم للشنيور لربط الصواميل بسهولة | tools | 399 |
| 14005 | EG050402TOLS99 | مثقاب كهربائي TOTAL بقدرة 500 واط وظرف 10 مم | tools | 1,099 |
| 17214 | EG050401MSE99 | مفك سقاطة 10 في 1 برأس مغناطيسي وزاوية قابلة للتعديل | tools | 599 |
| 18141 | EG050402SBTS99 | طقم مثقاب لاسلكي TOTAL مع عدة صيانة 129 قطعة في حقيبة | tools | 1,999 |
| 19154 | EG050402SBSK99 | مثقاب دقاق 750 واط مع حقيبة عدة 146 قطعة | tools | 1,499 |
| 22117 | EG050701SBLT99 | حقيبة عدة بكشاف مع طقم لقم وسنون مفك 38 قطعة | tools | 899 |
| 23036 | EG050402SBTA99 | طقم مثقاب لاسلكي TOTAL مع عدة صيانة 166 قطعة في حقيبة | tools | 3,749 |
| 515 | 04CH8028 | وسادة مساج شياتسو كهربائية للمنزل والسيارة مع تسخين | wellness | 649 |
| 2815 | 040108MMS099 | وسادة تدليك للرقبة على شكل U قابلة للشحن بوضعين | wellness | 649 |
| 13672 | EG050201QOXM99 | لوحة الملاكمة الموسيقية للتمرين في البيت | wellness | 1,499 |
| 15643 | EG040107ANKL99 | كعب حراري كهربائي بثلاث درجات حرارة وشحن Type-C | wellness | 549 |
| 22181 | EG040108BTMQ99 | أداة تدليك دائرية مرنة ببكرات بارزة ومقبضين للساقين والذراعين | wellness | 599 |
