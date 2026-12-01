// Server-side pricing of a cash-on-delivery order (gate G3). The browser sends WHAT she chose (listing ids, set ids,
// quantities, destination) and never a price; this file prices it again from the released catalogue with the SAME
// rules the cart shows: single price or sale price, cheapest mix of approved "N for X" offers, our sets only while
// cheaper than their pieces, free delivery only from owner-approved rules, the market's delivery fee otherwise.
// Pure and unit-tested; src/test/order-pricing-parity.test.ts proves it agrees with the cart for the same basket.
import type { Market } from "../brain/markets.ts";

export const MAX_LINE_QUANTITY = 6, MAX_LINES = 12;
export type OrderLineIn = { kind: "item"; listing_id: string; quantity: number } | { kind: "bundle"; bundle_id: string; quantity: number };
export type CatalogRow = {
  listing_id: string; slug: string; sku: string; list_price_minor: number; sale_price_minor: number | null;
  free_delivery: boolean; delivery_included: boolean; quantity_offers: { quantity: number; price_minor: number; free_delivery?: boolean }[];
};
export type OfferBundle = { id: string; slug: string; price_minor: number; free_delivery?: boolean; items: { listing_id: string; quantity: number }[] };
export type OrderOffers = { free_delivery: { threshold_minor: number } | null; delivery_included: string[]; bundles: OfferBundle[] };
/** One thing the supplier ships: a SKU, how many, and what the customer pays for those pieces together. */
export type OrderItem = { sku: string; slug: string; quantity: number; total_minor: number; set?: string };
export type Quote = {
  items: OrderItem[]; subtotal_minor: number; saving_minor: number; delivery_minor: number; total_minor: number;
  free_delivery: "included" | "threshold" | ""; lines: number; pieces: number; slugs: string[];
};
export type QuoteProblem = "empty" | "invalid_line" | "unavailable_item" | "destination_required";

/** Delivery fee the customer pays, in minor units: the amounts the cart and the service pages state. */
export const FLAT_DELIVERY: Record<Exclude<Market, "eg">, number> = { sa: 2800, ae: 1900, om: 3000, iq: 7000000 };
export const EGYPT_BANDS: { fee_minor: number; destinations: string[] }[] = [
  { fee_minor: 9500, destinations: ["القاهرة", "الجيزة", "الإسكندرية"] },
  { fee_minor: 10000, destinations: ["بورسعيد", "كفر الشيخ", "المحلة", "العاشر من رمضان", "طنطا", "بني سويف", "دمياط", "البحيرة", "الدقهلية", "الشرقية", "الغربية", "القليوبية", "الإسماعيلية", "المنوفية", "السويس"] },
  { fee_minor: 10500, destinations: ["المنيا", "وادي النطرون", "مطروح", "الأقصر", "الساحل الشمالي", "البحر الأحمر", "سوهاج", "أسيوط", "الفيوم", "العين السخنة", "أسوان", "قنا"] },
];
/** Saudi regions exactly as the supplier's WooCommerce plugin lists them; the order's "state" must be one of them. */
export const SAUDI_REGIONS: readonly string[] = ["منطقة الرياض","منطقة مكة المكرمة","المنطقة الشرقية","منطقة المدينة المنورة","منطقة القصيم","منطقة عسير","منطقة تبوك","منطقة حائل","منطقة الحدود الشمالية","منطقة جازان","منطقة نجران","منطقة الباحة","منطقة الجوف"];
/** Markets whose order must name one of a fixed list of regions (Egypt's list is the fee bands above). */
export function requiredRegions(market: Market): readonly string[] | null {
  return market === "sa" ? SAUDI_REGIONS : market === "eg" ? EGYPT_BANDS.flatMap((b) => b.destinations) : null;
}
export type ConfirmedFees = { flat_minor: number | null; zones: { places: string[]; fee_minor: number }[] } | null;
/**
 * Fee for this order, or null when Egypt has no destination yet. A fee the owner confirmed from the supplier's own
 * pages replaces ours only when it is DEARER (never a loss); the browser is then told the total changed.
 */
export function deliveryFeeFor(market: Market, destination: string | null | undefined, confirmed: ConfirmedFees = null): number | null {
  const ours = market === "eg" ? EGYPT_BANDS.find((b) => b.destinations.includes(destination ?? ""))?.fee_minor ?? null : FLAT_DELIVERY[market];
  if (ours === null) return null;
  const zone = confirmed?.zones.find((z) => z.places.includes(destination ?? ""))?.fee_minor;
  const theirs = zone ?? (market === "eg" ? null : confirmed?.flat_minor ?? null);
  return theirs !== null && theirs !== undefined && Number.isSafeInteger(theirs) && theirs > ours ? theirs : ours;
}

/** Cheapest way to buy `quantity` pieces from the single price and the approved offers (same rule as the cart). */
export function priceForQuantity(unit: number, offers: readonly { quantity: number; price_minor: number }[], quantity: number): { total: number; saving: number } {
  const packs = offers.filter((o) => Number.isInteger(o.quantity) && o.quantity >= 2 && Number.isSafeInteger(o.price_minor) && o.price_minor > 0 && o.price_minor < unit * o.quantity);
  const best: number[] = [0];
  for (let n = 1; n <= quantity; n++) {
    let v = best[n - 1] + unit;
    for (const p of packs) if (p.quantity <= n) v = Math.min(v, best[n - p.quantity] + p.price_minor);
    best.push(v);
  }
  return { total: best[quantity], saving: unit * quantity - best[quantity] };
}
const unitOf = (r: CatalogRow) => (r.sale_price_minor !== null && r.sale_price_minor > 0 && r.sale_price_minor < r.list_price_minor ? r.sale_price_minor : r.list_price_minor);
/** A set's price shared between its pieces in proportion to their own prices, to the last minor unit. */
export function splitSetPrice(total: number, parts: { weight: number }[]): number[] {
  const sum = parts.reduce((s, p) => s + p.weight, 0);
  const out = parts.map((p) => Math.floor((total * p.weight) / sum));
  out[out.length - 1] += total - out.reduce((s, v) => s + v, 0);
  return out;
}

export function quoteOrder(market: Market, lines: readonly OrderLineIn[], rows: readonly CatalogRow[], offers: OrderOffers, destination: string | null, confirmed: ConfirmedFees = null): { ok: true; quote: Quote } | { ok: false; problem: QuoteProblem } {
  if (!lines.length) return { ok: false, problem: "empty" };
  const seen = new Set<string>();
  if (lines.length > MAX_LINES || lines.some((l) => !Number.isInteger(l.quantity) || l.quantity < 1 || l.quantity > MAX_LINE_QUANTITY)) return { ok: false, problem: "invalid_line" };
  const items: OrderItem[] = [], slugs: string[] = [];
  let subtotal = 0, saving = 0, eligible = 0, included = false, pieces = 0;
  for (const line of lines) {
    const id = line.kind === "item" ? "i:" + line.listing_id : "b:" + line.bundle_id;
    if (seen.has(id)) return { ok: false, problem: "invalid_line" };
    seen.add(id);
    if (line.kind === "item") {
      const row = rows.find((r) => r.listing_id === line.listing_id);
      if (!row || !row.sku) return { ok: false, problem: "unavailable_item" };
      const unit = unitOf(row), p = priceForQuantity(unit, row.quantity_offers, line.quantity);
      items.push({ sku: row.sku, slug: row.slug, quantity: line.quantity, total_minor: p.total });
      slugs.push(row.slug); subtotal += p.total; saving += p.saving; pieces += line.quantity;
      if (row.delivery_included || offers.delivery_included.includes(row.listing_id)) included = true;
      // A discounted quantity price counts toward free delivery only if every approved offer of the product is flagged.
      if (row.free_delivery && (p.saving === 0 || row.quantity_offers.every((o) => o.free_delivery === true))) eligible += p.total;
      continue;
    }
    const bundle = offers.bundles.find((b) => b.id === line.bundle_id);
    const parts = bundle?.items.map((i) => ({ i, row: rows.find((r) => r.listing_id === i.listing_id) })) ?? [];
    if (!bundle || parts.length < 2 || parts.some((p) => !p.row || !p.row.sku)) return { ok: false, problem: "unavailable_item" };
    const separate = parts.reduce((s, p) => s + unitOf(p.row!) * p.i.quantity, 0);
    // A set is only a set while it is cheaper than its pieces; otherwise it is not offered.
    if (bundle.price_minor >= separate) return { ok: false, problem: "unavailable_item" };
    const total = bundle.price_minor * line.quantity;
    const shares = splitSetPrice(total, parts.map((p) => ({ weight: unitOf(p.row!) * p.i.quantity })));
    parts.forEach((p, n) => items.push({ sku: p.row!.sku, slug: p.row!.slug, quantity: p.i.quantity * line.quantity, total_minor: shares[n], set: bundle.slug }));
    slugs.push(bundle.slug); subtotal += total; saving += (separate - bundle.price_minor) * line.quantity; pieces += line.quantity;
    if (bundle.free_delivery === true) eligible += total;
  }
  const threshold = offers.free_delivery?.threshold_minor ?? null;
  const free: Quote["free_delivery"] = included ? "included" : threshold !== null && eligible >= threshold ? "threshold" : "";
  const fee = free ? 0 : deliveryFeeFor(market, destination, confirmed);
  if (fee === null) return { ok: false, problem: "destination_required" };
  return { ok: true, quote: { items, subtotal_minor: subtotal, saving_minor: saving, delivery_minor: fee, total_minor: subtotal + fee, free_delivery: free, lines: lines.length, pieces, slugs } };
}
