// A price per piece and a saving, as a shopper may read them (owner, 28 Dec 2026: a 3-piece offer in Iraq showed
// "41,166.700" dinars a piece). A division almost never lands on money that exists, so:
//   - per piece: rounded UP to money people pay with (half a riyal or dirham, 1 pound; 0.100 rial in Oman; 250 dinars in Iraq), and
//     marked "about" when it was rounded: never a cheaper figure than the truth;
//   - a saving is one shown price less another, rounded DOWN to whole dinars in Iraq, where nothing smaller exists.
// Pure integers in minor units, no words and no I/O. The one place that divides a price: do not divide one anywhere else.
import type { Market } from "../brain/markets.ts";

const STEP: Readonly<Record<Market, bigint>> = { sa: 50n, ae: 50n, om: 100n, eg: 100n, iq: 250_000n };
const SAVING_STEP: Readonly<Record<Market, bigint>> = { sa: 1n, ae: 1n, om: 1n, eg: 1n, iq: 1_000n };
export type PerPiece = { minor: bigint; /** False: rounded up, so the figure reads "about". */ exact: boolean };
export function perPiece(totalMinor: bigint | number | string, quantity: number, market: Market): PerPiece {
  const total = BigInt(totalMinor), q = BigInt(Math.max(1, Math.floor(quantity) || 1)), step = STEP[market];
  // Rounded up once, straight to the step.
  const minor = ((total + q * step - 1n) / (q * step)) * step;
  return { minor, exact: minor * q === total };
}
/** What a deal saves, never more than the truth and never a coin that does not exist. */
export function savingShown(savingMinor: bigint | number | string, market: Market): bigint {
  const v = BigInt(savingMinor), step = SAVING_STEP[market];
  return v <= 0n ? 0n : (v / step) * step;
}
