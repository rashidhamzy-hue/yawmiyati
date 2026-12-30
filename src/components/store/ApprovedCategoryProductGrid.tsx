import {CatalogUnavailable} from "./CatalogUnavailable";
import {sameRows} from "@/lib/store/store-catalog";
import {readCatalogView} from "@/lib/store/catalog-view-client";
import {sectionView,viewParams,type SectionQuery,type SectionView} from "@/lib/store/catalog-views";
import {usePageSeed} from "@/lib/store/page-seed";
import {pageCopy} from "@/lib/store/page-copy";
import {useEffect,useMemo,useRef,useState} from "react";
import {assistantCopy} from "@/lib/store/assistant-copy";
import {openAssistant} from "@/lib/store/assistant-open";
import {previewCatalogActive,useOfferVersions} from "@/lib/store/offer-source";
import {offerListing} from "@/lib/store/offer-version";
import {SlidersHorizontal,Tag} from "lucide-react";
import {SECTION_PAGE,isSectionSort,sectionPagePath,sectionPages,type SectionSort} from "@/lib/store/section-browse";
import {ProductTile,GridSkeleton,gridClass,listingImage} from "./ProductTile";
import {shopCopy} from "@/lib/store/shop-copy";
import {publicBrowserConfig} from "@/lib/store/staging-public-config";
import {parseMinorUnits,type MarketCode} from "@/lib/store/markets";
import {type PublicCategorySlug} from "@/lib/store/public-catalog";
import {SUB_SECTIONS} from "@/lib/store/sub-sections";
import {FIRST_ROW_TILES} from "@/lib/store/section-filter";
import {SECTION_OWN_PHOTO} from "@/lib/store/sections";
/** A sub-section is offered as a filter only when the store holds this many of its products. */
export const SUB_SECTION_MIN=3;
const {origin,key}=publicBrowserConfig(import.meta.env.VITE_YAWMIYATI_SUPABASE_URL,import.meta.env.VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY);
/** How long the section's filter waits after a keystroke before it asks for a page. */
export const SECTION_TYPING_MS=220;
/** The question a held page answers: the store, the list asked for, and the page it starts on. */
const sectionAsk=(market:MarketCode,asked:SectionQuery,start:number)=>market+"?"+viewParams("section",{sort:"featured",...asked}).toString()+"#"+start;
/**
 * Shows real category products only when the public RPC returns explicitly
 * owner-approved category assignments on released, stock-verified listings.
 * Until that backend contract exists, the editorial category page stays intact.
 */
export function ApprovedCategoryProductGrid({market,slug,categoryTitle,page:pageNumber=1,onCount}:{market:MarketCode;slug:PublicCategorySlug;categoryTitle:string;
 /** `?page=N` (25 Dec 2026): every product of a long section has an address a visitor or a search engine can open, in the first HTML. */
 page?:number;/** The number of products shown, for the page's one heading (owner, 30 Dec 2026: no second heading). */onCount?:(n:number)=>void}){
 // What the server already read (page seed) is in the first HTML: no skeleton, and the first pictures load at once.
 // A section page's seed is the ONE page shown and the section's counts (`sectionPage`).
 const page=usePageSeed(market);
 const seedPage=page?.sectionPage&&page.sectionPage.slug===slug&&page.sectionPage.page===pageNumber?page.sectionPage:null;
 const copy=shopCopy(market),pc=pageCopy(market);
 // How many more pages «عرض المزيد» has added under the first one.
 const [more,setMore]=useState(0);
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
 const ownPhoto=SECTION_OWN_PHOTO.has(slug);
 // `?page=N` past the section's last page, on a page the server could not check: the first page is shown.
 const [pastEnd,setPastEnd]=useState(false);
 useEffect(()=>{setSub(new URLSearchParams(window.location.search).get("sub")??"");},[market,slug]);
 const chooseSub=(id:string)=>{setSub(id);const url=new URL(window.location.href);if(id)url.searchParams.set("sub",id);else url.searchParams.delete("sub");window.history.replaceState(window.history.state,"",url);};
 useEffect(()=>{setMore(0);setQuery("");setSort("featured");setOffersOnly(false);setPastEnd(false);},[market,slug]);
 useEffect(()=>setMore(0),[query,sort,minPrice,maxPrice,sub,offersOnly]);
 const live=offers.state==="off";
 const versions=offers.state==="ready"?offers.versions:[];
 const imageByListing=useMemo(()=>new Map(versions.map(v=>[v.listing_id,v.image])),[versions]);
 // The offline preview holds its own sample products: its pages are worked out here, with the same function the server uses.
 const sample=useMemo(()=>offers.state==="ready"?versions.map(offerListing):null,[offers.state,versions]);
 const sampleHead=useMemo(()=>sample?sectionView(sample,{slug}):null,[sample,slug]);
 /**
  * The pages of the list asked for, one server page each (25 Dec 2026). Sort, the on-offer switch, a sub-section, the
  * words and prices typed in the filter and «عرض المزيد» each ask for ONE page of 16 products (catalog-view-client.ts);
  * the section's own numbers (how many products, how many on offer, how many in each sub-section) come with every
  * answer. The page used to download the whole catalogue (33 requests at 3,200 products) to do the same in the browser.
  * `id`: the question the pages answer; `start`: the first page held; `seeded`: still the server's first HTML, not read again yet.
  */
 const [got,setGot]=useState<{id:string;start:number;views:SectionView[];seeded:boolean}|null>(()=>seedPage?{id:sectionAsk(market,{slug},pageNumber),start:pageNumber,views:[{...seedPage,listed:seedPage.total}],seeded:true}:null);
 // The section's own numbers: from the newest answer held (they do not depend on the filters).
 const head=live?got?.views[0]??null:sampleHead;
 const subs=(SUB_SECTIONS[slug]??[]).map(rule=>({id:rule.id,label:copy.subSections[slug+":"+rule.id],count:head?.subs[rule.id]??0})).filter(x=>x.label&&x.count>=SUB_SECTION_MIN);
 const activeSub=subs.some(x=>x.id===sub)?sub:"";
 let minMinor:number|undefined,maxMinor:number|undefined,invalidPrice=false;
 try{minMinor=minPrice?parseMinorUnits(market,minPrice):undefined;maxMinor=maxPrice?parseMinorUnits(market,maxPrice):undefined;}catch{invalidPrice=true;}
 if(minMinor!==undefined&&maxMinor!==undefined&&minMinor>maxMinor)invalidPrice=true;
 // The "on offer" switch is shown only when the section holds such a product today (a lower price now, or delivery in the price).
 const total=head?.total??0;
 const offerCount=head?.offerCount??0,onlyOffers=offersOnly&&offerCount>0;
 const filtered=!!(activeSub||onlyOffers||query||minPrice||maxPrice);
 // Pages exist for the section as it is listed (no filter, the store's own order). A page past the end shows the first.
 const paged=!filtered&&sort==="featured"&&!invalidPrice,start=paged&&!pastEnd?pageNumber:1;
 const asked:SectionQuery={slug,sort,...(onlyOffers?{offers:true}:{}),...(activeSub?{sub:activeSub}:{}),...(query.trim()?{q:query}:{}),...(minMinor!==undefined?{min:minMinor}:{}),...(maxMinor!==undefined?{max:maxMinor}:{})};
 const id=sectionAsk(market,asked,start);
 const local=useMemo(()=>sample&&!invalidPrice?Array.from({length:more+1},(_,i)=>sectionView(sample,{...asked,page:start+i})):null,[sample,id,more,invalidPrice]); // eslint-disable-line react-hooks/exhaustive-deps
 // Typing in the filter waits a moment before it asks; a tap asks at once.
 const typed=useRef(false);
 useEffect(()=>{
  if(!live||invalidPrice||failed)return;
  if(previewCatalogActive()||!origin||!key){if(!got)setGot({id,start,views:[{slug,page:start,total:0,offerCount:0,subs:{},listed:0,rows:[]}],seeded:false});return;}
  const current=got&&got.id===id?got:null;
  // Already held: the first HTML is read again once, quietly (it may be a stored copy); then only what «عرض المزيد» asks for.
  const refresh=!!current?.seeded&&more===0&&attempt===0;
  const next=!!current&&!refresh&&current.views.length<more+1&&(start-1+current.views.length)*SECTION_PAGE<current.views[0]!.listed;
  if(current&&!refresh&&!next)return;
  let active=true;
  const pageToRead=current&&!refresh?start+current.views.length:start;
  // A tap asks at once; typing waits a moment.
  const ask=()=>{
   readCatalogView(market,"section",{...asked,page:pageToRead},{kept:true}).then(view=>{
    if(!active)return;
    if(!current&&start>1&&!view.rows.length&&view.listed>0){setPastEnd(true);return;}
    setGot(now=>{
     const held=now&&now.id===id?now:null;
     if(refresh)return held?(sameRows(held.views[0]!.rows,view.rows)&&held.views[0]!.total===view.total?{...held,seeded:false}:{id,start,views:[view],seeded:false}):now;
     if(!held)return pageToRead===start?{id,start,views:[view],seeded:false}:now;
     return held.views.length===pageToRead-start?{...held,views:[...held.views,view]}:now;
    });
   }).catch(()=>{
    if(!active||refresh)return;
    // The read failed (the Worker's answer and the whole-catalogue read behind it). «عرض المزيد» alone has a real address:
    // go to the next page. Anything else is said, with a retry.
    if(current&&paged)window.location.assign(sectionPagePath(market,slug,pageToRead));else setFailed(true);
   });
  };
  const timer=typed.current&&!current?setTimeout(ask,SECTION_TYPING_MS):null;
  if(timer===null)ask();
  typed.current=false;
  return ()=>{active=false;if(timer!==null)clearTimeout(timer);};
 },[market,slug,id,more,got,live,invalidPrice,attempt,failed]); // eslint-disable-line react-hooks/exhaustive-deps
 // `loaded`: the pages of the list asked for. Until its first page arrives the last answer stays on screen, marked busy.
 const loaded=live?(got&&got.id===id?got.views:null):local;
 const views=loaded??(live?got?.views:null)??[];
 const from=((loaded||!got?start:got.start)-1)*SECTION_PAGE;
 // `listed`: how many products the list being paged holds; `tiles`: the cards shown.
 const listed=views[0]?.listed??0,tiles=invalidPrice?[]:views.flatMap(v=>v.rows);
 const pageCount=sectionPages(listed),upTo=from+tiles.length,nextPage=upTo/SECTION_PAGE+1;
 const waiting=live&&!invalidPrice&&!!got&&(!loaded||(loaded.length<more+1&&upTo<listed));
 const clearAll=()=>{chooseSub("");setOffersOnly(false);setQuery("");setMinPrice("");setMaxPrice("");};
 const shownCount=failed||offers.state==="loading"||(live&&!got)?null:filtered&&!invalidPrice&&loaded?listed:total;
 useEffect(()=>{if(shownCount!==null)onCount?.(shownCount);},[shownCount,onCount]);
 if(failed)return <section data-section-products="" aria-label={pc.sectionProducts}><CatalogUnavailable market={market} onRetry={()=>{setFailed(false);setAttempt(n=>n+1);}}/></section>;
 if(offers.state==="loading"||(live&&!got))return <section data-section-products="" aria-label={pc.sectionProducts} className="mt-6 min-h-[33rem] sm:min-h-[24rem]" aria-busy="true"><GridSkeleton count={4}/></section>;
 if(!total)return <section data-section-products="" aria-label={pc.sectionProducts} className="ym-card mt-6 flex min-h-[20rem] flex-col items-center justify-center px-5 py-10 text-center sm:min-h-[20rem]"><h2 className="ym-h3">{copy.sectionEmptyTitle}</h2><p className="ym-body mt-2">{copy.sectionEmptyBody}</p><a href={"/"+market+"/search"} className="btn-outline mt-5">{copy.allProducts}</a></section>;
 return <section data-section-products="" aria-label={pc.sectionProducts} className="mt-3 space-y-3">
  <h2 className="sr-only">{pc.productsOf(categoryTitle)} <span data-section-count="" aria-live="polite">{copy.productsCount(filtered&&!invalidPrice&&loaded?listed:total)}</span></h2>
  {offers.state==="ready"&&<p role="note" className="rounded-card border border-dashed p-3 text-xs">{pc.previewOnly}</p>}
  {subs.length>=2&&<div role="group" aria-label={copy.subLabel} data-sub-sections="" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap">
   {[{id:"",label:copy.subAll,count:total},...subs].map(x=><button key={x.id} type="button" data-sub={x.id} aria-pressed={activeSub===x.id} onClick={()=>chooseSub(x.id)} className={"ym-option text-xs "+(activeSub===x.id?"ym-option-on":"")}>{x.label}<span className="text-muted-foreground">{x.count}</span></button>)}
  </div>}
  <div>
   <div className="flex items-center gap-2"><select data-sort="" aria-label={copy.sortLabel} value={sort} onChange={e=>{if(isSectionSort(e.target.value))setSort(e.target.value);}} className="field min-h-11 min-w-0 flex-1 text-base sm:max-w-xs sm:text-sm"><option value="featured">{copy.sortFeatured}</option><option value="newest">{copy.sortNewest}</option><option value="low">{copy.sortLow}</option><option value="high">{copy.sortHigh}</option><option value="offers">{copy.sortOffers}</option></select>{offerCount>0&&<button type="button" data-filter-offer="" aria-pressed={onlyOffers} onClick={()=>setOffersOnly(v=>!v)} className={"ym-option px-3.5 text-xs "+(onlyOffers?"ym-option-on":"")}><Tag className="h-3.5 w-3.5" aria-hidden="true"/>{copy.filterOffers}<span className="text-muted-foreground">{offerCount}</span></button>}<button type="button" aria-expanded={filtersOpen} aria-controls="category-filters" data-filter-toggle="" onClick={()=>setFiltersOpen(v=>!v)} aria-label={copy.filter} className="btn-quiet shrink-0 max-[430px]:min-w-11 max-[430px]:px-3"><SlidersHorizontal className="h-4 w-4" aria-hidden="true"/><span className="max-[430px]:sr-only">{copy.filter}</span>{(query||minPrice||maxPrice)?" •":""}</button></div>
   <div id="category-filters" data-price-range="" className={(filtersOpen||query||minPrice||maxPrice?"grid":"hidden")+" mt-2 gap-2 sm:grid-cols-3"}><input type="search" data-section-search="" aria-label={pc.searchInThisSection} placeholder={copy.searchInSection} value={query} onChange={e=>{typed.current=true;setQuery(e.target.value);}} className="field min-h-11 min-w-0 text-base sm:col-span-2 sm:text-sm"/><div className="grid grid-cols-2 gap-2"><input inputMode="decimal" aria-label={pc.lowestPrice} placeholder={copy.priceFrom} value={minPrice} onChange={e=>{typed.current=true;setMinPrice(e.target.value);}} className="field min-w-0 text-base sm:text-sm"/><input inputMode="decimal" aria-label={pc.highestPrice} placeholder={copy.priceTo} value={maxPrice} onChange={e=>{typed.current=true;setMaxPrice(e.target.value);}} className="field min-w-0 text-base sm:text-sm"/></div></div>
  </div>
  {invalidPrice&&<p role="alert" className="text-sm text-destructive">{copy.priceRangeError}</p>}{!invalidPrice&&!!loaded&&!listed&&<div role="status" className="ym-card p-4 text-sm"><p>{copy.noResults}</p>
   {filtered&&<button type="button" className="mt-3 block min-h-11 font-bold underline underline-offset-4" onClick={clearAll} data-clear-filters="">{pc.clearFilters}</button>}
   <button type="button" className="mt-1 block min-h-11 font-bold underline underline-offset-4" onClick={()=>openAssistant()} data-ask-assistant="">{assistantCopy(market).searchEmptyAsk}</button></div>}
  <div className={gridClass+(waiting?" opacity-60":"")} aria-busy={waiting||undefined} data-section-waiting={waiting?"":undefined}>
   {/* Tiles load lazily: the section banner above them is the largest thing on the page, and since the products come
       with the first HTML (session 8) eager tiles competed with it (lab LCP 4.0 -> 5.1 s). On-screen tiles still load. */}
   {/* FIRST ROW (25 Dec 2026, F4): a section without its own photograph opens with a plain banner, so its first tiles
       ARE the largest thing on screen: they load at once, the first two ahead of everything else. */}
   {tiles.map((item,i)=><ProductTile key={item.listing_id} item={item} market={market} image={imageByListing.get(item.listing_id)??listingImage(item)} {...(ownPhoto?{}:{eager:i<FIRST_ROW_TILES,lead:i<2})}/>)}
  </div>
  {/* A long section stays light: 16 cards first, 16 more with each tap (one page asked of the server), and the count says how far she is. */}
  {!invalidPrice&&(listed>upTo||from>0)&&<nav aria-label={copy.sectionPages} className="pt-2 text-center" data-section-pages=""><p className="mb-3 text-xs text-muted-foreground" data-shown-of="">{copy.shownOf(upTo,listed,from+1)}</p>
   <div className="flex flex-wrap items-center justify-center gap-2">
    {from>0&&<a href={sectionPagePath(market,slug,pageNumber-1)} rel="prev" className="btn-quiet" data-prev-page="">{copy.previousPage}</a>}
    {listed>upTo&&(paged
     // A real address for the next page; with the page running, a tap adds the next 16 below instead of leaving.
     ?<a href={sectionPagePath(market,slug,nextPage)} rel="next" data-load-more="" className="btn-outline" onClick={e=>{e.preventDefault();setMore(n=>n+1);}}>{copy.loadMore}</a>
     :<button type="button" data-load-more="" className="btn-outline" onClick={()=>setMore(n=>n+1)}>{copy.loadMore}</button>)}
   </div>
   {/* Every page of the section, one tap from the first (30 Dec 2026): product 250 stood fifteen taps deep. One row that scrolls sideways. */}
   {paged&&pageCount>2&&<div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:justify-center" data-all-pages="">{Array.from({length:pageCount},(_,i)=>i+1).map(n=><a key={n} href={sectionPagePath(market,slug,n)} aria-label={pc.sectionPage(n)} aria-current={n===pageNumber?"page":undefined} className={"ym-option min-w-11 shrink-0 justify-center text-xs "+(n===pageNumber?"ym-option-on":"")}>{n}</a>)}</div>}
   </nav>}
  {pageNumber===1&&<section aria-labelledby="section-guide" className="max-w-3xl pt-6" data-section-guide=""><h2 id="section-guide" className="ym-h3">{pc.sectionGuideTitle(categoryTitle)}</h2><p className="ym-body mt-2">{pc.sectionGuide[slug as keyof typeof pc.sectionGuide]}</p></section>}
  {!!seedPage?.alone?.length&&<nav aria-label={pc.otherProducts} className="pt-2" data-products-alone=""><h2 className="ym-h3">{pc.otherProducts}</h2><ul className="mt-1 grid gap-x-6 sm:grid-cols-2">{seedPage.alone.map(p=><li key={p.slug}><a href={"/"+market+"/p/"+p.slug} className="ym-link inline-flex min-h-11 items-center">{p.title}</a></li>)}</ul></nav>}
 </section>;
}
