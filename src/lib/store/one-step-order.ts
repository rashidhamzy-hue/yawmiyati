import type {MarketCode} from "./markets";

/**
 * THE SWITCH for the one-step order (docs/handoff/ONE-STEP-ORDER.md), one per store. On, and while the store takes orders: the product page holds
 * the order form and an advertisement's visitor orders without a cart; the thank-you page says what happens next; a
 * delivered order can be rated. Off, or while ordering is closed or paused: the product page is exactly
 * as before and none of the new code is downloaded (the server knows it when it draws the page: takes-orders.ts).
 * On in Saudi Arabia and the UAE since 30 December 2026 (owner), before ordering opens there.
 * The cart and the order page stay in both cases. The owner decides; nothing else in the code decides it.
 */
export const ONE_STEP_ORDER:Readonly<Record<MarketCode,boolean>>={sa:true,ae:true,om:false,eg:false,iq:false};
export const oneStepOn=(market:MarketCode):boolean=>ONE_STEP_ORDER[market];
