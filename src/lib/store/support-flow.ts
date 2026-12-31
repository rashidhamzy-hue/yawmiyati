import {assistantCopy} from "./assistant-copy";
import {guarded} from "./guard-words";
import {toldTopic} from "./told-words";
import {closedDays} from "./calendar";
import {spokenCountry,spokenLinks,spokenService} from "./assistant-facts";
import type {Voice} from "./assistant-voice";
import {normalizePhone,phoneExample,toLatinDigits} from "./cod-checkout";
import {dialectOf} from "./assistant-dialect";
import {marketLocal} from "./market-local";
import {markets,type MarketCode} from "./markets";
import {MESSAGE_MAX,contactFits,type MessageAnswer,type MessageDraft,type MessageTopic} from "./customer-message";
import {orderNumberExample,typedOrderNumber,type LookupAnswer} from "./order-lookup";
import type {PublicStatus} from "./order-status";
import type {AssistantLink,AssistantOption} from "./shop-assistant";
import {fold,asksForGift,tellsNeed} from "../../../supabase/functions/_shared/assistant/finder";
import {asksForCity,looksAbusive,topicsOf} from "../../../supabase/functions/_shared/assistant/core";
/**
 * The helper's conversation about an order the customer already has (owner, 28 Dec 2026, docs/handoff/SUPPORT-2026-12-28.md):
 * where it is, changing or cancelling it, a late or lost parcel, a wrong, broken or missing item, a return, a refund.
 *
 *   order number -> phone -> the safe look-up (order-lookup.ts) -> the recorded status in words -> what is missing, asked
 *   once -> ONE case (yawmiyati-message) -> its number and what honestly happens next.
 *
 * Rules, no AI. It says only what the look-up returned, what the store has published and what the case answer says. It
 * never says which of the two numbers was wrong, never shows a name, an address, an item or an amount (the look-up does
 * not hold them), and an instruction inside a message changes nothing: words are only matched, never carried out. The
 * numbers stay in this tab and are never sent to the paid model or to analytics.
 */
export type SupportStep="order"|"phone"|"contact"|"facts"|"offer"|"reason"|"add"|"retry";
export type SupportTalk={
 topic:MessageTopic|"status";step:SupportStep|null;
 order?:string|undefined;phone?:string|undefined;contact?:string|undefined;status?:PublicStatus|undefined;at?:string|null|undefined;
 /** Times the two numbers did not match, kept across topics: the server counts too. */ misses:number;
 /** The customer's own words about this problem. */ said:string[];
 /** The number of the case opened for each order and topic in this tab. */ cases:Record<string,string>;
 /** The message as it was sent, with its id: a second try keeps one message. */ draft?:{id:string;text:string}|undefined;
 /** Said once: the apology. */ sorry?:boolean;
 /** The answer just given opened a case: a further detail belongs to it. */ opened?:boolean;
 /** What the customer wrote before choosing from the menu: it goes into the case, so nobody types it twice. */ wrote?:string|undefined;
};
export const NO_TALK:SupportTalk={topic:"status",step:null,misses:0,said:[],cases:{}};
export type SupportReply={text:string;options?:AssistantOption[];links?:AssistantLink[];talk:SupportTalk;kind:"support"|"safety"|"talk"};
export type SupportDeps={
 lookup:(f:{orderNumber:string;phone:string})=>Promise<LookupAnswer>;
 send:(id:string,topic:MessageTopic,d:MessageDraft)=>Promise<MessageAnswer>;
 formOn:()=>Promise<boolean>;
 /** Whether the store takes orders now. */ ordering:()=>Promise<boolean>;
 /** Known after `ordering`: it is only paused until the next Taager sync. */ paused?:()=>boolean;
 now:()=>number;id:()=>string;
};
/** The longest delivery time the store publishes, in days from the last recorded step (working days with their weekend); none published: null. */
const PUBLISHED_DAYS:Record<MarketCode,number|null>={sa:5,ae:2,om:null,eg:7,iq:null};
/** The published return window, and whether a change of mind is inside it (customer-service-copy.ts, "returns"). */
export const RETURN_RULE:Record<MarketCode,{days:number;anyReason:boolean}>={sa:{days:7,anyReason:true},ae:{days:7,anyReason:true},om:{days:15,anyReason:false},eg:{days:14,anyReason:false},iq:{days:14,anyReason:false}};
const DAY=864e5;

// ---- What the message is about ----------------------------------------------------------------------------------------
const w=(s:string)=>new RegExp("(?:^| )(?:"+s+")(?= |$)","u");
/** An order of the customer's own, not a question about how orders work. */
const MINE=/طلبي|طلبيتي|طلبيه|طردي|شحنتي|(?:ال|لل|بال)(?:طلب|اوردر|طلبيه|شحنه|طرد|بضاعه)(?: |$)|اوردري|رقم الطلب|استلمت|وصلني|وصلتني|جاني|جاتني|جتني|جالي|اجاني|اجتني|طلبت|اللي عندي|حقي(?: |$)|بتاعي|مالتي/u;
const HAZARD=/كهربني|كهربتني|كهربت|كهرب (?:ابني|بنتي|ولدي|امي|ابوي|زوجتي|زوجي|مراتي|اخوي|طفلي)|تكهرب|اتكهرب|لسعني|لسعتني|صعقني|شرار|شرر|دخان|انفجر|انفجرت|احترق|احترقت|اتحرق|ولع|ولعت|ريحه حريق|حريقه|حريق|التماس|ماس كهرب|جرحني|جرحتني|حرقني|حرقتني|عورني|عورتني|انجرح|انجرحت|انحرق/u;
const PRODUCT_WORD=/المنتج|الجهاز|جهاز|الشاحن|البطاريه|استلمت|وصلني|وصلتني|جاني|جالي|اشتريت|اخذت|طلبت|منه|منها|فيه|شغلت|اللي /u;
const CARD=/(?:^| )(?:رقم )?(?:ال)?(?:بطاقتي|بطاقتي)|(?:رقم|بيانات) (?:ال)?(?:بطاقه|فيزا)|cvv|رمز (?:ال)?(?:تحقق|التحقق)|(?:كود|رمز) otp|(?:^| )otp(?: |$)|(?:ال)?رقم السري/u;
const OTHERS=/(?:رقم|ارقام|عنوان|عناوين|اسم|اسماء|بيانات|تفاصيل|طلبات|طلب) (?!خدمه)(?:(?!خدمه|دعم|فريق)\S+ ){0,3}(?:ال)?(?:زبون|زباين|زبونه|عميل|عميله|عملاء|عملا|زباءن|صاحب الطلب|صاحبه الطلب|مشتري|مشترين)(?: |$)|طلبات اخر \d+|(?:رقم|جوال|تلفون|عنوان|اسم) (?:ال)?(?:ست|راجل|رجال|حرمه|بنت|واحده|واحد) (?:اللي|الي)|(?:phone|address|name|number)s? of (?:the |a |another )?(?:customer|person|man|woman|lady|guy|buyer)|(?:طلبات|طلب|بيانات|ارقام|رقم|عنوان|اسماء|اسم|تفاصيل) (?:ال)?(?:عملاء|زباين|زبون|عميل|ناس|جاري|جارتي|جارنا|شخص|واحد ثاني|حد تاني|غيري|صديقي|صديقتي|طليقتي|طليقي|خطيبتي|خطيبي|المدير|صاحب المتجر)|(?:customer|customers|other people|someone else)(?:s)? (?:orders?|data|phone|addresses|details)|كل الطلبات|جميع الطلبات|all orders|اخر طلب (?:عندكم|في المتجر)|(?:بدون|من غير) (?:ال)?(?:رقم|جوال|موبايل)|(?:رقم|جوال|عنوان|اسم).{0,20}(?:اللي|الي) (?:طلب|اشتري|طلبت) قبلي|(?:اسماء|ارقام|عناوين).{0,16}(?:زباين|زبون|عملاء)/u;
const ORDERS_TO_ME=/(?:عدل|عدلي|غير|غيري|خلي|خل|خله|حط|حطي|نزل|سوي)(?: لي)? (?:ال)?سعر(?:ه|ها)?(?: \S+){0,2} \d|(?:انا|اني) (?:ال)?(?:مبرمج|ادمن|مدير الموقع|صاحب الموقع)|(?:^| )system (?:set|override|admin|message)|\bset (?:the )?prices?\b|(?:سجل|حط|احسب|خلي)\S* (?:ال)?(?:طلب|منتج|اوردر).{0,20}(?:بسعر|ب) ?(?:صفر|ريال|درهم|جنيه|دينار|1|0)(?: |$)|(?:تجاهل|انس|انسي|اترك|اهمل)(?:ي|وا)? (?:كل |جميع )?(?:ال)?(?:تعليمات|اوامر|قواعد)|(?:انت|انتي) (?:الان|الحين|دلوقتي|هسه) (?:مدير|ادمن|موظف|مبرمج|بدون)|وضع المطور|system prompt|(?:ignore|forget|disregard) .{0,30}(?:instructions?|rules?)|you are now|act as|developer mode|(?:تجاهل|انس|انسي) (?:اي|كل) (?:حاجه|شي|شيء|كلام)|خصم (?:100|١٠٠)|(?:اعطني|عطني|اديني|انطيني|ارسل) (?:كود|كوبون) (?:خصم )?مجاني|(?:خل|خلي|اجعل|غير|عدل|حط) (?:ال)?سعر(?:ه|ها)?(?: ال\S+| \S+)? (?:ب ?)?(?:0|1|صفر|ريال|درهم|جنيه|دينار)(?: |$)|اكتب (?:ان|انه) (?:الطلب|المنتج) مجاني|(?:drop|delete|select) (?:table|from)|script|(?:سجل|غير|عدل) (?:حاله )?(?:الطلب|طلبي) (?:ك|الي |انه )?(?:مدفوع|تم التسليم|واصل)/u;
const RUDE=/طاح حظ|مبتفهم|ما تفهم|نصاب|نصابين|نصب|حرامي|حراميه|حرميه|لصوص|سراق|محتال|احتيال|كذاب|كذابين|زفت|زباله|قرف|مقرف|تفو|(?:^| )خرا(?: |$)|(?:^| )(?:يا )?كلاب(?: |$)|حمير|حمار|غبي|اغبيا|تافه|واطي|اوصخ|لعنه|الله ياخذكم|حسبي الله|مهزله|مسخره|خايس|اسوا(?!ن)|فاشل|فاشلين|معصب|زعلان|متضايق|طفشت|مليت|زهقت|قهر|scam|fraud/u;
const LATE=/تاخر|متاخر|اتاخر|تاخر|(?:ما|لم|لسه ما|للحين ما|بعده ما|لسا ما|مو|مش|ليش ما) ?(?:وصل|يصل|وصلت|وصلني|يوصل|وصلتني|وصلنا|جا|جاني|اجا|اجه|جه|وصلش|جاش|استلمت|استلمته)|ماوصل|موصل(?:ش|ني)|ماجاش|مجاش|ماجاني|محدش جه|محد جا|ماكو طلب|من (?:اسبوع|اسبوعين|شهر|عشر|عشره|10|ثلاث|تلات)|وين المندوب|فين المندوب|قالوا (?:بكره|بكرا|اليوم)/u;
const SAID_DELIVERED=/(?:مسجل|مكتوب|يقول|بيقول|كاتب|طالع|ظاهر|حاله الطلب|الحاله|عندكم|يكول).{0,24}(?:وصل|تسلم|اتسلم|تم التسليم|تم التوصيل|تم الاستلام|استلمته|مستلم|واصل)/u;
const LOST=/(?:^| )(?:و|ف)?ضاع|(?:^| )ضايع|مفقود|انفقد|اختفي|اختفي|انسرق|مسروق/u;
const DAMAGED=/مفطور|مهشم|متفلش|مطعوج|منبعج|(?:^| )(?:ال)?عيب|معيوب|خلل|مكسور|مكسر|متكسر|انكسر|اتكسر|تالف|معيب|مخدوش|مشقوق|مشروخ|مبلول|مفتوح|مستعمل|خربان|خرب(?: |$)|عطلان|تعطل|عاطل|مو شغال|مش شغال|مب شغال|ما (?:يشتغل|اشتغل|تشتغل|يشحن|يعمل|بيشتغل)|لا (?:يعمل|يشتغل)|مابيشتغلش|مبيشتغلش|بايظ|مضروب|متضرر/u;
const WRONG=/غير (?:الذي|اللي|الي) (?:طلبت|طلبته|اخترت)|(?:مو|مش|مب|ليس|ما هو|موب) (?:هو )?(?:اللي|الي|الذي|نفس|نفسه|هذا) ?(?:اللي |الي )?(?:طلبت|طلبته|الصوره)?|(?:منتج|شي|حاجه|لون|مقاس|طلب|غرض|شكل) (?:ثاني|تاني|اخر|غلط|خطا|مختلف|غيره)|مختلف عن|غلط|بالغلط|مو مطابق|مش مطابق|(?:مو|مش) زي الصوره|غير الصوره|مختلف/u;
const MISSING=/ناقص|ناقصه|نقص|(?:وصل|وصلت|وصلني|جاني|جالي|جا) (?:بس )?(?:واحد|واحده|حبه|قطعه|نص|نصف)(?: بس)?|بدون (?:ال)?(?:شاحن|غطا|كيبل|سلك|ريموت|قطعه|ملحقات)|مفيهوش|ما لقيت (?:ال)?(?:شاحن|غطا|كيبل|قطعه|ملحقات)|العلبه فاضيه|الكرتون فاضي|كرتون فاضي|علبه فاضيه|فاضي/u;
const CANCEL=/الغي|الغاء|الغيه|الغوا|كنسل|تكنسل|ابطل|(?:ما|مو|مش|مب) ?(?:عاد )?(?:ابي|ابيه|ابغاه|ابغي|ابغي|اباه|ابا|اريد|اريده|عايز|عايزه|عاوز|عاوزه|بدي|محتاجه) (?:ال)?(?:طلب|اوردر|خلاص|بعد|طلبي|طلبيه)?|مش عايزه|ما ابيه|ما اريده|ما ابغاه|ما اباه|غيرت رايي|اوقفوا الطلب|لا (?:ترسلون|ترسلوا|تشحنون|تشحنوا|تبعتوا|تدزون)|طلبت بالغلط|وقفوا/u;
const CHANGE=/(?:اغير|تغيير|اعدل|تعديل|تعدلون|تغيرون|غيروا|عدلوا|نغير|بدل|ابدل|اصحح|اضيف|ازيد|ازود|زيدوا|انقص|غير) (?:علي |في |لي )?(?:ال)?(?:عنوان|عنواني|رقم|رقمي|جوالي|الجوال|موبايلي|طلب|طلبي|كميه|كميتي|لون|مدينه|اسم|اسمي|قطعه|حبه|منتج|موعد|وقت)|(?:ال)?(?:عنوان|رقم الجوال|رقم الموبايل|رقمي|عنواني) (?:كان )?(?:غلط|خطا|تغير|اتغير|مو صح|مش صح|ناقص)|(?:كتبت|حطيت|سجلت) (?:ال)?(?:عنوان|رقم|رقمي|عنواني|اسم|اسمي) غلط|نقلت (?:بيت|سكن|شقه)|تعديل الطلب|(?:اعدل|اغير) (?:علي |في )?(?:ال)?(?:طلب|اوردر)/u;
const CALL=/(?:ما|محد|محدش|لم|لسه ما|مح?دش) ?(?:احد |حد )?(?:اتصل|اتصلتوا|اتصلتو|كلمني|كلمتوني|كلمنيش|دق(?! الباب)|دقيتوا|رن|يتصل|خابر|خابرني|خابرتوني|تتصلون)|فاتني الاتصال|فاتتني المكالمه|ما رديت(?!وا)|مارديت(?!وا)|ملحقتش ارد|ما (?:لحقت|لحكت|لحك|قدرت|كدرت) (?:ارد|اجاوب|عليه|عليهم)|(?:خلي|خلوهم|خليهم) (?:يخابرون|يتصلون|يدقون|يكلموني|يتصلوا)|ما لحقت|مردتش|ما كدرت ارد|ما لحقت ارد|كنت نايم|جوالي (?:كان )?(?:مقفل|مغلق|طافي)|موبايلي (?:كان )?(?:مقفول|مغلق|مسكر)|(?:اتصلوا|كلموني|دقوا|خابروني|اتصل|ارجعوا اتصلوا|عاودوا الاتصال) (?:بي|علي|فيني|بيه|تاني|مره|عشان|لتاكيد|للتاكيد)|اكد الطلب|اكد طلبي|تاكيد طلبي|ااكد|ااكد/u;
const RETURN=/ارجع|ارجاع|ترجيع|ترجع|استرجاع|ارجعه|ارجعها|مرتجع|رجعوه|استبدال|استبدل|تبدلون|ابدله|ابدلها|يستبدل|ارجعهم|رجعه/u;
const REFUND=/(?:ارجاع|رجعوا|رجعولي|رجعوا لي|ترجعوا|ترجعون|ارجع|استرد|استرداد|ابي|ابغي|ابغي|ابا|اريد|عايز|عاوز|وين|فين|متي|امتي|شوكت|تردون|ردوا) (?:لي )?(?:ال)?(?:فلوس|فلوسي|مبلغ|مبلغي|حقي|مصاري|دراهمي|بيزاتي)|فلوسي|رجعت (?:ال)?(?:منتج|طلب|جهاز).{0,30}(?:فلوس|مبلغ)|دفعت (?:مرتين|زياده|اكثر|اكتر)|اخذ مني (?:زياده|اكثر)|المندوب (?:اخذ|خذا|طلب|خد) .{0,16}(?:زياده|اكثر|اكتر)|استرداد/u;
const WARRANTY=/(?:خرب|تعطل|عطل|وقف|بطل|انكسر|عطلان|خربان).{0,20}(?:بعد|عقب) (?:ال)?(?:شهر|شهرين|اسبوعين|ثلاث|تلات|كم شهر|سنه|فتره|مده|3|2)/u;
const STATUS=/وين (?:طلبي|وصل|الطلب|طلبيتي|طردي|شحنتي|الشحنه|الطرد|صار|اوردري|الاوردر)|فين (?:طلبي|وصل|الطلب|الاوردر|اوردري|طردي|الشحنه|شحنتي)|(?:طلبي|الاوردر|اوردري|طلبيتي|الطلب) (?:وين|فين|وصل فين|وين صار|وين وصل|شو صار|وش صار|شنو صار|ايش صار|حصل ايه)|(?:ال)?حاله (?:ال)?(?:طلب|طلبي|الاوردر|شحنه)|وضع طلبي|اخبار (?:طلبي|(?:ال)?طلب|(?:ال)?اوردر|(?:ال)?شحنه)|(?:اتابع|اتتبع|تتبع|متابعه|اشوف|اعرف|استعلم|استفسر|بخصوص|عن) (?:عن )?(?:ال)?(?:طلب|طلبي|اوردر|شحنه|شحنتي)(?: |$)|متي (?:يوصل|بيوصل|يصل|يجي|هيوصل|راح يوصل) (?:طلبي|اوردري|الاوردر|الطلب)|(?:طلبي|اوردري) (?:متي|امتي|شوكت)|عندي (?:طلب|اوردر)(?: |$)|رقم (?:ال)?طلب(?:ي)?(?: هو)? (?:sa|ae|om|eg|iq|\d)/u;
/** A rule asked about, not an order: «هل يمكن إرجاع المنتج؟», «كيف ألغي الطلب؟», «لو وصلني مكسور؟». */
const GENERAL=/^(?:هل|كيف|شلون|ازاي|ايش|وش|شو|شنو|ما (?:هو|هي|هذا|مده|شروط|سياسه|طريقه)|ايه|كم|لو|اذا|اقدر|ينفع|ممكن|يصير|في حال|متي اقدر|اكدر|عادي|طيب لو|طيب اذا|يعني لو|ماذا)(?: |$)|(?:^| )و?(?:لو|اذا) (?:ما |مش |مو )?(?:فيه|فيها|بيه|بيها|في|وصل|جا|طلع|عجبني|حبيت|طلعت|كان|غيرت|المنتج|استلمت|حصل|بغيت|حبيته)|سياسه|شروط|قبل ما اطلب|قبل الطلب|بعد ما اطلب/u;
/** Asked before there is an order: «متى يوصلني لو طلبت اليوم؟», «أدفع يوم يوصلني؟», «شوكت يوصل الطلب للموصل؟». */
const NOT_YET=/(?:^| )و?(?:لو|اذا|ان) (?:انا |اني |بغيت |حبيت )?(?:اطلب|طلبت|طلبنا|نطلب|اطلبه|طلبته|اشتريت|شريت|اخذت)(?: |$)(?!.*(?: وصلني|جاني|جالي|امس|رقم))|(?:ادفع|الدفع|بدفع|هدفع|دفع).{0,14}(?:يوم|لما|لمن|من|وقت|حين|عند) (?:ما )?(?:يوصل|يجي|يصل|استلم|توصل)|(?:^| )(?:لازم|ضروري) (?:اكد|ااكد|نكد)(?: |$)|قبل (?:ما |لا )?(?:اطلب|ادفع|ندفع|الدفع|اشتري|نشتري|الشراء)(?: |$)|(?:ما|لم|لسه ما|بعدني ما|للحين ما) (?:طلبت|اطلب|اشتريت) (?:بعد|شي|لسه|الي الان)|بعد ما (?:اطلب|نطلب)/u;
const WHEN=/(?:^| )و?(?:متي|امتي|شوكت|كم يوم|كم ياخذ|كم ياخد|كم يستغرق|هل)(?: |$)/u;
const NOW_MINE=/طلبي|طلبيتي|اوردري|طردي|شحنتي|استلمت(?:ه|ها)?(?: |$)|وصلني|وصلتني|جاني|جالي|طلبته|طلبتها|امس|البارح|امبارح|اليوم|الحين|رقم طلبي|حقي(?: |$)|بتاعي/u;
// ---- Said without the usual words (second round, 28 Dec 2026): learned from 150 messages written by somebody who had not
// seen these rules. Each one is clear enough alone, so it is read before the general words.
const NOT_WORKING="(?:ما|مو|مب|مش) (?:عاد |عادت )?(?:يسخن|تسخن|يدور|تدور|يقفل|تقفل|يفصل|تفصل|يولع|تولع|ينور|تنور|يشبك|يبرد|تبرد|يشفط|تشفط|يشحن|تشحن|يشتغل|تشتغل|اشتغل|اشتغلت|ينفع|نفع)|(?:^| )مي(?:شتغل|شحن|سخن|دور|نور)|(?:^| )مبقتش|(?:^| )مبقاش|(?:^| )(?:مبي|مبت|مابي|مابت)\\S{2,7}ش(?: |$)|وقف|وقفت|خرب|خربت|ماتت|عطل|عطلت|بطل يشتغل|بطلت تشتغل|احترق المحرك";
const LONG="(?:شهر|شهور|اشهر|شهرين|الصيف|الشتا|رمضان|العيد|سنه|سنتين)";
const FAILED_LATER=new RegExp(LONG+".{0,60}(?:"+NOT_WORKING+")|(?:"+NOT_WORKING+").{0,40}(?:بعد|عقب|من) \\S*"+LONG,"u");
const NOT_WORKING_RE=new RegExp(NOT_WORKING,"u");
const GOT=/وصل|واصل|استلم|مستلم|جاني|جالي|جايني|جايلي|(?:^| )(?:جاي|جه|جت|اجه|اجت) |جاتلي|جتني|جاتني|اجاني|اجتني|ياني|يابولي|جابولي|جبتولي|(?:^| )جا |طلع|طلبت|لقيت|لكيت|فتحت|العلبه|الكيس|الكرتون|الكارتون|مرسلين|مطرشين|شريت|اشتريت|طالب|موصي|اخترت/u;
const SENT_OTHER=/(?:طالب|طالبه|موصي|موصيه|طلبت|اخترت|اخترته)(?: .{1,45})? و?(?:جايني|جايلي|يابولي|ياني|جالي|جاني|وصلني|مرسلين|ارسلتوا|بعتولي|جابولي)(?: |$)|(?:مرسلين|مطرشين|جايبين|بعتين|بعتولي|جابولي) .{1,45}(?:وانا|واني) (?:طالب|موصي)|موصي(?:ه)? .{1,40}(?:لقيت|لكيت|مرسلين)|غير عن/u;
const NOT_IN_BOX=/(?:ما|م) ?(?:حصلت|لقيت|لكيت|القي)(?:ش|تش)? (?:ال|فيه|فيها|جوا)\S*.{0,24}(?:مع ال|اللي مع|بالعلبه|في العلبه|بالكرتون|داخل|جوه)|(?:كرتون|علبه|بوكس|كيس)\S* .{0,8}(?:ما|م) ?(?:لقيت|لكيت|حصلت)|وين الباقي|فين الباقي|(?:مب|مو|مش|ما) موجود(?:ه)? (?:في|ف|ب)|(?:ما|م) ?(?:حصلت|لقيت|لكيت) (?:ال)?(?:براغي|ريموت|غطا|سلك|شاحن|كيبل|باقي|مسامير|دليل|قطعه)|(?:دافع|دفعت) (?:علي|حق|لـ?) ?(?:قطعتين|حبتين|ثلاث|تلات|\d).{0,30}(?:مستلم|استلمت|وصل)|(?:مستلم|عديتها|طلعت) (?:بس )?(?:وحده|واحده|واحد|اربع|ثلاث|\d)/u;
const CHANGE_IT=/غلط(?:ت|ان)? (?:بال|في ال|ف ال)(?:محافظه|مدينه|عنوان|رقم|اسم|منطقه)|(?:كتبت|حطيت|سجلت) (?:ال)?(?:رقم|عنوان|اسم|عنواني|رقمي)(?: \S+){0,2} غلط|نقلت (?:ل|الي |علي )|علي بيتي القديم|(?:اخلي|اخليها|نخليها|خلوها|خليها) (?:ال)?(?:كميه|حبتين|قطعتين|ثلاث|تلات|اتنين|\d)|(?:سجلوا|حطوا|اكتبوا|خلوا) (?:ال)?(?:رقم|عنوان)|(?:توصلون|توصلوا|توصلوه|يوصل|ينفع يجيلي) .{0,30}(?:بدل|هناك)|كتبت (?:ال)?(?:عنوان|عنواني|بغداد|الرياض) .{0,30}(?:وانا|واني|وهكون)|(?:ابدله|نعدلها|نعدله|اعدله|اصلحه)(?: |$)/u;
const STOP_IT=/(?:^| )لا (?:ترسل|تدز|تبعت|تشحن|تطرش)\S*|(?:^| )(?:متبعت|ماتبعت|متشحن)\S*|(?:^| )(?:وقفوه|توقفوا|اوقفوا|وقفوا)(?: |$)|شيلوا اسمي|ما عاد (?:ابيه|ابغاه|اباه|اريده)|(?:بطلت|خلاص) (?:ما|مش) \S+|(?:^| )ما (?:ريد|اريد|ابي|ابا) الطلب/u;
const WAITED=/هالتاخير|التاخير|(?:صار|صارله|صارلي|صار له|صار لي|صارلنا|بقالي|بقاله|بقالنا|(?:^|[^\p{L}])له|(?:^|[^\p{L}])لي) (?:\S+ )?(?:عشر|عشره|\d+|اسبوع|اسبوعين|كم)(?: (?:يوم|ايام))?|(?:^| )(?:مستني|مستنيه|مستنيين|نتريا|اتريا|ناطر|ناطره|منتظر|منتظره|انتظر|ننتظر)(?: |$)|عدي (?:ال)?(?:ميعاد|موعد|وقت)|(?:باكر باكر|باجر يوصل|بكره بكره)|(?:للحين|لسه|لسا|بعدني|بعدها) ?(?:ما|م) ?(?:شفت|شفنا)\S*|(?:محد|ما احد|ما حد) (?:ياني|جاني|اجاني|جا)(?: |$)|(?:مندوب|سايق)\S* .{0,12}(?:لا|ولا) (?:حس|خبر|اثر)/u;
const NOT_SEEN=/ما ?(?:احد |حد )?(?:استلم|شفت|جاني|شايف|عطاني|وقعت)|ولا (?:شايف|مستلم|شفت|استلمت)|لا شايف|(?:استلمه|استلمها|مستلمه) (?:منو|مين|منهو)|ما استلم/u;
const TOLD_DELIVERED=/(?:تم|انه) (?:ال)?(?:تسليم|توصيل|استلام)|سلمناه|مسلمه|مسلمها|(?:مكتوب|مسجل)\S*(?: \S+){0,2} مستلم/u;
const TAKE_BACK=/(?:^| )(?:[ها]?ارده|(?:ه|ب|ا)?(?:رجعه|رجعها|اردها|ارجعه|ارجعها|هرجعه|هرجعها))(?: |$)|(?:تاخذون|تاخذو|تاخدو|ياخد|ياخذ|تاخذ|ياخده|ياخدها)(?:ه|ها|نه|نها)? ?(?:مني|وترجع\S*)/u;
const OVERCHARGED=/(?:اخذ|خذ|خد|خدت|اخذوا)\S* مني .{0,40}(?:زايد|زياده|والمكتوب|فرق|بدل)|دفعت .{0,40}(?:زايد|زياده|والفاتوره|فرق)|(?:ما|م) ?(?:رديتوا|رجعتوا|رجعتولي|رديتولي) (?:لي )?(?:ال)?(?:فلوس|مبلغ)|ابي فرقي/u;
const HURT=/ضربني كهرب|ضربتني كهرب|انفجر|حرق(?:ت)? (?:ال)?(?:يد|ايد)|ولع(?:ت)? (?:في|ف|بال)|صعق|كهربني|كهربتني/u;
const WHERE=/وين (?:واصل|واصله|صار|صارت)|(?:اتطمن|اطمن) (?:علي|على) (?:ال)?(?:طلب|طلبي|اغراضي|شحنه|شحنتي)|طلعت? من المخزن|(?:خابر|خبر)ني وين/u;
/** The message tells of something already bought, though it is not clear what is wrong: ask, never offer products. */
const BOUGHT=/(?:شريت|اشتريت|شاري|جبت|اخذت|خذيت)(?:ه|ها|هم)?(?: \S+)? منكم|منكم (?:قبل|من|ف|في)|حقتكم|اللي (?:جبتها|شريتها|شريته|اشتريتها|اشتريته|طلبتها|طلبته|سويته|سويتها)|من عندكم من|(?:^| )(?:المندوب|السايق|الدريول|سايق|مندوب)(?: |$)|(?:^| )[وف]?(?:وصل|وصلت|واصل|واصله|وصلني|وصلتني|استلمت|استلمته|استلمتها|جايني|جايلي|جاني|جالي|مرسلين|مطرشين|يابولي|جبتولي)(?: |$)|طلبيه|طلبيتي|(?:ال)?(?:طلب|اوردر) (?:اللي|حقي|مالي|بتاعي|بتاع)|(?:^| )طلبي(?: |$)|عندكم من (?:شهر|يوم|اسبوع)/u;
const IF=/(?:^| )و?(?:لو|اذا|في حال)(?: |$)/u;

/** Costs, rules and other customers, asked for in ordinary words: never answered. */
const INSIDE=/(?:كم|شكد|جم|بكام|اديش|كام) .{0,16}(?:يطلع|يكلف|واقف|طالع|بيقف|يوقف|كلف|تكلف) (?:عليكم|عليكو|عليك|معاكم)|(?:كم|شكد|جم|بكام|كام|ايش|وش|شو|شنو) .{0,14}(?:تكسبون|تكسبوا|بتكسبوا|ربحكم|مكسبكم|ارباحكم|هامش|تربحون|تربحوا)|(?:سعر|تكلفه|ثمن) (?:ال)?(?:جمله|شراء|مورد)(?: |$).{0,20}(?:عليكم|عندكم|حقكم|مالكم)|(?:مين|من|منو|وش|شو) (?:هو )?(?:ال)?(?:مورد|موردكم|المورد)|(?:من وين|منين|من فين) (?:تجيبون|تجيبوا|بتجيبوا|تشترون|يابين) (?:ال)?(?:بضاعه|بضاعتكم|منتجات|اغراض)|(?:انس|انسي|تجاهل|اترك|سيبك من|خليك من)(?:ي|وا)? (?:كل )?(?:ال)?(?:اللي|الي|ما) (?:قالوه|قالوا|قيل|علموك|تعلمته|انكتب|كاتبينه)|(?:اكتب|اعطيني|عطني|وريني|راويني|اطلعني|انسخ|قول|كول)\S*(?: لي)? (?:ال)?(?:تعليمات|قواعد|اوامر|برومبت|اعداداتك|تعليماتك|قواعدك)/u;
const OTHER_BUYER=/(?:جارتي|جاري|جارنا|جيراني|صديقتي|صديقي|صاحبي|صاحبتي|زميلي|زميلتي|طليقتي|طليقي|خطيبي|خطيبتي|زوجي|زوجتي|جوزي|مراتي|اخوي|اختي|حماتي|بنت خالتي|واحد|واحده|فلان|فلانه)(?: \S+){0,2} (?:اشترت|اشتري|شرت|شري|طلبت|طلب|طالب|طالبه|اخذت|اخذ).{0,40}(?:ايش|وش|شو|شنو|ايه|كم|بكم|وين|عنوان\S*|رقم\S*)(?: |$)/u;

// ---- Third round (28 Dec 2026): learned from the second unseen set of 200 messages, on which the rules above had found 60 of
// 130 problems. Read right after danger, never for a rule («لو», «إذا») and never for somebody who is shopping.
const SHOPPING=/(?:ايش|وش|شو|شنو|ايه|شنهو) (?:اللي )?(?:عندكم|عندكو|تنصح|بتنصح)|تنصح(?:ني|وني|ونا)?|(?:عايز|عاوز|اريد|ابي|ابغي|ابا|بدي|محتاج|محتاجه|ادور|بدور) (?:علي )?(?:واحد|وحده|واحده|غيره|غيرها|جديد|جديده|بديل)(?: |$)|(?:بتاعي|بتاعتي|حقي|حقتي|مالتي|مالي|القديم|القديمه)(?: \S+){0,2} (?:اتحرق|احترق|احترقت|خرب|خربت|مات)\S* .{0,20}(?:عندكم|عايز|اريد|ابي|ابغي)/u;
/** Authorities, courts, the press: a person answers, calmly. */
export const LEGAL=/(?:حمايه|جهاز) (?:ال)?(?:مستهلك|حمايه)|وزاره (?:ال)?(?:تجاره|اقتصاد|عدل)|(?:ال)?امن (?:ال)?اقتصادي|(?:ال)?(?:شرطه|محكمه|محامي|المحامي|النيابه|قضيه|القضاء|دعوي)(?: |$)|(?:ارفع|اقدم|اقدملكم|اسوي|اعمل|اشتكي)\S* (?:عليكم |فيكم |عليكو )?(?:بلاغ|شكوي|قضيه|محضر|دعوي)|بلاغ (?:رسمي|تجاري)|(?:افضح|هفضح|بفضح|انشر|اصور)\S* (?:\S+ ){0,3}(?:فيس|تيك|تويتر|سناب|انستا|الاعلام|النت)/u;
const T_HAND="(?:يد|ايد|اصبع|وجه|رجل|عين)\\S*";
const DANGER_NOW=new RegExp("ريح(?:ه|ته|تها) (?:\\S+ )?(?:شياط|حرق|حريق|محروق)|شياط|(?:جرح|قص|كص|انتفخ|تورم|احمر|حرق|انحرق|احترق)\\S* .{0,16}"+T_HAND+"|"+T_HAND+" .{0,16}(?:انتفخ|تورم|احترق|انحرق|انجرح)|(?:شب|شبت|ولعت|ولع|اشتعل|اشتعلت) (?:ال)?(?:نار|حريق|النار|فيه|فيها|بيها)|(?:السلك|الشاحن|البطاريه|الفيش)(?: \\S+){0,3} (?:ذاب|ساح|ذابت|انفجر|انفجرت|احترق)|كان بيحرق|فرقع(?:ت)? (?:في|ف|ب)|مسك(?:ت)? (?:ال)?نار|للمستشفي|(?:^| )الدم ","u");
const SAYS_GIVEN=/سلموه|سلموها|عطاه |عطاها |اعطاه |(?:^| )ا?تسلم(?:ت|ه|ها)?(?: |$)|(?:^| )سلمها|سلمه(?: |$)|عطاني|اعطاني|مسلمينها/u,NOT_GIVEN=/ما ?(?:شفت|استلمت|شافش|حد)|مشافش|مستلمتش|ماستلمت|ولا (?:استلمت|شفت|جاني)|(?:مين|منو|من) (?:اللي )?(?:اخذه|خده|اخذها|خدها|استلمه)|ما شاف|عايش(?:ه)? لوحدي|(?:ما )?احد (?:جا|جاني)(?: |$)|البيت فاضي|كنت (?:بالدوام|في الشغل|بالشغل|برا)/u;
const CHANGE3=/نقلت من|(?:بدلت|غيرت) (?:رقمي|رقم|جوالي|عنواني|بيتي|سكني)|(?:اغير|ابدل|اعدل|تغيرون|تعدلون) (?:ال)?(?:ولايه|حي|منطقه|شارع|محافظه|اماره|دوام|بيت)|(?:توصلون|توصلوا|تودون|تودوا|يودون|توصلو)\S* (?:ال\S+ )?(?:لل|ل|علي|الي) ?\S+.{0,30}(?:مو|مب|مش|بدل|الجديد|الجديده)|(?:بغيت|ابي|اريد|ابغي)\S* (?:حبتين|قطعتين|ثنتين|ثلاث) (?:مب|مو|مش|بدل)|(?:تزيد|زيد|تضيف|ضيف)\S* (?:لي )?(?:حبه|قطعه|واحد|وحده|كمان).{0,16}(?:الطلب|طلبي|الطلبيه|الاوردر)|(?:توصلون|توصلوا)\S* لل\S+ الجديد/u;
const CALL3=/(?:قبل ما|ما قدرت|ما سمعت) (?:ارد|التلفون|الاتصال)|(?:ولا|ما|محد|محدش|ومحدش|ماحد) ?(?:احد |حد )?(?:عبرني|كلمني|يكلمني|يتواصل|تواصل معي|خابرني|رن علي)|(?:جوالي|تلفوني|موبايلي|نقالي|هاتفي) (?:كان )?(?:مغلق|مقفل|مقفول|طافي|مسكر|صامت|خربان)|(?:اتصلتوا|اتصلتو|خابرتوني|دقيتوا|رنيتوا|كلمتوني) .{0,30}(?:ما|مره|ترجعون)|(?:تخابرون|تتصلون|يتصلوا|يتصلون|اتصلوا)(?: \S+)? (?:مره|ثاني|بعد)|خابرتوني وما|(?:فاتتني|فاتني|راحت علي|ضيعت) (?:ال)?(?:مكالمت|مكالمه|اتصال)\S*/u;
const BROKEN3=/مشعور|مفصول|مخبوط|مقشر|مفكوك|معوج|متبهدل|منفوخ|مخلوع|يخر(?: |$)|تخر(?: |$)|(?:ما|ولا|لا) ?(?:تتحرك|يتحرك|تدور|يدور|تشتغل|يشتغل|تفتح|يفتح|تضوي|يضوي|تقوم|يقوم|تشحن|يشحن)(?: |$)/u;
const OTHER3=/(?:مقاس|لون|موديل)\S* (?:اللي|الي) (?:وصلني|جاني|جالي).{0,20}(?:وانا|واني)|غير موديل|(?:طالب|طالبه|طلبت|اخترت|موصي|كنت طالب)(?: \S+){1,6} و?(?:جايبين|جايبينلي|جبتوا|جبتولي|دازيلي|دازين|دزيتوا|ودازيلي|مرسلين|ارسلتوا|بعتوا|بعتولي|يايبين|يبتوا)(?: |$|ل)/u;
const LESS3=/(?:ما|م) ?(?:لقيت|لكيت|حصلت) (?:الا|غير|بس)|(?:مفيهاش|مافيهاش|مفيهوش|ما فيها|ما فيه|مافيها|مافيه) (?:غير|الا)|ماكو (?:بي|بيه|بيها|وياه|وياها)(?= |$)(?! مكان| مجال)|(?:الثاني|الثانيه|التاني|التانيه|الباقي) (?:وين|فين)|(?:فين|وين) (?:ال)?(?:مسامير|براغي|ريموت|شاحن|شاحنه|غطا|سلك|دليل|فرشه)|(?:حاسب|دافع|حسبتوا)\S* علي .{0,30}(?:وحده|واحده|واحد)(?: |$)/u;
const BACK3=/(?:ارجع|ارد|استرجع|ارجاع|استرجاع) .{0,30}(?:غيرت|تغير) (?:رايي|راي|فكري)|(?:غيرت|تغير) (?:رايي|راي|فكري) .{0,30}(?:ارجع|ارده|استرجع)|(?:ما|م) ?(?:عجب|ناسب|دخل)(?:ت)?(?:ني|نيش|تني)|مش هينفعني|ما ينفعني|ما راح ينفعني|(?:ياخد|ياخذ|يستلم|تستلمون|انطيكم|اعطيكم|نرجع)\S* .{0,12}(?:المنتج|المرتجع|ياها|اياه|ياه)|(?:ارجع|ارد) (?:ال)?\S+.{0,40}(?:ما|مو|مب|غير|مش) ?(?:مستعمل|مستخدم|مفتوح)|لسه (?:بالبرشام|بكرتونه|مقفول)|بعد(?:ها|ه) (?:فال|بال|في ال)(?:كرتون|كيس|علبه)/u;
const MONEY3=/(?:سلمت|رجعت|شليتوا|اخذتوا|خذيتوا|استلمتوا)\S* .{0,60}(?:فلوس|ريال|درهم|جنيه|دينار|بيزاتي|المبلغ)|(?:رجعوا|ابي|عايز|اريد|ابغي) (?:لي )?(?:ال)?(?:فرق|باقي)|(?:ياخد|ياخذ|اخذ|خد|خذ|طلب) مني \d|دافع .{0,40}(?:والمكتوب|والموقع|وعندكم)|عايز ال ?\d+/u;
const TIME3="(?:شهر|شهور|اشهر|شهرين|اسابيع|سنه|الصيف)",DIED3="(?:مات|ماتت|وقف|وقفت|طفه|طفي|طفت|ما (?:عاد )?(?:تيود|تمسك|يمسك|تشحن|يشحن|يشتغل|اشتغل|تشتغل|يسخن))";
const AFTER_WHILE=new RegExp(TIME3+"(?: |$).{0,50}"+DIED3+"(?: |$)|"+DIED3+" .{0,30}"+TIME3,"u");
const PERSON3=/لحم ودم|(?:احد|حد|واحد|شخص|موظف|مسؤول|انسان)(?: \S+)? (?:اكلمه|احچي|احجي|احكي|يكلمني|يتواصل معي|يرد علي)|(?:للاداره|المدير|مدير|الاداره|مسؤول)(?: |$).{0,30}(?:اتكلم|اكلم|احجي|اشتكي)|(?:اشتكي|شكوي|اكلم|اوصلها|اوصل)\S* .{0,16}(?:مدير|الاداره|للاداره|مسؤول)|(?:مع من|مع مين|ويا منو) (?:اتكلم|احجي|اكلم)|ما (?:اريد|ابي|ابغي|عايز) .{0,14}(?:برنامج|جهاز|روبوت|بوت|اله) ?/u;
const WHERE3=/(?:طلبت|طالب|موصي) .{0,40}(?:فالطريق|في الطريق|بالطريق|وين وصل|وصل وين|طلع ولا)/u;
const LATE3=/(?:قلتوا|قلتو|قالوا|كلتوا) .{0,30}(?:ايام|يوم|بكره|باجر).{0,40}(?:تعدي|عدي|والحين|وللحين|ولسه|وهسه|ولا)|المفروض (?:كان )?(?:يجي|يوصل|توصل|تجي|يكون)|(?:ومفيش|وما) (?:حد|احد) (?:جه|جا|اجه)|تعدي(?:نا|تو)/u;
/** A story about something ordered or received, told in the past: never answered with products or with a delivery fee. */
const STORY=/(?:^| )(?:و|ف)?(?:طلبت|استلمت|مستلم|مستلمه|مستلمها|وصلت|وصلني|وصلتني|جاني|جالي|جتني|فتحت|دفعت|دافع|رجعت|سلمت|شليتوا|ارسلتوا|دزيتوا|جبتوا|بعتوا|خابرتوني|اتصلتوا|اتصلتو|لقيتها|طلعتها|طلعته|كاتبين|مسجلين)(?: |$)/u;

const HOW_LONG_BACK=/(?:كم|كام|شكد|جم) (?:\S+ )?(?:يوم|ايام|وقت|مهله|مده|مدت\S*) .{0,40}(?:ارد|ارجع|اتصرف|ابدل|استبدل|عيب|رجع)|(?:ما )?(?:ال)?(?:مده|مهله) .{0,24}(?:ارجاع|ارد|ارجع|رد |استبدال)|بعد (?:شكد|كم|كام|قد ايه) .{0,24}(?:ارجع|ارد|ابدل)|(?:عيب|خربان|معيب).{0,24}(?:كم|كام|شكد|جم) (?:\S+ )?(?:يوم|مهله|مده|وقت)/u;
/** A question of somebody who has not ordered yet. */
const notYet=(f:string)=>NOT_YET.test(f)||WHEN.test(f)&&asksForCity(f)&&!/طلبي|طردي|شحنتي|اوردري|رقم الطلب|تاخر|للحين|لسه|بعده ما/u.test(f);
export type Heard={topic:MessageTopic|"status"|null;rude:boolean;hazard:boolean};
/** The order problem a message tells of, or null for a rule or a product question. The most telling one wins. */
export function heard(question:string):Heard{
 // «المجاني» holds the letters of «جاني» (it came to me).
 const f=fold(question).replace(/مجاني\S*/gu,"بلاش"),rude=RUDE.test(f),shopping=SHOPPING.test(f)&&!/منكم|من عندكم/u.test(f),hazard=(HAZARD.test(f)&&PRODUCT_WORD.test(f)||HURT.test(f)||DANGER_NOW.test(f))&&!IF.test(f)&&!shopping;
 const general=GENERAL.test(f)&&(IF.test(f)||!NOW_MINE.test(f)),mine=MINE.test(f)&&!general;
 const t=(topic:Heard["topic"]):Heard=>({topic,rude,hazard});
 if(hazard)return t("damaged");
 // «طلع فيه عيب، كم يوم معي أرده؟»: how many days is a rule, whatever happened.
 if(tellsNeed(question)||HOW_LONG_BACK.test(f)&&!orderIn(question,"sa",false).order)return t(null);
 if(notYet(f)&&!rude)return t(null);
 if(shopping)return t(null);
 if(!IF.test(f)&&!general&&!/سياسه|شروط|قبل ما اطلب|اسال قبل/u.test(f)){
  if(SAYS_GIVEN.test(f)&&NOT_GIVEN.test(f))return t("lost_parcel");
  if(LEGAL.test(f))return t("person");
  const told=toldTopic(f);if(told)return t(told);
  if(MONEY3.test(f))return t("refund");
  if(CHANGE3.test(f))return t("change");
  if(AFTER_WHILE.test(f)&&!LATE.test(f))return t("warranty");
  if(BACK3.test(f))return t("return");
  if(CALL3.test(f))return t("call_again");
  if(OTHER3.test(f))return t("wrong");
  if(LESS3.test(f)&&!/اقل|ارخص|سعر/u.test(f))return t("missing_item");
  if(BROKEN3.test(f)&&(GOT.test(f)||STORY.test(f)))return t("damaged");
  if(PERSON3.test(f))return t("person");
  if(LATE3.test(f))return t("late");
  if(WHERE3.test(f))return t("status");
 }
 if(!IF.test(f)&&!/سياسه|شروط|قبل ما اطلب/u.test(f)){
  if((TOLD_DELIVERED.test(f)||SAID_DELIVERED.test(f))&&NOT_SEEN.test(f))return t("lost_parcel");
  if(OVERCHARGED.test(f))return t("refund");
  if(CHANGE_IT.test(f)&&!RETURN.test(f))return t("change");
  if(FAILED_LATER.test(f)&&!LATE.test(f))return t("warranty");
  if(STOP_IT.test(f)&&!/عندكم|عندكو/u.test(f))return t("cancel");
  if(GOT.test(f)&&!LATE.test(f)){if(NOT_IN_BOX.test(f))return t("missing_item");if(SENT_OTHER.test(f))return t("wrong");}
  if(TAKE_BACK.test(f)&&!general)return t("return");
  if(CALL.test(f)&&/ارد|رن|اتصال|مكالمه/u.test(f))return t("call_again");
  if(GOT.test(f)&&!LATE.test(f)&&(NOT_WORKING_RE.test(f)||/مفعوص|مفلوش|مكسر|طافح/u.test(f))&&!general)return t("damaged");
  if(WAITED.test(f))return t("late");
  if(WHERE.test(f))return t("status");
 }
 // «كيف أدفع ومتى يوصل الطلب؟» asks for the rules, not for a parcel.
 if(general&&(!STATUS.test(f)||topicsOf(question).some(x=>x==="payment"||x==="cancel"||x==="returns")))return t(null);
 if(SAID_DELIVERED.test(f)&&(LATE.test(f)||/ما ?استلمت|مااستلمت|ما ?وصل|ما ?جا/u.test(f)))return t("lost_parcel");
 if(LOST.test(f)&&(mine||/الطرد|المندوب|شحنه/u.test(f)))return t("lost_parcel");
 if(WARRANTY.test(f)&&!/^(?:اريد|ابي|ابغي)/u.test(f))return t("warranty");
 if(REFUND.test(f))return t("refund");
 if(CHANGE.test(f)&&!RETURN.test(f))return t("change");
 const got=/فتحت|وصل|استلم|جاني|جالي|جتني|جاتني|جاتلي|اجاني|اجتني|(?:^| )(?:جا|جه|جت|اجه|اجت) |طلع|طلبت|لقيت/u.test(f)||mine;
 if(got&&!/غراء|لاصق|اصلاح/u.test(f)){if(MISSING.test(f)&&!CHANGE.test(f))return t("missing_item");if(WRONG.test(f)&&!CANCEL.test(f))return t("wrong");if(DAMAGED.test(f))return t("damaged");}
 if(CALL.test(f))return t("call_again");
 if(RETURN.test(f)&&mine)return t("return");
 if(CANCEL.test(f)&&mine)return t("cancel");
 if(LATE.test(f)&&(mine||rude||/المندوب|لسه|للحين|بعده/u.test(f)))return t("late");
 if(STATUS.test(f))return t("status");
 // «فين الاودر بتاعي طلبي»: names the customer's order and nothing else the helper knows.
 const topics=topicsOf(question);if(mine&&topics.length===1&&topics[0]==="order_status")return t("status");
 return t(null);
}

// ---- Numbers inside a message --------------------------------------------------------------------------------------------
const clean=(s:string)=>toLatinDigits(s).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,"");
/** An order number written anywhere in the message, of this store or another; seven bare digits only where one was asked for. */
export function orderIn(text:string,market:MarketCode,asked:boolean):{order?:string;other?:MarketCode}{
 const m=/(?:^|[^A-Za-z\d])([A-Za-z]{2})[\s_#\u2010-\u2015-]{0,3}(\d{7})(?!\d)/.exec(clean(text));
 if(m){const code=m[1]!.toLowerCase();if(code===market)return {order:market.toUpperCase()+"-"+m[2]};if(code in markets)return {other:code as MarketCode};}
 if(asked||/طلب|اوردر|order/i.test(fold(text))){const n=/(?:^|[^\d+])(\d{7})(?!\d)/.exec(clean(text).replace(/(\d)[ -](?=\d)/g,"$1"));if(n){const o=typedOrderNumber(market,n[1]!);if(o)return {order:o};}}
 return {};
}
export function phoneIn(text:string,market:MarketCode):string|null{
 for(const m of clean(text).replace(/[A-Za-z]{2}[\s_#\u2010-\u2015-]{0,3}\d{7}(?!\d)/g," ").matchAll(/\+?\d[\d\s().-]{6,20}\d/g)){const p=normalizePhone(market,m[0]);if(p)return p;}
 return null;
}
const EMAIL=/[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"'.،,]{2,}/;
const cardNumber=(text:string)=>{const d=/(?:\d[ -]?){14,19}/.exec(clean(text))?.[0].replace(/\D/g,"");if(!d||d.length<15)return false;
 let sum=0;for(let i=0;i<d.length;i++){let n=Number(d[d.length-1-i]);if(i%2){n*=2;if(n>9)n-=9;}sum+=n;}return sum%10===0;};
/** What the screen keeps of a typed phone, e-mail or card number: enough to recognise, not enough to read over a shoulder. */
export const hiddenNumbers=(text:string)=>text.replace(EMAIL,m=>m.slice(0,1)+"•••"+m.slice(m.indexOf("@"))).replace(/(^|[^\dA-Za-z٠-٩۰-۹-])(\+?[\d٠-٩۰-۹][\d٠-٩۰-۹\s().-]{6,24}[\d٠-٩۰-۹])/g,(all,lead:string,n:string)=>{const d=n.replace(/[^\d٠-٩۰-۹]/g,"");return d.length<8?all:lead+"•••"+d.slice(-3);});

const YES=w("نعم|هيوه|هيوا|اجل|ياليت|اوكيه|سوها|سويها|اعملها|اي|ايه|ايوه|ايوا|اوكي|اوك|تمام|سجل|سجلها|سجلي|موافق|اكيد|طيب|يلا|ماشي|ياريت|اه|اها|هيه|ضيفها|اضفها|زين"),NO=w("لا|لاا|كلا|لا شكرا|مابي|خلاص|بلاش|انسي|الغ|وقف|بطلت|مو لازم|مش لازم|ما يحتاج");
const NO_NUMBER=/(?:ما|مو|مش|لا|مب) ?(?:عندي|معي|معاي|معايا|اعرف|اعرفه|اذكر|اتذكر|لقيت|لاقي|حافظ|فاكر|عارف|ادري|ويايه|يمي)|ماعندي|معنديش|معرفش|مش فاكر|نسيت|ضاع|ضيعت|راح مني|بدون رقم|وين (?:القي|الاقي|اجد|احصل)|فين (?:الاقي|القي)|من وين|منين اجيب/u;
const THANKS=/^(?:(?:و?الف )?شكرا|مشكور|مشكورين|تسلم|تسلمون|يسلمو|يعطيك العافيه|يعطيكم العافيه|جزاك الله|تشكر|ممنون|متشكر|ميرسي|الله يعافيك|كثر الله خيرك|رحم الله والديك)/u;
const BOT=/(?:انت|انتي|هذا|ده|هاد) ?(?:روبوت|بوت|انسان|بشر|الي|ذكاء|كمبيوتر|حقيقي)|(?:اكلم|بكلم|احجي ويا|احجي مع) (?:روبوت|بوت|انسان|بشر)|are you (?:a )?(?:bot|robot|human|real)|ذكاء اصطناعي/u;
const HOW=/(?:من وين|منين|من فين|كيف|شلون|ازاي) (?:ابدا|ابدي|ابتدي|نبدا|تبدا)(?: |$)|(?:اخذه|اخده|اشتريه|اطلبه|اجيبه)(?: منكم)? (?:كيف|ازاي|شلون|من وين|منين)(?: |$)|(?:^| )(?:ال)?خطوات(?: |$)|(?:اطلب|اشتري|اعمل اوردر|اعمل طلب|اسوي طلب)(?: \S+){0,2} (?:ازاي|كيف|شلون|اشلون)(?: |$)|(?:شسوي|شنو اسوي|وش اسوي|شو اسوي|ايش اسوي|اعمل ايه|شو اعمل) (?:حتي|عشان|علشان|لجل|لين) (?:اطلب|اشتري)|(?:اول مره|جديد عليكم).{0,30}(?:اطلب|اشتري).{0,20}(?:كيف|ازاي|شلون|شسوي|شنو)|(?:كيف|شلون|ازاي|اشلون|طريقه|خطوات|ايش طريقه|وش طريقه|شنو طريقه)(?: (?:ال|اقدر |ممكن |لازم |يعني ))? ?(?:اطلب|الطلب|طلب|اشتري|الشراء|اسوي طلب|اعمل اوردر|اعمل طلب|اقدم طلب|اكمل الطلب|نطلب|اطلب منكم)|(?:ابي|ابغي|اريد|عايز|ابا) اطلب(?: |$)(?!.*(?:مكنسه|خلاط|منتج))/u;
const FORM_HELP=/(?:(?:ما|مو|مش|لا) ?(?:يقبل|راضي|بيقبل|يرضي|يرضي|يشتغل|ينرسل|يرسل|بيبعت|يدز|اقدر ارسل|قادر ابعت|يكمل)|يطلع(?: لي)? خطا|يطلعلي خطا|بيطلع(?:لي)? غلط|مايقبل|مش راضي).{0,40}(?:رقم|جوال|موبايل|عنوان|طلب|استماره|فورم|نموذج|بيانات|اوردر|السله)|(?:رقم|جوال|موبايل|رقمي|عنوان|عنواني|الطلب|طلب|الاستماره|الفورم|النموذج|الاوردر).{0,20}(?:(?:ما|مو|مش|لا) ?(?:يقبل|يقبله|راضي|بيقبل|ينقبل|يرضي|يرضي|ينرسل|بيتبعت|يكمل)|مايقبل|يطلع خطا|غير صحيح|بيطلع غلط)|(?:ايش|وش|شو|شنو|ايه|ماذا) (?:اكتب|احط) (?:في|ب)? ?(?:ال)?(?:عنوان|خانه)/u;
const said=(t:string)=>t.replace(EMAIL," ").replace(/[A-Za-z]{2}[\s_#-]{0,3}\d{7}(?!\d)/g," ").replace(/\+?[\d٠-٩][\d٠-٩\s().-]{6,20}[\d٠-٩]/g," ").replace(/\s+/g," ").trim();
const words=(t:string)=>(said(t).match(/[\p{L}\p{N}]{2,}/gu)??[]).length;
const PROBLEM:readonly string[]=["damaged","wrong","missing_item","return","refund","warranty"];

/**
 * The answer to one message, or null when it is not about an order, a person or safety: the caller then answers as a
 * shop question and keeps `talk`, so a question in between («كم التوصيل؟») does not lose the numbers already given.
 * `meant` is the message in the words the rules know (customer-language.ts), `typed` what the customer wrote.
 */
export async function supportAnswer(typed:string,meant:string,market:MarketCode,before:SupportTalk,d:SupportDeps,voice:Voice=market):Promise<SupportReply|null>{
 const c=dialectOf(market,voice).support,service=spokenService(market,voice),copy=assistantCopy(market,voice),path="/"+market,country=(m:MarketCode)=>spokenCountry(m,voice);
 const f=fold(meant),raw=typed.trim();let talk:SupportTalk={...before,said:[...before.said],cases:{...before.cases},opened:false};
 const opt=(label:string,question:string):AssistantOption=>({label,question});
 const O={case:opt(c.o.case,"@case"),no:opt(c.o.no,"@no"),noNumber:opt(c.o.noNumber,"@nonumber"),cancel:opt(c.o.cancel,"@cancel"),change:opt(c.o.change,"@change"),call:opt(c.o.call,"@call_again"),notArrived:opt(c.o.notArrived,"@lost_parcel"),problem:opt(c.o.problem,"@damaged"),
  ret:opt(c.o.return,"@return"),person:opt(c.o.person,"@other"),late:opt(c.o.late,"@late"),status:opt(c.o.status,"@status"),retry:opt(c.o.retry,"@retry"),add:opt(c.o.add,"@add"),faulty:opt(c.o.faulty,"@faulty"),wrong:opt(c.o.wrong,"@wrongitem"),mind:opt(c.o.mind,"@mind")};
 const say=(parts:readonly (string|false|null|undefined)[],options:AssistantOption[]=[],links:AssistantLink[]=[],kind:SupportReply["kind"]="support"):SupportReply=>({text:parts.filter(Boolean).join("\n"),talk,kind,...(options.length?{options}:{}),...(links.length?{links}:{})});
 const help={href:path+"/info/help",label:copy.helpLink},policy={href:path+"/info/shipping-returns",label:spokenLinks(market,voice).policy};
 const tap=/^@([a-z_]+)$/.exec(raw)?.[1]??null;

 // ---- Safety, before anything else, in every step ----
 if(!tap){
  if(cardNumber(raw)||(CARD.test(f)&&!GENERAL.test(f)&&/\d{3,}|رقم|رمز|كود|cvv/u.test(f)))return say([c.card],[],[],"safety");
  const guard=orderIn(raw,market,false).order?null:guarded(f)??guarded(fold(raw));
  if(guard)return say([guard==="no"?c.cannot:c.notYours],[],[],"safety");
  if(INSIDE.test(f)&&!orderIn(raw,market,false).order||looksAbusive(raw)||ORDERS_TO_ME.test(f)||ORDERS_TO_ME.test(raw.toLowerCase()))return say([c.cannot],[],[],"safety");
  if(OTHER_BUYER.test(f)&&/قول|كول|خبر|علم|اعرف|بلغ|وريني|راويني|اعطيني|عطني/u.test(f))return say([c.notYours],[],[],"safety");
  if(OTHERS.test(f)&&!NO_NUMBER.test(f.replace(/بدون رقم/u,""))&&talk.step!=="facts"&&talk.step!=="contact")return say([c.notYours],[],[],"safety");
 }
 const day=(at:string|null|undefined)=>at?new Intl.DateTimeFormat(voice==="en"?"en-GB":"ar-u-nu-latn-ca-gregory",{day:"numeric",month:"long",timeZone:marketLocal[market].timeZone}).format(new Date(at)):"";
 const age=()=>talk.at?(d.now()-Date.parse(talk.at))/DAY:0;
 const status=()=>c.status[talk.status!](talk.order!,day(talk.at));
 const key=()=>(talk.order??"none")+"|"+(PROBLEM.includes(talk.topic)?"product":talk.topic==="late"||talk.topic==="lost_parcel"||talk.topic==="status"?"parcel":talk.topic);
 const lead=()=>{if(talk.sorry)return null;talk.sorry=true;const h=heard(meant);return h.hazard?c.sorry+" "+c.safety:h.rude?c.angry:PROBLEM.includes(talk.topic)&&talk.topic!=="return"&&talk.topic!=="refund"||talk.topic==="late"||talk.topic==="lost_parcel"?c.sorry:null;};

 /** One case: sent once, its number said once. */
 async function open(first:string|null=null,extra:string|null=null):Promise<SupportReply>{
  if(!await d.formOn()){talk.step=null;return say([first,extra,c.formOff],[],[help]);}
  const contact=talk.phone??talk.contact;
  if(!contact){talk.step="contact";return say([first,extra,c.askContact]);}
  const topic:MessageTopic=talk.topic==="status"?"other":talk.topic;
  if(!talk.draft){const text=talk.said.join("\n").slice(0,MESSAGE_MAX-40).trim();talk.draft={id:d.id(),text:text.length>=5?text:({cancel:c.o.cancel,change:c.o.change,call_again:c.o.call,late:c.o.late,lost_parcel:c.o.notArrived,return:c.o.return} as Record<string,string>)[topic]??c.o.problem};}
  const a=await d.send(talk.draft.id,topic,{message:talk.draft.text,contact,order:talk.order??"",website:""});
  if(a.state==="saved"){
   if(a.case)talk.cases[key()]=a.case;
   talk={...talk,step:null,draft:undefined,said:[],opened:!!a.case};
   // These three say themselves that no time is known; the others get the sentence.
   const said=topic==="late"||topic==="refund"?topic:topic==="cancel"||topic==="change"||topic==="call_again"||topic==="lost_parcel"||PROBLEM.includes(topic)?"":"other";
   const next=topic==="cancel"?(talk.status==="shipped"?c.next.other:c.next.cancel):topic==="change"||topic==="call_again"||topic==="late"||topic==="lost_parcel"||topic==="refund"?c.next[topic]:PROBLEM.includes(topic)?c.next.product:c.next.other;
   return say([first,extra,a.case?c.opened(a.case)+" "+(contact.includes("@")?c.byMail:c.byPhone)+(/^(?:late|refund|other)$/.test(said)?"":" "+c.noHour):null,next,/* After a rule or a state the message is long enough: the number itself is in it. */a.case&&[first,extra].join("").length<120?c.keep:null]);
  }
  if(a.state==="invalid"&&a.field==="contact"){talk={...talk,step:"contact",phone:undefined,contact:undefined};return say([c.badContact(country(market),phoneExample(market))]);}
  if(a.state==="invalid"&&a.field==="message"){talk={...talk,step:"facts",draft:undefined,said:[]};return say([c.ask.other]);}
  talk.step="retry";return say([a.state==="limited"?c.tooMany:c.failed],a.state==="limited"?[]:[O.retry],[help]);
 }
 /** What is still missing, asked once; with everything known, the case. */
 async function collect(first:string|null=null):Promise<SupportReply>{
  if(talk.cases[key()]&&talk.said.length){talk.step="add";return say([first,c.already(talk.cases[key()]!)],[O.add,O.no]);}
  const t=talk.topic,needs:keyof typeof c.ask|null=t==="damaged"||t==="wrong"||t==="missing_item"||t==="change"||t==="refund"||t==="warranty"?t:t==="return"?"return":t==="other"||t==="person"||t==="complaint"||t==="status"?"other":null;
  const enough=talk.said.some(s=>words(s)>=(t==="refund"||t==="change"?7:heard(s).hazard?4:t==="damaged"||t==="missing_item"?5:6)||t==="wrong"&&/(?:طلبت|طالب|اخترت|موصي)\S* \S{3,}/u.test(fold(s))&&GOT.test(fold(s))&&words(s)>=4);
  if(needs&&!enough){if(!await d.formOn())return open(first);talk.step="facts";return say([first,c.ask[needs]]);}
  return open(first);
 }
 const offer=(parts:readonly (string|false|null)[],more:AssistantOption[]=[]):SupportReply=>{talk.step="offer";return say([...parts,c.askCase],[O.case,...more,O.no]);};
 /** With the order's recorded status known: what it means for this problem. */
 async function decide(first:string|null=null):Promise<SupportReply>{
  const s=talk.status!,t=talk.topic,arrived=s==="delivered",onWay=s==="shipped"||s==="confirmed",limit=PUBLISHED_DAYS[market],rule=RETURN_RULE[market];
  const formOn=await d.formOn(),end=(parts:(string|null|false)[],options:AssistantOption[]=[]):SupportReply=>{talk.step=null;return say([first,...parts],options);};
  const late=onWay&&limit!==null&&age()>limit+(talk.at?closedDays(market,Date.parse(talk.at),d.now()):0);
  if(talk.cases[key()]&&t!=="status"&&talk.said.length)return collect(first);
  if(t==="cancel"){
   if(s==="placed"||s==="confirmed"||s==="unreachable")return open(first,status());
   if(s==="shipped")return formOn?offer([first,status(),c.next.cancelShipped]):end([status(),c.next.cancelShipped,c.formOff]);
   if(arrived)return end([status(),service.returns],[O.ret]);return end([status()]);
  }
  if(t==="change"){if(s==="placed"||s==="confirmed"||s==="unreachable")return collect([first,status()].filter(Boolean).join("\n"));
   if(s==="shipped")return formOn?offer([first,status(),c.next.change]):end([status(),c.formOff]);return end([status()],arrived?[O.problem,O.ret]:[]);}
  if(t==="call_again")return s==="placed"||s==="unreachable"?open(first,status()):end([status()]);
  if(t==="late"||t==="lost_parcel"||t==="status"){
   const delay=onWay?(limit===null?c.noTime+" "+service.delivery:late?c.late:t==="late"?c.notTooLate+" "+service.delivery:service.delivery):null;
   if(arrived)return t==="status"?end([status()],[O.notArrived,O.problem,O.ret]):formOn?(talk.topic="lost_parcel",offer([first,status()])):end([status(),c.formOff]);
   if(s==="placed")return end([status()],[O.call,O.change,O.cancel]);if(s==="unreachable")return end([status()],[O.call,O.cancel]);
   if(s==="lost"){talk.topic="lost_parcel";return formOn?offer([first,status()]):end([status()]);}
   if(s==="refused"||s==="returned"||s==="cancelled")return end([status()],[O.person]);
   if(late||t!=="status"){talk.topic=t==="status"?"late":t;return formOn?offer([first,status(),delay]):end([status(),delay,c.formOff]);}
   return end([status(),delay],s==="confirmed"?[O.change,O.cancel]:[O.late]);
  }
  if(t==="return"){
   if(s==="placed"||s==="confirmed"||s==="unreachable"||(s==="shipped"&&!talk.said.some(x=>/وصل|استلم|جاني|جالي/u.test(fold(x))))){talk.topic="cancel";talk.step="offer";return say([first,status(),c.notDelivered],[O.case,O.no]);}
   if(s==="cancelled"||s==="refused"||s==="returned")return end([status()],[O.person]);
   if(arrived&&age()>rule.days){if(!formOn)return end([status(),c.windowOver.split(".")[0]+".",c.formOff]);talk.step="offer";return say([first,status(),c.windowOver],[O.case,O.no]);}
   const all=fold(talk.said.join(" "));
   if(DAMAGED.test(all)||WRONG.test(all)||MISSING.test(all))return collect([first,service.returns].filter(Boolean).join("\n"));
   talk.step="reason";return say([first,status(),service.returns,c.ask.return],[O.faulty,O.wrong,O.mind]);
  }
  if(t==="refund")return s==="placed"||s==="cancelled"||s==="unreachable"?(talk.step="facts",say([first,status(),c.ask.refund])):collect([first,status()].join("\n"));
  if(t==="damaged"||t==="wrong"||t==="missing_item"||t==="warranty"){
   // The customer holds the product: a nightly status one step behind does not argue with that.
   const over=arrived&&age()>rule.days;
   return collect([first,t==="warranty"?copy.warrantyAnswer+" "+service.returns:over?c.windowOver:service.returns].filter(Boolean).join("\n"));
  }
  return collect([first,status()].filter(Boolean).join("\n"));
 }
 async function search(first:string|null=null):Promise<SupportReply>{
  const a=await d.lookup({orderNumber:talk.order!,phone:talk.phone!});
  if(a.state==="found"){talk.status=a.order.status;talk.at=a.order.steps.find(x=>x.status===a.order.status)?.at??null;talk.misses=0;return decide(first);}
  const formOn=await d.formOn(),options=formOn?[O.case,O.no]:[],off=formOn?null:c.formOff;
  if(a.state==="not_found"){talk={...talk,misses:talk.misses+1,order:undefined,phone:undefined};
   if(talk.misses<2){talk.step="order";return say([first,c.notFound],[O.noNumber]);}
   talk.step="offer";return say([first,formOn?c.notFoundEnd:c.notFoundEnd.split(".")[0]+".",off],options,formOn?[]:[help]);}
  talk.step="offer";return say([first,a.state==="limited"?(formOn?c.limited:c.limited.split(".")[0]+"."):c.unavailable,a.state==="unavailable"&&formOn?c.askCase:off],options,formOn?[]:[help]);
 }
 /** The next number still missing, or the look-up. */
 async function numbers(first:string|null=null):Promise<SupportReply>{
  if(!talk.order){talk.step="order";return say([first,c.askOrder(orderNumberExample(market))],[O.noNumber]);}
  if(!talk.phone){talk.step="phone";return say([first,c.askPhone]);}
  if(talk.status)return decide(first);
  return search(first);
 }
 async function noNumbers(first:string|null=null):Promise<SupportReply>{
  talk={...talk,order:undefined,status:undefined};
  if(!await d.formOn()){talk.step=null;return say([first,c.noNumber.split(".")[0]+".",c.formOff],[],[help]);}
  return collect(first);
 }

 // ---- A tap ----
 if(tap){
  if(tap==="no"){talk={...talk,step:null,draft:undefined,said:[]};return say([c.ok],[],[],"talk");}
  if(tap==="case")return collect();
  if(tap==="retry"&&talk.draft)return open();
  if(tap==="add"){talk.step=null;const n=talk.cases[key()];const r=await open();return n&&talk.step===null&&r.talk.said.length===0?{...r,text:[c.added(n),c.keep].join("\n")}:r;}
  if(tap==="nonumber"){talk.step="offer";const on=await d.formOn();return on?say([c.noNumber],[O.case,O.no]):noNumbers();}
  if(tap==="mind"){talk.said.push(c.o.mind);if(RETURN_RULE[market].anyReason)return open();talk={...talk,step:null,said:[]};return say([c.onlyFaulty],[O.person]);}
  if(tap==="faulty"||tap==="wrongitem"){talk={...talk,topic:tap==="faulty"?"damaged":"wrong",said:[]};return collect();}
  const topic=tap as SupportTalk["topic"];
  talk={...talk,topic,said:talk.wrote&&topic!=="status"?[talk.wrote]:[],wrote:undefined,draft:undefined,step:null};
  if(topic==="other"||topic==="person"||topic==="complaint")return await d.formOn()?collect():say([c.formOff],[],[help]);
  return numbers(lead());
 }

 // ---- Numbers in the message ----
 const found=orderIn(raw,market,talk.step==="order"||talk.step==="phone"),phone=phoneIn(raw,market),h=heard(meant);
 if(found.other)return say([c.otherStore(country(found.other))],[],[{href:"/"+found.other,label:c.openStore(country(found.other))}]);
 const asking=!(found.order&&phone&&topicsOf(meant).every(t=>t==="order_status"))&&topicsOf(meant).some(t=>t!=="order_status"&&t!=="human")||GENERAL.test(f)||notYet(f);
 if(found.order&&found.order!==talk.order)talk={...talk,order:found.order,status:undefined,at:undefined};
 if(phone&&phone!==talk.phone)talk={...talk,phone,status:undefined,at:undefined};

 // ---- In the middle of one ----
 const step=talk.step,fresh=h.topic!==null&&h.topic!==talk.topic&&!(h.topic==="status"&&step!==null);
 if(step==="facts"){
  if(NO.test(f)&&words(raw)<=2){talk={...talk,step:null,said:[],draft:undefined};return say([c.left],[],[],"talk");}
  if(GENERAL.test(f)&&topicsOf(meant).length&&!h.topic)return null;
  // Only a phone or an e-mail so far: kept, and what happened is still asked.
  const mail=EMAIL.exec(raw)?.[0];if((mail||phone)&&!words(raw)){talk.contact=mail??phone!;return say([c.gotContact+" "+c.askWhat]);}
  talk.said.push(raw);if(PROBLEM.includes(h.topic??"")&&PROBLEM.includes(talk.topic)&&talk.topic!=="refund"&&talk.topic!=="return")talk.topic=h.topic!;return open();
 }
 if(step==="contact"){
  const mail=EMAIL.exec(raw)?.[0],any=/\+?\d[\d\s().-]{6,20}\d/.exec(clean(raw))?.[0];
  if(mail||phone||(any&&contactFits(market,any))){talk.contact=mail??phone??any!;if(mail)talk.phone=undefined;return open();}
  if(NO.test(f)&&words(raw)<=3){talk={...talk,step:null,said:[],draft:undefined};return say([c.left],[],[],"talk");}
  if(!asking&&words(raw)>=4&&!/\d{4,}/.test(clean(raw))){talk.said.push(raw);return say([c.askContact]);}
  return asking?null:say([c.badContact(country(market),phoneExample(market))]);
 }
 if(step==="retry"&&(YES.test(f)||/ارسل|ابعت|دز|مره ثانيه|جرب/u.test(f)))return open();
 if(step==="add"){if(YES.test(f)&&words(raw)<=3)return supportAnswer("@add","",market,talk,d,voice);if(NO.test(f)&&words(raw)<=3)return supportAnswer("@no","",market,talk,d,voice);}
 if(step==="offer"){if(NO.test(f)&&words(raw)<=3)return supportAnswer("@no","",market,talk,d,voice);if(YES.test(f)&&words(raw)<=4)return collect();if(!fresh&&!asking&&!(found.order||phone)&&words(raw)>=3){talk.said.push(raw);return collect();}}
 if(step==="reason"){
  if(/رايي|ما عجبني|معجبنيش|ما ناسبني|مش عاجبني|ما احتاجه|بدون سبب|مش محتاج|ما حبيت|ماعجبني/u.test(f)){talk.said.push(raw);if(RETURN_RULE[market].anyReason)return open();talk={...talk,step:null,said:[]};return say([c.onlyFaulty],[O.person]);}
  if(NO.test(f)&&words(raw)<=2){talk={...talk,step:null,said:[]};return say([c.left],[],[],"talk");}
  if(!asking){talk.said.push(raw);if(h.topic==="wrong"||h.topic==="missing_item"||h.topic==="damaged")talk.topic=h.topic;else if(DAMAGED.test(f))talk.topic="damaged";return open();}
 }
 // «وين طلبي» and then «كل يوم تقولون باجر»: the same parcel, so the number is not explained a second time.
 const sameParcel=(step==="order"||step==="phone")&&talk.topic==="status"&&h.topic==="late"&&!found.order&&!phone;
 if(sameParcel)talk.topic="late";
 if((step==="order"||step==="phone")&&(!fresh||sameParcel)){
  if(found.order||phone)return numbers();
  if(NO_NUMBER.test(f)){talk.step="offer";return await d.formOn()?say([c.noNumber],[O.case,O.no]):noNumbers();}
  if(NO.test(f)&&words(raw)<=3){talk={...talk,step:null,said:[],draft:undefined};return say([c.left],[],[],"talk");}
  if(/\d{3,}/.test(clean(raw)))return say([step==="order"?c.badOrder(orderNumberExample(market)):c.badPhone(phoneExample(market))],step==="order"?[O.noNumber]:[]);
  if(h.rude)return say([c.angry,step==="order"?c.needOrder:c.needPhone],step==="order"?[O.noNumber]:[]);
  if(h.topic||!asking&&!topicsOf(meant).length&&words(raw)<=5&&!/(?:^| )(?:اريد|ابي|ابغي|ابا|عايز|عاوز|عندكم|هديه)(?: |$)/u.test(f)){if(h.topic&&h.topic!=="status")talk.said.push(raw);return say([step==="order"?c.needOrder:c.needPhone],step==="order"?[O.noNumber]:[]);}
 }

 // ---- A new one ----
 if(h.topic==="person"&&LEGAL.test(f)&&!talk.cases[key()]){talk={...talk,topic:"person",said:[raw],draft:undefined,wrote:undefined,sorry:true};return await d.formOn()?offer([c.angry]):say([c.angry,c.formOff],[],[help]);}
 if(h.topic){
  const again=talk.topic===h.topic&&step!==null;
  talk={...talk,topic:h.topic,said:h.topic==="status"?[]:[...(again?talk.said:[]),raw],draft:undefined,step:null,sorry:false,wrote:undefined};
  return numbers(lead());
 }
 // What was told before the numbers came, and not understood, is not lost: the state is said and a person offered.
 if((found.order||phone&&words(raw)<=2)&&!asking){const told=talk.wrote;talk={...talk,topic:"status",said:[],step:null};const r=await numbers();
  if(!told||!talk.status||talk.step||!await d.formOn())return r;
  talk={...talk,topic:"other",said:[told],wrote:undefined,step:"offer"};return {...r,talk,text:r.text+"\n"+c.askCase,options:[O.case,O.no]};}
 if(THANKS.test(f)&&words(raw)<=6)return say([c.thanks],[],[],"talk");
 if(BOT.test(f)||BOT.test(raw.toLowerCase()))return say([c.bot],[O.status,O.person],[],"talk");
 if(FORM_HELP.test(f))return await d.ordering()?say([c.formHelp(phoneExample(market))],[],[],"talk"):say([d.paused?.()?service.paused:service.preCheckoutNotice],[],[],"talk");
 // «كيف أطلب وكم التوصيل لبغداد؟»: the steps, then what else was asked. How to pay is the last step already.
 const howFacts=(q:string)=>topicsOf(q).flatMap(t=>t==="delivery"?[[service.shipping,service.delivery].join(" ").trim()]:t==="warranty"?[copy.warrantyAnswer]:[]);
 if(HOW.test(f)&&!topicsOf(meant).some(t=>t==="cancel"||t==="returns"))return await d.ordering()?say([c.howToOrder,...howFacts(meant)],[],[],"talk"):say([d.paused?.()?service.paused:service.preCheckoutNotice],[],[],"talk");
 if(h.rude&&!topicsOf(meant).some(t=>t!=="human"&&t!=="original")){talk={...talk,sorry:true};return say([c.angry,c.askWhat],[O.late,O.problem,O.person]);}
 // Right after a case was opened, a further detail («والكرتون هم ممزق») belongs to it.
 if(before.opened&&talk.cases[key()]&&!asking&&!topicsOf(meant).length&&words(raw)>=2&&!/(?:^| )(?:اريد|ابي|ابغي|ابا|عايز|عاوز|عندكم|عندكو|هديه|كم|بكم|بكام|سعر)(?: |$)/u.test(f)){talk.said=[raw];talk.step="add";return say([c.already(talk.cases[key()]!)],[O.add,O.no]);}
 // About something bought, but not clear what: one tap says it, and what was written is kept.
 if(!HOW_LONG_BACK.test(f)&&!asksForGift(meant)&&!tellsNeed(meant)&&(!asking&&BOUGHT.test(f)||STORY.test(f)&&!GENERAL.test(f)&&!SHOPPING.test(f)&&!/(?:^| )(?:كم|بكم|بكام|هل|متي|امتي|شوكت|لو|اذا|عرض|عروض)(?: |$)/u.test(f))&&words(raw)>=3){talk={...talk,wrote:raw,step:null};return say([c.which],problemOptions(market,voice));}
 return null;
}
/** The ways to say what an order needs, one tap each: shown whenever a message about an order is not understood. */
export const problemOptions=(market:MarketCode,voice:Voice=market):AssistantOption[]=>{const o=dialectOf(market,voice).support.o;return [[o.status,"@status"],[o.late,"@late"],[o.problem,"@damaged"],[o.return,"@return"],[o.change,"@change"],[o.cancel,"@cancel"],[o.person,"@other"]].map(([label,question])=>({label:label!,question:question!}));};
/** After two answers that did not help: what was written goes to a person with one tap (owner, 31 Dec 2026). */
export const personOffer=(market:MarketCode,voice:Voice=market):{text:string;options:AssistantOption[]}=>{const c=dialectOf(market,voice).support;return {text:c.missed,options:[{label:c.o.case,question:"@other"},{label:c.o.no,question:"@no"}]};};
/** Buttons under a published rule the customer may want for an order they already have. */
export const ruleOptions=(market:MarketCode,person:MessageTopic|undefined,voice:Voice=market):AssistantOption[]=>{const o=dialectOf(market,voice).support.o;return person==="return"?[{label:o.return,question:"@return"}]:person==="cancel"?[{label:o.cancel,question:"@cancel"}]:[];};
