export const paymentLabel = "الدفع عند الاستلام";
// Owner, 25 Dec 2026: "it's cash on delivery": every sentence that explains payment says «نقدًا». The label above stays short.
// Owner, 26 Dec 2026: "Top strip: yes, «الدفع نقدًا عند الاستلام»." The strip above the header says cash; every other label keeps the short form.
export const paymentStrip = "الدفع نقدًا عند الاستلام";
export const paymentAnswer = "الدفع نقدًا عند الاستلام فقط. الدفع الإلكتروني غير متاح عبر الموقع.";

export function asksAboutPayment(message: string): boolean {
  const text = message.toLowerCase().replace(/[\u064b-\u065f\u0640]/g, "").replace(/[أإآ]/g, "ا");
  return /دفع|بتقبلوا.{0,10}كروت|بطاق|فيزا|ماستر\s?كارد|ابل\s?باي|مدى|انستا\s?باي|فودافون\s?كاش|كاش|نقد|اون\s?لاين|عند الاستلام|\b(pay(?:ment|pal)?|prepaid|cash|cod|cards?|visa|mastercard|mada|online payment)\b/i.test(text);
}
