import type {MarketCode} from "./markets";
/**
 * Words of the Yawmiyati assistant (part of the market dictionary). One text for all five markets
 * (docs/ARABIC-STYLE.md). Service facts (payment, delivery fee and time, returns) are never written here: the
 * assistant quotes customer-service-copy.ts word for word. Nothing in this file states a price, a fee or a promise.
 */
const base={
 title:"مساعدة يومياتي",subtitle:(country:string)=>"أساعدكِ في الاختيار من منتجات يومياتي "+country,
 openLabel:"اسألي مساعدة يومياتي",closeLabel:"إخفاء المحادثة",closeDialog:"إغلاق المساعدة",inputLabel:"اكتبي سؤالكِ لمساعدة يومياتي",placeholder:"بماذا أساعدكِ؟",sendLabel:"إرسال السؤال",
 privacy:"الإجابات من معلومات المتجر المنشورة فقط. لا تكتبي بيانات شخصية أو بيانات دفع.",thinking:"أبحث لكِ…",
 suggestions:["هدية لأمي بسعر مناسب","كيف أدفع ومتى يصل الطلب؟","ما العروض الحالية؟","كيف أسترجع منتجًا؟"] as readonly string[],
 found:(n:number)=>n===1?"وجدتُ لكِ هذا المنتج:":"وجدتُ لكِ هذه الاختيارات:",
 foundInBudget:(amount:string)=>"هذه اختيارات في حدود "+amount+":",
 nothingFits:"لم أجد بين منتجاتنا ما يطابق طلبكِ الآن. جرّبي كلمة أخرى أو تصفّحي الأقسام.",
 nothingInBudget:(amount:string)=>"لم أجد منتجًا يطابق طلبكِ في حدود "+amount+". تصفّحي الأقسام أو غيّري السعر.",
 askMore:"أخبريني لمن الهدية أو ما الذي تحتاجين إليه، وسأقترح عليكِ من المنتجات المتاحة.",
 offerHint:"سعر أقل عند شراء أكثر من قطعة",setHint:"طقم",deliveryFreeHint:"التوصيل مجاني مع هذا المنتج",newHint:"جديد",
 sectionsLead:"أقسام يومياتي:",offersLead:"تجدين العروض والأطقم الحالية في صفحة العروض.",offersLink:"صفحة العروض",
 freeDeliveryYes:(amount:string)=>"التوصيل مجاني عندما يبلغ مجموع المنتجات المؤهّلة للتوصيل المجاني في سلتكِ "+amount+".",freeDeliveryNo:"لا يوجد عرض توصيل مجاني الآن.",
 callAnswer:"بعد إرسال الطلب نتصل بكِ على رقمكِ لتأكيده قبل الشحن. إذا لم تردّي نعاود الاتصال، ولا يُشحن الطلب قبل التأكيد.",
 dontKnow:"لا أعرف إجابة مؤكّدة عن هذا. يمكنني مساعدتكِ في المنتجات والدفع والتوصيل والاسترجاع.",
 tooLong:"سؤالكِ طويل. اختصريه من فضلكِ.",
 humanYes:"في هذا الموضوع تواصلي مع فريقنا على واتساب.",humanLink:"تواصلي معنا على واتساب",humanNo:"تجدين تفاصيل أكثر في مركز المساعدة.",helpLink:"مركز المساعدة",
 addToCart:"أضيفي إلى السلة",added:"تمت الإضافة إلى السلة",viewProduct:"التفاصيل",
 askAboutProduct:"هل لديكِ سؤال عن هذا المنتج؟ اسألي مساعدة يومياتي",searchEmptyAsk:"لم تجدي ما تبحثين عنه؟ اسألي مساعدة يومياتي",
 productQuestion:(title:string)=>"أخبريني أكثر عن: "+title,
 // The answer to that question (asked from a product page's own button): her product as a card, and where its facts are.
 productQuestionLead:"أخبريني أكثر عن: ",aboutThisProduct:"تجدين وصف هذا المنتج ومواصفاته وأسئلته الشائعة في صفحته. اسأليني عن الدفع أو التوصيل أو الاسترجاع.",
 greeting:(country:string)=>"أهلًا بكِ في يومياتي "+country+". اسأليني عن منتج، أو عن الدفع والتوصيل والاسترجاع.",
 emptyQuestion:"اكتبي سؤالكِ لأساعدكِ.",
 // The same assistant on WhatsApp (one number for the five stores). Service facts still come from customer-service-copy.ts.
 waGreeting:"أهلًا بكِ في يومياتي. اسأليني عن منتج أو عن الدفع والتوصيل، أو اكتبي رقم طلبكِ لمعرفة حالته.",
 waWhichCountry:"إلى أي بلد تريدين التوصيل؟ اكتبي: السعودية، الإمارات، عُمان، مصر أو العراق.",
 waOrderAsk:"اكتبي رقم الطلب كما وصلكِ بعد إرساله.",
 waOrderNotFound:"لم أجد طلبًا بهذا الرقم مرتبطًا برقمكِ على واتساب. تأكّدي من رقم الطلب، أو اكتبي «موظّفة» لنساعدكِ.",
 waStatusPlaced:"طلبكِ مسجّل، وسنتصل بكِ لتأكيده قبل الشحن.",waStatusConfirmed:"تم تأكيد طلبكِ، وهو قيد التجهيز.",waStatusShipped:"خرج طلبكِ للتوصيل.",waStatusDelivered:"تم توصيل طلبكِ.",
 waStatusClosed:"هذا الطلب مغلق الآن. اكتبي «موظّفة» إذا أردتِ المساعدة.",
 waConfirmDone:"تم تأكيد طلبكِ، شكرًا لكِ. نجهّزه الآن.",waConfirmUnknown:"لم أجد طلبًا ينتظر التأكيد مرتبطًا برقمكِ على واتساب.",
 waHandover:"حوّلتُ رسالتكِ إلى فريقنا، وسنردّ عليكِ هنا.",waHumanWord:"موظّفة",waConfirmWord:"تأكيد",waTextOnly:"أستطيع قراءة الرسائل المكتوبة فقط. اكتبي سؤالكِ من فضلكِ.",
};
export type AssistantCopy=typeof base;
export const assistantCopy=(_market:MarketCode):AssistantCopy=>base;
