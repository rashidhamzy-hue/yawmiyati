import {paymentLabel} from "../../../supabase/functions/_shared/payment-policy";
import { useEffect, useMemo, useRef, useState } from "react";
import { ImageOff, MessageCircle, Search } from "lucide-react";
import { EmptyState, Notice, SectionLinks } from "@/components/store/PageParts";
import { CatalogUnavailable } from "@/components/store/CatalogUnavailable";
import { ProductTile, GridSkeleton, gridClass } from "@/components/store/ProductTile";
import { assistantCopy } from "./assistant-copy";
import { openAssistant } from "./assistant-open";
import { parseMinorUnits, type MarketCode } from "./markets";
import { marketIdentity } from "./market-identity";
import { ActiveFilters, FilterTools, SectionChips, SortPicker } from "@/components/store/ListTools";
import { useListedSections } from "./listed-sections";
import type { ListSort } from "./store-order";
import { formatListingPrice, formatPrice, type PublicDetail, type PublicListing } from "./public-catalog";
import { shopCopy } from "./shop-copy";
import { pageCopy } from "./page-copy";
import { presentApprovedDetail, type ApprovedExtra, type ApprovedSort } from "./approved-product-experience";
import { SEARCH_PAGE, searchView, viewParams, type SearchQuery, type SearchView } from "./catalog-views";
import { readCatalogView } from "./catalog-view-client";
import { SEARCH_SETTLED_MS, searchSeen } from "@/lib/analytics/search-seen";
import { previewCatalogActive } from "./offer-source";
/** How long the search page waits after a keystroke before it asks for results. */
export const SEARCH_TYPING_MS=220;
import { suggestEditorialCategories } from "./smart-search";

/**
 * Reusable public-catalog presentation components.
 * Deliberately NO import of fictional catalog or simulation modules, no
 * checkout actions, and no product claims beyond released RPC fields.
 * Approval extras must come only from a future release-gated public RPC.
 */
export function ApprovedProductGallery({detail,market,extras}:{detail:PublicDetail;market:MarketCode;extras?:ApprovedExtra}) {
  const product=presentApprovedDetail(detail,market,extras);
  const [selected,setSelected]=useState(0);
  const [variantId,setVariantId]=useState("");
  const image=product.images[selected] ?? product.images[0];
  const chosenVariant=product.variants.find(v=>v.id===variantId);
  const pc=pageCopy(market);
  return <article dir="rtl" className="grid gap-6 lg:grid-cols-2" aria-label={pc.productDetails}>
    <div className="space-y-3">
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-card border bg-muted">
        {image?<img key={image.id} src={image.url} alt={image.alt} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-contain"/>:
        <div className="flex flex-col items-center gap-3 px-5 text-center text-muted-foreground"><ImageOff aria-hidden="true" className="h-12 w-12"/><span>{pc.noPicture}</span></div>}
      </div>
      {product.images.length>1&&<div role="group" aria-label={pc.galleryLabel} className="flex flex-wrap gap-2">
        {product.images.map((img,index)=><button key={img.id} type="button" aria-label={pc.showPhoto(index+1)} aria-pressed={image?.id===img.id} onClick={()=>setSelected(index)} className="h-16 w-16 overflow-hidden rounded-card border-2 aria-current={false} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" style={{borderColor:image?.id===img.id?"currentColor":undefined}}><img src={img.url} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover"/></button>)}
      </div>}
    </div>
    <div className="space-y-5">
      <h1 className="ym-h2 break-words">{product.title}</h1>
      <p className="text-sm">{paymentLabel}</p>
      <p className="ym-price ym-price-lg" data-price="">{product.price}</p>
      {product.description.trim()&&<p className="whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">{product.description}</p>}
      {product.variants.length>0&&<fieldset className="space-y-2"><legend className="text-sm font-bold">{pc.optionsTitle}</legend><div className="flex flex-wrap gap-2">{product.variants.map(v=><button key={v.id} type="button" aria-pressed={chosenVariant?.id===v.id} onClick={()=>setVariantId(v.id)} className={`ym-option ${chosenVariant?.id===v.id?"ym-option-on":""}`}>{v.label}</button>)}</div><p className="text-xs text-muted-foreground">{pc.optionsNote}</p></fieldset>}
      {product.specifications.length>0&&<section aria-label={pc.specsTitle}><h2 className="ym-h3 mb-3">{pc.specsTitle}</h2><dl className="ym-card divide-y divide-border px-4">{product.specifications.map((s,index)=><div key={index} className="grid grid-cols-2 gap-3 py-3 text-sm"><dt className="font-semibold">{s.label}</dt><dd className="break-words text-muted-foreground">{s.value}</dd></div>)}</dl></section>}
      <Notice>{pc.previewNote}</Notice>
    </div>
  </article>;
}

type BrowserImages=Record<string,{url:string;alt:string;srcSet?:string}|null|undefined>;
type Asked=Omit<SearchQuery,"page">;
const browseId=(q:Asked,start:number)=>viewParams("search",q).toString()+"#"+start;
const SORT_OF:Record<ListSort,ApprovedSort>={best:"default",newest:"newest",low:"price_asc",high:"price_desc"};
/** The search page's address for a word and a page of its results (a real link: it opens without the page's script). */
const searchHref=(market:MarketCode,q:string,page:number)=>{const p=new URLSearchParams();if(q)p.set("q",q);if(page>1)p.set("page",String(page));const s=p.toString();return "/"+market+"/search"+(s?"?"+s:"");};
/**
 * Search and "all products". One page of 24 at a time (catalog-view-client.ts): the first stands in the HTML, «عرض المزيد»
 * adds the next one under it, and every page keeps a real address (`?page=N`). Without a word the list stands in the
 * store's own order (store-order.ts); typing waits a moment before it asks, and what is on screen stays until the answer arrives.
 * `products`: a catalogue that is already in the browser (the offline preview): searched here, as before.
 * `first`: the answer the server already worked out for this address; it is in the first HTML.
 */
export function ApprovedCatalogBrowser({market,products,images={},initialQuery="",initialPage=1,first=null}:{market:MarketCode;products?:readonly PublicListing[];images?:BrowserImages;initialQuery?:string;initialPage?:number;first?:SearchView|null}) {
  const [query,setQuery]=useState(initialQuery);
  const [sort,setSort]=useState<ListSort>("best");
  const [min,setMin]=useState("");
  const [max,setMax]=useState("");
  const [start,setStart]=useState(initialPage);
  const [more,setMore]=useState(0);
  const [category,setCategory]=useState("all");
  const [offersOnly,setOffersOnly]=useState(false);
  const pc=pageCopy(market),sc=shopCopy(market),categoryNames:Record<string,string>=sc.sectionNames;
  const listed=useListedSections(market);
  // «وصل حديثًا» in the menu opens this page sorted by the newest (?sort=newest); read after the first paint, so the server's HTML stays the same.
  useEffect(()=>{if(new URLSearchParams(window.location.search).get("sort")==="newest"){setSort("newest");setStart(1);}},[]);
  const again=()=>{setStart(1);setMore(0);};
  const parseBound=(value:string)=>value.trim()?parseMinorUnits(market,value.trim()):undefined;
  let minPriceMinor:number|undefined,maxPriceMinor:number|undefined,invalidRange=false;
  try { minPriceMinor=parseBound(min);maxPriceMinor=parseBound(max); }
  catch { invalidRange=true; }
  if(minPriceMinor!==undefined&&maxPriceMinor!==undefined&&minPriceMinor>maxPriceMinor)invalidRange=true;
  const asked:Asked={q:query,category,sort:SORT_OF[sort],...(offersOnly?{offers:true}:{}),...(minPriceMinor!==undefined?{min:minPriceMinor}:{}),...(maxPriceMinor!==undefined?{max:maxPriceMinor}:{})},id=browseId(asked,start);
  // A catalogue already in the browser is searched here; once per question, not on every render.
  const local=useMemo(()=>products&&!invalidRange?Array.from({length:more+1},(_,i)=>searchView(products,market,{...asked,page:start+i})):null,[products,market,id,more,invalidRange]); // eslint-disable-line react-hooks/exhaustive-deps
  const [got,setGot]=useState<{id:string;q:string;views:SearchView[]}|null>(()=>first?{id:browseId({q:initialQuery,category:"all",sort:"default"},initialPage),q:initialQuery.trim(),views:[first]}:null);
  const [failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
  // Typing waits a moment before it asks (a word typed letter by letter is one question, not one per letter); a tap asks at once.
  const typed=useRef(false);
  useEffect(()=>{
    if(products||invalidRange||previewCatalogActive())return;
    const current=got&&got.id===id?got:null;
    if(current&&(current.views.length>=more+1||current.views.length>=(current.views[0]?.pages??1)-start+1))return;
    let live=true;setFailed(false);
    const pageToRead=current?start+current.views.length:start;
    const ask=()=>{void readCatalogView(market,"search",{...asked,page:pageToRead}).then(view=>{if(!live)return;
      setGot(now=>{const held=now&&now.id===id?now:null;if(!held)return pageToRead===start?{id,q:query.trim(),views:[view]}:now;return held.views.length===pageToRead-start?{...held,views:[...held.views,view]}:now;});
    }).catch(()=>{if(live)setFailed(true);});};
    const timer=typed.current&&got&&!current?setTimeout(ask,SEARCH_TYPING_MS):null;
    if(timer===null)ask();
    typed.current=false;
    return()=>{live=false;if(timer!==null)clearTimeout(timer);};
  },[market,id,more,got,invalidRange,attempt,!products]); // eslint-disable-line react-hooks/exhaustive-deps
  const loaded=products?local:got&&got.id===id?got.views:null,views=loaded??got?.views??null,view=views?.[0]??null;
  const waiting=!products&&!invalidRange&&(!loaded||(loaded.length<more+1&&loaded.length<(view?.pages??1)-start+1));
  // A page past the last one (an old link): the first page.
  useEffect(()=>{if(view&&loaded&&start>1&&view.total>0&&!view.products.length)again();},[view,loaded,start]); // eslint-disable-line react-hooks/exhaustive-deps
  const available=listed.filter(s=>view?.categories.some(c=>c===s.slug)),availableCategories=available.map(s=>s.slug as string);
  const reset=()=>{setQuery("");setSort("best");setMin("");setMax("");setCategory("all");setOffersOnly(false);again();};
  const clearFilters=()=>{setMin("");setMax("");setCategory("all");setOffersOnly(false);again();};
  // `counted`: the word the number on screen answers (the last answer stays until the next one arrives, so its number keeps its own wording).
  const q=query.trim(),counted=products?q:got?.q??q,unfiltered=!min&&!max&&sort==="best"&&category==="all"&&!offersOnly;
  // The address carries the search (?q=) and the page of its results, so a search can be shared and comes back with the browser's back button.
  useEffect(()=>{try{const url=new URL(window.location.href),want=unfiltered&&start>1?String(start):"";if((url.searchParams.get("q")??"")===q&&(url.searchParams.get("page")??"")===want)return;if(q)url.searchParams.set("q",q);else url.searchParams.delete("q");if(want)url.searchParams.set("page",want);else url.searchParams.delete("page");window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);}catch{/* no history */}},[q,start,unfiltered]);
  const suggestions=q?suggestEditorialCategories(q).map(g=>g.slug as string).filter(slug=>availableCategories.includes(slug)):[];
  const suggestedSections=(suggestions.length?suggestions:availableCategories).slice(0,4);
  // «قد يعجبك» when a search finds nothing: the store's own ranking (rank), best first.
  const mayLike=q&&view?view.mayLike:[];
  const total=view?.total??0,shown=(views??[]).flatMap(v=>v.products),from=(start-1)*SEARCH_PAGE,upTo=from+shown.length,nextPage=start+(views?.length??1);
  // What she searched for and how much of it we have, once the answer to exactly these words is there. Filters are not a new search.
  const answered=!!q&&unfiltered&&!!loaded&&counted===q;
  useEffect(()=>{if(!answered)return;const t=setTimeout(()=>searchSeen(market,q,total),SEARCH_SETTLED_MS);return()=>clearTimeout(t);},[answered,market,q,total]);
  const price={min,max,setMin:(v:string)=>{typed.current=true;setMin(v);again();},setMax:(v:string)=>{typed.current=true;setMax(v);again();},invalid:invalidRange,currency:marketIdentity[market].currencyLabel};
  const offers={on:offersOnly,toggle:()=>{setOffersOnly(v=>!v);again();}};
  const group={value:category==="all"?"":category,onChange:(slug:string)=>{setCategory(slug||"all");again();},options:[{id:"",label:pc.allSections},...available.map(s=>({id:s.slug as string,label:s.name}))]};
  const head=<div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><h1 className="ym-h1 max-sm:text-2xl">{q?pc.resultsFor(q):pc.allProducts}</h1>
    {/* The one count on the page. A search counts results; the whole catalogue counts products. */}
    {view&&<p className="text-sm text-muted-foreground" data-result-count=""><span role="status">{invalidRange?pc.priceRangeCheck:counted?pc.resultCount(total):pc.productCount(total)}</span></p>}
    {!q&&<p className="w-full text-sm leading-6 text-foreground" data-all-products-intro="">{pc.allProductsIntro}</p>}</div>;
  // Nothing to show yet: the first answer is on its way (no server answer came with the page), or it failed.
  if(!products&&!view&&!invalidRange)return <section dir="rtl" aria-label={pc.browseAllLabel} className="space-y-4" data-catalog-browser="" aria-busy={!failed||undefined}>
    {head}
    {failed?<div className="min-h-[20rem]"><CatalogUnavailable market={market} level="h2" onRetry={()=>setAttempt(n=>n+1)}/></div>:<div className="mt-6 min-h-[33rem] sm:min-h-[24rem]"><GridSkeleton count={4}/></div>}
  </section>;
  return <section dir="rtl" aria-label={pc.browseAllLabel} className="space-y-3" data-catalog-browser="">
    {head}
    <label className="ym-search-field ym-search-field-tall focus-within:border-primary"><Search className="h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><input type="search" aria-label={pc.searchBox} maxLength={120} value={query} onChange={e=>{typed.current=true;setQuery(e.target.value);again();}} placeholder={pc.searchByName} enterKeyHint="search" className="ym-search-input min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"/></label>
    {available.length>0&&<SectionChips market={market} sections={available} value={group.value} onChange={group.onChange} allLabel={pc.allSections} label={pc.filterBySection}/>}
    <div className="flex items-center gap-2">
      <SortPicker market={market} value={sort} onChange={s=>{setSort(s);again();}}/>
      <FilterTools market={market} price={price} offers={offers} group={available.length?group:null} onClear={clearFilters}/>
    </div>
    <ActiveFilters market={market} price={price} offers={offers} group={available.length?group:null} onClear={clearFilters}/>
    <h2 className="sr-only">{pc.searchResultsTitle}</h2>
    {/* A read that failed after the page had results: said, with the results still on screen. */}
    {failed&&waiting&&<div role="alert" className="rounded-card border p-4 text-sm"><p>{pc.refreshFailed}</p><button type="button" className="btn-outline btn-compact mt-3" onClick={()=>setAttempt(n=>n+1)}>{pc.retry}</button></div>}
    {invalidRange?<Notice alert>{pc.priceRangeError}</Notice>:total===0?
      <div data-search-none="" aria-busy={waiting||undefined}>
        <EmptyState status={false} picture="no-result" says={pc.guideMoments.none} title={counted?pc.noMatchFor(counted):pc.noMatchTitle}>
          <button type="button" onClick={reset} className="btn-primary">{pc.showAll}</button>
          <button type="button" className="btn-outline" onClick={()=>openAssistant(q)} data-ask-assistant=""><MessageCircle className="h-4 w-4" aria-hidden="true"/>{assistantCopy(market).openLabel}</button>
        </EmptyState>
        {q&&suggestedSections.length>0&&<div className="mt-6 text-center"><h2 className="text-sm font-bold">{pc.tryTheseSections}</h2><SectionLinks market={market} label={pc.tryTheseSections} className="mt-2" sections={suggestedSections.map(slug=>({slug,name:categoryNames[slug]??slug}))}/></div>}
        {mayLike.length>0&&<section className="mt-8" aria-labelledby="search-may-like"><h2 id="search-may-like" className="ym-h3 mb-3">{pc.youMayLike}</h2><div className={mayLike.length===4?gridClass.replace("sm:grid-cols-3 ",""):gridClass}>{mayLike.map(row=><ProductTile key={row.listing_id} item={row} market={market} {...(images[row.listing_id]?{image:images[row.listing_id]!}:{})}/>)}</div></section>}
      </div>:
      <div className={gridClass+" pt-1"+(waiting&&!loaded?" opacity-60":"")} data-search-results="" aria-busy={waiting||undefined}>
        {/* The store's one card (ProductTile). The first row is on screen when the page opens, so those pictures load at once. */}
        {shown.map((row,index)=><ProductTile key={row.listing_id} item={row} market={market} eager={index<4} lead={index<2} {...(images[row.listing_id]?{image:images[row.listing_id]!}:{})}/>)}
      </div>}
    {/* 24 products, then «عرض المزيد»: the next page has its own address (it opens without the page's script); with the page running, a tap adds it below. */}
    {!invalidRange&&total>0&&(total>upTo||from>0)&&<nav className="pt-3 text-center" aria-label={pc.pagesLabel} data-search-pages="">
      <p className="mb-3 text-xs text-muted-foreground" data-shown-of="">{sc.shownOf(upTo,total,from+1)}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {from>0&&unfiltered&&<a href={searchHref(market,q,start-1)} rel="prev" className="btn-quiet" data-prev-page="">{sc.previousPage}</a>}
        {total>upTo&&(unfiltered?<a href={searchHref(market,q,nextPage)} rel="next" data-load-more="" data-next-page="" className="btn-outline" onClick={e=>{e.preventDefault();setMore(n=>n+1);}}>{sc.loadMore}</a>
          :<button type="button" data-load-more="" className="btn-outline" onClick={()=>setMore(n=>n+1)}>{sc.loadMore}</button>)}
      </div>
    </nav>}
  </section>;
}
