import {CatalogUnavailable} from "./CatalogUnavailable";
import {pageCopy} from "@/lib/store/page-copy";
import {publicBrowserConfig} from "@/lib/store/staging-public-config";
import {lazy,Suspense,useEffect,useMemo,useState} from "react";
import {ArrowLeft} from "lucide-react";
import {StoreHeader,StoreFooter,TopStrip} from "@/components/store/StoreChrome";
import {Crumbs,EmptyState} from "./PageParts";
import {OrderSteps} from "./OrderSteps";
import {HomeHero,HomePairs,HomePromises,HomeQuestions,SectionTiles,StoryLine} from "./HomeParts";
import {marketIdentity} from "@/lib/store/market-identity";
import {marketExperience} from "@/lib/store/market-experience";
import {recommendOffers} from "@/lib/store/offer-recommendations";
import {curateCatalog} from "@/lib/store/curated-merchandising";
import {seasonOrder} from "@/lib/store/season";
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
import {TileSkeleton,ProductRail,ProductTile,WideTile,GridSkeleton,gridClass,productTileImage} from "./ProductTile";
import {HomeShelves,HOME_FIRST_SHELF,HOME_FIRST_SHELF_MIN} from "./HomeShelves";
import {usePageSeed} from "@/lib/store/page-seed";
import {DailyOffersSection} from "./DailyOffers";
import {PicksForYou} from "./PicksForYou";
/** The room of the home page's lower shelves until they arrive (1 Jan 2027): what stands under them jumped when a shopper had scrolled there first. */
function ShelvesWait(){
 return <div aria-hidden="true" data-shelves-wait="" className="min-h-[54rem] space-y-10 pt-10">{[0,1].map(r=><div key={r}><div className="ym-skeleton mb-4 h-7 w-40"/><div className="ym-scroller [&>*]:w-[42%] sm:[&>*]:w-[30%] md:[&>*]:w-[23%] lg:[&>*]:w-[calc((100%-3.75rem)/6)]">{Array.from({length:6},(_,i)=><TileSkeleton key={i}/>)}</div></div>)}</div>;
}
const ViewedRail=lazy(()=>import("./ProductRecommendations").then(m=>({default:m.ViewedRail})));
const ProductRecommendations=lazy(()=>import("./ProductRecommendations").then(m=>({default:m.ProductRecommendations})));
import {byRank} from "@/lib/store/store-catalog";
import {shopCopy} from "@/lib/store/shop-copy";
import {sectionTileImage,storeSection} from "@/lib/store/sections";
import {useListedSections} from "@/lib/store/listed-sections";

const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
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
 const localMatches=useMemo(()=>rows?(term.trim()?smartCatalogSearch(term,rows,100):!searchOnly&&!slug&&!curated?seasonOrder(curateCatalog(byRank(rows),experience.categoryOrder),market):rows):[],[rows,term,searchOnly,slug,curated,experience]);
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
 return <div dir="rtl" data-yawmiyati-market={market} className="min-h-screen overflow-x-clip bg-background text-foreground">
  <a href="#main-content" className="skip-link">{pc.skip}</a>
  <TopStrip market={market}/>
  <StoreHeader market={market}/>

  <main id="main-content" className={homePage?"ym-home":undefined}>
   {homePage&&<HomeHero market={market} sections={orderedCategories}/>}
   {/* The home page in the owner's order (30 Dec 2026): today's offers, the sections, a few strong products, two pairs; each part has its own shape. */}
   <div className="flex flex-col">
   {homePage&&offers.state==="off"&&!previewMode&&<SafePart name="daily_offers"><DailyOffersSection market={market} standIn={false}/></SafePart>}
   {homePage&&<SectionTiles market={market} sections={orderedCategories}/>}
   {homePage&&<HomePromises market={market}/>}
   
   {/* The first shelf is in the first HTML (the server read these picks), one row to swipe on a phone. */}
   {firstShelf&&<section aria-label={experience.collectionTitle} data-home-first-shelf="" data-placement="home_first_shelf" className="ym-section w-full min-w-0">
    <div className="mb-4 flex items-end justify-between gap-3"><h2 className="ym-h2">{experience.collectionTitle}</h2><a href={path+"/search"} className="ym-link shrink-0">{sc.allProducts}</a></div>
    {/* One idea for this shelf (1 Jan 2027): the first pick as a wide card, the others as tiles to swipe beside or under it. */}
    <div className="lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,4fr)] lg:items-stretch lg:gap-5">
     <WideTile item={firstShelf[0]!} market={market} eyebrow={sc.firstPick}/>
     <div className="ym-scroller -mx-4 mt-4 px-4 sm:mx-0 sm:px-0 lg:mt-0 [&>*]:w-[42%] sm:[&>*]:w-[30%] md:[&>*]:w-[23%] lg:[&>*]:w-[calc((100%-3.75rem)/4)]">{firstShelf.slice(1).map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</div>
    </div>
   </section>}
   {/* A shopper who comes back (1 Jan 2027): what she looked at last, in her own browser, after her yes. It stood far down the page. */}
   {homePage&&offers.state==="off"&&!previewMode&&<SafePart name="home_resume"><div data-resume-place="" className="px-4 empty:hidden sm:px-6 lg:px-8">{homeRows&&rows&&<Suspense fallback={null}><ViewedRail market={market} rows={rows} resume/></Suspense>}</div></SafePart>}
   {/* "Picked for you": under the first shelf, so nothing on the first phone screen moves; nothing at all on the server and without her yes (picks.ts). */}
   {homePage&&offers.state==="off"&&!previewMode&&homeRows&&rows&&<SafePart name="home_picks"><PicksForYou market={market} rows={homeRows} skip={firstShelf?.map(r=>r.listing_id)} where="home"/></SafePart>}
   {homePage&&offers.state==="off"&&!previewMode&&<SafePart name="home_pairs"><HomePairs market={market}/></SafePart>}
   </div>

   <section id="collection" className={"mx-auto max-w-7xl scroll-mt-24 px-4 pb-8 sm:px-6 lg:px-8 "+(slug?"pt-3 sm:pt-6":searchOnly?"pt-8 sm:pt-12":"pt-2 sm:pt-4")}>
    {slug&&<Crumbs market={market} className="mb-2" crumbs={[(()=>{const categorySlug=offerVersion?.category_slug??detail?.approved_category_slugs?.[0]??null;const category=categorySlug?storeSection(market,categorySlug):null;return category?{label:category.name,href:path+"/c/"+category.slug}:{label:pc.allProducts,href:path+"/search"};})(),{label:detail?.title??offerVersion?.title??pc.productDetails}]}/>}
    {/* The shelf's name stands here only while it has no shelf under the opening picture (no catalogue yet, or none at all). */}
    {homePage&&!firstShelf&&<div className="flex flex-wrap items-end justify-between gap-5"><h2 className="ym-h2">{experience.collectionTitle}</h2></div>}
    {searchOnly&&!liveSearch&&(!rows||error||!origin||!key)&&<div className="mb-5 space-y-3"><p className="ym-eyebrow">{shopName}</p><h1 className="ym-h2">{pc.allProducts}</h1><label className="block text-sm font-bold">{pc.searchProducts}<input type="search" aria-label={pc.searchProductsLabel} maxLength={120} value={term} onChange={e=>setTerm(e.target.value)} placeholder={pc.searchByName} className="field mt-2 min-h-12 w-full"/></label></div>}
    {liveSearch?<ApprovedCatalogBrowser market={market} initialQuery={initialSearch} initialPage={searchSeed?searchSeed.page:initialPage} first={searchSeed?.view??null}/>
    :searchOnly&&rows!==null&&!error?<ApprovedCatalogBrowser market={market} products={rows} initialQuery={initialSearch} images={Object.fromEntries(rows.map(row=>[row.listing_id,imageFor(row)]))}/>:browseEmpty?<BrowseProducts market={market}/>:homePage&&error?<><BrowseProducts market={market}/><div role="alert" className="mx-auto max-w-7xl px-4 pb-6 text-center text-sm text-muted-foreground"><p>{pc.refreshFailed}</p><button type="button" className="btn-outline btn-compact mt-3" onClick={()=>setAttempt(v=>v+1)}>{pc.retry}</button></div></>:offers.state==="off"&&(!origin||!key)?<EmptyState className="mt-6" title={pc.emptyTitle} body={pc.emptyText}/>
    :error?<div className="min-h-[20rem]"><CatalogUnavailable market={market} level={slug?"h1":"h2"} onRetry={()=>setAttempt(v=>v+1)}/></div>
    :rows===null&&homePage&&homePicks?.length&&offers.state==="off"?<ShelvesWait/>
    :rows===null&&!(slug&&detail&&offers.state==="off")?<div className="mt-6 min-h-[33rem] sm:min-h-[24rem]"><GridSkeleton count={4}/></div>
    :slug&&offerVersion&&offerVersions?<div className="mt-8"><OfferProductPanel key={offerVersion.version_id} market={market} version={offerVersion} versions={offerVersions}/>
      <div className="mt-8"><h2 className="ym-h3 mb-4">{pc.moreChoices}</h2><div className={gridClass}>{recommendOffers(offerVersion,offerVersions).map(v=><ProductTile key={v.listing_id} item={offerListing(v)} market={market} image={v.image}/>)}</div></div></div>
    :slug&&offerVersions?<EmptyState className="mt-6" level="h1" title={pc.notInStoreTitle} body={pc.notInStoreText}/>
    :slug?detail?<div className="mt-2"><ReleasedEditorial key={market+slug} origin={origin} apiKey={key} market={market} slug={slug} fallback={<ReleasedProductPage key={detail.listing_id} origin={origin} apiKey={key} market={market} detail={detail} initialPage={seededFor===slug?initial?.page??null:null} fallback={<ApprovedProductGallery market={market} detail={detail}/>}/>}/>
      {rows&&<SafePart name="recommendations"><Suspense fallback={null}><ProductRecommendations market={market} current={detail} rows={rows}/></Suspense></SafePart>}</div>
    :!detailDone?<div className="mt-6 min-h-[33rem] sm:min-h-[24rem]"><GridSkeleton count={4}/></div>
    :<EmptyState className="mt-6" level="h1" title={pc.notInStoreTitle} body={pc.notInStoreText}/>
    :matching.length?<>{offerVersions&&<div className="mt-5"><FixtureNotice/></div>}{homePage&&!term.trim()&&!offerVersions?<HomeShelves market={market} rows={matching} categories={shelfSections} shownAbove={firstShelf?firstShelf.length:0}/>:<><div className={"mt-6 "+gridClass}>{matching.slice(0,visibleCount).map((item,i)=><ProductTile key={item.listing_id} item={item} market={market} image={imageFor(item)}/>)}</div>{matching.length>visibleCount&&<div className="mt-8 text-center"><p className="mb-3 text-xs text-muted-foreground">{sc.shownOf(Math.min(visibleCount,matching.length),matching.length)}</p><button type="button" data-load-more="" className="btn-outline" onClick={()=>setVisibleCount(n=>n+16)}>{pc.loadMore}</button></div>}</>}</>
    :<EmptyState className="mt-6" title={rows?.length?pc.noMatchTitle:pc.startTitle} body={rows?.length?pc.tryOtherWord:pc.browseIdea}/>}
   </section>
   {homePage&&<><OrderSteps market={market}/><HomeQuestions market={market}/><StoryLine/></>}
  </main>
  <StoreFooter market={market} here={homePage?"home":null}/>
 </div>;
}
