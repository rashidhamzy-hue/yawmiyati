// Daily offers (29 Nov 2026): 8-12 offers a day per market, chosen from real economics, proposed for TOMORROW.
// The brain proposes; the owner approves with "Approve all" (or autopilot, once he switched it on); the database
// re-checks every offer on every read with the supplier's current cost (migration 20261202090000_daily_offers.sql).
// Three sources, in this order of preference:
//   taager_sale : the supplier's own sale is running and lasts 3 days past the day -> part of its saving is passed on.
//   quantity    : "N for X", profitable at the FULL cost of every piece until "Taager discounts proven" is on.
// No offer goes under the supplier's minimum price (owner rule, 29 Nov 2026: unproven until the first test order).
//   markdown    : a one-day lower price paid out of our own margin above the band's floor.
// The same arithmetic as the database (store_profit, the US$2 floor, the 15% band): nothing here can propose a loss,
// and if it ever did the database would refuse to approve it. Pure functions, integer minor units, no I/O.
import { pricePoints } from "./economics.ts";
import { offerMinimum } from "./taager-economics.ts";
import { usdToMinor, type MarketFacts } from "./markets.ts";
import { QUANTITY_MAX_SINGLE_USD, QUANTITY_SECTIONS } from "./offers.ts";
import { dearerTier } from "./supplier-sanity.ts";

/** delivery_fee_minor: what she pays for delivery on a normal day (store_commerce_facts); a free-delivery day saves her that. */
export type DailyFacts = { vat_added_profit_bps: number; taager_discounts_proven: boolean; margin_floor_minor: number; margin_min_bps: number; undelivered_cost_minor: number; delivery_fee_minor?: number | null };
export type DailyListing = {
  listing_id: string; slug: string; title: string; category: string | null; price_minor: number; cost_minor: number; floor_minor: number | null;
  is_bundle?: boolean; score?: number | null; created_at?: string | null; stock_per_day?: number | null; family_key?: string | null;
  tiers?: { quantity: number; price_minor: number; cost_minor: number }[];
  supplier_sale?: { price_minor: number | null; cost_minor: number | null; starts_at: string | null; expires_at: string | null } | null;
  standing_sale_minor?: number | null; standing_quantity?: { quantity: number; price_minor: number }[];
  delivery_included?: boolean; in_sets?: { price_minor: number; separate_minor: number; quantity: number }[]; last_offered?: string | null;
  /** When the usual price started. A price cut needs it held a full day before the offer's day (5 Dec 2026). */
  price_since?: string | null;
};
export type DailyInputs = { today: string; target: { day: string; starts_at: string; ends_at: string }; facts: DailyFacts; listings: DailyListing[] };
export type DailyProposal = {
  kind: "taager_sale" | "quantity" | "markdown" | "free_delivery"; listing_id: string; quantity: number; price_minor: number;
  /** For the owner's eyes only: why this product, what it saves her, what it earns. */
  meta: { why: string; saving_pct: number; regular_minor: number; profit_minor: number; category: string | null };
};
// 2 Dec 2026, owner: "a customer looking at a daily offer should expect a huge discount" (the section showed 90 instead
// of 99). A daily offer saves at least 15% (aims for about 20%) or it is not made; fewer offers, never filler. It may
// earn less than the normal 15% band for one day, never less than the $2 floor and 8% of its price.
export const DAILY_MIN_SAVING = 0.15, DAILY_MIN_MARGIN_BPS = 800;
/** A free-delivery day saves her a fixed, visible fee: it counts from 10% of her usual door total (database: store_daily_offer_state). */
export const DAILY_FREE_DELIVERY_MIN_SAVING = 0.1;
const MAX = 12, PER_SECTION = 3, MIN_SAVING = DAILY_MIN_SAVING, REPEAT_DAYS = 7, DAY = 86_400_000;
const supplierUtc = (t: string | null | undefined) => (t ? Date.parse(/(Z|[+-]\d{2}:?\d{2})$/.test(t) ? t : t + "Z") : NaN);

/** Delivered profit exactly as the database computes it (store_profit minus the market's cost of undelivered orders). */
export function dailyProfit(price: number, cost: number, floor: number | null, f: DailyFacts): number {
  return price - cost - Math.ceil((Math.max(0, price - (floor ?? cost)) * f.vat_added_profit_bps) / 10000) - f.undelivered_cost_minor;
}
/** What an offer at this price must earn: the market's floor per delivered order and the band's minimum margin. */
export const dailyRequired = (price: number, f: DailyFacts) => Math.max(f.margin_floor_minor, Math.ceil((price * Math.min(f.margin_min_bps, DAILY_MIN_MARGIN_BPS)) / 10000));

const words = (t: string) => new Set(t.normalize("NFKC").replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3));
function alike(a: DailyListing, b: DailyListing): boolean {
  if (a.family_key && a.family_key === b.family_key) return true;
  const x = words(a.title), y = words(b.title), min = Math.min(x.size, y.size);
  if (!min) return false;
  let n = 0; for (const w of x) if (y.has(w)) n++;
  return n / min >= 0.6;
}
/** The shopper-friendly price nearest to `target` inside [lo, hi] that passes `ok`; null when none does. */
function pick(lo: number, hi: number, target: number, m: MarketFacts, ok: (p: number) => boolean): number | null {
  if (hi < lo) return null;
  const c = pricePoints(lo, hi, m).filter((p) => p >= lo && p <= hi && ok(p)).sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b);
  return c[0] ?? null;
}

type Candidate = DailyProposal & { l: DailyListing; points: number };
function candidateFor(l: DailyListing, i: DailyInputs, m: MarketFacts, dayStart: number, dayEnd: number, preferQuantity: boolean): Candidate | null {
  const f = i.facts;
  if (!Number.isSafeInteger(l.price_minor) || !Number.isSafeInteger(l.cost_minor) || l.price_minor <= 0 || l.cost_minor <= 0 || l.delivery_included) return null;
  if (l.last_offered && Date.parse(i.target.day) - Date.parse(l.last_offered) <= REPEAT_DAYS * DAY) return null;
  const unitNow = Math.min(l.price_minor, l.standing_sale_minor ?? l.price_minor);
  const fresh = !!l.created_at && dayStart - Date.parse(l.created_at) < 30 * DAY, moving = Number(l.stock_per_day ?? 0);
  const sale = l.supplier_sale, saleEnd = supplierUtc(sale?.expires_at), saleStart = supplierUtc(sale?.starts_at);
  const saleRuns = !!sale && Number.isFinite(saleEnd) && saleEnd >= dayEnd + 3 * DAY && !(saleStart > dayStart) && (sale.cost_minor ?? l.cost_minor) < l.cost_minor;
  const reasons = [fresh ? "new at the supplier this month" : null, moving >= 3 ? `about ${Math.round(moving)} pieces a day leaving the supplier's stock` : null].filter(Boolean) as string[];
  const points = (fresh ? 3 : 0) + (moving >= 3 ? 2 : moving >= 1 ? 1 : 0) + (saleRuns ? 3 : 0) + Math.min(3, Math.max(0, Number(l.score ?? 0)) / 3);
  // A set that holds this product must stay cheaper than its pieces at the day's price.
  const setsOk = (p: number) => (l.in_sets ?? []).every((s) => s.price_minor < s.separate_minor - Math.max(1, s.quantity) * (l.price_minor - p));
  const out = (kind: DailyProposal["kind"], quantity: number, price: number, regular: number, profit: number, why: string): Candidate => ({
    kind, listing_id: l.listing_id, quantity, price_minor: price, l, points: points + Math.min(2, ((regular - price) / regular) * 10),
    meta: { why: [why, ...reasons].join("; ") + ".", saving_pct: Math.round(((regular - price) / regular) * 1000) / 10, regular_minor: regular, profit_minor: profit, category: l.category } });

  // 1. The supplier's sale: pass half of its saving on, never under its sale minimum, and still inside the band at the cost we may count on.
  if (saleRuns) {
    const cost = f.taager_discounts_proven ? sale!.cost_minor ?? l.cost_minor : l.cost_minor, floor = f.taager_discounts_proven ? sale!.price_minor ?? l.floor_minor : l.floor_minor;
    // Never under Taager's minimum: its sale minimum only once G1 proves Taager applies it, else the regular one.
    const lowest = Math.max(1, offerMinimum({ floor_minor: l.floor_minor, sale_price_minor: sale!.price_minor ?? null, proven: f.taager_discounts_proven }) ?? Number.MAX_SAFE_INTEGER);
    const target = unitNow - Math.round((l.cost_minor - (sale!.cost_minor ?? l.cost_minor)) / 2);
    const p = pick(lowest, Math.floor(unitNow * (1 - MIN_SAVING)), target, m, (v) => dailyProfit(v, cost, floor, f) >= dailyRequired(v, f) && setsOk(v));
    if (p !== null) return out("taager_sale", 1, p, unitNow, dailyProfit(p, cost, floor, f), "the supplier's own sale is running and lasts past this day");
  }
  // 2. Several pieces for one price: full cost of every piece (the supplier's quantity price only once it is proven),
  //    and it must earn at least what one single sale earns.
  const quantity = (): Candidate | null => {
    // Same rule as standing quantity deals (offers.ts): only where she buys several. 2 Dec 2026 the daily step still
    // proposed "2 kids' motorbikes", "2 slow juicers", "2 vegetable choppers".
    if (!l.standing_quantity?.length && dearerTier(l.cost_minor, l.tiers)) return null; // single pieces only (owner, 23 Dec 2026)
    if (l.is_bundle || l.price_minor > usdToMinor(QUANTITY_MAX_SINGLE_USD, m) || !QUANTITY_SECTIONS.includes(l.category ?? "")) return null;
    const single = dailyProfit(unitNow, l.cost_minor, l.floor_minor, f);
    for (const [q, share] of [[2, 0.8], [3, 0.75]] as const) {
      const standing = l.standing_quantity?.find((s) => s.quantity === q)?.price_minor;
      const regular = Math.min(q * unitNow, standing ?? q * unitNow);
      const tier = f.taager_discounts_proven ? l.tiers?.find((t) => t.quantity === q && t.cost_minor < q * l.cost_minor) : undefined;
      const profit = (v: number) => (tier ? dailyProfit(v, tier.cost_minor, tier.price_minor, f) : dailyProfit(v, q * l.cost_minor, null, f));
      // Never under the supplier's minimum for that many pieces (its own quantity minimum when it states one).
      const lowest = Math.max(q * l.cost_minor + 1, offerMinimum({ floor_minor: l.floor_minor, quantity: q, tier_price_minor: l.tiers?.find((t) => t.quantity === q)?.price_minor ?? null, proven: f.taager_discounts_proven }) ?? Number.MAX_SAFE_INTEGER);
      const p = pick(lowest, Math.floor(regular * (1 - MIN_SAVING)), Math.round(q * unitNow * share), m, (v) => profit(v) >= dailyRequired(v, f) && profit(v) >= single);
      if (p !== null) return out("quantity", q, p, regular, profit(p), `${q} pieces for one price, counted at ${tier ? "the supplier's proven quantity cost" : "the full cost of every piece"}`);
    }
    return null;
  };
  // 3. A one-day lower price out of our own margin: about 20% off (at least 15%), never under the supplier's minimum.
  const markdown = (): Candidate | null => {
    // Only on a usual price that held a full day before the offer's day: the card then shows it crossed out with the
    // saving. A cut from a price set yesterday could show nothing but «سعر اليوم».
    if (l.price_since && Date.parse(l.price_since) > Date.parse(i.target.starts_at) - DAY) return null;
    const lowest = Math.max(l.floor_minor ?? 1, l.cost_minor + 1);
    const p = pick(lowest, Math.floor(unitNow * (1 - MIN_SAVING)), Math.round(unitNow * 0.8), m, (v) => dailyProfit(v, l.cost_minor, l.floor_minor, f) >= dailyRequired(v, f) && setsOk(v));
    return p === null ? null : out("markdown", 1, p, unitNow, dailyProfit(p, l.cost_minor, l.floor_minor, f), "one-day lower price paid from the margin above the band's floor");
  };
  // 4. Free delivery for the day (5 Dec 2026): her usual price, and we pay the delivery. Our prices sit close to Taager's
  //    minimum, so a 15% price cut rarely fits; the delivery fee is often 15% or more of what she pays at the door.
  //    At least 10% off her usual door total (price cuts need 15%), and the profit after we pay delivery clears the floor and 8%.
  const freeDelivery = (): Candidate | null => {
    const fee = Number(f.delivery_fee_minor ?? 0);
    if (!Number.isSafeInteger(fee) || fee <= 0 || l.standing_sale_minor) return null;
    const regular = unitNow + fee;
    if (unitNow * 100 > regular * (100 - DAILY_FREE_DELIVERY_MIN_SAVING * 100)) return null;
    const profit = dailyProfit(unitNow, l.cost_minor, l.floor_minor, f) - fee;
    if (profit < dailyRequired(unitNow, f)) return null;
    return out("free_delivery", 1, unitNow, regular, profit, "free delivery for the day at her usual price, the delivery paid from our margin");
  };
  return (preferQuantity ? quantity() ?? markdown() : markdown() ?? quantity()) ?? freeDelivery();
}

/**
 * Tomorrow's offers for one market: fresh first (new arrivals, fast-moving stock, a running supplier sale), spread
 * across sections (at most 3 a section), no two near-identical products, at most 12. Fewer good offers than that:
 * it returns what is real, down to none. It never pads.
 */
export function proposeDailyOffers(i: DailyInputs, m: MarketFacts): DailyProposal[] {
  const dayStart = Date.parse(i.target.starts_at), dayEnd = Date.parse(i.target.ends_at);
  if (!Number.isFinite(dayStart) || !Number.isFinite(dayEnd) || dayEnd <= dayStart) return [];
  // Alternate the second and third source by day and product, so a day is never twelve of the same kind of offer.
  const seed = Math.floor(dayStart / DAY);
  const all = i.listings.map((l, n) => candidateFor(l, i, m, dayStart, dayEnd, (seed + n) % 3 === 0)).filter((c): c is Candidate => c !== null)
    .sort((a, b) => b.points - a.points || a.l.slug.localeCompare(b.l.slug));
  const chosen: Candidate[] = [], perSection: Record<string, number> = {}, perKind: Record<string, number> = {};
  // Two passes: first at most 8 of one kind of offer (a day of twelve price cuts reads as one offer), then fill up.
  for (const kindCap of [8, MAX]) {
    for (const c of all) {
      if (chosen.length >= MAX) break;
      const section = c.l.category ?? "other";
      if (chosen.includes(c) || (perKind[c.kind] ?? 0) >= kindCap) continue;
      if ((perSection[section] ?? 0) >= PER_SECTION || chosen.some((x) => x.l.listing_id === c.l.listing_id || alike(x.l, c.l))) continue;
      perSection[section] = (perSection[section] ?? 0) + 1;
      perKind[c.kind] = (perKind[c.kind] ?? 0) + 1;
      chosen.push(c);
    }
  }
  return chosen.map(({ kind, listing_id, quantity, price_minor, meta }) => ({ kind, listing_id, quantity, price_minor, meta }));
}

/** PostHog query: yesterday's views, clicks and add-to-cart for the daily offers, counts only (no person, no session). */
export function dailyOffersStatsQuery(market: string, fromIso: string, toIso: string, slugs: string[], staging = false): string {
  const t = (iso: string) => { const d = new Date(iso); if (!Number.isFinite(d.getTime())) throw Error("invalid_instant"); return d.toISOString().slice(0, 19).replace("T", " "); };
  if (!/^[a-z]{2}$/.test(market)) throw Error("invalid_market");
  const list = slugs.filter((s) => /^[a-z0-9][a-z0-9-]{1,159}$/.test(s)).map((s) => `'${s}'`).join(",") || "''";
  return `select countIf(event = 'products_seen' and properties.placement = 'daily_offers') as views,
 countIf(event = 'product_clicked' and properties.placement = 'daily_offers') as clicks,
 countIf(event = 'add_to_cart' and properties.slug in (${list})) as add_to_cart
from events where timestamp >= toDateTime('${t(fromIso)}') and timestamp < toDateTime('${t(toIso)}') and properties.market = '${market}' and properties.staging = ${staging ? "true" : "false"}
 and event in ('products_seen','product_clicked','add_to_cart')`;
}
