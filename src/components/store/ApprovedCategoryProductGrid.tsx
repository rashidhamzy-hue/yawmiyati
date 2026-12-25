import {CatalogUnavailable} from "./CatalogUnavailable";
import {byRank,loadStoreCatalog,sameRows} from "@/lib/store/store-catalog";
import {usePageSeed} from "@/lib/store/page-seed";
import {pageCopy} from "@/lib/store/page-copy";
import {useEffect,useMemo,useState} from "react";
import {assistantCopy} from "@/lib/store/assistant-copy";
import {openAssistant} from "@/lib/store/assistant-open";
import {previewCatalogActive,useOfferVersions} from "@/lib/store/offer-source";
import {offerListing} from "@/lib/store/offer-version";
import {SlidersHorizontal,Tag} from "lucide-react";
import {SECTION_PAGE,isSectionSort,onOffer,sectionPagePath,sortSection,type SectionSort} from "@/lib/store/section-browse";
import {ProductTile,GridSkeleton,gridClass,listingImage} from "./ProductTile";
import {shopCopy} from "@/lib/store/shop-copy";
import {publicBrowserConfig} from "@/lib/store/staging-public-config";
import {parseMinorUnits,type MarketCode} from "@/lib/store/markets";
import {type PublicCategorySlug,type PublicListing} from "@/lib/store/public-catalog";
import {normalizeSearch} from "@/lib/store/smart-search";
import {SUB_SECTIONS,subSectionOf} from "@/lib/store/sub-sections";
/** A sub-section is offered as a filter only when the store holds this many of its products. */
export const SUB_SECTION_MIN=3;
const {origin,key}=publicBrowserConfig(import.meta.env.VITE_YAWMIYATI_SUPABASE_URL,import.meta.env.VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY);
/**
 * Shows real category products only when the public RPC returns explicitly
 * owner-approved category assignments on released, stock-verified listings.
 * Until that backend contract exists, the editorial category page stays intact.
 */
export function ApprovedCategoryProductGrid({market,slug,categoryTitle,page:pageNumber=1}:{market:MarketCode;slug:PublicCategorySlug;categoryTitle:string;
 /** `?page=N` (25 Dec 2026): every product of a long section has an address a visitor or a search engine can open, in the first HTML. */
 page?:number}){
 // What the server already read (page seed) is in the first HTML: no skeleton, and the first pictures load at once.
 // A section page's seed is the ONE page shown and the section's counts (`sectionPage`); `rows` is a whole catalogue.
 const page=usePageSeed(market),seed=page?.rows??null;
 const seedPage=page?.sectionPage&&page.sectionPage.slug===slug&&page.sectionPage.page===pageNumber?page.sectionPage:null;
 const [catalog,setCatalog]=useState<PublicListing[]|null>(()=>seed?byRank(seed):null);
 // The quiet read of the whole catalogue failed: said only when the shopper asks for something that needs it.
 const [readFailed,setReadFailed]=useState(false);
 const copy=shopCopy(market),pc=pageCopy(market);
 const [visibleCount,setVisibleCount]=useState(SECTION_PAGE);
 const [filtersOpen,setFiltersOpen]=useState(false);
 const offers=useOfferVersions(market);
 const [sort,setSort]=useState<SectionSort>("featured");
 const [offersOnly,setOffersOnly]=useState(false);
 const [failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 const [query,setQuery]=useState("");
 const [minPrice,setMinPrice]=useState("");
 const [maxPrice,setMaxPrice]=useState("");
 // The chosen sub-section follows ?sub= (shareable, and "see all" under a product lands on it); read after the first paint so the server HTML stays the same.
 const [sub,setSub]=useState("");
 useEffect(()=>{setSub(new URLSearchParams(window.location.search).get("sub")??"");},[market,slug]);
 const chooseSub=(id:string)=>{setSub(id);const url=new URL(window.location.href);if(id)url.searchParams.set("sub",id);else url.searchParams.delete("sub");window.history.replaceState(window.history.state,"",url);};
 useEffect(()=>{setVisibleCount(SECTION_PAGE);setQuery("");setSort("featured");setOffersOnly(false);},[market,slug]);
 useEffect(()=>setVisibleCount(SECTION_PAGE),[query,sort,minPrice,maxPrice,sub,offersOnly]);
 useEffect(()=>{
  if(previewCatalogActive()||offers.state!=="off"||!origin||!key){setCatalog([]);return;}
  let active=true;
  if((seed||seedPage)&&attempt===0){
   // Seeded: the products are already on the page; one quiet read brings the whole catalogue (sort, filters and
   // "more" work from it) and never blanks the grid.
   setReadFailed(false);
   loadStoreCatalog(market).then(rows=>{if(active)setCatalog(now=>now&&sameRows(now,rows)?now:rows);}).catch(()=>{if(active)setReadFailed(true);});
   return ()=>{active=false;};
  }
  setCatalog(null);setFailed(false);
  // A failed load is said as such (with retry and the other sections); it used to look like an empty section.
  loadStoreCatalog(market).then(rows=>{if(active)setCatalog(rows);}).catch(()=>{if(active){setCatalog([]);setFailed(true);}});
  return ()=>{active=false;};
 },[market,offers.state,attempt,seed,seedPage]);
 const versions=offers.state==="ready"?offers.versions:[];
 const imageByListing=useMemo(()=>new Map(versions.map(v=>[v.listing_id,v.image])),[versions]);
 // Until the whole catalogue arrives the page shows exactly what the server sent: its 16 products and the section's counts.
 const partial=offers.state==="off"&&catalog===null&&attempt===0?seedPage:null;
 const approved=(offers.state==="ready"?versions.map(offerListing):catalog??[]).filter(row=>row.approved_category_slugs?.includes(slug));
 const subOf=useMemo(()=>new Map(approved.map(row=>[row.listing_id,subSectionOf(row.title,slug)])),[approved,slug]);
 const subs=(SUB_SECTIONS[slug]??[]).map(rule=>({id:rule.id,label:copy.subSections[slug+":"+rule.id],count:partial?partial.subs[rule.id]??0:approved.filter(row=>subOf.get(row.listing_id)===rule.id).length})).filter(x=>x.label&&x.count>=SUB_SECTION_MIN);
 const activeSub=subs.some(x=>x.id===sub)?sub:"";
 let minMinor:number|undefined,maxMinor:number|undefined,invalidPrice=false;
 try{minMinor=minPrice?parseMinorUnits(market,minPrice):undefined;maxMinor=maxPrice?parseMinorUnits(market,maxPrice):undefined;}catch{invalidPrice=true;}
 if(minMinor!==undefined&&maxMinor!==undefined&&minMinor>maxMinor)invalidPrice=true;
 // The "on offer" switch is shown only when the section holds such a product today (a lower price now, or delivery in the price).
 const total=partial?partial.total:approved.length;
 const offerCount=partial?partial.offerCount:approved.filter(onOffer).length,onlyOffers=offersOnly&&offerCount>0;
 const shown=useMemo(()=>{const normalized=normalizeSearch(query);const result=approved.filter(x=>{const price=Number(x.price_minor);return (!activeSub||subOf.get(x.listing_id)===activeSub)&&(!onlyOffers||onOffer(x))&&(!normalized||normalizeSearch(x.title).includes(normalized))&&(minMinor===undefined||price>=minMinor)&&(maxMinor===undefined||price<=maxMinor);});return sortSection(result,sort);},[approved,query,sort,minPrice,maxPrice,market,activeSub,subOf,onlyOffers]);
 const filtered=!!(activeSub||onlyOffers||query||minPrice||maxPrice);
 // Pages exist for the section as it is listed (no filter, the store's own order). A page past the end shows the first.
 const paged=!filtered&&sort==="featured"&&!invalidPrice,from=partial?(pageNumber-1)*SECTION_PAGE:paged&&(pageNumber-1)*SECTION_PAGE<shown.length?(pageNumber-1)*SECTION_PAGE:0;
 // `listed`: how many products the list being paged holds; `tiles`: the cards shown.
 const listed=partial?partial.total:shown.length,tiles=partial?(invalidPrice?[]:partial.rows):(invalidPrice?[]:shown).slice(from,from+visibleCount);
 const upTo=partial?from+partial.rows.length:Math.min(from+visibleCount,shown.length),nextPage=upTo/SECTION_PAGE+1;
 // A sort, a filter or "more" needs the whole catalogue. Asked for before it arrived, the page keeps the server's
 // products and counts, marked busy, and answers the moment the read lands (it started when the page did).
 const waiting=!!partial&&(filtered||sort!=="featured"||visibleCount>SECTION_PAGE)&&!invalidPrice;
 useEffect(()=>{
  if(!waiting||!readFailed)return;
  // The read failed. "More" alone has a real address: go to the next page. Anything else: read again, and say so if that fails too.
  if(paged)window.location.assign(sectionPagePath(market,slug,nextPage));else setAttempt(n=>n+1);
 },[waiting,readFailed]);
 const clearAll=()=>{chooseSub("");setOffersOnly(false);setQuery("");setMinPrice("");setMaxPrice("");};
 if(offers.state==="loading"||(offers.state==="off"&&catalog===null&&!partial))return <section data-section-products="" aria-label={pc.sectionProducts} className="mt-6 min-h-[33rem] sm:min-h-[24rem]" aria-busy="true"><GridSkeleton count={4}/></section>;
 if(failed)return <section data-section-products="" aria-label={pc.sectionProducts}><CatalogUnavailable market={market} onRetry={()=>setAttempt(n=>n+1)}/></section>;
 if(!total)return <section data-section-products="" aria-label={pc.sectionProducts} className="ym-card mt-6 flex min-h-[20rem] flex-col items-center justify-center px-5 py-10 text-center sm:min-h-[20rem]"><h2 className="ym-h3">{copy.sectionEmptyTitle}</h2><p className="ym-body mt-2">{copy.sectionEmptyBody}</p><a href={"/"+market+"/search"} className="btn-outline mt-5">{copy.allProducts}</a></section>;
 return <section data-section-products="" aria-label={pc.sectionProducts} className="mt-6 space-y-4">
  <div className="flex items-end justify-between gap-3">
   <h2 className="ym-h2">{pc.productsOf(categoryTitle)}</h2>
   <span className="text-xs text-muted-foreground" data-section-count="" aria-live="polite">{copy.productsCount(filtered&&!invalidPrice&&!partial?shown.length:total)}</span>
  </div>
  {offers.state==="ready"&&<p role="note" className="rounded-xl border border-dashed p-3 text-xs">{pc.previewOnly}</p>}
  {subs.length>=2&&<div role="group" aria-label={copy.subLabel} data-sub-sections="" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap">
   {[{id:"",label:copy.subAll,count:total},...subs].map(x=><button key={x.id} type="button" data-sub={x.id} aria-pressed={activeSub===x.id} onClick={()=>chooseSub(x.id)} className={"inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold "+(activeSub===x.id?"border-primary bg-primary-soft text-primary":"bg-card text-foreground")}>{x.label}<span className="text-muted-foreground">{x.count}</span></button>)}
  </div>}
  <div>
   <div className="flex items-center gap-2"><select data-sort="" aria-label={copy.sortLabel} value={sort} onChange={e=>{if(isSectionSort(e.target.value))setSort(e.target.value);}} className="field min-h-11 min-w-0 flex-1 text-sm sm:max-w-xs"><option value="featured">{copy.sortFeatured}</option><option value="newest">{copy.sortNewest}</option><option value="low">{copy.sortLow}</option><option value="high">{copy.sortHigh}</option><option value="offers">{copy.sortOffers}</option></select>{offerCount>0&&<button type="button" data-filter-offer="" aria-pressed={onlyOffers} onClick={()=>setOffersOnly(v=>!v)} className={"inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold "+(onlyOffers?"border-primary bg-primary-soft text-primary":"bg-card text-foreground")}><Tag className="h-3.5 w-3.5" aria-hidden="true"/>{copy.filterOffers}<span className="text-muted-foreground">{offerCount}</span></button>}<button type="button" aria-expanded={filtersOpen} aria-controls="category-filters" data-filter-toggle="" onClick={()=>setFiltersOpen(v=>!v)} aria-label={copy.filter} className="btn-quiet shrink-0 max-[430px]:min-w-11 max-[430px]:px-3"><SlidersHorizontal className="h-4 w-4" aria-hidden="true"/><span className="max-[430px]:sr-only">{copy.filter}</span>{(query||minPrice||maxPrice)?" •":""}</button></div>
   <div id="category-filters" data-price-range="" className={(filtersOpen||query||minPrice||maxPrice?"grid":"hidden")+" mt-2 gap-2 sm:grid-cols-3"}><input type="search" data-section-search="" aria-label={pc.searchInThisSection} placeholder={copy.searchInSection} value={query} onChange={e=>setQuery(e.target.value)} className="field min-h-11 min-w-0 text-sm sm:col-span-2"/><div className="grid grid-cols-2 gap-2"><input inputMode="decimal" aria-label={pc.lowestPrice} placeholder={copy.priceFrom} value={minPrice} onChange={e=>setMinPrice(e.target.value)} className="field min-w-0 text-sm"/><input inputMode="decimal" aria-label={pc.highestPrice} placeholder={copy.priceTo} value={maxPrice} onChange={e=>setMaxPrice(e.target.value)} className="field min-w-0 text-sm"/></div></div>
  </div>
  {invalidPrice&&<p role="alert" className="text-sm text-destructive">{copy.priceRangeError}</p>}{!invalidPrice&&!partial&&!shown.length&&<div role="status" className="ym-card p-4 text-sm"><p>{copy.noResults}</p>
   {filtered&&<button type="button" className="mt-3 block min-h-11 font-bold underline underline-offset-4" onClick={clearAll} data-clear-filters="">{pc.clearFilters}</button>}
   <button type="button" className="mt-3 font-bold underline underline-offset-4" onClick={()=>openAssistant()} data-ask-assistant="">{assistantCopy(market).searchEmptyAsk}</button></div>}
  <div className={gridClass+(waiting?" opacity-60":"")} aria-busy={waiting||undefined} data-section-waiting={waiting?"":undefined}>
   {/* Tiles load lazily: the section banner above them is the largest thing on the page, and since the products come
       with the first HTML (session 8) eager tiles competed with it (lab LCP 4.0 -> 5.1 s). On-screen tiles still load. */}
   {tiles.map(item=><ProductTile key={item.listing_id} item={item} market={market} image={imageByListing.get(item.listing_id)??listingImage(item)}/>)}
  </div>
  {/* A long section stays light: 16 cards first, 16 more with each tap, and the count says how far she is. */}
  {!invalidPrice&&(listed>upTo||from>0)&&<nav aria-label={copy.sectionPages} className="pt-2 text-center" data-section-pages=""><p className="mb-3 text-xs text-muted-foreground" data-shown-of="">{from>0?(from+1)+" - ":""}{upTo} / {listed}</p>
   <div className="flex flex-wrap items-center justify-center gap-2">
    {from>0&&<a href={sectionPagePath(market,slug,pageNumber-1)} rel="prev" className="btn-quiet" data-prev-page="">{copy.previousPage}</a>}
    {listed>upTo&&(paged
     // A real address for the next page; with the page running, a tap adds the next 16 below instead of leaving.
     ?<a href={sectionPagePath(market,slug,nextPage)} rel="next" data-load-more="" className="btn-outline" onClick={e=>{e.preventDefault();setVisibleCount(n=>n+SECTION_PAGE);}}>{copy.loadMore}</a>
     :<button type="button" data-load-more="" className="btn-outline" onClick={()=>setVisibleCount(n=>n+SECTION_PAGE)}>{copy.loadMore}</button>)}
   </div></nav>}
 </section>;
}
