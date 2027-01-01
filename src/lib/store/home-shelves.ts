import type {PublicListing} from "./public-catalog";
import {withoutOpenedCategories} from "./opened-categories";
import {featuredOnly} from "./featured";
import {sameness} from "./recommendations";
import {headWord,subSectionOf} from "./sub-sections";
/** A shelf needs this many products to read as a shelf. */
export const SHELF_MIN=3;
/** The shelf under the opening picture appears with at least this many products; a thinner store starts with its sections. */
export const HOME_FIRST_SHELF_MIN=2;
/** How many picks that shelf holds: the number the server reads for the first HTML (HOME_PICKS in page-seed-loader.ts). */
export const HOME_FIRST_SHELF=8;
/** A shorter home page (25 Dec 2026): each shelf shows 6 products and "see all", and the page holds six shelves in all (the "in demand" and "new" shelves count), then four more picks.
 * Every section stays one tap away in the strip under the opening picture and in the menu. It was 10 per shelf, every section. */
export const HOME_SHELF_ITEMS=6,HOME_SHELVES=2,HOME_MORE=0;
export type HomeShelfSection={slug:string;name:string};
export type HomeShelfPlan<C extends {slug:string}>={rows:PublicListing[];picks:PublicListing[];moving:PublicListing[];fresh:PublicListing[];sectionShelves:{c:C;items:PublicListing[]}[];more:PublicListing[]};
/**
 * The first `n` of a list that read as a choice: no two look-alikes, at most two of one use, filled up in the list's own order where that leaves room; the
 * pictures on a white ground together, then the rooms (or the other way round, as the best one is). Only for a catalogue with the store's marks. It reads
 * the list from the top and needs nothing else, so the browser, which holds only the chosen products, gets the same shelf.
 */
function varied(items:readonly PublicListing[],n:number):PublicListing[]{
 if(!items.some(r=>r.lead))return items.slice(0,n);
 const got:PublicListing[]=[],use=(r:PublicListing)=>{const c=r.approved_category_slugs?.[0]??"";return c+"/"+((c&&subSectionOf(r.title,c))||headWord(r.title));};
 const alike=(r:PublicListing)=>got.some(x=>sameness(x.title,r.title)>=0.5);
 for(const most of [2,n])for(const r of items){if(got.length>=n)break;if(!got.includes(r)&&!alike(r)&&got.filter(x=>use(x)===use(r)).length<most)got.push(r);}
 const ground=got[0]?.lead==="scene"?"scene":"white";
 return [...got.filter(r=>r.lead===ground||r.lead==="first"),...got.filter(r=>r.lead!==ground&&r.lead!=="first")];
}
/**
 * Which products each shelf of the home page holds (25 Dec 2026: taken out of the component, unchanged, so the server can
 * work out the same shelves and send the browser only their products: src/lib/store/catalog-views.ts, `homeView`).
 * `all`: the store's products in the home page's own order (curateCatalog). Power tools, car accessories, dash cams and
 * gaming gear never stand on the home page (fill-week rule 3, owner, 20 Dec 2026), nor does a "not featured" product.
 */
export function homeShelfPlan<C extends {slug:string}>(all:readonly PublicListing[],categories:readonly C[],shownAbove=0):HomeShelfPlan<C>{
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
 const take=(items:readonly PublicListing[],min:number)=>{const left=varied(items.filter(i=>!seen.has(i.listing_id)),HOME_SHELF_ITEMS);if(left.length<min)return [];left.forEach(i=>seen.add(i.listing_id));return left;};
 const moving=take(rows.filter(r=>r.trending&&!r.is_new),4);
 const fresh=take(rows.filter(r=>r.is_new),4);
 const special=(moving.length>=4?1:0)+(fresh.length>=4?1:0),sectionShelves:{c:C;items:PublicListing[]}[]=[];
 for(const {c,items} of rails){if(sectionShelves.length>=HOME_SHELVES-special)break;const left=take(items,SHELF_MIN);if(left.length)sectionShelves.push({c,items:left});}
 const more=shownAbove?rows.filter(r=>!seen.has(r.listing_id)).slice(0,HOME_MORE):[];
 return {rows,picks,moving,fresh,sectionShelves,more};
}
