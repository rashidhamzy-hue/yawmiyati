// Server-side pricing of a cash-on-delivery order (gate G3). The browser sends WHAT she chose (listing ids, set ids,
// quantities, destination) and never a price; this file prices it again from the released catalogue with the SAME
// rules the cart shows: single price or sale price, cheapest mix of approved "N for X" offers, our sets only while
// cheaper than their pieces, free delivery only from owner-approved rules, the market's delivery fee otherwise.
// Pure and unit-tested; src/test/order-pricing-parity.test.ts proves it agrees with the cart for the same basket.
import type { Market } from "../brain/markets.ts";
import { ORDER_REGIONS, regionFor } from "./regions.ts";
import { basePrice } from "../pricing/delivered.ts";
import { deliveredOn } from "../pricing/switch.ts";

export const MAX_LINE_QUANTITY = 6, MAX_LINES = 12;
export type OrderLineIn = { kind: "item"; listing_id: string; quantity: number } | { kind: "bundle"; bundle_id: string; quantity: number };
export type CatalogRow = {
  listing_id: string; slug: string; sku: string; list_price_minor: number; sale_price_minor: number | null;
  free_delivery: boolean; delivery_included: boolean;
  /** "N for X" options. `sku` set = Taager's own pack of N pieces ships instead of N of the product's SKU. */
  quantity_offers: { quantity: number; price_minor: number; free_delivery?: boolean; sku?: string }[];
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
/** Egypt's fee per governorate and every store's region list: the supplier's own (regions.ts). */
export const EGYPT_BANDS: { fee_minor: number; destinations: string[] }[] = [9500, 10000, 10500].map((fee_minor) => ({
  fee_minor, destinations: ORDER_REGIONS.eg.filter((r) => r.fee_minor === fee_minor).map((r) => r.value) }));
/** Every store's order must name one of the supplier's regions (its WooCommerce "state"); Egypt's also sets the fee. */
export function requiredRegions(market: Market): readonly string[] | null {
  return ORDER_REGIONS[market].map((r) => r.value);
}
export type ConfirmedFees = { flat_minor: number | null; zones: { places: string[]; fee_minor: number }[] } | null;
/**
 * Fee for this order, or null when Egypt has no destination yet. A fee the owner confirmed from the supplier's own
 * pages replaces ours only when it is DEARER (never a loss); the browser is then told the total changed.
 */
export function deliveryFeeFor(market: Market, destination: string | null | undefined, confirmed: ConfirmedFees = null): number | null {
  const ours = market === "eg" ? EGYPT_BANDS.find((b) => b.destinations.includes(destination ?? ""))?.fee_minor ?? null : FLAT_DELIVERY[market];
  if (ours === null) return null;
  const label = regionFor(market, destination)?.label;
  const zone = confirmed?.zones.find((z) => z.places.includes(destination ?? "") || (!!label && z.places.includes(label)))?.fee_minor;
  const theirs = zone ?? (market === "eg" ? null : confirmed?.flat_minor ?? null);
  return theirs !== null && theirs !== undefined && Number.isSafeInteger(theirs) && theirs > ours ? theirs : ours;
}

/** Cheapest way to buy `quantity` pieces from the single price and the approved offers (same rule as the cart). */
export function priceForQuantity(unit: number, offers: readonly { quantity: number; price_minor: number }[], quantity: number): { total: number; saving: number } {
  const p = planForQuantity(unit, offers, quantity);
  return { total: p.total, saving: p.saving };
}
/**
 * The same cheapest mix, with what it is made of: how many of each offer, and how many single pieces. On a tie the
 * offer that ships its own SKU (a Taager pack) is used, since it costs us less.
 */
export function planForQuantity<O extends { quantity: number; price_minor: number; sku?: string }>(unit: number, offers: readonly O[], quantity: number): { total: number; saving: number; uses: { offer: O; count: number }[]; singles: number } {
  const packs = offers.filter((o) => Number.isInteger(o.quantity) && o.quantity >= 2 && Number.isSafeInteger(o.price_minor) && o.price_minor > 0 && o.price_minor < unit * o.quantity)
    .sort((a, b) => Number(!a.sku) - Number(!b.sku));
  const best: number[] = [0], pick: number[] = [-1];
  for (let n = 1; n <= quantity; n++) {
    let v = best[n - 1] + unit, k = -1;
    packs.forEach((p, i) => { if (p.quantity <= n && best[n - p.quantity] + p.price_minor < v) { v = best[n - p.quantity] + p.price_minor; k = i; } });
    best.push(v); pick.push(k);
  }
  const counts = new Map<number, number>();
  let singles = 0;
  for (let n = quantity; n > 0;) {
    const k = pick[n];
    if (k < 0) { singles++; n--; } else { counts.set(k, (counts.get(k) ?? 0) + 1); n -= packs[k].quantity; }
  }
  return { total: best[quantity], saving: unit * quantity - best[quantity], uses: [...counts].map(([i, count]) => ({ offer: packs[i], count })), singles };
}
const unitOf = (r: CatalogRow) => (r.sale_price_minor !== null && r.sale_price_minor > 0 && r.sale_price_minor < r.list_price_minor ? r.sale_price_minor : r.list_price_minor);
/** A set's price shared between its pieces in proportion to their own prices, to the last minor unit. */
export function splitSetPrice(total: number, parts: { weight: number }[]): number[] {
  const sum = parts.reduce((s, p) => s + p.weight, 0);
  const out = parts.map((p) => Math.floor((total * p.weight) / sum));
  out[out.length - 1] += total - out.reduce((s, v) => s + v, 0);
  return out;
}

/**
 * A store whose prices include delivery (pricing/switch.ts, off): the catalogue on the BASE prices the storefront's readers
 * work with (delivered.ts), so the cart and the order agree to the last minor unit. The free-delivery basket rests there.
 * Switched off, the rows and offers come back as they are.
 */
export function basedCatalogue(market: Market, rows: readonly CatalogRow[], offers: OrderOffers): { rows: readonly CatalogRow[]; offers: OrderOffers } {
  if (!deliveredOn(market)) return { rows, offers };
  return {
    rows: rows.map((r) => {
      const base = (v: number) => basePrice(market, v, r.delivery_included || offers.delivery_included.includes(r.listing_id));
      return { ...r, list_price_minor: base(r.list_price_minor), sale_price_minor: r.sale_price_minor !== null && r.sale_price_minor > 0 ? base(r.sale_price_minor) : null,
        quantity_offers: r.quantity_offers.map((o) => ({ ...o, price_minor: base(o.price_minor) })) };
    }),
    offers: { ...offers, free_delivery: null, bundles: offers.bundles.map((b) => ({ ...b, price_minor: basePrice(market, b.price_minor) })) },
  };
}

export function quoteOrder(market: Market, lines: readonly OrderLineIn[], releasedRows: readonly CatalogRow[], releasedOffers: OrderOffers, destination: string | null, confirmed: ConfirmedFees = null): { ok: true; quote: Quote } | { ok: false; problem: QuoteProblem } {
  if (!lines.length) return { ok: false, problem: "empty" };
  const { rows, offers } = basedCatalogue(market, releasedRows, releasedOffers);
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
      const unit = unitOf(row), p = planForQuantity(unit, row.quantity_offers, line.quantity);
      // Taager's own pack ships as its SKU (one line per pack bought); every other piece as the product's SKU.
      let packTotal = 0, packPieces = 0;
      for (const u of p.uses) if (u.offer.sku && u.offer.sku !== row.sku) {
        items.push({ sku: u.offer.sku, slug: row.slug, quantity: u.count, total_minor: u.offer.price_minor * u.count });
        packTotal += u.offer.price_minor * u.count; packPieces += u.offer.quantity * u.count;
      }
      if (line.quantity > packPieces) items.push({ sku: row.sku, slug: row.slug, quantity: line.quantity - packPieces, total_minor: p.total - packTotal });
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
