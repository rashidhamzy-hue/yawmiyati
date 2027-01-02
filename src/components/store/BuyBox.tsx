import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {Check,ShoppingBag} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice} from "@/lib/store/public-catalog";
import {addToCart,priceForQuantity,type QuantityOffer} from "@/lib/store/shop-cart";
import {eachPiece,priceWords} from "@/lib/store/price-copy";
import {shopCopy} from "@/lib/store/shop-copy";
import {track} from "@/lib/analytics/analytics";
import {fetchCheckoutState,orderingPaused,whenItOpens} from "@/lib/store/order-client";
import {fetchOwnerTestMode} from "@/lib/store/owner-session";
import {deliveryCharge} from "@/lib/store/delivery-fees";
import {useStoreOffers} from "@/lib/store/store-offers";
import {formatSaving} from "@/lib/store/piece-price";
import {scrollBehavior} from "@/lib/store/a11y";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import type {OrderQuote} from "@/lib/store/use-order-send";
import {SafePart} from "./SafePart";
import {saysSaving} from "@/lib/store/pair-reason";
import {askedPieces,chosenPieces} from "@/lib/store/card-offer";
// The order form of the one-step order (one-step-order.ts): downloaded only where that switch is on and ordering is open.
const OneStepOrder=lazy(()=>import("./OneStepOrder"));


/** The form's place while its code loads: about its height, so nothing under it jumps. */
const FORM_SPACE=<div className="ym-skeleton min-h-[40rem]" aria-busy="true" data-form-space=""/>;
export type BuyTarget={listing_id:string;slug:string;title:string;image:string|null;price_minor:string};
/**
 * Quantity choice (single price and the approved "N for X" offers), the order buttons, and the bar that
 * keeps the order button under her thumb on phones once the main button scrolls away.
 */
/**
 * What this choice costs at the door, stated before the order (25 Dec 2026): the store's one delivery fee and the total.
 * `threshold`: the store's live free-delivery amount; `cartFree`: the cart with this choice already reaches it.
 */
export function doorTotal(market:MarketCode,total:bigint,threshold:number|null,cartFree=false):{fee:bigint;total:bigint}{
 const fee=cartFree?0n:BigInt(deliveryCharge(market,Number(total),threshold).fee_minor);
 return {fee,total:total+fee};
}
export function BuyBox({market,target,offers,onQuantity,perUnit=1,deliveryFree=false,oneStep,onTakesOrders}:{market:MarketCode;target:BuyTarget;offers:readonly QuantityOffer[];onQuantity?:(quantity:number)=>void;perUnit?:number;deliveryFree?:boolean;
 /** The order form stands here, under the quantity choice. `ready`: the page is idle, so its code may load. */
 oneStep?:{ready:boolean;isSet:boolean}|undefined;
 /** What the store answered: may an order be sent from here? The page then draws the form, or its ordinary parts. */
 onTakesOrders?:((yes:boolean)=>void)|undefined}){
 const copy=shopCopy(market),unit=BigInt(target.price_minor),threshold=useStoreOffers(market).free_delivery?.threshold_minor??null;
 const real=offers.filter(o=>BigInt(o.price_minor)<unit*BigInt(o.quantity));
 const options=[1,...real.map(o=>o.quantity)].filter((q,i,a)=>a.indexOf(q)===i).sort((a,b)=>a-b).map(q=>({quantity:q,...priceForQuantity(unit,offers,q)})).filter(o=>o.quantity===1||o.saving>0n);
 // The bar is in the first HTML on phones: the order button is under the thumb from the first screen, and steps aside only while the main buttons are on screen.
 const [quantity,setQuantity]=useState(1),[added,setAdded]=useState(false),[pinned,setPinned]=useState(true),[closed,setClosed]=useState(false);
 const anchor=useRef<HTMLButtonElement>(null),canOrder=useRef(false);
 // One-step order: null until the store has said whether it takes orders (the form's place is kept meanwhile), then the form or, with ordering off, today's buttons.
 const [open,setOpen]=useState<"on"|"owner"|"off"|null>(null),[wanted,setWanted]=useState(false),[quote,setQuote]=useState<OrderQuote|null>(null),place=useRef<HTMLDivElement>(null);
 const form=!!oneStep&&open!=="off";
 useEffect(()=>{let live=true;void Promise.all([fetchCheckoutState(market),fetchOwnerTestMode(market)]).then(([on,owner])=>{if(live){canOrder.current=on||owner;setClosed(!(on||owner));setOpen(on?"on":owner?"owner":"off");onTakesOrders?.(on||owner);}});return()=>{live=false;};},[market]);
 // «يُفتح قريبًا» leaves a page that stayed open, as soon as the store takes orders.
 useEffect(()=>closed?whenItOpens(market,()=>{canOrder.current=true;setClosed(false);setOpen("on");onTakesOrders?.(true);}):undefined,[market,closed]); // eslint-disable-line react-hooks/exhaustive-deps
 // A card of the offers page opens the product with its pieces already chosen (`#q=2`: after the hash, so the product keeps its one address for a search engine), at the same total. The page is the judge
 // (card-offer.ts): a number it holds no price for is one piece, and one calm sentence says that the offer changed.
 const [gone,setGone]=useState(false);
 useEffect(()=>{const asked=askedPieces(window.location.hash);if(asked===null)return;const q=chosenPieces(asked,offers,unit);if(q>1)setQuantity(q);else setGone(true);},[target.listing_id]); // eslint-disable-line react-hooks/exhaustive-deps
 const chosen=options.find(o=>o.quantity===quantity)??options[0]!;
 // "Best value" is the choice with the lowest price per piece (cross-multiplied, no rounding); a tie goes to the smaller pack.
 const best=options.reduce((m,o)=>o.total*BigInt(m.quantity)<m.total*BigInt(o.quantity)?o:m,options[0]!);
 useEffect(()=>{onQuantity?.(chosen.quantity);},[chosen.quantity]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{
  if(typeof IntersectionObserver==="undefined")return;
  // With the form on the page the bar steps aside while the form is what she is looking at (its own button ends it).
  if(form){const el=place.current;if(!el)return;const io=new IntersectionObserver(([e])=>setPinned(!e?.isIntersecting),{rootMargin:"0px 0px -35% 0px"});io.observe(el);return()=>io.disconnect();}
  const el=anchor.current;if(!el)return;
  // The bar steps aside once the whole main order button is on screen, so the page never shows two of them (1 Jan 2027) and the
  // bar never lies on it; a sliver of the button at the bottom edge of a small screen is not a button she can press.
  // Until that button has gone by above, the helper's floating button waits too (`order-ahead`, ShoppingAssistant): on a laptop it lay on the total at the door.
  const ahead=(on:boolean)=>document.body.classList.toggle("order-ahead",on);
  const io=new IntersectionObserver(([e])=>{setPinned(!!e&&e.intersectionRatio<0.97);if(e)ahead(e.isIntersecting||e.boundingClientRect.top>=0);},{threshold:[0,0.5,0.97,1]});
  io.observe(el);return()=>{io.disconnect();ahead(false);};
 },[form]);
 useEffect(()=>{document.body.classList.add("yawmiyati-product-page");return()=>document.body.classList.remove("yawmiyati-product-page");},[]);
 // A card that is a pack (3 bottles of one shampoo) counts its pieces: one pack is «3 قطع», never «قطعة واحدة» (5 Dec 2026).
 const inAll=(q:number)=>q*Math.max(1,perUnit),label=(q:number)=>priceWords.pieces(inAll(q));
 const add=(go:boolean)=>{
  addToCart(market,{kind:"item",listing_id:target.listing_id,slug:target.slug,title:target.title,image:target.image,quantity:chosen.quantity});
  track("add_to_cart",{market,slug:target.slug,quantity:chosen.quantity,value_minor:chosen.total.toString(),source:go?"order_now":"add"});
  // With ordering not open yet the cart is where she lands (it says so calmly); the order page only when it can be sent.
  if(go)window.location.assign("/"+market+(canOrder.current?"/checkout":"/cart"));else{setAdded(true);window.setTimeout(()=>setAdded(false),4000);}
 };
 const door=doorTotal(market,chosen.total,threshold,deliveryFree);
 const toForm=()=>{setWanted(true);const el=place.current;if(!el)return;el.scrollIntoView({behavior:scrollBehavior(),block:"start"});(el.querySelector<HTMLElement>("#cod-form-title")??el).focus({preventScroll:true});};
 const addButton=<button type="button" className="btn-outline w-full whitespace-nowrap" onClick={()=>add(false)} data-add-to-cart=""><ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true"/>{copy.addToCart}</button>;
 return <div className="space-y-4" data-buy-box="">
  {gone&&<p role="status" className="rounded-card bg-muted px-4 py-3 text-sm leading-6" data-offer-gone="">{copy.quantityGone}</p>}
  {options.length>1&&<fieldset className="min-w-0">
   <legend className="mb-2 text-sm font-semibold">{copy.chooseQuantity}</legend>
   <div className="grid grid-cols-1 gap-2">{options.map(o=>{const on=o.quantity===chosen.quantity;return <label key={o.quantity} data-quantity-option={o.quantity} className={"flex min-h-14 cursor-pointer items-center gap-3 rounded-card border px-4 py-2.5 transition-colors "+(on?"border-primary bg-blush ring-1 ring-primary":"border-border bg-card hover:border-primary/40")}>
     <input type="radio" name="quantity" value={o.quantity} checked={on} onChange={()=>{setQuantity(o.quantity);if(o.quantity>1)track("offer_selected",{market,slug:target.slug,quantity:o.quantity,value_minor:o.total.toString(),saving_minor:o.saving.toString()});}} className="h-4 w-4 accent-[var(--primary)]"/>
     {/* Every row reads the same way (offers session, 26 Dec 2026): how many on one side, what they cost on the other; under a
         deal, what it saves against the same pieces bought one by one in one order («بدل»). One saving, said one way. */}
     <span className="min-w-0 flex-1 text-sm">
      <span className="flex items-baseline justify-between gap-3 font-semibold" {...(o.saving>0n?{"data-ladder-step":""}:{})}>{label(o.quantity)}<span className="ym-price text-base" data-step-price="">{formatPrice(o.total,market)}</span></span>
      {o.quantity>1&&<span className="mt-0.5 block text-end text-xs text-muted-foreground" data-step-each="">({eachPiece(o.total,inAll(o.quantity),market)})</span>}
      {o.saving>0n&&saysSaving(market)&&<span className="mt-0.5 flex items-center justify-between gap-3 text-xs"><span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="font-semibold text-sale" data-step-saving="">{copy.save(formatSaving(o.saving,market))}</span>{o.quantity===best.quantity&&options.length>2&&<span className="ym-chip ym-chip-gold" data-best-value="">{copy.bestValue}</span>}</span><span className="text-muted-foreground" data-singles="">{copy.insteadOf(formatPrice(o.total+o.saving,market))}</span></span>}
     </span>
    </label>;})}</div>
  </fieldset>}
  {form&&<div ref={place} tabIndex={-1} className="scroll-mt-20 outline-none md:scroll-mt-28" data-order-form="">
   {/* Should the form's code not arrive (a lost connection, a new version), the old button still takes her to the order page. */}
   <SafePart name="one_step_order" fallback={<button type="button" className="btn-primary w-full" onClick={()=>add(true)} data-order-now="">{copy.orderNow}</button>}>{(open==="on"||open==="owner")&&(oneStep.ready||wanted)?<Suspense fallback={FORM_SPACE}><OneStepOrder market={market} line={{kind:"item",listing_id:target.listing_id,slug:target.slug,title:target.title,image:target.image,quantity:chosen.quantity}}
    products={chosen.total} total={door.total} ownerTest={open==="owner"} offer={chosen.saving>0n} isSet={oneStep.isSet} shown={chosen.total.toString()} onQuote={setQuote} onClosed={()=>{canOrder.current=false;setClosed(true);setOpen("off");onTakesOrders?.(false);}}/></Suspense>:FORM_SPACE}</SafePart>
  </div>}
  {/* The fee itself stands once, under the price (PriceDelivery follows the chosen quantity): here only what she pays in all. */}
  {!form&&<dl className="rounded-card bg-muted px-4 py-3 text-sm" data-door-total="" data-door-fee={door.fee.toString()}>
   <div className="flex items-baseline justify-between gap-3 font-semibold"><dt>{copy.totalAtDoor}</dt><dd className="ym-price text-base" data-door-sum="">{formatPrice(door.total,market)}</dd></div>
  </dl>}
  <div className="space-y-1">
  {form?addButton:<div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
   <button ref={anchor} type="button" className="btn-primary w-full" onClick={()=>add(true)} data-order-now="">{copy.orderNow}</button>
   {addButton}
  </div>}
  <p role="status" aria-live="polite" className={added||closed?"flex min-h-6 items-center gap-2 text-sm "+(added?"font-medium text-success":"text-muted-foreground"):"sr-only"} data-ordering-soon={!added&&closed?"":undefined}>{!added?(closed?(orderingPaused(market)?copy.orderingPausedShort:copy.orderingSoonShort):null):<><Check className="h-4 w-4" aria-hidden="true"/>{copy.addedToCart} · <a href={"/"+market+"/cart"} className="underline underline-offset-4">{copy.viewCart}</a></>}</p>
  </div>
  <div data-buy-bar="" aria-hidden={!pinned} inert={!pinned} className={"ym-order-bar transition-transform duration-200 md:hidden "+(pinned?"translate-y-0":"translate-y-full")}>
   <div className="mx-auto flex max-w-xl items-center gap-3">
    {/* What she pays at the door, on the first screen (owner, 30 Dec 2026): one figure, and whether delivery is in it. With the order form open, the form's own figure. */}
    {quote?<div className="min-w-0 flex-1"><p className="text-2xs leading-4 text-muted-foreground">{label(chosen.quantity)} {door.fee===0n?"· "+copy.delivery+" "+copy.deliveryFree:priceWords.plusFee(formatPrice(door.fee,market))}</p><p className="ym-price text-lg leading-6">{formatPrice(quote.subtotal_minor,market)}</p></div>
    :<div className="min-w-0 flex-1" data-bar-door=""><p className="text-2xs font-medium leading-4 text-muted-foreground">{copy.totalAtDoor}{chosen.quantity*Math.max(1,perUnit)>1?" · "+label(chosen.quantity):""}</p><p className="flex flex-wrap items-baseline gap-x-1.5"><span className="ym-price text-lg leading-6">{formatPrice(door.total,market)}</span><span className="text-2xs leading-4 text-muted-foreground">{door.fee===0n?copy.delivery+" "+copy.deliveryFree:priceWords.withFee(formatPrice(door.fee,market))}</span></p></div>}
    <button type="button" tabIndex={pinned?0:-1} className="btn-primary min-w-32 flex-none min-[360px]:min-w-38" onClick={form?toForm:()=>add(true)}>{copy.orderNow}</button>
   </div>
  </div>
 </div>;
}
