# Egypt market-check queue: products hidden for their picture (16 Dec 2026)

Session 17 re-judged the Egypt products hidden for their picture under the owner's picture rule of 15 Dec 2026. Under the
owner's rule of 16 Dec, a product goes back on sale only with a market verdict on file. None of these 25 has one, so
they wait here for Duet. They were published before (pages exist), so a pass lets the session bring them back after a
full-size picture look, with no new page.

**Rule** (owner, 14 and 15 Dec 2026): a product fails if our lowest possible door price (Taager's minimum selling price
+ the store's delivery fee, EGP 105 (EGP 100 when a shop's fee is not shown)) is more than 1.15 x (cheapest identical item at a real shop + its delivery).
Shops: Noon Egypt and Jumia Egypt. If the only cheaper identical Noon listing is Sourced Globally, compare with the cheapest one that ships
from inside the country. Identical means the same brand and model, or for generic items the same moulding, parts, count
and size judged from the pictures. Souq Waffar, other Taager sellers and dropship sellers are not a market check. Write
no Taager price into the verdict file. Names, SKUs and Taager's prices: `taager_catalog` (market `eg`) or
`brain_listings` (store `eg`), read-only. Also drop anything never sold (CLAUDE.md, section 3) and say why.

Answer in `docs/handoff/market-check-verdicts-eg-<date>.md`: one line per Taager id, `pass`, `pass (no identical item)`,
`fail <shop> <price> <link>`, `drop <reason>` or `unchecked`. Picture-ready rows first.

**Picture column** (`scripts/picture-check.py`, 16 Dec, on every Taager photo): `n of m` photos pass the automatic check;
0 means the product stays hidden even after a pass, until Taager adds a photo that passes.

| # | Taager id | SKU | Product | Section | Picture |
|---|---|---|---|---|---|
| 1 | 10875 | EG030302MIFF99 | مروحة يد صغيرة محمولة قابلة للشحن Mini Fan | appliances | 4 of 7 |
| 2 | 11179 | EG030302DOOB99NEW | مروحة مكتب بمروحتين مع فواحة عطر، تعمل عبر USB | appliances | 2 of 5 |
| 3 | 7431 | EG030101AIRD99 | موزع هواء للمكيف يُبعد تيار الهواء البارد المباشر عنك | home | 3 of 5 |
| 4 | 15283 | EG050901FWAH99 | فواحة المطر بإضاءة 7 ألوان وصوت قطرات الماء، سعة 600 مل | home | 1 of 8 |
| 5 | 17265 | EG030401GREF99 | مفرش مضلع فرنسي رمادي بوجهين لتغطية الأريكة والسرير | home | 4 of 4 |
| 6 | 19698 | EG030402HGR99 | فواحة كريستال بإضاءة LED ملونة تعطّر غرفتك وتزيّنها | home | 4 of 11 |
| 7 | 22273 | EG030501LDBA00 | بابا نويل بجيتار مع سلك إضاءة شمسي 3 أمتار لزينة رأس السنة | home | 2 of 4 |
| 8 | 6479 | EG050301SABO99 | سبورة لاصقة سوداء للأطفال، مقاس 2 متر × 50 سم، قابلة لإعادة الاستخدام | kids | 1 of 6 |
| 9 | 10759 | EG050301PMZZ99 | لعبة العصي المغناطيسية 25 قطعة لتركيب الأشكال للأطفال | kids | 3 of 7 |
| 10 | 13996 | EG050301ASFR99 | لعبة العصفور المتحدث على ساعة يد للأطفال تغني وتغرّد | kids | 5 of 10 |
| 11 | 16302 | EG050301WAGN99 | مسدس ماء كهربائي مضيء قابل للشحن بخزان كبير | kids | 1 of 7 |
| 12 | 17212 | EG050301MPG99 | لعبة أركيد فضائية بعجلة قيادة للأطفال مع أصوات وأضواء | kids | 1 of 4 |
| 13 | 19281 | EG050301EIST99 | لعبة سباق سيارات بعجلة قيادة للأطفال من 3 سنوات | kids | 2 of 12 |
| 14 | 19920 | EG050301EGN99 | مسدس ماء كهربائي للأطفال والكبار للعب في الصيف | kids | 2 of 5 |
| 15 | 21374 | EG050501TRAY99 | طاولة سفر للأطفال داخل السيارة قابلة للطي بجيوب | kids | 3 of 4 |
| 16 | 1158 | 03BMPB99 | آلة البيتي فور اليدوية مع أقراص تشكيل لأشكال متعددة | kitchen | 3 of 3 |
| 17 | 7166 | EG030404CUTT99 | قطاعة ومفرمة خضار كهربائية قابلة للشحن بزر واحد | kitchen | 2 of 8 |
| 18 | 18219 | EG030303ENG99 | خزانة تخزين بيضاء بـ 3 أدراج وحامل تعليق للملابس | organize | 2 of 4 |
| 19 | 515 | 04CH8028 | وسادة مساج شياتسو كهربائية للمنزل والسيارة مع تسخين | wellness | 1 of 6 |
| 20 | 18075 | EG050202SLGB99 | مجموعة أحزمة مقاومة 11 قطعة لتمارين الجسم في البيت | wellness | 3 of 5 |
| 21 | 18838 | EG040108GREN99 | جهاز مساج Magic Hands بحركة عجن وتسخين للرقبة والظهر | wellness | 1 of 8 |
| 22 | 19278 | EG050202GWBM99 | حقيبة زجاجة مياه مغناطيسية للنادي الرياضي بجيوب منظمة | wellness | 1 of 10 |
| 23 | 8050 | EG040102KEME99 | ماكينة إزالة الشعر KM-672 تعمل بالبطاريات مع مشط وفرشاة | beauty | 0 of 2 |
| 24 | 13497 | EG040104WSSX99 | فرشاة شعر دوارة بالهواء الساخن لتصفيف سريع | beauty | 0 of 3 |
| 25 | 22181 | EG040108BTMQ99 | أداة تدليك دائرية مرنة ببكرات بارزة ومقبضين للساقين والذراعين | wellness | 0 of 5 |
