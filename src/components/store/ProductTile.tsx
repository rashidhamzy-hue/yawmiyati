import {formatSaving} from "@/lib/store/piece-price";
import {whole} from "@/lib/store/whole-numbers";
import {deliveredOn,formatShown,listingShown} from "@/lib/store/delivered-prices";
import {Check,Layers,Plus,Tag} from "lucide-react";
import {createContext,useContext,useState,type ReactNode} from "react";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice,type PublicListing} from "@/lib/store/public-catalog";
import {PRODUCT_RAIL_SIZES,PRODUCT_TILE_SIZES,productMediaPath,productMediaSrcSet} from "@/lib/store/product-media";
import {shopCopy} from "@/lib/store/shop-copy";
import {addToCart} from "@/lib/store/shop-cart";
import {track} from "@/lib/analytics/analytics";
import {saysSaving} from "@/lib/store/pair-reason";
import {useFreeFrom} from "@/lib/store/page-seed";
import {hasFreeDelivery} from "../../../supabase/functions/_shared/pricing/offer-rules";

export type TileImage={url:string;alt:string;srcSet?:string}|null|undefined;
export const listingImage=(item:PublicListing):TileImage=>item.image?productTileImage(item.image,item.title):null;
export const productTileImage=(id:string,alt:string)=>({url:productMediaPath(id,360),srcSet:productMediaSrcSet(id),alt});
export const productHref=(market:MarketCode,slug:string)=>`/${market}/p/${encodeURIComponent(slug)}`;

/** Where a tile stands: a rail card is narrower than a grid tile, so its picture is asked for at its own width. */
const TilePlace=createContext<"grid"|"rail">("grid");
/**
 * One product card for every grid and rail. Shows only what the released listing carries.
 * `eager`: on screen when the page opens (the first row), so the picture is not held back; `lead`: the first one or two
 * of those, fetched ahead of everything else (the page's largest picture). Every other tile loads as she reaches it.
 * The frame is square whatever the file, so no picture moves the page when it arrives.
 */
export function ProductTile({item,market,image,eager=false,lead=false,showOffer=false,className=""}:{item:PublicListing;market:MarketCode;image?:TileImage;eager?:boolean;lead?:boolean;showOffer?:boolean;className?:string}){
 const copy=shopCopy(market),picture=image===undefined?listingImage(item):image,href=productHref(market,item.slug);
 const sizes=useContext(TilePlace)==="rail"?PRODUCT_RAIL_SIZES:PRODUCT_TILE_SIZES;
 const [added,setAdded]=useState(false);
 const badge=item.kind==="bundle"?"bundle":showOffer&&item.offer?"offer":item.is_new?"new":null;
 const was=saysSaving(market)?item.sale?.was_price_minor:undefined;
 const from=useFreeFrom(market);
 const quiet=item.kind!=="bundle"&&item.offer?"quantity":from!==null&&hasFreeDelivery(market)&&!deliveredOn(market)&&BigInt(item.price_minor)>=BigInt(from)?"free":null;
 const saving=was&&BigInt(was)>BigInt(item.price_minor)?String(BigInt(was)-BigInt(item.price_minor)):null;
 // One piece at the price on the card; quantity deals are chosen on the product page or in the cart (which prices them the same).
 const add=()=>{addToCart(market,{kind:"item",listing_id:item.listing_id,slug:item.slug,title:item.title,image:item.image??null,quantity:1});track("add_to_cart",{market,slug:item.slug,quantity:1,value_minor:String(listingShown(item)),source:"tile"});setAdded(true);window.setTimeout(()=>setAdded(false),2500);};
 return <article className={"group relative min-w-0 "+className} data-product-tile="" data-slug={item.slug}>
  <a href={href} className="flex h-full flex-col rounded-card">
   <div className="ym-photo relative" data-tile-frame="">
    {picture?<img src={picture.url} {...(picture.srcSet?{srcSet:picture.srcSet,sizes}:{})} alt={picture.alt||item.title} width={360} height={360} loading={eager||lead?"eager":"lazy"} {...(lead?{fetchPriority:"high" as const}:{decoding:"async" as const})} data-tile-picture={lead?"lead":eager?"eager":"lazy"} className="transition-transform duration-500 group-hover:scale-[1.03]"/>
     :<span className="grid h-full w-full place-items-center font-display text-2xl text-muted-foreground/50" aria-hidden="true">{copy.brand}</span>}
    {/* One badge at most (10 Dec 2026: up to three were stacked on the picture). What the product IS comes first
        (a set), then an offer, then "new". */}
    {badge&&<span className="pointer-events-none absolute start-2 top-2" data-tile-badge={badge}>
     {badge==="bundle"?<span className="ym-chip ym-chip-ink"><Layers className="h-3 w-3" aria-hidden="true"/>{copy.bundleChip}</span>
     :badge==="offer"?<span className="ym-chip ym-chip-gold shadow-soft"><Tag className="h-3 w-3" aria-hidden="true"/>{copy.offerChip}</span>
     :<span className="ym-chip bg-card text-primary shadow-soft">{copy.newChip}</span>}
    </span>}
   </div>
   <div className="flex flex-1 flex-col px-0.5 pt-2.5">
    {/* Up to three lines: every title in the five stores (35 to 66 letters, 13 Dec 2026) is read whole on a 360 px phone; two lines cut 10 of the first 12 Saudi cards. The height is kept, so prices in a row line up. */}
    <h3 className="line-clamp-3 min-h-[4.2rem] font-sans text-sm font-medium leading-[1.4rem] text-foreground group-hover:underline sm:min-h-[2.8rem]">{whole(item.title)}</h3>
    <p className="mt-1 flex flex-wrap items-baseline gap-x-2"><span className={"ym-price text-base sm:text-lg "+(item.sale?"text-sale":"")}>{formatShown(item.price_minor,market)}</span>{deliveredOn(market)&&<span className="text-2xs font-medium text-muted-foreground" data-with-delivery="">{copy.withDelivery}</span>}
     {was&&<s className="text-xs text-muted-foreground">{formatPrice(was,market)}</s>}</p>
    {/* One line under the price: the saving in money when there is a usual price to compare with, else that this is today's price. */}
    {item.sale?(saving?<p className="mt-0.5 text-xs font-semibold text-sale" data-tile-saving="">{copy.save(formatSaving(saving,market))}</p>
     :<p className="mt-0.5 text-2xs font-medium text-sale" data-price-today="">{copy.priceToday}</p>)
     /* Else one quiet, true line (1 Jan 2027): a price for two exists, or this piece alone reaches the store's free delivery. */
     :quiet&&<p className="mt-0.5 text-2xs font-medium text-muted-foreground" data-tile-line={quiet}>{quiet==="quantity"?copy.tileQuantity:copy.tileFreeDelivery}</p>}
   </div>
  </a>
  {/* Outside the link: a 44 px button on the picture's lower corner (session 8 decision: cards can add to the cart). */}
  <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square"><button type="button" onClick={add} aria-label={copy.addToCartNamed(item.title)} data-tile-add="" className={"btn-icon pointer-events-auto absolute bottom-2 end-2 shadow-lift "+(added?"bg-success text-card hover:bg-success":"bg-card text-primary hover:bg-primary hover:text-primary-foreground")}>{added?<Check className="h-5 w-5" aria-hidden="true"/>:<Plus className="h-5 w-5" strokeWidth={2.2} aria-hidden="true"/>}</button></div>
  <span role="status" aria-live="polite" className="sr-only">{added?copy.addedToCart:""}</span>
 </article>;
}
export function TileSkeleton(){
 return <div aria-hidden="true"><div className="ym-skeleton aspect-square rounded-card"/><div className="ym-skeleton mt-3 h-3.5 w-11/12"/><div className="ym-skeleton mt-2 h-3.5 w-1/2"/></div>;
}
export const gridClass="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-8";
export function ProductGrid({children}:{children:ReactNode}){return <div className={gridClass}>{children}</div>;}
export function GridSkeleton({count=8,market="sa"}:{count?:number;market?:MarketCode}){
 return <div role="status" aria-live="polite" aria-label={shopCopy(market).loadingProducts} className={gridClass}>{Array.from({length:count},(_,i)=><TileSkeleton key={i}/>)}</div>;
}
/** Horizontal rail: thumb-scrollable on phones, a 4–6 column row on wide screens. */
/** `hint`: one quiet line under the title; `action`: a quiet control beside it (the forget switch of "picked for you"). */
export function ProductRail({title,href,linkLabel,children,id,hint,action}:{title:string;href?:string;linkLabel?:string;children:ReactNode;id?:string;hint?:string;action?:ReactNode}){
 return <section aria-label={title} id={id} className="ym-section">
  <div className="mb-4 flex items-end justify-between gap-3">{hint?<div className="min-w-0"><h2 className="ym-h2">{title}</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">{hint}</p></div>:<h2 className="ym-h2">{title}</h2>}{href&&<a href={href} className="ym-link shrink-0">{linkLabel}</a>}{action}</div>
  <div className="ym-scroller -mx-4 px-4 sm:mx-0 sm:px-0 [&>*]:w-[42%] sm:[&>*]:w-[30%] md:[&>*]:w-[23%] lg:[&>*]:w-[calc((100%-3.75rem)/6)]"><TilePlace.Provider value="rail">{children}</TilePlace.Provider></div>
 </section>;
}
