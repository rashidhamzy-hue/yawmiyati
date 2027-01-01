// Taager economics (published policy, 26 Nov 2026; owner pricing decision 27 Nov 2026):
// - Customer pays our product price + Taager's delivery fee (SA 28 SAR, AE 19 AED, OM 3 OMR, EG 105 EGP, IQ 7,000 IQD).
// - Delivered order: we earn price - Taager cost. Saudi: 15% of profit ADDED above Taager's minimum price is deducted as VAT.
// - Taager's minimum and maximum selling prices are reference points, NOT limits (owner, 27 Nov 2026):
//   the brain prices from our cost, the margin and what other shops charge. The only hard rule is never a loss.
//   Whether Taager accepts an order below its minimum or above its maximum is unproven until the first test order (G1),
//   so such prices are marked on the decision.
// - Refused order: no profit; Egypt charges the merchant 5 EGP, others nothing published.
// - Free delivery means we absorb the delivery fee from profit: only for an order that reaches the store's one amount (pricing/offer-rules.ts).
// All money is integer minor units. No price is proposed without Taager's cost.
import { minorToReportUsd, minorToUsd, orderRate, reported, usdToMinor, worstDeliveryFee, type MarketFacts } from "./markets.ts";
import { FREE_DELIVERY_FROM, ORDER_MIN_MARGIN_BPS, PROFIT_LEVEL_USD, type ProfitLevel } from "../pricing/offer-rules.ts";
import { CHEAP_COST_USD, SMART_OUT, allowed, oneChange, smartPrice, type SmartAnswer, type SmartInput, type SmartRole, type SmartWeak } from "../pricing/smart.ts";

export type ProfitInputs = { cost_minor: number; floor_minor: number | null };

export function profitDelivered(price: number, inp: ProfitInputs, m: MarketFacts, freeDelivery = false): number {
  // VAT applies to profit added above Taager's minimum (no minimum known: treat all profit as added, the cautious case).
  const added = Math.max(0, price - (inp.floor_minor ?? inp.cost_minor));
  const vat = Math.ceil((added * m.vatOnAddedProfitBps) / 10000);
  // Delivery we pay for is counted at the dearest band of the market, so no destination can turn the order into a loss.
  return price - inp.cost_minor - vat - (freeDelivery ? worstDeliveryFee(m) : 0);
}

export function expectedPerOrder(profit: number, deliveryRateBps: number, m: MarketFacts): number {
  return Math.floor((profit * deliveryRateBps - m.refusalChargeMinor * (10000 - deliveryRateBps)) / 10000);
}

/**
 * Shopper-friendly price points at or above `from`, up to `to` (minor units).
 * `fine` keeps every ...9 ending above 300 too (409, 419 ...): for the price of SEVERAL pieces, where the coarse
 * 349 / 399 / 449 grid pushed "3 for" prices above "2 for + 1" (3 Dec 2026 audit: 3 for 449 beside 2 for 289 + 159).
 */
export function pricePoints(from: number, to: number, m: MarketFacts, fine = false): number[] {
  const unit = 10 ** m.minorDigits;
  const out = new Set<number>();
  const ceilTo = (v: number, step: number) => Math.ceil(v / step) * step;
  if (m.currency === "IQD") {
    const step = 500 * unit;
    for (let v = ceilTo(from, step); v <= to; v += step) out.add(v);
  } else if (m.currency === "OMR") {
    const step = unit / 10; // 100 baisa; keep .500 and .900 endings (4.500, 4.900)
    for (let v = ceilTo(from, step); v <= to; v += step) if (v % unit === unit / 2 || v % unit === (unit * 9) / 10) out.add(v);
  } else {
    // ...9 endings: 49, 59, ... 99, 109 ... ; above 300 step 50 (349, 399)
    for (let whole = Math.ceil(from / unit); whole * unit <= to; whole++) {
      const ok = whole < 300 || fine ? whole % 10 === 9 : whole % 50 === 49;
      if (ok) out.add(whole * unit);
    }
  }
  if (!out.size || Math.min(...out) > from) out.add(from); // the lower bound itself is always a candidate
  return [...out].filter((v) => v >= from && v <= Math.max(to, from)).sort((a, b) => a - b);
}

export type CompetitorEvidence = {
  retailer: string; url: string; price_minor: number; match: "exact" | "similar"; confidence: number;
  /** The retailer's own delivery charge for this item when the page stated it (null/absent: unknown, counted as 0). */
  delivery_minor?: number | null;
  /** false when the seller looked unreliable during research (no address or policy pages, marketplace reseller with no ratings, price far off the rest). */
  credible?: boolean;
};

/** Evidence as stored: where it came from and when it was seen. */
export type DatedEvidence = CompetitorEvidence & { source?: string | null; seen_at?: string | null };
export const RESELLER_SOURCE = "taager_reseller", RESELLER_FRESH_DAYS = 3;
/** The price audit calls evidence stale after this long: what is older is no longer used at all. */
export const RESEARCH_STALE_DAYS = 30;
/** A comparison older than this counts no more, for prices, marks and ads alike (owner, 1 Jan 2027; the same figure in `price_rules`). */
export const COMPARISON_DAYS = 30;
/**
 * The shop a URL belongs to: host plus the storefront path before "/product/" ("souqwaffar.com/sa/2"). One company
 * can run several storefronts on one host with different prices, so the host alone is not the shop.
 */
export const storeOf = (url: string): string => {
  try { const u = new URL(url); const path = u.pathname.split("/product")[0].replace(/\/+$/, "").toLowerCase(); return u.hostname.replace(/^www\./, "").toLowerCase() + (u.pathname.includes("/product") ? path : ""); } catch { return ""; }
};
/**
 * Shops that sell Taager's own products: they are other Taager sellers, not the market (owner, 14 Dec 2026: "Souq
 * Waffar is another Taager seller and no longer counts as a market check"). Their prices never set or judge ours.
 */
export const TAAGER_SELLER_HOSTS = ["souqwaffar.com", "hayak.store", "assisnal.com", "yousrystore.com", "souq-riyad.com", "darikostore.com", "souqzeen.com", "akuiraq.com", "iraqshop.online"]; // the same list as the table similar_stores
export const isTaagerSeller = (r: { url?: string | null; source?: string | null }): boolean => {
  if (r.source === RESELLER_SOURCE) return true;
  const host = storeOf(r.url ?? "").split("/")[0];
  return TAAGER_SELLER_HOSTS.some((h) => host === h || host.endsWith("." + h));
};
/**
 * The rows a price may be compared with today (one rule for re-pricing, the price audit and the database's `real_shop_doors`):
 * none of a Taager seller, none older than COMPARISON_DAYS, and once a product was looked up by hand (source "owner") nothing
 * that was read before that day. Rows without a date are new ones that were not saved yet.
 */
export function usableEvidence<T extends DatedEvidence>(rows: T[], now: number, days = COMPARISON_DAYS): T[] {
  const at = (r: DatedEvidence) => (r.seen_at ? Date.parse(r.seen_at) : now), list = rows.filter((r) => !isTaagerSeller(r) && at(r) > now - days * 86_400_000);
  const byHand = Math.max(-Infinity, ...list.filter((r) => r.source === "owner").map(at));
  return list.filter((r) => at(r) > byHand - 86_400_000);
}

/** Relative demand at our delivered total vs the market's delivered reference (no data -> 1). */
export function conversionFactor(ourTotal: number, compTotal: number | null): number {
  if (!compTotal) return 1;
  const r = ourTotal / compTotal;
  if (r <= 0.85) return 1.15;
  if (r <= 1) return 1 + (1 - r);           // up to +15% when cheaper
  return Math.exp(-3 * (r - 1));             // falls quickly when we are dearer
}

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2);
}

// ---- Margin band (owner decision, 28 Nov 2026) --------------------------------------------------------------------
// Margin = profit per DELIVERED order after Taager's cost, Saudi VAT and the expected cost of undelivered orders,
// as a share of the selling price. Normal band 12.5-50% (the low end is offer-rules.ts ORDER_MIN_MARGIN_BPS). Hard floor: the product's profit level.
// Outside the band only with a written reason the owner sees in /admin.
export const MARGIN_BAND = { minBps: ORDER_MIN_MARGIN_BPS, maxBps: 5000, floorUsd: 3 } as const; // owner, 7 Dec 2026: no product earns under US$3 per delivered order (Saudi: US$5)
/** How far under the cheapest credible shop's door total ours should land ("just under"). */
const UNDERCUT = 0.98;
/** How high a price may be HELD above the cheapest identical item when it cannot be beaten (14 Dec 2026). A target, not a block. */
export const MARKET_MAX_ABOVE_CHEAPEST = 1.15;
/**
 * The market rule (owner, 23 Dec 2026, replacing the 29 November setting of 1.15 x the median shop): a product stays out
 * only when our price + delivery is more than 1.30 x the cheapest IDENTICAL item + its delivery. A shop that does not
 * state its delivery counts with the country's own fee. Similar items never block, and Taager sellers never count.
 */
export const MARKET_BLOCK_ABOVE_CHEAPEST = 1.3;

/** What undelivered orders cost, carried by each delivered one (Egypt's refusal charge; no other market publishes one). */
export function undeliveredCostPerDelivered(deliveryRateBps: number, m: MarketFacts): number {
  if (!m.refusalChargeMinor) return 0;
  const r = Math.min(10000, Math.max(deliveryRateBps, 500));
  return Math.ceil((m.refusalChargeMinor * (10000 - r)) / r);
}
/** The owner's margin figure in minor units: profit per delivered order after cost, VAT and undelivered orders. */
export function netPerDelivered(price: number, inp: ProfitInputs, m: MarketFacts, deliveryRateBps: number, freeDelivery = false): number {
  return profitDelivered(price, inp, m, freeDelivery) - undeliveredCostPerDelivered(deliveryRateBps, m);
}
export const marginBps = (net: number, price: number): number => (price > 0 ? Math.floor((net * 10000) / price) : 0);
/** The floor in US dollars for this market: its own figure when it has one (Saudi US$5), the general US$2 otherwise. */
export const floorUsd = (m: MarketFacts, level: ProfitLevel = "normal"): number => PROFIT_LEVEL_USD[level][m.code];
/** With smart pricing on there is one level, for a whole order, and its dollars are counted as markets.ts orderRate says. */
export const floorMinor = (m: MarketFacts, level: ProfitLevel = "normal"): number => (m.smart ? usdToMinor(floorUsd(m), reported(m, orderRate(m))) : usdToMinor(floorUsd(m, level), m));

export type MarketReference = { basis: "exact" | "similar" | "none"; count: number; ignored: number; median_minor: number | null; cheapest_minor: number | null; cheapest_retailer: string | null;
  /** The cheapest row delivered, an unstated delivery counted as `unstatedDeliveryMinor`. */
  cheapest_delivered_minor: number | null };
/**
 * Door totals of the shops worth comparing with. Exact matches win over similar items (confidence >= 0.5, which get a
 * 10% allowance), and a similar item never sets the price while the exact product is on sale somewhere.
 * Exact match = the same product: confidence >= 0.6 from a seller the research trusted, or >= 0.4 from ANY seller
 * whose price is at or above our own Taager cost (`minPlausibleMinor`). 2 Dec 2026, Saudi Lamborghini ride-on: two
 * shops sold the very same car for 519 and 554 SAR but were marked "not credible", so a different licensed car on
 * Amazon (1,784 SAR) set our price at 949. Those shops are exactly who a shopper compares us with; a price under our
 * own cost is a different item or bait, and stays out. Similar items still need a trusted seller. A price under 40% or
 * over 3x the median of three or more shops is dropped (a wrong item, a part, or a seller that will not deliver).
 * Taager sellers (Souq Waffar) are left out here, so no caller can count them by accident.
 */
export function marketReference(competitors: CompetitorEvidence[], minPlausibleMinor: number | null = null, unstatedDeliveryMinor = 0): MarketReference {
  const priced = competitors.filter((c) => c.price_minor > 0 && !isTaagerSeller(c));
  const strong = priced.filter((c) => c.match === "exact" && (
    (c.credible !== false && c.confidence >= 0.6) ||
    (minPlausibleMinor !== null && c.confidence >= 0.4 && c.price_minor >= minPlausibleMinor)));
  const weak = priced.filter((c) => c.credible !== false && c.match === "similar" && c.confidence >= 0.5);
  const basis = strong.length ? "exact" : weak.length ? "similar" : "none";
  const pool = basis === "exact" ? strong : basis === "similar" ? weak : [];
  const k = basis === "similar" ? 1.1 : 1;
  let rows = pool.map((c) => ({ retailer: c.retailer, total: Math.round((c.price_minor + Math.max(0, c.delivery_minor ?? 0)) * k),
    delivered: c.price_minor + Math.max(0, c.delivery_minor ?? unstatedDeliveryMinor) }));
  if (rows.length >= 3) {
    const mid = median(rows.map((r) => r.total))!;
    rows = rows.filter((r) => r.total >= mid * 0.4 && r.total <= mid * 3);
  }
  const ignored = competitors.length - rows.length;
  if (!rows.length) return { basis: "none", count: 0, ignored, median_minor: null, cheapest_minor: null, cheapest_retailer: null, cheapest_delivered_minor: null };
  const cheapest = rows.reduce((a, b) => (b.total < a.total ? b : a));
  return { basis, count: rows.length, ignored, median_minor: median(rows.map((r) => r.total)), cheapest_minor: cheapest.total, cheapest_retailer: cheapest.retailer, cheapest_delivered_minor: Math.min(...rows.map((r) => r.delivered)) };
}

export type BandException = { kind: "above_band" | "below_band"; reason: string };
export type PriceOption = { price_minor: number; profit_delivered_minor: number; margin_on_price_pct: number; reason: string };
export type PriceDecision = {
  /** Set by the nightly step when this price is at the flexible profit level (pricing/profit-level.ts), with the reason. */
  profit_level?: { level: ProfitLevel; reason: "closer_to_market" | "listed_only_at_flexible" };
  state: "priced" | "blocked";
  blocked_reason?: string;
  price_minor?: number;
  customer_total_minor?: number;
  /** Profit per delivered order after cost, VAT and the expected cost of undelivered orders. */
  profit_delivered_minor?: number;
  expected_profit_per_order_minor?: number;
  expected_profit_usd?: number;
  margin_on_price_pct?: number;
  /** Median door total of the credible shops (similar items carry a 10% allowance). */
  competitor_reference_minor?: number | null;
  competitor_cheapest_minor?: number | null;
  competitor_cheapest_retailer?: string | null;
  competitor_basis?: "exact" | "similar" | "none";
  competitor_count?: number;
  competitors_ignored?: number;
  positioning?: "cheaper" | "matched" | "dearer" | "unknown";
  conversion_factor?: number;
  delivery_rate_bps?: number;
  needs_owner_review?: boolean;
  /** Written reason when the margin is outside 15-50%. The owner sees it in /admin. */
  band_exception?: BandException | null;
  /** Room left above the band's top after landing under the cheapest shop: spent on quantity offers and sets. */
  headroom_minor?: number;
  /** A cheaper price that would beat the cheapest shop but sits under the 12.5% band: the owner may choose it as a traffic product. */
  below_band_option?: PriceOption | null;
  /** Over the market rule: more than 1.30 x the cheapest identical item, both delivered. */
  price_blocks_sales?: boolean;
  /** Lifted to Taager's minimum although that is over 15% above the usual shop: sellable, but no reason to move a live price. */
  lifted_above_market?: boolean;
  /** Where the price sits against Taager's own minimum / maximum (reference only; unproven with Taager until G1). */
  taager_position?: "below_minimum" | "within" | "above_maximum" | "unknown";
  taager_minimum_minor?: number | null;
  /** Smart pricing only (pricing/smart.ts): the product's role, its corridor and where its price is going. */
  smart?: { role: SmartRole; /** A ceiling it cannot keep: on sale, never featured. */ weak?: SmartWeak; low_minor: number; high_minor: number | null; target_minor: number };
  notes: string[];
};

type Row = { price: number; net: number; bps: number };
const pct = (bps: number) => Math.round(bps / 10) / 10;

/**
 * One product's price inside the margin band.
 * - With shops to compare: the highest in-band price whose door total (price + delivery fee) is just under the
 *   cheapest credible shop's. Room left above the band's top goes to the quantity ladder and sets.
 * - Our lowest in-band price above the shops: priced there, marked, and the under-band price is offered as an option.
 * - No shop found: Taager's default selling price, moved into the band.
 * - A cheap item whose US$2 floor needs more than 50%: the lowest price that earns the floor, with the reason written.
 */
export function decidePrice(args: {
  inputs: { cost_minor: number | null; floor_minor: number | null; suggested_minor: number | null; max_minor?: number | null };
  competitors: CompetitorEvidence[];
  m: MarketFacts;
  deliveryRateBps?: number | null;
  /** The profit level this product is priced for (pricing/offer-rules.ts); normal when absent. */
  level?: ProfitLevel;
}): PriceDecision {
  if (args.m.smart) return smartDecision(args, smartFor({ ...args, current_price_minor: null }));
  const { m } = args;
  const notes: string[] = [];
  const { cost_minor, floor_minor, suggested_minor } = args.inputs;
  const max_minor = args.inputs.max_minor ?? null;
  if (cost_minor === null || cost_minor <= 0) return { state: "blocked", blocked_reason: "missing_taager_cost", notes };
  const rate = args.deliveryRateBps ?? m.defaultDeliveryRateBps;
  const inputs = { cost_minor, floor_minor };
  const floor = floorMinor(m, args.level);
  const ref = marketReference(args.competitors, cost_minor, m.shippingMinor);
  // The most a shopper may pay us at the door; null when no identical item is on sale elsewhere.
  const marketLimit = ref.basis === "exact" ? Math.floor(ref.cheapest_delivered_minor! * MARKET_BLOCK_ABOVE_CHEAPEST) : null;
  let liftedAboveMarket = false;
  const anchor = Math.max(floor_minor ?? 0, suggested_minor ?? 0);
  if (ref.basis === "none" && anchor <= cost_minor) return { state: "blocked", blocked_reason: "needs_market_research", notes: ["Taager's minimum profit is 0 and no other shop was found: price unknown."] };

  const top = Math.max(cost_minor * 3 + floor * 3 + m.shippingMinor * 2, Math.round((ref.cheapest_minor ?? 0) * 1.3), anchor);
  const rows: Row[] = pricePoints(cost_minor + 1, top, m).map((price) => {
    const net = netPerDelivered(price, inputs, m, rate);
    return { price, net, bps: marginBps(net, price) };
  });
  const earning = rows.filter((r) => r.net >= floor);
  if (!earning.length) return { state: "blocked", blocked_reason: "no_profitable_price", notes };
  const inBand = earning.filter((r) => r.bps >= MARGIN_BAND.minBps && r.bps <= MARGIN_BAND.maxBps);

  let pick: Row;
  let exception: BandException | null = null;
  let headroom = 0;
  let belowOption: PriceOption | null = null;
  const targetTotal = ref.cheapest_minor === null ? null : Math.floor(ref.cheapest_minor * UNDERCUT);
  if (!inBand.length) {
    // Margin rises with price, so an empty band means the floor itself needs more than 50%.
    pick = earning[0];
    exception = { kind: "above_band", reason: `Low-cost item: earning the US$${floorUsd(m, args.level)} floor per delivered order needs a ${pct(pick.bps)}% margin, above the 50% band.` };
  } else if (targetTotal === null) {
    pick = [...inBand].reverse().find((r) => r.price <= anchor) ?? inBand[0];
    notes.push(pick.price === anchor ? "No competing retailer found: priced at Taager's default selling price." : "No competing retailer found: Taager's default selling price moved into the 12.5-50% band.");
  } else {
    const under = inBand.filter((r) => r.price + m.shippingMinor <= targetTotal);
    if (under.length) {
      pick = under[under.length - 1];
      if (pick === inBand[inBand.length - 1]) {
        headroom = Math.max(0, targetTotal - m.shippingMinor - pick.price);
        if (headroom > 0) notes.push("Taager's cost leaves room above the band: use it for a quantity offer or a set.");
      }
    } else {
      // The cheapest shop cannot be beaten inside the band. Owner decision via Claude, 4 Dec 2026: do not drop to the
      // lowest allowed price (session 8 measured it: about $6 less per order on 61 products, still dearer than the
      // cheapest shop, so the cut bought no sale while ads cost $5-10 an order). Hold just under what shops usually
      // charge instead: the median exact seller's door total, or 10% above the cheapest when there is only one.
      // Owner's market rule, 14 Dec 2026: a door total more than 15% above the cheapest identical item at a real shop
      // (its delivery included) is not held, whatever the median says: the hold never passes 1.15 x the cheapest.
      const holdTotal = Math.min(Math.floor(Math.max(ref.median_minor ?? 0, Math.round(ref.cheapest_minor! * 1.1)) * UNDERCUT),
        Math.floor(ref.cheapest_minor! * MARKET_MAX_ABOVE_CHEAPEST));
      const held = inBand.filter((r) => r.price + m.shippingMinor <= holdTotal);
      pick = held.length ? held[held.length - 1] : inBand[0];
      if (pick !== inBand[0]) notes.push("The cheapest shop cannot be beaten inside the band: held just under what shops usually charge instead of the lowest allowed price.");
      const cheaper = earning.filter((r) => r.price + m.shippingMinor <= targetTotal);
      const alt = cheaper[cheaper.length - 1];
      if (alt) belowOption = { price_minor: alt.price, profit_delivered_minor: alt.net, margin_on_price_pct: pct(alt.bps),
        reason: `Beating ${ref.cheapest_retailer ?? "the cheapest shop"} needs a ${pct(alt.bps)}% margin, under the 12.5% band. Choose it only as a deliberate traffic product.` };
    }
  }
  // Only similar items were found (not the product itself): they may warn that a price is too dear, never lift it above
  // what we charge with no shop at all. 6 Dec 2026, Oman: one rotating drum slicer on Noon at 19.07 OMR priced a hand
  // grater whose Taager minimum is 7.5 OMR at 18.9, while two other similar slicers sold for 1.2 and 2.5 OMR.
  if (ref.basis === "similar" && inBand.length) {
    const plain = [...inBand].reverse().find((r) => r.price <= anchor) ?? inBand[0];
    if (pick.price > plain.price) {
      pick = plain; headroom = 0;
      notes.push("Only similar items were found, not this product: priced as with no shop found (Taager's default selling price, inside the band).");
    }
  }
  // Taager's minimum and maximum selling prices bind until G1 proves otherwise (owner rule, 29 Nov 2026). On the real
  // Saudi runs most rejected products were priced a little under Taager's minimum only to sit just below the cheapest
  // shop. Selling at Taager's minimum is right whenever that is still inside the market rule (1.30 x the cheapest
  // identical item, both delivered); likewise a price above Taager's maximum comes down to it. Otherwise the product stays out.
  const pool = inBand.length ? inBand : earning;
  const hasMax = max_minor !== null && max_minor > 0;
  if (floor_minor !== null && pick.price < floor_minor) {
    const lifted = pool.find((r) => r.price >= floor_minor && (!hasMax || r.price <= max_minor!));
    if (lifted && (marketLimit === null || lifted.price + m.shippingMinor <= marketLimit)) {
      liftedAboveMarket = ref.median_minor !== null && lifted.price + m.shippingMinor > ref.median_minor * 1.15;
      pick = lifted; headroom = 0; belowOption = null;
      notes.push("The cheapest shop is under Taager's minimum price: priced at Taager's minimum, still inside the market rule.");
    }
  } else if (hasMax && pick.price > max_minor!) {
    const lowered = [...pool].reverse().find((r) => r.price <= max_minor! && (floor_minor === null || r.price >= floor_minor));
    if (lowered) { pick = lowered; headroom = 0; notes.push("Lowered to Taager's maximum selling price."); }
  }
  const doorTotal = pick.price + m.shippingMinor;
  const positioning = ref.cheapest_minor === null ? "unknown" : doorTotal < ref.cheapest_minor ? "cheaper" : doorTotal <= (ref.median_minor ?? ref.cheapest_minor) * 1.03 ? "matched" : "dearer";
  const blocksSales = marketLimit !== null && doorTotal > marketLimit;
  const taager_position = floor_minor === null ? "unknown" : pick.price < floor_minor ? "below_minimum" : max_minor !== null && max_minor > 0 && pick.price > max_minor ? "above_maximum" : "within";
  if (taager_position === "below_minimum") notes.push("Priced below Taager's minimum to match the market; confirm Taager accepts it with the first test order.");
  if (taager_position === "above_maximum") notes.push("Priced above Taager's maximum; confirm Taager accepts it with the first test order.");
  if (positioning === "dearer") notes.push("Door total is above the cheapest shop even at the lowest in-band price; demand will be weaker.");
  if (blocksSales) notes.push("Price blocks sales: more than 30% above the cheapest identical item, both delivered.");
  if (exception) notes.push(exception.reason);
  const exp = expectedPerOrder(profitDelivered(pick.price, inputs, m), rate, m);
  const f = conversionFactor(doorTotal, ref.cheapest_minor);
  return {
    state: "priced", price_minor: pick.price, customer_total_minor: doorTotal,
    profit_delivered_minor: pick.net, expected_profit_per_order_minor: exp,
    expected_profit_usd: Math.round(minorToUsd(exp, m) * 100) / 100,
    margin_on_price_pct: pct(pick.bps),
    competitor_reference_minor: ref.median_minor, competitor_cheapest_minor: ref.cheapest_minor, competitor_cheapest_retailer: ref.cheapest_retailer,
    competitor_basis: ref.basis, competitor_count: ref.count, competitors_ignored: ref.ignored,
    positioning, conversion_factor: Math.round(f * 100) / 100, delivery_rate_bps: rate,
    needs_owner_review: !!exception || ref.basis === "none" || blocksSales, band_exception: exception,
    headroom_minor: headroom, below_band_option: belowOption, price_blocks_sales: blocksSales,
    ...(liftedAboveMarket ? { lifted_above_market: true } : {}), taager_position, taager_minimum_minor: floor_minor,
    notes,
  };
}

export type Reprice = { action: "keep" | "change" | "pause"; reason: string; new_price_minor?: number; decision: PriceDecision;
  /** The current price breaks a hard rule (Taager's limits or the 15-50% band): it moves even when no shop price is known. */
  forced?: boolean };
/**
 * A product published without a shop price whose margin left the band (session 13b, 11 Dec 2026: two Egypt fans sat
 * at 50.1% and 50.7% every night, because a product with no shop evidence was never re-priced). The answer is the
 * price point NEAREST to the current price that is inside the band, earns the floor and respects Taager's limits:
 * a small step back into the band, not a jump to Taager's default price. Null when no such point exists.
 */
export function nearestInBand(args: { cost_minor: number; floor_minor: number | null; max_minor?: number | null; current_price_minor: number; m: MarketFacts; deliveryRateBps: number; level?: ProfitLevel }): number | null {
  const { m } = args, floor = floorMinor(m, args.level), max = args.max_minor ?? null;
  const ok = pricePoints(args.cost_minor + 1, Math.max(args.current_price_minor * 2, args.cost_minor * 4), m).filter((p) => {
    if (args.floor_minor !== null && p < args.floor_minor) return false;
    if (max !== null && max > 0 && p > max) return false;
    const net = netPerDelivered(p, { cost_minor: args.cost_minor, floor_minor: args.floor_minor }, m, args.deliveryRateBps), bps = marginBps(net, p);
    return net >= floor && bps >= MARGIN_BAND.minBps && bps <= MARGIN_BAND.maxBps;
  });
  if (!ok.length) return null;
  return ok.reduce((best, p) => (Math.abs(p - args.current_price_minor) < Math.abs(best - args.current_price_minor) ? p : best), ok[0]);
}
/** The widest margins any product may have (CLAUDE.md, Money). Featured products keep the narrower MARGIN_BAND. */
export const MARGIN_LIMITS = { minBps: ORDER_MIN_MARGIN_BPS, maxBps: 7000 } as const;
/**
 * The lowest price point that earns the profit floor inside Taager's minimum and maximum (owner, 25 Dec 2026, rules 7 and 8):
 * the price of a product that is dearer than the market or has no profit at Taager's minimum. Null when even Taager's maximum
 * cannot earn the floor.
 */
export function lowestEarning(args: { cost_minor: number; floor_minor: number | null; max_minor?: number | null; m: MarketFacts; deliveryRateBps?: number; level?: ProfitLevel }): number | null {
  const { m } = args, floor = floorMinor(m, args.level), max = args.max_minor && args.max_minor > 0 ? args.max_minor : null, min = Math.max(args.floor_minor ?? 0, args.cost_minor + 1);
  const points = [...pricePoints(min, max ?? min * 3 + floor * 4, m), ...(max ? [max] : [])].filter((p) => p >= min && (max === null || p <= max)).sort((a, b) => a - b);
  for (const p of points) {
    const net = netPerDelivered(p, { cost_minor: args.cost_minor, floor_minor: args.floor_minor }, m, args.deliveryRateBps ?? m.defaultDeliveryRateBps);
    if (net >= floor && marginBps(net, p) >= MARGIN_LIMITS.minBps) return p;
  }
  return null;
}
/** A nightly re-price also knows whether the owner approved this price (`pricing.owner_price`, set by brain_owner_prices). */
type RepriceArgs = Parameters<typeof decidePrice>[0] & { current_price_minor: number; exception_approved?: boolean; not_featured?: boolean ; owner_price?: boolean;
  /** Smart pricing: the role saved with the price; null when none was saved yet, absent when the caller does not track roles. */ role_before?: SmartRole | null;
  similar_door_minor?: number | null; align?: boolean };
/**
 * A price the owner approved stays while it earns the floor inside Taager's limits, whatever shops charge (owner,
 * 26 Dec 2026). Once it does not, the ordinary rules apply.
 */
export function reprice(args: RepriceArgs): Reprice {
  if (args.m.smart) return smartReprice(args);
  const { m } = args, { cost_minor: cost, floor_minor: min } = args.inputs, max = args.inputs.max_minor && args.inputs.max_minor > 0 ? args.inputs.max_minor : null;
  const now = args.current_price_minor;
  if (args.owner_price && cost !== null && cost > 0 && now >= (min ?? 0) && (max === null || now <= max)
    && netPerDelivered(now, { cost_minor: cost, floor_minor: min }, m, args.deliveryRateBps ?? m.defaultDeliveryRateBps) >= floorMinor(m, args.level))
    return { action: "keep", reason: "The owner approved this price.", decision: decidePrice(args) };
  const r = repriceByRules(args), cap = riseCap(args), to = r.new_price_minor ?? null;
  // No price rises above the cheapest similar store and a little, whatever asks for it (owner, 1 Jan 2027).
  if (r.action === "change" && cap !== null && to !== null && to > now && to + (to >= FREE_DELIVERY_FROM[m.code] ? 0 : worstDeliveryFee(m)) > cap) return { action: "keep", reason: "It would have to rise, but a similar store sells it for less: the price stays.", decision: r.decision };
  return r;
}
/**
 * A listing after a new Taager sync or new shop prices. Pause (hidden at once, the database does the same on every
 * read) when the current price earns under the floor; propose a change when the margin left the band without an
 * approved reason or the right price moved by 4% or more; otherwise keep, so prices do not flicker.
 */
function repriceByRules(args: RepriceArgs): Reprice {
  const { m } = args;
  const decision = decidePrice(args);
  const cost = args.inputs.cost_minor;
  if (cost === null || cost <= 0) return { action: "pause", reason: "Taager no longer states a cost for this product.", decision };
  const rate = args.deliveryRateBps ?? m.defaultDeliveryRateBps;
  const net = netPerDelivered(args.current_price_minor, { cost_minor: cost, floor_minor: args.inputs.floor_minor }, m, rate);
  const usd = (v: number) => "US$" + (Math.round(minorToReportUsd(v, m) * 100) / 100).toFixed(2);
  const next = decision.state === "priced" ? { new_price_minor: decision.price_minor } : {};
  // A product that is not featured (owner, 25 Dec 2026) is sold at the lowest price that earns the floor, whatever shops
  // charge: it moves only when its price breaks the floor or one of Taager's own limits, never towards a shop's price.
  if (args.not_featured) {
    const lo = args.inputs.floor_minor, hi = args.inputs.max_minor && args.inputs.max_minor > 0 ? args.inputs.max_minor : null, now = args.current_price_minor;
    if (net >= floorMinor(m, args.level) && marginBps(net, now) >= MARGIN_LIMITS.minBps && (lo === null || now >= lo) && (hi === null || now <= hi))
      return { action: "keep", reason: `Not featured: ${usd(net)} per delivered order at the price set for it.`, decision };
    const low = lowestEarning({ cost_minor: cost, floor_minor: lo, max_minor: hi, m, deliveryRateBps: rate, level: args.level });
    if (low === null) return { action: "pause", reason: "Even Taager's maximum price no longer earns the profit floor.", decision };
    return { action: "change", reason: "Not featured: moved to the lowest price that earns the profit floor inside Taager's limits.", new_price_minor: low, forced: true,
      decision: { ...decision, state: "priced", price_minor: low, customer_total_minor: low + m.shippingMinor } };
  }
  if (net < floorMinor(m, args.level)) return { action: "pause", reason: `This price now earns ${usd(net)} per delivered order, under the US$${floorUsd(m, args.level)} floor.`, ...next, decision };
  if (decision.state !== "priced") return { action: "keep", reason: "No better price could be worked out (" + decision.blocked_reason + "); the current one still earns " + usd(net) + ".", decision };
  // Never propose a price under Taager's minimum (owner rule until G1 proves Taager accepts it). 2 Dec 2026: five
  // Saudi prices were proposed and approved under it because the decision only MARKED it "below_minimum".
  if (decision.taager_position === "below_minimum" || (decision.lifted_above_market && args.current_price_minor >= (args.inputs.floor_minor ?? 0)))
    return { action: "keep", reason: `Shops sell under Taager's minimum; the price stays at or above it (current ${usd(args.current_price_minor)}, margin ${pct(marginBps(net, args.current_price_minor))}%).`, decision };
  // Taager's own limits bind until G1: a live price outside them moves even when the change is small.
  const max = args.inputs.max_minor ?? null, min = args.inputs.floor_minor;
  if (max !== null && max > 0 && args.current_price_minor > max && decision.price_minor! <= max)
    return { action: "change", reason: "The price is above Taager's maximum selling price; lowered to stay inside it.", ...next, decision, forced: true };
  if (min !== null && args.current_price_minor < min && decision.price_minor! >= min)
    return { action: "change", reason: "The price is under Taager's minimum selling price; raised to it.", ...next, decision, forced: true };
  const bps = marginBps(net, args.current_price_minor);
  const outside = bps < MARGIN_BAND.minBps || bps > MARGIN_BAND.maxBps;
  if (outside && !args.exception_approved && !decision.band_exception) {
    // No shop price is known: step to the nearest price inside the band instead of jumping to Taager's default.
    if (!args.competitors.length) {
      const near = nearestInBand({ cost_minor: cost, floor_minor: args.inputs.floor_minor, max_minor: max, current_price_minor: args.current_price_minor, m, deliveryRateBps: rate, level: args.level });
      if (near !== null && near !== args.current_price_minor) {
        const total = near + m.shippingMinor;
        return { action: "change", reason: `Margin is now ${pct(bps)}%, outside the 12.5-50% band; no shop price is known, so the price moves to the nearest one inside the band.`,
          new_price_minor: near, forced: true,
          decision: { ...decision, price_minor: near, customer_total_minor: total, notes: [...decision.notes, "No shop price known: nearest price inside the 12.5-50% band."] } };
      }
    }
    return { action: "change", reason: `Margin is now ${pct(bps)}%, outside the 12.5-50% band.`, ...next, decision, forced: true };
  }
  // Dearer at the door than the cheapest exact seller while the rule has a price that is not: move, however small the
  // step (the 4% rule below is against flicker, not a licence to stay above a seller we can beat).
  const curDoor = args.current_price_minor + m.shippingMinor;
  if (decision.competitor_basis === "exact" && decision.competitor_cheapest_minor != null && curDoor > decision.competitor_cheapest_minor
    && decision.customer_total_minor! < decision.competitor_cheapest_minor && decision.customer_total_minor! < curDoor)
    return { action: "change", reason: `${decision.competitor_cheapest_retailer ?? "A shop"} sells the same product for less at the door: a lower price fits the rules.`, ...next, decision };
  const moved = Math.abs(decision.price_minor! - args.current_price_minor) / args.current_price_minor;
  if (moved >= 0.04) return { action: "change", reason: decision.price_minor! < args.current_price_minor ? "Shops got cheaper or Taager's cost fell: a lower price now fits." : "Taager's cost or shop prices rose: a higher price now fits.", ...next, decision };
  return { action: "keep", reason: `Still right: ${pct(bps)}% margin, ${usd(net)} per delivered order.`, decision };
}

// ---- smart pricing (owner, 28 Dec 2026; pricing/smart.ts, docs/handoff/SMART-PRICING.md): only in a store whose switch is on ----
type SmartArgs = Omit<Parameters<typeof decidePrice>[0], "level"> & { current_price_minor: number | null; not_featured?: boolean; owner_price?: boolean;
  /** The cheapest similar store with its delivery (table similar_store_prices), and the store's one first alignment. */ similar_door_minor?: number | null; align?: boolean };
/** The most a door total may be: this share over theirs. */
export const atMost = (theirs: number, aboveBps: number): number => Math.floor((theirs * (10000 + aboveBps)) / 10000);
/** The owner's 15% over the same item at a real shop, its stated total (an unstated delivery is not counted): PASS or FAIL. */
export const REAL_SHOP_ABOVE_BPS = 1500;
/** The figures of one product as the smart rules want them. */
export function smartInput(args: SmartArgs): SmartInput {
  const { m } = args, { cost_minor: cost, floor_minor: min } = args.inputs, max = args.inputs.max_minor && args.inputs.max_minor > 0 ? args.inputs.max_minor : null;
  const rate = args.deliveryRateBps ?? m.defaultDeliveryRateBps, c = cost ?? 0, fee = worstDeliveryFee(m), ref = marketReference(args.competitors, cost, m.shippingMinor);
  return { market: m.code, cost_minor: cost, min_minor: min, max_minor: max, now_minor: args.current_price_minor, start_minor: args.inputs.suggested_minor,
    net: (p) => netPerDelivered(p, { cost_minor: c, floor_minor: min }, m, rate), net_cautious: (p) => netPerDelivered(p, { cost_minor: c, floor_minor: null }, m, rate),
    fee_minor: fee, free_from_minor: FREE_DELIVERY_FROM[m.code],
    order_floor_minor: floorMinor(m), cheap_cost_minor: usdToMinor(CHEAP_COST_USD, reported(m, orderRate(m))),
    // Similar items carry the 10% allowance of marketReference, and no delivery is added where a shop states none.
    shop: ref.basis === "exact" ? { basis: "exact", door_minor: ref.cheapest_delivered_minor!, pass_minor: atMost(ref.cheapest_minor!, m.rules?.real_above_bps ?? REAL_SHOP_ABOVE_BPS) } : ref.basis === "similar" ? { basis: "similar", door_minor: ref.median_minor! } : { basis: "none" },
    // Only where the store has such a rule (Saudi Arabia). The cheapest similar store never touches `shop`, which is what a PASS is read from.
    similar_cap_minor: m.rules?.similar_above_bps != null && (args.similar_door_minor ?? 0) > 0 ? atMost(args.similar_door_minor!, m.rules.similar_above_bps) : null,
    rise_cap_minor: riseCap(args), first_rise_bps: m.rules?.first_rise_bps, align: args.align, not_featured: args.not_featured, owner_price: args.owner_price };
}
/** How far above the cheapest similar store a price may rise stands in the database (`price_rules`); where it cannot be read, not at all. */
const riseCap = (a: { m: MarketFacts; similar_door_minor?: number | null }): number | null => (a.similar_door_minor ?? 0) > 0 ? atMost(a.similar_door_minor!, a.m.rules?.rise_above_similar_bps ?? 0) : null;
export const smartFor = (args: SmartArgs): SmartAnswer => smartPrice(smartInput(args));

/** The answer in the shape every reader of a price decision knows. `at`: the price it describes (tonight's step, else the target). */
function smartDecision(args: Omit<SmartArgs, "current_price_minor">, s: SmartAnswer, at: number | null = s.target_minor): PriceDecision {
  const { m } = args, { cost_minor: cost, floor_minor: min } = args.inputs;
  if (!s.corridor || at === null || cost === null) return { state: "blocked", blocked_reason: s.out === "no_cost" ? "missing_taager_cost" : s.out ?? "no_price_allowed", notes: [s.why] };
  const rate = args.deliveryRateBps ?? m.defaultDeliveryRateBps, inputs = { cost_minor: cost, floor_minor: min }, net = netPerDelivered(at, inputs, m, rate), exp = expectedPerOrder(profitDelivered(at, inputs, m), rate, m);
  const ref = marketReference(args.competitors, cost, m.shippingMinor), door = at + m.shippingMinor;
  return { state: "priced", price_minor: at, customer_total_minor: door, profit_delivered_minor: net, expected_profit_per_order_minor: exp,
    expected_profit_usd: Math.round(minorToUsd(exp, reported(m, orderRate(m))) * 100) / 100, margin_on_price_pct: pct(marginBps(net, at)),
    competitor_reference_minor: ref.median_minor, competitor_cheapest_minor: ref.cheapest_minor, competitor_cheapest_retailer: ref.cheapest_retailer, competitor_basis: ref.basis, competitor_count: ref.count, competitors_ignored: ref.ignored,
    positioning: ref.cheapest_minor === null ? "unknown" : door < ref.cheapest_minor ? "cheaper" : door <= (ref.median_minor ?? ref.cheapest_minor) * 1.03 ? "matched" : "dearer",
    conversion_factor: Math.round(conversionFactor(door, ref.cheapest_minor) * 100) / 100, delivery_rate_bps: rate, needs_owner_review: false, band_exception: null, headroom_minor: 0, below_band_option: null, price_blocks_sales: false,
    taager_position: min === null ? "unknown" : at < min ? "below_minimum" : args.inputs.max_minor && at > args.inputs.max_minor ? "above_maximum" : "within", taager_minimum_minor: min,
    smart: { role: s.role, ...(s.weak ? { weak: s.weak } : {}), low_minor: s.corridor.low_minor, high_minor: s.corridor.high_minor, target_minor: s.target_minor! }, notes: [s.why] };
}

/**
 * One product's night under smart pricing: at most 5%, and one thing at a time (its price waits when its role changes tonight,
 * unless the price is outside the corridor). "pause" = no price is allowed: the product leaves the store.
 */
function smartReprice(args: RepriceArgs): Reprice {
  const input = smartInput(args), s = smartPrice(input), now = args.current_price_minor, next = s.next_minor;
  if (!s.corridor || next === null) return { action: "pause", reason: s.out ? SMART_OUT[s.out] : s.why, decision: smartDecision(args, s) };
  const outside = !allowed(input, now), tonight = oneChange({ outside, role_before: args.role_before === undefined ? s.role : args.role_before, role: s.role, price_moves: next !== now });
  if (tonight === "role" && !args.align) return { action: "keep", reason: "Its role changes tonight; the price waits for another night.", decision: smartDecision(args, s, now) };
  if (next === now) return { action: "keep", reason: s.why, decision: smartDecision(args, s, now) };
  return { action: "change", reason: s.why + (args.align ? " " + (next === s.target_minor ? "The store's first alignment." : "The store's first alignment: the rest climbs at most 5% a night.") : next === s.target_minor ? "" : " One step of at most 5% tonight.") + (s.rests ? " It rests until its price is back inside the limits." : ""),
    new_price_minor: next, forced: true, decision: smartDecision(args, s, next) };
}
