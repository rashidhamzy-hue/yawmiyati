// The cart suggestion that closes the gap to free delivery (owner, 28 Dec 2026, smart pricing rule 5): of the products that
// bring the order to the store's fixed amount, the one that leaves the most profit for the WHOLE order, the delivery we then
// pay included. It runs on the server only: what goes out is the order of the ids, never a figure (docs/handoff/SMART-PRICING.md).
// Pure, integer minor units.
export type CloserPiece = { price_minor: number; /** What the piece leaves after its cost, before delivery and refused orders. */ profit_minor: number };
export type CloserPick = { id: string; order_profit_minor: number; total_minor: number };

/** Best first. `cart`: every line as it is charged now. A product that does not close the gap, or with which the order would lose, is left out. */
export function closeTheGap(a: { cart: readonly CloserPiece[]; candidates: readonly (CloserPiece & { id: string })[]; free_from_minor: number | null; fee_minor: number; undelivered_minor?: number }): CloserPick[] {
  const total = a.cart.reduce((n, l) => n + l.price_minor, 0), kept = a.cart.reduce((n, l) => n + l.profit_minor, 0);
  if (a.free_from_minor === null || !a.cart.length || total >= a.free_from_minor) return [];
  return a.candidates.filter((c) => c.price_minor > 0 && total + c.price_minor >= a.free_from_minor!)
    .map((c) => ({ id: c.id, total_minor: total + c.price_minor, order_profit_minor: kept + c.profit_minor - a.fee_minor - (a.undelivered_minor ?? 0) }))
    .filter((c) => c.order_profit_minor >= 0)
    // The same profit: the smaller amount to pay, then the id, so the answer never depends on the order of the list.
    .sort((x, y) => y.order_profit_minor - x.order_profit_minor || x.total_minor - y.total_minor || x.id.localeCompare(y.id));
}
