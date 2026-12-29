// The one offer system (owner, 26 Dec 2026; docs/handoff/OFFERS-SYSTEM.md). Every surface reads its fee, its free-delivery
// amount and its discount limits from here: the strip, the product, the set, the cart, the order sent to Taager, the
// feeds, the Pixel, the ad tool, the nightly step and the database (migration 20261230100000 holds the same figures;
// src/test/offer-system.test.ts compares them). Offer types that exist: the quantity ladder (2 and 3 pieces), sets,
// daily price cuts, and one free-delivery amount per store. Nothing else: no coupons, timers, urgency, ratings or invented savings.
// Which products get a quantity price is decided by product type: pricing/quantity-type.ts.
import { deliveredOn, type PriceMarket } from "./switch.ts";

/** The store's delivery fee per order, in minor units: one per store (Egypt: its dearest, so no order is ever charged less than it costs). */
export const DELIVERY_FEE: Record<PriceMarket, number> = { sa: 2800, ae: 1900, om: 3000, eg: 10500, iq: 7000000 };

/**
 * Free delivery from this order value; every product counts (owner, 26 Dec 2026, final). These five amounts are FIXED: no
 * step, migration or report ever raises one. What keeps them safe is the share below: a product, deal, set or daily price
 * that cannot keep it is re-priced or hidden, and the amount stays.
 */
export const FREE_DELIVERY_FROM: Record<PriceMarket, number> = { sa: 23900, ae: 15900, om: 24900, eg: 99900, iq: 59000000 };
/**
 * Every price, quantity deal, set and daily price keeps at least this share of what the shopper pays, after the full cost
 * of every piece, Saudi VAT and the cost of refused orders. 12.5% of each store's free-delivery amount is more than its
 * delivery fee (sa 29.87 > 28 · ae 19.87 > 19 · om 3.112 > 3 · eg 124.87 > 105 · iq 7,375 > 7,000), so no order that ships
 * free can lose money, whatever is in it. src/test/offer-system.test.tsx proves it for the five stores.
 */
export const ORDER_MIN_MARGIN_BPS = 1250;

/**
 * The two profit levels per delivered order, in US dollars (owner, 26 Dec 2026).
 *   normal    every product, unless the nightly step chose it for the flexible level.
 *   flexible  only to come closer to a known market price, or to list a product that would otherwise stay out; at most
 *             FLEXIBLE_MAX_SHARE_BPS of a store's shown products, chosen by the nightly step with the reason saved
 *             (`pricing.profit_level`), and never an ad candidate.
 * An order that ships free may earn less than its level (we pay the delivery), but the share above means it never loses.
 */
export type ProfitLevel = "normal" | "flexible";
export const PROFIT_LEVEL_USD: Record<ProfitLevel, Record<PriceMarket, number>> = {
  normal: { sa: 5, ae: 3, om: 3, eg: 3, iq: 3 },
  flexible: { sa: 3, ae: 2, om: 2, eg: 2, iq: 2 },
};
export const FLEXIBLE_MAX_SHARE_BPS = 2000;
export type FlexibleReason = "closer_to_market" | "listed_only_at_flexible";
/** A store whose prices include delivery has no free-delivery amount: the fee is counted once per order there. */
export const hasFreeDelivery = (market: PriceMarket, on = deliveredOn(market)): boolean => !on;

/** Savings a shopper is shown: under 5% reads as no deal, over 25% gives too much away. */
export const MIN_SAVING_BPS = 500, MAX_SAVING_BPS = 2500;
/** A daily offer is a real price cut: about 20% off, at least 15%; from 10% only where a store would show fewer than four. */
export const DAILY_SAVING = { target: 0.2, min: 0.15, fallback: 0.1 } as const;
/** A price is crossed out only when the product really was sold at it for the past 30 days. */
export const WAS_PRICE_DAYS = 30;

export type DeliveryCharge = { fee_minor: number; free: boolean };
/** What one order pays for delivery. `threshold`: the store's live free-delivery amount, null when there is none. */
export function deliveryCharge(market: PriceMarket, products: number, threshold: number | null): DeliveryCharge {
  const free = hasFreeDelivery(market) && threshold !== null && products > 0 && products >= threshold;
  return { fee_minor: free ? 0 : DELIVERY_FEE[market], free };
}
