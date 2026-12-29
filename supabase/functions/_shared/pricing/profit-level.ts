// Which products are priced at the flexible profit level (owner, 26 Dec 2026; the levels are in offer-rules.ts).
// The nightly price step asks the pricing rule twice for every product, once per level, and gives both answers here.
// Flexible is allowed for two reasons only, and for at most 20% of the store's shown products:
//   listed_only_at_flexible  the normal level would hide the product; the flexible level keeps it on sale.
//   closer_to_market         an identical item is cheaper at a real shop, and the flexible level's price is closer to it.
// The reason is saved with the price (`pricing.profit_level`), and such a product is never an ad candidate.
// Pure: no I/O, no supplier figure.
import { FLEXIBLE_MAX_SHARE_BPS, type FlexibleReason, type ProfitLevel } from "./offer-rules.ts";

export type LevelAnswer = { action: "keep" | "change" | "pause"; price_minor: number | null };
export type LevelCase = {
  id: string;
  /** The pricing rule's answer at each level; `price_minor` is the price the product would carry (null when hidden). */
  normal: LevelAnswer; flexible: LevelAnswer;
  /** The cheapest identical item's door total at a real shop, and our delivery fee; null when no such price is known. */
  market_door_minor: number | null; delivery_fee_minor: number;
  /** The owner approved this price: it is never moved to the flexible level by the night. */
  owner_price?: boolean;
};
export type FlexibleChoice = { id: string; reason: FlexibleReason };

/** Why this product may be priced at the flexible level, or null when it may not. */
export function flexibleReason(c: LevelCase): FlexibleReason | null {
  if (c.owner_price || c.flexible.action === "pause" || c.flexible.price_minor === null) return null;
  if (c.normal.action === "pause" || c.normal.price_minor === null) return "listed_only_at_flexible";
  const dearer = c.market_door_minor !== null && c.normal.price_minor + c.delivery_fee_minor > c.market_door_minor;
  return dearer && c.flexible.price_minor < c.normal.price_minor ? "closer_to_market" : null;
}

/** How many products of a store may be at the flexible level. */
export const flexibleCap = (shown: number): number => Math.floor((Math.max(0, shown) * FLEXIBLE_MAX_SHARE_BPS) / 10000);

/**
 * The night's choice. Products that would otherwise leave the store come first, then the ones whose price moves most
 * towards the market; ties go by id, so two nights with the same figures choose the same products.
 */
export function chooseFlexible(cases: readonly LevelCase[], shown: number): FlexibleChoice[] {
  const gain = (c: LevelCase) => (c.normal.price_minor && c.flexible.price_minor ? (c.normal.price_minor - c.flexible.price_minor) / c.normal.price_minor : 0);
  return cases.map((c) => ({ c, reason: flexibleReason(c) })).filter((x): x is { c: LevelCase; reason: FlexibleReason } => x.reason !== null)
    .sort((a, b) => Number(b.reason === "listed_only_at_flexible") - Number(a.reason === "listed_only_at_flexible") || gain(b.c) - gain(a.c) || a.c.id.localeCompare(b.c.id))
    .slice(0, flexibleCap(shown)).map((x) => ({ id: x.c.id, reason: x.reason }));
}

/** What is saved beside a price (`brain_listings.pricing.profit_level`). */
export type SavedLevel = { level: ProfitLevel; reason?: FlexibleReason };
export const savedLevel = (pricing: Record<string, unknown> | null | undefined): ProfitLevel => {
  const v = pricing?.profit_level;
  return v && typeof v === "object" && (v as SavedLevel).level === "flexible" ? "flexible" : "normal";
};
