import {useEffect,useRef,useState,type KeyboardEvent,type ReactNode} from "react";
import {Play,Layers,X,ZoomIn} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {PRODUCT_GALLERY_SIZES,productMediaPath,productMediaSrcSet,productVideoPath} from "@/lib/store/product-media";
import {priceWords} from "@/lib/store/price-copy";
import {shopCopy} from "@/lib/store/shop-copy";
import {scrollBehavior} from "@/lib/store/a11y";

type Slide={type:"image";id:string;alt:string}|{type:"video";id:string}|{type:"lead";id:string};
/**
 * Swipeable gallery (native scroll snapping, no library). Every picture carries srcset (the 360 px card file and the
 * full picture), so the browser takes the right size from the first HTML. Videos load
 * only when the shopper presses play.
 *
 * Phones (25 Dec 2026, the page as an ad landing): the frame's shape is set in CSS (`ym-gallery-frame`: a square, and
 * 4:3 on a short screen such as an in-app browser), so nothing moves when the picture arrives; the small pictures under
 * it are replaced by dots on the picture, so the title and the price start right under it. A picture opens enlarged
 * (a native dialog: Escape and the close button close it, two fingers zoom it, a tap doubles it).
 */
/** `count`: the pieces she has chosen. Above one, the photos show a gold «3 قطع» badge, so a photo of one jar never
 * stands alone beside an order for three (owner, 5 Dec 2026: the Afghan cream's 3-jar pack). */
/** `compact`: the product page; on a short phone screen the frame is 4:3 so the title and the price stay on the first screen. */
/** `nearVideo`: the video's first bytes are asked for when its slide comes into view (one-step-order.ts), so her tap starts it at once. It still never starts by itself, and with "save data" on it waits for the tap. */
/** `lead`: a first slide drawn by the page (a set's cover of all its pieces), with the picture ids its thumbnail shows. */
export function ProductGallery({market,images,videos,count=1,lead,compact=false,nearVideo=false,onWatch}:{market:MarketCode;images:{id:string;alt:string}[];videos:string[];count?:number;compact?:boolean;nearVideo?:boolean;/** The page shows its video in a place of its own (ProductVideos.tsx): a small button on the first picture leads there and starts it. */onWatch?:(()=>void)|undefined;lead?:{node:ReactNode;label:string;thumbs:string[]}}){
 const copy=shopCopy(market);
 // The first video sits right after the first picture, where shoppers look for it.
 const slides:Slide[]=[...(lead?[{type:"lead" as const,id:"lead"}]:[]),...images.slice(0,1).map(i=>({type:"image" as const,...i})),...videos.slice(0,1).map(id=>({type:"video" as const,id})),...images.slice(1).map(i=>({type:"image" as const,...i})),...videos.slice(1,2).map(id=>({type:"video" as const,id}))];
 // No timed swap from the small file to the full one (3 Dec: the swap became the largest paint, LCP 5.8 s, and the full
 // picture's address was not in the first HTML): the browser picks the size from srcset straight from the HTML.
 const [index,setIndex]=useState(0),[playing,setPlaying]=useState<string|null>(null),[zoom,setZoom]=useState<{id:string;alt:string}|null>(null);
 // What had the focus when the enlarged picture opened: it gets the focus back when the picture closes, by Escape or by
 // the close button (React takes the dialog out of the page before the browser's own "give the focus back" can run).
 const zoomOpener=useRef<HTMLElement|null>(null);
 const openZoom=(photo:{id:string;alt:string})=>{zoomOpener.current=document.activeElement instanceof HTMLElement&&document.activeElement!==document.body?document.activeElement:null;setZoom(photo);};
 const closeZoom=()=>{setZoom(null);const back=zoomOpener.current;zoomOpener.current=null;if(back&&document.contains(back))window.setTimeout(()=>back.focus({preventScroll:true}),0);};
 const strip=useRef<HTMLDivElement>(null);
 const go=(i:number)=>{if(i<0||i>=slides.length)return;const el=strip.current?.children[i] as HTMLElement|undefined;if(el&&strip.current)strip.current.scrollTo?.({left:el.offsetLeft-strip.current.offsetLeft,behavior:scrollBehavior()});setIndex(i);};
 const onScroll=()=>{const el=strip.current;if(!el)return;const i=Math.round(Math.abs(el.scrollLeft)/Math.max(1,el.clientWidth));if(i!==index&&i<slides.length)setIndex(i);};
 // The strip takes the keyboard: in a right-to-left page the next picture is to the left.
 const onKey=(e:KeyboardEvent)=>{const step=e.key==="ArrowLeft"?1:e.key==="ArrowRight"?-1:e.key==="Home"?-index:e.key==="End"?slides.length-1-index:0;if(step){e.preventDefault();go(index+step);}};
 const poster=images[0]?productMediaPath(images[0].id,360):undefined;
 const name=(s:Slide,i:number)=>s.type==="video"?copy.video:s.type==="lead"?lead!.label:copy.photo(i+1,slides.length);
 return <div className="min-w-0" data-product-gallery="">
  <div className="relative overflow-hidden rounded-media bg-surface">
   <div ref={strip} onScroll={onScroll} onKeyDown={slides.length>1?onKey:undefined} tabIndex={slides.length>1?0:undefined} role="group" aria-roledescription="carousel" aria-label={copy.gallery} className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    {slides.map((s,i)=><div key={s.type+s.id} role="group" aria-roledescription="slide" className={"ym-gallery-frame relative w-full flex-none snap-center"+(compact?" ym-gallery-short":"")} aria-label={name(s,i)}>
     {nearVideo&&s.type==="video"?<NearVideo id={s.id} poster={poster} label={copy.watchVideo}/>
      :s.type==="lead"?lead!.node:s.type==="image"
      ?<>
        {/* A tap on the picture enlarges it; the button in the corner does the same for the keyboard and a screen reader. */}
        <img src={productMediaPath(s.id)} srcSet={productMediaSrcSet(s.id)} sizes={PRODUCT_GALLERY_SIZES} alt={s.alt} width={800} height={800} {...(i===0?{fetchPriority:"high" as const}:{loading:"lazy" as const,decoding:"async" as const,fetchPriority:"low" as const})} onClick={()=>openZoom({id:s.id,alt:s.alt})} className="h-full w-full cursor-zoom-in object-contain"/>
        <button type="button" onClick={()=>openZoom({id:s.id,alt:s.alt})} aria-label={copy.enlargePhoto} data-gallery-zoom="" className="btn-icon absolute end-2 top-2 bg-card/85 shadow-soft"><ZoomIn className="h-5 w-5" aria-hidden="true"/></button>
       </>
      :playing===s.id
       // Only after her tap: nothing of the video is requested before, and it never starts by itself.
       ?<video controls autoPlay playsInline preload="metadata" poster={poster} className="h-full w-full bg-photo-scrim object-contain"><source src={productVideoPath(s.id)} type="video/mp4"/></video>
       :<button type="button" onClick={()=>setPlaying(s.id)} aria-label={copy.watchVideo} className="group relative block h-full w-full overflow-hidden">
         <VideoCover poster={poster} label={copy.watchVideo}/>
        </button>}
    </div>)}
   </div>
   {count>1&&<span className="pointer-events-none absolute start-3 top-3 z-10" data-gallery-count={count} aria-live="polite"><span className="ym-chip ym-chip-gold min-h-8 px-3 text-xs sm:text-note"><Layers className="h-4 w-4" aria-hidden="true"/>{priceWords.pieces(count)}</span></span>}
   {slides.length>1&&<span className="pointer-events-none absolute bottom-3 start-3 rounded-full bg-foreground/75 px-2.5 py-1 text-2xs font-semibold tabular-nums text-background" dir="ltr" aria-hidden="true">{index+1} / {slides.length}</span>}
   {onWatch&&<button type="button" onClick={onWatch} className="absolute bottom-2 start-2 z-10 inline-flex min-h-11 items-center gap-2 rounded-full bg-card/95 pe-4 ps-3 text-xs font-bold text-foreground shadow-soft" data-gallery-watch=""><Play className="h-4 w-4 text-primary" fill="currentColor" aria-hidden="true"/>{copy.watchVideo}</button>}
   {/* Phones: dots on the picture say there is more to swipe (the row of small pictures starts at 768 px). */}
   {slides.length>1&&<span className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5 md:hidden" aria-hidden="true" data-gallery-dots="">{slides.map((s,i)=><span key={s.type+s.id} className={"h-1.5 rounded-full transition-all "+(i===index?"w-4 bg-foreground":"w-1.5 bg-foreground/35")}/>)}</span>}
  </div>
  {slides.length>1&&<div className="ym-scroller mt-3" data-gallery-thumbs="">
   {slides.map((s,i)=><button key={s.type+s.id} type="button" onClick={()=>go(i)} aria-label={name(s,i)} aria-current={i===index?"true":undefined}
     className={"relative h-16 w-16 overflow-hidden rounded-card bg-surface ring-2 ring-offset-2 ring-offset-background transition-shadow "+(i===index?"ring-foreground":"ring-transparent")}>
     {s.type==="lead"?<span className="grid h-full w-full grid-cols-2 gap-px bg-border" aria-hidden="true">{lead!.thumbs.slice(0,4).map(t=><img key={t} src={productMediaPath(t,360)} alt="" width={32} height={32} loading="lazy" decoding="async" className="h-full w-full bg-card object-contain"/>)}</span>
     :s.type==="image"?<img src={productMediaPath(s.id,360)} alt="" width={64} height={64} loading="lazy" decoding="async" className="h-full w-full object-cover"/>
     :<span className="grid h-full w-full place-items-center bg-foreground text-background"><Play className="h-6 w-6" fill="currentColor" aria-hidden="true"/></span>}
    </button>)}
  </div>}
  {zoom&&<EnlargedPhoto photo={zoom} label={copy.enlargePhoto} close={copy.closePhoto} onClose={closeZoom}/>}
 </div>;
}
/** The cover must not read as the first photo a second time (owner, 27 Dec 2026): the photo is only a blurred, dark ground, and the words say it is a video. */
const VideoCover=({poster,label,clear=false}:{poster:string|undefined;label:string;/** In the video's own place the photo may be seen: the heading says what it is. */clear?:boolean})=><>
 {poster&&<img src={poster} alt="" width={360} height={360} loading="lazy" decoding="async" className={"h-full w-full object-cover "+(clear?"":"scale-110 blur-md")}/>}
 <span className={"absolute inset-0 grid place-items-center "+(clear?"bg-photo-scrim/15":"bg-photo-scrim/65")} data-video-cover=""><span className="flex flex-col items-center gap-3"><span className="grid h-16 w-16 place-items-center rounded-full bg-card text-foreground shadow-lift transition-transform group-hover:scale-105"><Play className="ms-1 h-7 w-7" fill="currentColor" aria-hidden="true"/></span><span className={"text-sm font-bold "+(clear?"rounded-full bg-card px-4 py-1.5 text-foreground":"text-photo-foreground")} aria-hidden="true">{label}</span></span></span>
</>;
/** A video whose beginning is read once its slide is about to be seen, and which plays only after her tap. `near` off: nothing of it is read before the tap. `start`: a tap on another button of the page that plays this one (the count of taps). */
export function NearVideo({id,poster,label,near:reads=true,start=0,clear=false}:{id:string;poster:string|undefined;label:string;near?:boolean;start?:number;clear?:boolean}){
 const box=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null),[near,setNear]=useState(false),[on,setOn]=useState(false);
 useEffect(()=>{
  const el=box.current,saving=(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData;
  if(!reads||!el||saving||typeof IntersectionObserver==="undefined")return;
  const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setNear(true);io.disconnect();}},{threshold:0.05});
  io.observe(el);return()=>io.disconnect();
 },[reads]);
 // The element is already there when she taps (a phone starts sound only inside the tap itself); otherwise it starts as it arrives.
 const play=()=>{setOn(true);void video.current?.play?.()?.catch?.(()=>undefined);};
 useEffect(()=>{if(start>0)play();},[start]);
 return <div ref={box} className="relative h-full w-full overflow-hidden" data-near-video={near?"":undefined}>
  {(near||on)&&<video ref={video} controls={on} autoPlay={on} playsInline preload="metadata" tabIndex={on?0:-1} className="absolute inset-0 h-full w-full bg-photo-scrim object-contain" {...(poster?{poster}:{})}><source src={productVideoPath(id)} type="video/mp4"/></video>}
  {!on&&<button type="button" onClick={play} aria-label={label} className="group relative block h-full w-full overflow-hidden"><VideoCover poster={poster} label={label} clear={clear}/></button>}
 </div>;
}
/** The enlarged picture: drawn only once she asks for it, so the page carries nothing of it before. */
function EnlargedPhoto({photo,label,close,onClose}:{photo:{id:string;alt:string};label:string;close:string;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),[big,setBig]=useState(false);
 useEffect(()=>{
  const el=dialog.current;if(!el)return;
  // Focus goes back to where she was when the dialog closes (the browser does it for a modal dialog; jsdom has no showModal).
  // Nothing to undo: a dialog that leaves the page leaves the top layer with it (closing it here would fire "close" and shut a dialog that is still wanted).
  if(typeof el.showModal==="function"){if(!el.open)el.showModal();}else el.setAttribute("open","");
 },[]);
 return <dialog ref={dialog} aria-label={label} data-gallery-enlarged="" onClose={onClose} onCancel={onClose} onClick={e=>{if(e.target===e.currentTarget)onClose();}} className="ym-photo-dialog">
  <div className="relative flex h-full w-full flex-col bg-background">
   <div className="flex justify-end p-2"><button type="button" autoFocus onClick={onClose} aria-label={close} className="btn-icon bg-card shadow-soft"><X className="h-5 w-5" aria-hidden="true"/></button></div>
   <div className="min-h-0 flex-1 overflow-auto overscroll-contain [touch-action:pan-x_pan-y_pinch-zoom]">
    <img src={productMediaPath(photo.id)} srcSet={productMediaSrcSet(photo.id)} sizes="1200px" alt={photo.alt} width={1200} height={1200} onClick={()=>setBig(v=>!v)} className={"mx-auto block object-contain "+(big?"h-auto w-[200%] max-w-none cursor-zoom-out":"h-full w-full cursor-zoom-in")}/>
   </div>
  </div>
 </dialog>;
}
