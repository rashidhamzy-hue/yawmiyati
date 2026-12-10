import type {MarketCode} from "@/lib/store/markets";
import type {PublicListing} from "@/lib/store/public-catalog";
import {shopCopy} from "@/lib/store/shop-copy";
import {ProductRail,ProductTile,gridClass} from "./ProductTile";
import {lazy,Suspense} from "react";
/** A shelf needs this many products to read as a shelf. */
const SHELF_MIN=3;
const ViewedRail=lazy(()=>import("./ProductRecommendations").then(m=>({default:m.ViewedRail})));

/**
 * Home merchandising from the released catalogue only: the first picks as a grid, then one rail per
 * section that has enough products. Order comes from the brain's rank; nothing here claims sales or popularity.
 */
export function HomeShelves({market,rows,categories}:{market:MarketCode;rows:readonly PublicListing[];categories:readonly {slug:string;name:string}[]}){
 const copy=shopCopy(market),path="/"+market;
 const picks=rows.slice(0,8),picked=new Set(picks.map(r=>r.listing_id));
 const rails=categories.map(c=>({c,items:rows.filter(r=>r.approved_category_slugs?.includes(c.slug as never))})).filter(x=>x.items.length>=SHELF_MIN);
 // "New" = introduced by the supplier within 30 days; "in demand" = its stock is moving fast there. Both come from the
 // database; a shelf appears only with at least four such products.
 // No product appears twice on the home page (7 Dec 2026: with 36 products the UAE home showed the same lamp on three
 // shelves). A shelf takes only what no shelf above it has shown, and appears only if enough is left to fill it; the
 // section itself stays one tap away in the strip above.
 const seen=new Set(picked);
 const take=(items:readonly PublicListing[],min:number)=>{const left=items.filter(i=>!seen.has(i.listing_id)).slice(0,10);if(left.length<min)return [];left.forEach(i=>seen.add(i.listing_id));return left;};
 const moving=take(rows.filter(r=>r.trending&&!r.is_new),4);
 const fresh=take(rows.filter(r=>r.is_new),4);
 const sectionShelves=rails.map(({c,items})=>({c,items:take(items,SHELF_MIN)})).filter(x=>x.items.length);
 return <>
  <div className={"mt-5 "+gridClass}>{/* The first shelf is in the first HTML and sits under the opening picture: its photos load as she reaches them, so they never compete with that picture. */}{picks.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</div>
  {rows.length>picks.length&&<div className="mt-8 text-center"><a href={path+"/search"} className="btn-outline">{copy.allProducts}</a></div>}
  {(fresh.length>=4||moving.length>=4)&&<div className="-mx-4 mt-4 sm:-mx-6 lg:-mx-8">
   {moving.length>=4&&<ProductRail title={copy.trendingShelfTitle} href={path+"/search"} linkLabel={copy.seeAll}>{moving.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail>}
   {fresh.length>=4&&<ProductRail title={copy.newShelfTitle} href={path+"/search"} linkLabel={copy.seeAll}>{fresh.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail>}
  </div>}
  <Suspense fallback={null}><ViewedRail market={market} rows={rows}/></Suspense>
  <div className="-mx-4 mt-4 sm:-mx-6 lg:-mx-8">{sectionShelves.map(({c,items})=><ProductRail key={c.slug} title={c.name} href={path+"/c/"+c.slug} linkLabel={copy.seeAll}>{items.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail>)}</div>
 </>;
}
