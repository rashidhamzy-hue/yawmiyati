import {Check,Truck} from "lucide-react";
import {useEffect,useRef} from "react";
import {markets,type MarketCode} from "@/lib/store/markets";
import {formatPrice} from "@/lib/store/public-catalog";
import {timeLeft,type FreeDeliveryState} from "@/lib/store/free-delivery";
import {shopCopy} from "@/lib/store/shop-copy";
import {track} from "@/lib/analytics/analytics";
import {useStoreOffers} from "@/lib/store/store-offers";

// Light pieces only (no cart code): safe to import from the product page and tiles.
/** Progress toward the owner-approved free-delivery basket. Renders nothing unless a rule is approved and safe right now. */
/** `preview`: the state includes a choice she has not added yet (product page), so the words say "with this choice" and nothing is recorded as reached. */
export function FreeDeliveryBar({market,state,where,preview=false}:{market:MarketCode;state:FreeDeliveryState;where:"cart"|"product";preview?:boolean}){
 const copy=shopCopy(market),reached=useRef(false);
 useEffect(()=>{
  if(preview||(!state.offered&&!state.free))return;
  if(state.free&&!reached.current){reached.current=true;track("free_delivery_reached",{market,where,why:state.why??"",eligible_minor:state.eligible.toString()});}
  if(!state.free)reached.current=false;
 },[state.free,state.offered,state.why,state.eligible,market,where,preview]);
 if(!state.offered&&!state.free)return null;
 // Not free and nothing left to add: an unavailable line blocks the order (the cart says so). No figure to state.
 if(!state.free&&state.left<=0n)return null;
 return <div className="rounded-xl bg-gold-soft px-3.5 py-3 text-gold-foreground" data-free-delivery={state.free?"reached":"progress"} data-left-minor={state.left.toString()}>
  <p className={"flex items-center gap-2 text-sm font-semibold "+(state.free?"text-success":"")}>{state.free?<Check className="h-4 w-4 flex-none" aria-hidden="true"/>:<Truck className="h-4 w-4 flex-none" aria-hidden="true"/>}{state.free?(preview?copy.freeDeliveryWithChoice:copy.freeDeliveryReached):(preview?copy.freeDeliveryLeftWithChoice:copy.freeDeliveryLeft)(formatPrice(state.left,market))}</p>
  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-card" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.progress} aria-label={copy.freeDeliveryReached}><div className={"h-full rounded-full transition-all duration-500 "+(state.free?"bg-success":"bg-gold")} style={{width:state.progress+"%"}}/></div>
  {state.partial&&!state.free&&<p className="mt-2 text-xs text-muted-foreground">{copy.freeDeliveryPartial}</p>}
 </div>;
}

const dateLabel=(iso:string,market:MarketCode)=>{try{return new Intl.DateTimeFormat(markets[market].numberLocale,{day:"numeric",month:"long",timeZone:"UTC"}).format(new Date(iso));}catch{return iso.slice(0,10);}};
/** "Offer until <date>" with a countdown from the offer's real end date. No end date, no line. */
export function OfferUntil({market,endsAt,compact=false,priceOnly=false}:{market:MarketCode;endsAt:string;compact?:boolean;priceOnly?:boolean}){
 const copy=shopCopy(market),left=timeLeft(endsAt);
 if(!left)return null;
 // priceOnly: the saving cannot be shown (no usual price may be quoted yet), so the line names the price, not an offer.
 const label=priceOnly?(left.days<1?copy.priceToday:copy.priceUntil(dateLabel(endsAt,market))):copy.offerUntil(dateLabel(endsAt,market));
 if(compact)return <span className="ym-chip ym-chip-gold shadow-sm" data-offer-until="">{label}</span>;
 return <p className="text-sm font-semibold text-sale" data-offer-until="" data-price-only={priceOnly?"":undefined}>{label}{!priceOnly&&left.days<7&&<span className="ms-2 font-normal text-muted-foreground" suppressHydrationWarning>{copy.offerEndsIn(left.days,left.hours)}</span>}</p>;
}

/** Home: the approved free-delivery basket, said once under the service strip. The line's height is kept so nothing moves when it arrives. */
export function HomeFreeDelivery({market,align="center"}:{market:MarketCode;align?:"center"|"start"}){
 const copy=shopCopy(market),offers=useStoreOffers(market);
 return <p className={"min-h-6 text-xs font-semibold leading-6 "+(align==="start"?"text-start":"text-center")} data-home-free-delivery="">{offers.free_delivery&&<a href={"/"+market+"/offers"} className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline"><Truck className="h-3.5 w-3.5" aria-hidden="true"/>{copy.freeDeliveryFrom(formatPrice(offers.free_delivery.threshold_minor,market))}</a>}</p>;
}
/** The free-delivery line inside the home page's delivery card: its line is kept while the offers load, so the cards do not grow. */
export function FreeDeliveryShort({market}:{market:MarketCode}){
 const copy=shopCopy(market),offers=useStoreOffers(market);
 return <span className="block min-h-4 text-[11px] font-semibold leading-4 text-primary sm:text-xs" data-home-free-delivery="">{offers.free_delivery?copy.freeFromShort(formatPrice(offers.free_delivery.threshold_minor,market)):"\u00a0"}</span>;
}
