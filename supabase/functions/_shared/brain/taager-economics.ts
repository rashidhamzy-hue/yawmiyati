// What Taager's own data says about quantity prices, add-on prices and sales (verified on the 27 Nov 2026 Saudi sync):
//   tieredPricing[{quantity, price, profit}]  TOTAL minimum price for N pieces; Taager's cost for N = price - profit.
//                                             2,700 of 2,722 tiered Saudi products cost less per piece from 2 pieces up.
//   discounts[type=second_placement]          minimum price and profit when the product is ANOTHER product in the same cart.
//   discounts[type=sale]                      temporary lower price and cost, usually with startsAt / expiresAt.
//   discounts[type=second_confirmation]       the price Taager's call centre offers during the confirmation call. Researched,
//                                             NOT used for anything (docs/handoff/TAAGER-DISCOUNTS.md).
// Whether Taager applies tier and add-on prices to orders that arrive through WooCommerce is UNPROVEN until G1.
// So every offer carries two figures: what it earns if Taager applies its price, and what it earns at the full unit
// cost. Until the owner switches on "Taager discounts proven" for a market, an offer must be profitable at FULL cost.
// Pure functions, integer minor units, no I/O.
import { profitDelivered } from "./economics.ts";
import type { MarketFacts } from "./markets.ts";

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const int = (v: unknown): number | null => (typeof v === "number" && Number.isSafeInteger(v) ? v : null);

export type TaagerTier = { quantity: number; price_minor: number; cost_minor: number };
export type TaagerAddOn = { price_minor: number; cost_minor: number };
export type TaagerSale = { price_minor: number; cost_minor: number; starts_at: string | null; expires_at: string | null };
export type TaagerFacts = { tiers: TaagerTier[]; addon: TaagerAddOn | null; sale: TaagerSale | null };

/** Reads the facts normalizeTaager stored in an offer's meta (all already in minor units). Unusable rows are dropped. */
export function taagerFacts(meta: Rec | null | undefined): TaagerFacts {
  const m = meta ?? {};
  const tiers: TaagerTier[] = [];
  for (const t of Array.isArray(m.taager_tiers) ? m.taager_tiers : []) {
    if (!isRec(t)) continue;
    const q = int(t.quantity), price = int(t.price_minor), profit = int(t.profit_minor);
    if (!q || q < 2 || q > 10 || price === null || profit === null || profit < 0 || price - profit <= 0) continue;
    tiers.push({ quantity: q, price_minor: price, cost_minor: price - profit });
  }
  let addon: TaagerAddOn | null = null;
  for (const u of Array.isArray(m.taager_upsell_discounts) ? m.taager_upsell_discounts : []) {
    if (!isRec(u) || u.type !== "second_placement") continue;
    const price = int(u.price_minor), profit = int(u.profit_minor);
    if (price !== null && profit !== null && profit >= 0 && price - profit > 0) addon = { price_minor: price, cost_minor: price - profit };
  }
  let sale: TaagerSale | null = null;
  if (isRec(m.taager_sale)) {
    const price = int(m.taager_sale.price_minor), profit = int(m.taager_sale.profit_minor);
    if (price !== null && profit !== null && profit >= 0 && price - profit > 0) {
      sale = { price_minor: price, cost_minor: price - profit, starts_at: typeof m.taager_sale.starts_at === "string" ? m.taager_sale.starts_at : null,
        expires_at: typeof m.taager_sale.expires_at === "string" ? m.taager_sale.expires_at : null };
    }
  }
  return { tiers: tiers.sort((a, b) => a.quantity - b.quantity), addon, sale };
}

/** Taager's total cost for `q` pieces of one product when it applies its quantity price; null when it states none for q. */
export function tierCost(f: Pick<TaagerFacts, "tiers">, q: number, unitCost: number): number | null {
  const t = f.tiers.find((x) => x.quantity === q);
  // A tier that costs more than buying singly is supplier noise (22 Saudi products): ignore it.
  return t && t.cost_minor < q * unitCost ? t.cost_minor : null;
}

/** Taager timestamps come without a zone and are UTC. */
export const taagerTime = (s: string | null | undefined): number => (s ? Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z") : NaN);

export type DualProfit = {
  /** Earned per delivered order if Taager applies its quantity / add-on / sale price (unproven until G1). */
  profit_if_taager_minor: number;
  /** Earned at the full unit cost of every piece: the figure that must be positive until the market is proven. */
  profit_full_minor: number;
  /** Which of the two the never-a-loss rule used. */
  basis: "full_cost" | "taager_price";
};
/** Lowest-case multi-piece profit: VAT is taken on everything above `floor` (null: on all of the profit). */
const combo = (price: number, cost: number, floor: number | null, m: MarketFacts) => profitDelivered(price, { cost_minor: cost, floor_minor: floor }, m);

export type SetPiece = { cost_minor: number; quantity: number; addon_cost_minor?: number | null };
/**
 * Cost of a mixed set if Taager applies its add-on price: the piece whose add-on price saves least stays at full cost
 * (it is the "first" product), every other piece that has an add-on price counts at that price.
 */
export function setCostIfTaager(pieces: SetPiece[]): number {
  const full = pieces.reduce((s, p) => s + p.cost_minor * p.quantity, 0);
  const savings = pieces.map((p) => (p.addon_cost_minor && p.addon_cost_minor < p.cost_minor ? (p.cost_minor - p.addon_cost_minor) * p.quantity : 0)).sort((a, b) => b - a);
  // One piece must be the first product: drop the smallest saving when every piece has one.
  const usable = savings.every((s) => s > 0) ? savings.slice(0, -1) : savings;
  return full - usable.reduce((s, v) => s + v, 0);
}
export function setProfitDual(pieces: SetPiece[], price: number, m: MarketFacts, proven = false): DualProfit {
  const full = pieces.reduce((s, p) => s + p.cost_minor * p.quantity, 0);
  return { profit_full_minor: combo(price, full, null, m), profit_if_taager_minor: combo(price, setCostIfTaager(pieces), null, m), basis: proven ? "taager_price" : "full_cost" };
}

// ---- Demand signals -----------------------------------------------------------------------------------------------

/** Lower bound of Taager's stock bucket ("from_200_to_210" -> 200, "less_than_10" -> 0, "more_than_1000" -> 1000). */
export function stockLow(bucket: unknown): number | null {
  if (typeof bucket !== "string") return null;
  const from = /^from_(\d+)_to_\d+$/.exec(bucket);
  if (from) return Number(from[1]);
  if (/^less_than_\d+$/.test(bucket)) return 0;
  const more = /^(?:more_than|above)_(\d+)$/.exec(bucket);
  if (more) return Number(more[1]);
  return bucket === "not_available" ? 0 : null;
}

const DAY = 86_400_000;
export type StockPoint = { at: string; low: number };
/**
 * Pieces per day leaving Taager's stock over the window, from bucket lower bounds across syncs. Rises (restocks) are
 * ignored, and at least two readings a day apart are needed. This is supplier-wide movement (all merchants), a demand
 * signal, not our own sales.
 */
export function stockVelocity(points: StockPoint[], now: number, windowDays = 14): number | null {
  const pts = points.map((p) => ({ t: Date.parse(p.at), low: p.low })).filter((p) => !Number.isNaN(p.t) && p.t >= now - windowDays * DAY && p.t <= now).sort((a, b) => a.t - b.t);
  if (pts.length < 2) return null;
  const span = pts[pts.length - 1].t - pts[0].t;
  if (span < DAY) return null;
  let sold = 0;
  for (let i = 1; i < pts.length; i++) sold += Math.max(0, pts[i - 1].low - pts[i].low);
  return Math.round((sold / (span / DAY)) * 100) / 100;
}

/** Taager's own lists (sync v6): its best-seller rank (1 = top) and whether it features the product. Taager-wide, all merchants. */
export type TaagerRank = { best_seller_rank: number | null; featured: boolean };
export type DemandSignals = { velocity_per_day: number | null; confirmation_rate_bps: number | null; is_new: boolean; created_at: string | null;
  best_seller_rank?: number | null; featured?: boolean };
export function demandSignals(args: { history?: StockPoint[]; confirmationRate?: unknown; createdAt?: unknown; now: number; taager?: TaagerRank }): DemandSignals {
  const c = typeof args.confirmationRate === "number" && args.confirmationRate > 0 && args.confirmationRate <= 1 ? Math.round(args.confirmationRate * 10000) : null;
  const created = typeof args.createdAt === "string" ? taagerTime(args.createdAt) : NaN;
  return { velocity_per_day: args.history ? stockVelocity(args.history, args.now) : null, confirmation_rate_bps: c,
    is_new: !Number.isNaN(created) && args.now - created <= 30 * DAY, created_at: Number.isNaN(created) ? null : new Date(created).toISOString(),
    best_seller_rank: args.taager?.best_seller_rank ?? null, featured: args.taager?.featured === true };
}
/**
 * Multiplier on a product's ranking score, between 0.85 and 1.65:
 * stock leaving fast (+ up to 30%), a confirmation rate above / below 60% (+-10%), a new arrival (+5%),
 * Taager's best-seller list (+20% for the top product, falling to 0 at rank 200) and its featured list (+5%).
 * Products without data stay at 1: missing data never pushes a product down.
 */
export function demandFactor(s: DemandSignals): number {
  let f = 1;
  if (s.velocity_per_day !== null) f += Math.min(0.3, (s.velocity_per_day / 20) * 0.3);
  if (s.confirmation_rate_bps !== null) f += Math.max(-0.15, Math.min(0.1, ((s.confirmation_rate_bps - 6000) / 4000) * 0.1 * 2.5));
  if (s.is_new) f += 0.05;
  if (typeof s.best_seller_rank === "number" && s.best_seller_rank >= 1) f += Math.max(0, 0.2 * (1 - (s.best_seller_rank - 1) / 200));
  if (s.featured) f += 0.05;
  return Math.round(Math.max(0.85, Math.min(1.65, f)) * 100) / 100;
}

// ---- Near-identical products under different Taager ids (saves research spend) ---------------------------------------

const tokens = (t: string) => new Set(t.normalize("NFKC").replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2 || /^\p{N}$/u.test(w)));
export function titleOverlap(a: string, b: string): number {
  const x = tokens(a), y = tokens(b), min = Math.min(x.size, y.size);
  if (min < 2) return 0;
  let n = 0; for (const w of x) if (y.has(w)) n++;
  return n / min;
}
export type DedupItem = { key: string; sku: string | null; title: string; cost_minor: number | null; score: number; alternatives?: unknown; first_image?: string | null };
/**
 * Groups offers that are the same thing under different Taager ids and returns, for every member that is NOT the best
 * of its group, the key of the one kept. Same thing means one of:
 *   - Taager itself lists one as an EXACT alternative of the other;
 *   - the same first picture;
 *   - titles sharing at least 80% of their words with costs within 20% (several ride-on cars, same blender twice).
 */
export function nearDuplicates(items: DedupItem[]): Map<string, string> {
  // Same rules as before, indexed so a 4,000-product catalogue stays well inside an edge function's CPU budget:
  // titles are tokenised once, and only kept items that share a word are scored. The earliest kept match wins, as before.
  const sorted = [...items].sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
  const altSkus = (i: DedupItem) => new Set((Array.isArray(i.alternatives) ? i.alternatives : []).flatMap((g) => (isRec(g) && Array.isArray(g.alternatives) ? g.alternatives : [g]))
    .map((a) => (isRec(a) && typeof a.sku === "string" ? a.sku : null)).filter((s): s is string => !!s));
  const kept: { key: string; cost: number | null; size: number }[] = [];
  const byAlt = new Map<string, number>(), bySku = new Map<string, number>(), byImage = new Map<string, number>(), byWord = new Map<string, number[]>();
  const shared = new Int32Array(items.length + 1);
  const dropped = new Map<string, string>();
  for (const it of sorted) {
    const alts = altSkus(it), words = tokens(it.title);
    let best = Infinity;
    if (it.sku && byAlt.has(it.sku)) best = Math.min(best, byAlt.get(it.sku)!);
    for (const s of alts) if (bySku.has(s)) best = Math.min(best, bySku.get(s)!);
    if (it.first_image && byImage.has(it.first_image)) best = Math.min(best, byImage.get(it.first_image)!);
    if (words.size >= 2 && it.cost_minor !== null) {
      const touched: number[] = [];
      for (const w of words) for (const k of byWord.get(w) ?? []) { if (k >= best) continue; if (shared[k]++ === 0) touched.push(k); }
      for (const k of touched) {
        const kk = kept[k], min = Math.min(words.size, kk.size);
        if (k < best && min >= 2 && shared[k] / min >= 0.8 && kk.cost !== null && Math.abs(it.cost_minor - kk.cost) <= 0.2 * Math.max(it.cost_minor, kk.cost)) best = k;
        shared[k] = 0;
      }
    }
    if (best !== Infinity) { dropped.set(it.key, kept[best].key); continue; }
    const idx = kept.length;
    kept.push({ key: it.key, cost: it.cost_minor, size: words.size });
    for (const s of alts) if (!byAlt.has(s)) byAlt.set(s, idx);
    if (it.sku && !bySku.has(it.sku)) bySku.set(it.sku, idx);
    if (it.first_image && !byImage.has(it.first_image)) byImage.set(it.first_image, idx);
    for (const w of words) { const l = byWord.get(w); if (l) l.push(idx); else byWord.set(w, [idx]); }
  }
  return dropped;
}

/**
 * The lowest price an offer may charge so that it is never under Taager's minimum (owner rule, 29 Nov 2026).
 * Until G1 proves Taager applies its quantity, add-on and sale minimums to our orders ("Taager discounts proven" off),
 * only its regular unit minimum counts: n pieces ≥ n × the unit minimum, a set ≥ the sum of its pieces' minimums,
 * a sale offer ≥ the regular minimum. Once proven, Taager's own quantity tier and sale minimum apply.
 * Unknown minimum → the offer is not allowed (null).
 */
export function offerMinimum(a: { floor_minor: number | null; quantity?: number; tier_price_minor?: number | null; sale_price_minor?: number | null; proven: boolean }): number | null {
  if (a.floor_minor === null || a.floor_minor <= 0) return null;
  const n = a.quantity ?? 1;
  // Taager's own published minimum for N pieces is the floor for N pieces (3 Dec 2026: "2 × the single minimum" made
  // every deal impossible, e.g. a massager Taager sells at 285 for 2 had a floor of 360). What stays unproven until G1
  // is Taager's COST for N pieces, so profit is still checked at the full cost of every piece.
  if (n > 1 && a.tier_price_minor) return a.tier_price_minor;
  if (a.proven && n === 1 && a.sale_price_minor) return a.sale_price_minor;
  return n * a.floor_minor;
}
