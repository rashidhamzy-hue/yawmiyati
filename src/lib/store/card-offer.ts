import type {PublicListing} from "./public-catalog";
import type {QuantityOffer} from "./shop-cart";
/**
 * CARD AND PRODUCT PAGE MUST AGREE (owner, 2 Jan 2027). On that day a card said «قطعتان بـ 179 ر.س» and the product's page offered
 * no quantity at all: the rules had just withdrawn that price, the product page already held the new answer (a page is never older
 * than the list beside it) and the list was still an older copy (public-edge.server.ts keeps a list up to its STALE_MS when the
 * database is slow). The stored answers themselves agreed in all five stores.
 *
 * So a card states a price for several pieces only from its own row's `from` (never from the bare yes/no `offer`), the link carries
 * the number of pieces (`#q=2`), and the product page, which is the newer of the two, is the judge: `chosenPieces` answers what that
 * link may choose on this page, and `offerGone` that the card's offer is no longer held: the page then says so once, in one calm
 * sentence, and shows one piece at the price that holds now.
 */
export type QuantityRow=PublicListing&{from:NonNullable<PublicListing["from"]>};
export const isQuantityOffer=(row:PublicListing):row is QuantityRow=>row.kind!=="bundle"&&!!row.from;
/** Does the product's page hold exactly the offer a card of this row states? */
export function pageHolds(row:Pick<PublicListing,"from">,offers:readonly QuantityOffer[]):boolean{
 return !row.from||offers.some(o=>o.quantity===row.from!.quantity&&String(o.price_minor)===String(row.from!.price_minor));
}
/** `#q=N` of a card's link (after the hash: the product page keeps one address, and a search engine never meets a second one): the number of pieces it asks for, or null when the address carries none (or nonsense). */
export function askedPieces(hash:string):number|null{
 const q=new URLSearchParams(hash.replace(/^[#?]/,"")).get("q"),n=q&&/^\d{1,2}$/.test(q)?Number(q):null;
 return n&&n>=2&&n<=10?n:null;
}
/** What the link may choose on this page: the asked number when the page holds a price for it, else one piece. */
export const chosenPieces=(asked:number|null,offers:readonly QuantityOffer[],unitMinor:bigint):number=>asked&&offers.some(o=>o.quantity===asked&&BigInt(o.price_minor)<unitMinor*BigInt(asked))?asked:1;
/** The card promised a price for several pieces and the page no longer holds it. */
export const offerGone=(asked:number|null,offers:readonly QuantityOffer[],unitMinor:bigint):boolean=>asked!==null&&chosenPieces(asked,offers,unitMinor)===1;
