/** Route head helpers shared by the five market storefronts. */
import {notFound,redirect} from "@tanstack/react-router";
import type {MarketCode} from "@/lib/store/markets";
import {fetchPublicCatalog,fetchPublicDetail,parsePublicProductPage,readPublicProductPage,type PublicDetail,type PublicProductPage} from "@/lib/store/public-catalog";
import {readStoreOffers} from "@/lib/store/store-offers";
import {productMediaPath,productVideoPath} from "@/lib/store/product-media";
import {shopCopy} from "@/lib/store/shop-copy";
import {publicBrowserConfig} from "@/lib/store/staging-public-config";
import {productPageMetadata} from "@/lib/store/store-page-metadata";
import {NOINDEX,publicRobots} from "./indexing";
import {productDescriptionFor,productTitleFor,setDescriptionFor,setNameFor} from "./page-words";
import {shareMeta} from "./share-meta";
import {metaCopy,setTitleFor} from "@/lib/store/meta-copy";
import type {PageSeed} from "@/lib/store/page-seed";
import {sayOnce} from "@/lib/store/say-once";
import {oneStepOn} from "@/lib/store/one-step-order";
import {takesOrders} from "@/lib/store/takes-orders";
import {ssrCatalogReader,ssrPublicRequest} from "@/lib/store/ssr-public-request";
import {isUnavailable,readProductStatus,type ProductStatus,type UnavailableProduct} from "@/lib/store/product-status";
import {SHARED_INFO_TOPICS,SITE_ORIGIN,canonicalLink,marketUrl,productSuffix,sharedPageLinks} from "./site";
import {breadcrumbNode,faqNode,graph,outOfStockNode,productNode,serializeJsonLd,videoNode} from "./structured-data";

export function infoLinks(market:MarketCode,topic:string){
 return (SHARED_INFO_TOPICS as readonly string[]).includes(topic)?sharedPageLinks(market,"/info/"+topic):[];
}

const SSR_CATALOG_TIMEOUT_MS=1500;

/**
 * fetch for code that runs inside the Cloudflare Workers runtime: drops the `cache` and `redirect` options, which the
 * runtime refuses (CLAUDE.md, session 7) and which the shared public reads pass for browsers. 3 Dec 2026: because of
 * them this loader failed on every request since it was written, so product pages were never rendered on the server
 * (no title, no Product JSON-LD, the picture not in the first HTML: Lighthouse LCP 5 s).
 */
export function workerSafeFetch(timeoutMs:number,base:typeof fetch=fetch):typeof fetch{
 return (input,init)=>{
  const {cache:_cache,redirect:_redirect,signal:_signal,...rest}=init??{};
  return base(input,{...rest,signal:AbortSignal.timeout(timeoutMs)});
 };
}

/**
 * Server-side read of one released listing so the first HTML a crawler sees
 * carries the real title, canonical URL and Product JSON-LD. Client-side
 * navigations skip it (the page component loads its own data).
 */
/** `free_from`: the store's live free-delivery amount, so the page's structured data states the fee an order of it pays.
 *  `takes_orders`: only where the one-step order is switched on, whether the store takes orders now (takes-orders.ts). */
export type ProductSeo=PublicDetail&{page?:PublicProductPage|null;free_from?:number|null;takes_orders?:boolean};
/** A product on sale, or one that is not available now and keeps its page (product-status.ts). */
export type ProductLoaded=ProductSeo|UnavailableProduct;
/** What the store knows about a product address the catalogue does not have: the Worker asks the same to answer 410 (server.ts). */
export async function missingProduct(market:MarketCode,slug:string):Promise<ProductStatus>{
 const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
 return origin&&key?readProductStatus(origin,key,market,slug,ssrPublicRequest()??workerSafeFetch(SSR_CATALOG_TIMEOUT_MS)):{state:"unknown"};
}
export async function loadProductSeo(market:MarketCode,slug:string):Promise<ProductLoaded|null>{
 if(typeof window!=="undefined")return null;
 // No product address looks like this (capitals, Arabic, symbols): a real 404, without asking the database.
 if(!/^[a-z0-9][a-z0-9_-]{0,139}$/.test(slug))throw notFound();
 // Names kept for the offline previews (preview-…, sim-…, …demo…) are never read from the database: the page decides.
 // The same for a build that shows offer fixtures only (CI's offer journey): its products are not in the database.
 if(slug.startsWith("preview-")||!productSuffix(slug)||import.meta.env["VITE_YAWMIYATI_OFFER_FIXTURES"]==="true")return null;
 const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
 // The Worker's own copy when it is registered (memory, edge cache, last good copy); else the database with a time limit.
 const request=ssrPublicRequest()??workerSafeFetch(SSR_CATALOG_TIMEOUT_MS);
 let moved:string|null=null,gone=false;
 try{
  // Both answers at once: the page is checked against the detail's listing once both are in.
  const pageRead=readPublicProductPage(origin,key,market,slug,request).catch(()=>null),freeRead=readStoreOffers(market,request).then(o=>o.free_delivery?.threshold_minor??null).catch(()=>null),takes=oneStepOn(market)?takesOrders(market):null;
  const detail=await fetchPublicDetail(origin,key,market,slug,request);
  // The database answered, and the store has no such product: a real 404 (13 Dec 2026: this was a 200 with an empty page).
  // A read that FAILED is different: it stays null below, and the page loads the product in the browser.
  if(!detail){gone=true;throw Error("gone");}
  if(detail.movedFrom){moved=detail.slug;throw Error("moved");}
  // The approved page adds the SEO title/description and pictures; a failure keeps the plain detail.
  const raw=await pageRead;
  const page=raw===null?null:parsePublicProductPage(raw,market,detail.listing_id);
  // The detail read carries no sections; the approved page names its section, which the breadcrumb and the
  // "you may also like" picks need on the first paint.
  const sections=detail.approved_category_slugs??(page?.category?[page.category]:undefined);
  return {...detail,...(sections?{approved_category_slugs:sections}:{}),page,free_from:await freeRead,...(takes?{takes_orders:await takes}:{})};
 }
 catch{if(!gone&&moved===null)return null;}
 if(gone){
  // Not in the catalogue: for now, moved, gone for good, or never here (27 Dec 2026).
  const status=await missingProduct(market,slug);
  if(status.state==="unavailable"||status.state==="gone"){
   const rows=await (ssrCatalogReader()?.(market)??fetchPublicCatalog(origin,key,market,request)).catch(()=>[]);
   // Loaded only here: the browser never picks these, and the product page's own code stays as small as it was.
   const {similarInStock}=await import("@/lib/store/similar-in-stock");
   // Gone for good: products to choose instead, and nothing of the old page. The Worker turns this 404 into 410 (server.ts).
   if(status.state==="gone")throw notFound({data:{gone:true,...similarInStock({listing_id:"",title:status.title??"",category:status.category as PublicProductPage["category"]},slug,rows,market)}});
   return {unavailable:true,slug,page:status.page,...similarInStock(status.page,slug,rows,market)};
  }
  if(status.state!=="moved")throw notFound();
  moved=status.to;
 }
 // One product, one card: the old link of a pack folded into a card moves there for good (search engines follow 301).
 throw redirect({to:`/${market}/p/$slug` as "/sa/p/$slug",params:{slug:moved!},statusCode:301});
}

export function productHead(market:MarketCode,loaded:ProductLoaded|PublicDetail|null|undefined){
 if(isUnavailable(loaded))return unavailableHead(market,loaded);
 const {page,free_from,...rest}=(loaded??{}) as ProductSeo;
 const detail=loaded?rest as PublicDetail:null;
 const base=productPageMetadata(market,detail);
 // One pattern for every product, whatever its stored search text ends with (page-words.ts).
 const m=detail?{...base,title:productTitleFor(market,page?.seo.title,detail.title),description:productDescriptionFor(market,page?.seo.description,page?.subtitle?detail.title+": "+page.subtitle:detail.title)}:base;
 const image=page?.images[0]?{url:SITE_ORIGIN+productMediaPath(page.images[0].id),alt:page.images[0].alt}:null;
 const suffix=detail?productSuffix(detail.slug):null;
 // Every verified gallery picture goes into the Product's `image` (10 Dec 2026: only the first was listed).
 const gallery=(page?.images??[]).map(i=>({url:SITE_ORIGIN+productMediaPath(i.id)}));
 // Today's lower price is on the page itself, not in the detail read: the structured data says the price the page, the lists and
 // the product feeds say (28 Dec 2026: it still said the normal price; found by scripts/one-change-sim.ts).
 const cut=detail&&page?.sale&&page.sale.price_minor<Number(detail.price_minor)?page.sale:null;
 const priced=detail&&cut?{...detail,price_minor:String(cut.price_minor),sale:{list_price_minor:detail.price_minor,ends_at:cut.ends_at}}:detail;
 const product=priced&&suffix?productNode(market,priced,gallery.length?gallery:image,free_from??null):null;
 const url=suffix?marketUrl(market,suffix):"";
 // Home > section > product when the approved page names a section; plus the page's own FAQ and first video.
 const section=page?.category?shopCopy(market).sectionNames[page.category]:undefined;
 const trail=detail&&suffix?[...(section?[{name:section,suffix:"/c/"+page!.category}]:[]),{name:detail.title,suffix}]:[];
 // Only the questions the page shows (say-once.ts drops one whose answer the page already says).
 const faq=page&&url?faqNode(url,sayOnce(page).faq):null;
 const video=page?.videos[0]&&image&&url?videoNode(url,detail!.title,m.description,SITE_ORIGIN+productVideoPath(page.videos[0]),image.url):null;
 return {
  links:suffix?canonicalLink(market,suffix):[],
  scripts:product&&suffix?[{type:"application/ld+json",children:serializeJsonLd(graph(product,breadcrumbNode(market,trail),faq,video))}]:[],
  meta:[{title:m.title},{name:"description",content:m.description},{name:"robots",content:detail&&suffix?m.robots:NOINDEX},
   ...(page?[{property:"og:type",content:"product"},{property:"og:title",content:m.title},{property:"og:description",content:m.description},
    ...(url?[{property:"og:url",content:url}]:[]),{name:"twitter:card",content:"summary_large_image"},{name:"twitter:title",content:m.title},{name:"twitter:description",content:m.description}]:[]),
   ...(image?[{property:"og:image",content:image.url},{property:"og:image:alt",content:image.alt},{name:"twitter:image",content:image.url}]:[])],
 };
}

/** The head of a product that is not available now: its own address, title and pictures, OutOfStock, and no price anywhere. */
function unavailableHead(market:MarketCode,{slug,page}:UnavailableProduct){
 const suffix=productSuffix(slug)??"/p/"+slug,url=marketUrl(market,suffix);
 const title=productTitleFor(market,page.seo.title,page.title),description=productDescriptionFor(market,page.seo.description,page.title);
 const images=page.images.map(i=>({url:SITE_ORIGIN+productMediaPath(i.id),alt:i.alt})),section=page.category?shopCopy(market).sectionNames[page.category]:undefined;
 const trail=[...(section?[{name:section,suffix:"/c/"+page.category}]:[]),{name:page.title,suffix}];
 return {
  links:canonicalLink(market,suffix),
  scripts:[{type:"application/ld+json",children:serializeJsonLd(graph(outOfStockNode(market,slug,page.title,page.description,images.map(i=>i.url)),breadcrumbNode(market,trail),faqNode(url,sayOnce(page).faq)))}],
  meta:[{title},{name:"description",content:description},{name:"robots",content:publicRobots()},{property:"og:type",content:"product"},{property:"og:title",content:title},{property:"og:description",content:description},{property:"og:url",content:url},
   ...(images[0]?[{property:"og:image",content:images[0].url},{property:"og:image:alt",content:images[0].alt},{name:"twitter:card",content:"summary_large_image"},{name:"twitter:image",content:images[0].url}]:[])],
 };
}

/** The head of a set's page: its own name, what is in it, its own address and picture (30 Dec 2026: it had a title and nothing else). */
export function setHead(market:MarketCode,slug:string,seed:PageSeed|null|undefined){
 const suffix="/set/"+slug,known=/^[a-z0-9][a-z0-9_-]{0,139}$/.test(slug),set=seed?.offers?.bundles.find(b=>b.slug===slug);
 const parts=set?set.items.flatMap(i=>{const r=seed?.rows?.find(x=>x.listing_id===i.listing_id);return r?[r]:[];}):[];
 const picture=parts.find(p=>p.image)?.image,title=set&&parts.length===set.items.length?metaCopy(market).setNamed(setNameFor(market,set,parts.map(p=>p.title))):setTitleFor(market,slug,seed),description=set?setDescriptionFor(market,set,parts.map(p=>p.title)):title;
 const url=picture?SITE_ORIGIN+productMediaPath(picture):null;
 return {links:known?canonicalLink(market,suffix):[],
  meta:shareMeta(market,{title,description,...(set&&parts.length===set.items.length?{}:{robots:NOINDEX})},suffix).map(t=>url&&"content" in t&&(("property" in t&&t.property==="og:image")||("name" in t&&t.name==="twitter:image"))?{...t,content:url}:t)};
}
