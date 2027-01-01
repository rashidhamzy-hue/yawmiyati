import {whole} from "@/lib/store/whole-numbers";
import {pageCopy} from "@/lib/store/page-copy";
import {trapTab} from "@/lib/store/a11y";
import {useEffect,useMemo,useRef,useState,type FormEvent} from "react";
import {SEARCH_SETTLED_MS,searchSeen} from "@/lib/analytics/search-seen";
import {ArrowLeft,Search,Sparkles,X,Package,LoaderCircle} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {marketIdentity} from "@/lib/store/market-identity";
import {marketExperience} from "@/lib/store/market-experience";
import {publicBrowserConfig} from "@/lib/store/staging-public-config";
import {formatPrice,type PublicListing} from "@/lib/store/public-catalog";
import {readCatalogView} from "@/lib/store/catalog-view-client";
import type {SectionsView} from "@/lib/store/catalog-views";
import {usePageSeed} from "@/lib/store/page-seed";
import {offerFixturesRequested,previewCatalogActive,useOfferVersions} from "@/lib/store/offer-source";
import {offerListing} from "@/lib/store/offer-version";
import {smartCatalogSearch,suggestEditorialCategories,SEARCH_GROUPS} from "@/lib/store/smart-search";
import {img} from "@/lib/store/images";
import {PlacePicture} from "./PlacePicture";
import {TINTS} from "./section-tints";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {listingImage} from "./ProductTile";
import {listedSections,sectionCounts,sectionPictures,sectionTileImage} from "@/lib/store/sections";
const {origin,key}=publicBrowserConfig(import.meta.env.VITE_YAWMIYATI_SUPABASE_URL,import.meta.env.VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY);
/** How long the sheet waits after a keystroke before it asks for results. */
export const SHEET_TYPING_MS=200;
/**
 * The search sheet. It asks for the ten best answers to the word (25 Dec 2026): one small request a moment after the
 * typing stops, ranked by the store's own search over the Worker's copy of the catalogue, with what only the database's
 * search finds after them. It used to download the whole catalogue each time it opened and search it twice per keystroke.
 * The offline preview searches its own sample products here, as before.
 */
export function StoreSearchOverlay({market,open,onClose}:{market:MarketCode;open:boolean;onClose:()=>void}){
 const [q,setQ]=useState(""),[error,setError]=useState(false);
 const experience=marketExperience[market],pc=pageCopy(market);
 const input=useRef<HTMLInputElement>(null),dialog=useRef<HTMLElement>(null);
 const [found,setFound]=useState<{market:MarketCode;query:string;rows:PublicListing[]}|null>(null);
 const [busy,setBusy]=useState(false);
 const offers=useOfferVersions(market);
 const preview=typeof window!=="undefined"&&previewCatalogActive();
 const isolated=offerFixturesRequested||preview;
 const sample=isolated?(offers.state==="ready"?offers.versions.filter(v=>v.market===market).map(offerListing):null):null;
 // The sections worth opening: counted by the server for this page when it read the catalogue, else asked for once (a few numbers).
 const seed=usePageSeed(market);
 const [counted,setCounted]=useState<{market:MarketCode;view:SectionsView}|null>(null);
 useEffect(()=>{
  if(!open)return;
  const previouslyFocused=document.activeElement instanceof HTMLElement?document.activeElement:null;
  input.current?.focus();
  function esc(e:KeyboardEvent){if(e.key==="Escape")onClose();}
  window.addEventListener("keydown",esc);
  const old=document.body.style.overflow;document.body.style.overflow="hidden";
  return()=>{window.removeEventListener("keydown",esc);document.body.style.overflow=old;previouslyFocused?.focus();};
 },[open,onClose]);
 useEffect(()=>{
  if(isolated||!open||!origin||!key||seed?.sectionCounts||counted?.market===market)return;
  let active=true;
  readCatalogView(market,"sections",{}).then(view=>{if(active)setCounted({market,view});}).catch(()=>undefined);
  return()=>{active=false;};
 },[open,market,isolated,seed,counted]);
 useEffect(()=>{
  const term=q.trim();
  if(isolated||!open||!origin||!key||!term){setBusy(false);return;}
  let alive=true;setBusy(true);setError(false);
  const timer=setTimeout(()=>{void readCatalogView(market,"search",{q,quick:true,size:10}).then(view=>{if(alive)setFound({market,query:q,rows:view.products});}).catch(()=>{if(alive)setError(true);}).finally(()=>{if(alive)setBusy(false);});},SHEET_TYPING_MS);
  return()=>{alive=false;clearTimeout(timer);};
 },[open,market,q,isolated]);
 // The sample catalogue is searched here, once per word.
 const sampleResults=useMemo(()=>sample?smartCatalogSearch(q,sample,10):null,[sample,q]);
 const answered=found?.market===market&&found.query===q;
 // A search that finds no product at all: what she wanted and we do not sell (the brain reads these for new products).
 const nothing=isolated?!!sampleResults&&sampleResults.length===0:answered&&found.rows.length===0;
 // One search = its words stayed 1.5 seconds with an answer on screen, she pressed enter, or she opened a result. The same words count once (events.ts).
 const resultCount=isolated?sampleResults?.length??null:answered?found.rows.length:null;
 const [entered,setEntered]=useState("");
 const report=()=>{if(resultCount!==null)searchSeen(market,q,resultCount);};
 useEffect(()=>{if(!open)return;const t=setTimeout(report,entered===q?0:SEARCH_SETTLED_MS);return()=>clearTimeout(t);},[q,open,market,resultCount,entered]); // eslint-disable-line react-hooks/exhaustive-deps
 if(!open)return null;
 // While the next answer is on its way the last one stays on screen (never a blank sheet between two letters).
 const results=isolated?(sampleResults??[]).slice(0,12):found?.market===market?found.rows.slice(0,12):[];
 const known=isolated?sample!==null:answered;
 const recommended=suggestEditorialCategories(q);
 const sampleCounts=sample?sectionCounts(sample):null,samplePictures=sample?sectionPictures(sample):null;
 const ordered=listedSections(market,isolated?sampleCounts:seed?.sectionCounts??(counted?.market===market?counted.view.counts:null),undefined,isolated?samplePictures:seed?.sectionCounts?seed.sectionPictures:counted?.market===market?counted.view.pictures:null);
 const shown=q.trim()?ordered.filter(x=>recommended.some(s=>s.slug===x.slug)):ordered;
 function submit(event:FormEvent){event.preventDefault();input.current?.blur();setEntered(q);}
 return <div className="fixed inset-0 z-[90] flex justify-center bg-foreground/70 p-0 backdrop-blur-sm sm:items-start sm:px-4 sm:pt-[7vh]" dir="rtl" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
  <section ref={dialog} onClickCapture={e=>{if((e.target as Element).closest("a"))report();}} onKeyDown={e=>trapTab(e,dialog.current)} role="dialog" aria-modal="true" aria-label={pc.searchDialog} className="flex h-[100dvh] w-full max-w-3xl flex-col overflow-hidden bg-background text-foreground shadow-lift sm:h-auto sm:max-h-[87vh] sm:rounded-media">
   <header className="flex items-center justify-between gap-3 border-b px-5 py-4 sm:px-8">
    <div><span className="ym-eyebrow">{pc.storeOf(marketIdentity[market].name)}</span><h2 className="ym-h2 mt-1">{experience.searchCta}</h2></div>
    <button type="button" onClick={onClose} className="btn-icon border bg-card" aria-label={pc.searchClose}><X className="h-5 w-5" aria-hidden="true"/></button>
   </header>
   <div className="overflow-y-auto px-5 pb-8 pt-5 sm:px-8">
    <form role="search" onSubmit={submit} className="relative"><Search className="pointer-events-none absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" aria-hidden="true"/><input ref={input} type="search" aria-label={pc.searchInput} autoComplete="off" maxLength={120} value={q} onChange={e=>setQ(e.target.value)} placeholder={pc.searchPlaceholder} className="ym-search-input w-full rounded-control border-2 border-primary/25 bg-card py-4 pe-16 ps-12 text-base shadow-soft outline-none focus-visible:border-primary"/>{q&&<button type="button" onClick={()=>{setQ("");input.current?.focus();}} className="absolute end-1 top-1/2 flex min-h-11 min-w-12 -translate-y-1/2 items-center justify-center rounded-control text-xs font-bold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" aria-label={pc.searchClear}>{pc.searchClearShort}</button>}</form>
    <p className="mt-3 flex items-center gap-2 text-xs leading-6 text-muted-foreground"><Sparkles className="h-4 w-4 shrink-0 text-primary"/>{pc.searchHint}</p>
    <p className="mt-2 text-xs leading-6 text-muted-foreground">{customerServiceCopy[market].payment}</p>
    {q.trim()&&<section className="mt-7" aria-label={pc.searchResultsLabel}>
      <div className="flex items-center justify-between"><h3 className="ym-h3">{pc.searchResultsTitle}</h3>{known&&<span role="status" className="text-xs text-muted-foreground">{pc.searchShown(results.length)}</span>}</div>
      {!isolated&&(!origin||!key)?<p role="status" className="mt-3 rounded-card bg-muted p-4 text-sm">{pc.searchUnreachable}</p>:error&&!busy?<p role="alert" className="mt-3 rounded-card bg-muted p-4 text-sm">{pc.searchFailed}</p>:!known&&!results.length?<p role="status" className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin"/> {pc.searching}</p>:results.length?<div data-sheet-results="" aria-busy={busy||undefined} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">{results.map(x=><a key={x.listing_id} href={"/"+market+"/p/"+encodeURIComponent(x.slug)} className="flex min-w-0 items-center gap-3 rounded-card border bg-card p-3 hover:border-primary"><span data-result-picture="" className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-card bg-card text-primary">{(picture=>picture?<img src={picture.url} alt="" width={56} height={56} loading="lazy" decoding="async" className="h-full w-full object-contain"/>:<Package className="h-6 w-6"/>)((offers.state==="ready"?offers.versions.find(v=>v.listing_id===x.listing_id)?.image:null)??listingImage(x))}</span><span className="min-w-0 flex-1"><strong className="line-clamp-2 text-sm leading-6">{whole(x.title)}</strong><span className="ym-price text-sm">{formatPrice(x.price_minor,market)}</span></span><ArrowLeft className="h-4 w-4 text-primary"/></a>)}</div>:busy?<p role="status" className="mt-4 text-sm text-muted-foreground">{pc.searching}</p>:<div className="mt-4 rounded-card border bg-card p-5 text-sm text-muted-foreground">{pc.searchNone}</div>}
    </section>}
    <section className="mt-8" aria-label={pc.suggestedSections}><div className="flex items-center justify-between"><h3 className="ym-h3">{q.trim()?pc.sectionsMayLike:pc.sectionsByInterest}</h3><a className="ym-link text-xs" href={"/"+market+"#discover"} onClick={onClose}>{pc.allSections}</a></div>
     {shown.length?<div className="mt-4 grid gap-2.5 min-[360px]:grid-cols-2 sm:grid-cols-3">{shown.map((x,i)=><a key={x.slug} href={"/"+market+"/c/"+x.slug} className="group flex min-w-0 items-center gap-3 rounded-card border bg-card p-2.5 hover:border-primary">
      {/* The section's own drawing, as everywhere else in the store: the photographs stood here twice and three times (1 Jan 2027). */}
      <span className={"grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-control "+TINTS[i%TINTS.length]}><PlacePicture id={`section-${x.slug}`} sizes="56px" className="h-[82%] w-[82%] object-contain">{(t=><img src={t.src} srcSet={t.srcSet} sizes="56px" width={56} height={56} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover"/>)(sectionTileImage(x))}</PlacePicture></span>
      <p className="min-w-0 text-sm font-bold leading-5">{x.name}<span className="mt-0.5 hidden text-xs font-normal text-muted-foreground sm:block">{experience.categoryCaptions[x.slug]}</span></p></a>)}</div>:<p className="mt-4 text-sm text-muted-foreground">{pc.noSections}</p>}
    </section>
   </div>
  </section>
 </div>;
}
