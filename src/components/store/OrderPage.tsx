import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {ArrowLeft,Check,Copy} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {pageCopy} from "@/lib/store/page-copy";
import {shopCopy} from "@/lib/store/shop-copy";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {formatPrice} from "@/lib/store/public-catalog";
import {useOfferVersions} from "@/lib/store/offer-source";
import {copyText} from "@/lib/store/copy-text";
import {fetchCheckoutState,orderingPaused,placedOrder,type PlacedOrder} from "@/lib/store/order-client";
import {fetchOrderStatus,orderKey,orderNumberOf,type OrderStatusAnswer,type PublicStatus} from "@/lib/store/order-status";
import {fetchOwnerTestMode} from "@/lib/store/owner-session";
import {oneStepOn} from "@/lib/store/one-step-order";
import {placedPicture,type PictureId} from "@/lib/store/picture-places";
import {StoreFrame} from "./StoreChrome";
import {GuideSays,GuideTag} from "./GuideMoment";
import {PlacePicture} from "./PlacePicture";
import {Crumbs,Notice} from "./PageParts";
import {FollowLinks} from "./FollowLinks";
import {OrderRoad} from "./OrderRoad";
import {OrderStatusTimeline} from "./OrderStatusTimeline";
import {OrderLookupForm} from "./OrderLookupForm";
// A delivered order's rating (one-step-order.ts): downloaded only where it is drawn.
const OrderRating=lazy(()=>import("./OrderRating"));
const ON_ITS_WAY:ReadonlySet<PublicStatus>=new Set(["confirmed","shipped","delivered"]);

/** The order number with its copy button: one tap, and the button says that it worked. */
function OrderNumber({market,number}:{market:MarketCode;/** Not known yet: the server's own page keeps the room. */number:string|null}){
 const shop=shopCopy(market),[copied,setCopied]=useState(false),timer=useRef<ReturnType<typeof setTimeout>>(undefined),shown=useRef<HTMLElement>(null);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const copy=async()=>{if(!number||!await copyText(number,shown.current))return;setCopied(true);clearTimeout(timer.current);timer.current=setTimeout(()=>setCopied(false),4000);};
 return <div>
  <p className="text-sm text-muted-foreground" id={number?"order-number":undefined}>{shop.orderNumberLabel}</p>
  <div className="mt-1 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1">
   <p className="font-display text-2xl font-extrabold tracking-wide">{number?<bdi dir="ltr" className="select-all" ref={shown}>{number}</bdi>:<span className="ym-skeleton block h-7 w-36"/>}</p>
   <button type="button" onClick={()=>void copy()} className={"btn-outline btn-compact shrink-0 "+(copied?"text-success":"")} aria-describedby="order-number" data-copy-order="">{copied?<Check className="h-4 w-4" aria-hidden="true"/>:<Copy className="h-4 w-4" aria-hidden="true"/>}<span aria-live="polite">{copied?shop.orderCopied:shop.orderCopy}</span></button>
  </div>
  <p className="mt-1 text-xs leading-6 text-muted-foreground">{shop.orderKeepNumber}</p>
 </div>;
}
/** What happens next, in three short steps. Every line is the dictionary's own; an order that is looked at first is not promised a confirmation call. */
function NextSteps({market,review}:{market:MarketCode;review:boolean}){
 const shop=shopCopy(market),service=customerServiceCopy[market];
 const steps:{id:string;title:string;lines:string[]}[]=[
  {id:"call",title:review?shop.orderStepReview:shop.orderStepCall,lines:[review?shop.orderUnderReview:shop.orderUnknownCaller,shop.orderPhoneNear]},
  {id:"delivery",title:shop.orderStepDelivery,lines:[service.delivery]},
  {id:"pay",title:shop.orderStepPay,lines:[service.orderNote].filter(Boolean)},
 ];
 return <ol className="mt-4 space-y-3 text-sm leading-6" data-order-next-steps="">{steps.map(({id,title,lines},i)=><li key={id} className="flex items-start gap-3" data-next={id}>
  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-soft text-xs font-bold text-success" aria-hidden="true">{i+1}</span>
  <span className="min-w-0"><span className="block font-bold text-heading">{title}</span>{lines.map(l=><span key={l} className="text-muted-foreground">{l} </span>)}
   {id==="call"&&service.callHours&&<span className="block text-muted-foreground" data-next="hours">{shop.orderCallHours(service.callHours)}</span>}</span>
 </li>)}</ol>;
}
/** The band at the top of every order page: the heading, and «هنا» small beside it. */
function OrderBand({market,title,says,figure,done}:{market:MarketCode;title:string;says?:string|undefined;figure:PictureId;/** An order received: emerald, with a tick. */done:boolean}){
 return <div className={"flex items-end justify-between gap-4 px-5 pt-4 sm:justify-start sm:gap-8 sm:px-8 "+(done?"bg-emerald-soft":"bg-blush")} data-guide-panel={figure}>
  <div className="min-w-0 self-center pb-4">
   <h1 className="ym-h2 flex items-center gap-2.5">{done&&<span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-success text-primary-foreground sm:h-10 sm:w-10" aria-hidden="true"><Check className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={3}/></span>}{title}</h1>
   {says&&placedPicture(figure)&&<GuideSays className="mt-3 w-fit max-w-sm">{says}</GuideSays>}
  </div>
  {placedPicture(figure)&&<span className="inline-flex shrink-0 flex-col items-center gap-1 pb-2" data-guide-moment={figure}><PlacePicture id={figure} sizes="(max-width: 639px) 60px, 80px" first className="h-28 w-auto object-contain"/><GuideTag/></span>}
 </div>;
}
/**
 * The thank-you page (owner, 1 Jan 2027): thanks, the number and the total at first sight, then what happens next, then the store's accounts.
 * `placed` null: the server's own copy of this page. It is shown before the page's code runs, only where this tab has just placed
 * the order in the address (orderPlacedPrecheck), so nothing moves when the number arrives.
 */
function OrderThanks({market,placed,tracked}:{market:MarketCode;placed:PlacedOrder|null;tracked:OrderStatusAnswer|null}){
 const shop=shopCopy(market),pc=pageCopy(market),review=placed?.next==="review",moved=!!tracked&&tracked.status!=="placed";
 const onWay=!!tracked&&ON_ITS_WAY.has(tracked.status)&&!!placedPicture("guide-delivery");
 return <div className="overflow-hidden rounded-media border bg-card shadow-soft">
  <OrderBand market={market} done={!moved||onWay} title={moved?shop.orderStatusTitle:shop.orderThanksTitle} figure={onWay?"guide-delivery":moved?"guide-standing":"order-received"} says={onWay?pc.guideMoments.onWay:moved?undefined:pc.guideMoments.placed}/>
  <div className="grid gap-x-8 gap-y-5 p-5 sm:px-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:grid-rows-[auto_1fr]" {...(placed?{"data-order-placed":""}:{})}>
   <div>
    <OrderNumber market={market} number={placed?.order_number??null}/>
    <div className="mt-3 rounded-card bg-surface px-4 py-3">
     <p className="flex min-h-7 items-baseline justify-between gap-3 text-sm"><span>{shop.totalAtDoor}</span>{placed?<span className="ym-price text-xl">{formatPrice(BigInt(placed.total_minor),market)}</span>:<span className="ym-skeleton h-6 w-20"/>}</p>
     <p className="mt-1 text-xs leading-6 text-muted-foreground" data-safe-pay="">{shop.orderSafePay}</p>
    </div>
    {/* Owner only: this tab placed an owner test order. A shopper never sees this line. */}
    {placed?.test&&<Notice tone="owner" className="mt-3" data-owner-test-order="">{shop.ownerTestPlaced}</Notice>}
   </div>
   {moved?<div className="md:row-span-2"><OrderStatusTimeline market={market} order={tracked} numbered={false}/></div>
    :<section aria-labelledby={"order-next"+(placed?"":"-wait")} className="border-t border-border pt-4 md:row-span-2 md:border-0 md:pt-0">
     <h2 id={"order-next"+(placed?"":"-wait")} className="ym-h3">{shop.orderNextTitle}</h2>
     {!review&&<OrderRoad market={market}/>}
     <NextSteps market={market} review={review}/>
    </section>}
   {/* Beside the steps on a computer, under them on a phone. */}
   <div className="flex flex-col gap-4 border-t border-border pt-4 md:items-start">
    <FollowLinks market={market} className="md:items-start"/>
    <a href={"/"+market+"#discover"} className="btn-outline w-full md:w-auto" data-browse="">{pc.browseSections} <ArrowLeft className="h-4 w-4" aria-hidden="true"/></a>
   </div>
  </div>
 </div>;
}

export function OrderPage({market}:{market:MarketCode}){
 const offers=useOfferVersions(market);
 // An order just placed in this tab: the page thanks her and shows the number (nothing personal is kept).
 const [placed,setPlaced]=useState<PlacedOrder|null>(null),[checkoutOn,setCheckoutOn]=useState(false),[paused,setPaused]=useState(false);
 // The owner finds his own test order in a closed store too (1 Jan 2027): nobody else is offered the look-up there.
 const [owner,setOwner]=useState(false);
 useEffect(()=>{let live=true;if(offers.state==="off")void fetchOwnerTestMode(market).then(on=>{if(live)setOwner(on);});return()=>{live=false;};},[market,offers.state]);
 // The order's status, for the browser that placed it (it holds the order's event id). Nothing to show: the look-up.
 const [tracked,setTracked]=useState<OrderStatusAnswer|null>(null);
 // The status the look-up form found, on any other device.
 const [lookedUp,setLookedUp]=useState<PublicStatus|null>(null);
 // The order number in the address, when it is one of this store's: the look-up form starts with it.
 const [addressNumber,setAddressNumber]=useState("");
 // The id only this browser holds: a delivered order is rated with it (OrderRating).
 const [rateKey,setRateKey]=useState<string|null>(null),[hydrated,setHydrated]=useState(false);
 useEffect(()=>{
  const id=decodeURIComponent(window.location.pathname.split("/").filter(Boolean).pop()??"");setPlaced(placedOrder(market,id));setHydrated(true);
  const number=orderNumberOf(market,id),key=number?orderKey(market,number):null;setAddressNumber(number??"");setRateKey(key);
  let live=true;
  // Any other device: the order number and the phone the order was placed with (OrderLookupForm). Offered only in a
  // store whose order submission is on: while it is off no order exists, and a form that can find nothing is not shown.
  if(offers.state==="off")void fetchCheckoutState(market).then(on=>{if(live){setCheckoutOn(on);setPaused(orderingPaused(market));}});
  // Together with the thank-you (31 Dec 2026): on a busy phone the status alone was painted first, for a tenth of a second.
  if(number&&key)void fetchOrderStatus(market,number,key).then(a=>{if(live){setPlaced(placedOrder(market,id));setTracked(a);}});
  return()=>{live=false;};
 },[market,offers.state]);
 // The head script's mark has done its work once the page draws itself.
 useEffect(()=>{if(hydrated)document.documentElement.removeAttribute("data-order-placed");},[hydrated]);
 const path="/"+market,pc=pageCopy(market),shop=shopCopy(market),copy=customerServiceCopy[market];
 const status=tracked?.status??lookedUp,searching=!tracked,onWay=!!status&&ON_ITS_WAY.has(status)&&!!placedPicture("guide-delivery");
 const rating=tracked?.status==="delivered"&&rateKey&&oneStepOn(market)&&<Suspense fallback={null}><OrderRating market={market} orderNumber={tracked.order_number} eventId={rateKey}/></Suspense>;
 const crumbs=<Crumbs market={market} crumbs={[{label:pc.orderEyebrow}]} className="mb-1"/>;
 const thanks=<>{crumbs}<OrderThanks market={market} placed={placed} tracked={tracked}/>{rating&&<div className="mx-auto max-w-2xl">{rating}</div>}
  <p className="mt-3 px-1"><a href={path+"/info/shipping-returns"} className="ym-link text-xs">{pc.policiesLink}</a></p></>;
 const look=<div className="mx-auto max-w-3xl">{crumbs}<div className="overflow-hidden rounded-media border bg-card shadow-soft">
  <OrderBand market={market} done={onWay} title={status?shop.orderStatusTitle:pc.orderTitle} figure={onWay?"guide-delivery":"guide-standing"} says={onWay?pc.guideMoments.onWay:(checkoutOn||paused)&&!status?pc.guideMoments.order:undefined}/>
  <div className="p-5 sm:p-8">
   {/* The steps the order site reported. */}
   {tracked&&<OrderStatusTimeline market={market} order={tracked}/>}
   {rating}
   {searching&&!lookedUp&&<p className="ym-body">{copy.tracking}</p>}
   {/* A pause for new orders (a late sync) never hides the orders that were placed. */}
   {(checkoutOn||paused||owner)&&searching&&<OrderLookupForm market={market} initialNumber={addressNumber} onStatus={setLookedUp} key={addressNumber}/>}
   {searching&&!(checkoutOn||paused)&&<p className="mt-2 text-sm leading-7" data-order-check="">{pc.orderCheckNumber}</p>}
   <div className="mt-6 flex flex-wrap gap-3">
    {/* The order lookup already holds the one main button of this screen («عرض حالة الطلب»): the way back to the store stays quiet beside it. */}
    <a href={path+"#discover"} className={searching?"btn-outline":"btn-primary"} data-browse="">{pc.browseSections} <ArrowLeft className="h-4 w-4" aria-hidden="true"/></a>
    {/* An order that was not found: the way to write to the store stands beside the way back. */}
    {searching&&<a href={path+"/info/help"} className="btn-outline" data-order-help="">{pc.helpCentre}</a>}
   </div>
   <p className="mt-4"><a href={path+"/info/shipping-returns"} className="ym-link text-xs">{pc.policiesLink}</a></p>
  </div>
 </div></div>;
 return <StoreFrame market={market} here={null} followed={!!placed}><section className="mx-auto max-w-5xl px-4 pb-12 pt-1 sm:px-6 lg:px-8">
  {hydrated?placed?thanks:look:<><div data-order-wait="">{thanks}</div><div data-order-look="">{look}</div></>}
 </section></StoreFrame>;
}
