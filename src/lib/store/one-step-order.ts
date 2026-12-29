import type {MarketCode} from "./markets";

/**
 * THE SWITCH for the one-step order (docs/handoff/ONE-STEP-ORDER.md), one per store, all OFF. On: the product page holds
 * the order form and an advertisement's visitor orders without a cart; the thank-you page says what happens next; a
 * delivered order can be rated. Off: every page is exactly as before and none of the new code is downloaded.
 * The cart and the order page stay in both cases. The owner decides; nothing else in the code decides it.
 */
export const ONE_STEP_ORDER:Readonly<Record<MarketCode,boolean>>={sa:false,ae:false,om:false,eg:false,iq:false};
export const oneStepOn=(market:MarketCode):boolean=>ONE_STEP_ORDER[market];
