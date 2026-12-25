import {useRef,useState,type ReactNode} from "react";
import {Play,Layers} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {productMediaPath,productMediaSrcSet,productVideoPath} from "@/lib/store/product-media";
import {shopCopy} from "@/lib/store/shop-copy";

type Slide={type:"image";id:string;alt:string}|{type:"video";id:string}|{type:"lead";id:string};
/**
 * Swipeable gallery (native scroll snapping, no library). Every picture carries srcset (the 360 px card file and the
 * full picture), so the browser takes the right size from the first HTML. Videos load
 * only when the shopper presses play.
 */
/** `count`: the pieces she has chosen. Above one, the photos show a gold «3 قطع» badge, so a photo of one jar never
 * stands alone beside an order for three (owner, 5 Dec 2026: the Afghan cream's 3-jar pack). */
/** `lead`: a first slide drawn by the page (a set's cover of all its pieces), with the picture ids its thumbnail shows. */
export function ProductGallery({market,images,videos,count=1,lead}:{market:MarketCode;images:{id:string;alt:string}[];videos:string[];count?:number;lead?:{node:ReactNode;label:string;thumbs:string[]}}){
 const copy=shopCopy(market);
 // The first video sits right after the first picture, where shoppers look for it.
 const slides:Slide[]=[...(lead?[{type:"lead" as const,id:"lead"}]:[]),...images.slice(0,1).map(i=>({type:"image" as const,...i})),...videos.slice(0,1).map(id=>({type:"video" as const,id})),...images.slice(1).map(i=>({type:"image" as const,...i})),...videos.slice(1,2).map(id=>({type:"video" as const,id}))];
 // No timed swap from the small file to the full one (3 Dec: the swap became the largest paint, LCP 5.8 s, and the full
 // picture's address was not in the first HTML): the browser picks the size from srcset straight from the HTML.
 const [index,setIndex]=useState(0),[playing,setPlaying]=useState<string|null>(null);
 const strip=useRef<HTMLDivElement>(null);
 const go=(i:number)=>{const el=strip.current?.children[i] as HTMLElement|undefined;if(el&&strip.current)strip.current.scrollTo({left:el.offsetLeft-strip.current.offsetLeft,behavior:"smooth"});setIndex(i);};
 const onScroll=()=>{const el=strip.current;if(!el)return;const i=Math.round(Math.abs(el.scrollLeft)/Math.max(1,el.clientWidth));if(i!==index&&i<slides.length)setIndex(i);};
 const poster=images[0]?productMediaPath(images[0].id,360):undefined;
 return <div className="min-w-0" data-product-gallery="">
  <div className="relative overflow-hidden rounded-media bg-surface">
   <div ref={strip} onScroll={onScroll} role="group" aria-roledescription="carousel" aria-label={copy.gallery} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    {slides.map((s,i)=><div key={s.type+s.id} className="relative aspect-square w-full flex-none snap-center" aria-label={s.type==="video"?copy.video:s.type==="lead"?lead!.label:copy.photo(i+1,slides.length)}>
     {s.type==="lead"?lead!.node:s.type==="image"
      ?<img src={productMediaPath(s.id)} srcSet={productMediaSrcSet(s.id)} sizes="(min-width: 1024px) 560px, 100vw" alt={s.alt} width={800} height={800} {...(i===0?{fetchPriority:"high" as const}:{loading:"lazy" as const,decoding:"async" as const})} className="h-full w-full object-contain"/>
      :playing===s.id
       ?<video controls autoPlay playsInline poster={poster} className="h-full w-full bg-photo-scrim object-contain"><source src={productVideoPath(s.id)} type="video/mp4"/></video>
       :<button type="button" onClick={()=>setPlaying(s.id)} aria-label={copy.watchVideo} className="group relative block h-full w-full">
         {poster&&<img src={poster} alt="" width={360} height={360} loading="lazy" decoding="async" className="h-full w-full object-cover opacity-80"/>}
         <span className="absolute inset-0 grid place-items-center bg-photo-scrim/25"><span className="grid h-16 w-16 place-items-center rounded-full bg-card text-foreground shadow-lift transition-transform group-hover:scale-105"><Play className="ms-1 h-7 w-7" fill="currentColor" aria-hidden="true"/></span></span>
        </button>}
    </div>)}
   </div>
   {count>1&&<span className="pointer-events-none absolute start-3 top-3 z-10" data-gallery-count={count} aria-live="polite"><span className="ym-chip ym-chip-gold min-h-8 px-3 text-xs sm:text-note"><Layers className="h-4 w-4" aria-hidden="true"/>{copy.pieces(count)}</span></span>}
   {slides.length>1&&<span className="pointer-events-none absolute bottom-3 start-3 rounded-full bg-foreground/75 px-2.5 py-1 text-2xs font-semibold tabular-nums text-background" dir="ltr" aria-hidden="true">{index+1} / {slides.length}</span>}
  </div>
  {slides.length>1&&<div className="ym-scroller mt-3">
   {slides.map((s,i)=><button key={s.type+s.id} type="button" onClick={()=>go(i)} aria-label={s.type==="video"?copy.video:s.type==="lead"?lead!.label:copy.photo(i+1,slides.length)} aria-current={i===index?"true":undefined}
     className={"relative h-16 w-16 overflow-hidden rounded-card bg-surface ring-2 ring-offset-2 ring-offset-background transition-shadow "+(i===index?"ring-foreground":"ring-transparent")}>
     {s.type==="lead"?<span className="grid h-full w-full grid-cols-2 gap-px bg-border" aria-hidden="true">{lead!.thumbs.slice(0,4).map(t=><img key={t} src={productMediaPath(t,360)} alt="" width={32} height={32} loading="lazy" decoding="async" className="h-full w-full bg-card object-contain"/>)}</span>
     :<img src={s.type==="image"?productMediaPath(s.id,360):poster??""} alt="" width={64} height={64} loading="lazy" decoding="async" className="h-full w-full object-cover"/>}
     {s.type==="video"&&<span className="absolute inset-0 grid place-items-center bg-photo-scrim/35 text-photo-foreground"><Play className="h-5 w-5" fill="currentColor" aria-hidden="true"/></span>}
    </button>)}
  </div>}
 </div>;
}
