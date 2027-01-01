import {placedPicture,type PictureId} from "@/lib/store/picture-places";
import {GuideMoment} from "./GuideMoment";
import {pageCopy} from "@/lib/store/page-copy";
import {ArrowLeft,ShoppingBag,PackageSearch,ShieldCheck,Search} from "lucide-react";
import {StoreFrame} from "./StoreChrome";
import {img} from "@/lib/store/images";
import {CART_FIGURE_SIZES,CART_PHOTO,CART_PHOTO_SIZES} from "@/lib/store/cart-photo";
import {editorialSrcSet} from "@/lib/store/editorial-srcset";
import type {MarketCode} from "@/lib/store/markets";
import {marketExperience} from "@/lib/store/market-experience";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {offerFixturesRequested,previewCatalogActive,useOfferVersions} from "@/lib/store/offer-source";
import {useOfferCart} from "@/lib/store/offer-cart";
import {lazy,Suspense,useEffect,useState} from "react";
import {fetchCheckoutState,orderingPaused,placedOrder,whenItOpens,type PlacedOrder} from "@/lib/store/order-client";
import {shopCopy} from "@/lib/store/shop-copy";
import {formatPrice} from "@/lib/store/public-catalog";
import {fetchOrderStatus,orderKey,orderNumberOf,type OrderStatusAnswer,type PublicStatus} from "@/lib/store/order-status";
import {OrderStatusTimeline} from "./OrderStatusTimeline";
import {OrderLookupForm} from "./OrderLookupForm";
import {Crumbs,Notice} from "./PageParts";
import {FollowLinks} from "./FollowLinks";
import {OrderRoad} from "./OrderRoad";
import {oneStepOn} from "@/lib/store/one-step-order";
// The one-step order's thank-you lines and rating (one-step-order.ts, off): downloaded only where they are drawn.
const OrderNext=lazy(()=>import("./OrderNext"));
const OrderRating=lazy(()=>import("./OrderRating"));
const OfferCartPage=lazy(()=>import("@/components/preview/OfferCartPage").then(m=>({default:m.OfferCartPage})));
const ShopCartPage=lazy(()=>import("./ShopCartPage").then(m=>({default:m.ShopCartPage})));
// As tall as the screen (3 Dec: a short skeleton put the footer on screen; when the cart arrived the footer jumped down,
// layout shift 0.59-0.69 on every cart page). Now the footer starts below the fold and nothing visible moves.
const cartFallback=<div className="mx-auto min-h-[calc(100svh-4rem)] max-w-3xl px-4 py-8" aria-busy="true" data-cart-skeleton=""><div className="ym-skeleton h-8 w-32"/><div className="ym-skeleton mt-6 h-64 sm:h-[480px]"/><div className="ym-skeleton mt-6 h-24"/></div>;
import {fetchOwnerTestMode} from "@/lib/store/owner-session";
import {readCart,useShopCart} from "@/lib/store/shop-cart";
const content={cart:{image:CART_PHOTO,icon:ShoppingBag},checkout:{image:img["cat-kitchen"],icon:ShieldCheck},order:{image:img["cat-organize"],icon:PackageSearch}} as const;
const ON_ITS_WAY:ReadonlySet<PublicStatus>=new Set(["confirmed","shipped","delivered"]);
export function StoreCommerceGuard({market,type}:{market:MarketCode;type:keyof typeof content}){
 // Approved offer versions (isolated fixture mode only, for now) replace the empty
 // state when this market's cart holds selections. Orders are never submitted.
 const offers=useOfferVersions(market),offerCart=useOfferCart(market);
 // Released products chosen in this browser: the real cart and order form (order submission itself stays off).
 const shopCart=useShopCart(market);
 // An order just placed in this tab: the order page thanks her and shows the number (nothing personal is kept).
 // The store's accounts stay out of the footer where nothing may lead away from the order (cart, order form) and where the thank-you page shows them itself.
 const [placed,setPlaced]=useState<PlacedOrder|null>(null),[checkoutOn,setCheckoutOn]=useState(false),[paused,setPaused]=useState(false);
 // The owner finds his own test order in a closed store too (1 Jan 2027): nobody else is offered the look-up there.
 const [owner,setOwner]=useState(false);
 useEffect(()=>{let live=true;if(type==="order"&&offers.state==="off")void fetchOwnerTestMode(market).then(on=>{if(live)setOwner(on);});return()=>{live=false;};},[market,type,offers.state]);
 const quiet=type!=="order"||!!placed;
 // The order's status, for the browser that placed it (it holds the order's event id). Nothing to show: today's page.
 const [tracked,setTracked]=useState<OrderStatusAnswer|null>(null);
 // The status the look-up form found, on any other device.
 const [lookedUp,setLookedUp]=useState<PublicStatus|null>(null);
 // The order number in the address, when it is one of this store's: the look-up form starts with it.
 const [addressNumber,setAddressNumber]=useState("");
 // The id only this browser holds: a delivered order is rated with it (OrderRating).
 const [rateKey,setRateKey]=useState<string|null>(null);
 useEffect(()=>{
  if(type==="order"){const id=decodeURIComponent(window.location.pathname.split("/").filter(Boolean).pop()??"");setPlaced(placedOrder(market,id));
   const number=orderNumberOf(market,id),key=number?orderKey(market,number):null;setAddressNumber(number??"");setRateKey(key);
   let live=true;
   // Any other device: the order number and the phone the order was placed with (OrderLookupForm). Offered only in a
   // store whose order submission is on: while it is off no order exists, and a form that can find nothing is not shown.
   if(offers.state==="off")void fetchCheckoutState(market).then(on=>{if(live){setCheckoutOn(on);setPaused(orderingPaused(market));}});
   // Together with the thank-you (31 Dec 2026): on a busy phone the status alone was painted first, for a tenth of a second.
   if(number&&key)void fetchOrderStatus(market,number,key).then(a=>{if(live){setPlaced(placedOrder(market,id));setTracked(a);}});
   return()=>{live=false;};}
  // Preview and fixture pages never contact the database.
  if(offers.state!=="off")return;
  let live=true;void fetchCheckoutState(market).then(on=>{if(live){setCheckoutOn(on);setPaused(orderingPaused(market));}});return()=>{live=false;};
 },[market,type,offers.state]);
 useEffect(()=>!checkoutOn&&offers.state==="off"&&type!=="order"?whenItOpens(market,()=>setCheckoutOn(true)):undefined,[market,type,offers.state,checkoutOn]);
 // The order page with nothing to order (an old link, an emptied cart) goes back to the cart; nobody lands on a form that cannot be sent.
 // (Read from storage here: the hook's cart is empty on the first paint, before the stored cart arrives.)
 // Never in the preview or fixture catalogue, which has its own cart and order page.
 useEffect(()=>{if(type==="checkout"&&offers.state==="off"&&!offerFixturesRequested&&!previewCatalogActive()&&!readCart(market).lines.length)window.location.replace("/"+market+"/cart");},[type,offers.state,market]);
 // The stored cart arrives after the first paint. Until then the cart and order pages show a skeleton, not the
 // "your cart is empty" page for a moment (seen on staging, 30 Nov).
 const [hydrated,setHydrated]=useState(false);
 // Once the page code runs it draws the cart itself; the head script's mark is no longer needed (and must not show the
 // empty cart for a moment after she adds products and comes back without reloading).
 useEffect(()=>{setHydrated(true);document.documentElement.removeAttribute("data-cart-empty");},[]);
 if(type!=="order"&&offers.state==="ready"&&offerCart.lines.length)return <StoreFrame market={market} focused={type==="checkout"} here={type==="cart"?"cart":null} followed={quiet}><Suspense fallback={cartFallback}><OfferCartPage market={market} type={type} versions={offers.versions}/></Suspense></StoreFrame>;
 if(type!=="order"&&offers.state==="off"&&shopCart.lines.length)return <StoreFrame market={market} focused={type==="checkout"} here={type==="cart"?"cart":null} followed={quiet}><Suspense fallback={cartFallback}><ShopCartPage market={market} type={type}/></Suspense></StoreFrame>;
 const entry=content[type],Icon=entry.icon,path="/"+market,pc=pageCopy(market);
 const words={cart:{eyebrow:pc.cartEyebrow,title:pc.cartTitle,alt:pc.cartAlt},checkout:{eyebrow:pc.checkoutEyebrow,title:pc.checkoutTitle,alt:pc.checkoutAlt},order:{eyebrow:pc.orderEyebrow,title:pc.orderTitle,alt:pc.orderAlt}}[type];
 const copy=customerServiceCopy[market],shop=shopCopy(market);
 const status=tracked?.status??lookedUp;
 // An order on its way (or arrived): the guide with the parcel. A cancelled, refused or lost order keeps the plain picture.
 const figure:PictureId=status&&ON_ITS_WAY.has(status)&&placedPicture("guide-delivery")?"guide-delivery":placed?"order-received":type==="cart"?"empty-cart":"guide-standing";
 const says=placed?pc.guideMoments.placed:figure==="guide-delivery"?pc.guideMoments.onWay:type==="cart"?pc.guideMoments.cart:type==="order"&&(checkoutOn||paused)&&!status?pc.guideMoments.order:undefined;
 const page=<section className="mx-auto max-w-6xl px-4 pb-16 pt-3 sm:px-6 lg:px-8">
   <Crumbs market={market} crumbs={[{label:words.eyebrow}]} className="mb-2 sm:mb-4"/>
   <div className="grid overflow-hidden rounded-media border bg-card shadow-soft md:grid-cols-2">
    {/* The guide stands on a soft panel: thumbs up for an order received, her empty basket for an empty cart. Without her pictures the old photograph stays. */}
    {placedPicture(figure)?<div className="flex items-end justify-center bg-blush px-6 pb-3 pt-4 md:min-h-[480px] md:pt-10" data-guide-panel={figure}><GuideMoment id={figure} sizes={CART_FIGURE_SIZES} first says={says} figure="h-40 w-auto object-contain sm:h-52 md:h-[26rem]"/></div>
    :<img src={entry.image} srcSet={editorialSrcSet(entry.image)} sizes={CART_PHOTO_SIZES} alt={words.alt} width={1200} height={800} fetchPriority="high" className="h-36 w-full object-cover sm:h-64 md:h-full md:min-h-[480px]"/>}
    <div className="flex flex-col justify-center p-5 sm:p-12">
     <span className="mb-5 hidden h-14 w-14 place-items-center rounded-card bg-primary-soft text-primary sm:grid" aria-hidden="true"><Icon className="h-7 w-7"/></span>
     <p className="ym-eyebrow">{words.eyebrow}</p>
     <h1 className="ym-h1 mt-1.5">{placed?shop.orderThanksTitle:status?shop.orderStatusTitle:words.title}</h1>
     {placed&&<div className="mt-5 rounded-card border border-border bg-surface p-4" data-order-placed="">
      <p className="text-sm text-muted-foreground">{shop.orderNumberLabel}</p><p className="mt-1 font-display text-2xl font-extrabold tracking-wide"><bdi dir="ltr">{placed.order_number}</bdi></p>
      <p className="mt-3 flex items-baseline justify-between gap-3 border-t border-border pt-3 text-sm"><span>{shop.totalAtDoor}</span><span className="ym-price text-lg">{formatPrice(BigInt(placed.total_minor),market)}</span></p>
      {placed.next!=="review"&&(!tracked||tracked.status==="placed")&&<OrderRoad market={market}/>}
      <p className="mt-1 text-xs leading-6 text-muted-foreground" data-safe-pay="">{shop.orderSafePay}</p>
      {oneStepOn(market)?<Suspense fallback={<div className="mt-3 min-h-40"/>}><OrderNext market={market} review={placed.next==="review"}/></Suspense>
       :<p className="mt-3 text-sm leading-7">{placed.next==="review"?shop.orderUnderReview:shop.orderThanksBody}</p>}
      <p className="mt-1 text-xs leading-6 text-muted-foreground">{shop.orderKeepNumber}</p>
      {/* Owner only: this tab placed an owner test order. A shopper never sees this line. */}
      {placed.test&&<Notice tone="owner" className="mt-3" data-owner-test-order="">{shop.ownerTestPlaced}</Notice>}
     </div>}
     {placed&&<FollowLinks market={market}/>}
     {/* The steps the order site reported. Right after ordering, the thank-you above already says "placed". */}
     {type==="order"&&tracked&&!(placed&&tracked.status==="placed")&&<OrderStatusTimeline market={market} order={tracked} numbered={!placed}/>}
     {type==="order"&&tracked?.status==="delivered"&&rateKey&&oneStepOn(market)&&<Suspense fallback={null}><OrderRating market={market} orderNumber={tracked.order_number} eventId={rateKey}/></Suspense>}
     {/* The "not open yet" line is for a market whose order submission is still switched off. */}
     {!placed&&!tracked&&(type==="order"||!checkoutOn)&&<p className="mt-3 text-sm leading-7 text-muted-foreground sm:mt-5 sm:text-base sm:leading-8">{type==="order"?copy.tracking:paused?shop.orderingPaused:copy.preCheckoutNotice}</p>}
     {/* A pause for new orders (a late sync) never hides the orders that were placed. */}
     {type==="order"&&(checkoutOn||paused||owner)&&!placed&&!tracked&&<OrderLookupForm market={market} initialNumber={addressNumber} onStatus={setLookedUp} key={addressNumber}/>}
     {type==="order"&&!placed&&!tracked&&!(checkoutOn||paused)&&<p className="mt-2 text-sm leading-7" data-order-check="">{pc.orderCheckNumber}</p>}
     {type!=="order"&&<p className="mt-2 text-sm">{copy.payment}</p>}
     <div className="mt-6 flex flex-wrap gap-3 sm:mt-8">
      {/* The order lookup already holds the one main button of this screen («عرض حالة الطلب»): the way back to the store stays quiet beside it. */}
      <a href={path+"#discover"} className={type==="order"&&!placed&&!tracked?"btn-outline":"btn-primary"} data-browse="">{pc.browseSections} <ArrowLeft className="h-4 w-4" aria-hidden="true"/></a>
      {/* An order that was not found: the way to write to the store stands beside the way back (it offered only browsing and search). */}
      {type==="order"&&!placed&&!tracked?<a href={path+"/info/help"} className="btn-outline" data-order-help="">{pc.helpCentre}</a>
       :<button type="button" onClick={()=>document.dispatchEvent(new CustomEvent("yawmiyati:open-search"))} className="btn-outline"><Search className="h-4 w-4" aria-hidden="true"/> {pc.searchStore}</button>}
     </div>
     <p className="mt-4 text-xs leading-6 text-muted-foreground sm:mt-6"><a href={path+"/info/shipping-returns"} className="ym-link text-xs">{pc.policiesLink}</a></p>
    </div>
   </div>
  </section>;
 // The stored cart is read in the browser. Before that, the server's page holds both the skeleton and the empty
 // cart, and the head script (cartPhotoPrecheck) marks <html data-cart-empty> when this browser's cart is empty, so
 // the empty cart and its photo show at once instead of after the page's code has run (cart LCP 4.5 s, 5 Dec:
 // 2 s of it waiting for that code). A cart with products keeps the skeleton until its lines are drawn.
 if(type!=="order"&&!hydrated)return <StoreFrame market={market} focused={type==="checkout"} here={type==="cart"?"cart":null} followed={quiet}>
  <div data-cart-pending="">{cartFallback}</div>
  {type==="cart"&&<div data-cart-ssr-empty="">{page}</div>}
 </StoreFrame>;
 return <StoreFrame market={market} here={type==="cart"?"cart":null} followed={quiet}>{page}</StoreFrame>;
}
