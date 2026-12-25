import {featuredOnly} from "./featured";
import {paymentLabel} from "../../../supabase/functions/_shared/payment-policy";
import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { parseMinorUnits, type MarketCode } from "./markets";
import { formatListingPrice, formatPrice, type PublicDetail, type PublicListing } from "./public-catalog";
import { shopCopy } from "./shop-copy";
import { pageCopy } from "./page-copy";
import { PRODUCT_TILE_SIZES } from "./product-media";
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
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl border bg-muted">
        {image?<img key={image.id} src={image.url} alt={image.alt} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-contain"/>:
        <div className="flex flex-col items-center gap-3 px-5 text-center text-muted-foreground"><ImageOff aria-hidden="true" className="h-12 w-12"/><span>{pc.noPicture}</span></div>}
      </div>
      {product.images.length>1&&<div role="group" aria-label={pc.galleryLabel} className="flex flex-wrap gap-2">
        {product.images.map((img,index)=><button key={img.id} type="button" aria-label={pc.showPhoto(index+1)} aria-pressed={image?.id===img.id} onClick={()=>setSelected(index)} className="h-16 w-16 overflow-hidden rounded-xl border-2 aria-current={false} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" style={{borderColor:image?.id===img.id?"currentColor":undefined}}><img src={img.url} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover"/></button>)}
      </div>}
    </div>
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold leading-relaxed">{product.title}</h1>
      <p className="text-sm">{paymentLabel}</p>
      <p className="text-xl font-bold">{product.price}</p>
      {product.description.trim()&&<p className="whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">{product.description}</p>}
      {product.variants.length>0&&<fieldset className="space-y-2"><legend className="text-sm font-bold">{pc.optionsTitle}</legend><div className="flex flex-wrap gap-2">{product.variants.map(v=><button key={v.id} type="button" aria-pressed={chosenVariant?.id===v.id} onClick={()=>setVariantId(v.id)} className={`min-h-11 rounded-xl border px-4 py-2 text-sm ${chosenVariant?.id===v.id?"border-primary bg-muted font-bold":""}`}>{v.label}</button>)}</div><p className="text-xs text-muted-foreground">{pc.optionsNote}</p></fieldset>}
      {product.specifications.length>0&&<section aria-label={pc.specsTitle}><h2 className="mb-3 text-base font-bold">{pc.specsTitle}</h2><dl className="divide-y rounded-xl border px-4">{product.specifications.map((s,index)=><div key={index} className="grid grid-cols-2 gap-3 py-3 text-sm"><dt className="font-semibold">{s.label}</dt><dd className="break-words text-muted-foreground">{s.value}</dd></div>)}</dl></section>}
      <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">{pc.previewNote}</p>
    </div>
  </article>;
}

export function ApprovedCatalogBrowser({market,products,onOpen,images={},initialQuery=""}:{market:MarketCode;products:readonly PublicListing[];onOpen?:(slug:string)=>void;images?:Record<string,{url:string;alt:string;srcSet?:string}|null|undefined>;initialQuery?:string}) {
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
  return <section dir="rtl" aria-label={pc.browseAllLabel} className="space-y-5">
    <div className="flex items-center justify-between gap-3"><div className="min-w-0"><h1 className="font-display text-xl font-extrabold leading-tight sm:text-2xl">{q?pc.resultsFor(q):pc.allProducts}</h1></div><span className="shrink-0 rounded-full bg-primary-soft px-3 py-2 text-xs font-bold text-primary">{pc.productCount(q&&result?result.total:categoryProducts.length)}</span></div>
    {availableCategories.length>0&&<nav aria-label={pc.filterBySection} className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{["all",...availableCategories].map(slug=><button key={slug} type="button" aria-pressed={category===slug} onClick={()=>{setCategory(slug);setPage(1);}} className={"min-h-10 shrink-0 rounded-full border px-4 text-xs font-bold "+(category===slug?"border-primary bg-primary text-primary-foreground":"bg-card text-foreground")}>{slug==="all"?pc.allSections:categoryNames[slug]}</button>)}</nav>}
    <div className="space-y-2">
      <input type="search" aria-label={pc.searchBox} maxLength={120} value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}} placeholder={shopCopy(market).searchInSection} className="field min-h-12 w-full"/>
      <div className="flex items-center gap-2">
        <select aria-label={pc.sortLabel} value={sort} onChange={e=>{setSort(e.target.value as ApprovedSort);setPage(1);}} className="field min-h-11 min-w-0 flex-1 text-sm sm:max-w-xs">
          <option value="default">{pc.sortRelevance}</option><option value="price_asc">{pc.sortLow}</option><option value="price_desc">{pc.sortHigh}</option><option value="title">{pc.sortName}</option>
        </select>
        <button type="button" aria-expanded={filtersOpen} aria-controls="catalog-price-filter" onClick={()=>setFiltersOpen(v=>!v)} className="btn-quiet shrink-0">{shopCopy(market).filter}{(min||max)?" •":""}</button>
        {hasFilters&&<button type="button" onClick={reset} className="min-h-10 shrink-0 px-2 text-xs font-bold underline underline-offset-4">{pc.clearFilters}</button>}
      </div>
      <div id="catalog-price-filter" className={(filtersOpen||min||max?"grid":"hidden")+" max-w-sm grid-cols-2 gap-2"}>
        <input inputMode="decimal" aria-label={shopCopy(market).priceFrom} placeholder={shopCopy(market).priceFrom} value={min} onChange={e=>{setMin(e.target.value);setPage(1);}} className="field min-w-0 text-sm"/>
        <input inputMode="decimal" aria-label={shopCopy(market).priceTo} placeholder={shopCopy(market).priceTo} value={max} onChange={e=>{setMax(e.target.value);setPage(1);}} className="field min-w-0 text-sm"/>
      </div>
      {/* The results' heading (the product cards below are h3): headings go h1 → h2 → h3 for screen readers. A role on
          the h2 itself would replace its heading role (5 Dec: still "heading-order"), so the live count is a span inside. */}
      <h2 className="text-xs font-normal text-muted-foreground"><span role="status">{invalidRange?pc.priceRangeCheck:pc.resultCount(result!.total)}</span></h2>
    </div>
    {invalidRange?<p role="alert" className="rounded-xl border border-destructive/30 p-4 text-sm">{pc.priceRangeError}</p>:result!.total===0?
      <div className="rounded-2xl border bg-card px-5 py-12 text-center"><PackageSearchFallback/><h2 className="mt-3 text-base font-bold">{q?pc.noMatchFor(q):pc.noMatchTitle}</h2><p className="mt-2 text-sm text-muted-foreground">{pc.tryOtherWord}</p>
        {q&&suggestedSections.length>0&&<div className="mt-4"><p className="text-sm font-bold">{pc.tryTheseSections}</p><div className="mt-2 flex flex-wrap justify-center gap-2">{suggestedSections.map(slug=><a key={slug} href={`/${market}/c/${slug}`} className="inline-flex min-h-10 items-center rounded-full border bg-card px-4 text-xs font-bold text-primary hover:bg-primary-soft">{categoryNames[slug]}</a>)}</div></div>}
        <button type="button" onClick={reset} className="btn-outline mt-4 min-h-11">{pc.showAll}</button>
        {mayLike.length>0&&<div className="mt-6 text-start"><p className="text-sm font-bold">{pc.youMayLike}</p><ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">{mayLike.map(row=>{const image=images[row.listing_id];return <li key={row.listing_id}><a href={`/${market}/p/${encodeURIComponent(row.slug)}`} className="block">{image?<img src={image.url} alt={image.alt||row.title} loading="lazy" decoding="async" width={180} height={180} className="aspect-square w-full rounded-xl bg-surface object-cover"/>:<span className="block aspect-square w-full rounded-xl bg-surface"/>}<span className="mt-1.5 line-clamp-2 block text-xs font-medium">{row.title}</span><span className="ym-price block text-sm">{formatPrice(row.price_minor,market)}</span></a></li>;})}</ul></div>}</div>:
      <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-8">
        {result!.products.map((row,index)=>{const image=images[row.listing_id],first=index<4;return <article key={row.listing_id} className="group min-w-0">
          <a href={`/${market}/p/${encodeURIComponent(row.slug)}`} onClick={onOpen?e=>{e.preventDefault();onOpen(row.slug);}:undefined} aria-label={pc.detailsOf(row.title)} className="block aspect-square overflow-hidden rounded-2xl bg-surface">
            {/* The first row is on screen when the page opens: those pictures load at once, the first one first. */}
            {image?<img src={image.url} {...(image.srcSet?{srcSet:image.srcSet,sizes:PRODUCT_TILE_SIZES}:{})} alt={image.alt||row.title} loading={first?"eager":"lazy"} {...(index===0?{fetchPriority:"high" as const}:{decoding:"async" as const})} width={360} height={360} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"/>:<div className="flex h-full flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground"><ImageOff aria-hidden="true" className="h-8 w-8"/><span>{pc.noPicture}</span></div>}
          </a>
          <div className="px-0.5 pt-2.5"><h3 className="line-clamp-2 font-sans text-[13px] font-medium leading-[1.375rem] sm:text-sm"><a href={`/${market}/p/${encodeURIComponent(row.slug)}`} onClick={onOpen?e=>{e.preventDefault();onOpen(row.slug);}:undefined} className="hover:underline">{row.title}</a></h3><p className="ym-price mt-1 text-[15px] sm:text-base">{formatPrice(row.price_minor,market)}</p></div>
        </article>;})}
      </div>}
    {!invalidRange&&result!.pages>1&&<nav className="flex items-center justify-center gap-3" aria-label={pc.pagesLabel}><button type="button" className="min-h-11 rounded-xl border px-4 disabled:opacity-40" disabled={page===1} onClick={()=>setPage(x=>x-1)}>{pc.previousPage}</button><span className="text-sm">{pc.pageOf(page,result!.pages)}</span><button type="button" className="min-h-11 rounded-xl border px-4 disabled:opacity-40" disabled={page>=result!.pages} onClick={()=>setPage(x=>x+1)}>{pc.nextPage}</button></nav>}
  </section>;
}
function PackageSearchFallback(){return <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary-soft text-primary"><ImageOff className="h-7 w-7" aria-hidden="true"/></span>}
