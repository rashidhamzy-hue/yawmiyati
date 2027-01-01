import {CATALOG_MAX,publicRead} from "./public-read";
import {formatMoney} from "./money";
import {markets,type MarketCode} from "./markets";
import {isProductMediaId,isProductVideoId} from "./product-media";
/** Store sections. No fashion since 10 Dec 2026 (owner decision); cleaning, appliances, grooming, tools and car were added the same day. */
export const PUBLIC_CATEGORY_SLUGS=["kids","home","kitchen","beauty","wellness","organize","cleaning","appliances","grooming","tools","car"] as const;
export type PublicCategorySlug=typeof PUBLIC_CATEGORY_SLUGS[number];
export type PublicListing={listing_id:string;slug:string;title:string;price_minor:string;currency:string;
 /** Present only after category membership is owner-approved in a release-gated RPC. */
 approved_category_slugs?:readonly PublicCategorySlug[];
 /**
  * The maker's name, only for a product whose page confirms it is that maker's genuine item (owner, 25 Dec 2026).
  * Nothing sets it today: the catalogue has no such field yet and the reader below does not pass one through.
  * Read by the shopping feed and the Product structured data through `verifiedBrand` (src/lib/seo/verified-brand.ts).
  */
 brand_verified?:string;
 /** Optional owner-approved ranking derived from verified market activity; never inferred from views. */
 popularity_rank?:number;
 /** Picture id of the first released picture; served from /media/p/. */
 image?:string;
 /** Brain merchandising order inside the market (1 = strongest pick). Never a sales claim. */
 rank?:number;
 /** "bundle" only for a supplier-declared bundle whose contents are known. */
 kind?:"bundle";
 /** True when an owner-approved quantity offer exists for this listing. */
 offer?:boolean;
 /** The smallest quantity that has a price of its own, and that price for all of them (only while it is less than the same pieces one by one). */
 from?:{quantity:number;price_minor:string};
 /** How many pieces a ready set holds. */
 pieces?:number;
 /** The day the supplier's list first showed the product (YYYY-MM-DD). Absent for what was there on the very first reading: nobody knows when it came. */
 first_seen?:string;
 /**
  * Today's lower price (a daily offer). price_minor above is then that price; list_price_minor is the normal price.
  * was_price_minor is present only when it was the product's real price for the past 30 days (the only case a
  * crossed-out price may be shown). ends_at is never shown: it only drops a stored answer once the day is over.
  */
 sale?:{ends_at:string;list_price_minor:string;was_price_minor?:string};
 /** Introduced by the supplier within the last 30 days. */
 is_new?:boolean;
 /** Stock at the supplier is moving fast these days (supplier-wide signal, not a sales claim about this store). */
 trending?:boolean;
 /** Sold normally but never promoted (src/lib/store/featured.ts). */
 not_featured?:boolean;
 /** Good enough to greet a visitor (the database decides: picture, stock, price): "white" or "scene" is the ground of its picture, "first" the owner's own choice. Absent: it stands lower down (store-order.ts). */
 lead?:"white"|"scene"|"first";
 /**
  * When the product's page, price or pictures last changed, if the database says so (the sitemap's lastmod).
  * 25 Dec 2026: `public_catalog` does not send it yet, so no sitemap entry carries a lastmod; nothing is ever guessed.
  */
 updated_at?:string};
const futureIso=(v:unknown,now:number):v is string=>typeof v==="string"&&v.length<=40&&Number.isFinite(Date.parse(v))&&Date.parse(v)>now;
/** A real moment that has already happened (a date ahead of now is not a "last changed"). */
const pastIso=(v:unknown,now:number):v is string=>typeof v==="string"&&v.length<=40&&/^\d{4}-\d\d-\d\d/.test(v)&&Number.isFinite(Date.parse(v))&&Date.parse(v)<=now;
const minorNumber=(v:unknown):v is number=>Number.isSafeInteger(v)&&(v as number)>0;
export function parsePublicListings(data:unknown,market:MarketCode,now:number=Date.now()):PublicListing[]{
 if(!Array.isArray(data)||data.length>100)throw Error("Invalid catalog response");
 const seen=new Set<string>();
 return data.map(raw=>{
  if(!raw||typeof raw!=="object")throw Error("Invalid listing");
  const r=raw as Record<string,unknown>;
  if(typeof r.listing_id!=="string"||!r.listing_id||typeof r.slug!=="string"||!r.slug||r.slug.length>200||/[/?#\\]/.test(r.slug)||typeof r.title!=="string"||!r.title.trim()||r.title.length>500||typeof r.price_minor!=="string"||!/^\d+$/.test(r.price_minor)||!Number.isSafeInteger(Number(r.price_minor))||Number(r.price_minor)<=0||r.currency!==markets[market].currency||seen.has(r.slug))throw Error("Invalid listing");
  seen.add(r.slug);
  const declared=(r.approved_category_slugs!==undefined&&r.approved_category_slugs!==null)||(r.category_release!==undefined&&r.category_release!==null);
  if(r.image!==undefined&&r.image!==null&&!isProductMediaId(r.image))throw Error("Invalid listing picture");
  const categories=r.approved_category_slugs;
  if(declared&&(
   r.category_release!=="owner_approved"||!Array.isArray(categories)||categories.length>PUBLIC_CATEGORY_SLUGS.length||
   categories.some(value=>typeof value!=="string"||!PUBLIC_CATEGORY_SLUGS.some(allowed=>allowed===value))||
   new Set(categories).size!==categories.length
  ))throw Error("Unapproved or invalid category assignments");
  if(r.popularity_rank!==undefined&&(!Number.isSafeInteger(r.popularity_rank)||Number(r.popularity_rank)<1))throw Error("Invalid popularity rank");
  if(r.rank!==undefined&&r.rank!==null&&(!Number.isSafeInteger(r.rank)||Number(r.rank)<1))throw Error("Invalid merchandising rank");
  if(r.kind!==undefined&&r.kind!==null&&r.kind!=="bundle")throw Error("Invalid listing kind");
  if(r.offer!==undefined&&r.offer!==null&&typeof r.offer!=="boolean")throw Error("Invalid offer flag");
  const list=Number(r.price_minor);
  // A running offer price is used only while it is really lower and its end date is still ahead (fail closed to the normal price).
  const onSale=minorNumber(r.sale_price_minor)&&r.sale_price_minor<list&&futureIso(r.sale_ends_at,now);
  const was=onSale&&minorNumber(r.was_price_minor)&&r.was_price_minor>(r.sale_price_minor as number)?String(r.was_price_minor):null;
  // A quantity price is named only while it is really less than that many pieces one by one, at the price shown today.
  const several=r.offer===true&&minorNumber(r["from_quantity"])&&r["from_quantity"]>1&&r["from_quantity"]<=10&&minorNumber(r["from_price_minor"])&&r["from_price_minor"]<r["from_quantity"]*(onSale?r.sale_price_minor as number:list);
  return {listing_id:r.listing_id,slug:r.slug,title:r.title,price_minor:onSale?String(r.sale_price_minor):String(list),currency:r.currency,
    ...(onSale?{sale:{ends_at:r.sale_ends_at as string,list_price_minor:String(list),...(was?{was_price_minor:was}:{})}}:{}),
    ...(r.is_new===true?{is_new:true}:{}),...(r.trending===true?{trending:true}:{}),...(r.not_featured===true?{not_featured:true}:{}),...(r["lead"]==="white"||r["lead"]==="scene"||r["lead"]==="first"?{lead:r["lead"] as "white"|"scene"|"first"}:{}),...(pastIso(r["updated_at"],now)?{updated_at:new Date(Date.parse(r["updated_at"])).toISOString()}:{}),
    ...(declared?{approved_category_slugs:[...(categories as PublicCategorySlug[])]}:{}),
    ...(r.popularity_rank!==undefined?{popularity_rank:r.popularity_rank as number}:{}),
    ...(typeof r.image==="string"?{image:r.image}:{}),
    ...(typeof r.rank==="number"?{rank:r.rank}:{}),...(r.kind==="bundle"?{kind:"bundle" as const}:{}),...(r.offer===true?{offer:true}:{}),
    ...(several?{from:{quantity:r["from_quantity"] as number,price_minor:String(r["from_price_minor"])}}:{}),...(r.kind==="bundle"&&minorNumber(r["pieces"])&&r["pieces"]>1?{pieces:r["pieces"]}:{}),
    ...(typeof r["first_seen"]==="string"&&/^\d{4}-\d\d-\d\d$/.test(r["first_seen"])&&pastIso(r["first_seen"],now)?{first_seen:r["first_seen"]}:{})};
 });
}
export const storefrontMode=(origin:unknown,key:unknown,demo:unknown)=>typeof origin==="string"&&origin&&typeof key==="string"&&key?"catalog":!origin&&!key&&demo==="true"?"demo":"unconfigured";
/** Exact localized display: never coerce a multi-digit minor-unit amount to a float. */
export function formatListingPrice(row:PublicListing,market:MarketCode){
 const info=markets[market];
 if(row.currency!==info.currency)throw Error("Currency mismatch");
 if(typeof row.price_minor!=="string"||!/^\d+$/.test(row.price_minor)||row.price_minor.length>100||BigInt(row.price_minor)<=0n)
  throw Error("Invalid public listing amount");
 return formatMoney(BigInt(row.price_minor),market,"exact");
}
/** Compact shopper price: whole amounts drop the empty fraction ("225 ر.س"), exact otherwise. Abbreviation, never a currency sign (money.ts). */
export function formatPrice(priceMinor:string|bigint|number,market:MarketCode){
 return formatMoney(BigInt(priceMinor),market,"compact");
}
// In the browser only: on the server a promise may not be shared between two visitors (shared-read.ts).
// Coalesce concurrent reads only. Never cache released inventory across requests.
const pendingCatalogs=new Map<string,Promise<PublicListing[]>>();
export async function fetchPublicCatalog(origin:string,key:string,market:MarketCode,request:typeof fetch=fetch):Promise<PublicListing[]>{
 if(request!==fetch||typeof window==="undefined")return readPublicCatalog(origin,key,market,request);
 const id=JSON.stringify([origin,key,market]);
 const existing=pendingCatalogs.get(id);
 if(existing)return existing;
 const pending=readPublicCatalog(origin,key,market,request);
 pendingCatalogs.set(id,pending);
 try{return await pending;}finally{if(pendingCatalogs.get(id)===pending)pendingCatalogs.delete(id);}
}
async function readPublicCatalog(origin:string,key:string,market:MarketCode,request:typeof fetch):Promise<PublicListing[]>{
 const url=new URL(origin);
 if(url.protocol!=="https:"||url.username||url.password||url.pathname!=="/"||url.search||url.hash||!key)throw Error("Invalid catalog configuration");
 const all:PublicListing[]=[];
 const seen=new Set<string>();
 for(let offset=0;offset<CATALOG_MAX;offset+=100){
  const response=await publicRead(request,url,key,"catalog",{p_store:market,p_limit:100,p_offset:offset},10000);
  if(!response.ok)throw Error("Catalog unavailable");
  const rows=parsePublicListings(await response.json(),market);
  for(const row of rows){if(seen.has(row.slug))throw Error("Catalog changed during pagination");seen.add(row.slug);all.push(row);}
  if(rows.length<100)return all;
 }
 throw Error("Catalog exceeds the store limit");
}

/** movedFrom: the old link of a pack folded into one product card (store_listing_family_rows); the row is the card's. */
export type PublicDetail=PublicListing&{description:string;movedFrom?:string};
export function parsePublicDetail(data:unknown,market:MarketCode,requestedSlug:string):PublicDetail|null{
 if(!Array.isArray(data)||data.length>1)throw Error("Invalid detail response");
 if(!data.length)return null;
 const row=data[0];
 const [listing]=parsePublicListings([row],market);
 if(typeof row.description!=="string"||row.description.length>10000)throw Error("Invalid detail response");
 // public_catalog_detail answers the old link of a folded pack with its product card: the page moves there.
 const detail:PublicDetail={...listing,description:row.description};
 return listing.slug!==requestedSlug?{...detail,movedFrom:requestedSlug}:detail;
}
export async function fetchPublicDetail(origin:string,key:string,market:MarketCode,slug:string,request:typeof fetch=fetch):Promise<PublicDetail|null>{
 if(typeof slug!=="string"||!slug||slug.length>200||/[/?#\\]/.test(slug))throw Error("Invalid product slug");
 const url=new URL(origin);
 if(url.protocol!=="https:"||url.username||url.password||url.pathname!=="/"||url.search||url.hash||!key)throw Error("Invalid catalog configuration");
 const response=await publicRead(request,url,key,"detail",{p_store:market,p_slug:slug},10000);
 if(!response.ok)throw Error("Product unavailable");
 return parsePublicDetail(await response.json(),market,slug);
}

/** Search approved public product titles/descriptions on server. The returned rows obey current_catalog_release. */
export async function fetchPublicSearch(origin:string,key:string,market:MarketCode,query:string,request:typeof fetch=fetch):Promise<PublicListing[]>{
 if(query.trim().length<2||query.length>120)return [];
 const url=new URL(origin);
 if(url.protocol!=="https:"||url.username||url.password||url.pathname!=="/"||url.search||url.hash||!key)throw Error("Invalid search configuration");
 const response=await request(new URL("/rest/v1/rpc/public_catalog_search",url),{
  method:"POST",headers:{apikey:key,"Content-Type":"application/json"},
  body:JSON.stringify({p_store:market,p_query:query.trim(),p_limit:40}),
  cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)
 });
 if(!response.ok)throw Error("Search temporarily unavailable");
 const body=await response.json();
 if(!Array.isArray(body)||body.length>60)throw Error("Invalid search response");
 return parsePublicListings(body,market);
}

/** The owner-approved page of one released listing (public_product_page). Customer-safe fields only. */
export type PublicProductPage={listing_id:string;category:PublicCategorySlug|null;
 title:string;subtitle:string;description:string;bullets:string[];
 /** Fixed page layout (brain): one benefit line, what is in the box, how to use. Empty when the page has none. */
 benefit_line:string;in_box:string[];how_to_use:string[];
 specs:{label:string;value:string}[];faq:{q:string;a:string}[];
 seo:{title:string;description:string};images:{id:string;alt:string}[];
 videos:string[];
 /** The quantity ladder: 2 and 3 pieces, already re-checked against the supplier's current cost by the database. */
 quantity_offers:{quantity:number;price_minor:number}[];
 /** What a bundle contains, from the supplier's declared bundle items only. */
 bundle:{name:string|null;quantity:number;image:string|null;what:string|null}[];
 /** The same product in other colours (one page each); empty unless the database sends a group of 2+ (5 Dec 2026). */
 colours:{slug:string;colour:ColourKey;current:boolean}[];
 /** Today's lower price; was_price_minor only when it was the real price for the past 30 days. */
 sale:{price_minor:number;ends_at:string;was_price_minor:number|null}|null};
const text=(v:unknown,max:number)=>typeof v==="string"?v.trim().slice(0,max):"";
const list=(v:unknown,max:number)=>Array.isArray(v)?v.slice(0,max):[];
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
/** Null when the response is not a released page for exactly this listing and market. */
export const COLOUR_KEYS=["black","white","red","blue","pink","grey","beige","brown","green","gold","silver","purple","navy"] as const;
export type ColourKey=typeof COLOUR_KEYS[number];
/** A colour group: 2-8 known colours, distinct slugs and colours, exactly one marked as this page. Anything else: no choice shown. */
function colourChoices(v:unknown):PublicProductPage["colours"]{
 const rows=list(v,8).filter(record).filter(c=>typeof c["slug"]==="string"&&c["slug"].length>0&&c["slug"].length<=200&&!/[/?#\\]/.test(c["slug"])&&(COLOUR_KEYS as readonly string[]).includes(c["colour"] as string))
  .map(c=>({slug:c["slug"] as string,colour:c["colour"] as ColourKey,current:c["current"]===true}));
 if(rows.length<2||new Set(rows.map(r=>r.slug)).size!==rows.length||new Set(rows.map(r=>r.colour)).size!==rows.length||rows.filter(r=>r.current).length!==1)return [];
 return rows;
}
/**
 * What is in the box. A page whose supplier never listed the contents says the one thing that is certain: the product
 * itself (22 Dec 2026: 39 pages had no such section). A set lists its pieces in its own section instead.
 */
const boxOf=(stated:string[],title:string,pieces:number):string[]=>stated.length||pieces?stated:[text(title,120)];
export function parsePublicProductPage(data:unknown,market:MarketCode,listingId:string):PublicProductPage|null{
 if(!record(data)||data.release!=="public_approved"||data.market!==market||data.listing_id!==listingId||!record(data.page))return null;
 const p=data.page,seo=record(p.seo)?p.seo:{};
 const title=text(p.title,500),description=text(p.description,10000);
 // A page without a description is still a page (25 Dec 2026): with a title, a price and a picture the product page stands
 // whole and can be ordered; the plain page it used to fall back to has no buy box at all.
 if(!title)return null;
 const seen=new Set<string>();
 const images=list(data.images,12).filter(record).filter(i=>isProductMediaId(i.id)&&!seen.has(i.id as string)&&!!seen.add(i.id as string))
  .map(i=>({id:i.id as string,alt:text(i.alt,180)||title}));
 return {listing_id:listingId,category:PUBLIC_CATEGORY_SLUGS.find(c=>c===data.category)??null,
  title,subtitle:text(p.subtitle,200),description,
  bullets:list(p.bullets,6).map(b=>text(b,200)).filter(Boolean),
  benefit_line:text(p.benefit_line,160),in_box:boxOf(list(p.in_box,10).map(b=>text(b,120)).filter(Boolean),title,list(data.bundle,12).length),how_to_use:list(p.how_to_use,5).map(b=>text(b,200)).filter(Boolean),
  specs:list(p.specs,12).filter(record).map(s=>({label:text(s.label,60),value:text(s.value,160)})).filter(s=>s.label&&s.value),
  faq:list(p.faq,5).filter(record).map(f=>({q:text(f.q,160),a:text(f.a,400)})).filter(f=>f.q&&f.a),
  seo:{title:text(seo.title,70),description:text(seo.description,170)},images,
  videos:[...new Set(list(data.videos,3).filter(isProductVideoId))],
  quantity_offers:list(data.quantity_offers,4).filter(record)
   .filter(q=>Number.isInteger(q.quantity)&&(q.quantity as number)>=2&&(q.quantity as number)<=3&&Number.isSafeInteger(q.price_minor)&&(q.price_minor as number)>0)
   .map(q=>({quantity:q.quantity as number,price_minor:q.price_minor as number})),
  // A set's pieces: the Arabic name the brain wrote, or none. A supplier name in English is never shown to her (1 Dec 2026).
  bundle:list(data.bundle,12).filter(record).filter(b=>Number.isInteger(b.quantity)&&(b.quantity as number)>=1&&(b.quantity as number)<=50&&(!!text(b.name,160)||isProductMediaId(b.image)))
   .map(b=>{const name=text(b.name,160),what=text(b.what,200);return {name:name&&!/[A-Za-z]{4,}/.test(name)?name:null,quantity:b.quantity as number,image:isProductMediaId(b.image)?b.image as string:null,
     what:what&&!/[A-Za-z]{4,}/.test(what)?what:null};}),
  colours:colourChoices(data["colours"]),
  sale:record(data.sale)&&minorNumber(data.sale.price_minor)&&futureIso(data.sale.ends_at,Date.now())
   ?{price_minor:data.sale.price_minor,ends_at:data.sale.ends_at,was_price_minor:minorNumber(data.sale.was_price_minor)&&data.sale.was_price_minor>data.sale.price_minor?data.sale.was_price_minor:null}:null};
}
/** The approved page's raw answer, before it is checked against its listing (the server reads it beside the detail). */
export async function readPublicProductPage(origin:string,key:string,market:MarketCode,slug:string,request:typeof fetch=fetch):Promise<unknown>{
 if(typeof slug!=="string"||!slug||slug.length>200||/[/?#\\]/.test(slug))throw Error("Invalid product slug");
 const url=new URL(origin);
 if(url.protocol!=="https:"||url.username||url.password||url.pathname!=="/"||url.search||url.hash||!key)throw Error("Invalid catalog configuration");
 const response=await publicRead(request,url,key,"product",{p_store:market,p_slug:slug},10000);
 if(!response.ok)throw Error("Product page unavailable");
 return response.json();
}
export async function fetchPublicProductPage(origin:string,key:string,market:MarketCode,slug:string,listingId:string,request:typeof fetch=fetch):Promise<PublicProductPage|null>{
 return parsePublicProductPage(await readPublicProductPage(origin,key,market,slug,request),market,listingId);
}
