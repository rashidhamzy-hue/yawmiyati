// Supplier data that cannot be right (3 Dec 2026: a plastic sink rack arrived with a Taager cost of 980 SAR).
// Taager parks blocked or withdrawn products at placeholder figures (cost 980-1000 against a 1000 minimum, "Product not
// compatible with our policy"), and a few rows carry quantity prices that cost MORE per piece than singles.
// Such a product is kept out of builds (selection.ts) and reported by the store check when it is already on the store
// (SQL: supplier_data_issues, same thresholds). Pure, no I/O.
export const SANITY = {
  /** Cost this many times the median cost of similar products (same section in a build; same Taager category in the
   *  database, or the whole market when the category has fewer than 8 products). */
  farTimes: 8, farMinPeers: 8,
  /** Taager's own minimum price leaves something, but less than this share of itself, above cost (980 against 1000):
   *  a placeholder. A minimum EQUAL to cost is Taager's "no minimum profit" convention and is priced from shop research. */
  minRoomBps: 300,
  /** A quantity price whose cost per piece is more than this above the single cost (1-2% is rounding, left alone). */
  tierOverBps: 500,
} as const;
export type SanityIssue = "minimum_under_cost" | "no_room_at_minimum" | "tier_dearer_than_singles" | "cost_far_from_similar";
export type SanityInput = { cost_minor: number | null; floor_minor: number | null; tiers?: { quantity: number; cost_minor: number }[] | null };

export function supplierSanity(o: SanityInput, peerMedianCostMinor: number | null = null, peers = 0): SanityIssue[] {
  const out: SanityIssue[] = [];
  const { cost_minor: cost, floor_minor: floor } = o;
  if (cost === null || cost <= 0) return out;
  if (floor !== null && floor < cost) out.push("minimum_under_cost");
  else if (floor !== null && floor > cost && (floor - cost) * 10000 < SANITY.minRoomBps * floor) out.push("no_room_at_minimum");
  if ((o.tiers ?? []).some((t) => t.quantity >= 2 && t.cost_minor * 10000 > t.quantity * cost * (10000 + SANITY.tierOverBps))) out.push("tier_dearer_than_singles");
  if (peerMedianCostMinor !== null && peerMedianCostMinor > 0 && peers >= SANITY.farMinPeers && cost > SANITY.farTimes * peerMedianCostMinor) out.push("cost_far_from_similar");
  return out;
}
/** Median of the costs given (null when there are none). */
export function medianCost(costs: number[]): number | null {
  const s = costs.filter((c) => c > 0).sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2)) : null;
}
/**
 * The cost to count for N pieces of one product until G1 proves Taager's quantity prices: the full unit cost of every
 * piece, or Taager's own cost for N when that is HIGHER (a dearer tier was treated as noise and ignored, which made
 * the "full cost" figure the optimistic one on those products).
 */
export const worstQuantityCost = (unitCost: number, quantity: number, tiers: readonly { quantity: number; cost_minor: number }[] | null | undefined): number =>
  Math.max(unitCost * quantity, (tiers ?? []).find((t) => t.quantity === quantity)?.cost_minor ?? 0);
