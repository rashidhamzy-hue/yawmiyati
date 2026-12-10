import {CatalogUnavailable} from "./CatalogUnavailable";
import {byRank,loadStoreCatalog,sameRows} from "@/lib/store/store-catalog";
import {usePageSeed} from "@/lib/store/page-seed";
import {pageCopy} from "@/lib/store/page-copy";
import {useEffect,useMemo,useState} from "react";
import {assistantCopy} from "@/lib/store/assistant-copy";
import {openAssistant} from "@/lib/store/assistant-open";
import {previewCatalogActive,useOfferVersions} from "@/lib/store/offer-source";
import {offerListing} from "@/lib/store/offer-version";
import {SlidersHorizontal} from "lucide-react";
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
export function ApprovedCategoryProductGrid({market,slug,categoryTitle}:{market:MarketCode;slug:PublicCategorySlug;categoryTitle:string}){
 // Rows the server already read (page seed) are in the first HTML: no skeleton, and the first pictures load at once.
 const page=usePageSeed(market),seed=page?.sectionRows??page?.rows??null;
 const [catalog,setCatalog]=useState<PublicListing[]|null>(()=>seed?byRank(seed):null);
 const copy=shopCopy(market),pc=pageCopy(market);
 const [visibleCount,setVisibleCount]=useState(16);
 const [filtersOpen,setFiltersOpen]=useState(false);
 const offers=useOfferVersions(market);
 const [sort,setSort]=useState("featured");
 const [failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 const [query,setQuery]=useState("");
 const [minPrice,setMinPrice]=useState("");
 const [maxPrice,setMaxPrice]=useState("");
 // The chosen sub-section follows ?sub= (shareable, and "see all" under a product lands on it); read after the first paint so the server HTML stays the same.
 const [sub,setSub]=useState("");
 useEffect(()=>{setSub(new URLSearchParams(window.location.search).get("sub")??"");},[market,slug]);
 const chooseSub=(id:string)=>{setSub(id);const url=new URL(window.location.href);if(id)url.searchParams.set("sub",id);else url.searchParams.delete("sub");window.history.replaceState(window.history.state,"",url);};
 useEffect(()=>{setVisibleCount(16);setQuery("");setSort("featured");},[market,slug]);
 useEffect(()=>setVisibleCount(16),[query,sort,minPrice,maxPrice,sub]);
 useEffect(()=>{
  if(previewCatalogActive()||offers.state!=="off"||!origin||!key){setCatalog([]);return;}
  let active=true;
  if(seed&&attempt===0){
   // Seeded: the products are already on the page; one quiet read brings them up to date and never blanks the grid.
   loadStoreCatalog(market).then(rows=>{if(active)setCatalog(now=>now&&sameRows(now,rows)?now:rows);}).catch(()=>undefined);
   return ()=>{active=false;};
  }
  setCatalog(null);setFailed(false);
  // A failed load is said as such (with retry and the other sections); it used to look like an empty section.
  loadStoreCatalog(market).then(rows=>{if(active)setCatalog(rows);}).catch(()=>{if(active){setCatalog([]);setFailed(true);}});
  return ()=>{active=false;};
 },[market,offers.state,attempt,seed]);
 const versions=offers.state==="ready"?offers.versions:[];
 const imageByListing=useMemo(()=>new Map(versions.map(v=>[v.listing_id,v.image])),[versions]);
 const approved=(offers.state==="ready"?versions.map(offerListing):catalog??[]).filter(row=>row.approved_category_slugs?.includes(slug));
 const subOf=useMemo(()=>new Map(approved.map(row=>[row.listing_id,subSectionOf(row.title,slug)])),[approved,slug]);
 const subs=(SUB_SECTIONS[slug]??[]).map(rule=>({id:rule.id,label:copy.subSections[slug+":"+rule.id],count:approved.filter(row=>subOf.get(row.listing_id)===rule.id).length})).filter(x=>x.label&&x.count>=SUB_SECTION_MIN);
 const activeSub=subs.some(x=>x.id===sub)?sub:"";
 let minMinor:number|undefined,maxMinor:number|undefined,invalidPrice=false;
 try{minMinor=minPrice?parseMinorUnits(market,minPrice):undefined;maxMinor=maxPrice?parseMinorUnits(market,maxPrice):undefined;}catch{invalidPrice=true;}
 if(minMinor!==undefined&&maxMinor!==undefined&&minMinor>maxMinor)invalidPrice=true;
 const shown=useMemo(()=>{const normalized=normalizeSearch(query);const result=approved.filter(x=>{const price=Number(x.price_minor);return (!activeSub||subOf.get(x.listing_id)===activeSub)&&(!normalized||normalizeSearch(x.title).includes(normalized))&&(minMinor===undefined||price>=minMinor)&&(maxMinor===undefined||price<=maxMinor);});if(sort==="popular")result.sort((a,b)=>(a.popularity_rank??Number.MAX_SAFE_INTEGER)-(b.popularity_rank??Number.MAX_SAFE_INTEGER));if(sort==="low"||sort==="high")result.sort((a,b)=>{const x=BigInt(a.price_minor),y=BigInt(b.price_minor);return (x===y?0:x<y?-1:1)*(sort==="low"?1:-1);});return result;},[approved,query,sort,minPrice,maxPrice,market,activeSub,subOf]);
 if(offers.state==="loading"||(offers.state==="off"&&catalog===null))return <section data-section-products="" aria-label={pc.sectionProducts} className="mt-6 min-h-[33rem] sm:min-h-[24rem]" aria-busy="true"><GridSkeleton count={4}/></section>;
 if(failed)return <section data-section-products="" aria-label={pc.sectionProducts}><CatalogUnavailable market={market} onRetry={()=>setAttempt(n=>n+1)}/></section>;
 if(!approved.length)return <section data-section-products="" aria-label={pc.sectionProducts} className="ym-card mt-6 flex min-h-[20rem] flex-col items-center justify-center px-5 py-10 text-center sm:min-h-[20rem]"><h2 className="ym-h3">{copy.sectionEmptyTitle}</h2><p className="ym-body mt-2">{copy.sectionEmptyBody}</p><a href={"/"+market+"/search"} className="btn-outline mt-5">{copy.allProducts}</a></section>;
 return <section data-section-products="" aria-label={pc.sectionProducts} className="mt-6 space-y-4">
  <div className="flex items-end justify-between gap-3">
   <h2 className="ym-h2">{pc.productsOf(categoryTitle)}</h2>
   <span className="text-xs text-muted-foreground">{copy.productsCount(approved.length)}</span>
  </div>
  {offers.state==="ready"&&<p role="note" className="rounded-xl border border-dashed p-3 text-xs">{pc.previewOnly}</p>}
  {subs.length>=2&&<div role="group" aria-label={copy.subLabel} data-sub-sections="" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap">
   {[{id:"",label:copy.subAll,count:approved.length},...subs].map(x=><button key={x.id} type="button" data-sub={x.id} aria-pressed={activeSub===x.id} onClick={()=>chooseSub(x.id)} className={"inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold "+(activeSub===x.id?"border-primary bg-primary-soft text-primary":"bg-card text-foreground")}>{x.label}<span className="text-muted-foreground">{x.count}</span></button>)}
  </div>}
  <div>
   <div className="flex items-center gap-2"><select data-sort="" aria-label={copy.sortLabel} value={sort} onChange={e=>setSort(e.target.value)} className="field min-h-11 min-w-0 flex-1 text-sm sm:max-w-xs">{approved.some(row=>row.popularity_rank!==undefined)&&<option value="popular">{pc.mostPopular}</option>}<option value="featured">{copy.sortFeatured}</option><option value="low">{copy.sortLow}</option><option value="high">{copy.sortHigh}</option></select><button type="button" aria-expanded={filtersOpen} aria-controls="category-filters" data-filter-toggle="" onClick={()=>setFiltersOpen(v=>!v)} className="btn-quiet shrink-0"><SlidersHorizontal className="h-4 w-4" aria-hidden="true"/>{copy.filter}{(query||minPrice||maxPrice)?" •":""}</button></div>
   <div id="category-filters" className={(filtersOpen?"grid":"hidden")+" mt-2 gap-2 sm:grid-cols-3"}><input type="search" data-section-search="" aria-label={pc.searchInThisSection} placeholder={copy.searchInSection} value={query} onChange={e=>setQuery(e.target.value)} className="field min-h-11 min-w-0 text-sm sm:col-span-2"/><div className="grid grid-cols-2 gap-2"><input inputMode="decimal" aria-label={pc.lowestPrice} placeholder={copy.priceFrom} value={minPrice} onChange={e=>setMinPrice(e.target.value)} className="field min-w-0 text-sm"/><input inputMode="decimal" aria-label={pc.highestPrice} placeholder={copy.priceTo} value={maxPrice} onChange={e=>setMaxPrice(e.target.value)} className="field min-w-0 text-sm"/></div></div>
  </div>
  {invalidPrice&&<p role="alert" className="text-sm text-destructive">{copy.priceRangeError}</p>}{!invalidPrice&&!shown.length&&<div role="status" className="ym-card p-4 text-sm"><p>{copy.noResults}</p>
   <button type="button" className="mt-3 font-bold underline underline-offset-4" onClick={()=>openAssistant()} data-ask-assistant="">{assistantCopy(market).searchEmptyAsk}</button></div>}
  <div className={gridClass}>
   {/* Tiles load lazily: the section banner above them is the largest thing on the page, and since the products come
       with the first HTML (session 8) eager tiles competed with it (lab LCP 4.0 -> 5.1 s). On-screen tiles still load. */}
   {shown.slice(0,visibleCount).map(item=><ProductTile key={item.listing_id} item={item} market={market} image={imageByListing.get(item.listing_id)??listingImage(item)}/>)}
  </div>
  {shown.length>visibleCount&&<div className="pt-2 text-center"><button className="btn-outline" onClick={()=>setVisibleCount(n=>n+16)}>{copy.loadMore}</button></div>}
 </section>;
}
