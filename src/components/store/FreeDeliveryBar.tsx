import {Check,Truck} from "lucide-react";
import {useEffect,useRef} from "react";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice} from "@/lib/store/public-catalog";
import type {FreeDeliveryState} from "@/lib/store/free-delivery";
import {deliveryOf,deliverySentences,priceWords} from "@/lib/store/price-copy";
import {customerServiceCopy,freeSentence} from "@/lib/store/customer-service-copy";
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
  <p className={"flex items-center gap-2 text-sm font-semibold "+(state.free?"text-success":"")}>{state.free?<Check className="h-4 w-4 flex-none" aria-hidden="true"/>:<Truck className="h-4 w-4 flex-none" aria-hidden="true"/>}{state.free?(preview?priceWords.freeWithChoice:priceWords.free):(preview?priceWords.leftWithChoice:priceWords.left)(formatPrice(state.left,market))}</p>
  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-card" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.progress} aria-label={copy.freeDeliveryProgress}><div className={"h-full rounded-full transition-all duration-500 "+(state.free?"bg-success":"bg-gold")} style={{width:state.progress+"%"}}/></div>
 </div>;
}

/**
 * Delivery, right under the price (owner, 1 Jan 2027): what the fee is, that it is one for the whole order, and what is missing to
 * free delivery; or that delivery is free for this order. `minor`: what the shopper would pay for the products. `cart`: what her
 * cart makes of it: "free" with this product in it, "has" when it already holds something (the bar below then says what is missing,
 * counted with the cart: two different amounts never stand on one page).
 */
export function PriceDelivery({market,minor,cart="empty"}:{market:MarketCode;minor:bigint|number|string;cart?:"empty"|"has"|"free"}){
 const offers=useStoreOffers(market),threshold=offers.free_delivery?.threshold_minor??null,d=deliveryOf(market,minor,threshold);
 if(cart==="free"||d.free)return <p data-price-delivery={0}><span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-sm font-bold text-success"><Truck className="h-4 w-4" aria-hidden="true"/>{priceWords.free}</span></p>;
 const [fee,more]=deliverySentences(market,minor,threshold);
 return <p className="text-sm leading-6 text-muted-foreground" data-price-delivery={d.fee_minor}>{fee}{more&&cart==="empty"&&<span className="block font-medium text-foreground" data-add-more={d.left_minor??""}>{more}</span>}</p>;
}

/**
 * An answer as the page shows it: where it holds the store's fee sentence, the live free-delivery amount and what counts follow it. Any other text and a store without an amount: unchanged.
 */
export function useFeeAnswer(market:MarketCode):(text:string)=>string{
 const from=useStoreOffers(market).free_delivery?.threshold_minor??null,fee=customerServiceCopy[market].shipping;
 return text=>from===null||!text.includes(fee)?text:text.replace(fee,fee+" "+freeSentence(formatPrice(from,market)));
}
