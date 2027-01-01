import type {MarketCode} from "@/lib/store/markets";
import {shopCopy} from "@/lib/store/shop-copy";
import {placedPicture} from "@/lib/store/picture-places";
import {PlacePicture} from "./PlacePicture";
const ROAD=["received","confirmed","preparing","on-the-way","delivered"] as const;
/** The road of an order that was just placed: five drawings with a word each, the first one lit. They are asked for with the page, never when they come near the screen (1 Jan 2027: blank on a page that could already be read). No time is promised. Drawn only once all five pictures are there. */
export function OrderRoad({market}:{market:MarketCode}){
 if(!ROAD.every(s=>placedPicture(`status-${s}`)))return null;
 const words=shopCopy(market).orderRoad;
 return <ol className="mt-3 grid grid-cols-5 gap-1 text-center" data-order-road="">{ROAD.map((s,i)=><li key={s} className="min-w-0" aria-current={i===0?"step":undefined}>
  <PlacePicture id={`status-${s}`} sizes="56px" soon className={"mx-auto h-12 w-12 object-contain sm:h-14 sm:w-14 "+(i?"opacity-70":"")}/>
  <span className={"mt-1 block text-xs leading-4 "+(i?"text-muted-foreground":"font-bold")}>{words[s]}</span>
 </li>)}</ol>;
}
