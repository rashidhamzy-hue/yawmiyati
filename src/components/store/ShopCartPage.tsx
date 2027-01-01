import {priceWords,severalPieces} from "@/lib/store/price-copy";
import {saysSaving} from "@/lib/store/pair-reason";
import {whole} from "@/lib/store/whole-numbers";
import {CatalogUnavailable} from "./CatalogUnavailable";
import {lazy,Suspense,useEffect,useMemo,useRef,useState} from "react";
import {ArrowLeft,ChevronDown,Minus,Plus,RotateCcw,ShieldCheck,Tag,Trash2} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {fetchPublicProductPage,formatPrice,type PublicListing} from "@/lib/store/public-catalog";
import {productMediaPath} from "@/lib/store/product-media";
import {catalogConfig} from "@/lib/store/store-catalog";
import {useCartRows} from "@/lib/store/catalog-view-client";
import {CART_ADD_ONS,type CartQuery} from "@/lib/store/catalog-views";
import {lineLimit,useStoreOffers,type StoreBundle} from "@/lib/store/store-offers";
import {MAX_LINES,MAX_LINE_QUANTITY,cartCount,clearCart,lineId,removeClosed,priceForQuantity,setLineQuantity,useShopCart,type CartLine,type QuantityOffer} from "@/lib/store/shop-cart";
import {checkoutUnanswered,fetchCheckoutState,orderingPaused,whenItOpens,type ClosedLine} from "@/lib/store/order-client";
import {useOrderSend} from "@/lib/store/use-order-send";
import {fetchOwnerTestMode} from "@/lib/store/owner-session";
import {deliveryFee} from "@/lib/store/delivery-fees";
import {freeDeliveryState} from "@/lib/store/free-delivery";
import {FreeDeliveryBar} from "./FreeDeliveryBar";
import {SafePart} from "./SafePart";
import {PicksForYou} from "./PicksForYou";
import {cartAddOns} from "@/lib/store/recommendations";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {shopCopy} from "@/lib/store/shop-copy";
import {formatSaving} from "@/lib/store/piece-price";
import {track} from "@/lib/analytics/analytics";
import {AddOnRow} from "./ProductRecommendations";
import {PairRow} from "./PairRow";
import {cartPairs} from "@/lib/store/pairs";
import {CodCheckoutForm} from "./CodCheckoutForm";
import {OrderRegionField} from "./OrderRegionField";
import {productHref} from "./ProductTile";
import {EmptyState,Notice} from "./PageParts";
import {pageCopy} from "@/lib/store/page-copy";
// Under a cart she has just emptied: «تابع من حيث توقفت» (recently-viewed.ts).
const ViewedRail=lazy(()=>import("./ProductRecommendations").then(m=>({default:m.ViewedRail})));

/** The closed products of a basket by name, and one button to go on without them (docs/handoff/ORDER-NEVER-LOST.md, section 5). */
function ClosedProducts({text,count,label,onRemove,className=""}:{text:string;count:number;label:(n:number)=>string;onRemove:()=>void;className?:string}){
 return <div role="alert" className={"rounded-card bg-blush px-4 py-3 text-sm font-medium leading-7 text-foreground "+className} data-closed-products=""><p>{text}</p><button type="button" className="btn-outline btn-compact mt-2 bg-card" onClick={onRemove} data-remove-closed="">{label(count)}</button></div>;
}
export type PricedLine={line:CartLine;available:boolean;total:bigint;saving:bigint;unit:bigint;row:PublicListing|null;bundle:StoreBundle|null;/** What one piece more would make of this line, when that is a quantity price of its own (else 0). */nextTotal:bigint};
/** Prices every cart line from the released catalogue and the approved offers. Pure, so it is unit-tested. */
export function priceCart(lines:readonly CartLine[],rows:readonly PublicListing[],bundles:readonly StoreBundle[],lineOffers:ReadonlyMap<string,readonly QuantityOffer[]>):{lines:PricedLine[];subtotal:bigint;saving:bigint;blocked:boolean}{
 const priced=lines.map((line):PricedLine=>{
  if(line.kind==="item"){
   const row=rows.find(r=>r.listing_id===line.listing_id)??null;
   if(!row)return {line,available:false,total:0n,saving:0n,unit:0n,row:null,bundle:null,nextTotal:0n};
   const unit=BigInt(row.price_minor),offers=lineOffers.get(line.listing_id)??[];
   const now=priceForQuantity(unit,offers,line.quantity);
   const next=line.quantity<MAX_LINE_QUANTITY?priceForQuantity(unit,offers,line.quantity+1):now;
   return {line,available:true,...now,unit,row,bundle:null,nextTotal:next.saving>now.saving?next.total:0n};
  }
  const bundle=bundles.find(b=>b.id===line.bundle_id)??null;
  const parts=bundle?.items.map(i=>({i,row:rows.find(r=>r.listing_id===i.listing_id)}))??[];
  if(!bundle||parts.some(p=>!p.row))return {line,available:false,total:0n,saving:0n,unit:0n,row:null,bundle:null,nextTotal:0n};
  const separate=parts.reduce((s,p)=>s+BigInt(p.row!.price_minor)*BigInt(p.i.quantity),0n),unit=BigInt(bundle.price_minor);
  // A set is only a set while it is cheaper than its pieces; otherwise it is not offered.
  if(unit>=separate)return {line,available:false,total:0n,saving:0n,unit:0n,row:null,bundle:null,nextTotal:0n};
  return {line,available:true,total:unit*BigInt(line.quantity),saving:(separate-unit)*BigInt(line.quantity),unit,row:null,bundle,nextTotal:0n};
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
 // Order submission (G3): the button works only while the owner has it switched on for this market.
 // `null` = not known yet (nothing that depends on it is drawn until it is), so nobody sees a button that then disappears.
 const [checkoutOn,setCheckoutOn]=useState<boolean|null>(null);
 // Owner test mode (session 7): a signed-in owner of this store can run the whole checkout while it is off. The page only
 // shows the form; the server decides from the session token whether the order is accepted as a test order.
 const [ownerTest,setOwnerTest]=useState(false);
 useEffect(()=>{let live=true;void Promise.all([fetchCheckoutState(market),fetchOwnerTestMode(market)]).then(([on,owner])=>{if(live){setOwnerTest(owner);
  // No answer on a bad line is not "closed": the order page stays, and the server says no if the store is closed.
  setCheckoutOn(on||(type==="checkout"&&checkoutUnanswered(market)));}});return()=>{live=false;};},[market,type]);
 const canOrder=checkoutOn===true||ownerTest,orderingOff=checkoutOn===false&&!ownerTest;
 useEffect(()=>orderingOff?whenItOpens(market,()=>setCheckoutOn(true)):undefined,[market,orderingOff]);
 const shown=useRef<{rows:readonly PublicListing[];bundles:readonly StoreBundle[]}>({rows:NO_ROWS,bundles:[]});
 // The name she knows: a pair is named by the product inside it that is closed, a set by its own name.
 const pairOf=(id:string)=>shown.current.bundles.find(b=>b.id===id&&b.theme==="pair"),rowOf=(id:string)=>shown.current.rows.find(r=>r.listing_id===id);
 const closedNames=(closed:readonly ClosedLine[])=>[...new Set(closed.flatMap(c=>{const l=cart.lines.find(x=>lineId(x)===c.line);if(!l)return [];
  const inside=l.kind==="bundle"&&pairOf(l.bundle_id)?c.parts.flatMap(p=>rowOf(p)?.title??[]):[];return inside.length?inside:[l.title];}))];
 const goOnWithout=(closed:readonly ClosedLine[])=>{
  removeClosed(market,closed,(l,parts)=>(parts.length?pairOf(l.bundle_id)?.items??[]:[]).flatMap(i=>{const r=rowOf(i.listing_id);return r?[{kind:"item" as const,listing_id:r.listing_id,slug:r.slug,title:r.title,image:r.image??null,quantity:i.quantity*l.quantity}]:[];}));
  track("closed_products_removed",{market,lines:closed.length});order.say(type==="checkout"?copy.removedReview:null);
 };
 // The order itself (attempt id, robot check, the server's answers): one path, shared with the form on the product page.
 const order=useOrderSend(market,{active:type==="checkout"&&canOrder,onPlaced:()=>clearCart(market),onClosed:()=>setCheckoutOn(false),unavailable:copy.orderItemUnavailable,named:closed=>closedNames(closed)});
 const {sending,notice,serverErrors,reveal,formValid}=order;
 // On a phone the button is in the bar at the bottom: the answer with the product's name is brought into view.
 const closedBox=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(order.closed.length)closedBox.current?.scrollIntoView?.({block:"center"});},[order.closed]);
 // The lines also wait for that answer, because it decides the line above them ("ordering opens soon"): arriving after
 // the lines it pushed them down (layout shift 0.06 on a phone). Never for long: CART_WAIT_MS after the prices are in.
 // They wait the same way for the lines' own quantity offers, which add a line under a product ("add a second and
 // save"): the cart's rows now arrive before them (26 Dec 2026: one small request instead of the whole catalogue), and
 // that line arriving late pushed the lines below it down (layout shift 0.045 on a phone with three lines).
 const offersIn=cart.lines.every(l=>l.kind!=="item"||lineOffers.has(l.listing_id)),settled=checkoutOn!==null&&offersIn;
 const [waited,setWaited]=useState(false),drawn=useRef(false);
 useEffect(()=>{if(catalog.state==="loading"||settled)return;const t=window.setTimeout(()=>setWaited(true),CART_WAIT_MS);return()=>window.clearTimeout(t);},[catalog.state,settled]);
 // Nobody reaches a dead button: with ordering off the order page sends her back to the cart, which says so calmly.
 useEffect(()=>{if(type==="checkout"&&orderingOff)window.location.replace(path+"/cart");},[type,orderingOff,path]);
 const rows=catalog.state==="ready"?catalog.rows:NO_ROWS;
 const priced=useMemo(()=>priceCart(cart.lines,rows,offers.bundles,lineOffers),[cart.lines,rows,offers.bundles,lineOffers]);
 shown.current={rows,bundles:offers.bundles};
 // What the page itself already knows to be closed, before anything is sent. A pair names its closed product.
 const closedHere=useMemo(()=>priced.lines.flatMap(p=>{if(p.available)return [];const l=p.line;
  return [{line:lineId(l),parts:l.kind==="item"?[l.listing_id]:(offers.bundles.find(b=>b.id===l.bundle_id)?.items??[]).map(i=>i.listing_id).filter(id=>!rows.some(r=>r.listing_id===id))}];}),[priced,offers.bundles,rows]);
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
 const ready=catalog.state==="ready",subtotalText=String(priced.subtotal),usesOffer=priced.saving>0n,hasSet=cart.lines.some(l=>l.kind==="bundle");
 useEffect(()=>{if(ready&&cart.lines.length)track(type==="checkout"?"checkout_viewed":"cart_viewed",{market,lines:cart.lines.length,value_minor:subtotalText,slugs:cart.lines.map(l=>l.slug),quantity:cartCount(cart),
  free_delivery:fd.free,free_delivery_offered:fd.offered,quantity_offer:usesOffer,set:hasSet});},[type,market,cart.lines.length,ready,subtotalText,fd.free,fd.offered,usesOffer,hasSet]);
 // Once the cart has been drawn it stays drawn: a product added from the suggestions is priced in place.
 if(catalog.state==="loading"||(!drawn.current&&!settled&&!waited))return <CartSkeleton lines={cart.lines.length} type={type}/>;
 if(catalog.state==="error")return <section className="mx-auto max-w-3xl px-4 py-10"><CatalogUnavailable market={market} level="h1" onRetry={catalog.retry}/></section>;
 drawn.current=true;
 // One fee per order, nothing from the store's free-delivery amount up (every product counts): the order server's own rule.
 const free=fd.free,fee=free?0:deliveryFee(market);
 const total=priced.subtotal+BigInt(fee);
 const server=order.quoteFor(cart.lines,total),shownTotal=server?BigInt(server.total_minor):total;
 // What the deals saved, already inside the line prices: under the total when the rows above are a sum to follow.
 const saved=priced.saving>0n&&saysSaving(market)&&<div className="flex justify-between gap-3 text-sale"><dt className="flex items-center gap-1.5"><Tag className="h-3.5 w-3.5" aria-hidden="true"/>{copy.youSave}</dt><dd className="font-semibold tabular-nums">{formatSaving(priced.saving,market)}</dd></div>;
 const inCartRows=priced.lines.flatMap(p=>p.row?[p.row]:[]);
 // The suggestions are chosen for the distance to free delivery the rows were asked with (the same answer the Worker
 // chose from the whole catalogue); a new distance asks again, and these stay until that answer is in.
 const addOns=type==="cart"&&suggested.current?cartAddOns(inCartRows,rows,CART_ADD_ONS,BigInt(catalog.gap),catalog.closer):[];
 // A second product for less with something already in the cart: before the plain suggestions, and never the same product twice.
 // One push on a screen (owner, 1 Jan 2027): the quantity price of the first line that has one, or one partner product, never both.
 const pushed=type==="cart"?priced.lines.find(p=>p.available&&p.nextTotal>0n&&p.line.kind==="item"&&p.line.quantity<lineLimit(offers,p.line.listing_id,MAX_LINE_QUANTITY)):undefined,nudged=pushed?lineId(pushed.line):null;
 const pairs=type==="cart"&&!nudged&&suggested.current?cartPairs(priced.lines.flatMap(p=>p.available&&p.line.kind==="item"?[p.line.listing_id]:[]),cart.lines.flatMap(l=>l.kind==="bundle"?[l.bundle_id]:[]),offers.bundles,rows,1):[];
 const plainAdds=addOns.filter(a=>!pairs.some(p=>p.second.listing_id===a.listing_id));
 // What the cart page already shows is no pick: her lines, the second products and the suggestions.
 const shownIds=[...priced.lines.flatMap(p=>p.row?[p.row.listing_id]:[]),...pairs.map(p=>p.second.listing_id),...plainAdds.map(a=>a.listing_id)];
 // The button is grey only while an order is on its way (1 Jan 2027). A line this page believes to be closed does not lock it: the page reads a copy of the
 // catalogue that can be older than the product, so the order server decides: it names what is really closed, or answers with the true total to confirm.
 const canSend=!sending;
 const confirmOrder=()=>order.send({lines:cart.lines,total,can:canSend,ownerTest,quantity_offer:usesOffer,set:hasSet});
 const title=(p:PricedLine)=>p.row?.title??p.bundle?.title??p.line.title;
 const picture=(p:PricedLine)=>p.row?.image??p.line.image??(p.bundle?rows.find(r=>r.listing_id===p.bundle!.items[0]!.listing_id)?.image:undefined)??null;

 const summary=<div className="ym-card space-y-3 p-4 sm:p-5" data-cart-summary="">
  <SafePart name="free_delivery"><FreeDeliveryBar market={market} state={fd} where="cart"/></SafePart>
  <dl className="space-y-2 text-sm">
   <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{copy.subtotal} · {copy.itemsCount(cartCount(cart))}</dt><dd className="ym-price" data-cart-products="">{formatPrice(server?BigInt(server.subtotal_minor):priced.subtotal,market)}</dd></div>
   {saved}
   <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{copy.delivery}</dt><dd data-cart-delivery="" className={"font-semibold tabular-nums "+((server?server.delivery_minor===0:free)?"text-success":"")}>{(server?server.delivery_minor===0:free)?copy.deliveryFree:formatPrice(server?server.delivery_minor:fee,market)}</dd></div>
   <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3"><dt className="font-semibold">{copy.totalAtDoor}</dt><dd className="ym-price text-xl" data-cart-total="">{formatPrice(shownTotal,market)}</dd></div>
  </dl>
  {/* Said once per page: here on the cart; on the order page the form's own first line says it. */}
  {type==="cart"&&<ul className="space-y-1 border-t border-border pt-3 text-xs leading-6 text-muted-foreground" data-cart-facts="">
   <li className="flex items-start gap-2" data-cod-line=""><ShieldCheck className="mt-1 h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true"/>{service.paymentHeading} · {copy.reassureCall}</li>
   <li className="flex items-start gap-2" data-returns-line=""><RotateCcw className="mt-1 h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true"/>{service.returnsHeading}: {service.returnsShort}</li>
  </ul>}
  {type==="cart"&&<a href={path+"/info/shipping-returns"} className="-mb-2 inline-flex min-h-11 items-center text-xs font-semibold text-primary underline underline-offset-4">{pageCopy(market).policiesLink}</a>}
 </div>;

 if(!cart.lines.length)return <><section className="mx-auto max-w-xl px-4 py-12" data-cart-empty="">
  <EmptyState level="h1" status={false} picture="empty-cart" says={pageCopy(market).guideMoments.cart} title={copy.cartEmptyTitle} body={copy.cartEmptyBody}><a href={path+"#discover"} className="btn-primary">{copy.startShopping}</a><a href={path+"/offers"} className="btn-outline">{copy.offersTitle}</a></EmptyState>
 </section>{type==="cart"&&<SafePart name="cart_resume"><div data-resume-place="cart" className="mx-auto max-w-6xl px-4 pb-10 empty:hidden sm:px-6 lg:px-8"><Suspense fallback={null}><ViewedRail market={market} rows={[]} resume/></Suspense></div></SafePart>}</>;

 const list=<ul className="space-y-3" data-cart-lines="">{priced.lines.map(p=>{const id=lineId(p.line),img=picture(p),most=p.line.kind==="item"?lineLimit(offers,p.line.listing_id,MAX_LINE_QUANTITY):MAX_LINE_QUANTITY;return <li key={id} className={"ym-card flex gap-3 p-3 "+(p.available?"":"opacity-70")} data-cart-line="">
   <a href={p.line.kind==="item"?productHref(market,p.line.slug):path+"/set/"+encodeURIComponent(p.line.slug)} className="h-20 w-20 shrink-0 overflow-hidden rounded-card bg-surface" tabIndex={-1} aria-hidden="true">{img&&<img src={productMediaPath(img,360)} alt="" width={80} height={80} loading="lazy" decoding="async" className="h-full w-full bg-card object-contain"/>}</a>
   <div className="min-w-0 flex-1">
    {p.line.kind==="bundle"&&<span className="ym-chip ym-chip-ink mb-1">{copy.setChip}</span>}
    <p className={(p.bundle?"line-clamp-4":"line-clamp-2")+" text-sm font-medium leading-6"}>{whole(title(p))}</p>
    {!p.available?<p className="mt-1 text-xs font-semibold text-destructive">{copy.unavailable}</p>:<p className="mt-0.5 flex flex-wrap items-baseline gap-x-2"><span className="ym-price text-body" data-line-price="">{formatPrice(p.total,market)}</span>{p.saving>0n&&saysSaving(market)&&<span className="text-xs font-medium text-sale">{copy.save(formatSaving(p.saving,market))}</span>}</p>}
    <div className="mt-2 flex items-center justify-between gap-2">
     {type==="cart"&&p.available?<div className="inline-flex items-center rounded-full border border-border" role="group" aria-label={copy.chooseQuantity}>
      <button type="button" className="btn-icon" aria-label={p.line.quantity===1?copy.remove:copy.decrease} onClick={()=>setLineQuantity(market,id,p.line.quantity-1)}>{p.line.quantity===1?<Trash2 className="h-4 w-4" aria-hidden="true"/>:<Minus className="h-4 w-4" aria-hidden="true"/>}</button>
      <span className="min-w-6 text-center text-sm font-semibold tabular-nums" aria-live="polite">{p.line.quantity}</span>
      <button type="button" className="btn-icon disabled:opacity-30" aria-label={copy.increase} disabled={p.line.quantity>=most} onClick={()=>setLineQuantity(market,id,p.line.quantity+1)}><Plus className="h-4 w-4" aria-hidden="true"/></button>
     </div>:<span className="text-xs text-muted-foreground">{copy.itemsCount(p.line.quantity)}</span>}
     {(type==="cart"&&!p.available)&&<button type="button" className="btn-quiet" onClick={()=>setLineQuantity(market,id,0)}>{copy.remove}</button>}
    </div>
    {p.available&&p.line.quantity>most&&<p className="mt-2 text-xs font-semibold leading-6 text-destructive" data-line-limit="">{copy.lineLimit(most)}</p>}
    {id===nudged&&<button type="button" onClick={()=>setLineQuantity(market,id,p.line.quantity+1)} className="btn-quiet mt-2 gap-1.5 bg-gold-soft px-3 text-start text-xs text-gold-foreground hover:bg-gold/40" data-quantity-nudge=""><Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true"/>{severalPieces(p.nextTotal,p.line.quantity+1,market)}</button>}
   </div>
  </li>;})}</ul>;

 const blockedNote=priced.blocked&&<ClosedProducts className={type==="checkout"?"mb-4":""} text={copy.cartClosed(closedNames(closedHere))} count={closedNames(closedHere).length} label={copy.removeAndGoOn} onRemove={()=>goOnWithout(closedHere)}/>;
 const ownerLine=ownerTest&&<Notice tone="owner" className="mb-4" data-owner-test="">{copy.ownerTestMode}</Notice>;
 if(type==="cart")return <section key="cart" className={CART_FRAME+" "+(hasOrderBar?"pb-28":"pb-10")} data-shop-cart="" data-ordering={checkoutOn===null?"unknown":canOrder?"on":"off"}>
  <h1 className="ym-h2 mb-4">{copy.cartTitle} <span className="font-sans text-sm font-normal text-muted-foreground">· {copy.itemsCount(cartCount(cart))}</span></h1>
  {orderingOff&&<Notice className="mb-5" data-ordering-soon="">{orderingPaused(market)?copy.orderingPaused:copy.orderingSoon}</Notice>}
  {ownerLine}
  {/* Phones: her products, then the total at the door, then what she might add (25 Dec 2026: the total used to come
      after the suggestions, three screens down). From 1024 px the summary stands beside both. */}
  <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
   <div className="min-w-0 lg:col-start-1">{list}</div>
   <div className="space-y-3 lg:sticky lg:top-28 lg:col-start-2 lg:row-span-2 lg:row-start-1" data-cart-side="">{summary}
    {blockedNote}
    {canOrder&&<a href={path+"/checkout"} className="btn-primary hidden w-full md:flex" data-continue="">{copy.continueToOrder}<ArrowLeft className="h-4 w-4" aria-hidden="true"/></a>}
   </div>
   <div className="min-w-0 lg:col-start-1 lg:row-start-2">
    {pairs.length>0&&<section aria-label={copy.pairCartTitle} className="mb-6"><h2 className="ym-h3 mb-3">{copy.pairCartTitle}</h2><ul className="grid gap-2">{pairs.map(p=><PairRow key={p.bundle.id} market={market} pair={p} source="cart_pair" named/>)}</ul></section>}
    {plainAdds.length>0&&<section aria-label={copy.addOnsTitle}><h2 className="ym-h3 mb-3">{copy.addOnsTitle}</h2><ul className="grid gap-2">{(()=>{let noted=false;return plainAdds.map(item=>{const closes=fd.offered&&!fd.free&&fd.left>0n&&BigInt(item.price_minor)>=fd.left;
     // One "completes free delivery" note, on the first suggestion that does it: the same line on every row read as noise (6 Dec 2026, four new stores).
     const note=closes&&!noted;if(note)noted=true;
     return <AddOnRow key={item.listing_id} item={item} market={market} source={closes?"cart_free_delivery":"cart_add_on"} {...(note?{note:copy.reachesFreeDelivery}:{})}/>;});})()}</ul></section>}
   </div>
  </div>
  {/* "Picked for you", after everything of the cart itself and never between her and the order button (picks.ts). */}
  {suggested.current&&<SafePart name="cart_picks"><div className="-mx-4 mt-8 sm:-mx-6 lg:-mx-8"><PicksForYou market={market} skip={shownIds} where="cart"/></div></SafePart>}
  {hasOrderBar&&<div className="ym-order-bar md:hidden" data-order-bar="cart">
   <div className="mx-auto flex max-w-xl items-center gap-3"><div className="min-w-0 flex-1"><p className="text-2xs text-muted-foreground">{copy.totalAtDoor}</p><p className="ym-price text-lg leading-6">{formatPrice(total,market)}</p></div>
    <a href={path+"/checkout"} className="btn-primary min-w-[9.5rem] flex-none">{copy.continueToOrder}</a></div>
  </div>}
 </section>;

 // Until we know ordering is possible nothing of the form is drawn (and with ordering off she is already on her way to the cart).
 if(!canOrder)return <section className="mx-auto max-w-3xl px-4 py-8" aria-busy="true" data-shop-checkout="waiting"><div className="ym-skeleton h-8 w-32"/><div className="ym-skeleton mt-6 h-40"/></section>;
 return <section className="mx-auto max-w-5xl px-4 pb-32 pt-6 sm:px-6 md:pb-16 lg:px-8" data-shop-checkout="">
  <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4"><h1 className="ym-h2">{pageCopy(market).checkoutEyebrow}</h1><a href={path+"/cart"} className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">{copy.backToCart}</a></div>
  {ownerLine}
  {blockedNote}
  {/* Phones: what she is ordering and what she pays at the door, before the first field; the full summary is below the form. */}
  <a href="#order-summary" className="ym-card mb-4 flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 lg:hidden" data-order-glance="">
   <span className="min-w-0 text-sm"><span className="font-semibold">{copy.orderSummary}</span><span className="text-muted-foreground"> · {copy.itemsCount(cartCount(cart))}</span></span>
   <span className="flex shrink-0 items-center gap-2">{/* On a phone the bar at the bottom of the screen already shows this total. */}<span className="hidden text-end md:block"><span className="block text-2xs text-muted-foreground">{copy.totalAtDoor}</span><span className="ym-price block leading-6">{formatPrice(shownTotal,market)}</span></span><ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true"/></span>
  </a>
  <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
   <div className="ym-card p-4 sm:p-6"><CodCheckoutForm keep market={market} onValidityChange={order.setFormValid} onChange={order.setForm} onConsent={order.setConsent} serverErrors={serverErrors} reveal={reveal} region={order.regions.length>0?<OrderRegionField market={market} order={order}/>:undefined}
     basket={{market,slugs:cart.lines.map(l=>l.slug),value_minor:String(total),quantity:cartCount(cart)}}/>
    <button type="button" disabled={!canSend} aria-disabled={!canSend} aria-busy={sending} onClick={()=>void confirmOrder()} data-submit-order="" data-checkout={checkoutOn?"on":ownerTest?"owner-test":"off"} data-form-valid={formValid} className="btn-primary mt-5 hidden w-full disabled:opacity-60 md:flex">{sending?copy.orderSending:server?priceWords.goOn:copy.sendOrder}</button>
    {notice&&(order.closed.length>0?<div ref={closedBox}><ClosedProducts className="mt-3" text={notice} count={closedNames(order.closed).length} label={copy.removeAndGoOn} onRemove={()=>goOnWithout(order.closed)}/></div>
     :<Notice alert className="mt-3 font-medium" data-order-notice="">{notice}</Notice>)}
    {notice===copy.orderRefused&&<a href={"/"+market+"/info/help#message"} className="btn-outline btn-compact mt-3" data-order-write="">{copy.orderRefusedWrite}</a>}
   </div>
   <div id="order-summary" className="scroll-mt-28 space-y-3 lg:sticky lg:top-28"><h2 className="ym-h3">{copy.orderSummary}</h2>{list}{summary}</div>
  </div>
  {/* Phones: the one floating thing on this page is the send bar (total + the button). */}
  <div className="ym-order-bar md:hidden" data-order-bar="checkout">
   <div className="mx-auto flex max-w-xl items-center gap-3"><div className="min-w-0 flex-1"><p className="text-2xs text-muted-foreground">{copy.totalAtDoor}</p><p className="ym-price text-lg leading-6">{formatPrice(shownTotal,market)}</p></div>
    <button type="button" disabled={!canSend} aria-disabled={!canSend} aria-busy={sending} onClick={()=>void confirmOrder()} data-submit-order="mobile" className="btn-primary min-w-[9.5rem] flex-none disabled:opacity-60">{sending?copy.orderSending:server?priceWords.goOn:copy.sendOrder}</button></div>
  </div>
 </section>;
}
