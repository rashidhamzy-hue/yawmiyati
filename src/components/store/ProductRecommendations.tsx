import {formatShown,listingShown} from "@/lib/store/delivered-prices";
import {whole} from "@/lib/store/whole-numbers";
import {useEffect,useState} from "react";
import {Check,Plus} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice,type PublicListing} from "@/lib/store/public-catalog";
import {completeTheSet,relatedProducts,pageEnd} from "@/lib/store/recommendations";
import {subSectionOf} from "@/lib/store/sub-sections";
import {rememberViewed,useViewed} from "@/lib/store/recently-viewed";
import {rememberSeen} from "@/lib/store/picks";
import {useCatalogRows} from "@/lib/store/catalog-view-client";
import {addToCart,useShopCart} from "@/lib/store/shop-cart";
import {shopCopy} from "@/lib/store/shop-copy";
import {pageCopy} from "@/lib/store/page-copy";
import {track} from "@/lib/analytics/analytics";
import {ProductRail,ProductTile,listingImage,productHref} from "./ProductTile";

/** A compact row with a one-tap add button: used for "complete the set" and cart add-ons. */
export function AddOnRow({item,market,source,note}:{item:PublicListing;market:MarketCode;source:string;note?:string}){
 const copy=shopCopy(market),cart=useShopCart(market),image=listingImage(item);
 const inCart=cart.lines.some(l=>l.kind==="item"&&l.listing_id===item.listing_id);
 const add=()=>{addToCart(market,{kind:"item",listing_id:item.listing_id,slug:item.slug,title:item.title,image:item.image??null,quantity:1});track("add_to_cart",{market,slug:item.slug,quantity:1,value_minor:String(listingShown(item)),source});};
 return <li className="ym-card flex items-center gap-3 p-2.5" data-add-on="">
  <a href={productHref(market,item.slug)} className="h-16 w-16 shrink-0 overflow-hidden rounded-card bg-surface" tabIndex={-1} aria-hidden="true">{image&&<img src={image.url} alt="" width={64} height={64} loading="lazy" decoding="async" className="h-full w-full bg-card object-contain"/>}</a>
  <div className="min-w-0 flex-1"><a href={productHref(market,item.slug)} className="flex min-h-11 items-center text-note font-medium leading-5 hover:underline"><span className="line-clamp-2">{whole(item.title)}</span></a><p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1"><span className="ym-price text-sm">{formatShown(item.price_minor,market)}</span>{note&&<span className="ym-chip ym-chip-gold" data-add-on-note="">{note}</span>}</p></div>
  <button type="button" onClick={add} disabled={inCart} aria-label={(inCart?copy.addedOne:copy.addOne)+": "+item.title} className={"shrink-0 gap-1 px-3.5 "+(inCart?"btn-quiet text-success disabled:opacity-100":"btn-outline btn-compact")}>{inCart?<Check className="h-4 w-4" aria-hidden="true"/>:<Plus className="h-4 w-4" aria-hidden="true"/>}{inCart?copy.addedOne:copy.addOne}</button>
 </li>;
}
export function ViewedRail({market,rows,exclude}:{market:MarketCode;rows:readonly PublicListing[];exclude?:string}){
 const slugs=useViewed(market,exclude);
 // The page holds only the products it shows (25 Dec 2026), so a product viewed before that is not among them is asked
 // for by name: one small request, and only when she has viewed something. The rail waits for it, so it never grows.
 const missing=slugs.filter(s=>!rows.some(r=>r.slug===s)).slice(0,12);
 const named=useCatalogRows(market,"rows",{slugs:missing},missing.length>0);
 if(missing.length>0&&named.state==="loading")return null;
 const pool=named.state==="ready"&&named.rows.length?[...rows,...named.rows]:rows;
 const items=slugs.map(s=>pool.find(r=>r.slug===s)).filter((r):r is PublicListing=>!!r).slice(0,8);
 if(items.length<2)return null;
 return <div className="-mx-4 sm:-mx-6 lg:-mx-8" data-viewed-rail=""><ProductRail title={shopCopy(market).viewedTitle}>{items.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail></div>;
}
/** Everything under a released product: complete the set, similar products, viewed before. */
export function ProductRecommendations({market,current:shown,rows}:{market:MarketCode;current:PublicListing;rows:readonly PublicListing[]}){
 const copy=shopCopy(market);
 // The page's own detail can arrive without its sections (product-page seed); the catalogue row has them, and
 // without a section the picks fall back to store order (a hair cream once showed a kids' car first).
 const current=rows.find(r=>r.listing_id===shown.listing_id)??shown;
 const [ready,setReady]=useState(false);
 // Remember this view after the page has settled; rememberViewed itself does nothing without consent.
 useEffect(()=>{const t=window.setTimeout(()=>{rememberViewed(market,current.slug);rememberSeen(market,current);setReady(true);},800);return()=>window.clearTimeout(t);},[market,current.slug]); // eslint-disable-line react-hooks/exhaustive-deps -- the product is its slug: its name and section do not change under it
 // A product without a quantity price already shows what goes with it under its order buttons (MatchingProducts): not twice.
 const above=typeof document!=="undefined"&&!!document.querySelector("[data-matching-products]");
 const set=above?[]:completeTheSet(current,rows),setIds=new Set(set.map(r=>r.listing_id));
 const related=relatedProducts(current,rows,10).filter(r=>!setIds.has(r.listing_id)).slice(0,8);
 // Nothing truly similar: the page ends with the best of its own section, named as that and not as similar (owner, 30 Dec 2026).
 const end=related.length?null:pageEnd(current,rows,market);
 // "See all" opens the product's own section, on its sub-section when it has one.
 const cat=current.approved_category_slugs?.[0],sub=cat?subSectionOf(current.title,cat):null;
 const relatedHref=cat?"/"+market+"/c/"+cat+(sub?"?sub="+sub:""):"/"+market+"/search";
 return <div className="mt-10 space-y-2" data-recommendations="">
  {set.length>0&&<section aria-label={copy.completeSet} className="max-w-3xl">
   <h2 className="ym-h3">{copy.completeSet}</h2><p className="ym-body mb-3 text-sm">{copy.completeSetHint}</p>
   <ul className="grid gap-2 sm:grid-cols-1">{set.map(item=><AddOnRow key={item.listing_id} item={item} market={market} source="complete_the_set"/>)}</ul>
  </section>}
  {related.length>0&&<div className="-mx-4 sm:-mx-6 lg:-mx-8"><ProductRail title={copy.relatedTitle} href={relatedHref} linkLabel={copy.seeAll}>{related.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail></div>}
  {!!end?.items.length&&<div className="-mx-4 sm:-mx-6 lg:-mx-8" data-page-end={end.of}><ProductRail title={end.of==="section"?copy.sectionInStock:pageCopy(market).moreChoices} href={"/"+market+(end.of==="section"?"/c/"+cat:"/search")} linkLabel={copy.seeAll}>{end.items.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail></div>}
  {ready&&<ViewedRail market={market} rows={rows} exclude={current.slug}/>}
 </div>;
}
