import type {MarketCode} from "./markets";
/**
 * Words of the message form (owner, 27 Dec 2026): what a customer writes when the store helper, the help page or the
 * returns text is not enough. Part of the market dictionary, one text for all five markets (docs/ARABIC-STYLE.md).
 * The answer after sending promises no hour, and nothing here names a phone number or an app.
 */
const base={
 title:"اكتب لنا رسالة",intro:"اكتب ما حدث، وكيف نتواصل معك.",open:"اكتب لنا رسالة",
 messageLabel:"رسالتك",messageHint:"لا تكتب بيانات بطاقة أو كلمات مرور.",contactLabel:"رقم الهاتف أو البريد الإلكتروني",orderLabel:"رقم الطلب، إن وُجد",example:"مثال:",
 send:"إرسال الرسالة",sending:"نرسل رسالتك…",sent:"وصلتنا رسالتك، وسنتواصل معك قريبًا.",sentCase:(n:string)=>"رقم رسالتك "+n+". احتفظ به لأي سؤال عنها.",
 errMessage:"اكتب رسالتك في بضع كلمات على الأقل.",errContact:"اكتب رقم هاتف أو بريدًا إلكترونيًّا صحيحًا لنتواصل معك.",errOrder:(example:string)=>"رقم الطلب غير صحيح. اكتبه مثل "+example+"، أو اترك الخانة فارغة.",
 limited:"لا يمكننا استقبال رسالة أخرى الآن. حاول مرة أخرى لاحقًا.",failed:"تعذّر إرسال رسالتك الآن. لم يُحذف ما كتبته، فحاول مرة أخرى بعد قليل.",
 keep:"نستخدم رسالتك للرد عليك فقط، ونحذفها بعد 90 يومًا.",privacyLink:"الخصوصية",trap:"اترك هذه الخانة فارغة",
};
export type MessageCopy=typeof base;
export const messageCopy=(_market:MarketCode):MessageCopy=>base;
