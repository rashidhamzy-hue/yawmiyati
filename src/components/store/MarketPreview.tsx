import {CatalogUnavailable} from "./CatalogUnavailable";
import {pageCopy} from "@/lib/store/page-copy";
import {publicBrowserConfig} from "@/lib/store/staging-public-config";
import {lazy,Suspense,useEffect,useMemo,useState} from "react";
import {ArrowLeft,ArrowUpLeft,ChevronDown,Heart,Package,Search,Sparkles,Truck,HandCoins,RotateCcw} from "lucide-react";
import {img} from "@/lib/store/images";
import {editorialSrcSet} from "@/lib/store/editorial-srcset";
import {StoreHeader,StoreFooter} from "@/components/store/StoreChrome";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {marketIdentity} from "@/lib/store/market-identity";
import {marketExperience} from "@/lib/store/market-experience";
import {brandStory} from "@/lib/store/brand-story";
import {saudiHomeQuestions} from "@/lib/store/saudi-commerce-content";
import {recommendOffers} from "@/lib/store/offer-recommendations";
import {curateCatalog} from "@/lib/store/curated-merchandising";
import {ReleasedEditorial} from "./EditorialPage";
import {ReleasedProductPage} from "./ReleasedProductPage";
import {SafePart} from "./SafePart";
import {ApprovedCatalogBrowser,ApprovedProductGallery} from "@/lib/store/ApprovedProductExperience";
import {smartCatalogSearch} from "@/lib/store/smart-search";
import {type MarketCode} from "@/lib/store/markets";
import {fetchPublicDetail,fetchPublicSearch,type PublicListing,type PublicDetail} from "@/lib/store/public-catalog";
import {readCatalogView} from "@/lib/store/catalog-view-client";
import type {ProductSeo} from "@/lib/seo/route-head";
const withoutPage=(x:ProductSeo):PublicDetail=>{const {page:_page,...rest}=x;return rest;};
import {previewCatalogActive,useOfferVersions} from "@/lib/store/offer-source";
import {offerListing} from "@/lib/store/offer-version";
import {OfferProductPanel,FixtureNotice} from "@/components/preview/OfferProductPanel";
import {ProductRail,ProductTile,GridSkeleton,gridClass,productTileImage} from "./ProductTile";
import {HomeShelves,HOME_FIRST_SHELF,HOME_FIRST_SHELF_MIN} from "./HomeShelves";
import {usePageSeed} from "@/lib/store/page-seed";
import {DailyOffersSection} from "./DailyOffers";
const ProductRecommendations=lazy(()=>import("./ProductRecommendations").then(m=>({default:m.ProductRecommendations})));
import {byRank} from "@/lib/store/store-catalog";
import {shopCopy} from "@/lib/store/shop-copy";
import {sectionTileImage,storeSection} from "@/lib/store/sections";
import {useListedSections} from "@/lib/store/listed-sections";

const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
function SectionIntro({eyebrow,title,description}:{eyebrow:string;title:string;description?:string|undefined}){
 return <div className="space-y-2"><p className="text-xs font-extrabold tracking-wider text-primary">{eyebrow}</p><h2 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl md:text-4xl">{title}</h2>{description&&<p className="max-w-2xl text-sm leading-8 text-muted-foreground md:text-base">{description}</p>}</div>;
}
// Product-type photography links to a department until released listings are available.
const browseTiles=[
 {image:"/browse/coffee-frother.webp",title:"browseFrothers",department:"kitchen"},
 {image:"/browse/hair-styling.webp",title:"browseHair",department:"beauty"},
 {image:"/browse/spice-jars.webp",title:"browseSpices",department:"organize"},
 {image:"/browse/bath-set.webp",title:"browseBath",department:"home"},
] as const;
function BrowseProducts({market}:{market:MarketCode}){
 const pc=pageCopy(market);
 return <nav aria-label={pc.browseByType} className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
  {browseTiles.map(tile=>{
   const category=storeSection(market,tile.department)!;
   return <a key={tile.image} href={`/${market}/c/${category.slug}`} className="group flex min-w-0 flex-col overflow-hidden rounded-card border border-border/70 bg-card shadow-soft transition-all hover:border-primary/35 hover:shadow-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
    <div className="aspect-[5/4] w-full overflow-hidden bg-muted"><img src={tile.image} srcSet={tile.image.replace(".webp","-180.webp")+" 180w, "+tile.image+" 360w"} sizes="(max-width: 640px) 45vw, 180px" alt="" width={360} height={288} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"/></div>
    <div className="flex min-h-[84px] flex-1 flex-col justify-between gap-2 p-3 sm:p-4"><span className="block text-sm font-extrabold leading-6 sm:text-base">{pc[tile.title]}</span><span className="inline-flex items-center gap-1 text-xs font-bold text-primary">{category.name}<ArrowLeft size={14} aria-hidden="true"/></span></div>
   </a>;
  })}
 </nav>;
}
function ShopCard({item,market,image}:{item:PublicListing;market:MarketCode;image?:{url:string;alt:string}|null}){
 return <ProductTile item={item} market={market} image={image}/>;
}
export function MarketPreview({market,slug,searchOnly=false,initialSearch="",initialPage=1,initial=null}:{market:MarketCode;slug?:string;searchOnly?:boolean;initialSearch?:string;/** The search page: `?page=N` of the results. */initialPage?:number;initial?:ProductSeo|null}){
 // The product the server already read for the page's SEO (route loader): the first HTML is the finished product page,
 // with no loading step and no layout jump (3 Dec: product page Lighthouse 59, layout shift 0.328).
 const [seededFor]=useState<string|null>(()=>slug&&initial?slug:null);
 // The preview-catalogue switch reads the address and the tab's storage, which the server cannot see: read it after
 // hydration, so the server's HTML and the first client render agree (Sentry YAWMIYATI-STOREFRONT-4, 10 Dec 2026).
 const [previewMode,setPreviewMode]=useState(false);
 useEffect(()=>{setPreviewMode(previewCatalogActive());},[]);
 const [rows,setRows]=useState<PublicListing[]|null>(null),[detail,setDetail]=useState<PublicDetail|null>(()=>slug&&initial?withoutPage(initial):null);
 // A pack folded into one product card: its old link moves to the card (the server answers 301 on a fresh load).
 useEffect(()=>{if(detail?.movedFrom&&detail.movedFrom===slug)window.location.replace(`/${market}/p/${encodeURIComponent(detail.slug)}`);},[detail,slug,market]);
 const [detailDone,setDetailDone]=useState(()=>!!(slug&&initial));
 const [visibleCount,setVisibleCount]=useState(16);
 const [term,setTerm]=useState(initialSearch),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 const [remoteSearch,setRemoteSearch]=useState<{query:string;rows:PublicListing[]}|null>(null);
 // The home page's products arrive already in the home page's order (the shelves' products only: catalog-views.ts, `homeView`).
 const [curated,setCurated]=useState(false);
 
 const path="/"+market;
 const experience=marketExperience[market];
 const orderedCategories=useListedSections(market);
 const pc=pageCopy(market),sc=shopCopy(market);
 const shopName=pc.storeOf(marketIdentity[market].name);
 // Approved offer versions (isolated fixtures today) take over the catalog without touching Supabase.
 const offers=useOfferVersions(market);
 const offerVersions=offers.state==="ready"?offers.versions:null;
 const offerVersion=slug&&offerVersions?offerVersions.find(v=>v.slug===slug)??null:null;
 // Released listings carry a picture id; search results and related items reuse the one already loaded.
 const imageFor=(item:PublicListing)=>{
  const offer=offerVersions?.find(v=>v.listing_id===item.listing_id)?.image;
  if(offer)return offer;
  const id=item.image??rows?.find(r=>r.listing_id===item.listing_id)?.image;
  return id?productTileImage(id,item.title):null;
 };
 useEffect(()=>{
  if(offers.state==="loading"){setRows(null);setDetail(null);return;}
  if(offers.state==="ready"){
   setError(false);
   const listings=offers.versions.map(offerListing);
   const version=slug?offers.versions.find(v=>v.slug===slug):undefined;
   setCurated(false);setRows(listings);
   setDetail(version?{...offerListing(version),description:version.description}:null);
   return;
  }
  if(previewCatalogActive()||!origin||!key)return;
  // The search page asks for its own results, one page at a time (ApprovedCatalogBrowser): nothing is read here.
  if(searchOnly&&!slug)return;
  let active=true;
  setError(false);setRows(null);
  const seeded=!!slug&&seededFor===slug&&attempt===0;
  if(!seeded){setDetail(null);setDetailDone(false);}
  // No page reads the whole catalogue (25 Dec 2026): a product page asks for what stands under the product, the home
  // page for its shelves' products. One request each; the Worker works them out from its copy of the catalogue.
  const task=slug?Promise.all([seeded?Promise.resolve():fetchPublicDetail(origin,key,market,slug).then(d=>{if(active){setDetail(d);setDetailDone(true);}}),readCatalogView(market,"related",{slug}).then(view=>{if(active){setCurated(false);setRows(view.rows);}}).catch(()=>{if(active)setRows([]);})]).then(()=>{})
   :readCatalogView(market,"home",{}).then(view=>{if(active){setCurated(true);setRows(view.rows);}});
  task.catch(()=>{if(active)setError(true);});
  return()=>{active=false};
 },[market,slug,attempt,offers,seededFor,searchOnly]);
 useEffect(()=>{
  if(previewCatalogActive()||offers.state!=="off"||!origin||!key||!rows||slug||term.trim().length<2)return;
  let alive=true;
  const timer=setTimeout(()=>{void fetchPublicSearch(origin,key,market,term).then(result=>{if(alive)setRemoteSearch({query:term,rows:result});}).catch(()=>{if(alive)setRemoteSearch(null);});},280);
  return()=>{alive=false;clearTimeout(timer);};
 },[market,rows,slug,term,offers.state]);
 // Worked out when the products or the word change, not on every render (25 Dec 2026: 11 ms a render at 3,200 products).
 const localMatches=useMemo(()=>rows?(term.trim()?smartCatalogSearch(term,rows,100):!searchOnly&&!slug&&!curated?curateCatalog(byRank(rows),experience.categoryOrder):rows):[],[rows,term,searchOnly,slug,curated,experience]);
 useEffect(()=>setVisibleCount(16),[market,term]);
 const remoteMatches=remoteSearch?.query===term?remoteSearch.rows:[];
 const matchedIds=new Set(localMatches.map(x=>x.listing_id));
 const matching=[...localMatches,...remoteMatches.filter(x=>!matchedIds.has(x.listing_id))];
 const homePage=!searchOnly&&!slug;
 // The first shelf arrives with the page (read by the server); the rest of the home page follows once the catalogue is read.
 const pageSeed=usePageSeed(market),homePicks=pageSeed?.homePicks;
 // The search page (the live store): its results come one page at a time; the first page came with the HTML when the server read it.
 const liveSearch=searchOnly&&!slug&&offers.state==="off"&&!!origin&&!!key;
 const searchSeed=pageSeed?.search&&pageSeed.search.q===initialSearch?pageSeed.search:null;
 const shelfSections=useMemo(()=>orderedCategories.map(c=>({slug:c.slug,name:c.name})),[orderedCategories]);
 // Home merchandising needs the real catalogue: the picks the server read (first HTML), then the whole ranked list.
 const homeRows=homePage&&offers.state==="off"&&!error&&!term.trim()?(rows?localMatches:homePicks??null):null;
 const firstShelf=homeRows&&homeRows.length>=HOME_FIRST_SHELF_MIN?homeRows.slice(0,HOME_FIRST_SHELF):null;
 const browseEmpty=homePage&&!term.trim()&&offers.state==="off"&&(!origin||!key||rows?.length===0);
 // The three promises (payment, delivery, returns). On a phone they sit after today's offers, without icons, so the
 // first products are nearer the first screen (10 Dec 2026); on wider screens they stay under the hero (CSS order).
 const promise=(className:string)=><div role="region" aria-label={pc.homePolicies} data-home-promise="" className={className}>
     {/* Three equal cards, each a title and one short line (6 Dec 2026: a bar with one stray divider and two loose lines under it). */}
     <ul className="grid grid-cols-3 gap-2 sm:gap-3">
      {([{Icon:HandCoins,title:customerServiceCopy[market].paymentHeading,line:sc.payCallShort,extra:null},
        {Icon:Truck,title:customerServiceCopy[market].shippingHeading,line:customerServiceCopy[market].shippingShort,extra:null},
        {Icon:RotateCcw,title:customerServiceCopy[market].returnsHeading,line:customerServiceCopy[market].returnsShort,extra:null}]).map(({Icon,title,line,extra})=><li key={title} className="min-w-0">
       <a href={path+"/info/shipping-returns"} className="flex h-full flex-col items-center gap-1 rounded-card bg-card px-1.5 py-2.5 text-center ring-1 ring-border transition-shadow hover:shadow-soft sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-3.5 sm:text-start">
        <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-full bg-blush text-primary sm:grid" aria-hidden="true"><Icon className="h-5 w-5" strokeWidth={1.7}/></span>
        <span className="min-w-0"><span className="block text-xs font-bold leading-5 text-foreground sm:text-sm">{title}</span><span className="block text-2xs leading-4 text-muted-foreground sm:text-xs sm:leading-5">{line}</span>{extra}</span>
       </a></li>)}
     </ul>
    </div>;
 return <div dir="rtl" data-yawmiyati-market={market} className="min-h-screen overflow-x-clip bg-background text-foreground">
  <a href="#main-content" className="skip-link">{pc.skip}</a>
  <div className="bg-primary px-4 py-1.5 text-center text-2xs font-bold tracking-wide text-primary-foreground sm:py-2.5 sm:text-xs" data-top-strip="">{customerServiceCopy[market].topStrip}</div>
  <StoreHeader market={market}/>

  <main id="main-content">
   {homePage&&<section id="store-hero" aria-label={pc.homeIntro} data-home-hero="" className="store-hero-editorial relative isolate flex min-h-[188px] overflow-hidden sm:min-h-[340px] lg:min-h-[380px] bg-foreground">
     <img src={img[experience.heroImage]} srcSet={editorialSrcSet(img[experience.heroImage])} sizes="100vw" alt={experience.heroAlt} fetchPriority="high" width={1600} height={900} className="absolute inset-0 h-full w-full object-cover object-center"/>
     <div className="absolute inset-0 bg-hero-fade"/>
     <div className="relative mx-auto flex w-full max-w-7xl flex-col justify-center px-5 py-4 text-photo-foreground sm:px-6 sm:py-10 lg:px-8">
      <p className="mb-1.5 flex items-center gap-2 text-xs font-bold sm:mb-3"><Sparkles className="h-4 w-4" aria-hidden="true"/>{experience.eyebrow}</p>
      <h1 className="ym-display max-w-2xl">{experience.heroStart}<br/><span className="text-photo-accent">{experience.heroAccent}</span></h1>
      <p className="mt-3 hidden max-w-md text-sm leading-7 text-photo-foreground/95 sm:block sm:text-base">{experience.heroDescription}</p>
      <div className="mt-3 flex flex-wrap gap-2 sm:mt-5">
       <a href={path+"#discover"} className="btn-primary btn-compact btn-photo px-5 max-[379px]:px-3.5 max-[379px]:text-note">{experience.discoverCta} <ArrowLeft className="h-4 w-4" aria-hidden="true"/></a>
       <button type="button" onClick={()=>document.dispatchEvent(new CustomEvent("yawmiyati:open-search"))} className="btn-outline btn-compact btn-photo-outline px-5 max-[379px]:px-3.5 max-[379px]:text-note"><Search className="h-4 w-4" aria-hidden="true"/>{experience.searchCta}</button>
      </div>
     </div>
    </section>}
   {/* One column, the same order at every width (13 Dec 2026): first shelf, sections, today's offers, the three promises. */}
   <div className="flex flex-col">
   {/* The first shelf sits right under the opening picture (13 Dec 2026: the first product started 0.87 of a phone screen
       down, behind the tab bar). It is in the first HTML (the server read these picks), one row to swipe on a phone. */}
   {firstShelf&&<div data-home-first-shelf="" data-placement="home_first_shelf" className="pt-1 sm:pt-0 [&_.ym-section]:pb-2 [&_.ym-section]:pt-4"><ProductRail title={experience.collectionTitle} href={path+"/search"} linkLabel={sc.allProducts}>{firstShelf.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail></div>}
   {!slug&&!searchOnly&&<>
    <section id="discover" aria-labelledby="discover-title" className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-5 sm:px-6 lg:px-8">
     <div className="flex items-center justify-between gap-3"><h2 id="discover-title" className="font-display text-lg font-extrabold sm:text-xl">{experience.discoverTitle}</h2><span className="hidden text-xs text-muted-foreground sm:inline">{experience.discoveryNote}</span></div>
     <nav aria-label={pc.shopBySection} className="storefront-category-strip mt-3">{orderedCategories.map(c=><a key={c.slug} href={path+"/c/"+c.slug} className="group flex min-w-0 flex-col items-center gap-2 rounded-control px-1 py-1 text-center"><div className="aspect-square w-full overflow-hidden rounded-card bg-card ring-1 ring-border/60">{(t=><img src={t.src} srcSet={t.srcSet} sizes="(max-width: 640px) 110px, 180px" alt="" width={80} height={80} loading="lazy" data-section-picture={t.product?"product":"photo"} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"/>)(sectionTileImage(c))}</div><h3 className="text-xs font-bold leading-5 group-hover:text-primary sm:text-sm">{c.name}</h3></a>)}</nav>
    </section>
   </>}
   {/* Today's offers come after the section list, so the sections stay in the first screen (2 Dec 2026). */}
   {homePage&&offers.state==="off"&&!previewMode&&<SafePart name="daily_offers"><DailyOffersSection market={market}/></SafePart>}
   {!slug&&!searchOnly&&<div className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 sm:pt-5 lg:px-8">{promise("")}</div>}
   </div>

   <section id="collection" className={"mx-auto max-w-7xl scroll-mt-24 px-4 pb-8 sm:px-6 lg:px-8 "+(slug?"pt-3 sm:pt-6":searchOnly?"pt-8 sm:pt-12":"pt-2 sm:pt-4")}>
    {slug&&<nav aria-label={pc.crumbPath} className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold text-muted-foreground sm:text-sm"><a href={path} className="inline-flex min-h-11 items-center text-primary hover:underline">{pc.crumbHome}</a><span aria-hidden="true">/</span>{(()=>{const categorySlug=offerVersion?.category_slug??detail?.approved_category_slugs?.[0]??null;const category=categorySlug?storeSection(market,categorySlug):null;return category?<><a href={path+"/c/"+category.slug} className="inline-flex min-h-11 items-center text-primary hover:underline">{category.name}</a><span aria-hidden="true">/</span></>:<><a href={path+"/search"} className="inline-flex min-h-11 items-center text-primary hover:underline">{pc.allProducts}</a><span aria-hidden="true">/</span></>;})()}<span aria-current="page" className="line-clamp-1 max-w-[55vw] text-foreground">{detail?.title??offerVersion?.title??pc.productDetails}</span></nav>}
    {/* The shelf's name stands here only while it has no shelf under the opening picture (no catalogue yet, or none at all). */}
    {homePage&&!firstShelf&&<div className="flex flex-wrap items-end justify-between gap-5"><h2 className="ym-h2">{experience.collectionTitle}</h2></div>}
    {searchOnly&&!liveSearch&&(!rows||error||!origin||!key)&&<div className="mb-5 space-y-3"><p className="text-2xs font-extrabold text-primary">{shopName}</p><h1 className="font-display text-2xl font-extrabold sm:text-3xl">{pc.allProducts}</h1><label className="block text-sm font-bold">{pc.searchProducts}<input type="search" aria-label={pc.searchProductsLabel} maxLength={120} value={term} onChange={e=>setTerm(e.target.value)} placeholder={pc.searchByName} className="field mt-2 min-h-12 w-full"/></label></div>}
    {liveSearch?<ApprovedCatalogBrowser market={market} initialQuery={initialSearch} initialPage={searchSeed?searchSeed.page:initialPage} first={searchSeed?.view??null}/>
    :searchOnly&&rows!==null&&!error?<ApprovedCatalogBrowser market={market} products={rows} initialQuery={initialSearch} images={Object.fromEntries(rows.map(row=>[row.listing_id,imageFor(row)]))}/>:browseEmpty?<BrowseProducts market={market}/>:homePage&&error?<><BrowseProducts market={market}/><div role="alert" className="mx-auto max-w-7xl px-4 pb-6 text-center text-sm text-muted-foreground"><p>{pc.refreshFailed}</p><button type="button" className="btn-outline btn-compact mt-3" onClick={()=>setAttempt(v=>v+1)}>{pc.retry}</button></div></>:offers.state==="off"&&(!origin||!key)?<EmptyProducts title={pc.emptyTitle} message={pc.emptyText}/>
    :error?<div className="min-h-[20rem]"><CatalogUnavailable market={market} level={slug?"h1":"h2"} onRetry={()=>setAttempt(v=>v+1)}/></div>
    :rows===null&&homePage&&homePicks?.length&&offers.state==="off"?null
    :rows===null&&!(slug&&detail&&offers.state==="off")?<div className="mt-6 min-h-[33rem] sm:min-h-[24rem]"><GridSkeleton count={4}/></div>
    :slug&&offerVersion&&offerVersions?<div className="mt-8"><OfferProductPanel key={offerVersion.version_id} market={market} version={offerVersion} versions={offerVersions}/>
      <div className="mt-8"><h3 className="mb-4 font-display text-xl font-extrabold">{pc.moreChoices}</h3><div className={gridClass}>{recommendOffers(offerVersion,offerVersions).map(v=><ShopCard key={v.listing_id} item={offerListing(v)} market={market} image={v.image}/>)}</div></div></div>
    :slug&&offerVersions?<EmptyProducts title={pc.notInStoreTitle} message={pc.notInStoreText}/>
    :slug?detail?<div className="mt-2"><ReleasedEditorial key={market+slug} origin={origin} apiKey={key} market={market} slug={slug} fallback={<ReleasedProductPage key={detail.listing_id} origin={origin} apiKey={key} market={market} detail={detail} initialPage={seededFor===slug?initial?.page??null:null} fallback={<ApprovedProductGallery market={market} detail={detail}/>}/>}/>
      {rows&&<SafePart name="recommendations"><Suspense fallback={null}><ProductRecommendations market={market} current={detail} rows={rows}/></Suspense></SafePart>}</div>
    :!detailDone?<div className="mt-6 min-h-[33rem] sm:min-h-[24rem]"><GridSkeleton count={4}/></div>
    :<EmptyProducts title={pc.notInStoreTitle} message={pc.notInStoreText}/>
    :matching.length?<>{offerVersions&&<div className="mt-5"><FixtureNotice/></div>}{homePage&&!term.trim()&&!offerVersions?<HomeShelves market={market} rows={matching} categories={shelfSections} shownAbove={firstShelf?firstShelf.length:0}/>:<><div className={"mt-6 "+gridClass}>{matching.slice(0,visibleCount).map((item,i)=><ShopCard key={item.listing_id} item={item} market={market} image={imageFor(item)}/>)}</div>{matching.length>visibleCount&&<div className="mt-8 text-center"><p className="mb-3 text-xs text-muted-foreground">{sc.shownOf(Math.min(visibleCount,matching.length),matching.length)}</p><button type="button" data-load-more="" className="btn-outline" onClick={()=>setVisibleCount(n=>n+16)}>{pc.loadMore}</button></div>}</>}</>
    :<EmptyProducts title={rows?.length?pc.noMatchTitle:pc.startTitle} message={rows?.length?pc.tryOtherWord:pc.browseIdea}/>}
   </section>
   {!slug&&!searchOnly&&<>
    <section data-home-banners="" className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 pt-3 sm:gap-5 sm:px-6 lg:px-8">
     <div className="group relative min-h-[190px] sm:min-h-[320px] overflow-hidden rounded-card"><img src={img["cat-beauty"]} srcSet={editorialSrcSet(img["cat-beauty"])} sizes="50vw" alt={pc.beautyAlt} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"/><div className="absolute inset-0 bg-gradient-to-t from-photo-scrim/85 via-photo-scrim/55 to-photo-scrim/5"/><div className="absolute inset-x-0 bottom-0 p-3 text-photo-foreground sm:p-7"><p className="hidden text-xs font-bold text-photo-foreground/80 sm:block">{pc.beautyEyebrow}</p><h3 className="font-display text-base font-extrabold leading-6 sm:mt-2 sm:text-2xl">{experience.beautyTitle}</h3><a href={path+"/c/beauty"} className="btn-primary btn-compact btn-photo mt-2 gap-1.5 px-3 text-xs sm:mt-5 sm:gap-2 sm:px-5 sm:text-sm">{experience.beautyLinkLabel} <ArrowLeft className="h-4 w-4" aria-hidden="true"/></a></div></div>
     <div className="group relative min-h-[190px] sm:min-h-[320px] overflow-hidden rounded-card"><img src={img["cat-home"]} srcSet={editorialSrcSet(img["cat-home"])} sizes="50vw" alt={pc.homeAlt} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"/><div className="absolute inset-0 bg-gradient-to-t from-photo-scrim/85 via-photo-scrim/55 to-photo-scrim/5"/><div className="absolute inset-x-0 bottom-0 p-3 text-photo-foreground sm:p-7"><p className="hidden text-xs font-bold text-photo-foreground/80 sm:block">{pc.homeEyebrow}</p><h3 className="font-display text-base font-extrabold leading-6 sm:mt-2 sm:text-2xl">{experience.homeTitle}</h3><a href={path+"/c/home"} className="btn-primary btn-compact btn-photo mt-2 gap-1.5 px-3 text-xs sm:mt-5 sm:gap-2 sm:px-5 sm:text-sm">{experience.homeLinkLabel} <ArrowLeft className="h-4 w-4" aria-hidden="true"/></a></div></div>
    </section>
    <section id="story" aria-labelledby="story-title" className="mx-auto grid max-w-7xl items-center gap-4 px-4 py-7 sm:grid-cols-[1fr_2fr] sm:px-6 lg:gap-10 lg:px-8">
     <img src={img[market==="sa"?"cat-kitchen":market==="ae"?"cat-organize":market==="om"?"cat-home":market==="eg"?"cat-kitchen":"cat-wellness"]} srcSet={editorialSrcSet(img[market==="sa"?"cat-kitchen":market==="ae"?"cat-organize":market==="om"?"cat-home":market==="eg"?"cat-kitchen":"cat-wellness"])} sizes="33vw" alt={pc.worldAlt} width={600} height={400} loading="lazy" className="hidden aspect-[3/2] w-full rounded-control object-cover sm:block"/>
     <div><p className="text-xs font-bold text-primary">{brandStory[market].kicker}</p><h2 id="story-title" className="mt-2 font-display text-2xl font-extrabold leading-9">{brandStory[market].turningTitle}</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">{experience.storyDescription}</p><a href={path+"/story"} className="btn-link mt-3 px-0">{experience.storyLinkLabel} <ArrowUpLeft className="h-4 w-4" aria-hidden="true"/></a><a href={path+"#discover"} className="btn-link ms-4 mt-3 px-0" onClick={e=>{const el=document.getElementById("discover");if(el){e.preventDefault();el.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});}}}>{experience.storyBrowseLabel} <ArrowLeft className="h-4 w-4" aria-hidden="true"/></a></div>
    </section>
    {/* Phones (25 Dec 2026: the block was 700 px): a tight introduction and one card of closed rows; from 640 px two columns of cards as before. Every question and answer stays in the HTML. */}
    <section id="questions" className="mx-auto max-w-5xl scroll-mt-4 px-4 py-5 sm:px-6 sm:py-12 lg:px-8"><div className="max-w-2xl"><div className="space-y-1 sm:space-y-2"><p className="text-xs font-extrabold tracking-wider text-primary">{experience.faqEyebrow}</p><h2 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl md:text-4xl">{experience.faqTitle}</h2><p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:leading-8 md:text-base">{experience.faqDescription}</p></div><a href={path+"/info/shipping-returns"} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary underline underline-offset-4 sm:mt-5">{pc.seePolicies} <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true"/></a></div><div data-questions-list="" className="mt-1 grid items-start divide-y divide-border overflow-hidden rounded-card border bg-card sm:mt-4 sm:grid-cols-2 sm:gap-2 sm:divide-y-0 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent">{(market==="sa"?saudiHomeQuestions:experience.questions).map(q=><details key={q.question} className="group px-4 sm:rounded-card sm:border sm:bg-card sm:px-5 sm:py-4"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-1 font-bold leading-6 marker:hidden sm:min-h-11 sm:py-0">{q.question}<ChevronDown className="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-180" aria-hidden="true"/></summary><p className="pb-3 pt-1 text-sm leading-7 text-muted-foreground sm:pb-2 sm:pt-3 sm:leading-8">{q.answer}</p></details>)}</div></section>
   </>}
  </main>
  <StoreFooter market={market} here={homePage?"home":null}/>
 </div>;
}
function EmptyProducts({title,message}:{title:string;message:string}){
 return <div role="status" className="mt-6 flex min-h-[20rem] flex-col items-center justify-center rounded-media border bg-card px-5 py-7 text-center sm:min-h-[20rem] sm:py-9"><span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-primary-soft text-primary"><Heart className="h-8 w-8"/></span><h3 className="mt-5 font-display text-xl font-extrabold">{title}</h3><p className="mx-auto mt-3 max-w-md text-sm leading-8 text-muted-foreground">{message}</p></div>;
}
