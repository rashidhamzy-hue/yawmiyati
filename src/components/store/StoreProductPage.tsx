import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {StoreHeader,StoreFooter} from "@/components/store/StoreChrome";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {pageCopy} from "@/lib/store/page-copy";
import {type MarketCode} from "@/lib/store/markets";
import type {PublicDetail} from "@/lib/store/public-catalog";
import type {ProductSeo} from "@/lib/seo/route-head";
import {useOfferVersions} from "@/lib/store/offer-source";
import {storeSection} from "@/lib/store/sections";
import {catalogConfig} from "@/lib/store/store-catalog";
import {useCatalogRows} from "@/lib/store/catalog-view-client";
import {ReleasedEditorial} from "./EditorialPage";
import {ReleasedProductPage} from "./ReleasedProductPage";
import {SafePart} from "./SafePart";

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
export function StoreProductPage({market,slug,initial}:{market:MarketCode;slug:string;initial:ProductSeo|null}){
 const offers=useOfferVersions(market),pc=pageCopy(market),path="/"+market;
 const detail=initial?withoutPage(initial):null;
 // A pack folded into one product card: its old link moves to the card (the server answers 301 on a fresh load).
 const moved=detail?.movedFrom&&detail.movedFrom===slug?detail.slug:null;
 useEffect(()=>{if(moved)window.location.replace(`/${market}/p/${encodeURIComponent(moved)}`);},[moved,market]);
 // The cases this frame does not draw itself: same props, the component that always drew them.
 const {origin,key}=catalogConfig;
 if(!detail||offers.state!=="off"||!origin||!key)return <Suspense fallback={<div dir="rtl" className="min-h-screen bg-background"/>}><WholeStore market={market} slug={slug} initial={initial}/></Suspense>;
 const section=detail.approved_category_slugs?.[0]?storeSection(market,detail.approved_category_slugs[0]):null;
 return <div dir="rtl" data-yawmiyati-market={market} className="min-h-screen overflow-x-clip bg-background text-foreground">
  <a href="#main-content" className="skip-link">{pc.skip}</a>
  <div className="bg-primary px-4 py-1.5 text-center text-2xs font-bold tracking-wide text-primary-foreground sm:py-2.5 sm:text-xs" data-top-strip="">{customerServiceCopy[market].topStrip}</div>
  <StoreHeader market={market}/>
  <main id="main-content">
   {/* Phones: nothing stands between the header and the picture, so the path sits at the end of the page (same links, same order in the HTML). */}
   <section id="collection" className="mx-auto flex max-w-7xl scroll-mt-24 flex-col px-4 pb-8 pt-3 sm:px-6 md:pt-6 lg:px-8">
    <nav aria-label={pc.crumbPath} data-crumbs="" className="order-last mt-6 flex flex-wrap items-center gap-2 text-xs font-bold text-muted-foreground md:order-none md:mb-4 md:mt-0 md:text-sm"><a href={path} className="inline-flex min-h-11 items-center text-primary hover:underline">{pc.crumbHome}</a><span aria-hidden="true">/</span>{section
      ?<><a href={path+"/c/"+section.slug} className="inline-flex min-h-11 items-center text-primary hover:underline">{section.name}</a><span aria-hidden="true">/</span></>
      :<><a href={path+"/search"} className="inline-flex min-h-11 items-center text-primary hover:underline">{pc.allProducts}</a><span aria-hidden="true">/</span></>}<span aria-current="page" className="line-clamp-1 max-w-[55vw] text-foreground">{detail.title}</span></nav>
    <div className="min-w-0 md:mt-2">
     <ReleasedEditorial key={market+slug} origin={origin} apiKey={key} market={market} slug={slug} fallback={<ReleasedProductPage key={detail.listing_id} origin={origin} apiKey={key} market={market} detail={detail} initialPage={initial?.page??null} fallback={<Suspense fallback={<div className="min-h-[33rem]"/>}><PlainProduct market={market} detail={detail}/></Suspense>}/>}/>
     <LaterRecommendations market={market} detail={detail}/>
    </div>
   </section>
  </main>
  <StoreFooter market={market} here={null}/>
 </div>;
}
