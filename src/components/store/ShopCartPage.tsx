import {AmountOff} from "./AmountOff";
import {deliveredOn,deliveredTotals,formatShown} from "@/lib/store/delivered-prices";
import {CatalogUnavailable} from "./CatalogUnavailable";
import {useEffect,useMemo,useRef,useState} from "react";
import {ArrowLeft,ChevronDown,Minus,Plus,RotateCcw,ShieldCheck,Tag,Trash2} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {fetchPublicProductPage,formatPrice,type PublicListing} from "@/lib/store/public-catalog";
import {productMediaPath} from "@/lib/store/product-media";
import {catalogConfig} from "@/lib/store/store-catalog";
import {useCartRows} from "@/lib/store/catalog-view-client";
import {CART_ADD_ONS,type CartQuery} from "@/lib/store/catalog-views";
import {useStoreOffers,type StoreBundle} from "@/lib/store/store-offers";
import {MAX_LINES,MAX_LINE_QUANTITY,cartCount,clearCart,lineId,priceForQuantity,setLineQuantity,useShopCart,type CartLine,type QuantityOffer} from "@/lib/store/shop-cart";
import {fetchCheckoutState,rememberPlacedOrder,submitCodOrder,attemptKey} from "@/lib/store/order-client";
import {prepareRobotCheck,robotToken} from "@/lib/store/robot-check";
import {fetchOwnerTestMode,ownerAccessToken} from "@/lib/store/owner-session";
import type {CodErrors,CodForm} from "@/lib/store/cod-checkout";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {marketExperience} from "@/lib/store/market-experience";
import {COMMERCE_EVENTS} from "@/lib/analytics/commerce-tracking";
import {deliveryFee,orderRegions} from "@/lib/store/delivery-fees";
import {freeDeliveryState} from "@/lib/store/free-delivery";
import {FreeDeliveryBar} from "./FreeDeliveryBar";
import {SafePart} from "./SafePart";
import {cartAddOns} from "@/lib/store/recommendations";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {shopCopy} from "@/lib/store/shop-copy";
import {formatSaving} from "@/lib/store/piece-price";
import {holdPurchaseContact,track} from "@/lib/analytics/analytics";
import {AddOnRow} from "./ProductRecommendations";
import {PairRow} from "./PairRow";
import {cartPairs} from "@/lib/store/pairs";
import {CodCheckoutForm} from "./CodCheckoutForm";
import {productHref} from "./ProductTile";
import {EmptyState,Notice} from "./PageParts";
import {pageCopy} from "@/lib/store/page-copy";

export type PricedLine={line:CartLine;available:boolean;total:bigint;saving:bigint;unit:bigint;row:PublicListing|null;bundle:StoreBundle|null;nextSaving:bigint};
/** Prices every cart line from the released catalogue and the approved offers. Pure, so it is unit-tested. */
export function priceCart(lines:readonly CartLine[],rows:readonly PublicListing[],bundles:readonly StoreBundle[],lineOffers:ReadonlyMap<string,readonly QuantityOffer[]>):{lines:PricedLine[];subtotal:bigint;saving:bigint;blocked:boolean}{
 const priced=lines.map((line):PricedLine=>{
  if(line.kind==="item"){
   const row=rows.find(r=>r.listing_id===line.listing_id)??null;
   if(!row)return {line,available:false,total:0n,saving:0n,unit:0n,row:null,bundle:null,nextSaving:0n};
   const unit=BigInt(row.price_minor),offers=lineOffers.get(line.listing_id)??[];
   const now=priceForQuantity(unit,offers,line.quantity);
   const next=line.quantity<MAX_LINE_QUANTITY?priceForQuantity(unit,offers,line.quantity+1):now;
   return {line,available:true,...now,unit,row,bundle:null,nextSaving:next.saving-now.saving};
  }
  const bundle=bundles.find(b=>b.id===line.bundle_id)??null;
  const parts=bundle?.items.map(i=>({i,row:rows.find(r=>r.listing_id===i.listing_id)}))??[];
  if(!bundle||parts.some(p=>!p.row))return {line,available:false,total:0n,saving:0n,unit:0n,row:null,bundle:null,nextSaving:0n};
  const separate=parts.reduce((s,p)=>s+BigInt(p.row!.price_minor)*BigInt(p.i.quantity),0n),unit=BigInt(bundle.price_minor);
  // A set is only a set while it is cheaper than its pieces; otherwise it is not offered.
  if(unit>=separate)return {line,available:false,total:0n,saving:0n,unit:0n,row:null,bundle:null,nextSaving:0n};
  return {line,available:true,total:unit*BigInt(line.quantity),saving:(separate-unit)*BigInt(line.quantity),unit,row:null,bundle,nextSaving:0n};
 });
 const ok=priced.filter(p=>p.available);
 return {lines:priced,subtotal:ok.reduce((s,p)=>s+p.total,0n),saving:ok.reduce((s,p)=>s+p.saving,0n),blocked:priced.some(p=>!p.available)};
}
/** `known`: a product whose page is already open (the product page): its approved offers are not read a second time. */
export function useLineOffers(market:MarketCode,lines:readonly CartLine[],known?:{listing_id:string;offers:readonly QuantityOffer[]}){
 const [map,setMap]=useState<Map<string,QuantityOffer[]>>(new Map());
 const wanted=lines.filter(l=>l.kind==="item"&&(l as {listing_id:string}).listing_id!==known?.listing_id).map(l=>(l as {listing_id:string}).listing_id+"|"+l.slug).sort().join(",");
 useEffect(()=>{
  let live=true;const {origin,key}=catalogConfig;
  if(!wanted||!origin||!key)return;
  void Promise.all(wanted.split(",").map(async pair=>{const [id,slug]=pair.split("|") as [string,string];try{const page=await fetchPublicProductPage(origin,key,market,slug,id);return [id,page?.quantity_offers??[]] as const;}catch{return [id,[]] as const;}}))
   .then(entries=>{if(live)setMap(new Map(entries.map(([id,o])=>[id,[...o]])));});
  return()=>{live=false;};
 },[market,wanted]);
 return useMemo(()=>known?new Map([...map,[known.listing_id,[...known.offers]]]):map,[map,known?.listing_id,known?.offers]); // eslint-disable-line react-hooks/exhaustive-deps
}
const destKey=(market:MarketCode)=>"yawmiyati.destination."+market;
/**
 * The cart's place on the page is at least one screen tall in every state (waiting, lines, one line or eight), so the
 * footer starts below the fold and stays there: nothing on screen moves when the lines and the total arrive
 * (25 Dec 2026: layout shift 0.36-0.84 with products in the cart; the short waiting block pulled the footer up, then
 * the lines pushed it down). Same height as the page's first waiting block (StoreCommerceGuard `cartFallback`).
 */
export const CART_AREA="min-h-[calc(100svh-4rem)]";
/** The cart page's frame, shared by the waiting block and the cart itself: the same box, so the swap moves nothing. */
export const CART_FRAME="mx-auto max-w-5xl px-4 pt-6 sm:px-6 md:pb-12 lg:px-8 "+CART_AREA;
/** How long the cart's lines wait for the "is ordering open" answer (and their own quantity offers) once the prices are in. */
export const CART_WAIT_MS=1500;
/** A cart cannot hold more lines than this (MAX_LINES); the waiting block draws one bar per stored line. */
export const cartSkeletonLines=(stored:number)=>Math.min(MAX_LINES,Math.max(1,Math.floor(stored)||1));
/**
 * Shown while prices are read: the stored number of lines at a line's height and the summary's block, in the cart's own
 * two-column frame. Its own `key`, so the browser draws the cart as new elements instead of stretching these.
 */
export function CartSkeleton({lines,type}:{lines:number;type:"cart"|"checkout"}){
 return <section key="cart-waiting" className={CART_FRAME+" pb-10"} aria-busy="true" data-cart-waiting={type} data-cart-waiting-lines={cartSkeletonLines(lines)}>
  <div className="ym-skeleton mb-4 h-9 w-40"/>
  <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
   <div className="min-w-0 space-y-3 lg:col-start-1">{Array.from({length:cartSkeletonLines(lines)},(_,i)=><div key={i} className="ym-skeleton h-36 rounded-card"/>)}</div>
   <div className="ym-skeleton h-72 rounded-card lg:col-start-2"/>
  </div>
 </section>;
}

const NO_ROWS:readonly PublicListing[]=[];
/** What the cart asks the store for: its lines' products and its sets' pieces (never the whole catalogue). */
export function cartQuery(lines:readonly CartLine[],bundles:readonly StoreBundle[],gap:bigint=0n):CartQuery{
 const ids=[...new Set(lines.flatMap(l=>l.kind==="item"?[l.listing_id]:[]))].sort().slice(0,60);
 // Also the second product of every "add this for X" of a product in the cart, so the cart can offer it.
 const pieces=[...new Set([...lines.flatMap(l=>l.kind==="bundle"?bundles.find(b=>b.id===l.bundle_id)?.items.map(i=>i.listing_id)??[]:[]),...bundles.filter(b=>b.theme==="pair"&&ids.includes(b.items[0]!.listing_id)).map(b=>b.items[1]!.listing_id)])].filter(id=>!ids.includes(id)).sort().slice(0,60);
 return {ids,pieces,gap:gap>0n&&gap<=BigInt(Number.MAX_SAFE_INTEGER)?Number(gap):0};
}
export function ShopCartPage({market,type}:{market:MarketCode;type:"cart"|"checkout"}){
 const copy=shopCopy(market),service=customerServiceCopy[market],path="/"+market;
 // The stored cart from the first render (this part is drawn only in the browser): the waiting block shows its lines.
 const cart=useShopCart(market,true),offers=useStoreOffers(market),lineOffers=useLineOffers(market,cart.lines);
 // Only the cart's own products are read, with its three suggestions (26 Dec 2026; before: the whole catalogue, 33
 // requests at 3,200 products). `gap`: how far the cart is from free delivery, known once the lines are priced; the
 // suggestions that close it are asked for then, and the ones on screen stay until they arrive.
 const [gap,setGap]=useState(0n);
 const query=useMemo(()=>cartQuery(cart.lines,offers.bundles,gap),[cart.lines,offers.bundles,gap]);
 const catalog=useCartRows(market,query);
 const [destination,setDestination]=useState<string>("");
 const [formValid,setFormValid]=useState(false);
 // Order submission (G3): the button works only while the owner has it switched on for this market.
 // `null` = not known yet (nothing that depends on it is drawn until it is), so nobody sees a button that then disappears.
 const [checkoutOn,setCheckoutOn]=useState<boolean|null>(null),[form,setForm]=useState<CodForm|null>(null);
 // Owner test mode (session 7): a signed-in owner of this store can run the whole checkout while it is off. The page only
 // shows the form; the server decides from the session token whether the order is accepted as a test order.
 const [ownerTest,setOwnerTest]=useState(false);
 const [sending,setSending]=useState(false),[notice,setNotice]=useState<string|null>(null),[serverErrors,setServerErrors]=useState<CodErrors>({});
 // One id per order attempt: a double tap or a retry is the same order, and the same id names the analytics event.
 // It stays the same after a lost answer or "try again", and changes with the basket, the phone or the total.
 const attempt=useRef<{id:string;key:string}|null>(null);
 // "Send" is never a dead grey button: pressed with something missing, it names every missing field (25 Dec 2026).
 const [reveal,setReveal]=useState(0);
 // When the server's total differs from the one on screen she is shown the new total and confirms THAT one.
 // Only for the very basket it was worked out for: another quantity, or prices read again, drop it.
 const [requote,setRequote]=useState<{basket:string;quote:{subtotal_minor:number;delivery_minor:number;total_minor:number}}|null>(null);
 useEffect(()=>{let live=true;void Promise.all([fetchCheckoutState(market),fetchOwnerTestMode(market)]).then(([on,owner])=>{if(live){setOwnerTest(owner);setCheckoutOn(on);}});return()=>{live=false;};},[market]);
 const canOrder=checkoutOn===true||ownerTest,orderingOff=checkoutOn===false&&!ownerTest;
 // The lines also wait for that answer, because it decides the line above them ("ordering opens soon"): arriving after
 // the lines it pushed them down (layout shift 0.06 on a phone). Never for long: CART_WAIT_MS after the prices are in.
 // They wait the same way for the lines' own quantity offers, which add a line under a product ("add a second and
 // save"): the cart's rows now arrive before them (26 Dec 2026: one small request instead of the whole catalogue), and
 // that line arriving late pushed the lines below it down (layout shift 0.045 on a phone with three lines).
 const offersIn=cart.lines.every(l=>l.kind!=="item"||lineOffers.has(l.listing_id)),settled=checkoutOn!==null&&offersIn;
 const [waited,setWaited]=useState(false),drawn=useRef(false);
 useEffect(()=>{if(catalog.state==="loading"||settled)return;const t=window.setTimeout(()=>setWaited(true),CART_WAIT_MS);return()=>window.clearTimeout(t);},[catalog.state,settled]);
 useEffect(()=>type==="checkout"&&canOrder?prepareRobotCheck("order"):undefined,[type,canOrder]);
 // Nobody reaches a dead button: with ordering off the order page sends her back to the cart, which says so calmly.
 useEffect(()=>{if(type==="checkout"&&orderingOff)window.location.replace(path+"/cart");},[type,orderingOff,path]);
 const regions=orderRegions(market);
 useEffect(()=>{if(orderRegions(market).length)try{setDestination(window.sessionStorage.getItem(destKey(market))??"");}catch{/* no session storage */}},[market]);
 const chooseDestination=(v:string)=>{setDestination(v);try{window.sessionStorage.setItem(destKey(market),v);}catch{/* ignore */}};
 // The "complete your details" line goes away by itself once nothing is missing.
 const nothingMissing=formValid&&(!regions.length||regions.some(r=>r.value===destination));
 useEffect(()=>{if(nothingMissing)setNotice(n=>n===copy.orderFixFields?null:n);},[nothingMissing]); // eslint-disable-line react-hooks/exhaustive-deps
 const rows=catalog.state==="ready"?catalog.rows:NO_ROWS;
 const priced=useMemo(()=>priceCart(cart.lines,rows,offers.bundles,lineOffers),[cart.lines,rows,offers.bundles,lineOffers]);
 // One floating thing at a time: while the order bar is shown it replaces the tab bar; with ordering off the tab bar stays.
 const hasOrderBar=canOrder&&cart.lines.length>0;
 useEffect(()=>{if(!hasOrderBar)return;document.body.classList.add("yawmiyati-order-bar");return()=>document.body.classList.remove("yawmiyati-order-bar");},[hasOrderBar]);
 const fd=useMemo(()=>freeDeliveryState(priced.lines,offers,priced.blocked),[priced,offers]);
 // (The order page shows no suggestions: it never asks a second time.)
 const left=type==="cart"&&catalog.state==="ready"&&fd.offered&&!fd.free?fd.left:0n;
 useEffect(()=>{if(catalog.state==="ready")setGap(left);},[catalog.state,left]);
 // The first suggestions shown are the ones chosen for this cart's distance to free delivery; after that the ones on
 // screen stay until the next answer is in (nothing is swapped under the shopper's eyes on the way in).
 const suggested=useRef(false);
 if(catalog.state==="ready"&&gap===left&&catalog.gap===query.gap)suggested.current=true;
 // Funnel + order value with and without free delivery (the brain uses it to tune the threshold later). No personal data.
 const ready=catalog.state==="ready",subtotalText=String(deliveredOn(market)?deliveredTotals(market,priced.lines.filter(p=>p.available).map(p=>Number(p.total))).total_minor:priced.subtotal),usesOffer=priced.saving>0n,hasSet=cart.lines.some(l=>l.kind==="bundle");
 useEffect(()=>{if(ready&&cart.lines.length)track(type==="checkout"?"checkout_viewed":"cart_viewed",{market,lines:cart.lines.length,value_minor:subtotalText,slugs:cart.lines.map(l=>l.slug),quantity:cartCount(cart),
  free_delivery:fd.free,free_delivery_offered:fd.offered,quantity_offer:usesOffer,set:hasSet});},[type,market,cart.lines.length,ready,subtotalText,fd.free,fd.offered,usesOffer,hasSet]);
 // Once the cart has been drawn it stays drawn: a product added from the suggestions is priced in place.
 if(catalog.state==="loading"||(!drawn.current&&!settled&&!waited))return <CartSkeleton lines={cart.lines.length} type={type}/>;
 if(catalog.state==="error")return <section className="mx-auto max-w-3xl px-4 py-10"><CatalogUnavailable market={market} level="h1" onRetry={catalog.retry}/></section>;
 drawn.current=true;
 // One fee per order, nothing from the store's free-delivery amount up (every product counts): the order server's own rule.
 const free=fd.free,fee=free?0:deliveryFee(market);
 // Prices with delivery inside (pricing/switch.ts, off): every line shows its own price; the fee of each product after the
 // first comes off in one line, so the total is the products' base prices plus ONE delivery fee, as the server works it out.
 const sums=deliveredOn(market)?deliveredTotals(market,priced.lines.filter(p=>p.available).map(p=>Number(p.total))):null;
 const total=sums?BigInt(sums.total_minor):priced.subtotal+BigInt(fee);
 const basketNow=JSON.stringify([cart.lines.map(l=>[lineId(l),l.quantity]),String(total)]),server=requote?.basket===basketNow?requote.quote:null,newTotal=server?.total_minor??null,shownTotal=server?BigInt(server.total_minor):total;
 // What the deals saved, already inside the line prices: under the total when the rows above are a sum to follow.
 const saved=priced.saving>0n&&<div className="flex justify-between gap-3 text-sale"><dt className="flex items-center gap-1.5"><Tag className="h-3.5 w-3.5" aria-hidden="true"/>{copy.youSave}</dt><dd className="font-semibold tabular-nums">{formatSaving(priced.saving,market)}</dd></div>;
 const inCartRows=priced.lines.flatMap(p=>p.row?[p.row]:[]);
 // The suggestions are chosen for the distance to free delivery the rows were asked with (the same answer the Worker
 // chose from the whole catalogue); a new distance asks again, and these stay until that answer is in.
 const addOns=type==="cart"&&suggested.current?cartAddOns(inCartRows,rows,CART_ADD_ONS,BigInt(catalog.gap)):[];
 // A second product for less with something already in the cart: before the plain suggestions, and never the same product twice.
 const pairs=type==="cart"&&suggested.current?cartPairs(priced.lines.flatMap(p=>p.available&&p.line.kind==="item"?[p.line.listing_id]:[]),cart.lines.flatMap(l=>l.kind==="bundle"?[l.bundle_id]:[]),offers.bundles,rows):[];
 const plainAdds=addOns.filter(a=>!pairs.some(p=>p.second.listing_id===a.listing_id));
 const regionChosen=!regions.length||regions.some(r=>r.value===destination);
 const canSend=canOrder&&!priced.blocked&&!sending;
 const canSubmit=canOrder&&formValid&&!!form&&!priced.blocked&&regionChosen&&!sending;
 const confirmOrder=async()=>{
  if(canSend&&(!formValid||!form||!regionChosen)){
   setReveal(n=>n+1);setNotice(copy.orderFixFields);track("checkout_incomplete",{market,form_valid:formValid,region:regionChosen});
   if(formValid&&!regionChosen)document.querySelector<HTMLSelectElement>("[data-order-region]")?.focus();
   return;
  }
  if(!canSubmit||!form)return;
  const expected=newTotal??Number(total),key=attemptKey(cart.lines,form.phone,expected);
  if(attempt.current?.key!==key)attempt.current={id:crypto.randomUUID(),key};
  const eventId=attempt.current.id;
  setSending(true);setNotice(null);setServerErrors({});
  const robot=await robotToken("order");
  const answer=await submitCodOrder({robot,market,event_id:eventId,lines:cart.lines,form,destination:regions.length?destination||null:null,expected_total_minor:expected,ownerToken:ownerTest?ownerAccessToken():null});
  setSending(false);
  if(answer.status==="ok"){
   // The shared event id: order_submitted here, and its Meta twin "Purchase" (Pixel + server) carry the same one.
   // An owner test order is not a sale: no order_submitted, so no Purchase reaches PostHog, the Pixel or the server event.
   if(!answer.test){holdPurchaseContact({phone:form.phone,name:form.name});track(COMMERCE_EVENTS.orderSubmitted,{market,event_id:answer.event_id,order_number:answer.order_number,value_minor:String(answer.total_minor),slugs:answer.slugs,quantity:answer.pieces,
    free_delivery:answer.delivery_minor===0,quantity_offer:usesOffer,set:hasSet,next:answer.next});}
   rememberPlacedOrder({market,order_number:answer.order_number,total_minor:answer.total_minor,delivery_minor:answer.delivery_minor,next:answer.next,...(answer.test?{test:true}:{})});
   clearCart(market);
   window.location.assign(path+"/order/"+answer.order_number);
   return;
  }
  if(answer.status!=="try_again")attempt.current=null;
  const c=chromeCopy(market);
  if(answer.status==="refused")setNotice(copy.orderRefused);
  else if(answer.status==="price_changed"){track("order_price_changed",{market});setRequote({basket:basketNow,quote:answer.quote});setNotice(copy.orderPriceChanged+" "+copy.totalAtDoor+": "+formatPrice(BigInt(answer.quote.total_minor),market));}
  else if(answer.status==="unavailable")setNotice(copy.orderItemUnavailable);
  else if(answer.status==="checkout_off"){setCheckoutOn(false);setNotice(service.preCheckoutNotice);}
  else if(answer.status==="fix_form"){
   if(answer.field==="name")setServerErrors({name:c.errNameReal});
   else if(answer.field==="destination")setNotice(copy.chooseDestination);
   else if(answer.field==="phone")setServerErrors({phone:answer.other_market?c.errPhoneOtherCountry(marketExperience[market].regionName,marketExperience[answer.other_market].regionName):c.errPhoneRequired});
   else if(answer.field==="city")setServerErrors({city:c.errCity(c.formCity)});
   else setServerErrors({address:c.errAddress});
  }else setNotice(copy.orderTryAgain);
 };
 const title=(p:PricedLine)=>p.row?.title??p.bundle?.title??p.line.title;
 const picture=(p:PricedLine)=>p.row?.image??p.line.image??(p.bundle?rows.find(r=>r.listing_id===p.bundle!.items[0]!.listing_id)?.image:undefined)??null;

 // The region from a fixed list: the supplier needs it with the order. It never changes the fee, so only the order page asks,
 // beside the address fields.
 const regionField=<label className="block text-sm font-semibold">{copy.destination}
   <select value={destination} onChange={e=>chooseDestination(e.target.value)} autoComplete="address-level1" className="field mt-1.5 text-base" data-order-region="" required aria-required="true" aria-invalid={reveal>0&&!regionChosen} {...(reveal>0&&!regionChosen?{"aria-describedby":"order-region-error"}:{})}><option value="">{copy.chooseDestination}</option>{regions.map(r=><option key={r.value} value={r.value}>{r.label}</option>)}</select>
   {reveal>0&&!regionChosen&&<span id="order-region-error" role="alert" className="mt-1 block text-xs font-bold text-destructive" data-region-error="">{copy.chooseDestination}</span>}
  </label>;
 const summary=<div className="ym-card space-y-3 p-4 sm:p-5" data-cart-summary="">
  <SafePart name="free_delivery"><FreeDeliveryBar market={market} state={fd} where="cart"/></SafePart>
  <dl className="space-y-2 text-sm">
   <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{copy.subtotal} · {copy.itemsCount(cartCount(cart))}</dt><dd className="ym-price" data-cart-products="">{formatPrice(server&&!sums?BigInt(server.subtotal_minor):sums?BigInt(sums.shown_minor):priced.subtotal,market)}</dd></div>
   {!sums&&saved}
   {!!sums&&sums.once_minor>0&&<div className="flex justify-between gap-3 text-success" data-delivery-once=""><dt>{copy.deliveryOnce}</dt><dd className="font-semibold tabular-nums"><AmountOff minor={BigInt(sums.once_minor)} market={market}/></dd></div>}
   <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{copy.delivery}</dt><dd data-cart-delivery="" className={"font-semibold tabular-nums "+((server?server.delivery_minor===0:free)?"text-success":"")}>{sums?copy.deliveryInPrice:(server?server.delivery_minor===0:free)?copy.deliveryFree:formatPrice(server?server.delivery_minor:fee,market)}</dd></div>
   <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3"><dt className="font-semibold">{copy.totalAtDoor}</dt><dd className="ym-price text-xl" data-cart-total="">{formatPrice(shownTotal,market)}</dd></div>
   {!!sums&&saved}
  </dl>
  {/* Said once per page: here on the cart; on the order page the form's own first line says it. */}
  {type==="cart"&&<ul className="space-y-1 border-t border-border pt-3 text-xs leading-6 text-muted-foreground" data-cart-facts="">
   <li className="flex items-start gap-2" data-cod-line=""><ShieldCheck className="mt-1 h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true"/>{service.paymentHeading} · {copy.reassureCall}</li>
   <li className="flex items-start gap-2" data-returns-line=""><RotateCcw className="mt-1 h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true"/>{service.returnsHeading}: {service.returnsShort}</li>
  </ul>}
  {type==="cart"&&<a href={path+"/info/shipping-returns"} className="-mb-2 inline-flex min-h-11 items-center text-xs font-semibold text-primary underline underline-offset-4">{pageCopy(market).policiesLink}</a>}
 </div>;

 if(!cart.lines.length)return <section className="mx-auto max-w-xl px-4 py-12" data-cart-empty="">
  <EmptyState level="h1" status={false} title={copy.cartEmptyTitle} body={copy.cartEmptyBody}><a href={path+"#discover"} className="btn-primary">{copy.startShopping}</a><a href={path+"/offers"} className="btn-outline">{copy.offersTitle}</a></EmptyState>
 </section>;

 const list=<ul className="space-y-3" data-cart-lines="">{priced.lines.map(p=>{const id=lineId(p.line),img=picture(p);return <li key={id} className={"ym-card flex gap-3 p-3 "+(p.available?"":"opacity-70")} data-cart-line="">
   <a href={p.line.kind==="item"?productHref(market,p.line.slug):path+"/set/"+encodeURIComponent(p.line.slug)} className="h-20 w-20 shrink-0 overflow-hidden rounded-card bg-surface" tabIndex={-1} aria-hidden="true">{img&&<img src={productMediaPath(img,360)} alt="" width={80} height={80} loading="lazy" decoding="async" className="h-full w-full bg-card object-contain"/>}</a>
   <div className="min-w-0 flex-1">
    {p.line.kind==="bundle"&&<span className="ym-chip ym-chip-ink mb-1">{copy.setChip}</span>}
    <p className={(p.bundle?"line-clamp-4":"line-clamp-2")+" text-sm font-medium leading-6"}>{title(p)}</p>
    {!p.available?<p className="mt-1 text-xs font-semibold text-destructive">{copy.unavailable}</p>:<p className="mt-0.5 flex flex-wrap items-baseline gap-x-2"><span className="ym-price text-body" data-line-price="">{formatShown(p.total,market)}</span>{p.saving>0n&&<span className="text-xs font-medium text-sale">{copy.save(formatSaving(p.saving,market))}</span>}</p>}
    <div className="mt-2 flex items-center justify-between gap-2">
     {type==="cart"&&p.available?<div className="inline-flex items-center rounded-full border border-border" role="group" aria-label={copy.chooseQuantity}>
      <button type="button" className="btn-icon" aria-label={p.line.quantity===1?copy.remove:copy.decrease} onClick={()=>setLineQuantity(market,id,p.line.quantity-1)}>{p.line.quantity===1?<Trash2 className="h-4 w-4" aria-hidden="true"/>:<Minus className="h-4 w-4" aria-hidden="true"/>}</button>
      <span className="min-w-6 text-center text-sm font-semibold tabular-nums" aria-live="polite">{p.line.quantity}</span>
      <button type="button" className="btn-icon disabled:opacity-30" aria-label={copy.increase} disabled={p.line.quantity>=MAX_LINE_QUANTITY} onClick={()=>setLineQuantity(market,id,p.line.quantity+1)}><Plus className="h-4 w-4" aria-hidden="true"/></button>
     </div>:<span className="text-xs text-muted-foreground">{copy.itemsCount(p.line.quantity)}</span>}
     {(type==="cart"&&!p.available)&&<button type="button" className="btn-quiet" onClick={()=>setLineQuantity(market,id,0)}>{copy.remove}</button>}
    </div>
    {type==="cart"&&p.available&&p.nextSaving>0n&&<button type="button" onClick={()=>setLineQuantity(market,id,p.line.quantity+1)} className="btn-quiet mt-2 gap-1.5 bg-gold-soft px-3 text-xs text-gold-foreground hover:bg-gold/40" data-quantity-nudge=""><Tag className="h-3.5 w-3.5" aria-hidden="true"/>{copy.addSecond(formatSaving(p.nextSaving,market))}</button>}
   </div>
  </li>;})}</ul>;

 const ownerLine=ownerTest&&<Notice tone="owner" className="mb-4" data-owner-test="">{copy.ownerTestMode}</Notice>;
 if(type==="cart")return <section key="cart" className={CART_FRAME+" "+(hasOrderBar?"pb-28":"pb-10")} data-shop-cart="" data-ordering={checkoutOn===null?"unknown":canOrder?"on":"off"}>
  <h1 className="ym-h2 mb-4">{copy.cartTitle} <span className="font-sans text-sm font-normal text-muted-foreground">· {copy.itemsCount(cartCount(cart))}</span></h1>
  {orderingOff&&<Notice className="mb-5" data-ordering-soon="">{copy.orderingSoon}</Notice>}
  {ownerLine}
  {/* Phones: her products, then the total at the door, then what she might add (25 Dec 2026: the total used to come
      after the suggestions, three screens down). From 1024 px the summary stands beside both. */}
  <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
   <div className="min-w-0 lg:col-start-1">{list}</div>
   <div className="space-y-3 lg:sticky lg:top-28 lg:col-start-2 lg:row-span-2 lg:row-start-1" data-cart-side="">{summary}
    {priced.blocked&&<p role="alert" className="text-sm font-medium text-destructive">{copy.removeUnavailable}</p>}
    {canOrder&&<a href={priced.blocked?undefined:path+"/checkout"} aria-disabled={priced.blocked} className={"btn-primary hidden w-full md:flex "+(priced.blocked?"pointer-events-none opacity-50":"")} data-continue="">{copy.continueToOrder}<ArrowLeft className="h-4 w-4" aria-hidden="true"/></a>}
   </div>
   <div className="min-w-0 lg:col-start-1 lg:row-start-2">
    {pairs.length>0&&<section aria-label={copy.pairCartTitle} className="mb-6"><h2 className="ym-h3 mb-3">{copy.pairCartTitle}</h2><ul className="grid gap-2">{pairs.map(p=><PairRow key={p.bundle.id} market={market} pair={p} source="cart_pair" named/>)}</ul></section>}
    {plainAdds.length>0&&<section aria-label={copy.addOnsTitle}><h2 className="ym-h3 mb-3">{copy.addOnsTitle}</h2><ul className="grid gap-2">{(()=>{let noted=false;return plainAdds.map(item=>{const closes=fd.offered&&!fd.free&&fd.left>0n&&BigInt(item.price_minor)>=fd.left;
     // One "completes free delivery" note, on the first suggestion that does it: the same line on every row read as noise (6 Dec 2026, four new stores).
     const note=closes&&!noted;if(note)noted=true;
     return <AddOnRow key={item.listing_id} item={item} market={market} source={closes?"cart_free_delivery":"cart_add_on"} {...(note?{note:copy.reachesFreeDelivery}:{})}/>;});})()}</ul></section>}
   </div>
  </div>
  {hasOrderBar&&<div className="ym-order-bar md:hidden" data-order-bar="cart">
   <div className="mx-auto flex max-w-xl items-center gap-3"><div className="min-w-0 flex-1"><p className="text-2xs text-muted-foreground">{copy.totalAtDoor}</p><p className="ym-price text-lg leading-6">{formatPrice(total,market)}</p></div>
    <a href={priced.blocked?undefined:path+"/checkout"} aria-disabled={priced.blocked} className={"btn-primary min-w-[9.5rem] flex-none "+(priced.blocked?"pointer-events-none opacity-50":"")}>{copy.continueToOrder}</a></div>
  </div>}
 </section>;

 // Until we know ordering is possible nothing of the form is drawn (and with ordering off she is already on her way to the cart).
 if(!canOrder)return <section className="mx-auto max-w-3xl px-4 py-8" aria-busy="true" data-shop-checkout="waiting"><div className="ym-skeleton h-8 w-32"/><div className="ym-skeleton mt-6 h-40"/></section>;
 return <section className="mx-auto max-w-5xl px-4 pb-32 pt-6 sm:px-6 md:pb-16 lg:px-8" data-shop-checkout="">
  <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4"><h1 className="ym-h2">{pageCopy(market).checkoutEyebrow}</h1><a href={path+"/cart"} className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">{copy.backToCart}</a></div>
  {ownerLine}
  {/* Phones: what she is ordering and what she pays at the door, before the first field; the full summary is below the form. */}
  <a href="#order-summary" className="ym-card mb-4 flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 lg:hidden" data-order-glance="">
   <span className="min-w-0 text-sm"><span className="font-semibold">{copy.orderSummary}</span><span className="text-muted-foreground"> · {copy.itemsCount(cartCount(cart))}</span></span>
   <span className="flex shrink-0 items-center gap-2">{/* On a phone the bar at the bottom of the screen already shows this total. */}<span className="hidden text-end md:block"><span className="block text-2xs text-muted-foreground">{copy.totalAtDoor}</span><span className="ym-price block leading-6">{formatPrice(shownTotal,market)}</span></span><ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true"/></span>
  </a>
  <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
   <div className="ym-card p-4 sm:p-6"><CodCheckoutForm market={market} onValidityChange={setFormValid} onChange={f=>{setForm(f);setServerErrors({});}} serverErrors={serverErrors} reveal={reveal} region={type==="checkout"&&regions.length>0?regionField:undefined}
     basket={{market,slugs:cart.lines.map(l=>l.slug),value_minor:String(total),quantity:cartCount(cart)}}/>
    <button type="button" disabled={!canSend} aria-disabled={!canSend} aria-busy={sending} onClick={()=>void confirmOrder()} data-submit-order="" data-checkout={checkoutOn?"on":ownerTest?"owner-test":"off"} data-form-valid={formValid} className="btn-primary mt-5 hidden w-full disabled:opacity-60 md:flex">{sending?copy.orderSending:copy.sendOrder}</button>
    {notice&&<Notice alert className="mt-3 font-medium" data-order-notice="">{notice}</Notice>}
   </div>
   <div id="order-summary" className="scroll-mt-28 space-y-3 lg:sticky lg:top-28"><h2 className="ym-h3">{copy.orderSummary}</h2>{list}{summary}{priced.blocked&&<p role="alert" className="text-sm font-medium text-destructive">{copy.removeUnavailable}</p>}</div>
  </div>
  {/* Phones: the one floating thing on this page is the send bar (total + the button). */}
  <div className="ym-order-bar md:hidden" data-order-bar="checkout">
   <div className="mx-auto flex max-w-xl items-center gap-3"><div className="min-w-0 flex-1"><p className="text-2xs text-muted-foreground">{copy.totalAtDoor}</p><p className="ym-price text-lg leading-6">{formatPrice(shownTotal,market)}</p></div>
    <button type="button" disabled={!canSend} aria-disabled={!canSend} aria-busy={sending} onClick={()=>void confirmOrder()} data-submit-order="mobile" className="btn-primary min-w-[9.5rem] flex-none disabled:opacity-60">{sending?copy.orderSending:copy.sendOrder}</button></div>
  </div>
 </section>;
}
