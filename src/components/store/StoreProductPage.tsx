import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {StoreHeader,StoreFooter,TopStrip} from "@/components/store/StoreChrome";
import {Crumbs} from "./PageParts";
import {pageCopy} from "@/lib/store/page-copy";
import {type MarketCode} from "@/lib/store/markets";
import type {PublicDetail} from "@/lib/store/public-catalog";
import type {ProductLoaded,ProductSeo} from "@/lib/seo/route-head";
import {isUnavailable} from "@/lib/store/product-status";
import {useOfferVersions} from "@/lib/store/offer-source";
import {storeSection} from "@/lib/store/sections";
import {catalogConfig} from "@/lib/store/store-catalog";
import {useCatalogRows} from "@/lib/store/catalog-view-client";
import {ReleasedEditorial} from "./EditorialPage";
import {ReleasedProductPage} from "./ReleasedProductPage";
import {SafePart} from "./SafePart";
import {rememberViewed} from "@/lib/store/recently-viewed";

/**
 * The product page's own frame (25 Dec 2026). The product address used to mount the whole storefront component
 * (`MarketPreview`: the home page, its shelves, today's offers, search, the preview catalogue), so a visitor arriving
 * from an advertisement downloaded all of that before she could press the buy button. This frame carries only what a
 * product page shows: the strip, the header, the page, the footer. Everything that is not on the first screen comes later:
 *  - similar products and "complete the set" load when she scrolls near them (one request for those products only);
 *  - the plain page for a product without an approved page, and the whole storefront component for the rare cases it
 *    still handles (the server could not read the product, the preview catalogue, offer fixtures), load only then.
 * What she sees is the same page for every visitor, however she arrived.
 */
const WholeStore=lazy(()=>import("./MarketPreview").then(m=>({default:m.MarketPreview})));
const PlainProduct=lazy(()=>import("@/lib/store/ApprovedProductExperience").then(m=>({default:m.ApprovedProductGallery})));
const UnavailableProduct=lazy(()=>import("./UnavailableProductPage"));
const ProductRecommendations=lazy(()=>import("./ProductRecommendations").then(m=>({default:m.ProductRecommendations})));
const withoutPage=(x:ProductSeo):PublicDetail=>{const {page:_page,...rest}=x;return rest;};

/** Similar products: nothing is read or drawn until the shopper is within about a screen of this place. */
function LaterRecommendations({market,detail}:{market:MarketCode;detail:PublicDetail}){
 const mark=useRef<HTMLDivElement>(null),[near,setNear]=useState(false);
 useEffect(()=>{
  const el=mark.current;if(!el||near)return;
  if(typeof IntersectionObserver==="undefined"){setNear(true);return;}
  const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setNear(true);io.disconnect();}},{rootMargin:"900px 0px"});
  io.observe(el);return()=>io.disconnect();
 },[near]);
 // What stands under the product (its own row, what completes it, its similar products): one request, not the catalogue.
 const catalog=useCatalogRows(market,"related",{slug:detail.slug},near);
 const rows=near&&catalog.state==="ready"?catalog.rows:null;
 return <div ref={mark} data-recommendations-slot="">{rows&&rows.length>0&&<SafePart name="recommendations"><Suspense fallback={null}><ProductRecommendations market={market} current={detail} rows={rows}/></Suspense></SafePart>}</div>;
}
export function StoreProductPage({market,slug,initial:loaded}:{market:MarketCode;slug:string;initial:ProductLoaded|null}){
 const gone=isUnavailable(loaded)?loaded:null,initial=isUnavailable(loaded)?null:loaded;
 const offers=useOfferVersions(market),pc=pageCopy(market),path="/"+market;
 const detail=initial?withoutPage(initial):null;
 // A pack folded into one product card: its old link moves to the card (the server answers 301 on a fresh load).
 const moved=detail?.movedFrom&&detail.movedFrom===slug?detail.slug:null;
 useEffect(()=>{if(moved)window.location.replace(`/${market}/p/${encodeURIComponent(moved)}`);},[moved,market]);
 // "Viewed" is written after a short stay on the page (only after her yes, recently-viewed.ts). Until 1 Jan 2027 it waited for the similar
 // products at the end of the page, so a product she looked at and left was not in «تابع من حيث توقفت».
 const looked=detail&&!moved?detail.slug:null;
 useEffect(()=>{if(!looked)return;const t=window.setTimeout(()=>rememberViewed(market,looked),1500);return()=>window.clearTimeout(t);},[market,looked]);
 // The cases this frame does not draw itself: same props, the component that always drew them.
 const {origin,key}=catalogConfig;
 if(!gone&&(!detail||offers.state!=="off"||!origin||!key))return <Suspense fallback={<div dir="rtl" className="min-h-screen bg-background"/>}><WholeStore market={market} slug={slug} initial={initial}/></Suspense>;
 const category=gone?gone.page.category:detail?.approved_category_slugs?.[0],section=category?storeSection(market,category):null;
 return <div dir="rtl" data-yawmiyati-market={market} className="min-h-screen overflow-x-clip bg-background text-foreground">
  <a href="#main-content" className="skip-link">{pc.skip}</a>
  <TopStrip market={market}/>
  <StoreHeader market={market}/>
  <main id="main-content">
   {/* Phones: nothing stands between the header and the picture, so the path sits at the end of the page (same links, same order in the HTML). */}
   <section id="collection" className="mx-auto flex max-w-7xl scroll-mt-24 flex-col px-4 pb-8 pt-3 sm:px-6 md:pt-6 lg:px-8">
    <Crumbs market={market} data-crumbs="" className="order-last mt-6 max-md:[&_li:last-child]:sr-only md:order-none md:mb-2 md:mt-0" crumbs={[section?{label:section.name,href:path+"/c/"+section.slug}:{label:pc.allProducts,href:path+"/search"},{label:gone?gone.page.title:detail!.title}]}/>
    <div className="min-w-0 md:mt-2">
     {gone?<Suspense fallback={<div className="min-h-[33rem]"/>}><UnavailableProduct market={market} product={gone}/></Suspense>:detail&&<>
     <ReleasedEditorial key={market+slug} origin={origin} apiKey={key} market={market} slug={slug} fallback={<ReleasedProductPage key={detail.listing_id} origin={origin} apiKey={key} market={market} detail={detail} initialPage={initial?.page??null} takesOrders={initial?.takes_orders===true} fallback={<Suspense fallback={<div className="min-h-[33rem]"/>}><PlainProduct market={market} detail={detail}/></Suspense>}/>}/>
     <LaterRecommendations market={market} detail={detail}/></>}
    </div>
   </section>
  </main>
  <StoreFooter market={market} here={null}/>
 </div>;
}
