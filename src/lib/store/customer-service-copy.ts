import {paymentAnswer, paymentLabel} from "../../../supabase/functions/_shared/payment-policy";
import type {MarketCode} from "./markets";
import {marketLocal} from "./market-local";

/**
 * Customer-facing service facts for the five storefronts (M9): payment, delivery fee, delivery time, returns.
 * The language is the same in every market (docs/ARABIC-STYLE.md); the FACTS differ, so the three fact sentences
 * are written per market and everything else is one text. Checkout is configured separately.
 */
export type CustomerServiceCopy={
 readonly payment:string;
 readonly shipping:string;
 readonly delivery:string;
 readonly returns:string;
 /** One short line each for the home page's three promise cards (6 Dec 2026): the fee, and the return window. */
 readonly shippingShort:string;
 readonly returnsShort:string;
 /** A local rule she must know before she sends the order (shown on the order form), or "" (8 Dec 2026: Egypt's parcels cannot be opened before payment). */
 readonly orderNote:string;
 readonly tracking:string;
 readonly confirmation:string;
 readonly paymentHeading:string;
 readonly shippingHeading:string;
 readonly deliveryHeading:string;
 readonly returnsHeading:string;
 readonly shippingIntro:string;
 readonly preCheckoutNotice:string;
};
/**
 * Returns, 10 Dec 2026 (external review: say it plainly in every market, Iraq above all), from confirmed facts only.
 * Every line now says the window counts from receipt of the order. Iraq has NO confirmed window: Taager's Iraq page
 * read on 10 Dec says 14 days for defects (low confidence, the owner's decision is pending in /admin -> Taager's
 * rules) while its older policy text said a 3-day money-back guarantee. So Iraq's line states only what both agree on
 * (a defective or different product can be returned or exchanged; keep the invoice and the order number) and no
 * number; when the owner confirms a window there, policy-facts.ts writes it into the page by itself.
 */
/** Local facts only: what delivery costs, how long it takes, and how returns work in each country. */
const facts:Record<MarketCode,{shipping:string;delivery:string;returns:string;shippingShort:string;returnsShort:string;orderNote:string}>={
 sa:{
  shipping:"رسوم التوصيل داخل السعودية 28 ريالًا للطلب كله.",
  delivery:"بعد تأكيد الطلب، يصل عادةً خلال يومين إلى 3 أيام في الرياض وجدة والدمام، وخلال 4 إلى 5 أيام في بقية المناطق.",
  returns:"يمكنك طلب الاسترجاع خلال 7 أيام من استلام الطلب. احتفظ برقم الطلب، وحقوقك النظامية محفوظة.",
  shippingShort:"28 ريالًا للطلب كله",returnsShort:"خلال 7 أيام",orderNote:"",
 },
 ae:{
  shipping:"رسوم التوصيل داخل الإمارات 19 درهمًا للطلب كله.",
  delivery:"بعد تأكيد الطلب، يصل عادةً خلال 24 إلى 48 ساعة.",
  returns:"يمكنك طلب الاسترجاع خلال 7 أيام من استلام الطلب. احتفظ برقم الطلب.",
  shippingShort:"19 درهمًا للطلب كله",returnsShort:"خلال 7 أيام",orderNote:"",
 },
 om:{
  shipping:"رسوم التوصيل داخل عُمان 3 ريالات عُمانية للطلب كله.",
  delivery:"تختلف مدة التوصيل من ولاية إلى أخرى.",
  returns:"إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه خلال 15 يومًا من استلام الطلب. احتفظ برقم الطلب.",
  shippingShort:"3 ريالات عُمانية للطلب كله",returnsShort:"للمعيب أو المختلف خلال 15 يومًا",orderNote:"",
 },
 eg:{
  shipping:"رسوم التوصيل 95 جنيهًا للقاهرة والجيزة والإسكندرية، و100 أو 105 جنيهات لبقية الوجهات، وتجد قائمتها في صفحة «الدفع والتوصيل والاسترجاع». تُحسب الرسوم مرة واحدة للطلب كله.",
  delivery:"بعد تأكيد الطلب، يصل عادةً خلال يومَي عمل في القاهرة والجيزة والإسكندرية، وخلال 3 أيام عمل في الوجه البحري والقليوبية، وخلال يومين إلى 5 أيام في بقية الوجهات.",
  returns:"يمكنك استرجاع المنتج أو استبداله خلال 14 يومًا من استلام الطلب. احتفظ بالفاتورة. لا يمكن فتح الطرد قبل الدفع.",
  shippingShort:"من 95 جنيهًا للطلب كله",returnsShort:"أو الاستبدال خلال 14 يومًا",orderNote:"لا يمكن فتح الطرد قبل الدفع.",
 },
 iq:{
  shipping:"رسوم التوصيل داخل العراق 7,000 دينار عراقي للطلب كله.",
  delivery:"تختلف مدة التوصيل من محافظة إلى أخرى.",
  returns:"إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه أو استبداله. احتفظ بالفاتورة وبرقم الطلب، واذكر العيب في طلبك.",
  shippingShort:"7,000 دينار عراقي للطلب كله",returnsShort:"للمعيب أو المختلف، برقم الطلب",orderNote:"",
 },
};
const build=(market:MarketCode):CustomerServiceCopy=>({
 payment:paymentAnswer,...facts[market],
 // No order-tracking page exists yet (8 Dec 2026): never promise one. What is true: the confirmation call, and the order number she sees.
 tracking:"بعد إرسال الطلب نتصل بك لتأكيده قبل الشحن. احتفظ برقم الطلب الذي يظهر لك بعد إرساله لأي سؤال عنه.",
 confirmation:"راجع المنتج والكمية والعنوان ورقم "+marketLocal[market].phone+" قبل إرسال الطلب.",
 paymentHeading:paymentLabel,shippingHeading:"رسوم التوصيل",deliveryHeading:"مدة التوصيل",returnsHeading:"الاسترجاع",
 shippingIntro:"تفاصيل واضحة عن الدفع والتوصيل والاسترجاع في يومياتي "+marketLocal[market].name+".",
 preCheckoutNotice:"الطلب عبر الموقع غير متاح الآن. يمكنك تصفّح المنتجات والأقسام.",
});
export const customerServiceCopy:Readonly<Record<MarketCode,CustomerServiceCopy>>={sa:build("sa"),ae:build("ae"),om:build("om"),eg:build("eg"),iq:build("iq")};
