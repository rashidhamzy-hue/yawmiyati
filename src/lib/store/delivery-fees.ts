import type {MarketCode} from "./markets";
import {orderRegionsFor,regionFor,type OrderRegion} from "../../../supabase/functions/_shared/order/regions";
/**
 * Delivery fee the shopper pays per order, in minor units: the same amounts the service pages state
 * (customer-service-copy.ts). Egypt depends on the governorate, so the order form asks for it first.
 * Display only: the order itself is priced by the server when order submission is switched on (G3).
 */
export const flatDeliveryFee:Record<Exclude<MarketCode,"eg">,number>={sa:2800,ae:1900,om:3000,iq:7000000};
/** Every store's order names one of the supplier's regions (its WooCommerce "state", read from the supplier's
 * plugin on 8 Dec 2026): the shopper picks a label, the order carries the value. Egypt's governorate also sets the fee. */
export type {OrderRegion} from "../../../supabase/functions/_shared/order/regions";
export const orderRegions=(market:MarketCode):readonly OrderRegion[]=>orderRegionsFor(market);
export const egyptDestinations:readonly string[]=orderRegionsFor("eg").map(r=>r.value);
/** Fee in minor units, or null when it cannot be known yet (Egypt before a governorate is chosen). */
export function deliveryFee(market:MarketCode,destination?:string|null):number|null{
 if(market!=="eg")return flatDeliveryFee[market];
 return regionFor("eg",destination)?.fee_minor??null;
}
