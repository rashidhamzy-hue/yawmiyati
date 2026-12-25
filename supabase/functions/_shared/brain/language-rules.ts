// One set of wording rules for every customer-facing word: the storefront dictionaries (CI guard,
// scripts/check-market-dictionaries.ts), the pages the brain writes (prompts.ts) and the assistant's paid answers.
// Language rule since 29 Nov 2026 (docs/ARABIC-STYLE.md): ONE clear, warm, simple Arabic in all five markets,
// correct Modern Standard grammar and spelling. Since 10 Dec 2026 the shopper is addressed in the GENERAL form (the
// masculine generic that Arabic uses for everyone, or neutral wording): the store is for men, women and families, so
// the feminine address («يمكنكِ»، «اطلبي») is now a finding. Dialect is banned in every market, because a
// dialect word can mean something else across a border ("بعد" = "also" in the Gulf, "not yet" elsewhere).
// Pure data and functions, no I/O, runs in Bun, Node and Deno.
import { BRAND, BRAND_ASSISTANT } from "../brand.ts";
export type RuleMarket = "sa" | "ae" | "om" | "eg" | "iq";
/** The store's Arabic name, safe inside a regular expression (the rules that name it follow the brand configuration). */
const NAME = BRAND.nameAr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Wording that never reaches a shopper: M9 placeholders, supplier identity, invented urgency or savings. */
export const BANNED_WORDING: [RegExp, string][] = [
  [/المتوقعة|المتوقّعة/, "M9: 'expected' placeholder"],
  [new RegExp("سيكون متاحاً|سيكون متاحًا|سيكون متاحا|قريباً في " + NAME + "|قريبًا في " + NAME + "|قبل بدء استقبال الطلبات|عند بدء استقبال الطلبات"), "M9: future-launch placeholder"],
  [/تاجر\b|Taager|المورّد|المورد|المورِّد|الموزّع المعتمد/i, "supplier identity"],
  [/آخر قطعة|آخر القطع|ينتهي العرض|ينتهي خلال|لفترة محدودة|الكمية تنفد|سارعي|لا تفوّتي|لا تفوتي|عرض اليوم فقط/, "invented urgency"],
  [/خصم \d+ ?[٪%]|خصم [٪%]|تخفيضات حتى|الأكثر مبيعاً|الأكثر مبيعًا|الأكثر مبيعا|الأعلى تقييماً|الأعلى تقييمًا|\d+ ?تقييم|عميلة سعيدة|ضمان استرجاع المال/, "unproven claim (discount, best seller, ratings, guarantee)"],
  [/[إاأآ]ير\s?بودز/, "another maker's brand name used for a generic product (سماعات لاسلكية)"],
  // Owner, 10 Dec 2026 (night): a fitness product stays, its page never promises to shape the body or the face.
  [/نحت (?:ال)?(?:بطن|خصر|جسم|ذراعين|أرداف|وجه|فك|عضلات)|لنحت|تنحيف|شدّ? (?:أسفل )?(?:ال)?(?:وجه|بطن|ترهلات|صدر|جلد|بشرة)|حرق الدهون|إنقاص الوزن|خسارة الوزن|فقدان الوزن|تحديد خط الفك/, "body-shaping claim (say what the product is used for: تمارين البطن والذراعين)"],
  [/شحن مجاني لكل الطلبات|توصيل مجاني لكل الطلبات|توصيل مجاني دائماً|توصيل مجاني دائمًا/, "blanket free delivery"],
];

// Arabic letters and their diacritics only: the Arabic comma, semicolon and question mark (U+060C, U+061B, U+061F)
// are punctuation and must end a word.
const AR = "\\u0621-\\u065F\\u066E-\\u06D3\\u06FA-\\u06FF\\u0750-\\u077F";
const B = "(?<![" + AR + "])", A = "(?![" + AR + "])"; // Arabic word boundaries
/** A whole word, optionally behind one of the attached particles و ف ب ل ك (so "وبس" is caught with "بس"). */
const word = (list: string) => new RegExp(B + "[وف]?(?:" + list + ")" + A);
const bare = (list: string) => new RegExp(B + "(?:" + list + ")" + A);

/**
 * Dialect and slang, banned in EVERY market. Each entry says what to write instead.
 * Words that are also correct Standard Arabic in another sense (بعد "after", حق "a right", هم "they") are matched
 * only in the dialect position.
 */
export const BANNED_DIALECT: { re: RegExp; name: string; say: string }[] = [
  // --- letters that exist only in dialect spelling
  { re: /[چگڤپژ]/, name: "dialect letter (چ گ ڤ پ ژ)", say: "Standard spelling: ك / ق / ف / ب / ج" },
  // --- the owner's example: "بعد" meaning "also / still", read elsewhere as "not yet"
  { re: new RegExp("(?<!عن\\s)" + B + "بعد" + A + "(?=\\s*(?:$|[.،؛؟!…:)»]|داخل" + A + "|في" + A + "|على" + A + "|هنا" + A + "|هني" + A + "))"), name: "«بعد» meaning also/still", say: "أيضًا" },
  { re: bare("بعد ما|بعدما") , name: "«بعد ما»", say: "بعد أن (or «لم يعد» for 'no longer')" },
  // --- words listed by the owner
  { re: word("بس"), name: "«بس»", say: "فقط / لكن" },
  { re: new RegExp(B + "هم" + A + "(?=\\s*(?:$|[.،؛؟!…]))|يعجب\\S*\\s+هم" + A), name: "«هم» meaning also", say: "أيضًا" },
  { re: word("باجي|مب|مو|مش|موب"), name: "dialect negation or «باجي»", say: "ليس / غير / لا · بقية" },
  { re: word("ده|دي|دا|هاي|هذي|هاذي|هاذا|هذول|هاد"), name: "dialect demonstrative", say: "هذا / هذه / هؤلاء" },
  { re: word("جوه|جوا|جوّه|برّه|بره"), name: "«جوه / بره»", say: "داخل / خارج / أسفل" },
  { re: word("عشان|علشان|عشانك|مشان|منشان"), name: "«عشان»", say: "لكي / حتى / لأنّ" },
  { re: word("إيش|ايش|إيه|ايه|شنو|شو|وش|ليش|ليه|وين|فين|منين|منو|إلمن|يمته|إمتى|امتى|شكد|كام|بكام"), name: "dialect question word", say: "ما / ماذا / لماذا / أين / مَن / متى / كم" },
  { re: word("شلون|إزاي|ازاي|إزّاي|كيفك"), name: "dialect «how»", say: "كيف" },
  { re: word("إنتي|انتي|إنتِ|إنت|انتِ"), name: "«إنتي»", say: "أنت" },
  { re: word("أبغى|ابغى|أبا|ابا|عايزة|عاوزة|عايز|بدي|ودّي|ودي|ودّج|ودج|ودّك|تبين|تبغين"), name: "dialect «I want»", say: "أريد / تريد" },
  { re: new RegExp(B + "حق" + A + "(?=\\s+(?:ال|أم|أب|من|اللي|هذا|هذه))"), name: "«حق» meaning of/for", say: "لِـ / الخاص بـ" },
  { re: word("ردّي|ردي|نرد نتصل|سيري|روحي|خذي لفة|خدي لفة"), name: "dialect «go / go back / wander»", say: "عد / انتقل / تصفّح" },
  // --- relative pronoun, future and aspect markers
  { re: word("اللي|إللي|يلي|للي"), name: "«اللي»", say: "الذي / التي / ما" },
  { re: word("راح|رح|هنكلمك|هنكلّمك|هنساعدك|هنراجعه|هنرد|هنقدر|هتلاقي|هتظهر|هيخلص|هيستلم|هيدفع|هساعدك|هنقوله|هنتصل"), name: "dialect future", say: "سـ / سوف" },
  { re: word("بنتصل|بنتواصل|بنجهّزه|بنجهزه|بنذكره|بنراجعه|بنساعدج|بنساعدك|بنرد|بتظهر|بيوصل|بيوصّل|بتدفعي|بتشتري|بنستخدم|بنحتفظ|بنطلب|بنعتذر|بندوّر\\S*|بدوّر|بتدوّري|بتدوري|بيفهم|بيقترح|بتسهّل|بتبدأ|بتلهم|بتفرّح|بنحب|بنحبه|بنشارك|بنقرّب\\S*|بنرجع\\S*|بنبعت|بيكون|بتتحسب|بياخد|بيميّز|بيتموا|بيتشحن|بتكلموني|بتعمل|بتتكرر|بنعرض|بنجهّز"), name: "dialect present-tense prefix (بـ)", say: "the plain present: نتصل، يصل، تدفع" },
  { re: word("دا أدوّر\\S*"), name: "dialect progressive", say: "the plain present" },
  // --- can / find / look / see
  { re: word("تقدرين|تقدري|تقدر|أقدر|اقدر|نقدر|قدرنا|مقدرناش|تگدرين|أگدر|نگدر|گدرنا|فيكي"), name: "dialect «can»", say: "يمكنك / نستطيع / لم نتمكن" },
  { re: word("لقيت|لقينا|لقيتي|ألقى|القى|ألاقي|الاقي|تلاقين|تلقين|نلقى|حصلنا|ملقيناش|ملقيتش|ملقتش|ملقتيش"), name: "dialect «find»", say: "وجدتُ / وجدنا / تجد" },
  { re: word("دوّري|تدورين|أدوّر|ادور|ندوّر|شوفي|شوف|شفتيه|تشوفين|أشوف|اتفرّجي|اتفرجي|تتفرّجي"), name: "dialect «look / see»", say: "ابحث / شاهد / تصفّح" },
  { re: word("خلّي|خلي|خلّينا|خلينا|خلّيه|تخلّي|تخلي|يخلّي"), name: "«خلّي»", say: "اجعل / احتفظ / دعنا" },
  { re: word("ضيفي|شيلي|انشال|اتشال|اتضاف|انضاف|دوسي|كمّلي|كملي"), name: "dialect verb form", say: "أضف / احذف / حُذف / أُضيف / اضغط / أكمل" },
  // --- time, quantity, manner
  { re: word("الحين|هسه|هسة|هسّه|دلوقتي|دلوقت|هلأ|هلق|لسه|لسّه|توه|توّه|توها|عقب|لحد"), name: "dialect time word", say: "الآن / ما زال / للتوّ / بعد / حتى" },
  { re: word("شوي|شوية|شويّة|وايد|هواي|كتير|أوي|كلش|كلشي"), name: "dialect quantity word", say: "قليلًا / كثيرًا / جدًّا / كل شيء" },
  { re: word("كده|كدا|هيك|هالشكل"), name: "dialect «like this»", say: "هكذا / بهذه الطريقة" },
  { re: word("كمان|برضه|برضو|هم زين"), name: "dialect «also»", say: "أيضًا" },
  { re: word("تاني|تانية|أكتر|اكتر|يديد|اليديد"), name: "dialect spelling (ث → ت, ج → ي)", say: "ثانٍ / أخرى / أكثر / جديد" },
  // --- there is / there isn't
  { re: word("ماكو|أكو|اكو|مفيش|مافيش|ما شي|مافي"), name: "dialect «there is(n't)»", say: "يوجد / لا يوجد" },
  // «ما فيه / ما في / ما عندنا» opening a clause is dialect negation; inside a clause («بعض ما في سلتكِ») it is ordinary Arabic.
  { re: /(?:^|[.،؛:!؟\n]\s*|\sلكن\s|\sو)ما (?:فيه|فيها|في|عندنا|عندي|عندك)(?= )/, name: "dialect «there isn't»", say: "لا يوجد / ليس لدينا" },
  { re: word("مافيهاش|ما بيها|مبقتش|مبقاش|ما عاد|ما عادت|مو متوفر|مش متاح|مش موجودة|معنديش|ما عدنا|متكتبيش|مردتيش|ما رديتي|مينفعش"), name: "dialect negation", say: "لا / لم / ليس / لم يعد" },
  // --- pronoun suffixes and prepositions in dialect spelling
  { re: new RegExp("[" + AR + "]{2,}(?:ج|چ)" + A + "(?<=(?:يومج|ذوقج|بيتج|سلتج|طلبج|عليج|حياتج|عالمج|يعجبج|يناسبج|اختيارج|اختياراتج|تفضيلاتج|بياناتج|وياج|عندج|بالج|فيج|رقمج|عنوانج|ركنج|طلّتج|طلتج|ستايلج|تهمّج|تفيدج|أساعدج|نساعدج|وصلج|أخبرج|يشبهج|منج))"), name: "Gulf feminine suffix «ـج»", say: "ـك" },
  { re: word("لج"), name: "Gulf feminine suffix «ـج»", say: "لك" },
  { re: word("ليكي|بيكي|عليكي|معاكي|عندكي|إلچ|الچ|بيچ|وياچ|يمچ|ويا|وياج|ويانا|ويه|معاك|معاكِ"), name: "dialect preposition + pronoun", say: "لك / بك / عليك / معك" },
  { re: new RegExp(B + "(?:هال|هل)(?=[" + AR + "]{3,})(?!ال)(?!ة" + A + ")(?!ات" + A + ")"), name: "«هالـ» prefix", say: "هذا الـ / هذه الـ" },
  { re: word("هني|هنيه|هون|فوگ|فوك"), name: "dialect «here»", say: "هنا / أعلى" },
  // --- everyday nouns and adjectives that differ by country
  { re: word("حاجات|حاجه|شي"), name: "dialect «thing(s)»", say: "شيء / أشياء / قطع / مستلزمات" },
  { re: word("فاضية|فاضي|زين|كويس|كويسة|حلو|حلوة|الحلوة|أشيك|شيك|على كيفج|على كيفك|على مزاجك|دوشة|زحمة"), name: "colloquial adjective", say: "فارغة / جيد / جميل / أنيق" },
  { re: word("الأوضة|أوضة|دواليب|الدواليب|كبتات|الكبتات|كناتير|الكناتير|جرارات|الجرارات|شنط|شنطة|جنط|جنطة|زرار|الزرار|تليفون|التليفون|مويه|المويه|موية|الموية|ميّه|الحوش|حوش|بوكس|البوكس|ريموت|الريموت|كنب|الكنب"), name: "local household word", say: "الغرفة / الخزائن / الأدراج / حقيبة، حقائب / الزر / الهاتف / الماء / الفناء / العلبة / جهاز التحكم / الأريكة" },
  { re: word("ستايل|ستايلك|اللوك|لوك|كاش|أوكي|اوكي|أونلاين|اونلاين"), name: "transliterated English", say: "أسلوب / إطلالة / نقدًا / عبر الموقع" },
  { re: word("أيوه|ايوه|أيوة|إي|هيه|يلا|يلّا|هلا|هلا وغلا|مشكورة|تسلمين|لو سمحتي|رجاءً اختصري"), name: "colloquial interjection", say: "نعم / أهلًا بك / شكرًا لك / من فضلك" },
  { re: word("طلعة|طلّة|طلة|طلّتك|لمّة|اللمّة|اللمة|جمعة الأهل|على أصوله|تستاهلين|تستاهلينها|تستاهليها|تستاهل|دلّعي|دلعي|تمشي مع|تمشي ويا|تلوگ|تليق ويا"), name: "colloquial expression", say: "إطلالة / لقاء العائلة / تستحقها / تناسب" },
  { re: word("ولادك|صغارج|عيالك|بزرانك"), name: "local word for children", say: "أطفالك / صغارك" },
  // --- session 9 (7 Dec 2026): household words found in the titles of the four newer stores
  { re: word("(?:ال|لل|بال)?(?:ترابيزة|ترابيزات|طرابيزة)"), name: "«ترابيزة»", say: "طاولة" },
  { re: word("(?:ال|لل|بال)?(?:سوستة|سوست)"), name: "«سوستة»", say: "سحّاب" },
  { re: word("(?:ال|لل|بال)?(?:فوطة|فوط)"), name: "«فوطة»", say: "منشفة / مناشف" },
  { re: word("(?:ال|لل|بال)?(?:مخدة|مخدات|مخدّة|خدادية|خداديات)"), name: "«مخدة»", say: "وسادة" },
  { re: word("(?:ال|لل|بال|ب)?(?:ضلفة|ضلفتين|ضلفتان|ضلف)"), name: "«ضلفة»", say: "باب / بابين (خزانة ببابين)" },
  { re: word("(?:ال|لل|بال)?(?:ستاند|استاند)"), name: "«ستاند»", say: "حامل" },
  { re: word("(?:ال|لل|بال)?(?:سبراي|اسبراي|إسبراي)"), name: "«سبراي»", say: "بخاخ" },
  { re: word("(?:ال|لل|بال)?(?:سنك|سنكِ)"), name: "«سنك»", say: "حوض المطبخ / المغسلة" },
  { re: word("(?:ال|لل|بال)جيم"), name: "«الجيم»", say: "النادي الرياضي / التمارين" },
  { re: word("(?:ال|لل|بال)?(?:شازلونج|ديسبنسر|فيلفت|فلفت)"), name: "transliterated household word", say: "كرسي استلقاء / موزّع / مخمل" },
  { re: new RegExp(B + "[وف]?كفر(?=\\s+(?:ال)?(?:سرير|لحاف|ظهر|وسادة|مرتبة|كنبة|أريكة|غسالة|ثلاجة|طاولة))"), name: "«كفر» for a cover", say: "غطاء" },
];

/**
 * Spelling standard (docs/ARABIC-STYLE.md §3). Each entry is a wrong form with its correction.
 * Checked on the dictionaries and on every page the brain writes.
 */
export const SPELLING: { re: RegExp; name: string; say: string }[] = [
  { re: /اً/, name: "tanween after the alif (اً)", say: "write the tanween before the alif: ًا (شكرًا، أيضًا، نقدًا)" },
  { re: /[٠-٩۰-۹]/, name: "Arabic-Indic digit", say: "Western digits 0–9 in all five markets" },
  { re: new RegExp("[" + AR + "]\\s*[,;?](?!\\d)|(?<![\\dA-Za-z/])[,;?]\\s*[" + AR + "]"), name: "Latin punctuation in Arabic text", say: "، ؛ ؟" },
  { re: new RegExp("\\s[،؛؟.!:]|[،؛](?=[" + AR + "])|[" + AR + "]{2,}\\.(?=[" + AR + "]{2,})"), name: "spacing around punctuation", say: "no space before a mark, one space after it" },
  { re: /\.{2,}|…{2,}|!{2,}|؟{2,}|!\s*؟|؟\s*!/, name: "repeated or stacked punctuation", say: "one mark; an ellipsis is the single character …" },
  { re: /(?<=[\u0621-\u064A])ـ+(?=[\u0621-\u064A])|ـ{2,}/, name: "tatweel (kashida) stretching", say: "no stretching inside a word" },
  // Hamza: missing on a qat' word …
  { re: bare("الى|الي|اذا|او|اي|ايضا|ايضًا|انتِ|انت|ان|انه|انها|انك|لان|لانه|لانها|الان|اكثر|اقل|اول|اخر|اخرى|اسعار|الاسعار|اسئلة|الاسئلة|اقسام|الاقسام|اطقم|الاطقم|اضيفي|اكملي|اكّدي|اكدي|اضف|اكمل|ارسل|ادخل|اعد|ارسال|الغاء|اتمام|اضافة|اهلا|اهلًا|اجابة|اجابات|اعادة|امكانك|باسعار"), name: "missing hamza", say: "إلى، إذا، أو، أي، أيضًا، أنت، أنّ/إنّ، لأنّ، الآن، أكثر، أقل، أسعار، أقسام، أطقم، أضف، أكمل، إرسال، إلغاء، إتمام" },
  // … and written on a wasl word
  { re: bare("و?[فبل]?(?:ال)?(?:إسم|أسم|إختاري|أختاري|إختر|إطلب|إبحث|إكتب|إحتفظ|إستخدم|إضغط|إنتقل|إكتشف|إسأل|إقرأ|إحذف|إبدأ|إختيار\\S*|أختيار\\S*|إطلبي|أطلبي|إبحثي|أبحثي|إكتبي|أكتبي|إستلام|أستلام|إسترجاع|أسترجاع|إستبدال|أستبدال|إتصال|أتصال|إنتظار|أنتظار|إشتري|إحتفظي|أحتفظي|إستخدمي|أستخدمي|إستخدام|أستخدام|إضغطي|أضغطي|إنتقلي|أنتقلي|إكتشفي|أكتشفي|إسألي|أسألي|إستكشفي|أستكشفي|إقرئي|إحذفي|إجعلي|إبدئي|إنتهى|إنتهاء|إثنان|إثنين|إمرأة|إبن|إبنة)"), name: "hamza on a wasl word", say: "اسم، اختر، اطلب، ابحث، اكتب، استلام، استرجاع، استبدال، اتصال، انتظار، احتفظ، استخدم، اضغط، انتقل، اكتشف، اسأل" },
  // ة / ه and ى / ي
  { re: bare("[وف]?(?:لل|بال|ال|ل|ب)?(?:سله|هديه|عنايه|صفحه|كميه|طريقه|مره|الخصوصيه|المساعده|المتابعه|الاضافه|جديده|مجانيه|واحده|مناسبه|متاحه|محدوده|المحافظه|المدينه|السعوديه|فاتوره|علبه|اضاءه|قهوه|غرفه|حقيبه)"), name: "ه written for ة", say: "ة (سلة، قطعة، هدية، صفحة، كمية …)" },
  // «قطعه» alone is correct («بجميع قطعه» = with all its pieces); only «القطعه» or a number before it is the misspelling.
  { re: new RegExp(B + "(?:[وف]?(?:لل|بال|ال)قطعه|\\d+\\s*قطعه)" + A), name: "ه written for ة", say: "قطعة" },
  { re: bare("فى|الى|إلي|علي(?= ال)|علي(?= هذا)|حتي|متي|لدي(?= ال)|اللى|التى|الذى|هى|إلى ان|يومياتى|طلبى|سلتى|اختارى|اطلبى|أضيفى|تسوّقى|تسوقى|اكتبى|ابحثى|أخري|الأولي|أعلي|أقصي|أدني|مستوي"), name: "ى / ي confusion", say: "في، إلى، على، حتى، متى، التي، الذي، هي، اختاري، أخرى، الأولى، أعلى، أقصى" },
  { re: bare("ان شاء الله|إنشاء الله|انشاء الله|لاكن|هاذا|هاذه|ذالك|إنشالله"), name: "common misspelling", say: "إن شاء الله، لكن، هذا، هذه، ذلك" },
  // One spelling per word (shadda where it prevents a misreading; see the style guide list)
  { re: bare("و?(?:تسوقي|وفري|تصفحي|جربي|عدلي|فضلي|تأكدي|نظفي|رتبي|جهزي|دللي|جملي|تأكد|يوصل داخل|نوصل داخل)"), name: "missing shadda on a form II/V verb", say: "تسوّق، وفّر، تصفّح، جرّب، عدّل، تأكّد، نظّف، رتّب، يوصّل" },
  { re: bare("مجانا|شكرا|عادتا|جدا|جدًا|فورا|قريبا|حاليا|أهلا|نقدا|كاملا|دائما|أحيانا|غالبا|يوميا|لاحقا|مسبقا|تماما|أولا|ثانيا|مثلا|تقريبا|خصوصا|طبعا|فعلا"), name: "missing tanween", say: "مجانًا، شكرًا، عادةً، جدًّا، قريبًا، حاليًّا، أهلًا، نقدًا، كاملًا، دائمًا" },
  { re: bare("واتس اب|واتس آب|الواتس|وتساب|واتسب|الواتساب"), name: "WhatsApp spelling", say: "واتساب" },
  { re: bare("كود|أوردر|اوردر|الأوردر|شوبينج|ديليفري|دليفري|أوفر\\b(?= ?!)|كوبون"), name: "transliterated shop word", say: "رمز / طلب / تسوّق / توصيل / قسيمة" },
  // Session 9 (7 Dec 2026), from the four newer stores' titles:
  // 3 to 10 take the plural («8 متر» → «8 أمتار»); a decimal (2.6 متر) and 11+ keep the singular.
  { re: new RegExp("(?<![\\d.,])(?:[3-9]|10)\\s*(?:متر|لتر)" + A), name: "singular after 3–10", say: "3 أمتار، 10 لترات (ARABIC-STYLE §5)" },
  // «واط» is the one spelling of the unit.
  { re: new RegExp("\\d\\s*وات" + A), name: "unit spelling «وات»", say: "واط" },
];

/**
 * One spelling per word in the store's own copy (found by the independent proofreading pass, 29 Nov 2026).
 * Checked on the dictionaries only: a product page is not sent back for a missing shadda on these.
 */
export const HOUSE_SPELLING: { re: RegExp; name: string; say: string }[] = [
  { re: bare("[وف]?(?:لل|بال|ال|ل|ب)?(?:محدد|محددة|مؤكد|مؤكدة|تؤكد|نؤكد|مجفف|ملخص|مؤخرًا|مقدمة|مرتب|مرتبة|منظم|منظمة|منظمات|مسجل|مشفر|مفعل|يتوفر|تتوفر|توفرها|توفره|التسوق|التصفح)"), name: "house spelling: shadda on form II and V words", say: "محدّد، مؤكّدة، تؤكّد، مجفّف، ملخّص، مؤخّرًا، مقدّمة، مرتّبة، منظّم، مسجّل، يتوفّر، التسوّق، التصفّح" },
  { re: bare("[وف]?(?:لل|بال|ال|ل|ب)?(?:متوفر|متوفرة|متوفرًا|المتوفرة|متوفّر|متوفّرة|متوفّرًا)"), name: "one word for 'available'", say: "متاح / متاحة" },
  { re: bare("دولة|دول|الدول|دولنا"), name: "one word for 'country'", say: "بلد / بلدان" },
  { re: bare("صفحة المساعدة|مسار التنقل|بلد التسوّق|الحد الأعلى|الاسترجاع والاستبدال|تقديم الطلب|تسجيل الطلب"), name: "one name per thing", say: "مركز المساعدة · مسار الصفحة · بلد التوصيل · الحد الأقصى · الاسترجاع · إرسال الطلب" },
  // Words audit, 25 Dec 2026: what the rules above let through.
  { re: bare("إغلاق المساعدة|فتح المساعدة|محادثة المساعدة|البحث والمساعدة|اسأل المساعدة|زر المساعدة"), name: "a bare «المساعدة» for the assistant", say: BRAND_ASSISTANT + " (the page is مركز المساعدة)" },
  { re: bare("حكاية " + NAME + "|حكايتنا"), name: "one word for the story", say: "قصة " + BRAND.nameAr + " / قصتنا" },
  { re: bare("[وفبل]?(?:ال|لل)?إجمالي"), name: "one word for the total", say: "المجموع (المجموع عند الاستلام)" },
  { re: bare("الأم والطفل"), name: "a section named for mothers", say: "الأطفال والرضّع (the store is for everyone)" },
  { re: /ـ/, name: "tatweel, also between a preposition and a quotation mark or a name («لـ«…»»)", say: "rewrite without it: «تطابق «…»»" },
  { re: bare("مطلوبة هذه الأيام|مطلوب هذه الأيام|الأكثر طلبًا|الأكثر طلبا|الأكثر رواجًا|رائج الآن|الكمية محدودة|كمية محدودة|وصل حديثًا"), name: "a demand, scarcity or arrival signal that does not rest on our own sales or stock", say: "من اختيارات " + BRAND.nameAr + " · أُضيف حديثًا · no scarcity line" },
  { re: bare("هذا اليوم فقط|اليوم فقط"), name: "«فقط» on a day's offers", say: "عروض هذا اليوم، وتنتهي عند منتصف الليل" },
  { re: bare("نعاود الاتصال|فسنذكره لك"), name: "an unconfirmed promise about the confirmation call", say: "نتصل بك على رقمك لتأكيده، ولا يُشحن الطلب قبل التأكيد" },
];

/**
 * General address, the part the verb rules below do not see (words audit, 25 Dec 2026): a feminine NOUN for the shopper
 * or for the person who answers («لجميع العميلات», «بصفتك مستهلكة», «اكتب «موظّفة»»), and two feminine commands whose
 * general form is written differently («اشترِ», «استكشف»). Checked on the dictionaries only, like HOUSE_SPELLING: a
 * product page may speak of «الطفلة» or «الأم», and its checker (feminineAddress) is unchanged.
 */
export const HOUSE_ADDRESS: { re: RegExp; name: string; say: string }[] = [
  { re: bare("[وفبلك]?(?:ال|لل)?(?:عميلة|عميلات|عميلتنا|عميلاتنا|مستهلكة|مستهلكات|متسوّقة|متسوقة|متسوّقات|متسوقات|زبونة|زبونات|موظّفة|موظفة|موظّفات|موظفات|سيدتي|عزيزتي)"), name: "a feminine noun for the shopper or the staff", say: "العملاء، مستهلكًا، موظف" },
  { re: bare("[وف]?(?:اشتري|استكشفي)(?:ه|ها)?"), name: "a feminine command", say: "اطلب الآن، تصفّح" },
];

/**
 * General address (10 Dec 2026): Yawmiyati is for everyone, so a sentence that addresses the shopper as one woman is a
 * finding. Caught: the pronoun written with its kasra («يمكنكِ», «بيتكِ»), a past verb ending in «تِ» («شعرتِ»), a
 * present verb ending in «ين» («تختارين», «تضعينه»), and the common feminine commands («اطلبي», «ضعيه», «لا تتركيه»).
 * Nouns of the pattern تفعيل and loan words that only look like such a verb are listed in TAFEEL_NOUNS.
 */
export const TAFEEL_NOUNS = new Set(("تخزين تسخين تمارين تمرين تورمالين ترامبولين تحسين توربين تزيين تكوين تباين تأمين تليين تلوين تدخين تعيين تمكين تضمين تبطين " +
  "تثمين تدوين تلقين تسكين تحصين تخمين تدشين تقنين تهجين تمتين تبيين تين تنين تسعين تلحين توطين تموين تعدين تدهين تحتين فتحتين تجويفين تمرينات").split(/\s+/).filter(Boolean));
const FEM_COMMANDS = ("اطلب أضيف اختار تسوّق تصفّح ابحث اكتشف اسأل اقرئ ابدئ وفّر جرّب شاهد أكمل تحقّق أعيد احذف راجع أرسل حاول عدّل احتفظ استخدم أدخل تأكّد اكتب اضغط انتقل " +
  "ضع ثبّت ركّب نظّف افتح شغّل اشحن افصل اغسل اضبط املئ أغلق امسح مرّر توقّف استشير اسحب انزع فكّ انتظر وصّل جفّف اترك حضّر علّق افرد أبعد ارفع اشطف أمسك قطّع حرّك " +
  "دلّك أدير وزّع رشّ أخرج اسكب بلّل افرك قيس تابع قسّم تجنّب فرّغ أزيل أطفئ اجلس أفرغ وجّه كرّر خذ صبّ اطبخ ادفع رجّ فعّل جهّز اطحن انتبه قصّ قرّب سخّن اربط اجعل اتبع افرم اخلط " +
  "حمّل مشّط دع رطّب ألصق حدّد انشر انفخ اجمع اغمس انقل غيّر عطّر راقب سرّح أوقف اقلب تعرّف تخلّص قدّم افحص قشّر احفظ لفّ شدّ").split(/\s+/);
const SUFFIX = "(?:ه|ها|هم|ني)?";
const stripMarks = (w: string) => w.replace(/[ً-ْـٰ]/g, "");
// The lists are written with their shadda, and a word is compared with its shadda kept («فعّلي» is a command, «فعلي» is
// the adjective "actual"); a command written without its shadda is caught by the spelling rule.
const keepShadda = (w: string) => w.replace(/[\u064B-\u0650\u0652\u0640\u0670]/g, "");
const FEM_COMMAND_SRC = "^[وف]?(?:" + FEM_COMMANDS.join("|") + ")ي" + SUFFIX + "$";
// «لا تتركيه», «لتحصلي», «أن تختاري»: a ت-verb ending in ي for these common stems (their general form has no ي).
const FEM_T_SRC = "^[وف]?ل?ت(?:ترك|ستخدم|حصل|ختار|لمس|تجاوز|بدئ|ضع|فتح|غسل|شحن|ملئ|تابع|تأكّد|وفّر|جد|طلب|كتب|ردّ|دفع|حتاج|شعر|مسك|ضغط|غمر|عيد|زيد|حافظ|وجّه|أخذ|حمل|نقل)ي" + SUFFIX + "$";
const FEM_COMMAND_RE = new RegExp(FEM_COMMAND_SRC), FEM_T_RE = new RegExp(FEM_T_SRC);
const FEM_IN_RE = new RegExp("^[وف]?[لس]?ت[" + AR + "]{2,8}ين" + SUFFIX + "$");
const AR_WORD = new RegExp("[" + AR + "]+", "g");
/** Words that address the shopper as a woman (they should be in the general form). */
export function feminineAddress(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(AR_WORD)) {
    const w = m[0], plain = stripMarks(w);
    if (/كِ/.test(w) || /[ء-ي]{2}تِ(?:ه|ها|هم|ني)?$/.test(w)) { out.add(w); continue; }
    if (FEM_IN_RE.test(plain)) {
      const noun = plain.replace(/^[وف]?[لس]?(?=ت)/, "").replace(/(?:ه|ها|هم)$/, "");
      if (!TAFEEL_NOUNS.has(noun) && !TAFEEL_NOUNS.has(plain) && !TAFEEL_NOUNS.has(plain.replace(/^[وفل]/, ""))) { out.add(w); continue; }
    }
    const marked = keepShadda(w);
    if (FEM_COMMAND_RE.test(marked) || FEM_T_RE.test(marked)) out.add(w);
  }
  return [...out];
}

export type LanguageFinding = { kind: "banned" | "dialect" | "spelling"; why: string; hit: string; say?: string };
/**
 * Every rule a text breaks. The market no longer changes the answer (one language rule for all five); the argument
 * stays so callers keep saying which store a text is for. `allowRealEndDate` is for the single countdown line built
 * from an approved offer's real end date. `address` adds the general-address check (feminineAddress).
 */
/**
 * The one word to write instead of a household dialect word. Without it the page writer was sent the whole category's
 * list ("الغرفة / الخزائن / … / جهاز التحكم / الأريكة") for «ريموت», could not tell which one was meant, and its one
 * paid rewrite failed the same way (model trial, 30 Nov 2026, both models).
 */
const EXACT_WORD: Record<string, string> = {
  "أوضة": "الغرفة", "دواليب": "الخزائن", "كبتات": "الخزائن", "كناتير": "الخزائن", "جرارات": "الأدراج", "شنط": "حقائب", "شنطة": "حقيبة", "جنط": "حقائب", "جنطة": "حقيبة",
  "زرار": "الزر", "تليفون": "الهاتف", "مويه": "الماء", "موية": "الماء", "ميّه": "الماء", "حوش": "الفناء", "بوكس": "العلبة", "ريموت": "جهاز التحكم", "كنب": "الأريكة",
};

export function languageFindings(text: string, _market: RuleMarket, opts: { allowRealEndDate?: boolean; address?: boolean } = {}): LanguageFinding[] {
  const out: LanguageFinding[] = [];
  for (const [re, why] of BANNED_WORDING) {
    if (why === "invented urgency" && opts.allowRealEndDate) continue;
    const hit = text.match(re);
    if (hit) out.push({ kind: "banned", why, hit: hit[0] });
  }
  for (const d of BANNED_DIALECT) {
    const hit = text.match(d.re);
    if (hit) out.push({ kind: "dialect", why: d.name, hit: hit[0], say: EXACT_WORD[hit[0].trim().replace(/^ال/, "")] ?? d.say });
  }
  for (const d of SPELLING) {
    const hit = text.match(d.re);
    if (hit) out.push({ kind: "spelling", why: d.name, hit: hit[0], say: d.say });
  }
  if (opts.address) for (const w of feminineAddress(text)) out.push({ kind: "spelling", why: "feminine address", hit: w, say: "the general form: يمكنك، اختر، تضعه (the store is for everyone)" });
  return out;
}

/**
 * The language rule as a prompt paragraph: given to every model that writes words a shopper reads
 * (product pages, the assistant's paid answers). The same text for all five stores.
 */
export const ARABIC_VOICE = [
  "Language (one rule for all five " + BRAND.nameLatin + " stores): clear, warm, simple Modern Standard Arabic that a Saudi, Emirati, Omani, Egyptian and Iraqi reader each read the same way.",
  "Correct grammar and spelling. Short sentences. Everyday words, never stiff, bureaucratic or poetic ones.",
  "The store is for everyone (men, women, families). Address the shopper in the GENERAL form, as Gulf stores do: the masculine singular used for any reader (يمكنك، لك، طلبك، بيتك، اختر، وفّر، ضعه، تحتاج), or neutral wording with no address at all. NEVER the feminine address: no «كِ», no «ـتِ», no «تختارين / تضعينه», no «اطلبي / ضعي / لا تتركيه». Do not write the pronoun's vowel (يمكنك, never يمكنكَ). Do not assume the reader is a woman or a mother: write «طفلك», «البيت», «الأسرة».",
  "No dialect and no slang at all, from any country. Never write, for example: بس، عشان، اللي، شو، شنو، وش، إيش، وين، ليش، شلون، إزاي، الحين، هسه، دلوقتي، كده، مش، مو، مب، تقدرين، أبغى، عايزة، كتير، وايد، كمان، لسه، حلو، شنطة، دولاب، or «بعد» meaning \"also\". Write: فقط، لكي، الذي/التي، ما، أين، لماذا، كيف، الآن، هكذا، ليس، يمكنك، أريد، كثيرًا، أيضًا، جميل، حقيبة، خزانة.",
  "Spelling standard: hamza where it belongs (إلى، أو، أي، أكثر) and never on a wasl word (اختر، استلام، استخدام، اسم); ة and ى in their places (هدية، في، على، إلى); tanween written before the alif (شكرًا، أيضًا، مجانًا، جدًّا); Arabic punctuation (، ؛ ؟) with no space before a mark and one after it; Western digits 0-9; no tatweel, no emoji, no exclamation marks in a row.",
  "Numbers agree with their noun: قطعة واحدة، قطعتان، 3 قطع، 11 قطعةً، 100 قطعة.",
  "Household words in their standard form only: جهاز التحكم (never ريموت), خزانة (never دولاب), حقيبة (never شنطة), الهاتف (never تليفون), الأريكة (never كنب), العلبة (never بوكس), الزر (never زرار), الغرفة (never أوضة). Keep one name for the product from the title to the last answer.",
].join(" ");

/** Kept for callers that list "dialect markers": every banned dialect entry now applies to every market. */
export const DIALECT_MARKERS: { owner: RuleMarket[]; name: string; re: RegExp }[] = BANNED_DIALECT.map((d) => ({ owner: [], name: d.name, re: d.re }));
