// How Taager charges the shopper for delivery, per store; set after the test order (docs/handoff/G1-RUN-SHEET-UAE.md).
export type PriceMarket = "sa" | "ae" | "om" | "eg" | "iq";

/**
 *   "order_total"          (a) Taager collects our order's total; our delivery line is part of it.
 *   "taager_adds"          (b) Taager ignores our delivery line and adds its own fee on top of the products.
 *   "taager_free_shipping" (b) with Taager's free-shipping setting on: Taager adds nothing, so delivery rides in the line prices.
 */
export type TaagerDelivery = "order_total" | "taager_adds" | "taager_free_shipping";
export const TAAGER_DELIVERY: Record<PriceMarket, TaagerDelivery> = { sa: "order_total", ae: "order_total", om: "order_total", eg: "order_total", iq: "order_total" };
