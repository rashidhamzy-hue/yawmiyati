import type {MarketCode} from "./markets";
import {marketLocal} from "./market-local";
import {BRAND,BRAND_ASSISTANT,brandStore} from "../brand";
import {consentWords} from "../../../supabase/functions/_shared/customer/consent-words";
/** The brand word, written into each phrase below: `${B}` is the name (src/lib/brand.ts). */
const B=BRAND.nameAr;
/**
 * Words of the store frame: navigation, footer, consent prompt, order form, not-found and error pages.
 * One text for all five markets (docs/ARABIC-STYLE.md); a market changes only the local words taken from
 * market-local.ts (here: what a mobile number is called). Part of the market dictionary (dictionary.ts).
 */
/** The footer's rights line for a year. */
export const rightsLine=(year:number)=>"© "+year+` ${B}. جميع الحقوق محفوظة.`;
const build=(market:MarketCode)=>{
 const phone=marketLocal[market].phone,bare=phone.replace(/^ال/,"");
 return {
 skip:"الانتقال إلى المحتوى",mainNav:"التنقل الرئيسي",mobileMenu:"القائمة",openMenu:"فتح القائمة",closeMenu:"إغلاق القائمة",
 openSearch:`فتح البحث في ${B}`,quickNav:"التنقل السريع",
 navSections:"الأقسام",navAll:"كل المنتجات",navNew:"وصل حديثًا",navOffers:"العروض",
 tabHome:"الرئيسية",tabSections:"الأقسام",tabAsk:`اسأل «${BRAND_ASSISTANT}»`,
 homeOf:(name:string)=>brandStore(name)+"، الصفحة الرئيسية",countryCurrency:(country:string,currency:string)=>"البلد والعملة: "+country+"، "+currency,
 brand:B,chooserTitle:"إلى أي بلد نوصل طلبك؟",chooserHeadline:BRAND.slogan,
 chooserLead:"متجر إلكتروني عربي لمستلزمات البيت والعائلة. لكل بلد متجره وعملته، وتدفع نقدًا حين يصلك طلبك.",
 chooserHello:`أهلًا بك! أنا «${BRAND_ASSISTANT}»، مساعدتك الذكية في ${B}.`,
 chooserHint:"تطلب لأهلك في بلد آخر؟ اختر البلد الذي يصل إليه الطلب.",
 chooserTrust:["تدفع نقدًا عند الاستلام","ترى المجموع كاملًا قبل أن تطلب",`تسأل «${BRAND_ASSISTANT}» متى احتجت`] as const,chooserTrustLabel:"لماذا تطمئن",
 chooserLast:"آخر زيارة لك",chooserStoresLabel:`متاجر ${B}`,
 placeOtherStore:(here:string,there:string)=>"أنت في "+there+"، وهذا المتجر يوصّل داخل "+here+" فقط.",placeGoToStore:(there:string)=>"انتقل إلى متجر "+there,
 placeStay:"سأطلب لشخص داخل هذا البلد",placeElsewhere:(here:string)=>"هذا المتجر يوصّل داخل "+here+" فقط. ولدينا متاجر في بلدان أخرى، ويمكنك الطلب منها لأهلك هناك.",
 placeAllStores:"كل المتاجر",placeClose:"إغلاق التنبيه",placeLabel:"بلد التوصيل",
 formCountry:"بلد التوصيل",formCountryFixed:(name:string)=>"التوصيل داخل "+name+" فقط",
 formGiftNote:"مَن يستلم الطلب هو مَن يدفع عند الاستلام، فتأكّد من أنه يعلم بالطلب، واكتب رقم "+bare+"ه.",
 errPhoneOtherCountry:(here:string,there:string)=>"هذا الرقم من "+there+"، وهذا المتجر يوصّل داخل "+here+" فقط. اكتب رقم مَن سيستلم الطلب داخل "+here+"، أو انتقل إلى متجر "+there+".",
 chooseCountry:"اختر بلد التوصيل",countryNote:"يعرض كل متجر منتجات بلده وأسعاره.",storeOf:(name:string)=>"متجر "+name,
 footerSocial:`تابع ${B}`,footerSocialThanks:`ابقَ قريبًا، وتابع ${B}`,emailLabel:"راسلنا بالبريد",socialOn:(name:string)=>`${B} على ${name}`,footerBySection:"تسوّق حسب القسم",footerOffers:"العروض",footerHelp:"مركز المساعدة",
 footShop:"تسوّق",footHelp:"المساعدة",footAbout:"المتجر",footFollow:"تابعنا",navHelp:"المساعدة",footerAbout:"عن المتجر",footerShipping:"الدفع والتوصيل والاسترجاع",footerPrivacy:"سياسة الخصوصية",footerTerms:"شروط الاستخدام",
 // The year is never typed in (words audit, 25 Dec 2026): it is the year of the moment the page is made.
 rights:rightsLine(new Date().getUTCFullYear()),
 consentLabel:"خصوصية التصفّح",
 // One sentence in the bar; «خيارات» shows the two explanations below (AnalyticsRoot.tsx). The rules are in analytics.ts.
 consentQuestion:"هل توافق على مشاركة أحداث التسوّق مع أدوات القياس ومنصات الإعلان؟",
 consentAlways:"القياس الأساسي: نعدّ الزيارات والصفحات لتحسين المتجر دون كشف هويتك، ودون ملفات تعريف الارتباط.",
 consentOptional:"بموافقتك فقط: نحفظ معرّفًا مجهولًا على جهازك، ونشارك أحداث التسوّق مع أدوات القياس ومنصات الإعلان، ونشارك مع منصات الإعلان عند إرسال الطلب رمزًا مشفّرًا لرقم هاتفك. الرفض لا يغيّر شيئًا في تسوّقك.",
 consentAccept:"أوافق",consentDecline:"أرفض",consentMore:"خيارات",consentLess:"إخفاء",
 notFoundBadge:"404 · الصفحة غير موجودة",notFoundTitle:"هذه الصفحة غير موجودة",notFoundBody:"ربما تغيّر الرابط أو لم تعد الصفحة متاحة. عد إلى الرئيسية أو تصفّح الأقسام.",notFoundBodySite:"ربما تغيّر الرابط أو لم تعد الصفحة متاحة. اختر متجر بلدك لتبدأ التسوّق.",
 notFoundHome:"العودة إلى الرئيسية",
 oldPhoneTitle:"هذا الهاتف أو المتصفّح أقدم من أن يعرض المتجر",oldPhoneBody:"حدّث نظام الهاتف أو تطبيق المتصفّح ثم افتح المتجر مرة أخرى.",oldPhoneOther:"أو افتح الرابط نفسه من هاتف أو حاسوب أحدث. لم يُرسل أي طلب من هذه الصفحة.",
 errorTitle:"حدث خطأ غير متوقع",errorBody:"تعذّر عرض الصفحة الآن. حاول مرة أخرى أو عد إلى الرئيسية.",errorRetry:"إعادة المحاولة",errorHome:`العودة إلى ${B}`,
 formTitle:"بيانات التوصيل",formCod:"الدفع نقدًا عند الاستلام",formCall:"اتصال لتأكيد طلبك قبل الشحن",formNoCard:"لا حاجة إلى بطاقة أو حساب",
 formName:"الاسم الكامل",formPhone:"رقم "+phone,formCity:"المدينة",formAddress:"العنوان بالتفصيل",formAddressHint:"الحي، الشارع، رقم المبنى أو أقرب معلم",formNote:"ملاحظة لمندوب التوصيل (اختيارية)",
 // The two consent boxes under the order form's fields (owner, 31 Dec 2026). Their sentences live in ONE place with a version number
 // (supabase/functions/_shared/customer/consent-words.ts): a change there is a new version, never an edit here.
 consentBoxesTitle:"اختياري",consentBoxes:consentWords(),consentBoxesFree:"يُقبل طلبك بالطريقة نفسها إن تركت المربعين فارغين. تفاصيل بياناتك وسحب الموافقة في صفحة",consentBoxesLink:"الخصوصية والبيانات",
 // The form on the product page only (one-step-order.ts): a second number, sent to the courier at the end of the address.
 formPhone2:"رقم "+bare+" آخر (اختياري)",errPhone2:"اكتب رقمًا صحيحًا أو اترك هذه الخانة فارغة",phone2InAddress:(n:string)=>"رقم آخر: "+n,
 errName:"اكتب الاسم الكامل",errNameDigits:"اكتب الاسم بالحروف فقط، دون أرقام",errNameReal:"اكتب اسم مَن سيستلم الطلب كما يُنادى به",errPhoneRequired:"نحتاج إلى رقم "+phone+" لتأكيد الطلب",errPhone:(example:string)=>"رقم "+phone+" غير صحيح. مثال: "+example,
 errPhoneRepeated:(example:string)=>"اكتب من فضلك رقم "+phone+" صحيحًا لتأكيد الطلب، مثل "+example,
 errCity:(label:string)=>"اختر أو اكتب "+label,errAddress:"اكتب الحي والشارع ورقم المبنى أو أقرب معلم",errNote:"الملاحظة طويلة. الحد الأقصى 200 حرف.",
 };
};
export type ChromeCopy=ReturnType<typeof build>;
export const chromeCopy=(market:MarketCode):ChromeCopy=>build(market);
/** Market from a storefront address ("/iq/p/x" → "iq"); Saudi when the address names no market. */
export function marketFromPath(pathname:string):MarketCode{
 const first=pathname.split("/")[1]??"";
 return first==="ae"||first==="om"||first==="eg"||first==="iq"||first==="sa"?first:"sa";
}
