import {featuredOnly} from "./featured";
import {paymentLabel} from "../../../supabase/functions/_shared/payment-policy";
import { useEffect, useState } from "react";
import { ImageOff, MessageCircle } from "lucide-react";
import { EmptyState } from "@/components/store/PageParts";
import { ProductTile, gridClass } from "@/components/store/ProductTile";
import { assistantCopy } from "./assistant-copy";
import { openAssistant } from "./assistant-open";
import { parseMinorUnits, type MarketCode } from "./markets";
import { formatListingPrice, formatPrice, type PublicDetail, type PublicListing } from "./public-catalog";
import { shopCopy } from "./shop-copy";
import { pageCopy } from "./page-copy";
import { filterApprovedListings, presentApprovedDetail, type ApprovedExtra, type ApprovedSort } from "./approved-product-experience";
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
      <h1 className="text-2xl font-extrabold leading-relaxed">{product.title}</h1>
      <p className="text-sm">{paymentLabel}</p>
      <p className="text-xl font-bold">{product.price}</p>
      {product.description.trim()&&<p className="whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">{product.description}</p>}
      {product.variants.length>0&&<fieldset className="space-y-2"><legend className="text-sm font-bold">{pc.optionsTitle}</legend><div className="flex flex-wrap gap-2">{product.variants.map(v=><button key={v.id} type="button" aria-pressed={chosenVariant?.id===v.id} onClick={()=>setVariantId(v.id)} className={`ym-option ${chosenVariant?.id===v.id?"ym-option-on":""}`}>{v.label}</button>)}</div><p className="text-xs text-muted-foreground">{pc.optionsNote}</p></fieldset>}
      {product.specifications.length>0&&<section aria-label={pc.specsTitle}><h2 className="mb-3 text-base font-bold">{pc.specsTitle}</h2><dl className="divide-y rounded-card border px-4">{product.specifications.map((s,index)=><div key={index} className="grid grid-cols-2 gap-3 py-3 text-sm"><dt className="font-semibold">{s.label}</dt><dd className="break-words text-muted-foreground">{s.value}</dd></div>)}</dl></section>}
      <p className="rounded-card bg-muted px-4 py-3 text-sm text-muted-foreground">{pc.previewNote}</p>
    </div>
  </article>;
}

export function ApprovedCatalogBrowser({market,products,images={},initialQuery=""}:{market:MarketCode;products:readonly PublicListing[];images?:Record<string,{url:string;alt:string;srcSet?:string}|null|undefined>;initialQuery?:string}) {
  const [query,setQuery]=useState(initialQuery);
  const [filtersOpen,setFiltersOpen]=useState(false);
  const [sort,setSort]=useState<ApprovedSort>("default");
  const [min,setMin]=useState("");
  const [max,setMax]=useState("");
  const [page,setPage]=useState(1);
  const [category,setCategory]=useState("all");
  const pc=pageCopy(market),categoryNames:Record<string,string>=shopCopy(market).sectionNames;
  const availableCategories=Object.keys(categoryNames).filter(slug=>products.some(row=>row.approved_category_slugs?.includes(slug as NonNullable<PublicListing["approved_category_slugs"]>[number])));
  const categoryProducts=category==="all"?products:products.filter(row=>row.approved_category_slugs?.includes(category as NonNullable<PublicListing["approved_category_slugs"]>[number]));
  const parseBound=(value:string)=>value.trim()?parseMinorUnits(market,value.trim()):undefined;
  let minPriceMinor:number|undefined,maxPriceMinor:number|undefined,invalidRange=false;
  try { minPriceMinor=parseBound(min);maxPriceMinor=parseBound(max); }
  catch { invalidRange=true; }
  if(minPriceMinor!==undefined&&maxPriceMinor!==undefined&&minPriceMinor>maxPriceMinor)invalidRange=true;
  const result=invalidRange?null:filterApprovedListings(categoryProducts,market,{query,sort,minPriceMinor,maxPriceMinor,page,pageSize:12});
  const reset=()=>{setQuery("");setSort("default");setMin("");setMax("");setCategory("all");setPage(1);};
  const hasFilters=Boolean(query||min||max||sort!=="default"||category!=="all");
  const q=query.trim();
  // The address carries the search (?q=), so a search can be shared and comes back with the browser's back button.
  useEffect(()=>{try{const url=new URL(window.location.href);if((url.searchParams.get("q")??"")===q)return;if(q)url.searchParams.set("q",q);else url.searchParams.delete("q");window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);}catch{/* no history */}},[q]);
  const suggestions=q?suggestEditorialCategories(q).map(g=>g.slug as string).filter(slug=>availableCategories.includes(slug)):[];
  const suggestedSections=(suggestions.length?suggestions:availableCategories).slice(0,4);
  // «قد يعجبك» when a search finds nothing: the store's own ranking (rank), best first.
  const mayLike=q?featuredOnly(products).sort((a,b)=>Number(a.rank??Number.MAX_SAFE_INTEGER)-Number(b.rank??Number.MAX_SAFE_INTEGER)).slice(0,4):[];
  const total=result?.total??0;
  return <section dir="rtl" aria-label={pc.browseAllLabel} className="space-y-4" data-catalog-browser="">
    <h1 className="ym-h2">{q?pc.resultsFor(q):pc.allProducts}</h1>
    <div className="space-y-2">
      <input type="search" aria-label={pc.searchBox} maxLength={120} value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}} placeholder={pc.searchByName} enterKeyHint="search" className="field min-h-12 w-full"/>
      {availableCategories.length>0&&<nav aria-label={pc.filterBySection} className="ym-scroller -mx-4 px-4 pb-1 sm:mx-0 sm:px-0">{["all",...availableCategories].map(slug=><button key={slug} type="button" aria-pressed={category===slug} onClick={()=>{setCategory(slug);setPage(1);}} className={"ym-option shrink-0 text-xs font-bold "+(category===slug?"ym-option-on":"")}>{slug==="all"?pc.allSections:categoryNames[slug]}</button>)}</nav>}
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label={pc.sortLabel} value={sort} onChange={e=>{setSort(e.target.value as ApprovedSort);setPage(1);}} className="field min-h-11 min-w-0 flex-1 text-base sm:max-w-xs sm:text-sm">
          <option value="default">{pc.sortRelevance}</option><option value="price_asc">{pc.sortLow}</option><option value="price_desc">{pc.sortHigh}</option><option value="title">{pc.sortName}</option>
        </select>
        <button type="button" aria-expanded={filtersOpen||Boolean(min||max)} aria-controls="catalog-price-filter" onClick={()=>setFiltersOpen(v=>!v)} className="btn-quiet shrink-0">{shopCopy(market).filter}{(min||max)?" •":""}</button>
        {hasFilters&&<button type="button" onClick={reset} className="btn-link shrink-0 px-2 text-xs">{pc.clearFilters}</button>}
      </div>
      <div id="catalog-price-filter" className={(filtersOpen||min||max?"grid":"hidden")+" max-w-sm grid-cols-2 gap-2"}>
        <input inputMode="decimal" aria-label={shopCopy(market).priceFrom} placeholder={shopCopy(market).priceFrom} value={min} onChange={e=>{setMin(e.target.value);setPage(1);}} className="field min-w-0 text-base sm:text-sm"/>
        <input inputMode="decimal" aria-label={shopCopy(market).priceTo} placeholder={shopCopy(market).priceTo} value={max} onChange={e=>{setMax(e.target.value);setPage(1);}} className="field min-w-0 text-base sm:text-sm"/>
      </div>
      {/* The one count on the page, and the results' heading (the product cards below are h3): headings go h1 → h2 → h3
          for screen readers. A role on the h2 itself would replace its heading role (5 Dec: still "heading-order"), so
          the live count is a span inside. A search counts results; the whole catalogue counts products. */}
      <h2 className="pt-1 text-sm font-semibold text-muted-foreground" data-result-count=""><span role="status">{invalidRange?pc.priceRangeCheck:q?pc.resultCount(total):pc.productCount(total)}</span></h2>
    </div>
    {invalidRange?<p role="alert" className="rounded-card border border-destructive/30 p-4 text-sm">{pc.priceRangeError}</p>:total===0?
      <div data-search-none="">
        <EmptyState status={false} title={q?pc.noMatchFor(q):pc.noMatchTitle} body={pc.tryOtherWord}>
          <button type="button" onClick={reset} className="btn-primary">{pc.showAll}</button>
          <button type="button" className="btn-outline" onClick={()=>openAssistant(q)} data-ask-assistant=""><MessageCircle className="h-4 w-4" aria-hidden="true"/>{assistantCopy(market).openLabel}</button>
        </EmptyState>
        {q&&suggestedSections.length>0&&<div className="mt-6 text-center"><h2 className="text-sm font-bold">{pc.tryTheseSections}</h2><div className="mt-2 flex flex-wrap justify-center gap-2">{suggestedSections.map(slug=><a key={slug} href={`/${market}/c/${slug}`} className="ym-option text-xs font-bold text-primary">{categoryNames[slug]}</a>)}</div></div>}
        {mayLike.length>0&&<section className="mt-8" aria-labelledby="search-may-like"><h2 id="search-may-like" className="ym-h3 mb-3">{pc.youMayLike}</h2><div className={gridClass}>{mayLike.map(row=><ProductTile key={row.listing_id} item={row} market={market} {...(images[row.listing_id]?{image:images[row.listing_id]!}:{})}/>)}</div></section>}
      </div>:
      <div className={gridClass} data-search-results="">
        {/* The store's one card (ProductTile): the whole picture, the offer price, the add button. The first row is on
            screen when the page opens, so those pictures load at once. */}
        {result!.products.map((row,index)=><ProductTile key={row.listing_id} item={row} market={market} eager={index<4} showOffer {...(images[row.listing_id]?{image:images[row.listing_id]!}:{})}/>)}
      </div>}
    {!invalidRange&&result!.pages>1&&<nav className="flex items-center justify-center gap-3 pt-2" aria-label={pc.pagesLabel}><button type="button" className="btn-outline btn-compact" disabled={page===1} onClick={()=>setPage(x=>x-1)}>{pc.previousPage}</button><span className="text-sm">{pc.pageOf(page,result!.pages)}</span><button type="button" className="btn-outline btn-compact" disabled={page>=result!.pages} onClick={()=>setPage(x=>x+1)}>{pc.nextPage}</button></nav>}
  </section>;
}

