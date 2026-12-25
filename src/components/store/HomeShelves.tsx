import type {MarketCode} from "@/lib/store/markets";
import type {PublicListing} from "@/lib/store/public-catalog";
import {shopCopy} from "@/lib/store/shop-copy";
import {pageCopy} from "@/lib/store/page-copy";
import {ProductRail,ProductTile,gridClass} from "./ProductTile";
import {lazy,Suspense} from "react";
import {withoutOpenedCategories} from "@/lib/store/opened-categories";
import {featuredOnly} from "@/lib/store/featured";
/** A shelf needs this many products to read as a shelf. */
const SHELF_MIN=3;
/** The shelf under the opening picture appears with at least this many products; a thinner store starts with its sections. */
export const HOME_FIRST_SHELF_MIN=2;
/** How many picks that shelf holds: the number the server reads for the first HTML (HOME_PICKS in page-seed-loader.ts). */
export const HOME_FIRST_SHELF=8;
/** A shorter home page (25 Dec 2026): each shelf shows 6 products and "see all", and the page holds six shelves in all (the "in demand" and "new" shelves count), then four more picks.
 * Every section stays one tap away in the strip under the opening picture and in the menu. It was 10 per shelf, every section. */
export const HOME_SHELF_ITEMS=6,HOME_SHELVES=6,HOME_MORE=4;
const ViewedRail=lazy(()=>import("./ProductRecommendations").then(m=>({default:m.ViewedRail})));

/**
 * Home merchandising from the released catalogue only: the first picks as a grid, then one rail per
 * section that has enough products. Order comes from the brain's rank; nothing here claims sales or popularity.
 */
export function HomeShelves({market,rows:all,categories,shownAbove=0}:{market:MarketCode;rows:readonly PublicListing[];categories:readonly {slug:string;name:string}[];shownAbove?:number}){
 const copy=shopCopy(market),path="/"+market;
 // Power tools, car accessories, dash cams and gaming gear never stand on the home page (fill-week rule 3, owner, 20 Dec 2026).
 const rows=featuredOnly(withoutOpenedCategories(all));
 // `shownAbove`: the first picks already stand in the shelf under the opening picture (MarketPreview), so they are not
 // drawn again here; they still count as shown, and no shelf below repeats them.
 const picks=rows.slice(0,shownAbove||8),picked=new Set(picks.map(r=>r.listing_id));
 const rails=categories.map(c=>({c,items:rows.filter(r=>r.approved_category_slugs?.includes(c.slug as never))})).filter(x=>x.items.length>=SHELF_MIN);
 // "New" = introduced by the supplier within 30 days («أُضيف حديثًا»). `trending` = its stock is moving fast AT THE SUPPLIER,
 // across every seller it serves: not our sales, so its shelf is titled as a choice («من اختيارات يومياتي»), never as demand
 // (words audit, 25 Dec 2026). Both come from the database; a shelf appears only with at least four such products.
 // No product appears twice on the home page (7 Dec 2026: with 36 products the UAE home showed the same lamp on three
 // shelves). A shelf takes only what no shelf above it has shown, and appears only if enough is left to fill it; the
 // section itself stays one tap away in the strip above.
 const seen=new Set(picked);
 const take=(items:readonly PublicListing[],min:number)=>{const left=items.filter(i=>!seen.has(i.listing_id)).slice(0,HOME_SHELF_ITEMS);if(left.length<min)return [];left.forEach(i=>seen.add(i.listing_id));return left;};
 const moving=take(rows.filter(r=>r.trending&&!r.is_new),4);
 const fresh=take(rows.filter(r=>r.is_new),4);
 const special=(moving.length>=4?1:0)+(fresh.length>=4?1:0),sectionShelves:{c:{slug:string;name:string};items:PublicListing[]}[]=[];
 for(const {c,items} of rails){if(sectionShelves.length>=HOME_SHELVES-special)break;const left=take(items,SHELF_MIN);if(left.length)sectionShelves.push({c,items:left});}
 const more=shownAbove?rows.filter(r=>!seen.has(r.listing_id)).slice(0,HOME_MORE):[],moreTitle=pageCopy(market).moreChoices;
 return <>
  {!shownAbove&&<div className={"mt-5 "+gridClass}>{/* The first shelf is in the first HTML and sits under the opening picture: its photos load as she reaches them, so they never compete with that picture. */}{picks.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</div>}
  {!shownAbove&&rows.length>picks.length&&<div className="mt-8 text-center"><a href={path+"/search"} className="btn-outline">{copy.allProducts}</a></div>}
  {(fresh.length>=4||moving.length>=4)&&<div className="-mx-4 mt-4 sm:-mx-6 lg:-mx-8">
   {moving.length>=4&&<ProductRail title={copy.trendingShelfTitle} href={path+"/search"} linkLabel={copy.seeAll}>{moving.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail>}
   {fresh.length>=4&&<ProductRail title={copy.newShelfTitle} href={path+"/search"} linkLabel={copy.seeAll}>{fresh.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail>}
  </div>}
  <Suspense fallback={null}><ViewedRail market={market} rows={rows}/></Suspense>
  <div className="-mx-4 mt-4 sm:-mx-6 lg:-mx-8">{sectionShelves.map(({c,items})=><ProductRail key={c.slug} title={c.name} href={path+"/c/"+c.slug} linkLabel={copy.seeAll}>{items.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail>)}</div>
  {/* What no shelf above has shown (a small store's last few products, or eight more picks of a large one) closes the page as a grid. */}
  {!!shownAbove&&more.length>=2&&<section aria-label={moreTitle} data-home-more="" data-placement="home_more" className="mt-6"><h2 className="ym-h2 mb-4">{moreTitle}</h2><div className={gridClass}>{more.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</div></section>}
  {!!shownAbove&&rows.length>picks.length&&<div className="mt-6 text-center"><a href={path+"/search"} className="btn-outline">{copy.allProducts}</a></div>}
 </>;
}
