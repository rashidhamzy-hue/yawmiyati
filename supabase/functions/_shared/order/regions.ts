// Where an order goes, per store, exactly as the supplier knows it (8 Dec 2026).
// The supplier's WooCommerce plugin (taager-addon 1.12.0, includes/class-taager-checkout-customizer.php) fills each
// connector site's list of "states" from https://stores.api.taager.com/stores/WOOCOMMERCE/zones, keyed by
// `storeProvinceName`. An order whose state is not one of those names reaches the supplier with its province still to
// choose ("قيد الانتظار لاختيار المحافظة" on the supplier's own order page), so every store's order form asks for one of
// them. `value` is the supplier's name, sent unchanged as the order's state; `label` is what the shopper reads (correct
// spelling, no tatweel, the governorate's usual name). Read from that address on 8 Dec 2026; the nightly check
// compares it again (order_site step) so a change shows up in /admin.
// Egypt's fees are the supplier's per governorate (95 / 100 / 105 EGP), the same three bands the service pages state.
import type { Market } from "../brain/markets.ts";

export type OrderRegion = { value: string; label: string; fee_minor?: number };
const same = (names: string[]): OrderRegion[] => names.map((n) => ({ value: n, label: n }));
const byLabel = (a: OrderRegion, b: OrderRegion) => a.label.localeCompare(b.label, "ar");

export const ORDER_REGIONS: Record<Market, readonly OrderRegion[]> = {
  sa: same(["منطقة الرياض", "منطقة مكة المكرمة", "المنطقة الشرقية", "منطقة المدينة المنورة", "منطقة القصيم", "منطقة عسير", "منطقة تبوك",
    "منطقة حائل", "منطقة الحدود الشمالية", "منطقة جازان", "منطقة نجران", "منطقة الباحة", "منطقة الجوف"]),
  // The supplier's UAE list also holds «الكويت» (another country): not offered here.
  ae: same(["أبو ظبي", "دبي", "الشارقة", "عجمان", "أم القيوين", "رأس الخيمة", "الفجيرة"]),
  eg: [
    { value: "القاهرة", label: "القاهرة", fee_minor: 9500 }, { value: "الجيزة", label: "الجيزة", fee_minor: 9500 },
    { value: "الأسكندرية", label: "الإسكندرية", fee_minor: 9500 },
    { value: "القليوبية", label: "القليوبية", fee_minor: 10000 }, { value: "الدقهلية", label: "الدقهلية", fee_minor: 10000 },
    { value: "الشرقية", label: "الشرقية", fee_minor: 10000 }, { value: "الغربية", label: "الغربية", fee_minor: 10000 },
    { value: "المنوفية", label: "المنوفية", fee_minor: 10000 }, { value: "البحيرة", label: "البحيرة", fee_minor: 10000 },
    { value: "كفر الشيخ", label: "كفر الشيخ", fee_minor: 10000 }, { value: "دمياط", label: "دمياط", fee_minor: 10000 },
    { value: "بور سعيد", label: "بورسعيد", fee_minor: 10000 }, { value: "الاسماعيلية", label: "الإسماعيلية", fee_minor: 10000 },
    { value: "سويس", label: "السويس", fee_minor: 10000 }, { value: "بني سويف", label: "بني سويف", fee_minor: 10000 },
    { value: "الفيوم", label: "الفيوم", fee_minor: 10500 }, { value: "منيا", label: "المنيا", fee_minor: 10500 },
    { value: "اسيوط", label: "أسيوط", fee_minor: 10500 }, { value: "سوهاج", label: "سوهاج", fee_minor: 10500 },
    { value: "قنا", label: "قنا", fee_minor: 10500 }, { value: "الأقصر", label: "الأقصر", fee_minor: 10500 },
    { value: "أسوان", label: "أسوان", fee_minor: 10500 }, { value: "البحر الأحمر / الغردقة", label: "البحر الأحمر (الغردقة)", fee_minor: 10500 },
    { value: "مطروح", label: "مطروح", fee_minor: 10500 },
  ],
  iq: [
    { value: "بغداد", label: "بغداد" }, { value: "بصرة", label: "البصرة" }, { value: "موصل", label: "نينوى (الموصل)" },
    { value: "اربيل", label: "أربيل" }, { value: "سليمانية", label: "السليمانية" }, { value: "دهوك", label: "دهوك" },
    { value: "كركوك", label: "كركوك" }, { value: "نجف", label: "النجف" }, { value: "كربلاء", label: "كربلاء" },
    { value: "بابل", label: "بابل" }, { value: "الانبار", label: "الأنبار" }, { value: "ديالى", label: "ديالى" },
    { value: "صلاح الدين", label: "صلاح الدين" }, { value: "كوت", label: "واسط (الكوت)" }, { value: "دوانية", label: "القادسية (الديوانية)" },
    { value: "سماوة", label: "المثنى (السماوة)" }, { value: "ميسان", label: "ميسان" },
  ],
  // Oman's list is by wilayat. The supplier writes some names with tatweel («صحـم»): sent as written, shown without it.
  om: ["مسقط", "مطرح", "بوشر", "السيب", "العامرات", "قريات", "صحار", "صلالة", "نزوى", "البريمي", "الجبل الأخضر", "الخابورة", "الحمراء", "الدقم",
    "السنينة", "السويق", "العوابي", "الكامل والوفي", "إبراء", "إزكي", "أدم", "بهلاء", "جعلان بني بو علي", "شناص", "سمائل", "صحـم", "صـور", "طاقة",
    "عبري", "لـوى", "محوت", "مصيرة", "منـح", "هيماء", "وادي المعاول", "وادي بني خالـد", "ينقل", "الرستاق", "القابل", "المصنعة", "المضيبي",
    "بدبد", "بخـاء", "بديـة", "بركاء", "ثمريت", "جعلان بني بو حسن", "خصب", "دماء والطائين", "ضنك", "محضة", "مربـاط", "نخل"]
    .map((n) => ({ value: n, label: n.replace(/ـ/g, "") })).sort(byLabel),
};

/** The regions the order form offers for this store (every store asks: the supplier needs it). */
export const orderRegionsFor = (market: Market): readonly OrderRegion[] => ORDER_REGIONS[market];
/** The supplier's region for a value the browser sent, or null when it is not one of the store's. */
export function regionFor(market: Market, value: string | null | undefined): OrderRegion | null {
  return ORDER_REGIONS[market].find((r) => r.value === (value ?? "")) ?? null;
}
/** The WooCommerce country code the supplier's plugin gives each store's site. It maps Iraq (IRQ) to "IR", so an
 *  order from its own checkout carries "IR"; ours does the same so the supplier reads it like one of its own. */
export const WOO_COUNTRY: Record<Market, string> = { sa: "SA", ae: "AE", om: "OM", eg: "EG", iq: "IR" };
