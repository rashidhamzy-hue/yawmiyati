import {Check,Truck} from "lucide-react";
import {useEffect,useRef} from "react";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice} from "@/lib/store/public-catalog";
import type {FreeDeliveryState} from "@/lib/store/free-delivery";
import {deliveredOn} from "@/lib/store/delivered-prices";
import {deliveryCharge} from "@/lib/store/delivery-fees";
import {shopCopy} from "@/lib/store/shop-copy";
import {track} from "@/lib/analytics/analytics";
import {useStoreOffers} from "@/lib/store/store-offers";

// Light pieces only (no cart code): safe to import from the product page and tiles.
/** Progress toward the store's one free-delivery amount: every product counts. Renders nothing while the store has none. */
/** `preview`: the state includes a choice she has not added yet (product page), so the words say "with this choice" and nothing is recorded as reached. */
export function FreeDeliveryBar({market,state,where,preview=false}:{market:MarketCode;state:FreeDeliveryState;where:"cart"|"product";preview?:boolean}){
 const copy=shopCopy(market),reached=useRef(false);
 useEffect(()=>{
  if(preview||(!state.offered&&!state.free))return;
  if(state.free&&!reached.current){reached.current=true;track("free_delivery_reached",{market,where,total_minor:state.total.toString()});}
  if(!state.free)reached.current=false;
 },[state.free,state.offered,state.total,market,where,preview]);
 if(!state.offered&&!state.free)return null;
 // Not free and nothing left to add: an unavailable line blocks the order (the cart says so). No figure to state.
 if(!state.free&&state.left<=0n)return null;
 return <div className="rounded-card bg-gold-soft px-3.5 py-3 text-gold-foreground" data-free-delivery={state.free?"reached":"progress"} data-left-minor={state.left.toString()}>
  <p className={"flex items-center gap-2 text-sm font-semibold "+(state.free?"text-success":"")}>{state.free?<Check className="h-4 w-4 flex-none" aria-hidden="true"/>:<Truck className="h-4 w-4 flex-none" aria-hidden="true"/>}{state.free?(preview?copy.freeDeliveryWithChoice:copy.freeDeliveryReached):(preview?copy.freeDeliveryLeftWithChoice:copy.freeDeliveryLeft)(formatPrice(state.left,market))}</p>
  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-card" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.progress} aria-label={copy.freeDeliveryProgress}><div className={"h-full rounded-full transition-all duration-500 "+(state.free?"bg-success":"bg-gold")} style={{width:state.progress+"%"}}/></div>
 </div>;
}

/**
 * Delivery, right under the price, in one short line (owner, 26 Dec 2026, offers session): «التوصيل 28 ر.س · مجاني للطلبات
 * من 239 ر.س». When this alone (or the cart with it: `cartFree`) reaches the amount, a clear green «توصيل مجاني» mark instead.
 * `minor`: what the shopper would pay for the products. Where prices include delivery the price itself says «شامل
 * التوصيل», and this line is not drawn.
 */
export function PriceDelivery({market,minor,cartFree=false}:{market:MarketCode;minor:bigint|number|string;cartFree?:boolean}){
 const copy=shopCopy(market),offers=useStoreOffers(market);
 if(deliveredOn(market))return null;
 const threshold=offers.free_delivery?.threshold_minor??null,charge=deliveryCharge(market,Number(minor),threshold);
 if(cartFree||charge.free)return <p data-price-delivery={0}><span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-sm font-bold text-success"><Truck className="h-4 w-4" aria-hidden="true"/>{copy.deliveryFreeNow}</span></p>;
 return <p className="text-sm text-muted-foreground" data-price-delivery={charge.fee_minor}>{copy.deliveryLine(formatPrice(charge.fee_minor,market),threshold===null?null:formatPrice(threshold,market))}</p>;
}

/** The store's free-delivery amount, said once under the service facts. The line's height is kept so nothing moves when it arrives. */
export function HomeFreeDelivery({market,align="center"}:{market:MarketCode;align?:"center"|"start"}){
 const copy=shopCopy(market),offers=useStoreOffers(market);
 return <p className={"min-h-6 text-xs font-semibold leading-6 "+(align==="start"?"text-start":"text-center")} data-home-free-delivery="">{offers.free_delivery&&<a href={"/"+market+"/offers"} className="tap-area inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline"><Truck className="h-3.5 w-3.5" aria-hidden="true"/>{copy.freeDeliveryFrom(formatPrice(offers.free_delivery.threshold_minor,market))}</a>}</p>;
}
