// Taager economics (published policy, 26 Nov 2026; owner pricing decision 27 Nov 2026):
// - Customer pays our product price + Taager's delivery fee (SA 28 SAR, AE 19 AED, OM 3 OMR, EG 95-105 EGP, IQ 7,000 IQD).
// - Delivered order: we earn price - Taager cost. Saudi: 15% of profit ADDED above Taager's minimum price is deducted as VAT.
// - Taager's minimum and maximum selling prices are reference points, NOT limits (owner, 27 Nov 2026):
//   the brain prices from our cost, the margin and what other shops charge. The only hard rule is never a loss.
//   Whether Taager accepts an order below its minimum or above its maximum is unproven until the first test order (G1),
//   so such prices are marked on the decision.
// - Refused order: no profit; Egypt charges the merchant 5 EGP, others nothing published.
// - Free delivery (our choice) means we absorb the delivery fee from profit.
// All money is integer minor units. No price is proposed without Taager's cost.
import { deliveredOn } from "../pricing/switch.ts";
import { minorToUsd, usdToMinor, worstDeliveryFee, type MarketFacts } from "./markets.ts";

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
/** Research is refreshed after 14 days; the price audit calls evidence stale two days after that. */
export const RESEARCH_STALE_DAYS = 16;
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
export const TAAGER_SELLER_HOSTS = ["souqwaffar.com"];
export const isTaagerSeller = (r: { url?: string | null; source?: string | null }): boolean => {
  if (r.source === RESELLER_SOURCE) return true;
  const host = storeOf(r.url ?? "").split("/")[0];
  return TAAGER_SELLER_HOSTS.some((h) => host === h || host.endsWith("." + h));
};
/**
 * The rows a price may be compared with today (one rule for re-pricing and the price audit): every row except those
 * of Taager sellers (read by SKU, or found by web research). Until 14 Dec 2026 fresh Souq Waffar prices counted.
 */
export function usableEvidence<T extends DatedEvidence>(rows: T[], _now: number): T[] {
  return rows.filter((r) => !isTaagerSeller(r));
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
// as a share of the selling price. Normal band 15-50%. Hard floor: US$2 per delivered order on every listing.
// Outside the band only with a written reason the owner sees in /admin.
export const MARGIN_BAND = { minBps: 1500, maxBps: 5000, floorUsd: 3 } as const; // owner, 7 Dec 2026: no product earns under US$3 per delivered order (Saudi: US$5)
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
export const floorUsd = (m: MarketFacts): number => m.marginFloorUsd ?? MARGIN_BAND.floorUsd;
export const floorMinor = (m: MarketFacts): number => usdToMinor(floorUsd(m), m);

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
  state: "priced" | "blocked";
  blocked_reason?: string;
  price_minor?: number;
  customer_total_minor?: number;
  /** Profit per delivered order after cost, VAT and the expected cost of undelivered orders (and the fee when delivery is included). */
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
  /** The price carries the delivery fee: the cost left room, and it is spent on free delivery instead of a lower price. */
  delivery_included?: boolean;
  /** Room left above the band's top after landing under the cheapest shop: spent on quantity offers, sets and free delivery. */
  headroom_minor?: number;
  /** A cheaper price that would beat the cheapest shop but sits under the 15% band: the owner may choose it as a traffic product. */
  below_band_option?: PriceOption | null;
  /** Over the market rule: more than 1.30 x the cheapest identical item, both delivered. */
  price_blocks_sales?: boolean;
  /** Lifted to Taager's minimum although that is over 15% above the usual shop: sellable, but no reason to move a live price. */
  lifted_above_market?: boolean;
  quantity_offers?: QuantityOffer[];
  /** Where the price sits against Taager's own minimum / maximum (reference only; unproven with Taager until G1). */
  taager_position?: "below_minimum" | "within" | "above_maximum" | "unknown";
  taager_minimum_minor?: number | null;
  notes: string[];
};

type Row = { price: number; net: number; bps: number };
const pct = (bps: number) => Math.round(bps / 10) / 10;

/**
 * One product's price inside the margin band.
 * - With shops to compare: the highest in-band price whose door total (price + delivery fee) is just under the
 *   cheapest credible shop's. If the cost leaves room above the band's top, the room is spent on delivery included
 *   (same door-total rule, margin counted after we pay the fee) rather than on a lower headline price.
 * - Our lowest in-band price above the shops: priced there, marked, and the under-band price is offered as an option.
 * - No shop found: Taager's default selling price, moved into the band.
 * - A cheap item whose US$2 floor needs more than 50%: the lowest price that earns the floor, with the reason written.
 */
export function decidePrice(args: {
  inputs: { cost_minor: number | null; floor_minor: number | null; suggested_minor: number | null; max_minor?: number | null };
  competitors: CompetitorEvidence[];
  m: MarketFacts;
  deliveryRateBps?: number | null;
}): PriceDecision {
  const { m } = args;
  const notes: string[] = [];
  const { cost_minor, floor_minor, suggested_minor } = args.inputs;
  const max_minor = args.inputs.max_minor ?? null;
  if (cost_minor === null || cost_minor <= 0) return { state: "blocked", blocked_reason: "missing_taager_cost", notes };
  const rate = args.deliveryRateBps ?? m.defaultDeliveryRateBps;
  const inputs = { cost_minor, floor_minor };
  const floor = floorMinor(m);
  const ref = marketReference(args.competitors, cost_minor, m.shippingMinor);
  // The most a shopper may pay us at the door; null when no identical item is on sale elsewhere.
  const marketLimit = ref.basis === "exact" ? Math.floor(ref.cheapest_delivered_minor! * MARKET_BLOCK_ABOVE_CHEAPEST) : null;
  let liftedAboveMarket = false;
  const anchor = Math.max(floor_minor ?? 0, suggested_minor ?? 0);
  if (ref.basis === "none" && anchor <= cost_minor) return { state: "blocked", blocked_reason: "needs_market_research", notes: ["Taager's minimum profit is 0 and no other shop was found: price unknown."] };

  const top = Math.max(cost_minor * 3 + floor * 3 + m.shippingMinor * 2, Math.round((ref.cheapest_minor ?? 0) * 1.3), anchor);
  const rows = (freeDelivery: boolean): Row[] => pricePoints(cost_minor + 1, top, m).map((price) => {
    const net = netPerDelivered(price, inputs, m, rate, freeDelivery);
    return { price, net, bps: marginBps(net, price) };
  });
  const earning = rows(false).filter((r) => r.net >= floor);
  if (!earning.length) return { state: "blocked", blocked_reason: "no_profitable_price", notes };
  const inBand = earning.filter((r) => r.bps >= MARGIN_BAND.minBps && r.bps <= MARGIN_BAND.maxBps);

  let pick: Row;
  let exception: BandException | null = null;
  let deliveryIncluded = false;
  let headroom = 0;
  let belowOption: PriceOption | null = null;
  const targetTotal = ref.cheapest_minor === null ? null : Math.floor(ref.cheapest_minor * UNDERCUT);
  if (!inBand.length) {
    // Margin rises with price, so an empty band means the floor itself needs more than 50%.
    pick = earning[0];
    exception = { kind: "above_band", reason: `Low-cost item: earning the US$${floorUsd(m)} floor per delivered order needs a ${pct(pick.bps)}% margin, above the 50% band.` };
  } else if (targetTotal === null) {
    pick = [...inBand].reverse().find((r) => r.price <= anchor) ?? inBand[0];
    notes.push(pick.price === anchor ? "No competing retailer found: priced at Taager's default selling price." : "No competing retailer found: Taager's default selling price moved into the 15-50% band.");
  } else {
    const under = inBand.filter((r) => r.price + m.shippingMinor <= targetTotal);
    if (under.length) {
      pick = under[under.length - 1];
      if (pick === inBand[inBand.length - 1]) {
        headroom = Math.max(0, targetTotal - m.shippingMinor - pick.price);
        // Room above the band's top: spend it on delivery included when that earns more and stays in the band.
        const withFee = rows(true).filter((r) => r.net >= floor && r.bps >= MARGIN_BAND.minBps && r.bps <= MARGIN_BAND.maxBps && r.price <= targetTotal && r.price > pick.price);
        const best = withFee[withFee.length - 1];
        if (headroom > 0 && best && best.net > pick.net) {
          pick = best; deliveryIncluded = true;
          notes.push("Taager's cost leaves room: spent on delivery included instead of a lower price. Approve the delivery-included offer with the product.");
        } else if (headroom > 0) notes.push("Taager's cost leaves room above the band: use it for a quantity offer, a set or free delivery.");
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
        reason: `Beating ${ref.cheapest_retailer ?? "the cheapest shop"} needs a ${pct(alt.bps)}% margin, under the 15% band. Choose it only as a deliberate traffic product.` };
    }
  }
  // Only similar items were found (not the product itself): they may warn that a price is too dear, never lift it above
  // what we charge with no shop at all. 6 Dec 2026, Oman: one rotating drum slicer on Noon at 19.07 OMR priced a hand
  // grater whose Taager minimum is 7.5 OMR at 18.9, while two other similar slicers sold for 1.2 and 2.5 OMR.
  if (ref.basis === "similar" && inBand.length) {
    const plain = [...inBand].reverse().find((r) => r.price <= anchor) ?? inBand[0];
    if (pick.price > plain.price) {
      pick = plain; deliveryIncluded = false; headroom = 0;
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
      pick = lifted; deliveryIncluded = false; headroom = 0; belowOption = null;
      notes.push("The cheapest shop is under Taager's minimum price: priced at Taager's minimum, still inside the market rule.");
    }
  } else if (hasMax && pick.price > max_minor!) {
    const lowered = [...pool].reverse().find((r) => r.price <= max_minor! && (floor_minor === null || r.price >= floor_minor));
    if (lowered) { pick = lowered; deliveryIncluded = false; headroom = 0; notes.push("Lowered to Taager's maximum selling price."); }
  }
  // Still dearer at the door than the cheapest exact seller, and the price cannot go lower (Taager's minimum, the
  // floor or the band holds it): include delivery when that wins. Session 8, 3 Dec 2026: 120 of 139 Saudi prices sit
  // at Taager's minimum while the cheapest reseller's listed price IS its door total (it pays delivery itself), so the
  // 28 SAR fee on top was the whole gap. The product price stays at or above Taager's minimum; the fee comes out of
  // our profit, which must still keep the floor and the band. With the fee on top the same door total would need a
  // product price under Taager's minimum, which is not ours to choose.
  if (!deliveryIncluded && targetTotal !== null && pick.price + m.shippingMinor > targetTotal && inBand.length) {
    const included = rows(true).filter((r) => r.net >= floor && r.bps >= MARGIN_BAND.minBps && r.bps <= MARGIN_BAND.maxBps
      && r.price <= targetTotal && r.price >= inBand[0].price && (floor_minor === null || r.price >= floor_minor) && (!hasMax || r.price <= max_minor!));
    const best = included[included.length - 1];
    if (best) {
      pick = best; deliveryIncluded = true; headroom = 0; belowOption = null;
      notes.push("Delivery included: the price cannot go lower (Taager's minimum, the floor or the band), and with the fee inside the price the door total beats the cheapest shop. Approve the delivery-included offer with the product.");
    }
  }
  const doorTotal = pick.price + (deliveryIncluded ? 0 : m.shippingMinor);
  const positioning = ref.cheapest_minor === null ? "unknown" : doorTotal < ref.cheapest_minor ? "cheaper" : doorTotal <= (ref.median_minor ?? ref.cheapest_minor) * 1.03 ? "matched" : "dearer";
  const blocksSales = marketLimit !== null && doorTotal > marketLimit;
  const taager_position = floor_minor === null ? "unknown" : pick.price < floor_minor ? "below_minimum" : max_minor !== null && max_minor > 0 && pick.price > max_minor ? "above_maximum" : "within";
  if (taager_position === "below_minimum") notes.push("Priced below Taager's minimum to match the market; confirm Taager accepts it with the first test order.");
  if (taager_position === "above_maximum") notes.push("Priced above Taager's maximum; confirm Taager accepts it with the first test order.");
  if (positioning === "dearer") notes.push("Door total is above the cheapest shop even at the lowest in-band price; demand will be weaker.");
  if (blocksSales) notes.push("Price blocks sales: more than 30% above the cheapest identical item, both delivered.");
  if (exception) notes.push(exception.reason);
  const exp = expectedPerOrder(profitDelivered(pick.price, inputs, m, deliveryIncluded), rate, m);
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
    delivery_included: deliveryIncluded, headroom_minor: headroom, below_band_option: belowOption, price_blocks_sales: blocksSales,
    ...(liftedAboveMarket ? { lifted_above_market: true } : {}), taager_position, taager_minimum_minor: floor_minor,
    quantity_offers: deliveryIncluded ? [] : quantityOffers(pick.price, inputs, m), notes,
  };
}

export type Reprice = { action: "keep" | "change" | "pause"; reason: string; new_price_minor?: number; new_delivery_included?: boolean; decision: PriceDecision;
  /** The current price breaks a hard rule (Taager's limits or the 15-50% band): it moves even when no shop price is known. */
  forced?: boolean };
/**
 * A product published without a shop price whose margin left the band (session 13b, 11 Dec 2026: two Egypt fans sat
 * at 50.1% and 50.7% every night, because a product with no shop evidence was never re-priced). The answer is the
 * price point NEAREST to the current price that is inside the band, earns the floor and respects Taager's limits:
 * a small step back into the band, not a jump to Taager's default price. Null when no such point exists.
 */
export function nearestInBand(args: { cost_minor: number; floor_minor: number | null; max_minor?: number | null; current_price_minor: number; delivery_included: boolean; m: MarketFacts; deliveryRateBps: number }): number | null {
  const { m } = args, floor = floorMinor(m), max = args.max_minor ?? null;
  const ok = pricePoints(args.cost_minor + 1, Math.max(args.current_price_minor * 2, args.cost_minor * 4), m).filter((p) => {
    if (args.floor_minor !== null && p < args.floor_minor) return false;
    if (max !== null && max > 0 && p > max) return false;
    const net = netPerDelivered(p, { cost_minor: args.cost_minor, floor_minor: args.floor_minor }, m, args.deliveryRateBps, args.delivery_included), bps = marginBps(net, p);
    return net >= floor && bps >= MARGIN_BAND.minBps && bps <= MARGIN_BAND.maxBps;
  });
  if (!ok.length) return null;
  return ok.reduce((best, p) => (Math.abs(p - args.current_price_minor) < Math.abs(best - args.current_price_minor) ? p : best), ok[0]);
}
/** The widest margins any product may have (CLAUDE.md, Money). Featured products keep the narrower MARGIN_BAND. */
export const MARGIN_LIMITS = { minBps: 500, maxBps: 7000 } as const;
/**
 * The lowest price point that earns the profit floor inside Taager's minimum and maximum (owner, 25 Dec 2026, rules 7 and 8):
 * the price of a product that is dearer than the market or has no profit at Taager's minimum. Null when even Taager's maximum
 * cannot earn the floor.
 */
export function lowestEarning(args: { cost_minor: number; floor_minor: number | null; max_minor?: number | null; delivery_included?: boolean; m: MarketFacts; deliveryRateBps?: number }): number | null {
  const { m } = args, floor = floorMinor(m), max = args.max_minor && args.max_minor > 0 ? args.max_minor : null, min = Math.max(args.floor_minor ?? 0, args.cost_minor + 1);
  const points = [...pricePoints(min, max ?? min * 3 + floor * 4, m), ...(max ? [max] : [])].filter((p) => p >= min && (max === null || p <= max)).sort((a, b) => a - b);
  for (const p of points) {
    const net = netPerDelivered(p, { cost_minor: args.cost_minor, floor_minor: args.floor_minor }, m, args.deliveryRateBps ?? m.defaultDeliveryRateBps, !!args.delivery_included);
    if (net >= floor && marginBps(net, p) >= MARGIN_LIMITS.minBps) return p;
  }
  return null;
}
/** A nightly re-price also knows whether the owner approved this price (`pricing.owner_price`, set by brain_owner_prices). */
type RepriceArgs = Parameters<typeof decidePrice>[0] & { current_price_minor: number; current_delivery_included?: boolean; exception_approved?: boolean; not_featured?: boolean ; owner_price?: boolean };
/**
 * Two settings the rules never undo (owner, 26 Dec 2026):
 *   - a price the owner approved stays, with its delivery setting, while it earns the floor inside Taager's limits, whatever
 *     shops charge. Once it does not, the ordinary rules apply;
 *   - in a store whose prices all include delivery (pricing/switch.ts) a product's own delivery setting stays as it is. The
 *     rule's figure is turned into the same total at the door under the setting the product has.
 */
export function reprice(args: RepriceArgs): Reprice {
  const { m } = args, { cost_minor: cost, floor_minor: min } = args.inputs, max = args.inputs.max_minor && args.inputs.max_minor > 0 ? args.inputs.max_minor : null;
  const included = !!args.current_delivery_included, now = args.current_price_minor;
  const earns = (price: number) => cost !== null && cost > 0 && price >= (min ?? 0) && (max === null || price <= max)
    && netPerDelivered(price, { cost_minor: cost, floor_minor: min }, m, args.deliveryRateBps ?? m.defaultDeliveryRateBps, included) >= floorMinor(m);
  if (args.owner_price && earns(now)) return { action: "keep", reason: "The owner approved this price.", decision: decidePrice(args) };
  const r = repriceByRules(args);
  if (!deliveredOn(m.code) || r.new_price_minor === undefined || !!r.new_delivery_included === included) return r;
  const price = r.new_price_minor + (included ? m.shippingMinor : -m.shippingMinor);
  if (r.action === "change" && (!earns(price) || (!r.forced && Math.abs(price - now) / now < 0.04)))
    return { action: "keep", reason: "Still right under the store's delivery setting.", decision: r.decision };
  return { ...r, new_price_minor: price, new_delivery_included: included, decision: { ...r.decision, price_minor: price, delivery_included: included } };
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
  const net = netPerDelivered(args.current_price_minor, { cost_minor: cost, floor_minor: args.inputs.floor_minor }, m, rate, !!args.current_delivery_included);
  const usd = (v: number) => "US$" + (Math.round(minorToUsd(v, m) * 100) / 100).toFixed(2);
  const next = decision.state === "priced" ? { new_price_minor: decision.price_minor, new_delivery_included: !!decision.delivery_included } : {};
  // A product that is not featured (owner, 25 Dec 2026) is sold at the lowest price that earns the floor, whatever shops
  // charge: it moves only when its price breaks the floor or one of Taager's own limits, never towards a shop's price.
  if (args.not_featured) {
    const lo = args.inputs.floor_minor, hi = args.inputs.max_minor && args.inputs.max_minor > 0 ? args.inputs.max_minor : null, now = args.current_price_minor;
    if (net >= floorMinor(m) && (lo === null || now >= lo) && (hi === null || now <= hi))
      return { action: "keep", reason: `Not featured: ${usd(net)} per delivered order at the price set for it.`, decision };
    const low = lowestEarning({ cost_minor: cost, floor_minor: lo, max_minor: hi, delivery_included: !!args.current_delivery_included, m, deliveryRateBps: rate });
    if (low === null) return { action: "pause", reason: "Even Taager's maximum price no longer earns the profit floor.", decision };
    return { action: "change", reason: "Not featured: moved to the lowest price that earns the profit floor inside Taager's limits.", new_price_minor: low, new_delivery_included: !!args.current_delivery_included, forced: true,
      decision: { ...decision, state: "priced", price_minor: low, delivery_included: !!args.current_delivery_included, customer_total_minor: low + (args.current_delivery_included ? 0 : m.shippingMinor) } };
  }
  if (net < floorMinor(m)) return { action: "pause", reason: `This price now earns ${usd(net)} per delivered order, under the US$${floorUsd(m)} floor.`, ...next, decision };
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
      const near = nearestInBand({ cost_minor: cost, floor_minor: args.inputs.floor_minor, max_minor: max, current_price_minor: args.current_price_minor, delivery_included: !!args.current_delivery_included, m, deliveryRateBps: rate });
      if (near !== null && near !== args.current_price_minor) {
        const total = near + (args.current_delivery_included ? 0 : m.shippingMinor);
        return { action: "change", reason: `Margin is now ${pct(bps)}%, outside the 15-50% band; no shop price is known, so the price moves to the nearest one inside the band.`,
          new_price_minor: near, new_delivery_included: !!args.current_delivery_included, forced: true,
          decision: { ...decision, price_minor: near, delivery_included: !!args.current_delivery_included, customer_total_minor: total, notes: [...decision.notes, "No shop price known: nearest price inside the 15-50% band."] } };
      }
    }
    return { action: "change", reason: `Margin is now ${pct(bps)}%, outside the 15-50% band.`, ...next, decision, forced: true };
  }
  // Dearer at the door than the cheapest exact seller while the rule has a price that is not: move, however small the
  // step (the 4% rule below is against flicker, not a licence to stay above a seller we can beat).
  const curDoor = args.current_price_minor + (args.current_delivery_included ? 0 : m.shippingMinor);
  if (decision.competitor_basis === "exact" && decision.competitor_cheapest_minor != null && curDoor > decision.competitor_cheapest_minor
    && decision.customer_total_minor! < decision.competitor_cheapest_minor && decision.customer_total_minor! < curDoor)
    return { action: "change", reason: `${decision.competitor_cheapest_retailer ?? "A shop"} sells the same product for less at the door: a lower price fits the rules.`, ...next, decision };
  const moved = Math.abs(decision.price_minor! - args.current_price_minor) / args.current_price_minor;
  if (moved >= 0.04 || !!decision.delivery_included !== !!args.current_delivery_included) return { action: "change", reason: decision.price_minor! < args.current_price_minor ? "Shops got cheaper or Taager's cost fell: a lower price now fits." : "Taager's cost or shop prices rose: a higher price now fits.", ...next, decision };
  return { action: "keep", reason: `Still right: ${pct(bps)}% margin, ${usd(net)} per delivered order.`, decision };
}

export type QuantityOffer = { quantity: number; price_minor: number; saving_minor: number; profit_delivered_minor: number };

/**
 * "2 for X" / "3 for X" offers built from our own single price at FULL unit cost. Taager's own quantity prices are
 * real (taager-economics.ts reads them and reports both figures); this function is the full-cost baseline. Each offer is a rounded price about 10% (2 pieces) or 15% (3 pieces)
 * under buying singly, and must earn at least as much as one single sale while counting the FULL unit cost
 * for every piece, so it stays profitable whatever Taager charges for multi-piece orders. One delivery fee,
 * which comes out of our profit when the price holds delivery (`deliveryIncluded`).
 */
export function quantityOffers(price: number, inp: ProfitInputs, m: MarketFacts, deliveryIncluded = false): QuantityOffer[] {
  const single = profitDelivered(price, inp, m, deliveryIncluded);
  if (single <= 0) return [];
  const out: QuantityOffer[] = [];
  for (const [q, off] of [[2, 0.10], [3, 0.15]] as const) {
    const target = Math.floor(q * price * (1 - off));
    const scaled = { cost_minor: inp.cost_minor * q, floor_minor: inp.floor_minor === null ? null : inp.floor_minor * q };
    const points = pricePoints(scaled.cost_minor + 1, target, m);
    if (!points.length) continue;
    const x = Math.max(...points);
    const profit = profitDelivered(x, scaled, m, deliveryIncluded);
    if (x >= q * price || profit < single) continue;
    out.push({ quantity: q, price_minor: x, saving_minor: q * price - x, profit_delivered_minor: profit });
  }
  return out;
}

/**
 * Free-delivery threshold proposal: the smallest shopper-friendly basket value where
 * absorbing the delivery fee still leaves at least the median single-item profit.
 */
export function freeDeliveryThreshold(selected: { price_minor: number; profit_delivered_minor: number }[], m: MarketFacts) {
  if (selected.length < 5) return null;
  const margins = selected.map((s) => s.profit_delivered_minor / s.price_minor).sort((a, b) => a - b);
  const prices = selected.map((s) => s.price_minor).sort((a, b) => a - b);
  const medMargin = margins[Math.floor(margins.length / 2)];
  const medPrice = prices[Math.floor(prices.length / 2)];
  const medProfit = medPrice * medMargin;
  if (medMargin <= 0) return null;
  // basket * margin - shipping >= medProfit  =>  basket >= (medProfit + shipping) / margin
  const raw = Math.max((medProfit + m.shippingMinor) / medMargin, medPrice * 1.5);
  const unit = 10 ** m.minorDigits;
  const step = m.currency === "IQD" ? 5000 * unit : m.currency === "OMR" ? unit : m.currency === "EGP" ? 50 * unit : 50 * unit;
  const threshold = Math.ceil(raw / step) * step;
  return {
    threshold_minor: threshold,
    median_margin_pct: Math.round(medMargin * 1000) / 10,
    median_price_minor: medPrice,
    reasoning: `A basket of ${threshold / unit} ${m.currency} at the median margin (${Math.round(medMargin * 100)}%) still earns about one typical item's profit after we pay the ${m.shippingMinor / unit} ${m.currency} delivery fee.`,
  };
}
