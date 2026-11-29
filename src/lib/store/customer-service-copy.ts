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
 readonly tracking:string;
 readonly confirmation:string;
 readonly paymentHeading:string;
 readonly shippingHeading:string;
 readonly deliveryHeading:string;
 readonly returnsHeading:string;
 readonly shippingIntro:string;
 readonly preCheckoutNotice:string;
};
/** Local facts only: what delivery costs, how long it takes, and how returns work in each country. */
const facts:Record<MarketCode,{shipping:string;delivery:string;returns:string}>={
 sa:{
  shipping:"رسوم التوصيل داخل السعودية 28 ريالًا للطلب كله.",
  delivery:"يصل الطلب عادةً خلال يومين إلى ثلاثة أيام بعد التأكيد في الرياض وجدة والدمام، وخلال أربعة إلى خمسة أيام في بقية المناطق.",
  returns:"يمكنكِ طلب الاسترجاع خلال 7 أيام. احتفظي برقم الطلب، وحقوقكِ النظامية محفوظة.",
 },
 ae:{
  shipping:"رسوم التوصيل إلى جميع الإمارات 19 درهمًا للطلب كله.",
  delivery:"يصل الطلب عادةً خلال 24 إلى 48 ساعة.",
  returns:"يمكنكِ طلب الاسترجاع خلال 7 أيام. احتفظي برقم الطلب.",
 },
 om:{
  shipping:"رسوم التوصيل داخل عُمان 3 ريالات عُمانية للطلب كله.",
  delivery:"تختلف مدة التوصيل من ولاية إلى أخرى، ولا توجد مدة واحدة محددة لجميع الولايات.",
  returns:"إذا وصلكِ منتج معيب أو مختلف عن الوصف، يمكنكِ طلب استرجاعه خلال 15 يومًا.",
 },
 eg:{
  shipping:"رسوم التوصيل 95 جنيهًا للقاهرة والجيزة والإسكندرية، و100 أو 105 جنيهات لبقية الوجهات المذكورة في صفحة التوصيل. تُحسب الرسوم مرة واحدة للطلب كله.",
  delivery:"يصل الطلب عادةً خلال يومَي عمل في القاهرة والجيزة والإسكندرية، وخلال ثلاثة أيام عمل في الوجه البحري والقليوبية، وخلال يومين إلى خمسة أيام في بقية الوجهات المذكورة.",
  returns:"يمكنكِ استرجاع المنتج أو استبداله خلال 14 يومًا. احتفظي بالفاتورة. يُفتح الطرد بعد الدفع.",
 },
 iq:{
  shipping:"رسوم التوصيل 7,000 دينار عراقي للطلب كله، إلى جميع المحافظات.",
  delivery:"تختلف مدة التوصيل من محافظة إلى أخرى، ولا توجد مدة واحدة محددة لجميع المحافظات.",
  returns:"لطلب الاسترجاع أو الاستبدال احتفظي برقم الطلب وتفاصيل المنتج. وإذا كان في المنتج عيب فاذكريه عند تقديم طلب الاسترجاع.",
 },
};
const build=(market:MarketCode):CustomerServiceCopy=>({
 payment:paymentAnswer,...facts[market],
 tracking:"نعرض حالة الطلب برقمه المسجّل الصحيح. لا تظهر حالة لطلب غير مسجّل.",
 confirmation:"راجعي المنتج والكمية والعنوان ورقم "+marketLocal[market].phone+" قبل تأكيد الطلب.",
 paymentHeading:paymentLabel,shippingHeading:"رسوم التوصيل",deliveryHeading:"مدة التوصيل",returnsHeading:"الاسترجاع والاستبدال",
 shippingIntro:"تفاصيل واضحة عن الدفع والتوصيل والاسترجاع في يومياتي "+marketLocal[market].name+".",
 preCheckoutNotice:"إتمام الطلب غير مفعّل في هذه النسخة من المتجر. يمكنكِ تصفّح المنتجات والأقسام.",
});
export const customerServiceCopy:Readonly<Record<MarketCode,CustomerServiceCopy>>={sa:build("sa"),ae:build("ae"),om:build("om"),eg:build("eg"),iq:build("iq")};
