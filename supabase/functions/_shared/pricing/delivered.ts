// Delivery-included prices (owner, 26 Dec 2026). Pure, integer minor units, shared by the storefront and the order server.
//
//   shown price  = the product price + the store's delivery fee, rounded UP to the market's price style, by at most 3%
//   base price   = shown price - that fee: what the order charges for the product itself
//   order total  = base prices + ONE delivery fee = shown prices - the fee of every product after the first
//
// So the total and the profit are the ones of today's model (product prices + one fee) at the base price, which is never
// under the product's own price. Every calculation keeps working on base prices; only what is SHOWN adds the fee.
// `basePrice` of a base price is the same base price, so a row that passes the reader twice is not raised twice.
import { DELIVERY_FEE } from "./offer-rules.ts";
import { deliveredOn, type PriceMarket } from "./switch.ts";

/** A market's price style (owner, 26 Dec 2026): the endings a price may have inside each `period`, in minor units, smallest first. */
const STYLE: Record<PriceMarket, { period: number; endings: readonly number[] }> = {
  sa: { period: 1_000, endings: [900] }, //        99, 109, 119, 129 …
  ae: { period: 1_000, endings: [900] }, //        99, 109, 119, 129 …
  eg: { period: 1_000, endings: [900] }, //        289, 299, 309 …
  om: { period: 1_000, endings: [500, 900] }, //   5.500, 5.900, 6.500 …
  iq: { period: 500_000, endings: [0] }, //        32,000, 32,500 …
};
/** Rounding never raises a price by more than this (owner, 26 Dec 2026). */
export const MAX_RAISE_BPS = 300;
/** The first price of the market's style that is not under `minor`, however far it is. */
export function styleFrom(market: PriceMarket, minor: number): number {
  const { period, endings } = STYLE[market], from = Math.floor(minor / period) * period;
  for (const start of [from, from + period]) for (const e of endings) if (start + e >= minor && start + e > 0) return start + e;
  throw Error("no_price_style");
}
/**
 * Up to the market's style, by at most 3%. When the next price of the style is further away, the exact amount stays: never a
 * step in between, so a rounded price that is read again is not raised again.
 */
export function roundUp(market: PriceMarket, minor: number): number {
  if (!Number.isSafeInteger(minor) || minor <= 0) throw Error("invalid_minor_amount");
  const styled = styleFrom(market, minor);
  return (styled - minor) * 10000 <= minor * MAX_RAISE_BPS ? styled : minor;
}
/** The next price of the style above / the last one under `minor` (null when there is none). */
export const styleAbove = (market: PriceMarket, minor: number): number => styleFrom(market, minor + 1);
export function styleBelow(market: PriceMarket, minor: number): number | null {
  const { period, endings } = STYLE[market], from = Math.floor(minor / period) * period;
  for (const start of [from, from - period]) for (const e of [...endings].reverse()) if (start + e < minor && start + e > 0) return start + e;
  return null;
}

/** A product price with the store's delivery fee inside, in the market's price style. */
export const deliveredPrice = (market: PriceMarket, price: number): number => roundUp(market, price + DELIVERY_FEE[market]);
/** What the order charges for the product (or for a quantity deal, or a set). With the switch off: the price itself. */
export const basePrice = (market: PriceMarket, price: number, on = deliveredOn(market)): number =>
  on ? deliveredPrice(market, price) - DELIVERY_FEE[market] : price;
/** The delivery fee a shown price carries on top of its base: 0 with the switch off. */
export const feeShown = (market: PriceMarket, on = deliveredOn(market)): number => (on ? DELIVERY_FEE[market] : 0);
/** The price as the store shows it: the released price itself while the switch is off. */
export const shownPrice = (market: PriceMarket, price: number): number =>
  Number.isSafeInteger(price) && price > 0 && deliveredOn(market) ? deliveredPrice(market, price) : price;

export type DeliveredTotals = {
  /** What the lines show, added up. */
  shown_minor: number;
  /** «التوصيل مرة واحدة: −X»: the fee of every line after the first. */
  once_minor: number;
  total_minor: number;
};
/** `bases`: the base price of every cart line. The total is always the base prices plus ONE fee. */
export function deliveredTotals(market: PriceMarket, bases: readonly number[]): DeliveredTotals {
  const fee = DELIVERY_FEE[market], base = bases.reduce((s, v) => s + v, 0);
  const shown = base + bases.length * fee, once = Math.max(0, bases.length - 1) * fee;
  return { shown_minor: shown, once_minor: once, total_minor: shown - once };
}
