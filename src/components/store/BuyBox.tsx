import {deliveredOn,shownMinor} from "@/lib/store/delivered-prices";
import {useEffect,useRef,useState} from "react";
import {Check,ShoppingBag} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice} from "@/lib/store/public-catalog";
import {addToCart,priceForQuantity,type QuantityOffer} from "@/lib/store/shop-cart";
import {shopCopy} from "@/lib/store/shop-copy";
import {track} from "@/lib/analytics/analytics";
import {fetchCheckoutState} from "@/lib/store/order-client";
import {fetchOwnerTestMode} from "@/lib/store/owner-session";
import {deliveryCharge} from "@/lib/store/delivery-fees";
import {useStoreOffers} from "@/lib/store/store-offers";

/** Price per piece of a deal, rounded UP to 100 minor units (1 riyal, 0.1 rial): never a cheaper figure than the truth, never 59.66. */
export const unitEach=(total:bigint,quantity:number)=>{const q=BigInt(Math.max(1,quantity)),each=(total+q-1n)/q;return (each+99n)/100n*100n;};
/** The per-piece figure is exact only when the deal total splits into whole units; otherwise it says «نحو» (1,359 for two is «نحو 680»). */
export const unitEachExact=(total:bigint,quantity:number)=>{const q=BigInt(Math.max(1,quantity));return total%q===0n&&(total/q)%100n===0n;};

export type BuyTarget={listing_id:string;slug:string;title:string;image:string|null;price_minor:string};
/**
 * Quantity choice (single price and the approved "N for X" offers), the order buttons, and the bar that
 * keeps the order button under her thumb on phones once the main button scrolls away.
 */
/**
 * What this choice costs at the door, stated before the order (25 Dec 2026): the store's one delivery fee and the total.
 * `threshold`: the store's live free-delivery amount; `cartFree`: the cart with this choice already reaches it.
 * `fee` null: delivery is inside the price (pricing/switch.ts), so there is one figure.
 */
export function doorTotal(market:MarketCode,total:bigint,threshold:number|null,cartFree=false):{fee:bigint|null;total:bigint}{
 if(deliveredOn(market))return {fee:null,total:shownMinor(market,total)};
 const fee=cartFree?0n:BigInt(deliveryCharge(market,Number(total),threshold).fee_minor);
 return {fee,total:total+fee};
}
export function BuyBox({market,target,offers,onQuantity,perUnit=1,deliveryFree=false}:{market:MarketCode;target:BuyTarget;offers:readonly QuantityOffer[];onQuantity?:(quantity:number)=>void;perUnit?:number;deliveryFree?:boolean}){
 const copy=shopCopy(market),unit=BigInt(target.price_minor),threshold=useStoreOffers(market).free_delivery?.threshold_minor??null;
 const real=offers.filter(o=>BigInt(o.price_minor)<unit*BigInt(o.quantity));
 const options=[1,...real.map(o=>o.quantity)].filter((q,i,a)=>a.indexOf(q)===i).sort((a,b)=>a-b).map(q=>({quantity:q,...priceForQuantity(unit,offers,q)})).filter(o=>o.quantity===1||o.saving>0n);
 // The bar is in the first HTML on phones: the order button is under the thumb from the first screen, and steps aside only while the main buttons are on screen.
 const [quantity,setQuantity]=useState(1),[added,setAdded]=useState(false),[pinned,setPinned]=useState(true),[closed,setClosed]=useState(false);
 const anchor=useRef<HTMLDivElement>(null),canOrder=useRef(false);
 useEffect(()=>{let live=true;void Promise.all([fetchCheckoutState(market),fetchOwnerTestMode(market)]).then(([on,owner])=>{if(live){canOrder.current=on||owner;setClosed(!(on||owner));}});return()=>{live=false;};},[market]);
 const chosen=options.find(o=>o.quantity===quantity)??options[0]!;
 // "Best value" is the choice with the lowest price per piece (cross-multiplied, no rounding); a tie goes to the smaller pack.
 const best=options.reduce((m,o)=>o.total*BigInt(m.quantity)<m.total*BigInt(o.quantity)?o:m,options[0]!);
 useEffect(()=>{onQuantity?.(chosen.quantity);},[chosen.quantity]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{
  const el=anchor.current;if(!el||typeof IntersectionObserver==="undefined")return;
  // The bar steps aside only once the main order button is really on screen (half of the two stacked buttons is the whole
  // first one): a sliver of it at the bottom edge of a small screen is not a button she can press.
  const io=new IntersectionObserver(([e])=>setPinned(!!e&&e.intersectionRatio<0.5),{threshold:[0,0.5,1]});
  io.observe(el);return()=>io.disconnect();
 },[]);
 useEffect(()=>{document.body.classList.add("yawmiyati-product-page");return()=>document.body.classList.remove("yawmiyati-product-page");},[]);
 // A card that is a pack (3 bottles of one shampoo) counts its pieces: one pack is «3 قطع», never «قطعة واحدة» (5 Dec 2026).
 const label=(q:number)=>{const n=q*Math.max(1,perUnit);return n===1?copy.onePiece:n===2?copy.twoPieces:copy.pieces(n);};
 const add=(go:boolean)=>{
  addToCart(market,{kind:"item",listing_id:target.listing_id,slug:target.slug,title:target.title,image:target.image,quantity:chosen.quantity});
  track("add_to_cart",{market,slug:target.slug,quantity:chosen.quantity,value_minor:shown(chosen.total).toString(),source:go?"order_now":"add"});
  // With ordering not open yet the cart is where she lands (it says so calmly); the order page only when it can be sent.
  if(go)window.location.assign("/"+market+(canOrder.current?"/checkout":"/cart"));else{setAdded(true);window.setTimeout(()=>setAdded(false),4000);}
 };
 // Prices with delivery inside (pricing/switch.ts, off): the figure of a choice, and what the same pieces cost singly in one order.
 const inside=deliveredOn(market),shown=(minor:bigint)=>shownMinor(market,minor);
 const door=doorTotal(market,chosen.total,threshold,deliveryFree);
 return <div className="space-y-4" data-buy-box="">
  {options.length>1&&<fieldset className="min-w-0">
   <legend className="mb-2 text-sm font-semibold">{copy.chooseQuantity}</legend>
   <div className="grid grid-cols-1 gap-2">{options.map(o=>{const on=o.quantity===chosen.quantity;return <label key={o.quantity} data-quantity-option={o.quantity} className={"flex min-h-14 cursor-pointer items-center gap-3 rounded-card border px-4 py-2.5 transition-colors "+(on?"border-primary bg-blush ring-1 ring-primary":"border-border bg-card hover:border-primary/40")}>
     <input type="radio" name="quantity" value={o.quantity} checked={on} onChange={()=>{setQuantity(o.quantity);if(o.quantity>1)track("offer_selected",{market,slug:target.slug,quantity:o.quantity,value_minor:shown(o.total).toString(),saving_minor:o.saving.toString()});}} className="h-4 w-4 accent-[var(--primary)]"/>
     {/* «2 بـ 199 ر.س بدل 218 ر.س» (owner, 26 Dec 2026): against the same pieces bought one by one in one order. */}
     <span className="min-w-0 flex-1 text-sm">{o.saving>0n
      ?<><span className="block font-semibold" data-ladder-step="">{copy.ladderFor(o.quantity*Math.max(1,perUnit))}<span className="ym-price text-base" data-step-price="">{formatPrice(shown(o.total),market)}</span> <span className="font-normal text-muted-foreground" data-singles="">{copy.insteadOf(formatPrice(shown(o.total+o.saving),market))}</span></span>
       <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"><span className="font-medium text-sale" data-step-saving="">{copy.save(formatPrice(o.saving,market))}</span><span className="text-muted-foreground" data-unit-each="">{(unitEachExact(shown(o.total),o.quantity)?copy.unitEach:copy.unitEachAbout)(formatPrice(unitEach(shown(o.total),o.quantity),market))}</span>{o.quantity===best.quantity&&options.length>2&&<span className="ym-chip ym-chip-gold" data-best-value="">{copy.bestValue}</span>}</span></>
      :<span className="flex items-baseline justify-between gap-3 font-semibold">{label(o.quantity)}<span className="ym-price text-base" data-step-price="">{formatPrice(shown(o.total),market)}</span></span>}</span>
    </label>;})}</div>
  </fieldset>}
  <dl className="space-y-1 rounded-card bg-muted px-4 py-3 text-sm" data-door-total="">
   <div className="flex items-baseline justify-between gap-3"><dt className="text-muted-foreground">{copy.delivery}</dt><dd className={door.fee===0n?"font-semibold text-success":""} data-door-fee="">{door.fee===null?copy.deliveryInPrice:door.fee===0n?copy.deliveryFree:formatPrice(door.fee,market)}</dd></div>
   <div className="flex items-baseline justify-between gap-3 font-semibold"><dt>{copy.totalAtDoor}</dt><dd className="ym-price text-base" data-door-sum="">{formatPrice(door.total,market)}</dd></div>
  </dl>
  <div ref={anchor} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
   <button type="button" className="btn-primary w-full" onClick={()=>add(true)} data-order-now="">{copy.orderNow}</button>
   <button type="button" className="btn-outline w-full whitespace-nowrap" onClick={()=>add(false)} data-add-to-cart=""><ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true"/>{copy.addToCart}</button>
  </div>
  <p role="status" aria-live="polite" className={"flex min-h-6 items-center gap-2 text-sm "+(added?"font-medium text-success":closed?"text-muted-foreground":"invisible")} data-ordering-soon={!added&&closed?"":undefined}>{!added&&closed?copy.orderingSoonShort:<><Check className="h-4 w-4" aria-hidden="true"/>{copy.addedToCart} · <a href={"/"+market+"/cart"} className="underline underline-offset-4">{copy.viewCart}</a></>}</p>
  <div data-buy-bar="" aria-hidden={!pinned} inert={!pinned} className={"ym-order-bar transition-transform duration-200 md:hidden "+(pinned?"translate-y-0":"translate-y-full")}>
   <div className="mx-auto flex max-w-xl items-center gap-3">
    <div className="min-w-0 flex-1"><p className="text-2xs leading-4 text-muted-foreground">{label(chosen.quantity)} {door.fee===null?"· "+copy.withDelivery:door.fee===0n?"· "+copy.deliveryFreeNow:copy.plusDeliveryShort(formatPrice(door.fee,market))}</p><p className="ym-price text-lg leading-6">{formatPrice(shown(chosen.total),market)}</p></div>
    <button type="button" tabIndex={pinned?0:-1} className="btn-primary min-w-32 flex-none min-[360px]:min-w-38" onClick={()=>add(true)}>{copy.orderNow}</button>
   </div>
  </div>
 </div>;
}
