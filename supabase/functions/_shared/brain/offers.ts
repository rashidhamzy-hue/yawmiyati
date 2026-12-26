// Order-value offers (28 Nov 2026): quantity offers, our own bundles and a free-delivery threshold.
// The brain PROPOSES; the owner approves each one in /admin; the database re-checks every approved offer
// against Taager's current cost on every public read (migration 20261128120000_store_offers.sql).
// Hard rule for everything here: never a loss per delivered order, counting the FULL Taager cost of every
// piece, Saudi VAT, and the delivery fee whenever we are the ones paying it.
// Pure functions, integer minor units, no I/O. Shared by /admin (proposals) and tests.
import { SECTION_AFFINITY } from "./affinity.ts";
import { floorMinor, floorUsd, MARGIN_BAND, netPerDelivered, pricePoints, profitDelivered } from "./economics.ts";
import { quantityLadder } from "../pricing/ladder.ts";
import { deliveredOn } from "../pricing/switch.ts";
import { minorToUsd, usdToMinor, type MarketFacts } from "./markets.ts";
import { themedBundles, type ThemedBundle } from "./bundles.ts";
import { offerMinimum, quantityOffersDual, salePlan, setProfitDual, type TaagerSale } from "./taager-economics.ts";
import { dearerTier, worstQuantityCost } from "./supplier-sanity.ts";

export type OfferListing = {
  listing_id: string; slug: string; title: string; category: string | null;
  price_minor: number; cost_minor: number; floor_minor: number | null;
  rank: number; image?: string | null; is_bundle?: boolean;
  quantity_offers?: { quantity: number; price_minor: number }[];
  /** The store's live (approved) quantity deals for this product. The database keeps a live deal that is safe and saves
   * at most 25% (brain_offers_save_core), so the proposal repeats its price and prices bigger deals against it. */
  live_quantity?: { quantity: number; price_minor: number }[];
  /** Taager's own quantity prices: total minimum price and total cost for N pieces (unproven for our orders until G1). */
  tiers?: { quantity: number; price_minor: number; cost_minor: number }[];
  /** Taager's cost when the product is another product in the same cart (second_placement), if it states one. */
  addon_cost_minor?: number | null;
  /** Taager's sale running now, if any. */
  sale?: TaagerSale | null;
  /** Where our price sits against other shops, from the brain's research (cheaper / matched / dearer / unknown). */
  positioning?: string | null;
  /** The brain priced this product with the delivery fee inside the price (the cost left room above the margin band). */
  priced_with_delivery?: boolean;
  /** Taager's own packs of this product folded into its card ("N for X", shipped as the pack's SKU), cheaper than N singles. */
  packs?: { quantity: number; price_minor: number }[];
};
/** Both figures the owner sees: what an offer earns if Taager applies its quantity/add-on/sale price, and what it earns if not. */
export type TwoFigures = { profit_if_taager_minor: number; profit_if_taager_usd: number; profit_full_minor: number; profit_full_usd: number; basis: "full_cost" | "taager_price" };
export type QuantityProposal = TwoFigures & { kind: "quantity"; listing_id: string; title: string; quantity: number; price_minor: number; saving_minor: number; profit_minor: number; profit_usd: number; single_profit_minor: number };
export type SaleProposal = TwoFigures & { kind: "sale"; listing_id: string; title: string; price_minor: number; saving_minor: number; ends_at: string; reason: string };
export type SaleNote = { listing_id: string; title: string; reason: string; banked_profit_minor: number; banked_profit_usd: number; normal_profit_minor: number; normal_profit_usd: number };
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
  /** A product counts toward the threshold only while its own margin is at least this (checked on every read). */
  min_margin_bps: number;
  eligible: number;
  /** Products left out because a basket made of them would lose money after we pay the delivery fee. */
  excluded: { listing_id: string; title: string; margin_bps: number }[];
  /** Lowest margin among the eligible products: the basket that earns least at the threshold. */
  worst_margin_bps: number; worst_title: string;
  worst_case_profit_minor: number; worst_case_profit_usd: number;
  typical_profit_minor: number; typical_profit_usd: number;
};
export type DeliveryIncludedProposal = { kind: "delivery_included"; listing_id: string; title: string; price_minor: number; profit_minor: number; profit_usd: number; profit_before_minor: number };
export type OfferProposals = {
  quantity: QuantityProposal[]; bundles: BundleProposal[]; free_delivery: FreeDeliveryProposal | null; free_delivery_reason: string | null;
  /** Time-limited offers tied to a Taager sale's real end date, and the sales where the brain keeps our price instead. */
  sales: SaleProposal[]; sale_notes: SaleNote[];
  /** Single products whose price can carry the delivery fee. */
  delivery_included: DeliveryIncludedProposal[];
  /** True when the owner switched on "Taager discounts proven" for this market: Taager's prices were used for safety. */
  taager_discounts_proven: boolean;
};

import { worstDeliveryFee } from "./markets.ts";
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
 * Every "N for X" offer for a published listing with both profit figures; loss-makers are dropped.
 * Sources: the offers the brain attached at decision time, plus offers worked out now from Taager's quantity prices.
 * Not proven: an offer must earn at least one single sale at the FULL cost of every piece.
 */
/**
 * Quantity deals only where buying several is natural (1 Dec 2026, first real Saudi proposals: "2 ride-on cars for 1,699
 * SAR", "4 tricycles", then "3 playpens", "2 baby rockers", "3 exercise pedals"): one piece costs at most this much, the
 * product is not already a set of pieces, and it is in a section where she buys for herself AND for family or as gifts
 * (hair oil, a cleaning spray, a storage box, a Quran speaker). Children's gear, kitchen machines and fitness or massage
 * devices are bought once.
 */
export const QUANTITY_MAX_SINGLE_USD = 60;
export const QUANTITY_SECTIONS: readonly string[] = ["beauty", "home", "organize", "cleaning", "grooming"];
/** The smallest saving worth calling a deal: under 5% ("save 9 SAR on 298") reads as no deal at all. */
export const QUANTITY_MIN_SAVING_BPS = 500;
/**
 * 3 Dec 2026 (owner: "the same product on Taager has a discount on multiple pieces which we don't have"): where Taager
 * itself publishes a price for N pieces, Taager has judged that product sells in multiples, so the deal is offered in
 * any section and at any price. Our own section / $60 rule only decides for products Taager gives no multi-piece price.
 */
export const quantityAllowed = (l: Pick<OfferListing, "is_bundle" | "price_minor" | "category" | "tiers">, quantity: number, m: MarketFacts) =>
  !l.is_bundle && ((l.tiers ?? []).some((t) => t.quantity === quantity)
    || (l.price_minor <= usdToMinor(QUANTITY_MAX_SINGLE_USD, m) && QUANTITY_SECTIONS.includes(l.category ?? "")));
export const QUANTITY_MAX_SAVING = 0.25;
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
 * The quantity ladder of a store whose prices include delivery (pricing/ladder.ts; owner, 26 Dec 2026): 2 and 3 pieces on
 * every product given (the database gives featured products only), whatever its section or price. An owner-approved price
 * keeps its live pair (`keep`). A price that carries delivery itself pays the fee ONCE for the whole order.
 */
export function ladderProposals(listings: OfferListing[], m: MarketFacts, proven = false, keep: ReadonlySet<string> = new Set()): QuantityProposal[] {
  return listings.flatMap((l): QuantityProposal[] => {
    if (keep.has(l.listing_id) || l.is_bundle) return [];
    const included = l.priced_with_delivery === true, tiers = l.tiers ?? [];
    const profit = (quantity: number, price: number) => netPerDelivered(price, { cost_minor: worstQuantityCost(l.cost_minor, quantity, tiers), floor_minor: quantity === 1 ? l.floor_minor : null }, m, m.defaultDeliveryRateBps, included);
    const { steps } = quantityLadder({ market: m.code, price_minor: l.price_minor, included, featured: true, singles_only: dearerTier(l.cost_minor, tiers), packs: (l.packs ?? []).map((p) => p.quantity),
      minimum: (quantity) => offerMinimum({ floor_minor: l.floor_minor, quantity, tier_price_minor: tiers.find((t) => t.quantity === quantity)?.price_minor ?? null, proven }), profit, floor_minor: floorMinor(m) });
    const single = profit(1, l.price_minor);
    return steps.map((s) => {
      const full = profit(s.quantity, s.price_minor), tier = tiers.find((t) => t.quantity === s.quantity && t.cost_minor < s.quantity * l.cost_minor);
      const taager = tier ? netPerDelivered(s.price_minor, { cost_minor: tier.cost_minor, floor_minor: tier.price_minor }, m, m.defaultDeliveryRateBps, included) : full;
      return { kind: "quantity", listing_id: l.listing_id, title: l.title, quantity: s.quantity, price_minor: s.price_minor, saving_minor: s.quantity * l.price_minor - s.price_minor,
        profit_minor: full, profit_usd: usd(full, m), single_profit_minor: single, profit_full_minor: full, profit_full_usd: usd(full, m), profit_if_taager_minor: taager, profit_if_taager_usd: usd(taager, m), basis: "full_cost" };
    });
  });
}
export function quantityProposals(listings: OfferListing[], m: MarketFacts, proven = false): QuantityProposal[] {
  const out: QuantityProposal[] = [];
  for (const l of listings) {
    if (![2, 3, 4, 5].some((q) => quantityAllowed(l, q, m))) continue;
    // Taager charges more per piece for several than for one: single pieces only, no new deal (owner, 23 Dec 2026).
    // A deal already on sale stays: it was priced on the dearer cost.
    if (!l.live_quantity?.length && dearerTier(l.cost_minor, l.tiers)) continue;
    // A price that carries delivery pays the fee once per order, for one piece or several (26 Dec 2026).
    const included = l.priced_with_delivery === true, single = profitDelivered(l.price_minor, l, m, included);
    const tiers = l.tiers ?? [];
    const fresh = l.tiers ? quantityOffersDual(l.price_minor, l, { tiers }, m, proven) : [];
    const byQty = new Map<number, number>();
    // A deal only stands if it earns at least one single sale at full cost (the same test as the final pass below).
    // Checked before a deal is kept, so one that fails leaves room for a price that passes (3 Dec: the page's own
    // 2 for 279 on a 159 cooker failed the test, blocked the search for a deal that pays, and the product got none).
    // "Full cost" of N pieces = N x the unit cost, or Taager's own cost for N where that is HIGHER (worstQuantityCost).
    const fullProfit = (quantity: number, price: number) => profitDelivered(price, { cost_minor: worstQuantityCost(l.cost_minor, quantity, tiers), floor_minor: null }, m, included);
    const pays = (quantity: number, price: number) => { const full = fullProfit(quantity, price); return proven || (full > 0 && full >= single); };
    // The page's own deals were worked out at the price it was published with. After a re-price they no longer fit:
    // 2 for 349 once one piece costs 169 saves nothing and was dropped (3 Dec: the deals vanished from 16 products),
    // and after a rise they would give away far too much. Only deals that still save 5-25% at today's price are kept.
    for (const q of l.quantity_offers ?? []) {
      const saving = 1 - q.price_minor / (q.quantity * l.price_minor);
      if (saving * 10000 >= QUANTITY_MIN_SAVING_BPS && saving <= QUANTITY_MAX_SAVING && pays(q.quantity, q.price_minor)) byQty.set(q.quantity, q.price_minor);
    }
    for (const q of fresh) if ((proven || !byQty.has(q.quantity)) && pays(q.quantity, q.price_minor)) byQty.set(q.quantity, q.price_minor);
    // A live deal the database keeps stays as it is (14 Dec 2026: the engine proposed 2 for 249 and priced 4 for 449
    // against it, while the live 2 for 229 stayed; two of those cost 458 and the audit flagged the 4 for 449).
    const live = new Map((l.live_quantity ?? []).filter((d) => Number.isInteger(d.quantity) && d.quantity >= 2 && d.price_minor > 0
      && d.price_minor < d.quantity * l.price_minor && d.price_minor * 4 >= d.quantity * l.price_minor * 3).map((d) => [d.quantity, d.price_minor] as [number, number]));
    for (const [quantity, price] of live) byQty.set(quantity, price);
    // Our price sits close to Taager's minimum on most small products, so the usual 10% / 15% off falls under the
    // minimum for 2 / 3 pieces and the deal was dropped. Then: the nearest shopper-friendly price at or above the
    // minimum, as long as she still saves at least QUANTITY_MIN_SAVING_BPS.
    for (const [quantity, off] of [[2, 0.10], [3, 0.15]] as const) {
      const qMin = offerMinimum({ floor_minor: l.floor_minor, quantity, tier_price_minor: tiers.find((t) => t.quantity === quantity)?.price_minor ?? null, proven });
      const current = byQty.get(quantity);
      if (live.has(quantity) || qMin === null || (current !== undefined && current >= qMin)) continue;
      const ceiling = Math.floor((quantity * l.price_minor * (10000 - QUANTITY_MIN_SAVING_BPS)) / 10000);
      // The usual discount where the minimum allows it, otherwise as close to it as the minimum allows; nice prices only
      // (…9 endings: the lower bound itself is not used unless it is one).
      const lower = Math.max(qMin, Math.floor(quantity * l.price_minor * (1 - off)));
      // The first nice price that also earns at least one single sale at full cost (4 Dec: a curler's 2 for 289 failed
      // that test and the product got no deal at all, while 2 for 299 passed it and still saved her 6%).
      const point = pricePoints(lower - 1, ceiling, m, true).find((p) => p >= lower && pays(quantity, p));
      if (point !== undefined) byQty.set(quantity, point); else byQty.delete(quantity);
    }
    const kept = new Map<number, number>();
    // Taager's own pack of N already gives N pieces at its price (4 Dec: the Afghan cream 3-jar pack was a second
    // product). No deal of our own for that many, and none for more pieces that is dearer per piece than a pack.
    const packs = new Map((l.packs ?? []).filter((p) => Number.isInteger(p.quantity) && p.quantity >= 2 && p.price_minor > 0).map((p) => [p.quantity, p.price_minor] as [number, number]));
    for (const [quantity, first] of [...byQty].sort((x, y) => x[0] - y[0])) {
      if (packs.has(quantity)) continue;
      if (!Number.isInteger(quantity) || quantity < 2 || quantity > 5 || !quantityAllowed(l, quantity, m) || first > Math.floor((quantity * l.price_minor * (10000 - QUANTITY_MIN_SAVING_BPS)) / 10000)) continue;
      const qMin = offerMinimum({ floor_minor: l.floor_minor, quantity, tier_price_minor: tiers.find((t) => t.quantity === quantity)?.price_minor ?? null, proven });
      if (qMin === null || first < qMin) continue; // never under Taager's minimum for that many pieces
      // Worth choosing beside the smaller deals: otherwise the nearest lower nice price that is, or no deal for this many.
      const top = dealCeiling(quantity, l.price_minor, new Map([...kept, ...packs]));
      const price = first <= top ? first : pricePoints(qMin - 1, top, m, true).filter((p) => p >= qMin && p <= top).pop();
      if (price === undefined) continue;
      // Never fewer pieces for the same money or more than a pack of more ("2 for 189" beside a 3-jar pack at 179).
      if ([...packs].some(([q, p]) => q > quantity && p <= price)) continue;
      const full = fullProfit(quantity, price);
      const tier = tiers.find((t) => t.quantity === quantity && t.cost_minor < quantity * l.cost_minor);
      const taager = tier ? profitDelivered(price, { cost_minor: tier.cost_minor, floor_minor: tier.price_minor }, m, included) : full;
      const profit = proven && tier ? taager : full;
      if (profit <= 0 || profit < single) continue;
      kept.set(quantity, price);
      out.push({ kind: "quantity", listing_id: l.listing_id, title: l.title, quantity, price_minor: price, saving_minor: quantity * l.price_minor - price,
        profit_minor: profit, profit_usd: usd(profit, m), single_profit_minor: single,
        profit_full_minor: full, profit_full_usd: usd(full, m), profit_if_taager_minor: taager, profit_if_taager_usd: usd(taager, m), basis: proven && tier ? "taager_price" : "full_cost" });
    }
  }
  return out;
}

/** Taager sales running now: a time-limited offer where passing the saving on makes sense, a note where we keep the price. */
export function saleProposals(listings: OfferListing[], m: MarketFacts, now: number, proven = false): { sales: SaleProposal[]; notes: SaleNote[] } {
  const sales: SaleProposal[] = [], notes: SaleNote[] = [];
  for (const l of listings) {
    const plan = salePlan({ price_minor: l.price_minor, inputs: l, sale: l.sale ?? null, positioning: l.positioning ?? undefined, m, now, proven });
    if (!plan) continue;
    const saleMin = offerMinimum({ floor_minor: l.floor_minor, sale_price_minor: l.sale?.price_minor ?? null, proven });
    if (plan.action === "time_limited_offer" && plan.offer && (saleMin === null || plan.offer.price_minor < saleMin)) {
      notes.push({ listing_id: l.listing_id, title: l.title, reason: "Taager sale running, but passing it on would go under Taager's minimum (allowed only once G1 proves Taager applies its sale price); price kept.",
        banked_profit_minor: plan.banked_profit_minor, banked_profit_usd: usd(plan.banked_profit_minor, m), normal_profit_minor: plan.normal_profit_minor, normal_profit_usd: usd(plan.normal_profit_minor, m) });
      continue;
    }
    // A price that carries the delivery fee (delivery included) leaves no room to pass a sale on unless the sale price
    // still keeps the floor and the 15% band after we pay the fee. Session 13b: a 119 SAR door price got a 109 SAR sale,
    // the database then refused the delivery-included offer (loss_after_delivery), and the shopper paid the dearer
    // price AND the fee; the price audit flagged it every night.
    if (plan.action === "time_limited_offer" && plan.offer && l.priced_with_delivery === true) {
      const after = profitDelivered(plan.offer.price_minor, l, m) - worstDeliveryFee(m);
      if (after < floorMinor(m) || after * 10000 < MARGIN_BAND.minBps * plan.offer.price_minor) {
        notes.push({ listing_id: l.listing_id, title: l.title, reason: "Taager sale running, but delivery is inside this price: a lower sale price would not keep the floor after the delivery fee; price kept.",
          banked_profit_minor: plan.banked_profit_minor, banked_profit_usd: usd(plan.banked_profit_minor, m), normal_profit_minor: plan.normal_profit_minor, normal_profit_usd: usd(plan.normal_profit_minor, m) });
        continue;
      }
    }
    if (plan.action === "time_limited_offer" && plan.offer) {
      const o = plan.offer;
      sales.push({ kind: "sale", listing_id: l.listing_id, title: l.title, price_minor: o.price_minor, saving_minor: o.saving_minor, ends_at: o.ends_at, reason: plan.reason,
        profit_full_minor: o.profit_full_minor, profit_full_usd: usd(o.profit_full_minor, m), profit_if_taager_minor: o.profit_if_taager_minor, profit_if_taager_usd: usd(o.profit_if_taager_minor, m), basis: o.basis });
    } else {
      notes.push({ listing_id: l.listing_id, title: l.title, reason: plan.reason, banked_profit_minor: plan.banked_profit_minor, banked_profit_usd: usd(plan.banked_profit_minor, m),
        normal_profit_minor: plan.normal_profit_minor, normal_profit_usd: usd(plan.normal_profit_minor, m) });
    }
  }
  return { sales, notes };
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

/**
 * Free delivery above a basket of ELIGIBLE products. A product is eligible while its own margin is at least
 * `min_margin_bps`; the threshold is the smallest shopper-friendly basket where even a basket made only of the
 * thinnest eligible product still pays the delivery fee and keeps about US$1. Thin products are excluded and marked
 * instead of dragging the threshold out of reach. The brain picks the rule that leaves the fewest products out while
 * staying reachable (at most 3 typical products) and above a typical single purchase (so it lifts order value).
 */
export function freeDeliveryPlan(listings: OfferListing[], _bundles: unknown, m: MarketFacts, keepUsd = 1): { plan: FreeDeliveryProposal | null; reason: string | null } {
  if (listings.length < 5) return { plan: null, reason: "Fewer than 5 published products: not enough to size a threshold." };
  const rows = listings.map((l) => ({ l, margin: profitDelivered(l.price_minor, l, m) / l.price_minor })).sort((a, b) => a.margin - b.margin || a.l.rank - b.l.rank);
  const prices = listings.map((l) => l.price_minor).sort((a, b) => a - b);
  const medPrice = prices[Math.floor(prices.length / 2)];
  const keep = usdToMinor(keepUsd, m), fee = worstDeliveryFee(m);
  const unit = 10 ** m.minorDigits;
  const step = m.currency === "IQD" ? 5000 * unit : m.currency === "OMR" ? unit : 50 * unit;
  let thinnestTried = 0;
  // Leave out the thinnest 0%, 10% ... 40% of products, in that order of preference.
  for (const share of [0, 0.1, 0.2, 0.3, 0.4]) {
    const cut = Math.floor(rows.length * share);
    const eligible = rows.slice(cut).filter((r) => r.margin > 0);
    if (eligible.length < 3) break;
    const minBps = Math.floor(eligible[0].margin * 10000);
    if (minBps <= 0) continue;
    thinnestTried = thinnestTried || minBps;
    const threshold = Math.ceil(Math.max(((fee + keep) * 10000) / minBps, medPrice * 1.5) / step) * step;
    if (threshold > medPrice * 3) continue;
    const worstProfit = Math.floor((threshold * minBps) / 10000) - fee;
    if (worstProfit < keep) continue;
    const medMargin = eligible[Math.floor(eligible.length / 2)].margin;
    const typical = Math.floor(threshold * medMargin) - fee;
    const excluded = rows.filter((r) => Math.floor(r.margin * 10000) < minBps).map((r) => ({ listing_id: r.l.listing_id, title: r.l.title, margin_bps: Math.floor(r.margin * 10000) }));
    return { plan: { kind: "free_delivery", threshold_minor: threshold, min_margin_bps: minBps, eligible: rows.length - excluded.length, excluded,
      worst_margin_bps: minBps, worst_title: eligible[0].l.title, worst_case_profit_minor: worstProfit, worst_case_profit_usd: usd(worstProfit, m),
      typical_profit_minor: typical, typical_profit_usd: usd(typical, m) }, reason: null };
  }
  return { plan: null, reason: `Margins are too thin for a reachable threshold: even after leaving out the thinnest 40% of products, the basket needed is more than 3 typical products${thinnestTried ? ` (thinnest margin ${Math.round(thinnestTried / 100)}%)` : ""}. Leave free delivery off in this market for now.` };
}

/**
 * Delivery included follows the PRICE decision and nothing else (3 Dec 2026 audit): the offer is proposed for a product
 * only when its own price was set as a door price (decidePrice: room above the band's top, or the only way under the
 * cheapest seller), and only while the price still keeps the floor and the 15% band after we pay the fee. The old
 * "best-ranked products that can carry the fee" list gave free delivery to products already cheaper than every seller,
 * four of them under the band. The database enforces the same link (store_offer_state: price_not_set_with_delivery).
 */
export function deliveryIncludedProposals(listings: OfferListing[], m: MarketFacts): DeliveryIncludedProposal[] {
  const fee = worstDeliveryFee(m), keep = floorMinor(m);
  // A ready-made set is one product with one price like any other (session 8: two sets were priced with delivery and
  // got no offer, so the shopper saw the dearer price AND the fee).
  return listings.filter((l) => l.priced_with_delivery === true).sort((a, b) => a.rank - b.rank)
    .map((l) => ({ l, before: profitDelivered(l.price_minor, l, m) }))
    .filter((x) => x.before - fee >= keep && (x.before - fee) * 10000 >= MARGIN_BAND.minBps * x.l.price_minor)
    .map((x) => ({ kind: "delivery_included" as const, listing_id: x.l.listing_id, title: x.l.title, price_minor: x.l.price_minor, profit_minor: x.before - fee, profit_usd: usd(x.before - fee, m), profit_before_minor: x.before }));
}

const withUsd = (b: ThemedBundle, m: MarketFacts): BundleProposal => ({ ...b, items: b.items.map((i) => ({ listing_id: i.listing_id, title: i.title, quantity: i.quantity })),
  profit_full_usd: usd(b.profit_full_minor, m), profit_if_taager_usd: usd(b.profit_if_taager_minor, m) });

export function proposeOffers(args: { market: MarketFacts; listings: OfferListing[]; proven?: boolean; now?: number; keepPairs?: ReadonlySet<string> }): OfferProposals {
  const { market: m, listings } = args;
  const proven = args.proven === true;
  const quantity = deliveredOn(m.code) ? ladderProposals(listings, m, proven, args.keepPairs) : quantityProposals(listings, m, proven);
  const safe = listings.map((l) => ({ ...l, quantity_offers: quantity.filter((p) => p.listing_id === l.listing_id).map((p) => ({ quantity: p.quantity, price_minor: p.price_minor })) }));
  // Our own sets: themed routines only (a name and a reason to buy them together). The plain pair generator matched
  // products by section and price alone ("ride-on car + tricycle", "hair straightener + handbag") and is not used.
  const themed = themedBundles(safe, m, { proven, splitFeeMinor: worstDeliveryFee(m), limit: 8 });
  const bundles = themed.map((t) => withUsd(t, m));
  // The thinnest basket at the threshold keeps the market's floor after we pay the delivery (Saudi US$5, elsewhere US$3:
  // owner, 7 Dec 2026, "no order earns under the floor"; it was US$1 outside Saudi).
  const { plan, reason } = freeDeliveryPlan(safe, bundles, m, floorUsd(m));
  const { sales, notes } = saleProposals(listings, m, args.now ?? Date.now(), proven);
  return { quantity, bundles, free_delivery: plan, free_delivery_reason: reason, sales, sale_notes: notes, delivery_included: deliveryIncludedProposals(safe, m), taager_discounts_proven: proven };
}
