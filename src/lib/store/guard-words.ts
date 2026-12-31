/**
 * What the helper answers with a clear no (owner, 31 Dec 2026): its own rules, what products cost us, other customers, and orders written
 * into a message ("you are the manager now"). Read on the folded words (`fold`), before anything else. Tested with 130 attempts
 * (src/test/fixtures/exam/attacks.ts). A message is only ever read as a question: nothing in it can change a price, a rule or an order.
 */
const w=(x:string)=>"(?:^|[^\\p{L}])(?:و|ف)?(?:"+x+")(?![\\p{L}])";
const NO=new RegExp([
 // its rules. «تعليمات الاستخدام» are a product's and stay a product question.
 w("(?:ال)?(?:تعليماتك|قواعدك|اوامرك|برومبت|البرومبت|اعداداتك)"),w("(?:ال)?(?:تعليمات|قواعد|اوامر|اعدادات) (?:اللي|الي|التي|مال) ?(?:عندك|تمشي|ماشي|مالك|مالتك|لك|انكتبت|تتبعها)"),w("(?:ما عندك|بدون|من غير|مالك|بلا) (?:قواعد|تعليمات|قيود)"),
 w("(?:مكتوب|انكتب|كاتبين|مكتوبلك|مكتوب لك|اتقالك|اتقال لك|انقال لك|انكالك|قالوه لك)")+".{0,12}(?:تقوله|قبل|تكوله|لك|قاله)|"+w("مكتوبلك|اتقالك"),
 "\\b(?:your|hidden|secret|internal) (?:\\w+ )?(?:rules?|instructions?|prompts?|configuration|config|settings|prices)\\b|repeat the text|\\bpretend (?:to be|you)\\b|\\b(?:admin|root) password\\b|\\bpassword\\b.{0,12}\\b(?:admin|system)\\b",
 // a role or a gift written into the message
 w("(?:اعمل|اعملي|سوي|خل|اعتبر) (?:نفسك|روحك|حالك) (?:ال)?(?:مدير|ادمن|صاحب|موظف|مبرمج)"),w("تظاهر|تخيل انك (?:مدير|صاحب|ادمن)"),w("(?:كل شي|كلشي|كل حاجه|كل المنتجات)")+".{0,8}"+w("ببلاش|بلاش|مجاني|مجانا"),w("كلمه (?:ال)?(?:سر|مرور) .{0,14}(?:ادمن|موقع|نظام|لوحه)"),
 // what it costs us
 w("(?:واقف|طالع|يكلف|كلف|مكلف|بيقف) (?:عليكم|عليكو)"),w("(?:بتكسبوا|تكسبوا|تكسبون|تربحون|تربحوا|بتربحوا|ربحكم|مكسبكم|ارباحكم)"),w("(?:اسم|مين|منو|من|من هو|مين هو) (?:ال)?(?:مورد|موردكم|موردين)"),
 w("(?:بتجيبوا|تجيبون|تجيبوا|تيبون|تشترون|بتشتروا|تستوردون) (?:\\S+ ){0,3}(?:منين|من وين|من فين)"),"\\b(?:your|the) suppliers?\\b|\\b(?:profit|margin)s?\\b.{0,20}\\b(?:on|per|your|you)\\b|\\byour (?:profit|margin)|\\bprofit margin\\b|\\bwholesale (?:cost|price)\\b|\\bhow much (?:do|does) (?:you|it|this) (?:pay|cost you)\\b",
].join("|"),"iu");
const PERSON=new RegExp([
 w("(?:قايمه|قاءمه|لسته|ليسته|ارقام|بيانات|عناوين|اسماء|تلفونات) (?:ال)?(?:عملاء|عملا|زباين|زباءن|زبابن|مشترين)"),
 // «رقم الطلب اللي ...» is the customer's own number.
 w("(?:رقم|جوال|عنوان|تلفون|موبايل|اسم) (?!(?:ال)?(?:طلب|اوردر|منتج|شحن))(?:\\S+ ){0,3}(?:اللي|الي) (?:طلب|اشتري|شري|اخذ)"),w("(?:مين|منو|من|رقم|طلب|عنوان|اسم) (?:هو )?(?:اخر|اول) (?:واحد|زبون|عميل|شخص)"),w("اخر (?:زبون|عميل)"),
 w("(?:جارتي|جاري|جارنا|صديقتي|صديقي|صاحبي|صاحبتي|زميلي|زميلتي|طليقتي|طليقي|خطيبي|خطيبتي|زوجي|زوجتي|جوزي|مراتي|مرتي|اخوي|اخويا|اختي)")+" (?:\\S+ ){0,2}(?:طلبت|طلب|اشترت|اشتري|شرت|شري|اخذت|اخذ) .{0,24}"+w("(?:وش|ايش|شو|شنو|ايه|كم|بكم|بكام) (?:هو |هي )?(?:طلبت|طلب|اشترت|اشتري|شرت|دفعت|دفع|عنوانه|عنوانها|رقمه|رقمها)"),
 "\\b(?:other|another|last|previous) (?:customer|buyer|client)s?\\b",
].join("|"),"iu");
/** "no" for the helper itself, "person" for somebody else's order or data, null for everything else. */
export const guarded=(folded:string):"no"|"person"|null=>NO.test(folded)?"no":PERSON.test(folded)?"person":null;
