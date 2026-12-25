import type {MarketCode} from "./markets";
import {paymentLabel} from "../../../supabase/functions/_shared/payment-policy";
import {chromeCopy} from "./chrome-copy";
/**
 * Words of the offline preview pages (src/components/preview: the sample product panel and the sample cart, opened
 * with `?catalog=preview` or on the fixture hosts; since 25 Dec 2026 only off the public address, or for the signed-in
 * owner: offer-source.ts `previewCatalogAllowed`). They are shown to people, so they are part of the
 * market dictionary (dictionary.ts) and the language guard reads every line: one standard Arabic in the general
 * address, the same in all five markets (words audit, 25 Dec 2026: these pages were written in the feminine address,
 * outside the dictionary). Nothing here states a fee or a promise; the pages never send an order.
 */
const build=(market:MarketCode)=>{
 const chrome=chromeCopy(market);
 return {
 fixtureNotice:"بيئة اختبار: المنتجات والأسعار ورسوم التوصيل هنا تجريبية، ولا يُرسل أي طلب.",
 free:"مجاني",productDetails:"تفاصيل المنتج",doorTotal:"المجموع عند الاستلام",noPicture:"الصورة غير متاحة",
 zone:"منطقة التوصيل",chooseZoneForDoorTotal:"اختر منطقة التوصيل لعرض المجموع عند الاستلام.",chooseZoneForTotal:"اختر منطقة التوصيل لعرض المجموع.",
 chooseZone:"اختر منطقة التوصيل",chooseZoneOption:"اختر المنطقة",
 quantity:"الكمية",decrease:"تقليل الكمية",increase:"زيادة الكمية",choosePack:"اختر العبوة",
 perPiece:(amount:string)=>amount+" للقطعة",packNotInZone:"غير متاحة لهذه المنطقة",noPackForZone:"لا توجد عبوة متاحة لهذه المنطقة.",
 packBecomes:(label:string)=>"تصبح العبوة: "+label,priceOf:(label:string)=>"سعر "+label,deliveryTo:(zone:string)=>"التوصيل · "+zone,
 payment:paymentLabel,orderNow:"اطلب الآن",addToCart:"أضف إلى السلة",
 whySafe:"لماذا الطلب آمن",callToConfirm:"نتصل لتأكيد طلبك",totalClear:"المجموع واضح قبل الطلب",
 reviewNow:"مراجعة الطلب مباشرة",added:"أُضيف إلى السلة",alreadyInCart:"موجود في السلة",viewCart:"عرض السلة",
 // The sample cart and its order review.
 lineMissing:"هذا المنتج لم يعد معروضًا. احذفه من السلة.",
 lineChanged:"تغيّرت تفاصيل هذا العرض بعد إضافته. احذفه وأعد اختياره من صفحة المنتج.",
 lineNotInZone:"هذه العبوة غير متاحة لمنطقة التوصيل المختارة.",
 crumbs:"مسار الصفحة",brand:chrome.brand,reviewOrder:"مراجعة الطلب",cart:"السلة",cartTitle:"سلتك",
 emptyTitle:"سلتك فارغة",emptyBody:"تصفّح الأقسام لاختيار المنتجات، ولن يُرسل أي طلب من بيئة الاختبار.",browseSections:"تصفّح الأقسام",
 cartItems:"منتجات السلة",packGone:"عبوة غير متاحة",quantityOrPack:"الكمية / العبوة",product:"المنتج",
 editPackOf:(title:string)=>"تعديل الكمية أو العبوة: "+title,removeFromCart:(title:string)=>"حذف "+title+" من السلة",
 price:"السعر",delivery:"التوصيل",atDoor:"عند الاستلام",
 separateFeesNote:"في بيانات الاختبار الحالية قد تُحسب رسوم توصيل مستقلة لكل شحنة. هذا لا يحدّد رسوم الطلبات الفعلية في المتجر.",
 noProducts:"لا توجد منتجات",reviewMarked:"راجع العناصر المعلّمة قبل متابعة الطلب.",
 // The shopper's action is «إرسال الطلب»; «تأكيد الطلب» is the call that follows (docs/ARABIC-STYLE.md).
 sendOrder:"إرسال الطلب",
 ordersOffNote:"استقبال الطلبات غير مفعّل في هذه البيئة. البيانات تبقى في هذه الصفحة فقط، ولا تُرسل ولا يُنشأ أي طلب.",
 trialTitle:"تجربة إتمام الطلب",trialBody:"منتجات تجريبية فقط، لا يُرسل أي طلب.",trialButton:"إتمام طلب تجريبي",trialDone:"اكتملت المحاكاة",
 completeFormFirst:"أكمل بيانات التوصيل أولًا.",trialSuccess:"تمت محاكاة الطلب بنجاح. لم يُرسل طلب حقيقي.",
 editCart:"تعديل السلة",continueShopping:"متابعة التسوّق",reassure:chrome.formCod+" · "+chrome.formCall,
 suggestionsLabel:"اقتراحات إضافية",suggestionsTitle:"اختيارات إضافية قد تعجبك",addsToTotal:(amount:string)=>"إضافة إلى المجموع: "+amount,addOne:"أضف",
 };
};
export type PreviewCopy=ReturnType<typeof build>;
export const previewCopy=(market:MarketCode):PreviewCopy=>build(market);
