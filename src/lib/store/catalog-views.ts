/**
 * One page of the catalogue at a time (25 Dec 2026, scale work: docs/handoff/SPEED-2026-12-25.md, findings 1 to 3).
 *
 * Until now every page's browser read the whole catalogue (33 requests and 1.7 MB at 3,200 products) and worked out its
 * shelves, its section page, its search results and its "similar products" itself. These functions work the same things
 * out from the catalogue wherever it already is, and return only the products the page shows:
 *   - in the Worker, from its own copy of the public catalogue (`/api/public/view/<kind>`, public-edge.server.ts);
 *   - in the server render, for the first HTML (page-seed-loader.ts);
 *   - in the browser only as the fallback, when the Worker's answer fails (catalog-view-client.ts): then the page reads
 *     the catalogue as it always did and runs the very same function.
 * Pure: no network, no state. The same input gives the same shelves, the same order and the same ranking as the page
 * computed before (src/test/catalog-views.test.ts compares them on a 3,200-product catalogue).
 */
import {PUBLIC_CATEGORY_SLUGS,type PublicCategorySlug,type PublicListing} from "./public-catalog";
import type {MarketCode} from "./markets";
import {homeOrder} from "./curated-merchandising";
import {featuredOnly} from "./featured";
import {offSeasonKinds} from "./season";
import {homeShelfPlan,HOME_FIRST_SHELF,HOME_FIRST_SHELF_MIN} from "./home-shelves";
import {listedSections,sectionCounts,sectionPictures,type SectionCounts,type SectionPictures} from "./sections";
import {SECTION_PAGE,isSectionSort,onOffer,sortSection,type SectionSort} from "./section-browse";
import {subSectionOf} from "./sub-sections";
import {seasonKey,sectionOrder,storeOrder} from "./store-order";
import {normalizeSearch,smartCatalogSearch} from "./smart-search";
import {filterApprovedListings,type ApprovedSort} from "./approved-product-experience";
import {cartAddOns,cartClosers,completeTheSet,matchingProducts,relatedProducts,pageEnd} from "./recommendations";
import {assistantRows} from "./shop-assistant";

export const VIEW_KINDS=["home","section","search","related","rows","offers","sections","cart","assistant"] as const;
export type ViewKind=typeof VIEW_KINDS[number];
export const isViewKind=(v:string):v is ViewKind=>(VIEW_KINDS as readonly string[]).includes(v);

/** Brain order first (rank 1 = strongest pick); listings without a rank keep their place after them. (The same rule as store-catalog.ts `byRank`.) */
const rank=(rows:readonly PublicListing[]):PublicListing[]=>rows.map((row,i)=>({row,i})).sort((a,b)=>(a.row.rank??1e9)-(b.row.rank??1e9)||a.i-b.i).map(x=>x.row);
// Worked out once per catalogue: the Worker keeps one parsed catalogue per store for a while, and a page in the browser's
// fallback keeps one too. Keyed by the array itself, so a new read never meets an old answer.
const rankedMemo=new WeakMap<readonly PublicListing[],PublicListing[]>();
export function rankedOf(rows:readonly PublicListing[]):PublicListing[]{let hit=rankedMemo.get(rows);if(!hit){hit=rank(rows);rankedMemo.set(rows,hit);}return hit;}
const curatedMemo=new WeakMap<readonly PublicListing[],Map<string,PublicListing[]>>();
/** The home page's own order: the store's ranking, one section after another, never a "not featured" or a never-on-home product; what belongs to another season comes after the rest (season.ts). */
export function curatedOf(rows:readonly PublicListing[],market:MarketCode,now:number=Date.now()):PublicListing[]{
 // The Worker keeps one catalogue across the turn of a season: the answer is kept per season too.
 const key=market+":"+offSeasonKinds(market,now).join();
 let byMarket=curatedMemo.get(rows);if(!byMarket){byMarket=new Map();curatedMemo.set(rows,byMarket);}
 let hit=byMarket.get(key);if(!hit){hit=homeOrder(rankedOf(rows),market,now);byMarket.set(key,hit);}
 return hit;
}
const sectionMemo=new WeakMap<readonly PublicListing[],Map<string,{all:PublicListing[];subOf:Map<string,string|null>;subs:Record<string,number>;offerCount:number}>>();
function sectionOf(rows:readonly PublicListing[],slug:string){
 let bySlug=sectionMemo.get(rows);if(!bySlug){bySlug=new Map();sectionMemo.set(rows,bySlug);}
 const key=slug+":"+seasonKey(rows);let hit=bySlug.get(key);
 if(!hit){
  const all=sectionOrder(rows,slug),subOf=new Map<string,string|null>(),subs:Record<string,number>={};
  for(const row of all){const id=subSectionOf(row.title,slug);subOf.set(row.listing_id,id);if(id)subs[id]=(subs[id]??0)+1;}
  hit={all,subOf,subs,offerCount:all.filter(onOffer).length};bySlug.set(key,hit);
 }
 return hit;
}

// ---------------------------------------------------------------- home
export type RowsView={rows:PublicListing[]};
/**
 * The products the home page's shelves show, in the home page's own order (already curated: the page does not order them
 * again). The page works its shelves out from these exactly as it did from the whole catalogue (home-shelves.ts), and gets
 * the same shelves: every product a shelf takes is here, and a product that is not here could not have stood on any shelf.
 */
export function homeView(rows:readonly PublicListing[],market:MarketCode,now:number=Date.now()):RowsView{
 const curated=curatedOf(rows,market,now);
 const first=curated.length>=HOME_FIRST_SHELF_MIN?curated.slice(0,HOME_FIRST_SHELF):[];
 const listed=listedSections(market,sectionCounts(rows)).map(s=>({slug:s.slug,name:s.name}));
 const plan=homeShelfPlan(curated,listed,first.length);
 const keep=new Set<string>();
 for(const r of [...curated.slice(0,HOME_FIRST_SHELF),...plan.picks,...plan.moving,...plan.fresh,...plan.sectionShelves.flatMap(s=>s.items),...plan.more])keep.add(r.listing_id);
 return {rows:curated.filter(r=>keep.has(r.listing_id))};
}

// ---------------------------------------------------------------- one page of a section
export type SectionQuery={slug:string;
 /** 1-based page of the list as asked for (after the filters, in the chosen order); 16 products a page. */
 page?:number;sort?:SectionSort;
 /** Only products on offer today (a running lower price, or delivery inside the price). */
 offers?:boolean;sub?:string;
 /** A word typed in "search in this section": the title holds it (the same folding of letters as the search box). */
 q?:string;
 /** Price bounds in minor units, inclusive. */
 min?:number;max?:number};
/** `total`, `offerCount`, `subs`: the whole section (what the chips and the switch count). `listed`: how many products the list asked for holds. */
export type SectionView={slug:string;page:number;total:number;offerCount:number;subs:Record<string,number>;listed:number;rows:PublicListing[]};
export function sectionView(rows:readonly PublicListing[],query:SectionQuery):SectionView{
 const {slug,page=1,sort="featured"}=query,sec=sectionOf(rows,slug);
 const q=query.q?normalizeSearch(query.q):"",onlyOffers=!!query.offers&&sec.offerCount>0;
 const plain=!query.sub&&!onlyOffers&&!q&&query.min===undefined&&query.max===undefined;
 const list=plain?sec.all:sec.all.filter(x=>{const price=Number(x.price_minor);
  return (!query.sub||sec.subOf.get(x.listing_id)===query.sub)&&(!onlyOffers||onOffer(x))&&(!q||normalizeSearch(x.title).includes(q))&&(query.min===undefined||price>=query.min)&&(query.max===undefined||price<=query.max);});
 // A narrower list («العروض فقط», one sub-section, a price) is arranged again: its own first screen, by the same rule.
 const sorted=sort!=="featured"?sortSection(list,sort):plain||q?list:storeOrder(list,{section:slug}),from=(page-1)*SECTION_PAGE;
 return {slug,page,total:sec.all.length,offerCount:sec.offerCount,subs:sec.subs,listed:sorted.length,rows:sorted.slice(from,from+SECTION_PAGE)};
}

// ---------------------------------------------------------------- search and "all products"
export const SEARCH_PAGE=24;
export const SEARCH_SORTS=["default","newest","price_asc","price_desc","title"] as const;
export type SearchQuery={q?:string;category?:string;sort?:ApprovedSort;min?:number;max?:number;page?:number;
 /** «العروض فقط»: only products whose card carries an offer label (section-browse.ts `onOffer`). */
 offers?:boolean;
 /** Products a page: 12 on the search page, 10 in the search sheet. */
 size?:number};
/**
 * `total`/`pages`: the whole answer; `products`: the one page shown. `categories`: the sections the store holds products in
 * (the chips). `mayLike`: the store's best four, only when a search word found nothing. `none`: no product answers the
 * word at all (before any price or section filter), which is what the store counts as "asked for and not sold".
 */
export type SearchView={total:number;pages:number;page:number;products:PublicListing[];categories:PublicCategorySlug[];mayLike:PublicListing[]};
const categoriesMemo=new WeakMap<readonly PublicListing[],PublicCategorySlug[]>();
function categoriesOf(rows:readonly PublicListing[]):PublicCategorySlug[]{
 let hit=categoriesMemo.get(rows);
 if(!hit){const counts=sectionCounts(rows);hit=PUBLIC_CATEGORY_SLUGS.filter(s=>(counts[s]??0)>0);categoriesMemo.set(rows,hit);}
 return hit;
}
const orderedMemo=new WeakMap<readonly PublicListing[],{key:string;rows:PublicListing[]}>();
/** "All products" stands in the store's own order (store-order.ts), worked out once per catalogue. */
function orderedOf(rows:readonly PublicListing[]):PublicListing[]{const key=seasonKey(rows);let hit=orderedMemo.get(rows);if(!hit||hit.key!==key){hit={key,rows:storeOrder(rows)};orderedMemo.set(rows,hit);}return hit.rows;}
/** `rows`: the catalogue as the database sends it. Without a word the list stands in the store's own order; with one, the search ranks it. */
export function searchView(rows:readonly PublicListing[],market:MarketCode,query:SearchQuery):SearchView{
 const {q="",category="all",sort="default",page=1,size=SEARCH_PAGE}=query;
 const base=q.trim()?rows:orderedOf(rows),wanted=query.offers?base.filter(onOffer):base;
 const chosen=category==="all"?wanted:wanted.filter(row=>row.approved_category_slugs?.includes(category as PublicCategorySlug));
 // A narrower list without a word is arranged again: the offers, or one section, have a first screen of their own.
 const inCategory=q.trim()||chosen===base?chosen:storeOrder(chosen,category==="all"?{}:{section:category});
 const result=filterApprovedListings(inCategory,market,{query:q,sort,page,pageSize:size,...(query.min!==undefined?{minPriceMinor:query.min}:{}),...(query.max!==undefined?{maxPriceMinor:query.max}:{})});
 // «قد يعجبك» when a search finds nothing: the first four of the home page's own order. Never a "not featured" product.
 const mayLike=q.trim()&&result.total===0?curatedOf(rows,market).slice(0,4):[];
 return {total:result.total,pages:result.pages,page:result.page,products:result.products,categories:categoriesOf(rows),mayLike};
}
/** The search sheet's short list: the best answers to the word, as the sheet ranked them itself. */
export function quickSearchRows(rows:readonly PublicListing[],q:string,limit=10):PublicListing[]{return q.trim()?smartCatalogSearch(q,rows,limit):[];}

// ---------------------------------------------------------------- under a product
/** The pieces of one of the store's offers, the main product first (store-offers.ts StoreBundle). */
export type SetPieces={items:readonly {listing_id:string}[]};
/** `sets`: the store's "add this for X" pairs; the second products of this one are sent too. The product's own catalogue row, what completes it, and its ten most similar products, or what closes the page when there is none (`pageEnd`): all `ProductRecommendations` reads. */
export function relatedView(rows:readonly PublicListing[],slug:string,sets:readonly SetPieces[]=[],market:MarketCode="sa"):RowsView{
 const current=rows.find(r=>r.slug===slug);
 if(!current)return {rows:[]};
 const ranked=rankedOf(rows),keep=new Map<string,PublicListing>([[current.listing_id,current]]);
 const set=completeTheSet(current,ranked),related=relatedProducts(current,ranked,10);
 for(const r of [...set,...matchingProducts(current,ranked),...related,...(related.every(r=>set.includes(r))?pageEnd(current,ranked,market).items:[])])keep.set(r.listing_id,r);
 const seconds=new Set(sets.filter(s=>s.items[0]?.listing_id===current.listing_id).flatMap(s=>s.items.map(i=>i.listing_id)));
 return {rows:ranked.filter(r=>keep.has(r.listing_id)||seconds.has(r.listing_id))};
}

// ---------------------------------------------------------------- named products (the cart's lines, "viewed before", a set's pieces)
export const ROWS_MAX=60;
export type RowsQuery={ids?:readonly string[];slugs?:readonly string[]};
export function rowsView(rows:readonly PublicListing[],query:RowsQuery):RowsView{
 const ids=new Set((query.ids??[]).slice(0,ROWS_MAX)),slugs=new Set((query.slugs??[]).slice(0,ROWS_MAX));
 return {rows:rankedOf(rows).filter(r=>ids.has(r.listing_id)||slugs.has(r.slug)).slice(0,ROWS_MAX*2)};
}

// ---------------------------------------------------------------- the cart page
export const CART_ADD_ONS=3;
/** `ids`: the products of the cart's lines. `pieces`: the pieces of the sets in it. `gap`: how far the cart is from free delivery (minor units; 0: not offered or reached). */
export type CartQuery={ids?:readonly string[];pieces?:readonly string[];gap?:number};
/** `closer`: the product the server chose to complete free delivery. Only its id: why it was chosen never leaves the database. */
export type CartView=RowsView&{closer?:string};
/**
 * All the cart page shows of the catalogue (26 Dec 2026): its lines' products and its sets' pieces as they are sold
 * today (price, picture, whether they count toward free delivery), and the three suggestions under them
 * («أضف إلى طلبك»: recommendations.ts `cartAddOns`, never a "not featured" product). The page works the suggestions out
 * from these rows with the same function and gets the same three: a product that is not here could not have been one.
 */
export function cartView(rows:readonly PublicListing[],query:CartQuery,closer?:string|null):CartView{
 const ids=new Set((query.ids??[]).slice(0,ROWS_MAX)),keep=new Set([...ids,...(query.pieces??[]).slice(0,ROWS_MAX)]);
 const ranked=rankedOf(rows),inCart=ranked.filter(r=>ids.has(r.listing_id));
 for(const r of cartAddOns(inCart,ranked,CART_ADD_ONS,BigInt(query.gap??0),closer))keep.add(r.listing_id);
 return {rows:ranked.filter(r=>keep.has(r.listing_id)),...(closer?{closer}:{})};
}
/** What the server may choose from for this cart: nothing when free delivery is not offered, is reached, or no fitting product closes the distance alone. */
export function cartChoice(rows:readonly PublicListing[],query:CartQuery):{cart:string[];choices:string[]}{
 const ids=new Set((query.ids??[]).slice(0,ROWS_MAX)),ranked=rankedOf(rows),inCart=ranked.filter(r=>ids.has(r.listing_id));
 return {cart:inCart.map(r=>r.listing_id),choices:query.gap?cartClosers(inCart,ranked,BigInt(query.gap)):[]};
}

// ---------------------------------------------------------------- the assistant's product answers
export const ASSISTANT_QUESTION_MAX=500;
/** `rows`: the only products an answer to the question can show (at most four). `stocked`: the store holds products at all. */
export type AssistantView={rows:PublicListing[];stocked:boolean};
export function assistantView(rows:readonly PublicListing[],market:MarketCode,q:string):AssistantView{
 return {rows:assistantRows(q,market,rankedOf(rows)),stocked:rows.length>0};
}

// ---------------------------------------------------------------- the offers page and a set's page
export const OFFERS_READY=8,OFFERS_DEALS=12;
/**
 * What the offers page and a set's page show: the pieces of the store's own sets (`pieceIds`: every piece of every set on
 * sale), the first ready-made sets and the first quantity deals. One more ready-made set than is shown, so the page still
 * knows whether to offer "see all". A "not featured" product is never among the ready sets or the deals; a set's piece is
 * sent whatever it is (the set's own page lists it), and the offers page leaves a set with such a piece out as before.
 */
export function offersView(rows:readonly PublicListing[],pieceIds:readonly string[]):RowsView{
 const ranked=rankedOf(rows),promoted=featuredOnly(ranked),keep=new Set<string>(pieceIds);
 for(const r of storeOrder(promoted.filter(r=>r.kind==="bundle")).slice(0,OFFERS_READY+1))keep.add(r.listing_id);
 for(const r of storeOrder(promoted.filter(r=>r.offer&&r.kind!=="bundle")).slice(0,OFFERS_DEALS))keep.add(r.listing_id);
 return {rows:ranked.filter(r=>keep.has(r.listing_id))};
}

// ---------------------------------------------------------------- the list of sections
export type SectionsView={counts:SectionCounts;pictures:SectionPictures};
export function sectionsView(rows:readonly PublicListing[]):SectionsView{return {counts:sectionCounts(rows),pictures:sectionPictures(rows)};}

// ---------------------------------------------------------------- the address of a view, and reading it back
export type ViewQuery={home:Record<string,never>;section:SectionQuery;search:SearchQuery&{
  /** The search sheet: the best `size` answers as a plain list (no paging, no chips). */
  quick?:boolean};related:{slug:string};rows:RowsQuery;offers:Record<string,never>;sections:Record<string,never>;cart:CartQuery;assistant:{q:string}};
export type ViewAnswer={home:RowsView;section:SectionView;search:SearchView;related:RowsView;rows:RowsView;offers:RowsView;sections:SectionsView;cart:CartView;assistant:AssistantView};
const SLUG=/^[^/?#\\\s,]{1,200}$/u,ID=/^[A-Za-z0-9_-]{1,80}$/;
const whole=(v:string|null,min:number,max:number):number|undefined|null=>{if(v===null||v==="")return undefined;if(!/^\d{1,15}$/.test(v))return null;const n=Number(v);return n>=min&&n<=max?n:null;};
/** The query string of a view (`store` is added by the caller). Only what differs from the default is written. */
export function viewParams<K extends ViewKind>(kind:K,query:ViewQuery[K]):URLSearchParams{
 const p=new URLSearchParams(),set=(k:string,v:string|number|undefined|false)=>{if(v!==undefined&&v!==false&&v!=="")p.set(k,String(v));};
 if(kind==="section"){const q=query as SectionQuery;set("slug",q.slug);set("page",q.page&&q.page>1?q.page:undefined);set("sort",q.sort&&q.sort!=="featured"?q.sort:undefined);set("offers",q.offers?1:undefined);set("sub",q.sub);set("q",q.q?.trim());set("min",q.min);set("max",q.max);}
 else if(kind==="search"){const q=query as ViewQuery["search"];set("q",q.q?.trim());set("category",q.category&&q.category!=="all"?q.category:undefined);set("sort",q.sort&&q.sort!=="default"?q.sort:undefined);set("min",q.min);set("max",q.max);set("offers",q.offers?1:undefined);set("page",q.page&&q.page>1?q.page:undefined);set("size",q.size&&q.size!==SEARCH_PAGE?q.size:undefined);set("quick",q.quick?1:undefined);}
 else if(kind==="related")set("slug",(query as ViewQuery["related"]).slug);
 else if(kind==="rows"){const q=query as RowsQuery;set("ids",q.ids?.join(","));set("slugs",q.slugs?.join(","));}
 else if(kind==="cart"){const q=query as CartQuery;set("ids",q.ids?.join(","));set("pieces",q.pieces?.join(","));set("gap",q.gap&&q.gap>0?q.gap:undefined);}
 else if(kind==="assistant")set("q",(query as ViewQuery["assistant"]).q.trim());
 return p;
}
/** What a view's address asks for, or null when it asks for something that is not allowed (the route answers 400). */
export function parseViewParams<K extends ViewKind>(kind:K,p:URLSearchParams):ViewQuery[K]|null{
 const done=(v:ViewQuery[ViewKind])=>v as ViewQuery[K];
 if(kind==="home"||kind==="offers"||kind==="sections")return done({});
 if(kind==="related"){const slug=p.get("slug")??"";return SLUG.test(slug)?done({slug}):null;}
 const list=(name:string,re:RegExp)=>{const v=p.get(name);if(v===null||v==="")return [] as string[];const xs=v.split(",");return xs.length<=ROWS_MAX&&xs.every(x=>re.test(x))?xs:null;};
 if(kind==="rows"){
  const ids=list("ids",ID),slugs=list("slugs",SLUG);
  return ids&&slugs&&ids.length+slugs.length>0?done({ids,slugs}):null;
 }
 if(kind==="cart"){
  const ids=list("ids",ID),pieces=list("pieces",ID),gap=whole(p.get("gap"),0,Number.MAX_SAFE_INTEGER);
  return ids&&pieces&&gap!==null&&ids.length+pieces.length>0?done({ids,pieces,gap:gap??0}):null;
 }
 if(kind==="assistant"){const q=(p.get("q")??"").trim();return q&&q.length<=ASSISTANT_QUESTION_MAX?done({q}):null;}
 const min=whole(p.get("min"),0,Number.MAX_SAFE_INTEGER),max=whole(p.get("max"),0,Number.MAX_SAFE_INTEGER),q=(p.get("q")??"").slice(0,121);
 if(min===null||max===null||q.length>120||(min!==undefined&&max!==undefined&&min>max))return null;
 const bounds={...(min!==undefined?{min}:{}),...(max!==undefined?{max}:{})};
 if(kind==="section"){
  const slug=p.get("slug")??"",page=whole(p.get("page"),1,9999),sort=p.get("sort")??"featured",sub=p.get("sub")??"";
  if(!PUBLIC_CATEGORY_SLUGS.some(s=>s===slug)||page===null||!isSectionSort(sort)||(sub&&!/^[a-z0-9_-]{1,40}$/.test(sub)))return null;
  return done({slug,page:page??1,sort,offers:p.get("offers")==="1",...(sub?{sub}:{}),...(q.trim()?{q}:{}),...bounds});
 }
 const category=p.get("category")??"all",sort=p.get("sort")??"default",page=whole(p.get("page"),1,9999),size=whole(p.get("size"),1,48);
 if((category!=="all"&&!PUBLIC_CATEGORY_SLUGS.some(s=>s===category))||!(SEARCH_SORTS as readonly string[]).includes(sort)||page===null||size===null)return null;
 return done({q,category,sort:sort as ApprovedSort,page:page??1,size:size??SEARCH_PAGE,quick:p.get("quick")==="1",...(p.get("offers")==="1"?{offers:true}:{}),...bounds});
}
/** `sets`: the store's offers of two products (the offers and "related" views only; the Worker reads them from the store's offers). */
export function computeView<K extends ViewKind>(kind:K,rows:readonly PublicListing[],market:MarketCode,query:ViewQuery[K],sets:readonly SetPieces[]=[]):ViewAnswer[K]{
 const done=(v:ViewAnswer[ViewKind])=>v as ViewAnswer[K];
 switch(kind){
  case "home":return done(homeView(rows,market));
  case "section":return done(sectionView(rows,query as SectionQuery));
  case "search":{const q=query as ViewQuery["search"];
   if(q.quick){const products=quickSearchRows(rows,q.q??"",Math.min(q.size??10,48));return done({total:products.length,pages:1,page:1,products,categories:[],mayLike:[]});}
   return done(searchView(rows,market,q));}
  case "related":return done(relatedView(rows,(query as ViewQuery["related"]).slug,sets,market));
  case "rows":return done(rowsView(rows,query as RowsQuery));
  case "offers":return done(offersView(rows,sets.flatMap(s=>s.items.map(i=>i.listing_id))));
  case "cart":return done(cartView(rows,query as CartQuery));
  case "assistant":return done(assistantView(rows,market,(query as ViewQuery["assistant"]).q));
  default:return done(sectionsView(rows));
 }
}

// ---------------------------------------------------------------- sending rows, and reading them back with the store's one parser
/**
 * A catalogue row as the database sends it, from the row the store's parser made of it: `parsePublicListings` reads the
 * result back to the same row (src/test/catalog-views.test.ts), so an answer of the Worker is checked in the browser by
 * the same parser as the catalogue itself, and an offer price whose end has passed since is dropped there, as always.
 */
export function rawListing(row:PublicListing):Record<string,unknown>{
 const sale=row.sale;
 return {listing_id:row.listing_id,slug:row.slug,title:row.title,price_minor:sale?sale.list_price_minor:row.price_minor,currency:row.currency,
  ...(sale?{sale_price_minor:Number(row.price_minor),sale_ends_at:sale.ends_at,...(sale.was_price_minor?{was_price_minor:Number(sale.was_price_minor)}:{})}:{}),
  ...(row.is_new?{is_new:true}:{}),...(row.trending?{trending:true}:{}),
  ...(row.not_featured?{not_featured:true}:{}),...(row.lead?{lead:row.lead}:{}),...(row.updated_at?{updated_at:row.updated_at}:{}),
  ...(row.approved_category_slugs?{approved_category_slugs:[...row.approved_category_slugs],category_release:"owner_approved"}:{}),
  ...(row.popularity_rank!==undefined?{popularity_rank:row.popularity_rank}:{}),...(row.image?{image:row.image}:{}),...(row.rank!==undefined?{rank:row.rank}:{}),
  ...(row.kind?{kind:row.kind}:{}),...(row.offer?{offer:true}:{}),
  ...(row.from?{from_quantity:row.from.quantity,from_price_minor:Number(row.from.price_minor)}:{}),...(row.pieces?{pieces:row.pieces}:{}),...(row.first_seen?{first_seen:row.first_seen}:{})};
}
/** A view as it travels: the same answer with each product as the database's own row. */
export function rawView<K extends ViewKind>(kind:K,view:ViewAnswer[K]):Record<string,unknown>{
 if(kind==="sections")return view as SectionsView;
 if(kind==="search"){const v=view as SearchView;return {...v,products:v.products.map(rawListing),mayLike:v.mayLike.map(rawListing)};}
 const v=view as RowsView|SectionView|AssistantView;
 return {...v,rows:v.rows.map(rawListing)};
}
