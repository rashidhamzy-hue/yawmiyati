import type {MarketCode} from "./markets";
import {BRAND,BRAND_ASSISTANT as ASSISTANT,brandStore} from "../brand";
/** The brand word, written into each phrase below: `${B}` is the name, `${ASSISTANT}` the assistant's name (src/lib/brand.ts). */
const B=BRAND.nameAr;
/**
 * Words of the Yawmiyati assistant (part of the market dictionary). One text for all five markets
 * (docs/ARABIC-STYLE.md). Service facts (payment, delivery fee and time, returns) are never written here: the
 * assistant quotes customer-service-copy.ts word for word. Nothing in this file states a price, a fee or a promise.
 */
const base={
 title:ASSISTANT,subtitle:(country:string)=>`أساعدك في الاختيار من منتجات ${brandStore(country)}`,
 openLabel:`اسأل ${ASSISTANT}`,closeLabel:"إخفاء المحادثة",closeDialog:`إغلاق ${ASSISTANT}`,inputLabel:`اكتب سؤالك ل${ASSISTANT}`,placeholder:"بماذا أساعدك؟",sendLabel:"إرسال السؤال",
 privacy:"الإجابات من معلومات المتجر المنشورة فقط. لا تكتب بيانات شخصية أو بيانات دفع.",thinking:"أبحث لك…",
 suggestions:["هدية لأمي بسعر مناسب","كيف أدفع ومتى يصل الطلب؟","ما العروض الحالية؟","كيف أسترجع منتجًا؟"] as readonly string[],
 found:(n:number)=>n===1?"وجدتُ لك هذا المنتج:":"وجدتُ لك هذه الاختيارات:",
 foundInBudget:(amount:string)=>"هذه اختيارات في حدود "+amount+":",
 nothingFits:"لم أجد بين منتجاتنا ما يطابق طلبك الآن. جرّب كلمة أخرى أو تصفّح الأقسام.",
 nothingInBudget:(amount:string)=>"لم أجد منتجًا يطابق طلبك في حدود "+amount+". تصفّح الأقسام أو غيّر السعر.",
 askMore:"أخبرني لمن الهدية أو ما الذي تحتاج إليه، وسأقترح عليك من المنتجات المتاحة.",
 offerHint:"سعر أقل عند شراء أكثر من قطعة",setHint:"طقم",deliveryFreeHint:"التوصيل مجاني مع هذا المنتج",newHint:"جديد",
 sectionsLead:`أقسام ${B}:`,offersLead:"تجد العروض والأطقم الحالية في صفحة العروض.",offersLink:"صفحة العروض",
 freeDeliveryYes:(amount:string)=>"التوصيل مجاني عندما يبلغ مجموع المنتجات المؤهّلة للتوصيل المجاني في سلتك "+amount+".",freeDeliveryNo:"لا يوجد عرض توصيل مجاني الآن.",
 callAnswer:"بعد إرسال الطلب نتصل بك على رقمك لتأكيده، ولا يُشحن الطلب قبل التأكيد.",
 // Egypt: the fee to one named destination (the amount arrives as a counted noun: «95 جنيهًا»).
 feeTo:(place:string,amount:string)=>"رسوم التوصيل إلى "+place+" "+amount+".",
 priceWhere:"يظهر سعر كل منتج في صفحته بعملة المتجر. لا أذكر سعرًا أو خصمًا غير المعروض هناك.",
 dontKnow:"لا أعرف إجابة مؤكّدة عن هذا. يمكنني مساعدتك في المنتجات والدفع والتوصيل والاسترجاع.",
 // Owner, 25 Dec 2026: the one answer to a question about pain, illness, treatment, medicine, pregnancy or weight. No product follows it.
 healthAnswer:"لا أستطيع تقديم نصيحة صحية، والأفضل أن تسأل الطبيب. إذا كنت تبحث عن منتج، فاكتب اسمه وسأعرض عليك المتاح منه.",
 tooLong:"سؤالك طويل. اختصره من فضلك.",
 humanYes:"في هذا الموضوع تواصل مع فريقنا على واتساب.",humanLink:"تواصل معنا على واتساب",humanNo:"تجد تفاصيل أكثر في مركز المساعدة.",helpLink:"مركز المساعدة",
 addToCart:"أضف إلى السلة",added:"تمت الإضافة إلى السلة",
 askAboutProduct:`اسأل ${ASSISTANT} عن هذا المنتج`,searchEmptyAsk:`لم تجد ما تبحث عنه؟ اسأل ${ASSISTANT}`,
 productQuestion:(title:string)=>"أخبرني أكثر عن: "+title,
 // The answer to that question (asked from a product page's own button): her product as a card, and where its facts are.
 // Answers from the open product page's own facts (assistant-page.ts).
 pageLink:"صفحة المنتج",pageBoxLead:"تحتوي العلبة على:",pageUseLead:"طريقة الاستخدام:",pageSpec:(label:string,value:string)=>label+": "+value+".",
 pageUnknown:"لا تذكر صفحة المنتج هذه المعلومة، ولا أريد أن أخمّن. تجد كل ما نعرفه عنه في صفحته، ويمكنني إجابتك عن الدفع والتوصيل والاسترجاع.",
 productQuestionLead:"أخبرني أكثر عن: ",aboutThisProduct:"تجد وصف هذا المنتج ومواصفاته وأسئلته الشائعة في صفحته. اسألني عن الدفع أو التوصيل أو الاسترجاع.",
 greeting:(country:string)=>`أهلًا بك في ${brandStore(country)}`+". اسألني عن منتج، أو عن الدفع والتوصيل والاسترجاع.",
 emptyQuestion:"اكتب سؤالك لأساعدك.",
 // The same assistant on WhatsApp (one number for the five stores). Service facts still come from customer-service-copy.ts.
 waGreeting:`أهلًا بك في ${B}. اسألني عن منتج أو عن الدفع والتوصيل، أو اكتب رقم طلبك لمعرفة حالته.`,
 waWhichCountry:"إلى أي بلد تريد التوصيل؟ اكتب: السعودية، الإمارات، عُمان، مصر أو العراق.",
 waOrderAsk:"اكتب رقم الطلب كما وصلك بعد إرساله.",
 waOrderNotFound:"لم أجد طلبًا بهذا الرقم مرتبطًا برقمك على واتساب. تأكّد من رقم الطلب، أو اكتب «موظف» لنساعدك.",
 waStatusPlaced:"طلبك مسجّل، وسنتصل بك لتأكيده قبل الشحن.",waStatusConfirmed:"تم تأكيد طلبك، وهو قيد التجهيز.",waStatusShipped:"خرج طلبك للتوصيل.",waStatusDelivered:"تم توصيل طلبك.",
 waStatusClosed:"هذا الطلب مغلق الآن. اكتب «موظف» إذا أردت المساعدة.",
 waConfirmDone:"تم تأكيد طلبك، شكرًا لك. نجهّزه الآن.",waConfirmUnknown:"لم أجد طلبًا ينتظر التأكيد مرتبطًا برقمك على واتساب.",
 waHandover:"حوّلتُ رسالتك إلى فريقنا، وسنردّ عليك هنا.",waHumanWord:"موظف",waConfirmWord:"تأكيد",waTextOnly:"أستطيع قراءة الرسائل المكتوبة فقط. اكتب سؤالك من فضلك.",
};
export type AssistantCopy=typeof base;
export const assistantCopy=(_market:MarketCode):AssistantCopy=>base;
