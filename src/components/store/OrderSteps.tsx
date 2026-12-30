import type {MarketCode} from "@/lib/store/markets";
import {pageCopy} from "@/lib/store/page-copy";
import {STEP_PLACES,placedPicture} from "@/lib/store/picture-places";
import {PlacePicture} from "./PlacePicture";
/** The four steps of an order, each with its picture. The words are said elsewhere on the store already, so the row is drawn only once all four pictures are there. */
export function OrderSteps({market}:{market:MarketCode}){
 if(!STEP_PLACES.every(placedPicture))return null;
 const pc=pageCopy(market);
 return <section aria-labelledby="order-steps-title" data-order-how-to="" data-home-part="" className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
  <h2 id="order-steps-title" className="ym-h2">{pc.orderStepsTitle}</h2>
  <ol className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">{pc.orderHowTo.map(([title,line],i)=><li key={title} className="relative flex min-w-0 flex-col items-center rounded-card bg-card px-2.5 pb-3 pt-3 text-center ring-1 ring-border">
   <span className="absolute start-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-emerald-soft text-xs font-bold text-success" aria-hidden="true">{i+1}</span>
   <PlacePicture id={STEP_PLACES[i]!} sizes="96px" className="h-20 w-20 object-contain sm:h-24 sm:w-24"/>
   <h3 className="mt-1.5 font-display text-sm font-bold leading-5 text-heading sm:text-base"><span className="sr-only">{i+1}. </span>{title}</h3><p className="mt-0.5 text-xs leading-5 text-muted-foreground">{line}</p>
  </li>)}</ol>
 </section>;
}
