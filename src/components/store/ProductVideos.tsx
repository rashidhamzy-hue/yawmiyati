import type {MarketCode} from "@/lib/store/markets";
import {shopCopy} from "@/lib/store/shop-copy";
import {NearVideo} from "./ProductGallery";

/**
 * The product's own video in a place of its own (1 Jan 2027): it used to be the second slide of the gallery, which a
 * shopper on a phone found only by swiping. The supplier films upright, so the frame is upright and its shape is fixed
 * before anything loads. Nothing of a video is read before her tap (with the order form on the page its first bytes are
 * read once it is near, ProductGallery.tsx), and it never starts by itself. Two videos: the edge of the second shows.
 */
export function ProductVideos({market,videos,poster,near=false,start=0,className=""}:{market:MarketCode;videos:readonly string[];poster:string|undefined;near?:boolean;start?:number;className?:string}){
 const copy=shopCopy(market),two=videos.length>1;
 if(!videos.length)return null;
 return <section aria-labelledby="pp-video" className={"min-w-0 scroll-mt-20 "+className} data-page-part="video">
  <h2 id="pp-video" className="ym-h3 mb-3">{copy.video}</h2>
  <div className="flex max-w-sm snap-x snap-mandatory gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{videos.slice(0,2).map((id,i)=><div key={id} className={"aspect-[4/5] flex-none snap-start overflow-hidden rounded-media bg-surface lg:aspect-[9/16] "+(two?"w-[88%]":"w-full")}>
   <NearVideo id={id} poster={poster} label={copy.watchVideo+(two?" "+(i+1):"")} near={near} clear start={i===0?start:0}/>
  </div>)}</div>
 </section>;
}
