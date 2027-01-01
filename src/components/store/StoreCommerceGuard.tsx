import {placedPicture,type PictureId} from "@/lib/store/picture-places";
import {GuideMoment} from "./GuideMoment";
import {pageCopy} from "@/lib/store/page-copy";
import {ArrowLeft,ShoppingBag,ShieldCheck,Search} from "lucide-react";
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
import {fetchCheckoutState,orderingPaused,whenItOpens} from "@/lib/store/order-client";
import {shopCopy} from "@/lib/store/shop-copy";
import {Crumbs} from "./PageParts";
import {OrderPage} from "./OrderPage";
import {SafePart} from "./SafePart";
const OfferCartPage=lazy(()=>import("@/components/preview/OfferCartPage").then(m=>({default:m.OfferCartPage})));
// «تابع من حيث توقفت» under the empty cart: her own browser's list, after her yes (recently-viewed.ts).
const ViewedRail=lazy(()=>import("./ProductRecommendations").then(m=>({default:m.ViewedRail})));
const ShopCartPage=lazy(()=>import("./ShopCartPage").then(m=>({default:m.ShopCartPage})));
// As tall as the screen (3 Dec: a short skeleton put the footer on screen; when the cart arrived the footer jumped down,
// layout shift 0.59-0.69 on every cart page). Now the footer starts below the fold and nothing visible moves.
const cartFallback=<div className="mx-auto min-h-[calc(100svh-4rem)] max-w-3xl px-4 py-8" aria-busy="true" data-cart-skeleton=""><div className="ym-skeleton h-8 w-32"/><div className="ym-skeleton mt-6 h-64 sm:h-[480px]"/><div className="ym-skeleton mt-6 h-24"/></div>;
import {readCart,useShopCart} from "@/lib/store/shop-cart";
const content={cart:{image:CART_PHOTO,icon:ShoppingBag},checkout:{image:img["cat-kitchen"],icon:ShieldCheck}} as const;
/** The cart, the order form and the order page (OrderPage.tsx). */
export function StoreCommerceGuard({market,type}:{market:MarketCode;type:keyof typeof content|"order"}){
 return type==="order"?<OrderPage market={market}/>:<CartPages market={market} type={type}/>;
}
function CartPages({market,type}:{market:MarketCode;type:keyof typeof content}){
 // Approved offer versions (isolated fixture mode only, for now) replace the empty
 // state when this market's cart holds selections. Orders are never submitted.
 const offers=useOfferVersions(market),offerCart=useOfferCart(market);
 // Released products chosen in this browser: the real cart and order form (order submission itself stays off).
 const shopCart=useShopCart(market);
 // The store's accounts stay out of the footer where nothing may lead away from the order (cart, order form).
 const [checkoutOn,setCheckoutOn]=useState(false),[paused,setPaused]=useState(false);
 useEffect(()=>{
  // Preview and fixture pages never contact the database.
  if(offers.state!=="off")return;
  let live=true;void fetchCheckoutState(market).then(on=>{if(live){setCheckoutOn(on);setPaused(orderingPaused(market));}});return()=>{live=false;};
 },[market,offers.state]);
 useEffect(()=>!checkoutOn&&offers.state==="off"?whenItOpens(market,()=>setCheckoutOn(true)):undefined,[market,type,offers.state,checkoutOn]);
 // The order page with nothing to order (an old link, an emptied cart) goes back to the cart; nobody lands on a form that cannot be sent.
 // (Read from storage here: the hook's cart is empty on the first paint, before the stored cart arrives.)
 // Never in the preview or fixture catalogue, which has its own cart and order page.
 useEffect(()=>{if(type==="checkout"&&offers.state==="off"&&!offerFixturesRequested&&!previewCatalogActive()&&!readCart(market).lines.length)window.location.replace("/"+market+"/cart");},[type,offers.state,market]);
 // The stored cart arrives after the first paint. Until then the cart and order pages show a skeleton, not the
 // "your cart is empty" page for a moment (seen on staging, 30 Nov).
 const [hydrated,setHydrated]=useState(false);
 // Once the page code runs it draws the cart itself; the head script's mark is no longer needed (and must not show the
 // empty cart for a moment after she adds products and comes back without reloading).
 // The mark goes only after that drawing: taken away first, the skeleton showed for one frame and the footer jumped up and back (layout shift 0.60, 1 Jan 2027).
 useEffect(()=>{setHydrated(true);},[]);
 useEffect(()=>{if(hydrated)document.documentElement.removeAttribute("data-cart-empty");},[hydrated]);
 if(offers.state==="ready"&&offerCart.lines.length)return <StoreFrame market={market} focused={type==="checkout"} here={type==="cart"?"cart":null} followed><Suspense fallback={cartFallback}><OfferCartPage market={market} type={type} versions={offers.versions}/></Suspense></StoreFrame>;
 if(offers.state==="off"&&shopCart.lines.length)return <StoreFrame market={market} focused={type==="checkout"} here={type==="cart"?"cart":null} followed><Suspense fallback={cartFallback}><ShopCartPage market={market} type={type}/></Suspense></StoreFrame>;
 const entry=content[type],Icon=entry.icon,path="/"+market,pc=pageCopy(market);
 const words={cart:{eyebrow:pc.cartEyebrow,title:pc.cartTitle,alt:pc.cartAlt},checkout:{eyebrow:pc.checkoutEyebrow,title:pc.checkoutTitle,alt:pc.checkoutAlt}}[type];
 const copy=customerServiceCopy[market],shop=shopCopy(market),figure:PictureId=type==="cart"?"empty-cart":"guide-standing";
 const page=<section className="mx-auto max-w-6xl px-4 pb-16 pt-3 sm:px-6 lg:px-8">
   <Crumbs market={market} crumbs={[{label:words.eyebrow}]} className="mb-2 sm:mb-4"/>
   <div className="grid overflow-hidden rounded-media border bg-card shadow-soft md:grid-cols-2">
    {/* The guide with her empty basket stands on a soft panel. Without her pictures the old photograph stays. */}
    {placedPicture(figure)?<div className="flex items-end justify-center bg-blush px-6 pb-3 pt-4 md:min-h-[480px] md:pt-10" data-guide-panel={figure}><GuideMoment id={figure} sizes={CART_FIGURE_SIZES} first says={type==="cart"?pc.guideMoments.cart:undefined} figure="h-40 w-auto object-contain sm:h-52 md:h-[26rem]"/></div>
    :<img src={entry.image} srcSet={editorialSrcSet(entry.image)} sizes={CART_PHOTO_SIZES} alt={words.alt} width={1200} height={800} fetchPriority="high" className="h-36 w-full object-cover sm:h-64 md:h-full md:min-h-[480px]"/>}
    <div className="flex flex-col justify-center p-5 sm:p-12">
     <span className="mb-5 hidden h-14 w-14 place-items-center rounded-card bg-primary-soft text-primary sm:grid" aria-hidden="true"><Icon className="h-7 w-7"/></span>
     <p className="ym-eyebrow">{words.eyebrow}</p>
     <h1 className="ym-h1 mt-1.5">{words.title}</h1>
     {/* The "not open yet" line is for a market whose order submission is still switched off. */}
     {!checkoutOn&&<p className="mt-3 text-sm leading-7 text-muted-foreground sm:mt-5 sm:text-base sm:leading-8">{paused?shop.orderingPaused:copy.preCheckoutNotice}</p>}
     <p className="mt-2 text-sm">{copy.payment}</p>
     <div className="mt-6 flex flex-wrap gap-3 sm:mt-8">
      <a href={path+"#discover"} className="btn-primary" data-browse="">{pc.browseSections} <ArrowLeft className="h-4 w-4" aria-hidden="true"/></a>
      <button type="button" onClick={()=>document.dispatchEvent(new CustomEvent("yawmiyati:open-search"))} className="btn-outline"><Search className="h-4 w-4" aria-hidden="true"/> {pc.searchStore}</button>
     </div>
     <p className="mt-4 text-xs leading-6 text-muted-foreground sm:mt-6"><a href={path+"/info/shipping-returns"} className="ym-link text-xs">{pc.policiesLink}</a></p>
    </div>
   </div>
  </section>;
 // The stored cart is read in the browser. Before that, the server's page holds both the skeleton and the empty
 // cart, and the head script (cartPhotoPrecheck) marks <html data-cart-empty> when this browser's cart is empty, so
 // the empty cart and its photo show at once instead of after the page's code has run (cart LCP 4.5 s, 5 Dec:
 // 2 s of it waiting for that code). A cart with products keeps the skeleton until its lines are drawn.
 if(!hydrated)return <StoreFrame market={market} focused={type==="checkout"} here={type==="cart"?"cart":null} followed>
  <div data-cart-pending="">{cartFallback}</div>
  {type==="cart"&&<div data-cart-ssr-empty="">{page}<div data-resume-place="cart" className="mx-auto max-w-6xl px-4 pb-10 empty:hidden sm:px-6 lg:px-8"/></div>}
 </StoreFrame>;
 return <StoreFrame market={market} here={type==="cart"?"cart":null} followed>{page}{type==="cart"&&offers.state==="off"&&<SafePart name="cart_resume"><div data-resume-place="cart" className="mx-auto max-w-6xl px-4 pb-10 empty:hidden sm:px-6 lg:px-8"><Suspense fallback={null}><ViewedRail market={market} rows={[]} resume/></Suspense></div></SafePart>}</StoreFrame>;
}
