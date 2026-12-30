// Which products get a quantity price (owner, 26 Dec 2026): decided by product type, from the title's first words.
// The titles are real ones from the stores' public catalogues (scripts/local-shop/fixtures).
import {readFileSync,readdirSync} from "node:fs";
import {describe,expect,it} from "vitest";
import {ONE_PER_HOME_PATTERN,SEVERAL_MAX_SINGLE,SEVERAL_PATTERN,boughtInSeveral,quantityType} from "../../supabase/functions/_shared/pricing/quantity-type";

const SEVERAL=[
 "شامبو صبغة الشعر الأسود الطبيعي مع مشط للتوزيع","بلسم ميلي بإكليل الجبل والنعناع لتنعيم الشعر 355 مل","كريم اليدين بالكولاجين من سادوير لترطيب اليدين الجافة",
 "الكريم الأفغاني للشعر بزيوت السمسم والزيتون والقرنفل - 150 ج","سيروم الحلزون Cosrx بتركيز 96% بحجم 100 مل","غسول كير كول للمناطق الحساسة بعطر العنبر 215 مل",
 "بخاخ تنظيف المكيف 500 مل للبيت والسيارة","بخاخ تعتيم الزجاج 425 مل يمنح النوافذ مظهر الزجاج المصنفر","قطرات معطر الفم EELHOE بنكهة النعناع سعة 30 مل",
 "معجون تلميع الأواني لإزالة البقع والحروق والصدأ","مزيل خدوش السيارات السطحية 100 غرام","مجدد بلاستيك السيارة يعيد اللون الغامق واللمعة 100 مل",
 "بودرة الفحم لتنظيف الأسنان من البقع السطحية","طمي نيلي جاف من دندرة لقناع الوجه والجسم","شريط ألومنيوم لاصق مقاوم للماء لسد التسريبات بطول 10 أمتار",
 "شريط لاصق شفاف ذو وجهين بتصميم شبكي 12 مم × 2 متر","أكياس ألمنيوم بسحاب لحفظ الطعام في الفريزر، 24 كيسًا","لفة مناديل مايكروفايبر قابلة للغسل لتنظيف المطبخ والسيارة",
 "ليفة الحمام الأفريقية الطويلة للتقشير وتنظيف الظهر","قلم تحديد اللحية والحواجب باللون الأسود مع فرشاة","شمع بخاخ للسيارة يمنح الطلاء لمعانًا ويطرد الماء",
 "علاقة جدارية شفافة بـ8 خطافات فضية للمطبخ والحمام","علاقة مناشف بخطافات تُثبّت دون حفر بطول 30 سم","منظم جداري لاصق بثلاثة جيوب لتنظيم الأغراض",
 "منظم أسلاك لاصق للمكتب والجدار، 3 قطع","4 مشابك لتثبيت ملاءة السرير مع شرائط مرنة","مشابك لتثبيت شرشف السرير على زوايا المرتبة، 4 قطع",
 "مصباح LED للمفصلة الداخلية للخزانة","مصباح الغروب بعدسة كريستالية ورأس قابل للتوجيه","كشاف يدوي Bright Searchlight بأوضاع إضاءة متعددة",
 "فانوس تخييم LED مع سلسلة أضواء طولها 10 أمتار","قفل باب الثلاجة لحماية الأطفال يُركّب بلاصق دون حفر",
 "مزيل عرق ستيك برائحة الكرز والفستق وزن 83 جرامًا","منظف وملمّع الرخام والأحجار لإزالة البقع"];
const ONE=[
 "مكنسة لاسلكية محمولة 5 في 1 للبيت والسيارة مع فلتر HEPA","مطحنة خلاط شفافة سعة 0.8 لتر","خلاط محمول قابل للشحن Fresh Juice وزجاجة للشرب 2 في 1",
 "جهاز مساج للرقبة والكتفين بالعجن والتدفئة","عربة أطفال 3 في 1 بمظلة وصينية طعام مدمجة","خيمة تخييم أوتوماتيكية رمادية 2 × 1.5 متر مع حقيبة حمل",
 "مقعد سيارة للأطفال حديثي الولادة حتى 13 كجم مع مظلة","كرسي تخييم قابل للطي بمسند للظهر والساقين","غسالة ملابس صغيرة قابلة للطي بمؤقت للسفر والقطع الصغيرة",
 "ماكينة حلاقة كيمي 3208 لاسلكية وقابلة للغسل","مروحة سيارة برأسين وسرعتين تعمل بمنفذ USB","قطاعة خضار كهربائية لاسلكية تعمل بالشحن مع شفرات للفرم",
 "حامل هاتف للسيارة يدور 360 درجة","حامل أكواب للسيارة مع حامل جوال وصينية طعام","فرشاة سشوار 4 في 1 للتنشيف والفرد وإضافة الحجم",
 "فرشاة تمليس وفرد الشعر الكهربائية بتحكم في درجة الحرارة","فرشاة تصفيف الشعر الدوارة بالهواء الساخن وتقنية الأيونات","بخاخ نانو لاسلكي أسود لترطيب البشرة برذاذ بارد",
 "مصباح لاسلكي لتجفيف طلاء الأظافر مع حامل قابل للفصل","مصباح رائد الفضاء بإسقاط ضوئي مع جهاز تحكم عن بعد","كشاف يدوي بشاشة رقمية وباور بانك لشحن الهاتف",
 "لمبة رحلات متعددة الوظائف بحامل ثلاثي وباور بنك 10000 مللي","مبخرة كهربائية للسيارة مع مشغل القرآن الكريم","مبخرة الشعر الإلكترونية برأسين للشعر والمكان",
 "مزيل روائح الثلاجة بتقنية الأوزون يُشحن عبر USB","موزع صابون رغوة تلقائي يعمل دون لمس بسعة 270 مل","فرشاة تنظيف بخزان صابون مدمج",
 "قلم لحام يعمل بالغاز للمعادن والبلاستيك والإلكترونيات","رف زاوية للحمام بـ 4 رفوف لترتيب أغراض الاستحمام","منظم ملابس زاوية بهيكل معدني مقاوم للصدأ ورفوف خشبية",
 "ممسحة أرضيات قابلة للطي 50 سم بمقبض يدور 360 درجة","غطاء مقود السيارة بمظهر الكاربون من قطعتين","طقم أدوات من 108 قطع مع مثقاب لاسلكي وحقيبة",
 "شواية جريل كهربائية DSP بقوة 2000 واط","كوب سيراميك أخضر مع قاعدة تدفئة USB وملعقة","كاميرا داشكام للسيارة بـ3 كاميرات أمامية وخلفية وداخلية","ثلاجة سيارة محمولة 7.5 لتر للتبريد والتسخين على 12 فولت"];

describe("quantity prices are decided by product type",()=>{
 it("consumables, small organisers, lights and small gifts get 2 and 3 pieces",()=>{
  expect(SEVERAL.length).toBeGreaterThanOrEqual(25);
  for(const t of SEVERAL)expect([t,quantityType("sa",t,5900)]).toEqual([t,"several"]);
 });
 it("a one-per-home product is sold as single pieces, whatever its first word",()=>{
  expect(ONE.length).toBeGreaterThanOrEqual(25);
  for(const t of ONE)expect([t,quantityType("sa",t,5900)]).toEqual([t,"one_per_home"]);
 });
 it("a device word wins over the first word: a wireless sprayer is an appliance, a can of spray runs out",()=>{
  expect(quantityType("sa","بخاخ نانو لاسلكي أسود لترطيب البشرة برذاذ بارد",5900)).toBe("one_per_home");
  expect(quantityType("sa","بخاخ تنظيف المكيف 500 مل للبيت والسيارة",5900)).toBe("several");
  // With «ال», and joined to «و» / «ب» / «ل».
  expect(quantityType("sa","فرشاة فرد الشعر الكهربائية",5900)).toBe("one_per_home");
  expect(quantityType("sa","كشاف تخييم بالطاقة الشمسية مع مروحة وشحن للهاتف",5900)).toBe("one_per_home");
 });
 it("reads the type behind a count, «طقم» / «مجموعة» and «ال»",()=>{
  for(const t of ["4 مشابك لتثبيت ملاءة السرير","طقم مناشف قطنية من 3 قطع","مجموعة شموع معطرة","الكريم الأفغاني للشعر","لفة مناديل مايكروفايبر","عبوتان بخاخ تنظيف"])expect([t,boughtInSeveral("sa",t,4900)]).toEqual([t,true]);
  // The type must be among the first words: a word further in does not make a vacuum a consumable.
  expect(boughtInSeveral("sa","مكنسة يدوية للسيارة والبيت مع فلتر وكيس",4900)).toBe(false);
  expect(boughtInSeveral("sa","",4900)).toBe(false);
 });
 it("not above about US$25 a piece, in each store's own money",()=>{
  expect(SEVERAL_MAX_SINGLE).toEqual({sa:9900,ae:9900,om:9900,eg:119900,iq:33000000});
  for(const m of ["sa","ae","om","eg","iq"] as const){
   expect(boughtInSeveral(m,"شامبو للشعر",SEVERAL_MAX_SINGLE[m])).toBe(true);expect(boughtInSeveral(m,"شامبو للشعر",SEVERAL_MAX_SINGLE[m]+1)).toBe(false);}
 });
 it("the two patterns are written so that Postgres reads them as well (title ~ pattern)",()=>{
  for(const p of [SEVERAL_PATTERN,ONE_PER_HOME_PATTERN]){
   expect(p).not.toMatch(/\(\?<[=!]|\(\?<\w|\\p\{|\\[bBkuUx]|\(\?[=!]|\[\^?\\[dws]/); // lookbehind, named groups, \p{…}, \b, lookahead: JavaScript only, or read differently
   expect(()=>new RegExp(p)).not.toThrow();expect(p).not.toContain("'");}
  expect(SEVERAL_PATTERN.startsWith("^")).toBe(true);
 });
 it("30 Dec 2026: a machine or a holder that only names what it holds, and larger pieces, are one per home",()=>{
  for(const t of ["مسدس رغوة لغسيل السيارة بضغط الماء","موزع صابون سائل للمطبخ","حامل مناديل ورقية معدني","منظم أحذية بطابقين، 4 قطع لتوفير مساحة الخزانة","جهاز تعقيم فرشاة الأسنان","شاحن سيارة سريع بمنفذين","عربة منظم بعجلات للمطبخ"])expect([t,quantityType("sa",t,5900)]).toEqual([t,"one_per_home"]);
  for(const t of ["أكياس شواء للفرن والميكروويف 18 كيسًا مقاس كبير مع أربطة","شرائط لاصقة لإصلاح السجاد","ورق قلاية هوائية 100 قطعة"])expect([t,quantityType("sa",t,5900)]).toEqual([t,"several"]);
 });
 it("the database reads the same words and the same limits, at the one place every card, page and order asks",()=>{
  const sql=readFileSync("supabase/migrations/"+readdirSync("supabase/migrations").filter(f=>readFileSync("supabase/migrations/"+f,"utf8").includes("function public.bought_in_several(")).sort().at(-1)!,"utf8");
  expect(sql).toContain(`p_title ~ $p$${SEVERAL_PATTERN}$p$`);expect(sql).toContain(`p_title !~ $p$${ONE_PER_HOME_PATTERN}$p$`);
  for(const [c,n] of Object.entries(SEVERAL_MAX_SINGLE))expect(sql).toContain(`when '${c}' then ${n}`);
 });
});
