// Order-value offers: only what Taager itself lists, plus our free delivery (owner, 28 Dec 2026;
// docs/handoff/TAAGER-ONLY-OFFERS-2027-01-02.md). The quantity ladder (2 and 3 pieces) stands only where Taager has its own
// price for that many; "add this for X" (pairs.ts) uses Taager's price for a second product; one free-delivery amount per
// store counts every product. Price cuts for a day are in daily-offers.ts, and only for a product on sale at Taager.
// The brain PROPOSES; the database re-checks every approved offer against Taager's current cost on every public read.
// Every offer earns the profit floor and keeps the share of its price that pays for a free delivery at the cost Taager lists,
// and even if Taager charged every piece singly no order made of offers loses money (pairs.ts deliveryPart).
// Pure functions, integer minor units, no I/O. Shared by /admin (proposals), the nightly step and tests.
import { floorMinor, netPerDelivered, profitDelivered, undeliveredCostPerDelivered } from "./economics.ts";
import { quantityLadder } from "../pricing/ladder.ts";
import type { SmartRole } from "../pricing/smart.ts";
import { boughtInSeveral } from "../pricing/quantity-type.ts";
import { FREE_DELIVERY_FROM, ORDER_MIN_MARGIN_BPS, hasFreeDelivery } from "../pricing/offer-rules.ts";
import { minorToReportUsd, worstDeliveryFee, type MarketFacts } from "./markets.ts";
import { deliveryPart, pairProposals } from "./pairs.ts";
import { dearerTier, worstQuantityCost } from "./supplier-sanity.ts";

export type OfferListing = {
  listing_id: string; slug: string; title: string; category: string | null;
  price_minor: number; cost_minor: number; floor_minor: number | null;
  rank: number; image?: string | null; is_bundle?: boolean;
  /** Taager's own quantity prices: total minimum price and total cost for N pieces (unproven for our orders until G1). */
  tiers?: { quantity: number; price_minor: number; cost_minor: number }[];
  /** Taager's minimum price and cost when the product is another product in the same cart (second_placement), while it holds. */
  second_price_minor?: number | null; second_cost_minor?: number | null;
  /** Off the shelves only because it earns little alone: it may be a second product, never a main one, and has no offer of its own. */
  thin?: boolean;
  /** Smart pricing: an add-on is never the main product of a pair, and may have quantity prices although one piece earns little. */
  role?: SmartRole | null;
  /** Where our price sits against other shops, from the brain's research (cheaper / matched / dearer / unknown). */
  positioning?: string | null;
  /** Taager's own packs of this product folded into its card ("N for X", shipped as the pack's SKU), cheaper than N singles. */
  packs?: { quantity: number; price_minor: number }[];
};
/** Both figures the owner sees: what an offer earns if Taager applies its quantity/add-on/sale price, and what it earns if not. */
export type TwoFigures = { profit_if_taager_minor: number; profit_if_taager_usd: number; profit_full_minor: number; profit_full_usd: number; basis: "taager_price" };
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
  /** The older re-pricing switch, handed through for the owner's page. It decides no offer. */
  taager_discounts_proven: boolean;
};
/** Which kinds of Taager offer count in the store now (SQL: taager_offer_counts). */
export type OfferTrust = { sale: boolean; quantity: boolean; second_product: boolean; bundle: boolean };

export { worstDeliveryFee };
const usd = (minor: number, m: MarketFacts) => Math.round(minorToReportUsd(minor, m) * 100) / 100;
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
/** Taager's own price for exactly this many pieces, when it is cheaper than that many singles. */
export const taagerTier = (l: Pick<OfferListing, "tiers" | "cost_minor">, quantity: number) => (l.tiers ?? []).find((t) => t.quantity === quantity && t.cost_minor < quantity * l.cost_minor) ?? null;
/**
 * The quantity ladder (pricing/ladder.ts): 2 and 3 pieces, only where Taager has a price for that many and people buy
 * several of the product (pricing/quantity-type.ts). An owner-approved price keeps its live pair (`keep`).
 */
export function ladderProposals(listings: OfferListing[], m: MarketFacts, keep: ReadonlySet<string> = new Set(), delivered?: boolean): QuantityProposal[] {
  return listings.flatMap((l): QuantityProposal[] => {
    if (keep.has(l.listing_id) || l.is_bundle || (l.thin && !(m.smart && l.role === "add_on")) || !boughtInSeveral(m.code, l.title, l.price_minor)) return [];
    const tiers = l.tiers ?? [];
    const net = (price: number, cost: number, floor: number | null) => netPerDelivered(price, { cost_minor: cost, floor_minor: floor }, m, m.defaultDeliveryRateBps);
    const full = (quantity: number, price: number) => net(price, worstQuantityCost(l.cost_minor, quantity, tiers), null);
    const profit = (quantity: number, price: number) => { const t = taagerTier(l, quantity); return quantity === 1 || !t ? net(price, l.cost_minor * quantity, quantity === 1 ? l.floor_minor : null) : net(price, t.cost_minor, t.price_minor); };
    const { steps } = quantityLadder({ market: m.code, price_minor: l.price_minor, delivered, featured: true, singles_only: dearerTier(l.cost_minor, tiers), packs: l.packs,
      minimum: (quantity) => taagerTier(l, quantity)?.price_minor ?? null, profit, safe: (quantity, price) => full(quantity, price) >= deliveryPart(price, m), floor_minor: floorMinor(m), order_only: m.smart === true });
    const single = profit(1, l.price_minor);
    return steps.map((s) => {
      const at = profit(s.quantity, s.price_minor), worst = full(s.quantity, s.price_minor);
      return { kind: "quantity", listing_id: l.listing_id, title: l.title, quantity: s.quantity, price_minor: s.price_minor, saving_minor: s.quantity * l.price_minor - s.price_minor,
        profit_minor: at, profit_usd: usd(at, m), single_profit_minor: single, profit_full_minor: worst, profit_full_usd: usd(worst, m), profit_if_taager_minor: at, profit_if_taager_usd: usd(at, m), basis: "taager_price" };
    });
  });
}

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

export function proposeOffers(args: { market: MarketFacts; listings: OfferListing[]; proven?: boolean; trust?: Partial<OfferTrust>; keepPairs?: ReadonlySet<string>;
  /** Smart pricing: products whose price or role changed tonight. Only one thing changes per product, so no offer is worked out for them. */ changed?: ReadonlySet<string>; weakPairs?: ReadonlySet<string>; pairResults?: Readonly<Record<string, number>>;
  thinnest?: { margin_bps: number; title?: string | null } | null }): OfferProposals {
  const { market: m, trust } = args, listings = m.smart && args.changed?.size ? args.listings.filter((l) => !args.changed!.has(l.listing_id)) : args.listings;
  // A kind that does not count is not proposed at all: there is no second price for it.
  const quantity = trust?.quantity === false ? [] : ladderProposals(listings, m, args.keepPairs);
  const pairs = trust?.second_product === false ? [] : pairProposals(listings, m, { weak: args.weakPairs, results: args.pairResults });
  const bundles = pairs.map((p): BundleProposal => ({ kind: "bundle", slug: p.slug, title: p.title, items: p.items, price_minor: p.price_minor, separate_minor: p.separate_minor, saving_minor: p.saving_minor, theme: p.theme, tagline: "",
    profit_minor: p.profit_minor, profit_usd: usd(p.profit_minor, m), profit_if_split_minor: p.profit_if_split_minor, profit_if_split_usd: usd(p.profit_if_split_minor, m),
    profit_full_minor: p.profit_full_minor, profit_full_usd: usd(p.profit_full_minor, m), profit_if_taager_minor: p.profit_minor, profit_if_taager_usd: usd(p.profit_minor, m), basis: "taager_price" }));
  return { quantity, bundles, free_delivery: freeDeliveryPlan(m, args.thinnest ?? null), taager_discounts_proven: args.proven === true };
}
