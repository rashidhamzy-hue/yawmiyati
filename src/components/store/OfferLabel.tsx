import type {MarketCode} from "@/lib/store/markets";
import type {PublicListing} from "@/lib/store/public-catalog";
import {shopCopy} from "@/lib/store/shop-copy";

/**
 * The one label of an offer, the same on every card of the store (owner, 1 Jan 2027). Four kinds, each with its colour and its
 * one sentence: a price for several pieces «×2» (gold), a product with what completes it «+» (emerald), a ready set «طقم»
 * (raspberry), today's price «اليوم» (rose). A card carries one label at most; what the product IS (a set) comes before what
 * its price is today. The sentence is read to a screen reader in place of the sign.
 */
export type OfferKind="quantity"|"pair"|"set"|"today";
const LOOK:Record<OfferKind,string>={quantity:"ym-chip-gold",pair:"ym-chip-emerald",set:"ym-chip-ink",today:"ym-chip-rose"};
export const offerKindOf=(item:Pick<PublicListing,"kind"|"sale"|"offer">):OfferKind|null=>item.kind==="bundle"?"set":item.sale?"today":item.offer?"quantity":null;
export function offerLine(market:MarketCode,kind:OfferKind):string{const c=shopCopy(market);return kind==="quantity"?c.lineQuantity:kind==="pair"?c.linePair:kind==="set"?c.lineSet:c.lineToday;}
export function offerSign(market:MarketCode,kind:OfferKind,pieces=2):string{const c=shopCopy(market);return kind==="quantity"?c.labelQuantity(pieces):kind==="pair"?c.labelPair:kind==="set"?c.labelSet:c.labelToday;}
export function OfferLabel({market,kind,pieces,className=""}:{market:MarketCode;kind:OfferKind;/** Quantity: from how many pieces. */pieces?:number;className?:string}){
 // The hidden sentence is positioned: the label is its frame, or a right-to-left page grows sideways inside a scrolling row.
 return <span className={"ym-chip ym-label shadow-soft "+LOOK[kind]+" "+(/(^| )absolute( |$)/.test(className)?"":"relative ")+className} data-offer-label={kind}><bdi aria-hidden="true" className={kind==="pair"?"text-lg leading-none":undefined}>{offerSign(market,kind,pieces)}</bdi><span className="sr-only">{offerLine(market,kind)}</span></span>;
}
