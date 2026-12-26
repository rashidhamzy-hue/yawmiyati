// The one offer system (owner, 26 Dec 2026; docs/handoff/OFFERS-SYSTEM.md). Every surface reads its fee, its free-delivery
// amount and its discount limits from here: the strip, the product, the set, the cart, the order sent to Taager, the
// feeds, the Pixel, the ad tool, the nightly step and the database (migration 20261230100000 holds the same figures;
// src/test/offer-system.test.ts compares them). Offer types that exist: the quantity ladder (2 and 3 pieces), sets,
// daily price cuts, and one free-delivery amount per store. Nothing else.
import { deliveredOn, type PriceMarket } from "./switch.ts";

/** The store's delivery fee per order, in minor units: one per store (Egypt: its dearest, so no order is ever charged less than it costs). */
export const DELIVERY_FEE: Record<PriceMarket, number> = { sa: 2800, ae: 1900, om: 3000, eg: 10500, iq: 7000000 };

/**
 * Every price and every discount keeps at least this share of what the shopper pays, at the full cost of every piece.
 * It is what makes ONE free-delivery amount safe for every product: an order of X earns at least 15% of X.
 */
export const ORDER_MIN_MARGIN_BPS = 1500;
/**
 * Free delivery from this order value; every product counts. The lowest value where 15% of the order still pays the
 * delivery fee, the store's profit floor and Egypt's cost of refused orders, rounded up to the market's price style.
 *   sa (28 + 18.75) / 15% = 311.7 · ae (19 + 11.02) / 15% = 200.1 · om (3 + 1.154) / 15% = 27.7
 *   eg (105 + 144 + 2.7) / 15% = 1,678 · iq (7,000 + 3,930) / 15% = 72,867
 * The live amount is the store's approved offer. The nightly step raises it above this one while a product on sale earns
 * under 15%, and names that product to the owner.
 */
export const FREE_DELIVERY_FROM: Record<PriceMarket, number> = { sa: 31900, ae: 20900, om: 27900, eg: 167900, iq: 73000000 };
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
