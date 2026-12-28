import type {MarketCode} from "./markets";
import {formatPrice} from "./public-catalog";
import {shopCopy} from "./shop-copy";
import {perPiece,savingShown} from "../../../supabase/functions/_shared/pricing/per-piece";
/**
 * A price per piece and a saving, as written for a shopper (pricing/per-piece.ts holds the arithmetic). Every place that
 * shows either goes through this file: src/test/piece-price.test.ts reads the source and fails on a second way.
 */
export const formatPerPiece=(total:bigint|number|string,quantity:number,market:MarketCode):string=>{const p=perPiece(total,quantity,market),copy=shopCopy(market);return copy.unitEach((p.exact?"":copy.about+" ")+formatPrice(p.minor,market));};
export const formatSaving=(saving:bigint|number|string,market:MarketCode):string=>formatPrice(savingShown(saving,market),market);
