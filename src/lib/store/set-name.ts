import type {MarketCode} from "./markets";
import type {PublicListing} from "./public-catalog";
import {shopCopy} from "./shop-copy";
import {shortName} from "./short-name";
/**
 * A ready set is an ordinary product in one box (owner, 2 Jan 2027): it is no offer and carries no label; its NAME says how many
 * pieces it holds, unless the name already counts them. Only what is shown changes: addresses, the page's title for a search engine
 * and structured data keep the stored title.
 */
const COUNTED=/[\d٠-٩]+\s*(?:قطع|قطعة|حبة|حبات)|قطعتين|قطعتان/;
type Named=Pick<PublicListing,"title"|"kind"|"pieces">;
export const titleWithPieces=(item:Named,market:MarketCode):string=>item.kind==="bundle"&&item.pieces&&!COUNTED.test(item.title)?shopCopy(market).withPieces(item.title,item.pieces):item.title;
/** The name on a card: short enough for two lines, and a set's count is never cut off. */
export const tileName=(item:Named,market:MarketCode):string=>{const short=shortName(item.title,7);return item.kind==="bundle"&&item.pieces&&!COUNTED.test(short)?shopCopy(market).withPieces(shortName(item.title,4),item.pieces):short;};
