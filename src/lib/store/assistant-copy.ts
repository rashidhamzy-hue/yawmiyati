import type {MarketCode} from "./markets";
import {dialectOf,type TalkCopy} from "./assistant-dialect";
import type {Voice} from "./assistant-voice";
import {englishCopy} from "./assistant-english";
import {BRAND,BRAND_ASSISTANT as ASSISTANT,brandStore} from "../brand";
/** The brand word, written into each phrase below: `${B}` is the name, `${ASSISTANT}` the assistant's name (src/lib/brand.ts). */
const B=BRAND.nameAr;
/**
 * Words of the store's assistant (part of the market dictionary). One standard text for all five markets
 * (docs/ARABIC-STYLE.md), except the answers it speaks in the country's dialect (assistant-dialect.ts). Service facts (payment, delivery fee and time, returns) are never written here: the
 * assistant quotes customer-service-copy.ts word for word. Nothing in this file states a price, a fee or a promise.
 */
const base={
 title:ASSISTANT,subtitle:`مساعدتك الذكية في ${B}`,
 openLabel:`اسأل ${ASSISTANT}`,closeLabel:"إخفاء المحادثة",closeDialog:`إغلاق المحادثة مع «${ASSISTANT}»`,inputLabel:`اكتب سؤالك إلى «${ASSISTANT}»`,placeholder:"بماذا أساعدك؟",sendLabel:"إرسال السؤال",
 privacy:"أجيب من معلومات المتجر فقط. لا تكتب رقم طلبك ورقمك إلا إذا سألت عن طلبك، ولا تكتب بيانات بطاقة أبدًا.",thinking:"أبحث لك…",
 // Memory (assistant-memory.ts, 31 Dec 2026): what is kept, where and for how long, before the yes.
 memoryAsk:"هل تريد أن أتذكر المنتجات التي عرضتها عليك وطريقة كلامك لزيارتك القادمة؟ يبقى ذلك في هذا المتصفح فقط، 30 يومًا على الأكثر. لا أحفظ ما تكتبه ولا اسمك ولا رقمك.",
 memoryYes:"نعم، تذكّر",memoryNo:"لا",memoryOn:"أتذكر المنتجات التي عرضتها عليك في هذا المتصفح.",memoryForget:"انسَ ما تتذكره",memoryGone:"نسيت كل شيء. لم يبقَ في هذا المتصفح شيء من محادثتنا.",memoryFailed:"هذا المتصفح لا يسمح بحفظ شيء، ولذلك لن أتذكر شيئًا.",
 // Starting questions (26 Dec 2026). The first ones follow the store's own sections, in the store's order: a question is
 // offered only where its section is listed, so each store starts with questions it can answer (`startingQuestions`).
 suggestions:["هدية لأمي","كيف أدفع ومتى يصل الطلب؟","ما العروض الحالية؟","هل يوجد ضمان؟"] as readonly string[],
 sectionSuggestions:{cleaning:"أريد شيئًا لتنظيف الأريكة والسجاد",kitchen:"أريد شيئًا لتقطيع الخضار",car:"ماذا عندكم للسيارة؟",kids:"هدية لطفل عمره 5 سنوات",beauty:"أريد شيئًا لتصفيف الشعر",
  home:"أريد أغراضًا للرحلات",organize:"أريد ترتيب المطبخ",appliances:"أريد مروحة",grooming:"هدية لزوجي",wellness:"أريد جهاز مساج",tools:"أريد مثقابًا"} as Readonly<Record<string,string>>,
 // Gifts: one short question back when the person or a child's age is missing, answered with a tap.
 giftWho:"لمن الهدية؟",giftWhoOptions:["لرجل","لامرأة","لطفل","للبيت"] as readonly string[],
 giftAge:"كم عمر الطفل؟",giftAgeOptions:[{label:"أقل من 3 سنوات",adds:"عمره سنة واحدة"},{label:"من 3 إلى 7 سنوات",adds:"عمره 5 سنوات"},{label:"من 8 إلى 12 سنة",adds:"عمره 10 سنوات"}] as readonly {label:string;adds:string}[],
 giftLead:"اختيارات تصلح هدية:",giftNothing:"لم أجد بين منتجاتنا الآن ما يصلح هدية لهذا الطلب. تصفّح الأقسام، أو أخبرني بما يحبّه صاحب الهدية.",
 budgetOption:(amount:string)=>"أقل من "+amount,
 // Follow-ups about the products just shown.
 priceOf:(title:string,amount:string)=>"سعر «"+title+"»: "+amount+".",
 pickedLead:"هذا هو المنتج. تجد وصفه ومواصفاته في صفحته.",addLead:"يمكنك إضافته إلى السلة من هنا:",
 cheapestLead:"من الأقل سعرًا:",cheaperLead:"اختيارات أقل سعرًا:",noCheaper:"لا يوجد بين منتجاتنا ما هو أقل سعرًا من المعروض لهذا الطلب.",leastShown:"الأقل سعرًا بين ما عرضته لك:",
 moreLead:"اختيارات أخرى:",noMore:"لا توجد بين منتجاتنا اختيارات أخرى لهذا الطلب.",
 colourAnswer:"الألوان المتاحة لكل منتج مكتوبة في صفحته، ولا أعرف من هنا لونًا غير المذكور في اسم المنتج.",
 // Two products side by side: only what the store publishes about each.
 compareLead:"هذان المنتجان جنبًا إلى جنب، بالسعر المنشور لكل منهما.",compareNote:"بقية المواصفات مكتوبة في صفحة كل منتج.",comparePrice:"السعر",
 compareOne:"وجدتُ بين منتجاتنا واحدًا فقط من المنتجين اللذين سألت عنهما:",compareNone:"لم أجد بين منتجاتنا المنتجين اللذين سألت عنهما.",
 // Store questions (26 Dec 2026). Each says only what is confirmed; where nothing is confirmed, it says so.
 warrantyAnswer:"لا توجد لدينا معلومة مؤكّدة عن ضمان المنتجات، ولذلك لا أعدك بضمان. المؤكّد هو سياسة الاسترجاع:",
 originalAnswer:"لا أستطيع أن أؤكّد من هنا علامة أي منتج أو مصدره. ما نعرفه عن كل منتج مكتوب في صفحته: اسمه وصوره ومواصفاته، ولا نضيف إليه وصفًا غير مؤكّد.",
 cancelAnswer:"بعد إرسال الطلب تتلقّى اتصالًا لتأكيده، ولا يُشحن الطلب قبل التأكيد. إذا غيّرت رأيك فاذكر ذلك في الاتصال فلا يُشحن. لا توجد لدينا معلومة مؤكّدة عن الإلغاء بعد الشحن.",
 discountAnswer:"السعر المعروض في صفحة المنتج هو سعر الطلب، ولا أستطيع تغييره. تجد العروض الحالية في صفحة العروض.",
 quantityAnswer:"لبعض المنتجات سعر أقل عند شراء أكثر من قطعة، ويظهر ذلك في صفحة المنتج قبل الطلب. تختار الكمية في صفحة المنتج أو في السلة.",
 quantityThisYes:"لهذا المنتج سعر أقل عند شراء أكثر من قطعة، ويظهر في صفحته قبل الطلب.",quantityThisNo:"لا يوجد لهذا المنتج الآن سعر خاص عند شراء أكثر من قطعة. يمكنك اختيار الكمية في السلة.",
 bestsellersAnswer:"لا ننشر أرقام مبيعات، ولذلك لا أرتّب المنتجات بحسب مبيعاتها. هذه منتجات يضعها المتجر في مقدّمة اختياراته:",
 inStock:"نعم، هذا متاح لدينا الآن:",openParcel:"لا توجد لدينا معلومة مؤكّدة عن فتح الطرد قبل الدفع، ولذلك لا أعدك به.",
 found:(n:number)=>n===1?"وجدتُ لك هذا المنتج:":"وجدتُ لك هذه الاختيارات:",
 foundInBudget:(amount:string)=>"هذه اختيارات في حدود "+amount+":",
 nothingFits:"لم أجد بين منتجاتنا ما يطابق طلبك الآن. جرّب كلمة أخرى أو تصفّح الأقسام.",
 nothingInBudget:(amount:string)=>"لم أجد منتجًا يطابق طلبك في حدود "+amount+". تصفّح الأقسام أو غيّر السعر.",
 askMore:"أخبرني لمن الهدية أو ما الذي تحتاج إليه، وسأقترح عليك من المنتجات المتاحة.",
 offerHint:"سعر أقل عند شراء أكثر من قطعة",setHint:"طقم",newHint:"جديد",
 sectionsLead:`أقسام ${B}:`,offersLead:"تجد العروض والأطقم الحالية في صفحة العروض.",offersLink:"صفحة العروض",
 freeDeliveryYes:(amount:string)=>"التوصيل مجاني للطلبات من "+amount+"، وكل المنتجات تدخل في الحساب.",freeDeliveryNo:"لا يوجد عرض توصيل مجاني الآن.",
 callAnswer:"بعد إرسال الطلب تتلقّى اتصالًا على رقمك لتأكيده، ولا يُشحن الطلب قبل التأكيد.",
 priceWhere:"يظهر سعر كل منتج في صفحته بعملة المتجر. لا أذكر سعرًا أو خصمًا غير المعروض هناك.",
 dontKnow:"لا أعرف إجابة مؤكّدة عن هذا. يمكنني مساعدتك في المنتجات والدفع والتوصيل والاسترجاع.",
 // Owner, 25 Dec 2026: the one answer to a question about pain, illness, treatment, medicine, pregnancy or weight. No product follows it.
 healthAnswer:"لا أستطيع تقديم نصيحة صحية، والأفضل أن تسأل الطبيب. إذا كنت تبحث عن منتج، فاكتب اسمه وسأعرض عليك المتاح منه.",
 tooLong:"سؤالك طويل. اختصره من فضلك.",
 personForm:"اكتب رسالتك في النموذج، وسنردّ عليك.",damagedLead:"نعتذر عمّا حدث.",humanNo:"تجد تفاصيل أكثر في مركز المساعدة.",helpLink:"مركز المساعدة",
 addToCart:"أضف إلى السلة",added:"تمت الإضافة إلى السلة",
 askAboutProduct:`اسأل ${ASSISTANT} عن هذا المنتج`,searchEmptyAsk:`لم تجد ما تبحث عنه؟ اسأل ${ASSISTANT}`,
 productQuestion:(title:string)=>"أخبرني أكثر عن: "+title,
 // The answer to that question (asked from a product page's own button): her product as a card, and where its facts are.
 // Answers from the open product page's own facts (assistant-page.ts).
 pageLink:"صفحة المنتج",pageBoxLead:"تحتوي العلبة على:",pageUseLead:"طريقة الاستخدام:",pageSpec:(label:string,value:string)=>label+": "+value+".",
 pageUnknown:"لا تذكر صفحة المنتج هذه المعلومة، ولا أريد أن أخمّن. تجد كل ما نعرفه عنه في صفحته، ويمكنني إجابتك عن الدفع والتوصيل والاسترجاع.",
 productQuestionLead:"أخبرني أكثر عن: ",aboutThisProduct:"تجد وصف هذا المنتج ومواصفاته وأسئلته الشائعة في صفحته. اسألني عن الدفع أو التوصيل أو الاسترجاع.",
 greeting:(country:string)=>`أهلًا بك في ${brandStore(country)}! أنا «${ASSISTANT}»، مساعدتك الذكية`+". اسألني كما تسأل البائع في السوق: عن منتج، أو عن الدفع والتوصيل والاسترجاع.",
 emptyQuestion:"اكتب سؤالك لأساعدك.",
 // The same assistant on WhatsApp (one number for the five stores). Service facts still come from customer-service-copy.ts.
 waGreeting:`أهلًا بك في ${B}. أنا «${ASSISTANT}»، مساعدتك الذكية. اسألني عن منتج أو عن الدفع والتوصيل، أو اكتب رقم طلبك لمعرفة حالته.`,
 waWhichCountry:"إلى أي بلد تريد التوصيل؟ اكتب: السعودية، الإمارات، عُمان، مصر أو العراق.",
 waOrderAsk:"اكتب رقم الطلب كما وصلك بعد إرساله.",
 waOrderNotFound:"لم أجد طلبًا بهذا الرقم مرتبطًا برقمك. تأكّد من رقم الطلب، أو اكتب «موظف» لنساعدك.",
 waStatusPlaced:"طلبك مسجّل، وستتلقّى اتصالًا لتأكيده قبل الشحن.",waStatusConfirmed:"تم تأكيد طلبك، وهو قيد التجهيز.",waStatusShipped:"خرج طلبك للتوصيل.",waStatusDelivered:"تم توصيل طلبك.",
 waStatusClosed:"هذا الطلب مغلق الآن. اكتب «موظف» إذا أردت المساعدة.",
 waConfirmDone:"تم تأكيد طلبك، شكرًا لك. نجهّزه الآن.",waConfirmUnknown:"لم أجد طلبًا ينتظر التأكيد مرتبطًا برقمك.",
 waHandover:"حوّلتُ رسالتك إلى فريقنا، وسنردّ عليك في هذه المحادثة.",waHumanWord:"موظف",waConfirmWord:"تأكيد",waTextOnly:"أستطيع قراءة الرسائل المكتوبة فقط. اكتب سؤالك من فضلك.",
};
/** The same words in the store's standard Arabic: for the pages and the published facts, which never speak dialect. */
export const standardAssistantCopy=base;
export type AssistantCopy=Omit<typeof base,keyof TalkCopy>&TalkCopy;
const spoken=new Map<string,AssistantCopy>();
/** The one text, with the helper's own talk in the country's dialect (assistant-dialect.ts; owner, 28 Dec 2026), or in the way the customer writes. */
export function assistantCopy(market:MarketCode,voice:Voice=market):AssistantCopy{
 let hit=spoken.get(voice);
 if(!hit){hit={...base,...(voice==="en"?englishCopy:{}),...dialectOf(market,voice).talk};spoken.set(voice,hit);}
 return hit;
}
