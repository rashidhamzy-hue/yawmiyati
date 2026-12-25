import {pageCopy} from "@/lib/store/page-copy";
import {ArrowLeft,ShoppingBag,PackageSearch,ShieldCheck,Search} from "lucide-react";
import {StoreFrame} from "./StoreChrome";
import {img} from "@/lib/store/images";
import {CART_PHOTO,CART_PHOTO_SIZES} from "@/lib/store/cart-photo";
import {editorialSrcSet} from "@/lib/store/editorial-srcset";
import type {MarketCode} from "@/lib/store/markets";
import {marketExperience} from "@/lib/store/market-experience";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {offerFixturesRequested,previewCatalogActive,useOfferVersions} from "@/lib/store/offer-source";
import {useOfferCart} from "@/lib/store/offer-cart";
import {lazy,Suspense,useEffect,useState} from "react";
import {fetchCheckoutState,placedOrder,type PlacedOrder} from "@/lib/store/order-client";
import {shopCopy} from "@/lib/store/shop-copy";
import {formatPrice} from "@/lib/store/public-catalog";
import {fetchOrderStatus,orderKey,orderNumberOf,type OrderStatusAnswer} from "@/lib/store/order-status";
import {OrderStatusTimeline} from "./OrderStatusTimeline";
const OfferCartPage=lazy(()=>import("@/components/preview/OfferCartPage").then(m=>({default:m.OfferCartPage})));
const ShopCartPage=lazy(()=>import("./ShopCartPage").then(m=>({default:m.ShopCartPage})));
// As tall as the screen (3 Dec: a short skeleton put the footer on screen; when the cart arrived the footer jumped down,
// layout shift 0.59-0.69 on every cart page). Now the footer starts below the fold and nothing visible moves.
const cartFallback=<div className="mx-auto min-h-[calc(100svh-4rem)] max-w-3xl px-4 py-8" aria-busy="true" data-cart-skeleton=""><div className="ym-skeleton h-8 w-32"/><div className="ym-skeleton mt-6 h-64 sm:h-[480px]"/><div className="ym-skeleton mt-6 h-24"/></div>;
import {readCart,useShopCart} from "@/lib/store/shop-cart";
const content={cart:{image:CART_PHOTO,icon:ShoppingBag},checkout:{image:img["cat-kitchen"],icon:ShieldCheck},order:{image:img["cat-organize"],icon:PackageSearch}} as const;
export function StoreCommerceGuard({market,type}:{market:MarketCode;type:keyof typeof content}){
 // Approved offer versions (isolated fixture mode only, for now) replace the empty
 // state when this market's cart holds selections. Orders are never submitted.
 const offers=useOfferVersions(market),offerCart=useOfferCart(market);
 // Released products chosen in this browser: the real cart and order form (order submission itself stays off).
 const shopCart=useShopCart(market);
 // An order just placed in this tab: the order page thanks her and shows the number (nothing personal is kept).
 const [placed,setPlaced]=useState<PlacedOrder|null>(null),[checkoutOn,setCheckoutOn]=useState(false);
 // The order's status, for the browser that placed it (it holds the order's event id). Nothing to show: today's page.
 const [tracked,setTracked]=useState<OrderStatusAnswer|null>(null);
 useEffect(()=>{
  if(type==="order"){const id=decodeURIComponent(window.location.pathname.split("/").filter(Boolean).pop()??"");setPlaced(placedOrder(market,id));
   const number=orderNumberOf(market,id),key=number?orderKey(market,number):null;if(!number||!key)return;
   let live=true;void fetchOrderStatus(market,number,key).then(a=>{if(live)setTracked(a);});return()=>{live=false;};}
  // Preview and fixture pages never contact the database.
  if(offers.state!=="off")return;
  let live=true;void fetchCheckoutState(market).then(on=>{if(live)setCheckoutOn(on);});return()=>{live=false;};
 },[market,type,offers.state]);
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
 if(type!=="order"&&offers.state==="ready"&&offerCart.lines.length)return <StoreFrame market={market} focused={type==="checkout"} here={type==="cart"?"cart":null}><Suspense fallback={cartFallback}><OfferCartPage market={market} type={type} versions={offers.versions}/></Suspense></StoreFrame>;
 if(type!=="order"&&offers.state==="off"&&shopCart.lines.length)return <StoreFrame market={market} focused={type==="checkout"} here={type==="cart"?"cart":null}><Suspense fallback={cartFallback}><ShopCartPage market={market} type={type}/></Suspense></StoreFrame>;
 const entry=content[type],Icon=entry.icon,path="/"+market,pc=pageCopy(market);
 const words={cart:{eyebrow:pc.cartEyebrow,title:pc.cartTitle,alt:pc.cartAlt},checkout:{eyebrow:pc.checkoutEyebrow,title:pc.checkoutTitle,alt:pc.checkoutAlt},order:{eyebrow:pc.orderEyebrow,title:pc.orderTitle,alt:pc.orderAlt}}[type];
 const copy=customerServiceCopy[market],shop=shopCopy(market);
 const page=<section className="mx-auto max-w-6xl px-4 pb-14 pt-3 sm:px-6 sm:pb-20 sm:pt-10 lg:px-8">
   <nav aria-label={pc.crumbs} className="mb-3 text-sm text-muted-foreground sm:mb-6"><a href={path} className="tap-area hover:text-primary">{pc.brand}</a> <span aria-hidden="true">/</span> <span aria-current="page">{words.eyebrow}</span></nav>
   <div className="grid overflow-hidden rounded-media border bg-card shadow-soft md:grid-cols-2">
    <img src={entry.image} srcSet={editorialSrcSet(entry.image)} sizes={CART_PHOTO_SIZES} alt={words.alt} width={1200} height={800} fetchPriority="high" className="h-36 w-full object-cover sm:h-64 md:h-full md:min-h-[480px]"/>
    <div className="flex flex-col justify-center p-5 sm:p-12">
     <span className="mb-5 hidden h-14 w-14 place-items-center rounded-card bg-primary-soft text-primary sm:grid" aria-hidden="true"><Icon className="h-7 w-7"/></span>
     <p className="text-sm font-extrabold text-primary">{words.eyebrow}</p>
     <h1 className="mt-2 font-display text-3xl font-extrabold leading-tight sm:mt-3 sm:text-4xl">{placed?shop.orderThanksTitle:words.title}</h1>
     {placed&&<div className="mt-5 rounded-card border border-border bg-surface p-4" data-order-placed="">
      <p className="text-sm text-muted-foreground">{shop.orderNumberLabel}</p><p className="mt-1 font-display text-2xl font-extrabold tracking-wide"><bdi dir="ltr">{placed.order_number}</bdi></p>
      <p className="mt-3 flex items-baseline justify-between gap-3 border-t border-border pt-3 text-sm"><span>{shop.totalAtDoor}</span><span className="ym-price text-lg">{formatPrice(BigInt(placed.total_minor),market)}</span></p>
      <p className="mt-3 text-sm leading-7">{placed.next==="whatsapp"?shop.orderNeedsConfirm:placed.next==="review"?shop.orderUnderReview:shop.orderThanksBody}</p>
      <p className="mt-1 text-xs leading-6 text-muted-foreground">{shop.orderKeepNumber}</p>
      {/* Owner only: this tab placed an owner test order. A shopper never sees this line. */}
      {placed.test&&<p role="note" className="mt-3 rounded-card border border-gold/60 bg-gold-soft px-3 py-2 text-xs font-medium leading-6 text-gold-foreground" data-owner-test-order="">{shop.ownerTestPlaced}</p>}
     </div>}
     {/* The steps the order site reported. Right after ordering, the thank-you above already says "placed". */}
     {type==="order"&&tracked&&!(placed&&tracked.status==="placed")&&<OrderStatusTimeline market={market} order={tracked} numbered={!placed}/>}
     {/* The "not open yet" line is for a market whose order submission is still switched off. */}
     {!placed&&!tracked&&(type==="order"||!checkoutOn)&&<p className="mt-3 text-sm leading-7 text-muted-foreground sm:mt-5 sm:text-base sm:leading-8">{type==="order"?copy.tracking:copy.preCheckoutNotice}</p>}
     {type!=="order"&&<p className="mt-2 text-sm">{copy.payment}</p>}
     <div className="mt-6 flex flex-wrap gap-3 sm:mt-8">
      <a href={path+"#discover"} className="btn-primary inline-flex min-h-12 items-center gap-2">{pc.browseSections} <ArrowLeft className="h-4 w-4"/></a>
      <button type="button" onClick={()=>document.dispatchEvent(new CustomEvent("yawmiyati:open-search"))} className="btn-outline inline-flex min-h-12 items-center gap-2"><Search className="h-4 w-4"/> {pc.searchStore}</button>
     </div>
     <p className="mt-4 text-xs leading-6 text-muted-foreground sm:mt-6">{pc.browseHint} <a href={path+"/info/shipping-returns"} className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-2">{pc.policiesLink}</a></p>
    </div>
   </div>
  </section>;
 // The stored cart is read in the browser. Before that, the server's page holds both the skeleton and the empty
 // cart, and the head script (cartPhotoPrecheck) marks <html data-cart-empty> when this browser's cart is empty, so
 // the empty cart and its photo show at once instead of after the page's code has run (cart LCP 4.5 s, 5 Dec:
 // 2 s of it waiting for that code). A cart with products keeps the skeleton until its lines are drawn.
 if(type!=="order"&&!hydrated)return <StoreFrame market={market} focused={type==="checkout"} here={type==="cart"?"cart":null}>
  <div data-cart-pending="">{cartFallback}</div>
  {type==="cart"&&<div data-cart-ssr-empty="">{page}</div>}
 </StoreFrame>;
 return <StoreFrame market={market} here={type==="cart"?"cart":null}>{page}</StoreFrame>;
}
