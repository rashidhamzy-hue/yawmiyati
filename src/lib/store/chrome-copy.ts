import type {MarketCode} from "./markets";
import {marketLocal} from "./market-local";
/**
 * Words of the store frame: navigation, footer, consent prompt, order form, not-found and error pages.
 * One text for all five markets (docs/ARABIC-STYLE.md); a market changes only the local words taken from
 * market-local.ts (here: what a mobile number is called). Part of the market dictionary (dictionary.ts).
 */
const build=(market:MarketCode)=>{
 const phone=marketLocal[market].phone;
 return {
 skip:"الانتقال إلى المحتوى",mainNav:"التنقل الرئيسي",mobileMenu:"القائمة",openMenu:"فتح القائمة",closeMenu:"إغلاق القائمة",
 openSearch:"فتح البحث في يومياتي",quickNav:"التنقل السريع",
 navSections:"الأقسام",navAll:"كل المنتجات",navOffers:"العروض",navStory:"قصتنا",navFaq:"الأسئلة الشائعة",
 tabHome:"الرئيسية",tabSections:"الأقسام",tabSearch:"البحث",tabHelp:"المساعدة",
 homeOf:(name:string)=>"يومياتي "+name+"، الصفحة الرئيسية",countryCurrency:(country:string,currency:string)=>"البلد والعملة: "+country+"، "+currency,
 brand:"يومياتي",chooserTitle:"اختاري بلد التوصيل",chooserHeadline:"تفاصيل صغيرة تجمّل يومكِ",
 chooserLead:"متجر للبيت والمطبخ والجمال والعناية، لكِ ولأطفالكِ. لكل بلد متجره وعملته، والدفع نقدًا عند الاستلام.",
 chooserHint:"هل تقيمين خارج هذه الدول؟ يمكنكِ التصفّح والطلب لأهلكِ داخل أي دولة منها.",
 chooserPhotoAlt:"ركن منزلي هادئ بألوان دافئة ومزهرية ورد مجفف",chooserLast:"آخر زيارة",chooserStoresLabel:"متاجر يومياتي",
 chooserCod:"الدفع عند الاستلام",
 deliversIn:(name:string)=>"التوصيل داخل "+name,
 placeOtherStore:(here:string,there:string)=>"أنتِ في "+there+"، وهذا المتجر يوصّل داخل "+here+" فقط.",placeGoToStore:(there:string)=>"انتقلي إلى متجر "+there,
 placeStay:"أطلب لشخص داخل هذا البلد",placeElsewhere:(here:string)=>"هذا المتجر يوصّل داخل "+here+" فقط. ولدينا متاجر في دول أخرى، ويمكنكِ الطلب منها لأهلكِ هناك.",
 placeAllStores:"كل المتاجر",placeClose:"إغلاق التنبيه",placeLabel:"بلد التوصيل",
 formCountry:"بلد التوصيل",formCountryFixed:(name:string)=>"التوصيل داخل "+name+" فقط",
 formGiftNote:"من يستلم الطلب هو من يدفع عند الاستلام، فتأكّدي أنه يعلم بالطلب، واكتبي رقم "+phone+" الخاص به.",
 errPhoneOtherCountry:(here:string,there:string)=>"هذا الرقم من "+there+"، وهذا المتجر يوصّل داخل "+here+" فقط. اكتبي رقم من سيستلم الطلب داخل "+here+"، أو انتقلي إلى متجر "+there+".",
 chooseCountry:"اختاري بلد التسوّق",countryNote:"يعرض كل متجر منتجات بلده وأسعاره.",flagOf:(name:string)=>"علم "+name,storeOf:(name:string)=>"متجر "+name,
 footerLinks:"روابط المتجر",footerDiscover:"اكتشفي يومياتي",footerBySection:"تسوّقي حسب القسم",footerOffers:"العروض والأطقم",footerHelp:"مركز المساعدة",
 footerPolicies:"السياسات والبلدان",footerInfo:"معلومات تهمّكِ",footerShipping:"الدفع والتوصيل والاسترجاع",footerPrivacy:"سياسة الخصوصية",footerTerms:"شروط الاستخدام",
 rights:"© 2026 يومياتي. جميع الحقوق محفوظة.",
 focusedNote:"الدفع نقدًا عند الاستلام · نتصل بكِ لتأكيد الطلب قبل الشحن",
 consentLabel:"خصوصية التصفّح",consentText:"نستخدم أدوات قياس لا تكشف هويتكِ لتحسين تجربة التسوّق. هل توافقين على حفظ تفضيلاتكِ؟",consentAccept:"أوافق",consentDecline:"لا، شكرًا",
 notFoundBadge:"404 · الصفحة غير موجودة",notFoundTitle:"هذه الصفحة غير موجودة",notFoundBody:"ربما تغيّر الرابط أو لم تعد الصفحة متاحة. عودي إلى الرئيسية أو تصفّحي الأقسام.",
 notFoundHome:"العودة إلى الرئيسية",notFoundBrowse:"تصفّحي الأقسام",notFoundAlt:"تفاصيل منزلية دافئة",
 errorTitle:"حدث خطأ غير متوقع",errorBody:"تعذّر عرض الصفحة الآن. حاولي مرة أخرى أو عودي إلى الرئيسية. لن تحتاجي إلى إدخال بياناتكِ من جديد.",errorRetry:"إعادة المحاولة",errorHome:"العودة إلى يومياتي",
 formTitle:"بيانات التوصيل",formCod:"الدفع نقدًا عند الاستلام",formCall:"نتصل بكِ لتأكيد الطلب قبل الشحن",formNoCard:"لا حاجة إلى بطاقة أو حساب",
 formName:"الاسم الكامل",formPhone:"رقم "+phone,formAddress:"العنوان بالتفصيل",formAddressHint:"الحي أو المنطقة، الشارع، رقم المبنى أو أقرب معلم",formNote:"ملاحظة لمندوب التوصيل (اختياري)",
 errName:"اكتبي الاسم الكامل",errNameDigits:"اكتبي الاسم بالحروف فقط، دون أرقام",errPhoneRequired:"نحتاج إلى رقم "+phone+" لتأكيد الطلب",errPhone:(example:string)=>"رقم "+phone+" غير صحيح. مثال: "+example,
 errCity:(label:string)=>"اختاري أو اكتبي "+label,errAddress:"اكتبي الحي أو المنطقة والشارع ورقم المبنى أو أقرب معلم",errNote:"الملاحظة طويلة. الحد الأقصى 200 حرف.",
 };
};
export type ChromeCopy=ReturnType<typeof build>;
export const chromeCopy=(market:MarketCode):ChromeCopy=>build(market);
/** Market from a storefront address ("/iq/p/x" → "iq"); Saudi when the address names no market. */
export function marketFromPath(pathname:string):MarketCode{
 const first=pathname.split("/")[1]??"";
 return first==="ae"||first==="om"||first==="eg"||first==="iq"||first==="sa"?first:"sa";
}
