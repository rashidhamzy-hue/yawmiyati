# Iraq market-check queue: products hidden for their picture (16 Dec 2026)

Session 17 re-judged the Iraq products hidden for their picture under the owner's picture rule of 15 Dec 2026. Under the
owner's rule of 16 Dec, a product goes back on sale only with a market verdict on file. None of these 22 has one, so
they wait here for Duet. They were published before (pages exist), so a pass lets the session bring them back after a
full-size picture look, with no new page.

**Rule** (owner, 14 and 15 Dec 2026): a product fails if our lowest possible door price (Taager's minimum selling price
+ the store's delivery fee, IQD 70,000) is more than 1.15 x (cheapest identical item at a real shop + its delivery).
Shops: any real shop that delivers in Iraq (for example Miswag, Amazon or Noon listings that ship to Iraq); no Noon store of its own. If the only cheaper identical Noon listing is Sourced Globally, compare with the cheapest one that ships
from inside the country. Identical means the same brand and model, or for generic items the same moulding, parts, count
and size judged from the pictures. Souq Waffar, other Taager sellers and dropship sellers are not a market check. Write
no Taager price into the verdict file. Names, SKUs and Taager's prices: `taager_catalog` (market `iq`) or
`brain_listings` (store `iq`), read-only. Also drop anything never sold (CLAUDE.md, section 3) and say why.

Answer in `docs/handoff/market-check-verdicts-iq-<date>.md`: one line per Taager id, `pass`, `pass (no identical item)`,
`fail <shop> <price> <link>`, `drop <reason>` or `unchecked`. Picture-ready rows first.

**Picture column** (`scripts/picture-check.py`, 16 Dec, on every Taager photo): `n of m` photos pass the automatic check;
0 means the product stays hidden even after a pass, until Taager adds a photo that passes.

| # | Taager id | SKU | Product | Section | Picture |
|---|---|---|---|---|---|
| 1 | 13696 | IQ040104AZXN99 | فرشاة مساج لفروة الرأس مع خزان لتوزيع الزيت 2 في 1 | beauty | 1 of 9 |
| 2 | 22585 | IQ040501PROT99 | كريم فرد الشعر بالبروتين، عبوتان لشعر أنعم وأسهل في التمشيط | beauty | 2 of 5 |
| 3 | 10708 | IQ050101FLAS99 | فلاش LED لاسلكي للسيارة مع جهاز تحكم عن بعد | car | 2 of 5 |
| 4 | 9181 | IQ050301ASTR99 | مصباح رائد الفضاء بإسقاط ضوئي مع جهاز تحكم عن بعد | home | 1 of 5 |
| 5 | 10133 | IQ030402WSSN99 | رأس حنفية بحساس يفتح الماء ويغلقه تلقائيًا دون لمس | home | 3 of 9 |
| 6 | 10350 | IQ030101MOPP99 | ممسحة مسطحة مع دلو بجزأين وقطعتي مايكروفايبر للتبديل | home | 2 of 4 |
| 7 | 14670 | IQ030303ROHM99 | مكنسة روبوت تكنس وتمسح الأرضيات بهدوء | home | 2 of 8 |
| 8 | 22931 | IQ030501WASH99 | غسالة محمولة قابلة للطي مع مقشرة وقطاعة فولاذية 3 في 1 | home | 5 of 5 |
| 9 | 10497 | IQ050301RASH99 | رشاش فقاعات كهربائي مع سائل فقاعات وبطارية قابلة للشحن | kids | 3 of 6 |
| 10 | 20269 | IQ050301TRAB99 | ترامبولين قابل للطي مع مقبض توازن للأطفال | kids | 5 of 12 |
| 11 | 11625 | IQ030403LUNC99 | علبة غداء كهربائية تسخّن الطعام بسعة 1.05 لتر | kitchen | 2 of 6 |
| 12 | 12002 | IQ030401HGLK99 | جهاز غلق الأكياس لحفظ الطعام مع 10 أكياس | kitchen | 4 of 5 |
| 13 | 19069 | IQ030401ROPM99 | محضرة الطعام المتكاملة 10 في 1 بقوة 1500 واط | kitchen | 6 of 13 |
| 14 | 20613 | IQ030501MOJJ99 | محضّرة خضروات كهربائية 5 أقراص مع فلتر ماء للحنفية | kitchen | 8 of 10 |
| 15 | 20676 | IQ030401KJHL99 | قدر كهربائي مزدوج 450 واط من DENX لطهي وجبتين معًا | kitchen | 2 of 9 |
| 16 | 11032 | IQ030104KAZA99 | خزانة أحذية وحامل 3 في 1 لتنظيم الأحذية والملابس | organize | 2 of 3 |
| 17 | 13630 | IQ030106MONZ99 | منظم ملابس زاوية بهيكل معدني مقاوم للصدأ ورفوف خشبية | organize | 1 of 4 |
| 18 | 19767 | IQ030403KMNT99 | خزانة ملابس وأحذية بلاستيكية قابلة للفك والتركيب بمساحة تعليق | organize | 2 of 5 |
| 19 | 22206 | IQ030501SKLJ99 | رف فوق حوض المطبخ مع المنظف الرغوي 500 مل هدية | organize | 2 of 6 |
| 20 | 14730 | IQ040107WCKI99 | أداة تنفّس للنوم توسّع فتحة الأنف وتقلل الشخير | wellness | 1 of 11 |
| 21 | 17621 | IQ040108OOII99 | مدلك الرقبة والكتف على شكل يد بحرارة لاسلكي | wellness | 1 of 7 |
| 22 | 10219 | IQ030101SHFT99 | شفاط هواء متنقل قابل للشحن بسرعتين وفلتر قابل للفصل | home | 0 of 1 |
