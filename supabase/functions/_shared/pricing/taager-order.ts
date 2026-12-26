// What the order sent to Taager carries, in both versions (owner, 26 Dec 2026, part 6). The shopper's total is the same
// in every version: the products at their base prices plus one delivery fee.
//   "order_total"          (a) lines at base prices, our delivery line on the order. Taager collects the order's total.
//   "taager_adds"          (b) lines at base prices, NO delivery line. Taager adds its own fee; the door total is ours only
//                          while Taager's fee equals ours, and the call names product price and delivery apart.
//   "taager_free_shipping" (b) with Taager's free-shipping setting: no delivery line; the first line carries delivery inside
//                          its price, every later one does not (the cart's «التوصيل مرة واحدة»).
import type { TaagerDelivery } from "./switch.ts";
export type TaagerLines<T> = { items: T[]; delivery_minor: number; collected_minor: number };
export function taagerOrder<T extends { total_minor: number }>(mode: TaagerDelivery, items: readonly T[], delivery: number): TaagerLines<T> {
  const lines = items.map((i, n) => (mode === "taager_free_shipping" && n === 0 ? { ...i, total_minor: i.total_minor + delivery } : { ...i }));
  const line = mode === "order_total" ? delivery : 0;
  return { items: lines, delivery_minor: line, collected_minor: lines.reduce((s, i) => s + i.total_minor, 0) + line };
}
