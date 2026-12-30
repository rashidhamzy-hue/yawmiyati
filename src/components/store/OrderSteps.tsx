import type {MarketCode} from "@/lib/store/markets";
import {pageCopy} from "@/lib/store/page-copy";
import {STEP_PLACES,placedPicture} from "@/lib/store/picture-places";
import {PlacePicture} from "./PlacePicture";
/** The four steps of an order, each with its picture. The words are said elsewhere on the store already, so the row is drawn only once all four pictures are there. */
export function OrderSteps({market}:{market:MarketCode}){
 if(!STEP_PLACES.every(placedPicture))return null;
 const pc=pageCopy(market);
 return <section aria-labelledby="order-steps-title" data-order-how-to="" className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
  <h2 id="order-steps-title" className="ym-h3">{pc.orderStepsTitle}</h2>
  <ol className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">{pc.orderHowTo.map(([title,line],i)=><li key={title} className="ym-card overflow-hidden">
   <PlacePicture id={STEP_PLACES[i]!} sizes="(min-width: 1024px) 290px, 50vw" className="aspect-[4/3] w-full object-cover"/>
   <div className="p-3"><h3 className="text-sm font-bold">{i+1}. {title}</h3><p className="mt-0.5 text-xs leading-5 text-muted-foreground">{line}</p></div>
  </li>)}</ol>
 </section>;
}
