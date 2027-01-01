import {paymentAnswer, paymentLabel, paymentStrip} from "../../../supabase/functions/_shared/payment-policy";
import type {MarketCode} from "./markets";
import {marketLocal} from "./market-local";
import {formatMoney} from "./money";
import {DELIVERY_FEE,hasFreeDelivery} from "../../../supabase/functions/_shared/pricing/offer-rules";
import {brandStore} from "../brand";
import {deliveredOn} from "../../../supabase/functions/_shared/pricing/switch";

/**
 * Customer-facing service facts for the five storefronts (M9): payment, delivery fee, delivery time, returns.
 * The language is the same in every market (docs/ARABIC-STYLE.md); the FACTS differ, so the three fact sentences
 * are written per market and everything else is one text. Checkout is configured separately.
 */
export type CustomerServiceCopy={
 readonly payment:string;
 readonly shipping:string;
 readonly delivery:string;
 /** The delivery time in its shortest form, for a row of the facts box («يصل الطلب عادةً خلال …»): the whole range of `delivery`, without its city split. "" where no time is confirmed (Oman, Iraq). */
 readonly deliveryShort:string;
 readonly returns:string;
 /** One short line each for the home page's three promise cards (6 Dec 2026): the fee, and the return window. */
 readonly returnsShort:string;
 /** A local rule she must know before she sends the order (shown on the order form), or "" (8 Dec 2026: Egypt's parcels cannot be opened before payment). */
 readonly orderNote:string;
 /** The hours of the confirmation calls, for the thank-you page («من 9 صباحًا إلى 5 مساءً»), or "" where they are not a confirmed
  *  fact: today nowhere. The supplier's own record contradicts itself (docs/archive/SUPPLIER-POLICIES-2026-11-20.md: "do not
  *  advertise call hours"). Written here once the owner confirms them; the page shows the line only then. */
 readonly callHours:string;
 /** The delivery fee in its shortest form, with the currency label of the price tags («التوصيل 28 ر.س لكل طلب»): the same fee as `shipping`. */
 /** What delivery costs and how the shopper pays, without the free-delivery amount: the store chooser's line, and the strip while no amount is known. Every page's strip is `topStrip()` below. */
 readonly topStripShort:string;
 readonly tracking:string;
 readonly confirmation:string;
 readonly paymentHeading:string;
 /** The payment row on a product or set page (owner, 26 Dec 2026): it names cash, like the strip. */
 readonly paymentHeadingCash:string;
 readonly returnsHeading:string;
 readonly shippingIntro:string;
 readonly preCheckoutNotice:string;
};
/**
 * Returns, 10 Dec 2026 (external review: say it plainly in every market), from confirmed facts only.
 * Every confirmed window says it counts from receipt of the order. Iraq: the owner confirmed 14 days for a
 * defective or different product in /admin on 10 Dec 2026 (taager_market_facts, decision "confirmed"), so the line
 * states it. Egypt: the owner chose the same wording on 11 Dec 2026 (Taager's own sentence for Egypt speaks of a
 * defect), so Egypt no longer promises a return of any product. A later confirmed change reaches the assistant's facts through policy-facts.ts; the pages read this file.
 */
/**
 * Owner, 25 Dec 2026: a returns sentence says only what the confirmed record says (CLAUDE.md, "The windows the stores
 * state today"): Saudi Arabia and UAE 7 days; Oman 15 days and Egypt and Iraq 14 days, for a defective or different
 * product. No replacement and no invoice: neither is in that record. «احتفظ برقم الطلب» is advice, not a promise.
 *
 * Delivery time (owner, 25 Dec 2026: "show only times in the confirmed per-country facts; where none is confirmed, don't
 * show a time"). The written record is docs/archive/SUPPLIER-POLICIES-2026-11-20.md (the supplier's own country
 * policies, supplied by the owner on 20 Nov 2026):
 *   sa: "2–3 days for Riyadh, Jeddah, Dammam; 4–5 days for other areas" (its "Saudi Arabia" section), kept;
 *   ae: "delivery 24–48 hours" (its "UAE" section), kept;
 *   eg: "Cairo/Giza/Alexandria 2 working days, Lower Egypt/Qalyubia 3 working days, Upper Egypt/Sinai/Matrouh/Red Sea
 *       2–5 working days" (its "Egypt" section), kept, all three in working days as the record says;
 *   om: "No clearly established Oman delivery SLA", so no time; iq: "No verifiable nationwide delivery ETA", so no time.
 * A time is never added here without such a record; commerce-facts.ts `deliveryDays` (structured data) follows this.
 *
 * Owner, 26 Dec 2026: "Delivery times from the 20 November supplier-policy file: yes, treat them as confirmed, shown as
 * 'usually X–Y days'." So the source of every time below is docs/archive/SUPPLIER-POLICIES-2026-11-20.md, confirmed by
 * the owner on 26 Dec 2026. Each country has ONE full sentence (`delivery`, with the record's city split) and ONE short
 * form (`deliveryShort`, the whole range: sa 2 to 5 days, ae 24 to 48 hours, eg 2 to 5 working days). Both say «عادةً»:
 * a usual time, never a promise and never "guaranteed". Oman and Iraq: the record gives no time, so none is shown.
 */
/** Local facts only: what delivery costs, how long it takes, and how returns work in each country. */
const facts:Record<MarketCode,{shipping:string;delivery:string;deliveryShort:string;returns:string;returnsShort:string;orderNote:string}>={
 sa:{
  shipping:"رسوم التوصيل داخل السعودية 28 ريالًا للطلب كله.",
  delivery:"بعد تأكيد الطلب، يصل عادةً خلال يومين إلى 3 أيام في الرياض وجدة والدمام، وخلال 4 إلى 5 أيام في بقية المناطق.",
  deliveryShort:"يصل الطلب عادةً خلال يومين إلى 5 أيام",
  returns:"يمكنك طلب الاسترجاع خلال 7 أيام من استلام الطلب. احتفظ برقم الطلب، وحقوقك النظامية محفوظة.",
  returnsShort:"خلال 7 أيام",orderNote:"",
 },
 ae:{
  shipping:"رسوم التوصيل داخل الإمارات 19 درهمًا للطلب كله.",
  delivery:"بعد تأكيد الطلب، يصل عادةً خلال 24 إلى 48 ساعة.",
  deliveryShort:"يصل الطلب عادةً خلال 24 إلى 48 ساعة",
  returns:"يمكنك طلب الاسترجاع خلال 7 أيام من استلام الطلب. احتفظ برقم الطلب.",
  returnsShort:"خلال 7 أيام",orderNote:"",
 },
 om:{
  shipping:"رسوم التوصيل داخل عُمان 3 ريالات عُمانية للطلب كله.",
  delivery:"تختلف مدة التوصيل من ولاية إلى أخرى.",
  deliveryShort:"",
  returns:"إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه خلال 15 يومًا من استلام الطلب. احتفظ برقم الطلب.",
  returnsShort:"للمعيب أو المختلف خلال 15 يومًا",orderNote:"",
 },
 eg:{
  shipping:"رسوم التوصيل إلى جميع محافظات مصر 105 جنيهات للطلب كله.",
  delivery:"بعد تأكيد الطلب، يصل عادةً خلال يومَي عمل في القاهرة والجيزة والإسكندرية، وخلال 3 أيام عمل في الوجه البحري والقليوبية، وخلال يومين إلى 5 أيام عمل في بقية الوجهات.",
  deliveryShort:"يصل الطلب عادةً خلال يومين إلى 5 أيام عمل",
  returns:"إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه خلال 14 يومًا من استلام الطلب. احتفظ برقم الطلب. لا يمكن فتح الطرد قبل الدفع.",
  returnsShort:"للمعيب أو المختلف خلال 14 يومًا",orderNote:"لا يمكن فتح الطرد قبل الدفع.",
 },
 iq:{
  shipping:"رسوم التوصيل داخل العراق 7,000 دينار عراقي للطلب كله.",
  delivery:"تختلف مدة التوصيل من محافظة إلى أخرى.",
  deliveryShort:"",
  returns:"إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه خلال 14 يومًا من استلام الطلب. احتفظ برقم الطلب.",
  returnsShort:"للمعيب أو المختلف خلال 14 يومًا",orderNote:"",
 },
};
/**
 * A store whose prices include delivery (pricing/switch.ts, off; owner, 26 Dec 2026): the same fee, said the way it is
 * charged there. The amounts are the ones the cart takes off (offer-rules.ts DELIVERY_FEE), as in the fee sentences above.
 */
const once=(each:string)=>" وإذا طلبت أكثر من منتج نحسب التوصيل مرة واحدة: نخصم "+each+" عن كل منتج بعد الأول.";
const deliveredFacts:Record<MarketCode,{shipping:string}>={
 sa:{shipping:"أسعارنا شاملة التوصيل داخل السعودية."+once("28 ريالًا")},
 ae:{shipping:"أسعارنا شاملة التوصيل داخل الإمارات."+once("19 درهمًا")},
 om:{shipping:"أسعارنا شاملة التوصيل داخل عُمان."+once("3 ريالات عُمانية")},
 eg:{shipping:"أسعارنا شاملة التوصيل إلى جميع المحافظات."+once("105 جنيهات")},
 iq:{shipping:"أسعارنا شاملة التوصيل داخل العراق."+once("7,000 دينار عراقي")},
};
const deliveredWords=(market:MarketCode)=>deliveredOn(market)?{...deliveredFacts[market],topStripShort:"الأسعار شاملة التوصيل · "+paymentStrip}:{};
/** The figure is the fee the cart and the order charge (pricing/offer-rules.ts), written like every price. */
const perOrder=(market:MarketCode)=>"التوصيل "+formatMoney(BigInt(DELIVERY_FEE[market]),market)+" لكل طلب";
const build=(market:MarketCode):CustomerServiceCopy=>({
 payment:paymentAnswer,...facts[market],callHours:"",
 topStripShort:perOrder(market)+" · "+paymentStrip,
 // No order-tracking page exists yet (8 Dec 2026): never promise one. What is true: the confirmation call, and the order number she sees.
 tracking:"بعد إرسال الطلب تتلقّى اتصالًا لتأكيده قبل الشحن. احتفظ برقم الطلب الذي يظهر لك بعد إرساله لأي سؤال عنه.",
 confirmation:"راجع المنتج والكمية والعنوان ورقم "+marketLocal[market].phone+" قبل إرسال الطلب.",
 paymentHeading:paymentLabel,paymentHeadingCash:paymentStrip,returnsHeading:"الاسترجاع",
 shippingIntro:"كم تدفع، وكيف يصلك طلبك، وكيف تسترجع منتجًا: كل ذلك واضح قبل أن تطلب.",
 preCheckoutNotice:"الطلب غير متاح الآن، ونفتحه قريبًا. تجوّل على مهلك، واختياراتك تبقى في سلتك.",
 ...deliveredWords(market),
});
export const customerServiceCopy:Readonly<Record<MarketCode,CustomerServiceCopy>>={sa:build("sa"),ae:build("ae"),om:build("om"),eg:build("eg"),iq:build("iq")};
/**
 * From which total delivery is free, for a first-time reader, with what counts (owner, 1 Jan 2027). It follows the fee sentence (`shipping`) wherever a page
 * explains what delivery costs: the home page's questions, a section's, the help centre, the delivery page and the offers. The one wording for all of them.
 */
export const freeSentence=(amount:string):string=>`وإذا بلغ مجموع منتجاتك ${amount} أو أكثر، فالتوصيل مجاني. كل المنتجات تدخل في الحساب.`;
/** «مجاني للطلبات من 319 ر.س»: the store's live amount (minor units), or "" while the store has none. */
export const freeFromWords=(market:MarketCode,threshold:number|null):string=>threshold!==null&&hasFreeDelivery(market)?"مجاني للطلبات من "+formatMoney(BigInt(threshold),market):"";
/** The strip's second fact, short enough for one line at 360 px in every store: «توصيل مجاني من 239 ر.س». */
export const stripFree=(amount:string):string=>"توصيل مجاني من "+amount;
/**
 * The strip above the header on every page: one line, two facts (owner, 26 Dec 2026, offers session): «الدفع نقدًا عند
 * الاستلام · توصيل مجاني من Y». The fee itself is said where a price is (under it, in the cart, on the order). Where prices
 * include delivery, «الأسعار شاملة التوصيل · الدفع نقدًا عند الاستلام». `threshold`: the live amount.
 */
export function topStrip(market:MarketCode,threshold:number|null):string{
 if(threshold===null||!hasFreeDelivery(market))return customerServiceCopy[market].topStripShort;
 return paymentStrip+" · "+stripFree(formatMoney(BigInt(threshold),market));
}
