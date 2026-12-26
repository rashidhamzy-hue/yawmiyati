import type {MarketCode} from "./markets";
import {DELIVERY_FEE,deliveryCharge} from "../../../supabase/functions/_shared/pricing/offer-rules";
import {orderRegionsFor,type OrderRegion} from "../../../supabase/functions/_shared/order/regions";
/**
 * What an order pays for delivery, in minor units: ONE fee per store (owner, 26 Dec 2026; Egypt's dearest, 105 pounds,
 * everywhere), counted once per order, and nothing from the store's free-delivery amount up. The figures and the rule
 * are the order server's own (pricing/offer-rules.ts), so no page can state another.
 */
export const deliveryFee=(market:MarketCode):number=>DELIVERY_FEE[market];
export {deliveryCharge};
/** Every store's order names one of the supplier's regions (its WooCommerce "state", read from the supplier's
 * plugin on 8 Dec 2026): the shopper picks a label, the order carries the value. It never changes the fee. */
export type {OrderRegion} from "../../../supabase/functions/_shared/order/regions";
export const orderRegions=(market:MarketCode):readonly OrderRegion[]=>orderRegionsFor(market);
