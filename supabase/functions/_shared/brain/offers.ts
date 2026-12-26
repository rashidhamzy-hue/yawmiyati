// Order-value offers (one system: owner, 26 Dec 2026; docs/handoff/OFFERS-SYSTEM.md): the quantity ladder (2 and 3 pieces),
// our own sets, and one free-delivery amount per store that every product counts toward. Daily price cuts are in
// daily-offers.ts. Nothing else exists.
// The brain PROPOSES; the database re-checks every approved offer against Taager's current cost on every public read.
// Hard rules for everything here, counting the FULL Taager cost of every piece and Saudi VAT: every offer earns the profit
// floor, and (where orders can ship free) keeps the share of its price that pays for the delivery (pricing/offer-rules.ts).
// Pure functions, integer minor units, no I/O. Shared by /admin (proposals), the nightly step and tests.
import { SECTION_AFFINITY } from "./affinity.ts";
import { floorMinor, netPerDelivered, pricePoints, profitDelivered, undeliveredCostPerDelivered } from "./economics.ts";
import { quantityLadder } from "../pricing/ladder.ts";
import { boughtInSeveral } from "../pricing/quantity-type.ts";
import { FREE_DELIVERY_FROM, ORDER_MIN_MARGIN_BPS, hasFreeDelivery } from "../pricing/offer-rules.ts";
import { minorToUsd, worstDeliveryFee, type MarketFacts } from "./markets.ts";
import { themedBundles, type ThemedBundle } from "./bundles.ts";
import { offerMinimum, setProfitDual } from "./taager-economics.ts";
import { dearerTier, worstQuantityCost } from "./supplier-sanity.ts";

export type OfferListing = {
  listing_id: string; slug: string; title: string; category: string | null;
  price_minor: number; cost_minor: number; floor_minor: number | null;
  rank: number; image?: string | null; is_bundle?: boolean;
  /** Taager's own quantity prices: total minimum price and total cost for N pieces (unproven for our orders until G1). */
  tiers?: { quantity: number; price_minor: number; cost_minor: number }[];
  /** Taager's cost when the product is another product in the same cart (second_placement), if it states one. */
  addon_cost_minor?: number | null;
  /** Where our price sits against other shops, from the brain's research (cheaper / matched / dearer / unknown). */
  positioning?: string | null;
  /** Taager's own packs of this product folded into its card ("N for X", shipped as the pack's SKU), cheaper than N singles. */
  packs?: { quantity: number; price_minor: number }[];
};
/** Both figures the owner sees: what an offer earns if Taager applies its quantity/add-on/sale price, and what it earns if not. */
export type TwoFigures = { profit_if_taager_minor: number; profit_if_taager_usd: number; profit_full_minor: number; profit_full_usd: number; basis: "full_cost" | "taager_price" };
export type QuantityProposal = TwoFigures & { kind: "quantity"; listing_id: string; title: string; quantity: number; price_minor: number; saving_minor: number; profit_minor: number; profit_usd: number; single_profit_minor: number };
export type BundleProposal = {
  kind: "bundle"; slug: string; title: string; items: { listing_id: string; title: string; quantity: number }[];
  price_minor: number; separate_minor: number; saving_minor: number;
  profit_minor: number; profit_usd: number;
  /** Profit if the supplier ships the pieces as two parcels and we pay the second delivery fee (unproven until G1). */
  profit_if_split_minor: number; profit_if_split_usd: number;
  theme?: string; tagline?: string;
} & Partial<TwoFigures>;
export type FreeDeliveryProposal = {
  kind: "free_delivery"; threshold_minor: number;
  /** The store's fixed amount (offer-rules.ts); `threshold_minor` always equals it. */
  planned_minor: number;
  thinnest_margin_bps: number | null;
  /** Named only when something on sale keeps under the order share: the price step re-prices or hides it. */
  thinnest_title: string | null; under_share?: boolean;
};
export type OfferProposals = {
  quantity: QuantityProposal[]; bundles: BundleProposal[]; free_delivery: FreeDeliveryProposal | null;
  /** True when the owner switched on "Taager discounts proven" for this market: Taager's prices were used for safety. */
  taager_discounts_proven: boolean;
};

export { worstDeliveryFee };
const usd = (minor: number, m: MarketFacts) => Math.round(minorToUsd(minor, m) * 100) / 100;
const words = (t: string) => new Set(t.normalize("NFKC").replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3));
function sameness(a: string, b: string): number {
  const x = words(a), y = words(b); const min = Math.min(x.size, y.size);
  if (!min) return 0; let n = 0; for (const w of x) if (y.has(w)) n++; return n / min;
}

/**
 * Delivered profit of several pieces sold together for one price, lowest case: full cost of every piece and
 * VAT on ALL of the profit (how the supplier computes VAT for several pieces in one order is unproven until G1).
 * The database uses the same rule (store_offer_state).
 */
export function comboProfit(items: { cost_minor: number; quantity: number }[], price: number, m: MarketFacts, weAbsorbDelivery = false): number {
  const cost = items.reduce((s, i) => s + i.cost_minor * i.quantity, 0);
  return profitDelivered(price, { cost_minor: cost, floor_minor: null }, m, weAbsorbDelivery);
}

/**
 * A bigger deal must be worth choosing over what she can already do (3 Dec 2026 price audit: "3 for 449" stood beside
 * "2 for 289" on a 159 product, where 2 for 289 plus one single is 448; "4 for 549" beside "3 for 399"):
 * - it is at least this much cheaper than the cheapest mix of singles and smaller deals;
 * - one piece never costs more in a bigger deal than in a smaller one.
 */
export const QUANTITY_STEP_SAVING_BPS = 300;
/** Cheapest way to buy `quantity` pieces from singles and the deals for FEWER pieces. */
export function cheapestWithout(quantity: number, unit: number, deals: ReadonlyMap<number, number>): number {
  const best = [0];
  for (let n = 1; n <= quantity; n++) {
    let v = best[n - 1] + unit;
    for (const [q, p] of deals) if (q < quantity && q <= n) v = Math.min(v, best[n - q] + p);
    best.push(v);
  }
  return best[quantity];
}
/** The highest price an N-piece deal may carry beside the smaller deals already kept (see QUANTITY_STEP_SAVING_BPS). */
export function dealCeiling(quantity: number, unit: number, kept: ReadonlyMap<number, number>): number {
  let top = Math.floor((cheapestWithout(quantity, unit, kept) * (10000 - QUANTITY_STEP_SAVING_BPS)) / 10000);
  for (const [q, p] of kept) if (q < quantity) top = Math.min(top, Math.floor((p * quantity) / q));
  return top;
}
/**
 * The quantity ladder (pricing/ladder.ts; owner, 26 Dec 2026): 2 and 3 pieces on the products people buy several of (the
 * database gives featured products only; the product type decides, never the section). An owner-approved price keeps its live pair (`keep`).
 */
export function ladderProposals(listings: OfferListing[], m: MarketFacts, proven = false, keep: ReadonlySet<string> = new Set(), delivered?: boolean): QuantityProposal[] {
  return listings.flatMap((l): QuantityProposal[] => {
    // Only what people buy several of (pricing/quantity-type.ts); a one-per-home product is sold as single pieces.
    if (keep.has(l.listing_id) || l.is_bundle || !boughtInSeveral(m.code, l.title, l.price_minor)) return [];
    const tiers = l.tiers ?? [];
    const profit = (quantity: number, price: number) => netPerDelivered(price, { cost_minor: worstQuantityCost(l.cost_minor, quantity, tiers), floor_minor: quantity === 1 ? l.floor_minor : null }, m, m.defaultDeliveryRateBps);
    const { steps } = quantityLadder({ market: m.code, price_minor: l.price_minor, delivered, featured: true, singles_only: dearerTier(l.cost_minor, tiers), packs: l.packs,
      minimum: (quantity) => offerMinimum({ floor_minor: l.floor_minor, quantity, tier_price_minor: tiers.find((t) => t.quantity === quantity)?.price_minor ?? null, proven }), profit, floor_minor: floorMinor(m) });
    const single = profit(1, l.price_minor);
    return steps.map((s) => {
      const full = profit(s.quantity, s.price_minor), tier = tiers.find((t) => t.quantity === s.quantity && t.cost_minor < s.quantity * l.cost_minor);
      const taager = tier ? netPerDelivered(s.price_minor, { cost_minor: tier.cost_minor, floor_minor: tier.price_minor }, m, m.defaultDeliveryRateBps) : full;
      return { kind: "quantity", listing_id: l.listing_id, title: l.title, quantity: s.quantity, price_minor: s.price_minor, saving_minor: s.quantity * l.price_minor - s.price_minor,
        profit_minor: full, profit_usd: usd(full, m), single_profit_minor: single, profit_full_minor: full, profit_full_usd: usd(full, m), profit_if_taager_minor: taager, profit_if_taager_usd: usd(taager, m), basis: "full_cost" };
    });
  });
}
/**
 * Our own two-piece sets. Pieces are published single products from sections the brain pairs together;
 * supplier bundles are never used as pieces and nothing is inferred about what a product contains.
 * A set must earn at least as much as the better of its two single sales, and must still earn money if the
 * supplier ships it as two parcels and we pay the second delivery fee.
 */
export function bundleProposals(listings: OfferListing[], m: MarketFacts, limit = 8): BundleProposal[] {
  const singles = listings.filter((l) => !l.is_bundle && l.category).sort((a, b) => a.rank - b.rank);
  const used = new Set<string>(), out: BundleProposal[] = [];
  for (const a of singles) {
    if (out.length >= limit) break;
    if (used.has(a.listing_id)) continue;
    const partners = (SECTION_AFFINITY as Record<string, readonly string[]>)[a.category as string] ?? [];
    const candidates = singles.filter((b) => b.listing_id !== a.listing_id && !used.has(b.listing_id) && b.price_minor <= a.price_minor && sameness(a.title, b.title) < 0.5 && (partners.includes(b.category as string) || b.category === a.category))
      .sort((x, y) => Number(partners.includes(y.category as string)) - Number(partners.includes(x.category as string)) || x.rank - y.rank);
    for (const b of candidates) {
      const separate = a.price_minor + b.price_minor;
      const items = [{ ...a, quantity: 1 }, { ...b, quantity: 1 }];
      const profitA = profitDelivered(a.price_minor, a, m), profitB = profitDelivered(b.price_minor, b, m);
      // About 8% under buying the two singly, on a shopper-friendly price point.
      const points = pricePoints(a.cost_minor + b.cost_minor + 1, Math.floor(separate * 0.92), m).filter((p) => p < separate);
      const price = points.length ? Math.max(...points) : null;
      if (price === null) continue;
      // Never under Taager's minimum: a set costs at least the two pieces' own minimums.
      const minA = offerMinimum({ floor_minor: a.floor_minor, proven: false }), minB = offerMinimum({ floor_minor: b.floor_minor, proven: false });
      if (minA === null || minB === null || price < minA + minB) continue;
      const profit = comboProfit(items, price, m), split = profit - worstDeliveryFee(m);
      if (profit < Math.max(profitA, profitB) || split <= 0) continue;
      const dual = setProfitDual(items.map((i) => ({ cost_minor: i.cost_minor, quantity: 1, addon_cost_minor: i.addon_cost_minor ?? null })), price, m);
      out.push({
        profit_full_minor: dual.profit_full_minor, profit_full_usd: usd(dual.profit_full_minor, m), profit_if_taager_minor: dual.profit_if_taager_minor, profit_if_taager_usd: usd(dual.profit_if_taager_minor, m), basis: "full_cost",
        kind: "bundle", slug: `set-${a.slug}-${b.slug}`.slice(0, 120), title: `${shortTitle(a.title)} + ${shortTitle(b.title)}`,
        items: [{ listing_id: a.listing_id, title: a.title, quantity: 1 }, { listing_id: b.listing_id, title: b.title, quantity: 1 }],
        price_minor: price, separate_minor: separate, saving_minor: separate - price,
        profit_minor: profit, profit_usd: usd(profit, m), profit_if_split_minor: split, profit_if_split_usd: usd(split, m),
      });
      used.add(a.listing_id); used.add(b.listing_id);
      break;
    }
  }
  return out;
}
const shortTitle = (t: string) => { const w = t.split(/\s+/).slice(0, 5).join(" "); return w.length > 46 ? w.slice(0, 44).trim() + "…" : w; };

/** What we pay when an order ships free: the dearest delivery fee of the market and its cost of refused orders. */
export const freeDeliveryNeed = (m: MarketFacts): number => worstDeliveryFee(m) + undeliveredCostPerDelivered(m.defaultDeliveryRateBps, m);
/**
 * One FIXED amount per store, every product counts (owner, 26 Dec 2026, final): offer-rules.ts FREE_DELIVERY_FROM. It is
 * never raised. `thinnest` (the database's store_thinnest_margin: products, deals, sets and the day's prices) is only
 * reported: something that keeps less than ORDER_MIN_MARGIN_BPS of its price is named as `under_share`, and the nightly
 * price step re-prices or hides it. The amount itself answers null only where the share could not pay the delivery.
 */
export function freeDeliveryPlan(m: MarketFacts, thinnest: { margin_bps: number; title?: string | null } | null): FreeDeliveryProposal | null {
  if (!hasFreeDelivery(m.code)) return null;
  const planned = FREE_DELIVERY_FROM[m.code];
  if (Math.floor((planned * ORDER_MIN_MARGIN_BPS) / 10000) < freeDeliveryNeed(m)) return null;
  const bps = thinnest ? Math.floor(thinnest.margin_bps) : null, under = bps !== null && bps < ORDER_MIN_MARGIN_BPS;
  return { kind: "free_delivery", threshold_minor: planned, planned_minor: planned, thinnest_margin_bps: bps, thinnest_title: under ? thinnest?.title ?? null : null, under_share: under };
}

const withUsd = (b: ThemedBundle, m: MarketFacts): BundleProposal => ({ ...b, items: b.items.map((i) => ({ listing_id: i.listing_id, title: i.title, quantity: i.quantity })),
  profit_full_usd: usd(b.profit_full_minor, m), profit_if_taager_usd: usd(b.profit_if_taager_minor, m) });

export function proposeOffers(args: { market: MarketFacts; listings: OfferListing[]; proven?: boolean; keepPairs?: ReadonlySet<string>; thinnest?: { margin_bps: number; title?: string | null } | null }): OfferProposals {
  const { market: m, listings } = args;
  const proven = args.proven === true;
  const quantity = ladderProposals(listings, m, proven, args.keepPairs);
  // Our own sets: themed routines only (a name and a reason to buy them together). The plain pair generator matched
  // products by section and price alone ("ride-on car + tricycle", "hair straightener + handbag") and is not used.
  const bundles = themedBundles(listings, m, { proven, splitFeeMinor: worstDeliveryFee(m), limit: 8 }).map((t) => withUsd(t, m));
  return { quantity, bundles, free_delivery: freeDeliveryPlan(m, args.thinnest ?? null), taager_discounts_proven: proven };
}
