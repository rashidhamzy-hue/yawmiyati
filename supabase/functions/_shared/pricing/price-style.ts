// The price styles of the five stores. Pure, integer minor units, shared by the pricing rules, the offers and their simulations.
import type { PriceMarket } from "./switch.ts";

/** A market's price style (owner, 26 Dec 2026): the endings a price may have inside each `period`, in minor units, smallest first. */
const STYLE: Record<PriceMarket, { period: number; endings: readonly number[] }> = {
  sa: { period: 1_000, endings: [900] }, //        99, 109, 119, 129 …
  ae: { period: 1_000, endings: [900] }, //        99, 109, 119, 129 …
  eg: { period: 1_000, endings: [900] }, //        289, 299, 309 …
  om: { period: 1_000, endings: [500, 900] }, //   5.500, 5.900, 6.500 …
  iq: { period: 500_000, endings: [0] }, //        32,000, 32,500 …
};
/** The first price of the market's style that is not under `minor`, however far it is. */
export function styleFrom(market: PriceMarket, minor: number): number {
  const { period, endings } = STYLE[market], from = Math.floor(minor / period) * period;
  for (const start of [from, from + period]) for (const e of endings) if (start + e >= minor && start + e > 0) return start + e;
  throw Error("no_price_style");
}
/** The next price of the style above / the last one under `minor` (null when there is none). */
export const styleAbove = (market: PriceMarket, minor: number): number => styleFrom(market, minor + 1);
export function styleBelow(market: PriceMarket, minor: number): number | null {
  const { period, endings } = STYLE[market], from = Math.floor(minor / period) * period;
  for (const start of [from, from - period]) for (const e of [...endings].reverse()) if (start + e < minor && start + e > 0) return start + e;
  return null;
}
