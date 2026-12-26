// Yawmiyati shopping helper: finding products (26 Dec 2026). Shared by the browser's free answers and the paid path's
// shortlist, so both choose from the same products. Pure functions, no I/O, no customer words (matching words only).
//
// What changed, measured on each store's real titles (src/test/helper-eval.ts):
//   - a need said in the country's own words («ابي شي ينظف الكنب», «عايز حاجة للناموس») is answered by the kinds of
//     product that do that job, never by a whole section;
//   - a named product is its MAIN product first (the title starts with it); an accessory for it (paper for the air
//     fryer, a stand for the phone) is not the product;
//   - a gift is chosen for the person, the age and the budget, from kinds that suit them, and never a product marked
//     "not featured"; when the person or a child's age is missing the caller is told what to ask;
//   - nothing suitable is an empty list. A wrong product is never better than none.

export type FinderProduct = {
  slug: string; title: string; price_minor: number; category: string | null;
  offer?: boolean; is_bundle?: boolean; is_new?: boolean;
  /** Sold normally, never promoted: never a gift, an offer or a "top pick". */
  not_featured?: boolean;
};
export type Found<P extends FinderProduct = FinderProduct> = {
  products: P[];
  /** How the list was chosen. "none": nothing suitable. */
  how: "named" | "need" | "gift" | "section" | "budget" | "none";
  /** A gift question that lacks the person, or a child's age: ask this, show nothing. */
  ask?: "gift_person" | "gift_age";
  cheapestFirst?: boolean;
  max_minor?: number;
};

const AR_DIGITS = /[٠-٩۰-۹]/g;
const digits = (s: string) => s.replace(AR_DIGITS, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d) >= 0 ? "٠١٢٣٤٥٦٧٨٩".indexOf(d) : "۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
/** One spelling for matching: أ/إ/آ → ا, ة → ه, ى → ي, ئ → ي, ؤ → و, no diacritics, Western digits, lower case. */
export function fold(text: string): string {
  return digits(text).normalize("NFKC").toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();
}

// ---- budget ---------------------------------------------------------------------------------------------------------
/** "أقل من 200", "تحت ١٥٠ ريال", "لحد 300", "بين 100 و 200", "بـ 50 ريال", "25 الف" -> price bounds in minor units. */
export function parseBudget(question: string, minorDigits: number): { max_minor?: number; min_minor?: number } {
  // Light normalisation only: decimals must survive ("4.5 ريال").
  const q = digits(question).toLowerCase().replace(/[ً-ٰٟـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " "), unit = 10 ** minorDigits;
  // A number of years, months, pieces, litres or watts is not an amount of money («أقل من 3 سنوات»).
  const num = "(\\d{1,7}(?:[.,]\\d{1,3})?)(?!\\d)(?!\\s*(?:سنوات|سنين|سنه|عام|اعوام|شهر|شهور|اشهر|قطع|قطعه|حبات|لتر|واط|سم|متر|كيلو|انش|بوصه|في 1))(\\s*(?:الف|الاف|k)(?![\\p{L}]))?";
  const toMinor = (s: string, thousand?: string) => Math.round(Number(s.replace(",", ".")) * (thousand ? 1000 : 1) * unit);
  const range = new RegExp("(?:بين|من)\\s*" + num + "\\s*(?:و|الى|ل|-)\\s*" + num, "u").exec(q);
  if (range) { const a = toMinor(range[1]!, range[2] ?? range[4]), b = toMinor(range[3]!, range[4]); return { min_minor: Math.min(a, b), max_minor: Math.max(a, b) }; }
  const max = new RegExp("(?:اقل من|ارخص من|تحت|لحد|لين|ما تعبر|ما يعبر|ما تتعدى|ما تتعدي|تتعدى|تتعدي|ما توصل|لغايه|ما يتجاوز|ما تتجاوز|مايزيد عن|ما يزيد عن|ما يزيد على|ما تزيد عن|ما تزيد على|لا تزيد عن|لا يزيد عن|ما يطلع عن|باقل من|بحدود|في حدود|حدود|ميزانيتي|ميزانيه|ميزانيتنا|ما يعدي|ميعديش|مش اكتر من|مو اكثر من|لا يتجاوز|مايتعدى|ما يتعدى|اقصى شي|بسعر|under|below|max)\\s*(?:ال)?" + num, "u").exec(q);
  if (max) return { max_minor: toMinor(max[1]!, max[2]) };
  const min = new RegExp("(?:اكثر من|اكتر من|فوق|اغلى من|over|above)\\s*" + num, "u").exec(q);
  if (min) return { min_minor: toMinor(min[1]!, min[2]) };
  // «هدية بـ 100 ريال», «شي ب 5000 دينار»: an amount with the currency after «بـ» is what she wants to spend at most.
  const about = new RegExp("(?:^|\\s)ب\\s*" + num.replace("(\\s*(?:الف|الاف|k)(?![\\p{L}]))?", "(\\s*(?:الف|الاف|k)(?![\\p{L}]))") + "|(?:^|\\s)ب\\s*" + num + "\\s*(?:ريال|درهم|جنيه|دينار|ر\\.?س|د\\.?ا|ج\\.?م|د\\.?ع|sar|aed|egp|iqd|omr)", "u").exec(q);
  return about ? { max_minor: about[1] ? toMinor(about[1]!, about[2]) : toMinor(about[3]!, about[4]) } : {};
}

// ---- words ----------------------------------------------------------------------------------------------------------
// Words that name no product: how a shopper asks in the five countries, fillers, and words of praise.
const STOP = new Set(("في من على عن الى مع هل ما لو او اي شي شيء شيءا حاجه حاجات ابي ابغى ابغي ابا اريد عايزه عاوزه محتاجه عايز عاوز محتاج احتاج اقترح رشح انصحني سمحت سمحتوا عندكم عندكو عندكوا عندك لديكم "
  + "منتج منتجات هديه هدايا سعر سعره سعرها بكم بكام كم اقل تحت لحد ريال ريالات درهم دراهم جنيه دينار الف ممكن سمحتي اقترحي رشحي انصحيني افضل احسن ارخص الارخص اغلى شنو ايش وش ايه شو هيش هذا هذه ده دي لي لها له "
  + "اكو ماكو اكوا فيه فيها يوجد موجود موجوده متوفر متوفره متاح ودي بدي بغيت ابغا نبي نبغى دور ادور بدور ابحث الي اللي يكون تكون زين زينه حلو حلوه كويس كويسه خوش قوي قويه ممتاز ممتازه جيد جيده عملي عمليه "
  + "مره وايد واجد هوايه كثير كتير جدا اوي شوي شويه يعني بس طيب تمام لو يا اخي اخوي حق مال بتاع بتاعت حقت يساعدني يساعد اساعد على يصلح تصلح ينفع تنفع مناسب مناسبه رخيص رخيصه غالي نوع نوعيه ماركه "
  + "عليه عليها به بها انا انت احنا نحن عشان علشان لان حتى كذا هيك كده جديد جديده صغير صغيره كبير كبيره سريع سريعه بسرعه بسهوله سهل سهله مثل زي نفس واحد واحده وحده شغله غرض اغراض مستلزمات لوازم "
  + "يشتغل تشتغل يعمل تعبر يعبر تنفع ينفع يصلح تصلح ترجع يرجع حق مال مالت بالذات بس فقط هي هو هم رايك الام لالام للالام الم وجع اوجاع منها منه منهم منهن فيهم غيرهم غيرهن دول هذول ذولا هذي هاي عدكم عدكو مفيش مافي مافيه مو مش غير غيرها غيره ثاني ثانيه تاني تانيه اخرى اخر كمان بعد زياده المزيد خيارات اختيارات مثلها زيها اشتري اشتريه اطلب اخذ اخذه اجيب اشوف شوف ورني وريني اعرض هات جيب وين فين اين كيف شلون ازاي متى لما the for and a an i need want looking some any best cheap cheapest good").split(" "));
const SOFT = new Set("قدمين قدم اقدام رقبه ظهر كتف كتفين ركبه ساق ساقين جسم كهربايي كهرباييه لاسلكي لاسلكيه محمول محموله يدوي يدويه ذكي ذكيه قابل للشحن شحن منزلي منزليه البيت للبيت بيت اصلي اصليه".split(" "));
// What a shopper says -> the words our titles use (folded). The first word of a list is only its key.
const SYNONYMS: readonly (readonly string[])[] = [
  ["جوال", "هاتف", "جوال", "موبايل"], ["موبايل", "هاتف", "جوال", "موبايل"], ["تلفون", "هاتف", "جوال", "موبايل"], ["تليفون", "هاتف", "جوال", "موبايل"], ["هاتف", "هاتف", "جوال", "موبايل"],
  ["كفر", "جراب", "كفر"], ["جراب", "جراب", "كفر"], ["كفرات", "اطارات"], ["تاير", "اطارات"], ["تواير", "اطارات"], ["كاوتش", "اطارات"],
  ["استشوار", "مجفف شعر"], ["سشوار", "مجفف شعر", "سشوار"], ["سيشوار", "مجفف شعر", "سشوار"],
  ["دولاب", "خزانه"], ["كبت", "خزانه"], ["كنتور", "خزانه"], ["كبتات", "خزانه"],
  ["مخده", "وساده"], ["مخدات", "وساده"], ["مخدة", "وساده"],
  ["شنطه", "حقيبه", "حقايب"], ["شنط", "حقيبه", "حقايب"], ["جنطه", "حقيبه", "حقايب"], ["جنط", "حقيبه", "حقايب"], ["حقيبه", "حقيبه", "حقايب"],
  ["كنب", "اريكه", "ارايك", "كنب"], ["كنبه", "اريكه", "ارايك", "كنب"], ["قنفه", "اريكه", "ارايك", "كنب"], ["صوفا", "اريكه", "ارايك", "كنب"], ["انتريه", "اريكه", "ارايك"],
  ["ميز", "طاوله"], ["ترابيزه", "طاوله"], ["تربيزه", "طاوله"], ["طربيزه", "طاوله"],
  ["جدر", "قدر"], ["حله", "قدر"], ["طنجره", "قدر", "طنجره"], ["حلل", "قدر"], ["قدور", "قدر"],
  ["بوتاجاز", "موقد", "بوتجاز", "طباخ"], ["بوتجاز", "موقد", "بوتجاز", "طباخ"], ["طباخ", "موقد", "طباخ", "بوتجاز"], ["غاز", "موقد", "غاز"],
  ["اوتي", "مكواه"], ["مكوه", "مكواه"], ["كوايه", "مكواه"],
  ["فراير", "قلايه"], ["اير", "هواييه"], ["ايرفراير", "قلايه"],
  ["لمبه", "مصباح", "لمبه"], ["لمبات", "مصباح", "لمبه"], ["اباجوره", "مصباح", "اباجوره"], ["ابجوره", "مصباح", "اباجوره"], ["تريا", "مصباح"],
  ["دفايه", "مدفاه", "دفايه"], ["صوبه", "مدفاه", "دفايه"], ["دفايات", "مدفاه", "دفايه"], ["مدفاه", "مدفاه", "دفايه"],
  ["سبيكر", "مكبر صوت", "سماعه"], ["سماعات", "سماعه", "سماعات"], ["هيدفون", "سماعه"], ["ايربودز", "سماعات", "سماعه"],
  ["مروحه", "مروحه"], ["مراوح", "مروحه"], ["بنكه", "مروحه"], ["مهفه", "مروحه"],
  ["مكيف", "مكيف", "مبرد"], ["كولر", "مبرد", "مكيف"], ["مبرده", "مبرد", "مبرده"],
  ["خلاطه", "خلاط"], ["خلاطات", "خلاط"], ["ماطور", "مضخه", "ماطور"], ["دينمو", "مضخه"],
  ["سيكل", "دراجه"], ["بسكليت", "دراجه"], ["عجله", "دراجه"], ["بايسكل", "دراجه"], ["دباب", "دراجه"],
  ["العاب", "لعبه", "العاب"], ["لعب", "لعبه", "العاب"], ["لعبه", "لعبه", "العاب"],
  ["شنيور", "مثقاب", "دريل"], ["دريل", "مثقاب", "دريل"], ["درل", "مثقاب", "دريل"], ["هيلتي", "مثقاب", "مطرقه"],
  ["مفكات", "مفك"], ["عده", "عده", "ادوات"], ["زراديه", "كماشه", "زراديه"],
  ["ترمس", "ترمس", "حافظه"], ["تيرموس", "ترمس"], ["دله", "دله", "ابريق"],
  ["كاتل", "غلايه"], ["كتلي", "غلايه"], ["كيتل", "غلايه"], ["براد", "غلايه", "ابريق"],
  ["فريزر", "ثلاجه"], ["براد", "ثلاجه"], ["ميكرويف", "ميكروويف"], ["مايكرويف", "ميكروويف"], ["مايكروويف", "ميكروويف"],
  ["مرايه", "مراه"], ["مرايا", "مراه"], ["مرايات", "مراه"],
  ["فرشه", "فرشاه"], ["فرش", "فرشاه"], ["مشاط", "مشط"],
  ["باور", "باور", "بنك طاقه"], ["بطاريه", "بطاريه", "باور"],
  ["كشافات", "كشاف"], ["تورش", "كشاف"], ["لايت", "كشاف", "مصباح"], ["بيل", "كشاف"],
  ["خيام", "خيمه"], ["كراسي", "كرسي"], ["كرسي", "كرسي"], ["طاولات", "طاوله"], ["سجاد", "سجاده"], ["زوليه", "سجاده"], ["موكيت", "سجاده"],
  ["مكانس", "مكنسه"], ["مكنسه", "مكنسه"], ["هوفر", "مكنسه"], ["ممسحه", "ممسحه", "مساحه"], ["مسّاحه", "ممسحه", "مساحه"], ["شرشوبه", "ممسحه", "مساحه"], ["مساحه", "ممسحه", "مساحه"],
  ["غساله", "غساله"], ["عصاره", "عصاره"], ["عصارات", "عصاره"], ["مفرمه", "مفرمه", "فرامه"], ["كبه", "مفرمه"], ["قطاعه", "قطاعه", "مقطع"],
  ["مساج", "مساج", "تدليك", "مدلك"], ["تدليك", "مساج", "تدليك", "مدلك"], ["مدلك", "مساج", "تدليك", "مدلك"],
  ["ساعه", "ساعه"], ["ساعات", "ساعه"], ["عطر", "عطر"], ["عطور", "عطر"], ["بخور", "مبخره", "بخور"], ["مبخر", "مبخره"],
  ["ناموس", "ناموس", "بعوض"], ["بعوض", "ناموس", "بعوض"], ["شاحن", "شاحن"], ["شواحن", "شاحن"], ["وصله", "وصله", "مشترك", "توصيله"], ["توصيله", "مشترك", "وصله", "موصله"],
  ["بروجكتر", "بروجيكتور", "بروجكتور", "بروجكتر"], ["بروجكتور", "بروجيكتور", "بروجكتور", "بروجكتر"], ["بروجيكتور", "بروجيكتور", "بروجكتور", "بروجكتر"],
  ["كاميرات", "كاميرا"], ["ثلاجات", "ثلاجه"], ["شوايات", "شوايه"], ["جريل", "شوايه", "جريل"], ["منقل", "شوايه"], ["باربكيو", "شوايه"],
  ["كوفي", "قهوه"], ["كافي", "قهوه"], ["اسبرسو", "اسبريسو"], ["مكينه", "ماكينه"], ["مكينة", "ماكينه"], ["مكاين", "ماكينه"],
  ["سكوتر", "سكوتر"], ["عربيه", "عربه", "سياره"], ["عربانه", "عربه"], ["عرباية", "عربه"],
  ["ستاند", "حامل"], ["استاند", "حامل"], ["مسكه", "حامل", "مقبض"], ["هولدر", "حامل"],
  ["منظمات", "منظم"], ["ارفف", "رف"], ["رفوف", "رف"], ["شماعه", "علاقه", "شماعه", "حامل ملابس"], ["شماعات", "علاقه", "شماعه", "علاقات"], ["علاقات", "علاقه", "علاقات"],
  ["جزم", "احذيه"], ["جزمه", "احذيه"], ["كنادر", "احذيه"], ["قنادر", "احذيه"], ["حذاء", "احذيه"], ["نعال", "احذيه"],
  ["هدوم", "ملابس"], ["لبس", "ملابس"], ["غسيل", "غسيل", "ملابس"],
];
const synonymIndex = new Map<string, readonly string[]>();
for (const [key, ...to] of SYNONYMS) synonymIndex.set(key!, [...new Set([...(synonymIndex.get(key!) ?? []), ...to])]);
const strip = (w: string) => w.replace(/^(?:وال|بال|فال|كال|لل|ال)(?=\p{L}{3,})/u, "");
/** The meaningful words of a question, without one leading «ال/لل/بال/وال», budget amounts and asking words. */
export function terms(question: string): string[] {
  const out: string[] = [];
  for (const raw of fold(question).split(" ")) {
    if (raw.length < 2 || /^\d/.test(raw)) continue;
    const w = strip(raw), bare = w.replace(/^[وف](?=\p{L}{3,})/u, "");
    if (STOP.has(raw) || STOP.has(w)) continue;
    const cut = w.replace(/^[بل](?=\p{L}{3,})/u, "");
    const word = STOP.has(bare) ? "" : synonymIndex.has(w) ? w : synonymIndex.has(bare) ? bare : synonymIndex.has(cut) ? cut : w;
    if (word && !out.includes(word)) out.push(word);
  }
  return out.slice(0, 8);
}
const same = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && Math.abs(a.length - b.length) <= 2 && (a.startsWith(b) || b.startsWith(a)));

type Indexed = { folded: string; words: string[]; lead: number };
// Words before the product's own name: a count, "set of", "pack of".
const PACK = /^(?:\d+|طقم|مجموعه|عبوه|عبوات|عبوتان|قطعتان|قطع|قطعه|زوج|حزمه|من|x\d+)$/;
// A first word that only says "device/machine": the product's name is the word after it.
const GENERIC_LEAD = new Set("جهاز جهازا ماكينه اله صانعه صانع محضره محضر اداه ادوات".split(" "));
// A product named with one of these is a different product with another complement («غطاء سيارة» is not «غطاء جوال»).
const NEEDS_COMPLEMENT = new Set("غساله غطاء جراب كفر حامل جهاز ماكينه كريم بخاخ فرشاه منظم رف كرسي طاوله مكواه مجفف علبه صندوق وساده زيت قلم شريط كيس لوح اداه عصا سله مضخه مسدس حقيبه ساعه موزع شاحن مقعد سرير حوض قناع ميزان خزانه مصباح سياره لعبه عربه".split(" "));
const index = new WeakMap<object, Indexed>();
function indexed(p: FinderProduct): Indexed {
  let hit = index.get(p);
  if (!hit) {
    const folded = fold(p.title), words = folded.split(" ");
    let lead = 0;
    while (lead < words.length - 1 && PACK.test(words[lead]!)) lead++;
    hit = { folded, words, lead };
    index.set(p, hit);
  }
  return hit;
}
/** Where a question word is in a title: "head" (it names the product), "in" (elsewhere), "for" (an accessory for it), or null. */
function place(term: string, t: Indexed): "head" | "in" | "for" | null {
  const targets = synonymIndex.get(term) ?? [term];
  let best: "head" | "in" | "for" | null = null;
  for (const target of targets) {
    const parts = target.split(" ");
    for (let i = t.lead; i < t.words.length; i++) {
      if (!parts.every((part, k) => t.words[i + k] !== undefined && (same(strip(t.words[i + k]!), part) || (i > t.lead && t.words[i + k]!.length >= 5 && /^[بلو]/.test(t.words[i + k]!) && t.words[i + k]!.slice(1) === part)))) continue;
      const headAt = t.lead + (GENERIC_LEAD.has(t.words[t.lead]!) ? 1 : 0);
      if (i === t.lead || i === headAt) return "head";
      const raw = t.words[i]!, before = t.words[i - 1];
      const forIt = raw.startsWith("لل") || (raw.startsWith("ل") && !same(raw, parts[0]!)) || before === "مع" || before === "متوافق";
      best = best === "in" ? "in" : forIt ? "for" : "in";
    }
  }
  return best;
}

// ---- needs ------------------------------------------------------------------------------------------------------------
// A need in the shopper's own words (folded) -> the kinds of product that meet it, as patterns on folded titles.
// [ask, want, avoid?, prefer?]. The first need that the question states wins, so the narrower ones come first.
// A whole word: an optional «و/ف/ب/ل» and «ال/لل» before it, at most three letters after it («ينظفه», «تنظيفها»).
const W = (list: string) => "(?:^| )[وفبل]?(?:ال|لل)?(?:" + list + ")(?:ه|ها|هم|هن|ي|ك|نا|ات|ين|لي|لك|تي|ته)?(?= |$)";
const CLEAN = W("ينظف|تنظف|انظف|نظف|نظافه|تنظيف|ينضف|تنضف|انضف|نضف|تنضيف|يغسل|تغسل|اغسل|غسيل|غسل|يشيل|تشيل|اشيل|يزيل|تزيل|ازيل|ازاله|بقع|بقعه|وسخ|اوساخ|يمسح|امسح|مسح|تلميع|يلمع|تلمع|باهت|المع|تعقيم|اكنس|يكنس|كنس|شفط|يشفط|غبار|تراب|اتربه|وبر");
const TIDY = W("رتب|ارتب|ترتيب|يرتب|نرتب|ترتب|نظم|انظم|تنظيم|ينظم|تخزين|اخزن|يخزن|احفظ|احط|ارص|رص|يرص|اصف|فوضى|كركبه|زحمه|مكركب|ملخبط|لخبطه|مبعثر|حوسه|معفس|خربطه|مخربط");
const KIDS_WORDS = "طفل|طفله|اطفال|ولد|ولدي|بنت|بنتي|عيال|عيالي|اولاد|اولادي|ولادي|جهال|بزران|بزر|صغار|صغير|بيبي|ابني|ابنتي|العيال|الجهال|يهال|زعاطيط|جاهل";
const KIDS = W(KIDS_WORDS);
const SOFA = W("كنب|كنبه|قنفه|قنفات|صوفا|اريكه|ارايك|انتريه|سجاد|سجاده|موكيت|زوليه|زوالي|مفروشات|مراتب|مرتبه|فرشه|ستاير|مجلس|جلسه");
const CAR = W("سياره|سيارتي|سيارات|عربيه|عربيتي|موتر|موتري|سيارتنا");
const HAIR = W("شعر|شعري|شعرها");
const both = (a: string, b: string) => a + ".*" + b + "|" + b + ".*" + a;
const NEEDS: readonly (readonly [ask: string, want: string, avoid?: string, prefer?: string, yields?: boolean])[] = [
  [both(W("نشر|انشر|ينشر|تنشيف|تجفيف|اجفف|ينشف|انشف"), W("غسيل|ملابس|هدوم")) + "|" + W("منشر"), "منشر|حبل غسيل|مجفف ملابس"],
  // Teeth, scent, light, water play, leaks, stuffed vine leaves: needs that name no product.
  [W("سنان|اسنان|سناني|اسناني|سنوني"), "اسنان|خيط مايي", "اطفال|لعبه"],
  [W("ريحه|ريحته|روايح|رايحه|يعطر|تعطير|اعطر|معطر|فواحه|بخور|ابخر"), "^فواحه|^مبخره|موزع زيوت عطريه|معطر (?:جو|هواء|غرف)|ناشر عطر|^معطر", "سياره(?!.*بيت)"],
  [W("اضاءه|اناره|نور|انوار|ضوء|لمبه|لمبات|ابجوره|اباجوره"), "^مصباح|^اباجوره|^لمبه|^شريط (?:اضاءه|led)|^اضاءه|^كشاف|^فانوس|بروجكتور (?:نجوم|مجره)|^ضوء", "حشرات|ناموس|مروحه|مراه", undefined, true],
  [W("يسبح|يسبحون|يسبحوا|سباحه|مسبح|بركه|يتسبحون"), "^مسبح|حوض سباحه|عوامه|^بركه|العاب ماييه|رشاش ماء للاطفال", "رضيع|استحمام", undefined, true],
  [W("ينضح|تسريب|تسرب|يسرب|يسرّب|ينقط|تنقط|ناضح|نش|رشح"), "تسرب|تسريب|عازل|شريط الومنيوم|مانع (?:تسرب|للتسرب)|سد الفجوات|لاصق مقاوم", "قهوه|مطر$"],
  [W("محشي|محاشي|دولمه|يبرق") + "|ورق عنب|" + W("الف|لف") + ".*" + W("ورق|عنب"), "لف ورق العنب|لف المحشي|حفار|تقوير|اله لف"],
  // phone case and screen protection: its own kind, so that «كفر جوال» is never answered by another cover
  [both(W("كفر|كفرات|جراب|غطاء|حافظه|سكرين|اسكرينه|لزقه|حمايه"), W("جوال|موبايل|تلفون|تليفون|هاتف|ايفون|سامسونج|iphone|ايباد|تابلت")), "(?:جراب|كفر|غطاء|حافظه|واقي|لاصق) .*(?:هاتف|جوال|موبايل|ايفون|تابلت)"],
  // cleaning
  [both(W("اغسل|يغسل|تغسل|غسيل|غسل|غسلها|اغسلها"), CAR), "مضخه (?:غسيل|رغوه)|مسدس (?:غسيل|رغوه)|غساله سيار|منشفه ميكروفايبر|فرشاه باسفنجه|جهاز السياره|لغسل السياره|لغسيل السيار", "لعبه|اطفال|تحكم"],
  [both(CLEAN, CAR), "مكنسه (?:سياره|يدويه للسياره)|مسدس (?:غسيل|رغوه)|غساله سيار|مضخه (?:غسيل|رغوه)|بخاخ (?:تلميع|ملمع|شمع|نانو|رغوه)|ملمع|واكس|شمع (?:بخاخ|كريستال)|منشفه ميكروفايبر|مزيل خدوش|فرشاه باسفنجه|تنظيف (?:زجاج السياره|رادياتير)|جل تلميع|ماكينه تلميع|مجدد|للبيت والسياره|جهاز السياره", "لعبه|اطفال|تحكم", "سياره|سيارات"],
  [both(CLEAN, SOFA), "^مكنسه|تنظيف (?:المراتب|السجاد|السرير|الاسره|الكنب|بالبخار)|للمراتب|للاقمشه|منظف بخار|ممسحه بخاريه|رغوه تنظيف|مزيل وبر|ازاله البقع", "سياره|^مكواه|روبوت تنظيف الزجاج|راس ممسحه|اسنان|بشره|لمامه", "ارايك|اريكه|سجاد|مراتب|اقمشه|مفارش"],
  [both(CLEAN, W("زجاج|شبابيك|نوافذ|شباك|مرايا|مرايه|قزاز|جام")), "(?:ممسحه|مساحه|روبوت تنظيف|اداه تنظيف|بخاخ).*(?:زجاج|نوافذ)|مساحه وبخاخه"],
  [both(CLEAN, W("حمام|مرحاض|تواليت|مغسله|حوض|بانيو|سيفون|مجاري|مجرى|بالوعه")) + "|" + W("تسليك|مسدود|انسداد|مسدوده"), "مرحاض|تسليك|تنظيف بالبخار|مزيل الصدا|معجون التنظيف|فرشاه تنظيف|سداده حوض|منظف بخار", "استحمام|اطفال|سياره|اسنان|ليفه|^رف|منظم|زجاج"],
  [both(CLEAN, W("مطبخ|دهون|زيوت|فرن|بوتاجاز|طباخ|موقد|مواعين|صحون|اطباق|حله|قدور|جدور")), "مزيل الدهون|تنظيف المطبخ|اسفنج|معجون التنظيف|فرشاه تنظيف بخزان|مناديل تنظيف|مناديل مايكروفايبر|منظف بخار|تنظيف بالبخار|جهاز (?:غسل|شطف)", "سياره|مرحاض"],
  [both(CLEAN, W("ملابس|هدوم|قميص|ثوب|ثياب")), "بقع من الملابس|مزيل وبر|ازاله الوبر|غساله ملابس|غساله صغيره"],
  [both(CLEAN, W("ارض|ارضيه|ارضيات|بلاط|سيراميك|رخام|بيت|منزل|شقه|غرف|صاله")) + "|" + W("اكنس|امسح|كنس|مسح"), "ممسحه|مساحه ارضيات|^مكنسه|فرشاه تنظيف الارضيات|تنظيف بالبخار|منظف بخار", "سياره|راس ممسحه|اوراق|زجاج|لمامه", "ارضيات|ارضيه|روبوت"],
  [W("مكواه|مكوه|اوتي|كوايه") + " (?:ال|لل)?(?:بخار|ملابس|هدوم|بخاريه)", "^مكواه", "شعر"],
  [W("كوي|اكوي|يكوي|كي|كوى|كرمشه|مكرمش") + "|تجاعيد الملابس", "^مكواه|طاوله كي|لوح كي|لفرد الملابس", "شعر"],
  // organising
  [both(TIDY, W("مطبخ|توابل|بهارات|صحون|اطباق|مواعين|مقالي|قدور|حلل|ثلاجه")), "رف (?:تجفيف|توابل|مطبخ|فوق|حوض)|درج بهارات|منظم (?:صحون|اطباق|المقالي|مغناطيسي)|حامل (?:توابل|مطبخ)|عربه (?:مطبخ|تخزين)|خزانه مطبخ|علب .*(?:تخزين|حفظ)|موزع حبوب|صندوق خبز|حافظه (?:طعام|الاعشاب)|خزانه تخزين", "^قدر|(?:^| )طبخ|طهي|ملابس"],
  [both(TIDY, W("جزم|جزمه|احذيه|حذاء|كنادر|قنادر|نعل|شباشب|جوتي|صنادل")), "(?:منظم|رف|خزانه|حامل) .*احذيه|احذيه.*(?:منظم|رف|خزانه)", "مجفف|كريم|تنظيف|منظف"],
  [both(TIDY, W("مكياج|ميك اب|ميكب|تجميل|مستحضرات")), "حقيبه مكياج|منظم (?:مكياج|مستحضرات|تجميل)|حامل فرش|منظم فرش"],
  [both(TIDY, W("حمام")), "رف حمام|منظم حمام|علاقه مناشف|رف زاويه|موزع صابون|حامل فرش"],
  [both(TIDY, W("اسلاك|كابلات|وايرات")), "منظم اسلاك"],
  [both(TIDY, W("ملابس|هدوم|دولاب|خزانه|كبت|كنتور|غرفه|شنط|حقايب|ثياب")), "خزانه (?:ملابس|تخزين|قماشيه|ضيقه)|منظم (?:ملابس|حقايب)|حامل ملابس|علاق|شماعه|درج معلق|سله تخزين|سلتا تخزين|رف (?:تخزين|معلق)|وحده تخزين"],
  [W("ارتب|ترتيب|تنظيم|انظم|تخزين"), "^(?:منظم|رف|خزانه|حامل ملابس|سله تخزين|عربه تخزين|وحده تخزين)", "احذيه.*مجفف"],
  // kitchen
  [W("تقطيع|اقطع|يقطع|تقطع|تقطعلي|فرم|افرم|يفرم|ابشر|تخريط|اخرط|يخرط|تقشير|اقشر|ثرم|يثرم|اثرم|تثرم") + ".*" + W("خضار|خضره|خضروات|بصل|بطاطس|بطاطا|سلطه|فواكه|طماطم|ثوم"), "قطاعه|مفرمه|فرامه|محضره|محضر (?:طعام|خضار)|مبشره|مقشره|قشاره|جهاز تقشير", "ورق|لحوم|لحم(?!.*خضار)", "خضار|خضروات|سلطه"],
  [W("تقطيع|اقطع|يقطع|تقطع|تقطعلي|فرم|افرم|يفرم|ابشر|تخريط|اخرط|يخرط|تقشير|اقشر|ثرم|يثرم|اثرم|تثرم"), "قطاعه|مفرمه|فرامه|محضره|محضر (?:طعام|خضار)|مبشره|مقشره|قشاره|جهاز تقشير", "ورق"],
  [W("عصير|اعصر|يعصر|عصاير|سموذي|كوكتيل|ميلك شيك"), "عصاره|^خلاط", "حنفيه|دش"],
  ["بدون زيت|من غير زيت|بلا زيت|قلي صحي", "^قلايه"],
  [W("اشوي|نشوي|مشاوي|شواء|كباب|مشوي"), "^شوايه|^جريل|شعله فحم|طاوله شواء"],
  [both(W("سخن|اسخن|يسخن|تسخين|احفظ|يحفظ|حافظ|حار|ساخن|سخن|دافي|يبرد"), W("اكل|طعام|اكلي|غدا|غداء|وجبه|وجبتي")), "لوح تسخين|صينيه تسخين|علبه غداء|صندوق غداء|حافظه طعام|حصيره تدفيه"],
  [W("فلتر|تنقيه|تصفيه|انقي|اصفي") + ".*" + W("ماء|مياه|ميه|مي|موي"), "فلتر (?:مياه|حنفيه)|تنقيه"],
  [W("رز|ارز|تمن|عيش") , "طباخ ارز|قدر (?:ضغط|كهربايي)|وعاء (?:ال)?ط(?:بخ|هي)", "ميزان|موزع|علبه", "طباخ ارز", true],
  [W("اطبخ|يطبخ|طبخ|طهي|نطبخ"), "طباخ ارز|قدر (?:ضغط|كهربايي|طبخ|طهي)|طنجره|جهاز (?:طهي|طبخ)|وعاء (?:طهي|الطبخ)|مقلاه|قلايه|محضره"],
  // car
  [W("كفرات|اطار|اطارات|تاير|تواير|كاوتش|بنشر|بنشرت|نفخ|انفخ|ينفخ") + "|عجل السياره|كفر السياره", "منفاخ اطارات|ضاغط هواء|ماطور هواء|دريل اطارات|لاصق اصلاح|منفاخ .*(?:اطار|عجل|سياره)|مضخه هواء .*سياره", "كره|مرتبه|سباحه|عوامه|تنظيف|غبار"],
  [W("بطاريه|اشتراك|تشغيل") + ".*" + CAR + "|" + CAR + ".*(?:ما تشتغل|مش بتدور|ما تدور|بطاريه)", "جامب|تشغيل السياره|شاحن طوارئ|كابل تشغيل|جهاز (?:تشغيل|طوارئ)"],
  [both(W("حر|حراره|شمس|تبريد|يبرد|نار|صيف|تحمى"), CAR), "مظله|واقي شمس|ستاير شمس|مروحه سياره|وساده تهويه|ثلاجه سياره|مقعد تبريد|غطاء الزجاج"],
  [W("اغراض|اكسسوار|اكسسوارات|حاجات|شي|حاجه|مستلزمات|كماليات|لوازم|زينه|اشياء|شنو|ايش|وش|ايه|شو|ماذا|منتجات") + ".*" + CAR, "", "لعبه|اطفال|تحكم"],
  // children
  [both(W("يلعب|يتسلى|يتسلي|تسليه|تسلي|يسلي|اسلي|يلهي|يشغل|الهي|اشغل|لعب|العاب|ينبسط|يتسلون|يتونس|يلعبون"), KIDS), "@toys"],
  [both(W("يتعلم|تعليم|تعليمي|يعلم|حروف|ارقام|يرسم|رسم|تلوين|يذاكر"), KIDS), "تعليم|رسم|سبوره|كتاب|مكعبات|بناء|بيانو|لوحه", "قفل|حاجز"],
  [both(W("رضيع|بيبي|مولود|نونو|رضاعه|ارضاع"), W("اغراض|مستلزمات|حاجات|شي|حاجه|لوازم")), "@baby"],
  [both(W("امان|حمايه|يحمي|احمي|يطيح|يوقع|يحبي|يحبو|درج|سلم|خطر|يفتح|يمنعه|امنعه"), KIDS), "^قفل|قفلان|بوابه|^حاجز|وساده حمايه|^مصد|قفل امان|حمايه (?:زوايا|حواف)", "زيت|رذاذ|سيليكون|فجوات|سياره|موقف"],
  // hair
  [both(W("ازاله|يشيل|اشيل|نتف|زايد"), HAIR) + "|شعر الجسم|ليزر منزلي", "ازاله الشعر|ماكينه ازاله|جهاز ازاله|ipl|خيط|رغوه ازاله|كريم ازاله"],
  [both(W("يفرد|تفرد|افرد|فرد|تمليس|يملس|املس|تنعيم|ينعم|يلمع|تلمع|تلميع|تصفيف|اصفف|تسريح|اسرح|ستريت|سيدها|يسيح|سايح"), HAIR), "(?:فرشاه|مشط|مكواه|جهاز|مصفف|كريم|بخاخ) .*(?:فرد|تمليس|تصفيف)|(?:فرشاه|مشط) .*حراري|^مصفف|مكواه (?:شعر|فرد)|كيراتين|مشطان حراريان", "صبغه|اسنان|لحيه|ملابس|مساج|تدليك|تمويج|تجعيد|شعيرات"],
  [both(W("ينشف|تنشيف|تجفيف|يجفف|اجفف|انشف|سشوار|استشوار"), HAIR), "مجفف شعر|فرشاه (?:تجفيف|هواء|هواييه|سشوار|الهواء)|سشوار"],
  [W("تجعيد|يجعد|كيرلي|تمويج|ويفي|لفلفه|تموج|تمويجات"), "تجعيد|تمويج|مشبك حراري|للتموجات"],
  [both(W("شيب|صبغ|صبغه|اصبغ"), HAIR) + "|" + W("شيب"), "صبغه|صبغ|ملون|تلوين", "اسنان"],
  [both(W("تطويل|يطول|تكثيف|يكثف|ترطيب|جاف|تقصف|هيشان|متقصف|ناشف|عنايه|يغذي|تغذيه"), HAIR), "(?:زيت|شامبو|بلسم|ماسك|سيروم|حمام كريم) .*(?:شعر|مشاط|ارجان|اكليل|كيراتين)|زيت (?:الارجان|المشاط|كيشافار|شعر|الشعر)|ماسك (?:المشاط|شعر)|^بلسم", "صبغه|ازاله"],
  [W("احلق|يحلق|ذقن|دقن|لحيه|لحيتي|تشذيب|اشذب"), "ماكينه (?:حلاقه|تهذيب|تشذيب|تنعيم)|قلم تحديد|مشط قص", "ازاله الشعر"],
  // travel and trips
  [W("رحله|رحلات|كشته|كشتات|بر|تخييم|مخيم|طلعه|طلعات|خرجه|سفاري|نزهه|شاليه|استراحه|كامب|مصيف|شاطي|بحر"), "رحلات|تخييم|^خيمه|كرسي (?:رحلات|تخييم|استرخاء)|طاوله (?:رحلات|تخييم)|^فانوس|موقد (?:غاز|ودفايه)|^شوايه|ثلاجه (?:سياره|صغيره)|ترمس|كيس نوم|اريكه هواييه|مرتبه هواييه|ارجوحه تخييم|مغسله متحركه|للرحلات|والرحلات|والتخييم", "لعب|اطفال", "رحلات|تخييم|خيمه", true],
  ["^(?!.*(?:جنط|شنط|حقيب|حقايب)).*" + W("سفر|مسافر|اسافر|مسافرين|نسافر|طياره|طيران|عمره|حج"), "سفر|للسفر|وساده رقبه|ميزان (?:حقايب|امتعه)|باور ?(?:بنك|بانك)|بنك طاقه|قناع نوم|منظم حقايب", "سفره|مفرش", "سفر", true],
  // insects and pests
  [W("فار|فيران|جرذ|جرذان|جريذي|قوارض"), "فيران|قوارض|مصيده فيران"],
  [W("صراصير|صرصور|صرصار|صراصر|نمل|زواحف|وزغ|برص|بريص"), "صراصير|نمل|زواحف|طارد الفيران والحشرات"],
  [W("حشرات|حشره|ناموس|بعوض|باعوض|ذباب|دبان|ذبان|بق|برغش|هاموش|حرمس|قارص"), "حشرات|ناموس|بعوض|ذباب|صاعق|ناموسيه|مصيده حشرات|قاتل حشرات|مانعه للبعوض", "فيران فقط|مبيد|سرير اطفال|كرسي هزاز|ارجوحه", undefined, true],
  // comfort at home
  [both(W("انقطاع|تنقطع|ينقطع|يقطع|تطفي|يطفي|طفت|قطع|مقطوعه|تقطع|انطفت|تروح|يروح"), W("كهرباء|كهربا|كهرب")), "^كشاف|^فانوس|محطه طاقه|^باور|لمبه (?:تخييم|رحلات)|طاقه شمسيه|شمسي|قابل للشحن", "حشرات|مروحه"],
  ["(?:^| )(?:برد|بردان|البرد|الشتا|الشتاء|شتاء|تدفيه|ادفى|يدفي|تدفي|دفا|دفء)(?: |$)", "^مدفاه|^دفايه|تدفيه|بطانيه (?:حراريه|تدفيه)|^لحاف|مدفاه يد", "مرتبه|حصيره|سياره", undefined, true],
  ["(?:^| )(?:حر|الحر|حران|صيف|الصيف|تبريد|يبرد|تهويه|ابرد)(?: |$)", "^مروحه|^مبرد|^مكيف|^مبرده", "سياره|سقف.*لعبه", undefined, true],
  [W("رياضه|تمارين|تمرين|اتمرن|لياقه|جيم|رشاقه"), "تمارين|تمرين|مقاومه|ملاكمه|بيلات|عجله البطن|دواسه|بدال|ترامبولين لياقه|عقله|لوح اهتزاز", "اطفال", undefined, true],
  [both(W("شاحن|شحن|اشحن|يشحن"), W("جوال|موبايل|تلفون|هاتف")), "^شاحن|^باور|بنك طاقه|كابل شحن|محطه طاقه", "لابتوب|سياره.*لعبه"],
];
const TOYS = "^لعبه|لعبه|سياره (?:تحكم|كهرباييه|سباق|روبوت|دريفت|تارجح|جو)|^دراجه|^سكوتر|مكعبات|رسم|سبوره|خيمه (?:لعب|اطفال)|بيت كور|^روبوت|ديناصور|قطيفه|^دب |جرو|^كلب|فقاعات|ترامبولين|بيانو|درامز|^كره|مسدس ماء|^طايره|^قارب|حصاله|كاميرا اطفال|بناء|طاوله (?:كره|العاب)|مضارب|ملاكمه|جولف|ووكي|عصي مضييه|مايك|ميكروسكوب";
const BABY = "مضخه حليب|عربه اطفال|سرير (?:اطفال|طفل)|حماله|حوض استحمام|كرسي (?:طعام|هزاز)|حقيبه ام|لفافه|مفرش تبديل|شفاط مخاط|قصافه|حافظ حراره|سجاده (?:لعب|العاب)|مقعد سياره";
// Things for looking after a child: useful, but not a present for the child.
const CHILD_CARE = "كرسي طعام|حوض|مضخه|شفاط|^قفل|قفلان|بوابه|حاجز|قصافه|فرشاه اسنان|مقعد تدريب|سلم تدريب|مفرش تبديل|وساده حمايه|حافظ حراره|مقعد سياره|حقيبه ام|حماله|لفافه|عربه اطفال|سرير";
const compiled = NEEDS.map(([ask, want, avoid, prefer, yields]) => ({ yields: yields === true, ask: new RegExp(ask, "u"), want: want === "@toys" ? new RegExp(TOYS, "u") : want === "@baby" ? new RegExp(BABY, "u") : want ? new RegExp(want, "u") : null,
  avoid: avoid ? new RegExp(avoid, "u") : want === "@toys" ? new RegExp(CHILD_CARE, "u") : null, prefer: prefer ? new RegExp(prefer, "u") : null,
  section: want === "@toys" || want === "@baby" ? "kids" : want === "" ? "car" : null }));

// ---- gifts ------------------------------------------------------------------------------------------------------------
const GIFT = /(?:^| )(?:و?هديه|هدايا|هديتي|اهدي|اهديه|اهديها|gift|present)(?: |$)/u;
const PERSON: readonly (readonly [who: "child" | "man" | "woman" | "home", re: RegExp])[] = [
  ["child", new RegExp("(?:^| )(?:ل|لل|ال)?(?:" + KIDS_WORDS + "|حفيدي|حفيدتي|ابن اختي|ابن اخوي|بنت اختي|بنت اخوي|مولود|رضيع|مواليد|نونو)(?: |$)", "u")],
  ["man", /(?:^| )(?:ل|لل|ال)?(?:اب|ابوك|والد|يدي|ربيعي|رفيجي|رفيقي|الحجي|زوجي|جوزي|رجلي|ريلي|بعلي|ابوي|ابويا|والدي|بابا|الوالد|ابي الغالي|اخوي|اخويا|اخي|صديقي|صاحبي|خطيبي|رجل|رجال|رجالي|شاب|مديري|خالي|عمي|جدي|حبيبي|زميلي|ولد عمي)(?: |$)/u],
  ["woman", /(?:^| )(?:ل|لل|ال)?(?:ام|امي|امك|يدتي|جدتي|ستي|تيتا|بيبي الحجيه|الحجيه|ماما|والدتي|الوالده|امها|زوجتي|مرتي|مراتي|حرمتي|مدامتي|اختي|صديقتي|صاحبتي|خطيبتي|حماتي|خالتي|عمتي|جدتي|عروس|عروسه|مره|حرمه|امراه|مراه|سيده|ست|بنت كبيره|حبيبتي|زميلتي|ربه بيت|ربه منزل|مدام)(?: |$)/u],
  ["home", /(?:^| )(?:للبيت|بيت جديد|عرسان|عروسين|زواج|عرس|عايله|عاءله|عاءليه|اهلي|جيران|جاري|منزل جديد|شقه جديده)(?: |$)/u],
];
// Kinds that suit each person, in groups: the list takes the best-ranked of each group in turn, so it is varied.
const GIFTS: Record<"man" | "woman" | "home", readonly string[]> = {
  man: ["^ماكينه حلاقه", "^(?:جهاز|مسدس|وساده) (?:مساج|تدليك)|^مدلك", "^(?:ماكينه|صانعه|محضر) (?:قهوه|اسبريسو)|^مطحنه قهوه", "^حامل (?:هاتف|جوال) .*سياره|^ثلاجه سياره|^مكنسه سياره|^منفاخ اطارات", "^(?:مثقاب|دريل|حقيبه عده|مفك كهربايي|مفكات)", "^(?:سماعه|سماعات|باور|منظار|مكبر صوت)", "^ساعه (?!حايط|منبه|مكتب|اذان)"],
  woman: ["^(?:مجفف شعر|مصفف|مكواه شعر|جهاز تجعيد)|^فرشاه (?:تصفيف|حراريه|هواء|فرد|تجفيف|هواييه)", "^(?:جهاز|وساده|مسدس) (?:مساج|تدليك)|^مدلك", "^(?:فواحه|مبخره)", "^(?:ماكينه|صانعه|محضر) (?:قهوه|اسبريسو)|^قلايه هواييه|^(?:محضره|خلاط|عصاره)", "^حقيبه مكياج|^مراه (?!كاميرا|.*سيار)|^جهاز (?:تنظيف البشره|عنايه)", "^(?:مصباح ديكور|اباجوره|بطانيه|ساعه حايط)|^صانعه (?:الكيك|ايسكريم|ايس)"],
  home: ["^(?:فواحه|مبخره)", "^(?:ماكينه|صانعه|محضر) (?:قهوه|اسبريسو)", "^(?:مصباح ديكور|اباجوره|ساعه حايط|فانوس ديكوري|نافوره)", "^قلايه هواييه|^(?:محضره|خلاط|عصاره)", "^(?:بطانيه|لحاف|مفرش سرير)", "^(?:مكنسه روبوت|موزع (?:مياه|ماء|مشروبات))"],
};
/** The child's age in years, when the question gives one («عمره 5 سنوات», «3 سنين», «8 شهور», «سنتين»). */
export function childAge(q: string): number | null {
  if (/(?:^| )(?:رضيع|مولود|مواليد|نونو|حديث الولاده)(?: |$)/u.test(q) || /\d+\s*(?:شهر|شهور|اشهر)/.test(q)) return 0;
  if (/سنتين|عامين/.test(q)) return 2;
  if (/(?:عمره|عمرها|عمر)\s*(?:سنه|عام)(?: |$)|(?:^| )سنه (?:واحده|وحده)/.test(q)) return 1;
  const m = /(?:عمره|عمرها|عمر|بعمر|ابو|ام)\s*(\d{1,2})|(\d{1,2})\s*(?:سنوات|سنين|سنه|سنة|عام|اعوام)/.exec(q);
  if (m) return Number(m[1] ?? m[2]);
  const band = /اقل من (\d{1,2}) سنوات|من (\d{1,2}) الى \d{1,2} سن/.exec(q);
  return band ? (band[1] ? Math.max(0, Number(band[1]) - 1) : Number(band[2])) : null;
}
export function giftPerson(question: string): "child" | "man" | "woman" | "home" | null {
  const q = fold(question);
  return PERSON.find(([, re]) => re.test(q))?.[0] ?? null;
}
export const asksForGift = (question: string) => GIFT.test(fold(question));

// Section words: «ماذا عندكم للمطبخ؟» is answered by the store's first picks of that section.
const SECTION_WORDS: Record<string, readonly string[]> = {
  kids: ["اطفال", "طفل", "رضع", "رضيع", "بيبي"], kitchen: ["مطبخ"], beauty: ["جمال", "تجميل", "عنايه", "بشره", "مكياج"], organize: ["تنظيم", "ترتيب", "تخزين"],
  cleaning: ["تنظيف", "نظافه"], appliances: ["اجهزه"], grooming: ["رجالي", "رجال"], tools: ["ادوات", "عده"], car: ["سياره", "سيارات"], home: ["منزل", "بيت", "ديكور"], wellness: ["استرخاء", "راحه"],
};

const BRAND_WORD = /^(?:سامسونج|سامسونغ|ايفون|ايباد|هواوي|شاومي|ريدمي|اوبو|نوكيا|ريلمي|انفينكس|تكنو|بلايستيشن|اكسبوكس|تويوتا|هيونداي|نيسان|كيا|iphone|samsung|huawei|xiaomi|ps5|ps4|[a-z0-9]{3,})$/;
const PHONE_BRAND = /^(?:سامسونج|سامسونغ|ايفون|ايباد|هواوي|شاومي|ريدمي|اوبو|نوكيا|ريلمي|انفينكس|تكنو)$/;
const CAR_WORD = /(?:^| )[بول]?(?:ال|لل)?(?:سياره|سيارات|سيارتي|عربيه|موتر)/u;
const CHEAPEST = /(?:^| )(?:و?ال)?(?:ارخص|اوفر|اقتصادي|ارخصهم)(?: |$)|اقل سعر|ارخص شي|ارخص حاجه/u;
/**
 * The published products that answer a question, best first, with how they were chosen. An empty list means nothing
 * suitable is published; the caller says so and never shows a product instead.
 */
export function findProducts<P extends FinderProduct>(question: string, products: readonly P[], minorDigits: number, limit = 6): Found<P> {
  const { max_minor, min_minor } = parseBudget(question, minorDigits);
  const q = fold(question), cheapestFirst = CHEAPEST.test(q);
  const inBudget = (p: P) => (max_minor === undefined || p.price_minor <= max_minor) && (min_minor === undefined || p.price_minor >= min_minor);
  const rows = products.map((p, i) => ({ p, i, t: indexed(p) })).filter((x) => inBudget(x.p));
  const done = (how: Found["how"], list: readonly { p: P; i: number }[], sorted = false): Found<P> => {
    const out = cheapestFirst ? [...list].sort((a, b) => a.p.price_minor - b.p.price_minor || a.i - b.i) : sorted ? list : [...list].sort((a, b) => a.i - b.i);
    return { products: out.slice(0, limit).map((x) => x.p), how: out.length ? how : "none", ...(cheapestFirst ? { cheapestFirst } : {}), ...(max_minor !== undefined ? { max_minor } : {}) };
  };
  const want = terms(question);

  // 1. A gift: for the person, the age and the budget. Never a "not featured" product.
  if (GIFT.test(q)) {
    const who = giftPerson(question), named = want.filter((w) => !PERSON.some(([, re]) => re.test(w)) && !/^(?:سنوات|سنين|سنه|عمره|عمرها|عمر|شهور|عيد|ميلاد|مناسبه|نجاح|تخرج|زواج|بسيطه|حلوه|مميزه)$/.test(w));
    if (!who && !named.length) return { products: [], how: "none", ask: "gift_person" };
    if (who) {
      const featured = rows.filter((x) => x.p.not_featured !== true);
      if (who === "child") {
        const age = childAge(q);
        if (age === null) return { products: [], how: "none", ask: "gift_age" };
        if (age >= 13) return done("gift", pickGroups(featured, GIFTS[/بنت|بنتي|طفله|ابنتي/.test(q) ? "woman" : "man"], limit), true);
        const pool = new RegExp(age < 2 ? BABY : TOYS, "u"), care = new RegExp(CHILD_CARE, "u");
        const young = /رضيع|هزاز|سجاده (?:لعب|العاب)/u, older = /دراجه ناريه|سكوتر كهربايي|ملاكمه|ميكروسكوب|ووكي|جولف|دريفت|درامز|مضارب|طاوله كره|رباعيه/u;
        return done("gift", featured.filter((x) => x.p.category === "kids" && pool.test(x.t.folded) && (age < 2 || !care.test(x.t.folded)) && !(age >= 3 && young.test(x.t.folded)) && !(age < 6 && older.test(x.t.folded))));
      }
      return done("gift", pickGroups(featured, GIFTS[who], limit), true);
    }
  }

  // A product by name: its main product first, never an accessory for it, never the same word with another complement.
  const byName = (): Found<P> | null => {
    if (!want.length) return null;
    const scored = rows.map((x) => { const at = want.map((w) => place(w, x.t)); return { ...x, at, hits: at.filter(Boolean).length, head: at.includes("head") }; }).filter((x) => x.hits > 0);
    const hard = want.filter((w) => !SOFT.has(w));
    const mains = scored.filter((x) => x.head);
    if (!mains.length) return null;
    // Every hard word she said must be answered by the best matches, when any product answers them all.
    const top = Math.max(...mains.map((x) => x.hits));
    let best = mains.filter((x) => x.hits === top);
    const headWord = want.find((w, k) => best.some((x) => x.at[k] === "head"));
    const missed = hard.filter((w) => !best.some((x) => x.at[want.indexOf(w)]));
    // «غطاء جوال» when the store has only «غطاء سيارة»: the complement she named is missing, so nothing fits.
    const after = headWord !== undefined ? want[want.indexOf(headWord) + 1] : undefined;
    // «غطاء جوال» when the store has only «غطاء سيارة», «غسالة أطباق» when it has only «غسالة ملابس»: the word that
    // says which one is missing, so nothing fits. A purpose named later («ميزان مطبخ للمقادير») does not rule a product out.
    const complement = headWord !== undefined && after !== undefined && missed.includes(after) && (NEEDS_COMPLEMENT.has(headWord) || (synonymIndex.get(headWord) ?? []).some((s) => NEEDS_COMPLEMENT.has(s)));
    // A brand or a model she named and no product answers («كفر سامسونج» when the only cover is for an iPhone): nothing fits.
    if (complement || missed.some((w) => BRAND_WORD.test(w))) return null;
    // The product her first word names comes before one that only holds it («جهاز غلق الأكياس» before «10 أكياس …»).
    const firstHead = best.filter((x) => x.at[0] === "head");
    if (firstHead.length) best = firstHead;
    // A product made for the car is not what she asked for unless she named the car.
    if (!CAR_WORD.test(q)) { const other = best.filter((x) => !CAR_WORD.test(x.t.folded)); if (other.length) best = other; }
    return done("named", best.sort((a, b) => a.i - b.i), true);
  };

  // 2. A need in her own words: the kinds of product that meet it. A need marked "yields" gives way to a product she named.
  for (const need of compiled) {
    if (!need.ask.test(q)) continue;
    if (need.yields) {
      const named = byName(); if (named && named.products.length) return named;
      // «عندكم خيمة للتخييم؟» names a product the store does not have: nothing, not other things for the trip.
      const first = want[0];
      if (first && !need.ask.test(first) && !/^(?:اغراض|اغراضا|اشياء|مستلزمات|لوازم|ادوات|منتجات|حاجات|شيءا|شيء|اكسسوارات)$/.test(first) && new RegExp("(?:^| )(?:عندكم|عندكو|عندكوا|عدكم|اكو|فيه|يوجد|ابي|ابغى|ابغي|ابا|اريد|عايز|عايزه|محتاج) (?:ال)?" + first.replace(/[.*+?^${}()|[\]\\]/g, "")).test(q)) return { products: [], how: "none" };
    }
    const pool = rows.filter((x) => (need.want ? need.want.test(x.t.folded) : true) && (!need.section || x.p.category === need.section) && !(need.avoid && need.avoid.test(x.t.folded)));
    // A brand she named: only products that name it; none means nothing fits («كفر سامسونج» is not an iPhone cover).
    const brands = q.split(" ").map((w) => w.replace(/^(?:لل|ال|ل)/, "")).filter((w) => PHONE_BRAND.test(w));
    if (brands.length) { const own = pool.filter((x) => brands.some((b) => x.t.folded.includes(b))); return done("need", own); }
    const first = need.prefer ? [...pool.filter((x) => need.prefer!.test(x.t.folded)), ...pool.filter((x) => !need.prefer!.test(x.t.folded))] : pool;
    return done("need", first, !!need.prefer);
  }

  // 3. A product by name.
  if (want.length) {
    const named = byName();
    if (named) return named;
    const scored = rows.map((x) => { const at = want.map((w) => place(w, x.t)); return { ...x, at, hits: at.filter(Boolean).length }; }).filter((x) => x.hits > 0);
    const mains: unknown[] = [];
    // No main product. «شي للجوال», «اكسسوارات السيارة»: things for it are what she asked for; otherwise nothing.
    const forIt = /(?:^| )(?:شي|شيء|حاجه|حاجات|اغراض|اكسسوار|اكسسوارات|مستلزمات|لوازم|ملحقات)(?: |$)/u.test(q);
    if (forIt && !mains.length) { const top = Math.max(0, ...scored.map((x) => x.hits)); if (top) return done("named", scored.filter((x) => x.hits === top)); }
    // The section itself, when her only words name it («ماذا عندكم للمطبخ؟»).
    const sections = Object.entries(SECTION_WORDS).filter(([, ws]) => want.every((w) => ws.some((s) => same(s, w)))).map(([slug]) => slug);
    if (sections.length && !mains.length) return done("section", rows.filter((x) => x.p.category !== null && sections.includes(x.p.category) && x.p.not_featured !== true));
    return { products: [], how: "none", ...(max_minor !== undefined ? { max_minor } : {}) };
  }
  // 4. Only a budget («أي شيء أقل من 100»): the store's first picks in that range.
  if (max_minor !== undefined || min_minor !== undefined) return done("budget", rows.filter((x) => x.p.not_featured !== true));
  return { products: [], how: "none" };
}
/** The best-ranked product of each group in turn, until the list is full. */
function pickGroups<T extends { p: FinderProduct; i: number; t: Indexed }>(rows: readonly T[], groups: readonly string[], limit: number): T[] {
  const lists = groups.map((g) => { const re = new RegExp(g, "u"); return rows.filter((x) => re.test(x.t.folded)); });
  const out: T[] = [];
  for (let round = 0; out.length < limit && lists.some((l) => l.length > round); round++) for (const l of lists) if (l[round] && !out.includes(l[round]!) && out.length < limit) out.push(l[round]!);
  return out;
}
