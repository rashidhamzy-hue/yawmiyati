// The quantity ladder (owner, 26 Dec 2026): 1, 2 and 3 pieces on every featured product, each cheaper per piece, every
// step earning the profit floor. Pure: the caller gives the figures, so no supplier figure is written here.
//
// A step's price is a SHOWN price in the market's style (delivery inside), so all three steps read alike; what is stored
// is its base price. «بدلًا من» compares with buying the same pieces singly in ONE order (delivery counted once), never
// with a former price. A step that cannot keep every rule is left out, with its reason.
import { FEE_IN_PRICE, basePrice, styleAbove, styleBelow } from "./delivered.ts";
import type { PriceMarket } from "./switch.ts";

export const LADDER = [{ quantity: 2, off: 0.10 }, { quantity: 3, off: 0.15 }] as const;
/** A saving under 5% reads as no deal; over 25% gives too much away (the limits the standing offers already keep). */
export const LADDER_MIN_SAVING_BPS = 500, LADDER_MAX_SAVING_BPS = 2500;
export type LadderInput = {
  market: PriceMarket;
  /** One piece today (minor units, without delivery unless `included`). */
  price_minor: number; included?: boolean;
  featured: boolean;
  /** Taager charges more per piece for several, or the owner named it: single pieces only. */
  singles_only?: boolean;
  /** Taager sells its own pack of this many pieces: that pack is the step. */
  packs?: readonly number[];
  /** The lowest price allowed for this many pieces (null: not allowed at all). */
  minimum: (quantity: number) => number | null;
  /** Profit of a delivered order of this many pieces at this price, at the full cost of every piece. */
  profit: (quantity: number, price_minor: number) => number;
  floor_minor: number;
};
export type LadderStep = { quantity: number; price_minor: number; shown_minor: number; singles_shown_minor: number; saving_minor: number };
export type LadderReason = "not_featured" | "singles_only" | "single_under_floor" | "own_pack" | "no_minimum" | "no_price_fits";
export type Ladder = { steps: LadderStep[]; missing: { quantity: number; reason: LadderReason }[] };

export function quantityLadder(a: LadderInput): Ladder {
  const included = a.included === true, fee = included ? 0 : FEE_IN_PRICE[a.market], single = basePrice(a.market, a.price_minor, included, true);
  const none = (reason: LadderReason): Ladder => ({ steps: [], missing: LADDER.map((l) => ({ quantity: l.quantity, reason })) });
  if (!a.featured) return none("not_featured");
  if (a.singles_only) return none("singles_only");
  const one = a.profit(1, single);
  if (one < a.floor_minor) return none("single_under_floor");
  const steps: LadderStep[] = [], missing: Ladder["missing"] = [];
  let last = { quantity: 1, price: single };
  for (const { quantity, off } of LADDER) {
    if (a.packs?.includes(quantity)) { missing.push({ quantity, reason: "own_pack" }); continue; }
    const min = a.minimum(quantity);
    if (min === null) { missing.push({ quantity, reason: "no_minimum" }); continue; }
    // Savings are measured on today's own price too, so a rounded-up single price never makes a saving look bigger than it is.
    const singles = quantity * single, top = Math.floor((quantity * a.price_minor * (10000 - LADDER_MIN_SAVING_BPS)) / 10000);
    const bottom = Math.max(min, Math.ceil((singles * (10000 - LADDER_MAX_SAVING_BPS)) / 10000), last.price + 1);
    // The database's rule beside a smaller deal: 3 pieces are at least 3% under "the pair and one more single".
    const beside = last.quantity === 1 ? Infinity : Math.floor((Math.floor(quantity / last.quantity) * last.price + (quantity % last.quantity) * a.price_minor) * 0.97);
    const fits = (p: number) => p <= top && p <= beside && p >= bottom && p * last.quantity < last.price * quantity
      && a.profit(quantity, p) >= Math.max(a.floor_minor, one);
    // Every price of the style inside the limits; the one nearest to the usual 10% / 15% off wins, the dearer on a tie.
    const target = singles * (1 - off);
    let best: number | null = null;
    for (let shown: number | null = styleAbove(a.market, singles + fee); shown !== null && shown - fee >= bottom; shown = styleBelow(a.market, shown)) {
      const p = shown - fee;
      if (fits(p) && (best === null || Math.abs(p - target) < Math.abs(best - target))) best = p;
    }
    if (best === null) { missing.push({ quantity, reason: "no_price_fits" }); continue; }
    steps.push({ quantity, price_minor: best, shown_minor: best + fee, singles_shown_minor: singles + fee, saving_minor: singles - best });
    last = { quantity, price: best };
  }
  return { steps, missing };
}
