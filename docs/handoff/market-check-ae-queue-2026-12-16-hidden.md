# UAE market-check queue: products hidden for their picture (16 Dec 2026)

Session 17 re-judged the UAE products hidden for their picture under the owner's picture rule of 15 Dec 2026. Under the
owner's rule of 16 Dec, a product goes back on sale only with a market verdict on file. None of these 27 has one, so
they wait here for Duet. They were published before (pages exist), so a pass lets the session bring them back after a
full-size picture look, with no new page.

**Rule** (owner, 14 and 15 Dec 2026): a product fails if our lowest possible door price (Taager's minimum selling price
+ the store's delivery fee, AED 19) is more than 1.15 x (cheapest identical item at a real shop + its delivery).
Shops: Noon UAE (and Amazon.ae as a second look). If the only cheaper identical Noon listing is Sourced Globally, compare with the cheapest one that ships
from inside the country. Identical means the same brand and model, or for generic items the same moulding, parts, count
and size judged from the pictures. Souq Waffar, other Taager sellers and dropship sellers are not a market check. Write
no Taager price into the verdict file. Names, SKUs and Taager's prices: `taager_catalog` (market `ae`) or
`brain_listings` (store `ae`), read-only. Also drop anything never sold (CLAUDE.md, section 3) and say why.

Answer in `docs/handoff/market-check-verdicts-ae-<date>.md`: one line per Taager id, `pass`, `pass (no identical item)`,
`fail <shop> <price> <link>`, `drop <reason>` or `unchecked`. Picture-ready rows first.

**Picture column** (`scripts/picture-check.py`, 16 Dec, on every Taager photo): `n of m` photos pass the automatic check;
0 means the product stays hidden even after a pass, until Taager adds a photo that passes.

| # | Taager id | SKU | Product | Section | Picture |
|---|---|---|---|---|---|
| 1 | 6257 | UA03030300FWM | غسالة ملابس صغيرة قابلة للطي بمؤقت للسفر والقطع الصغيرة | appliances | 2 of 4 |
| 2 | 6413 | UA030101CMLR99 | جهاز تنظيف المراتب والأرائك لإزالة الوبر والشعر | appliances | 2 of 3 |
| 3 | 21723 | UA030401AX0099 | مكواة بخار للسفر بمقبض قابل للطي ولوحة تيتانيوم | appliances | 4 of 7 |
| 4 | 5844 | UA040104TS0099 | فرشاة كهربائية 2 في 1 لفك تشابك الشعر وفرده بالحرارة | beauty | 1 of 4 |
| 5 | 11868 | UA040301PX0099 | ماسك الوجه بالشاي الأخضر على شكل عصا لتنظيف البشرة | beauty | 1 of 5 |
| 6 | 22826 | 04NA0006 | بخاخ نانو لاسلكي أسود لترطيب البشرة برذاذ بارد | beauty | 2 of 4 |
| 7 | 22829 | UA040301EHBK99 | قلم ظلال عيون هيرورانج 4 درجات في قلم واحد | beauty | 1 of 4 |
| 8 | 8443 | UA030303MBMN99 | ناموسية سرير قابلة للطي تُفتح في ثوانٍ | home | 1 of 4 |
| 9 | 10436 | UA010403PROJ99 | بروجيكتور محمول بدقة 720 بكسل وبلوتوث وسماعات ستيريو | home | 2 of 5 |
| 10 | 11156 | UA050301OT0099 | حوض سباحة عائلي كبير قابل للنفخ بحجم 2.6 متر | home | 5 of 8 |
| 11 | 22760 | UA050103KITT99 | طقم تصوير للسفر 3 في 1 مع إضاءة وميكروفون وحامل | home | 1 of 3 |
| 12 | 22815 | 01WCMG02 | شاحن لاسلكي مغناطيسي 3 في 1 أبيض بقدرة 25 واط | home | 2 of 4 |
| 13 | 17317 | UA040110NT0000 | قصافة أظافر كهربائية للأطفال بسرعتين وإضاءة LED | kids | 5 of 8 |
| 14 | 5578 | UA030401UMXE99 | خلاط عصير محمول بكوب 380 مل يعمل ببطارية | kitchen | 3 of 5 |
| 15 | 6683 | UA0304011PRCB99 | عصارة محمولة 350 مل بشحن لاسلكي لعصائر طازجة أينما كنت | kitchen | 5 of 8 |
| 16 | 12477 | UA030501UE0099 | رأس صنبور مطبخ يدور 360 درجة، قطعتان لغسل أسهل | kitchen | 1 of 2 |
| 17 | 16196 | UA030401IP1099 | محضرة سلطة كهربائية 5 في 1 بقوة 200 واط للتقطيع والبشر | kitchen | 1 of 5 |
| 18 | 22828 | UA030401LUTS99 | علبة غداء كهربائية 200 واط بـ 3 أوعية ستانلس ستيل | kitchen | 3 of 4 |
| 19 | 16016 | UA030303FORS99 | حامل فرش أسنان مع معقّم بالأشعة فوق البنفسجية يُثبّت دون حفر | organize | 1 of 5 |
| 20 | 6907 | UA050202ELDHPD | دواسة تمارين قابلة للطي بشاشة LCD ومقاومة قابلة للتعديل | wellness | 1 of 5 |
| 21 | 11857 | UA030108PY0099CONS | وسادة رقبة قطنية بدعم مريح للرقبة والعمود الفقري | wellness | 3 of 7 |
| 22 | 15140 | UA030401TI0099 | مجفف ملابس كهربائي قابل للطي بمؤقت للشقق والسفر | appliances | 0 of 8 |
| 23 | 11268 | UA040501CM0099 | عبوتان من ماسك الشعر بالكولاجين من كارسيل للترطيب واللمعان | beauty | 0 of 5 |
| 24 | 13596 | UA050301ASAM99 | لعبة أعواد وكرات مغناطيسية لبناء الأشكال للأطفال | kids | 0 of 5 |
| 25 | 6460 | UA030101MC0099 | قطاعة خضروات مندولين بـ 8 سماكات مع شفرة إضافية | kitchen | 0 of 4 |
| 26 | 18615 | UA030401ATTK99 | قطاعة خضار لاسلكية تعمل بالشحن مع 4 شفرات للتقطيع والبشر | kitchen | 0 of 7 |
| 27 | 19901 | UA030401ASAR99 | عصارة فواكه وخضروات كهربائية بالطرد المركزي 800 واط | kitchen | 0 of 2 |
