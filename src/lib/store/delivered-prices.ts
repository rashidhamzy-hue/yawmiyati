import type {MarketCode} from "./markets";
import {formatPrice,type PublicListing} from "./public-catalog";
import {basePrice,deliveredTotals,feeShown} from "../../../supabase/functions/_shared/pricing/delivered";
import {deliveredOn} from "../../../supabase/functions/_shared/pricing/switch";
/**
 * Prices with delivery inside («شامل التوصيل»), behind the owner's switch per store (pricing/switch.ts, all off;
 * docs/handoff/PRICING-V2.md). Two rules for the whole storefront:
 *   - the readers (public-catalog, store-offers, daily-offers) turn every product price into its BASE price once, so the
 *     cart, the deals and the sets are worked out exactly as before;
 *   - a price a shopper sees goes through `shownMinor` / `formatShown`, which adds the store's delivery fee.
 * With the switch off all of this changes nothing.
 */
export {deliveredOn,basePrice,deliveredTotals};
export const shownMinor=(market:MarketCode,base:bigint|number|string):bigint=>BigInt(base)+BigInt(feeShown(market));
export const formatShown=(base:bigint|number|string,market:MarketCode):string=>formatPrice(shownMinor(market,base),market);
const MARKET_OF:Readonly<Record<string,MarketCode>>={SAR:"sa",AED:"ae",OMR:"om",EGP:"eg",IQD:"iq"};
/** The price a listing's card shows, in minor units: what sorting, price filters, feeds and structured data use. */
export const listingShown=(row:Pick<PublicListing,"price_minor"|"currency">):bigint=>{const m=MARKET_OF[row.currency];return m?shownMinor(m,row.price_minor):BigInt(row.price_minor);};
