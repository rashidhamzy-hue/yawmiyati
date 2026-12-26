// The owner's pricing switch (decided 26 Dec 2026): one per store, all OFF. docs/handoff/PRICING-V2.md says what must be
// true before a store is switched on. The storefront and the order server read this same file; the server's copy is the
// one of its last deploy, so a store is on only when both have been deployed (until then an order answers "price changed").
export type PriceMarket = "sa" | "ae" | "om" | "eg" | "iq";

/** true: every price of the store is shown with delivery inside («شامل التوصيل»), and delivery is charged once per order. */
export const DELIVERED_PRICING: Record<PriceMarket, boolean> = { sa: false, ae: false, om: false, eg: false, iq: false };

/**
 * How Taager charges the shopper for delivery, chosen by the test order (docs/handoff/G1-RUN-SHEET-UAE.md):
 *   "order_total"          (a) Taager collects our order's total; our delivery line is part of it.
 *   "taager_adds"          (b) Taager ignores our delivery line and adds its own fee on top of the products.
 *   "taager_free_shipping" (b) with Taager's free-shipping setting on: Taager adds nothing, so delivery rides in the line prices.
 */
export type TaagerDelivery = "order_total" | "taager_adds" | "taager_free_shipping";
export const TAAGER_DELIVERY: Record<PriceMarket, TaagerDelivery> = { sa: "order_total", ae: "order_total", om: "order_total", eg: "order_total", iq: "order_total" };

/**
 * Is the store on? Never while Taager adds its own fee: the call and the courier would name a product price and a
 * delivery fee for a price we showed as "delivery included".
 */
export const deliveredOn = (market: PriceMarket): boolean => DELIVERED_PRICING[market] && TAAGER_DELIVERY[market] !== "taager_adds";
