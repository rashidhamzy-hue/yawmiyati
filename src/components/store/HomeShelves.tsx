import type {MarketCode} from "@/lib/store/markets";
import type {PublicListing} from "@/lib/store/public-catalog";
import {shopCopy} from "@/lib/store/shop-copy";
import {pageCopy} from "@/lib/store/page-copy";
import {ProductRail,ProductTile,RowTile,gridClass} from "./ProductTile";
import {lazy,Suspense,useMemo} from "react";
import {homeShelfPlan,HOME_FIRST_SHELF,HOME_FIRST_SHELF_MIN,HOME_SHELF_ITEMS,HOME_SHELVES,HOME_MORE} from "@/lib/store/home-shelves";
/** The shelves themselves are worked out in home-shelves.ts (shared with the server, which sends only their products). */
export {HOME_FIRST_SHELF,HOME_FIRST_SHELF_MIN,HOME_SHELF_ITEMS,HOME_SHELVES,HOME_MORE};
const ViewedRail=lazy(()=>import("./ProductRecommendations").then(m=>({default:m.ViewedRail})));

/**
 * Home merchandising from the released catalogue only: the first picks as a grid, then one rail per
 * section that has enough products. Order comes from the brain's rank; nothing here claims sales or popularity.
 */
export function HomeShelves({market,rows:all,categories,shownAbove=0}:{market:MarketCode;rows:readonly PublicListing[];categories:readonly {slug:string;name:string}[];shownAbove?:number}){
 const copy=shopCopy(market),path="/"+market;
 // Worked out once per catalogue, not on every render (25 Dec 2026: 8.5 ms a render at 3,200 products).
 const sectionKey=categories.map(c=>c.slug+"\u0001"+c.name).join("\u0002");
 const {rows,picks,moving,fresh,sectionShelves,more}=useMemo(()=>homeShelfPlan(all,categories,shownAbove),[all,sectionKey,shownAbove]),moreTitle=pageCopy(market).moreChoices; // eslint-disable-line react-hooks/exhaustive-deps
 return <>
  {!shownAbove&&<div className={"mt-5 "+gridClass}>{/* The first shelf is in the first HTML and sits under the opening picture: its photos load as she reaches them, so they never compete with that picture. */}{picks.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</div>}
  {!shownAbove&&rows.length>picks.length&&<div className="mt-8 text-center"><a href={path+"/search"} className="btn-outline">{copy.allProducts}</a></div>}
  {(fresh.length>=4||moving.length>=4)&&<div className="-mx-4 mt-4 sm:-mx-6 lg:-mx-8">
   {moving.length>=4&&<ProductRail title={copy.trendingShelfTitle} href={path+"/search"} linkLabel={copy.seeAll}>{moving.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail>}
   {/* What is new is a short list of small cards (1 Jan 2027: three rails of the same tile read as one long row). */}
   {fresh.length>=4&&<section aria-label={copy.newShelfTitle} className="ym-section" data-home-new="">
    <div className="mb-4 flex items-end justify-between gap-3"><h2 className="ym-h2">{copy.newShelfTitle}</h2><a href={path+"/search?sort=newest"} className="ym-link shrink-0">{copy.seeAll}</a></div>
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{fresh.slice(0,6).map((item,i)=><RowTile key={item.listing_id} item={item} market={market} className={i>=4?"max-sm:hidden":""}/>)}</div>
   </section>}
  </div>}
  <Suspense fallback={null}><ViewedRail market={market} rows={rows}/></Suspense>
  <div className="-mx-4 mt-4 sm:-mx-6 lg:-mx-8">{sectionShelves.map(({c,items})=><ProductRail key={c.slug} title={c.name} href={path+"/c/"+c.slug} linkLabel={copy.seeAll}>{items.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail>)}</div>
  {/* What no shelf above has shown (a small store's last few products, or eight more picks of a large one) closes the page as a grid. */}
  {!!shownAbove&&more.length>=2&&<section aria-label={moreTitle} data-home-more="" data-placement="home_more" className="mt-6"><h2 className="ym-h2 mb-4">{moreTitle}</h2><div className={gridClass}>{more.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</div></section>}
  {!!shownAbove&&rows.length>picks.length&&<div className="mt-6 text-center"><a href={path+"/search"} className="btn-outline">{copy.allProducts}</a></div>}
 </>;
}
