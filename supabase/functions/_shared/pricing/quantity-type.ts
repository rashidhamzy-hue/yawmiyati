// Which products get a quantity price (owner, 26 Dec 2026): only what people buy several of. Consumables, small
// organisers, lights and small gifts get "2 pieces / 3 pieces"; a one-per-home product (a vacuum, a blender, a stroller)
// gets none, and its page shows one or two matching products instead.
//
// Decided by the product TYPE, which our titles always name first («شامبو …», «منظم …», «مصباح …»), never by section or
// by profit. One pattern, written so that Postgres reads it too (`title ~ SEVERAL_PATTERN`), so a report can count the
// same products the nightly step picks. Tests: src/test/quantity-type.test.ts.
import type { PriceMarket } from "./switch.ts";

/** Used up and bought again. */
const CONSUMABLE = ["شامبو", "بلسم", "كريم", "زيت", "سيروم", "صابون", "صابونة", "غسول", "لوشن", "معجون", "بخاخ", "قطرات", "عطر", "معطر", "مزيل", "منظف", "ملمع", "مجدد", "بودرة",
  "طمي", "حناء", "صبغة", "قناع", "ماسك", "مقشر", "مرطب", "واقي", "جل", "أكياس", "كيس", "مناديل", "لفة", "ليفة", "إسفنج", "إسفنجة", "شريط", "لاصق", "لاصقات", "ملصقات", "لصقات", "رقع",
  "فلتر", "فلاتر", "شفرات", "بطاريات", "شمع", "شموع", "بخور", "أعواد", "قلم", "أقلام", "طلاء", "غراء", "أقراص", "كبسولات", "مسحوق", "سائل", "رذاذ", "مناشف", "جوارب", "قفازات", "شرائط", "رغوة", "كيسان", "موس", "واكس", "ورق", "قماش", "مصحح", "منشفة"];
/** Small organisers: one per shelf, door or drawer. */
const ORGANISER = ["منظم", "منظمات", "علاقة", "علاقات", "خطاف", "خطافات", "مشبك", "مشابك", "سلة", "سلال", "علبة", "علب", "برطمان", "برطمانات", "حافظة", "رف", "شماعة", "شماعات", "قفل", "أقفال", "فرشاة"];
/** Lights: one per room, cupboard or corner. */
const LIGHT = ["مصباح", "مصابيح", "كشاف", "كشافات", "لمبة", "لمبات", "إضاءة", "ضوء", "أضواء", "فانوس", "شمعة"];
/** Small gifts. */
const GIFT = ["كوب", "أكواب", "مج", "ميدالية", "محفظة", "زجاجة", "قارورة", "مطارة", "ترمس", "دفتر", "مسبحة", "سبحة", "إطار", "مبخرة", "مجسم"];

/** What makes a product one-per-home whatever its first word: a motor, a heater, a screen, a battery pack, furniture. */
const ONE_PER_HOME = ["كهربائي", "كهربائية", "لاسلكي", "لاسلكية", "واط", "فولت", "موتور", "محرك", "شاشة", "باور بنك", "باور بانك", "بلوتوث", "تجفيف", "إسقاط", "كاميرا", "شحن", "للشحن", "USB", "مساج", "تدليك", "بخزان", "ملابس", "أحذية", "معدني", "خشبي", "خشبية", "طبقات", "أدراج", "رفوف", "أرفف",
  "إلكتروني", "إلكترونية", "سشوار", "تمليس", "تصفيف", "حرارية", "حراري", "لحام", "دوارة", "هاتف", "جوال", "تلقائي", "تلقائية", "أوتوماتيكي", "أوتوماتيكية",
  // 30 Dec 2026, read on the titles that showed a quantity price in the five stores: a machine or a holder that only names what it holds («مسدس رغوة», «موزع صابون», «مرطب هواء»), and
  // the larger pieces a home has once (a trolley, a shelf of several levels, a rack over the sink, a mister system).
  "جهاز", "آلة", "ماكينة", "مسدس", "موزع", "صانع", "صانعة", "حامل", "مروحة", "نظام", "خزان", "شاحن", "شاحنة", "منفذ", "مشغل", "مرطب هواء", "منظف أذن", "منظف الأذن", "ماسك الصحون", "واقي رذاذ", "واقي شمس دائري",
  "أدوار", "طوابق", "بطابقين", "بطبقتين", "طبقتان", "بعجلات", "متحرك", "حوض قابل", "الدوار", "دوار", "أثقال", "الأثقال", "المقالي", "مقعد", "بالبخار", "حافظة ماء", "كيس ماء", "فرشاة شعر", "فرشاة الشعر", "فرشاة توزيع", "معلق"];

const alt = (words: readonly string[]) => words.join("|");
/** The type is among the first two words of a title; a leading count («4 مشابك») or «طقم / مجموعة» and «ال» are skipped. */
export const SEVERAL_PATTERN = "^\\s*(?:(?:\\d+|طقم|مجموعة|عبوة|عبوتان|زوج)\\s+)?(?:\\S+\\s+)?(?:ال)?(?:" + alt([...CONSUMABLE, ...ORGANISER, ...LIGHT, ...GIFT]) + ")(?:\\s|$|،)";
export const ONE_PER_HOME_PATTERN = "(?:^|\\s)[وبل]?(?:ال)?(?:" + alt(ONE_PER_HOME) + ")(?:\\s|$|،)";
const several = new RegExp(SEVERAL_PATTERN), onePerHome = new RegExp(ONE_PER_HOME_PATTERN);

/** One piece dearer than this is not an impulse to double (about US$25), in minor units. */
export const SEVERAL_MAX_SINGLE: Record<PriceMarket, number> = { sa: 9900, ae: 9900, om: 9900, eg: 119900, iq: 33000000 };

export type QuantityType = "several" | "one_per_home";
/**
 * `several`: the ladder may offer 2 and 3 pieces. `one_per_home`: single pieces only.
 * A device word anywhere in the title wins: «بخاخ نانو لاسلكي» is an appliance, «بخاخ تنظيف المكيف» is a can that runs out.
 */
export function quantityType(market: PriceMarket, title: string, price_minor: number): QuantityType {
  if (price_minor > SEVERAL_MAX_SINGLE[market] || !several.test(title)) return "one_per_home";
  return onePerHome.test(title) ? "one_per_home" : "several";
}
export const boughtInSeveral = (market: PriceMarket, title: string, price_minor: number): boolean => quantityType(market, title, price_minor) === "several";
