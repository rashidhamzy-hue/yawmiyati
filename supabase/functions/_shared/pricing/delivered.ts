// Delivery-included prices (owner, 26 Dec 2026). Pure, integer minor units, shared by the storefront and the order server.
//
//   shown price  = the product price + the store's delivery fee, rounded UP to the market's price style, by at most 3%
//   base price   = shown price - that fee: what the order charges for the product itself
//   order total  = base prices + ONE delivery fee = shown prices - the fee of every product after the first
//
// So the total and the profit are the ones of today's model (product prices + one fee) at the base price, which is never
// under the product's own price. Every calculation keeps working on base prices; only what is SHOWN adds the fee.
// `basePrice` of a base price is the same base price, so a row that passes the reader twice is not raised twice.
import { deliveredOn, type PriceMarket } from "./switch.ts";

/** The fee inside a shown price. Egypt's depends on the governorate, so it is the dearest one; the cart takes the difference off. */
export const FEE_IN_PRICE: Record<PriceMarket, number> = { sa: 2800, ae: 1900, om: 3000, eg: 10500, iq: 7000000 };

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
function styleFrom(market: PriceMarket, minor: number): number {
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

/** `included`: the product's own price already holds delivery (an approved "delivery included" product). */
export function deliveredPrice(market: PriceMarket, price: number, included = false): number {
  return roundUp(market, price + (included ? 0 : FEE_IN_PRICE[market]));
}
/** What the order charges for the product (or for a quantity deal, or a set). With the switch off: the price itself. */
export function basePrice(market: PriceMarket, price: number, included = false, on = deliveredOn(market)): number {
  return on ? deliveredPrice(market, price, included) - (included ? 0 : FEE_IN_PRICE[market]) : price;
}
/** The price as the store shows it: the released price itself while the switch is off. */
export const shownPrice = (market: PriceMarket, price: number, included = false): number =>
  Number.isSafeInteger(price) && price > 0 && deliveredOn(market) ? deliveredPrice(market, price, included) : price;
/** The delivery fee a shown price carries on top of its base: 0 with the switch off. */
export const feeShown = (market: PriceMarket, included = false, on = deliveredOn(market)): number => (on && !included ? FEE_IN_PRICE[market] : 0);

export type DeliveredLine = { base_minor: number; included: boolean };
export type DeliveredTotals = {
  /** What the lines show, added up. */
  shown_minor: number;
  /** «التوصيل مرة واحدة: −X»: the fee of every product after the first (of all of them when delivery is free). */
  once_minor: number;
  /** Egypt: the governorate's fee is under the one inside the prices, so the difference comes off too. */
  region_minor: number;
  total_minor: number;
};
/** `fee`: this order's delivery fee; null while Egypt's governorate is not chosen (the dearest one is assumed). */
export function deliveredTotals(market: PriceMarket, lines: readonly DeliveredLine[], fee: number | null, free: boolean): DeliveredTotals {
  const inside = FEE_IN_PRICE[market], carrying = lines.filter((l) => !l.included).length;
  const base = lines.reduce((s, l) => s + l.base_minor, 0), shown = base + carrying * inside;
  const pays = !free && carrying > 0;
  const once = inside * (pays ? carrying - 1 : carrying), region = pays ? inside - (fee ?? inside) : 0;
  return { shown_minor: shown, once_minor: once, region_minor: region, total_minor: shown - once - region };
}
