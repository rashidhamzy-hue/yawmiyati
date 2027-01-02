/**
 * Crawler-facing files served by the Worker: robots.txt, sitemaps, llms.txt
 * and Google product feeds. Content uses the production origin; robots.txt
 * blocks everything unless the request is on the production host AND the
 * one indexing switch is on (indexing-switch.ts, read through indexing.ts).
 *
 * A file that needs the catalogue and could not read it answers 503 (never cached), not a file without products:
 * a search engine or Merchant Center that reads "this store has no products" drops them.
 */
import {storyCopy} from "@/lib/store/story-copy";
import {deliveryCharge} from "@/lib/store/delivery-fees";
import {MARKETS as BRAIN_MARKETS} from "../../../supabase/functions/_shared/brain/markets";
import {metaCopy} from "@/lib/store/meta-copy";
import {standardAssistantCopy} from "@/lib/store/assistant-copy";
import {markets,type MarketCode} from "@/lib/store/markets";
import {marketIdentity} from "@/lib/store/market-identity";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {SEO_EDITORIAL_SLUGS,planCategorySeo} from "@/lib/store/seo-planning";
import {fetchPublicCatalog,type PublicListing} from "@/lib/store/public-catalog";
import {readStoreOffers,type StoreBundle} from "@/lib/store/store-offers";
import {isFeatured} from "@/lib/store/featured";
import {listedSections,sectionCounts} from "@/lib/store/sections";
import {publicBrowserConfig} from "@/lib/store/staging-public-config";
import {isProductMediaId,productFeedPicture,productMediaPath} from "@/lib/store/product-media";
import {shopCopy} from "@/lib/store/shop-copy";
import {GOOGLE_CATEGORY,commerceFacts} from "./commerce-facts";
import {feedId} from "@/lib/analytics/feed-id";
import {PRICE_PROMISE,clip,listOf,setNameFor} from "./page-words";
import {ssrPublicRequest} from "@/lib/store/ssr-public-request";
import {workerSafeFetch} from "./route-head";
import {fetchPolicyFacts,policySentences,type PolicyFacts} from "@/lib/store/policy-facts";
import {
 DEFAULT_MARKET,MARKET_CODES,SHARED_INFO_TOPICS,SITE_ORIGIN,
 marketUrl,minorToDecimal,productSuffix,xmlEscape,
} from "./site";
import {hostMayBeIndexed,robotsDisallowPaths} from "./indexing";
import {storesWith} from "./section-stores";
import {saysSaving} from "@/lib/store/pair-reason";
import {verifiedBrand} from "./verified-brand";
import {BRAND,BRAND_BOTH,brandStore} from "@/lib/brand";
export {robotsHeaderFor} from "./indexing";

export type CatalogReader=(market:MarketCode)=>Promise<PublicListing[]>;

/**
 * How the crawler files read the catalogue inside the Worker: its own copy of the public answers when registered
 * (server.ts), else the database through a fetch the Workers runtime accepts. 13 Dec 2026: these files used the plain
 * `fetch` with the browser's `cache` and `redirect` options, which the runtime refuses (CLAUDE.md), so every sitemap,
 * llms.txt and feed on the live store listed NO product: the failure was caught and read as an empty catalogue.
 */
const SEO_READ_TIMEOUT_MS=8000;
const seoRequest=():typeof fetch=>ssrPublicRequest()??workerSafeFetch(SEO_READ_TIMEOUT_MS);
const defaultCatalog:CatalogReader=market=>{
 const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
 return fetchPublicCatalog(origin,key,market,seoRequest());
};

/**
 * The catalogue (or the store's sets) could not be read. 25 Dec 2026: until now a failed read was caught and read as
 * "no products", so a sitemap or a feed without a single product was served as a good file and cached for an hour.
 * A store that really has no products still answers with an empty list; only a FAILED read throws this.
 */
export class CatalogUnavailable extends Error{
 constructor(readonly market:MarketCode,what:"catalogue"|"sets"|"offers"="catalogue"){super(what+"_unavailable_"+market);this.name="CatalogUnavailable";}
}
/** Released products only. Throws CatalogUnavailable when the read fails. */
async function released(read:CatalogReader,market:MarketCode):Promise<PublicListing[]>{
 let rows:PublicListing[];
 try{rows=await read(market);}catch{throw new CatalogUnavailable(market);}
 return rows.filter(row=>productSuffix(row.slug)!==null);
}

/**
 * Who is welcome by name, each as its maker writes it (read at the makers' pages on 1 Jan 2027; bingbot from Microsoft's known name, its page could
 * not be read). Search engines first, then what fetches pages to answer a person's question in an AI assistant. Crawlers that only collect
 * text to train models are not named: they fall under "*". One group, so every name has the same closed pages.
 */
export const WELCOME_BOTS=[
 "Googlebot","Googlebot-Image","bingbot","Applebot","DuckDuckBot",
 "OAI-SearchBot","ChatGPT-User","Claude-SearchBot","Claude-User","PerplexityBot","Perplexity-User","DuckAssistBot","MistralAI-Index","MistralAI-User",
 "meta-webindexer","Amzn-SearchBot","Amzn-User",
] as const;
export function robotsTxt(host:string):string{
 if(!hostMayBeIndexed(host))return [
  "# "+BRAND.nameLatin+" — not open for indexing on this host.",
  "User-agent: *","Disallow: /","",
 ].join("\n");
 return [
  "# "+BRAND.nameLatin+" — search engines and AI assistants are welcome to read and cite the store.",
  ...WELCOME_BOTS.map(b=>"User-agent: "+b),"User-agent: *","Allow: /",...robotsDisallowPaths().map(p=>"Disallow: "+p),"",
  "Sitemap: "+SITE_ORIGIN+"/sitemap.xml","",
 ].join("\n");
}

/**
 * Sections this store lists, by the store's own rule (sections.ts: 3 or more products). A section the store does not
 * show in its menu is not sent to a search engine either; it comes back by itself when the catalogue fills it.
 */
export function listedSectionSlugs(market:MarketCode,rows:readonly PublicListing[]):string[]{
 const listed=new Set<string>(listedSections(market,sectionCounts(rows)).map(s=>s.slug));
 return SEO_EDITORIAL_SLUGS.filter(slug=>listed.has(slug));
}
/** Pages of one store that every market also has, as path suffixes: home, its listed sections, information. */
export function sharedSuffixes(sections:readonly string[]):string[]{
 return ["",...sections.map(s=>"/c/"+s),...SHARED_INFO_TOPICS.map(t=>"/info/"+t)];
}

/** Same rule as the page head (sharedPageLinks): the store chooser at "/" is x-default for home pages, the default market otherwise. */
function alternates(market:MarketCode,suffix:string):string{
 const stores=storesWith(suffix);
 return !stores.includes(market)?"":stores.map(m=>`<xhtml:link rel="alternate" hreflang="${markets[m].locale}" href="${xmlEscape(marketUrl(m,suffix))}"/>`).join("")+
  `<xhtml:link rel="alternate" hreflang="x-default" href="${xmlEscape(suffix?marketUrl(DEFAULT_MARKET,suffix):SITE_ORIGIN+"/")}"/>`;
}

/** Slugs of the owner-approved sets on sale in a market (the offers page lists them). */
/** A set by its slug, or whole: a whole one is listed only while every product in it is on sale (its page shows nothing otherwise). */
export type SetReader=(market:MarketCode)=>Promise<(string|StoreBundle)[]>;
const SET_SLUG=/^[a-z0-9][a-z0-9_-]{0,139}$/;
const defaultSets:SetReader=async market=>(await readStoreOffers(market,seoRequest())).bundles;
/** The store's live free-delivery amount in minor units, or null while it has none. */
export type FreeFromReader=(market:MarketCode)=>Promise<number|null>;
const defaultFreeFrom:FreeFromReader=async market=>(await readStoreOffers(market,seoRequest())).free_delivery?.threshold_minor??null;
/** The owner-approved sets with their prices, for the feeds: a set's events carry the set's own slug, so it needs its own item. */
export type FeedSetReader=(market:MarketCode)=>Promise<StoreBundle[]>;
const defaultFeedSets:FeedSetReader=async market=>(await readStoreOffers(market,seoRequest())).bundles;
/** Throws CatalogUnavailable when the read fails (a store without sets answers an empty list). */
async function releasedSets(read:SetReader,market:MarketCode,reading:Promise<readonly PublicListing[]>):Promise<string[]>{
 let sets:(string|StoreBundle)[];
 try{sets=await read(market);}catch{throw new CatalogUnavailable(market,"sets");}
 const byId=new Map((await reading).map(r=>[r.listing_id,r]));
 // The same rule as the offers page (StoreOffersPage.tsx, promotedSets): every piece on sale, cheaper than its pieces, built around a promoted product.
 const slugs=sets.flatMap(s=>{
  if(typeof s==="string")return [s];
  const parts=s.items.map(i=>({row:byId.get(i.listing_id),quantity:i.quantity}));
  if(!parts.length||parts.some(p=>!p.row)||!isFeatured(parts[0]!.row!))return [];
  return parts.reduce((n,p)=>n+BigInt(p.row!.price_minor)*BigInt(p.quantity),0n)>BigInt(s.price_minor)?[s.slug]:[];
 });
 return [...new Set(slugs)].filter(slug=>SET_SLUG.test(slug)&&!slug.startsWith("sim-")&&!slug.includes("demo"));
}

export function sitemapIndexXml():string{
 return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`+
  MARKET_CODES.map(m=>`<sitemap><loc>${SITE_ORIGIN}/sitemaps/${m}.xml</loc></sitemap>`).join("")+`</sitemapindex>\n`;
}

/**
 * One sitemap per market: the pages every store has (with hreflang alternates: home, the sections this store lists,
 * information, and the offers page), then what only this store sells: its products and its sets. Sets and the
 * offers page are listed only while the store has a set on sale, so a search engine is never sent to an empty page.
 * The store chooser at "/" rides in the default market's file.
 *
 * lastmod: only a date the database gave (a product's `updated_at`), never the time of the request. A page without
 * such a date carries no lastmod (Google ignores a lastmod it cannot trust, and then distrusts the rest).
 * Throws CatalogUnavailable when the catalogue or the sets cannot be read (the route answers 503).
 */
export async function marketSitemapXml(market:MarketCode,read:CatalogReader=defaultCatalog,readSets:SetReader=defaultSets):Promise<string>{
 const url=(loc:string,extra="")=>`<url><loc>${xmlEscape(loc)}</loc>${extra}</url>`;
 const root=market===DEFAULT_MARKET?[url(SITE_ORIGIN+"/",alternates(market,""))]:[];
 const reading=released(read,market),[rows,sets]=await Promise.all([reading,releasedSets(readSets,market,reading)]);
 const shared=sharedSuffixes(listedSectionSlugs(market,rows)).map(suffix=>url(marketUrl(market,suffix),alternates(market,suffix)));
 const products=rows.map(row=>url(marketUrl(market,productSuffix(row.slug)!),(row.updated_at?`<lastmod>${xmlEscape(row.updated_at)}</lastmod>`:"")+
  // The product's own main picture, the one its page and its structured data show first. A product without one names none.
  (row.image?`<image:image><image:loc>${xmlEscape(SITE_ORIGIN+productMediaPath(row.image))}</image:loc></image:image>`:"")));
 // The offers page exists in every store (its head carries the same alternates: sharedPageLinks); a set is this store's own.
 const offers=sets.length?[url(marketUrl(market,"/offers"),alternates(market,"/offers")),...sets.map(slug=>url(marketUrl(market,"/set/"+slug)))]:[];
 return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">`+
  root.join("")+shared.join("")+products.join("")+offers.join("")+`</urlset>\n`;
}

function displayPrice(row:PublicListing,market:MarketCode){
 return minorToDecimal(row.price_minor,markets[market].minorDigits)+" "+row.currency;
}

/** llms.txt (llmstxt.org): a plain summary AI assistants can read and cite. */
export async function llmsTxt(read:CatalogReader=defaultCatalog):Promise<string>{
 const lines:string[]=[
  "# "+BRAND_BOTH,"",
  "> "+BRAND.descriptionEn(BRAND.nameLatin),"",
  "The store in its own words (Arabic): "+storyCopy().paragraph,"",
  "- How to order: choose a product, write a name, a mobile number of that country and an address. No account. The store calls to confirm the order before it ships. Pay in cash when it arrives.",
  "- Each store delivers inside its own country only.",
  "- Language: Arabic. Every store is written in the same clear standard Arabic; only local facts differ (currency, delivery fee and time, country).",
  "- Payment: cash on delivery only. No card is needed to order.",
  "- Prices shown are the product price; the delivery fee is added once per order and the full total is shown before ordering.","",
 ];
 for(const market of MARKET_CODES){
  const id=marketIdentity[market],copy=customerServiceCopy[market],facts=commerceFacts[market];
  lines.push(`## ${id.name} store (${markets[market].locale}, ${markets[market].currency})`,"",
   `- [Store home](${marketUrl(market)}): ${brandStore(id.name)}`,
   `- [About the store](${marketUrl(market,"/info/about")}): the story of the store, who its AI helper is, how we work and what we never do`,
   `- [Payment, delivery and returns](${marketUrl(market,"/info/shipping-returns")}): ${copy.shippingIntro}`,
   `- Delivery fee: ${copy.shipping}`,
   `- Delivery time: ${copy.delivery}`,
   `- Returns: ${copy.returns}`,
   `- Payment: ${copy.payment}`,
   `- [Store facts (JSON)](${SITE_ORIGIN}/api/store-facts/${market}.json): the same published policies, machine-readable`,
   `- [Offers and sets](${marketUrl(market,"/offers")})`);
  lines.push(`- Delivery fee (machine-readable): ${facts.flatShipping} ${markets[market].currency} per order`);
  const products=await released(read,market);
  for(const slug of listedSectionSlugs(market,products)){
   const page=planCategorySeo(market,slug);
   if(page)lines.push(`- [${shopCopy(market).sectionNames[slug]??slug}](${marketUrl(market,"/c/"+slug)})`);
  }
  if(products.length){
   lines.push("","### Products ("+id.name+")","",products.length>LLMS_PRODUCTS?`The first ${LLMS_PRODUCTS} of ${products.length} products. All of them: ${SITE_ORIGIN}/sitemaps/${market}.xml`:`All ${products.length} products on sale.`,"");
   for(const row of products.slice(0,LLMS_PRODUCTS))lines.push(`- [${row.title.replace(/[[\]]/g,"")}](${marketUrl(market,productSuffix(row.slug)!)}): ${displayPrice(row,market)}`);
  }
  lines.push("");
 }
 lines.push("## Optional","",
  `- [Help: questions and answers](${marketUrl(DEFAULT_MARKET,"/info/help")})`,
  `- [Privacy](${marketUrl(DEFAULT_MARKET,"/info/privacy")})`,
  `- [Terms](${marketUrl(DEFAULT_MARKET,"/info/terms")})`,
  `- [Sitemap](${SITE_ORIGIN}/sitemap.xml)`,"");
 return lines.join("\n");
}

/** How many products of a store the summary file names; it says so, and where the rest are. */
const LLMS_PRODUCTS=200;
/** The four platforms that read a product list. Each has its own word for the same fact (their public rules, read 30 Dec 2026). */
export type FeedPlatform="google"|"snapchat"|"tiktok"|"meta";
/** Products that ran out in the last 7 days (public_feed_absent): they stay in the feeds as out of stock, then leave them. A platform that reads
 *  "gone" forgets what it learned of a product; one that reads "out of stock" only stops showing it. */
export type AbsentReader=(market:MarketCode)=>Promise<PublicListing[]>;
const defaultAbsent:AbsentReader=async market=>{
 const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
 const r=await seoRequest()(new URL("/rest/v1/rpc/public_feed_absent",origin),{method:"POST",headers:{apikey:key,"content-type":"application/json"},body:JSON.stringify({p_store:market})});
 if(!r.ok)throw Error("absent "+r.status);
 return absentRows(await r.json(),market);
};
export const absentRows=(x:unknown,market:MarketCode):PublicListing[]=>(Array.isArray(x)?x as Record<string,unknown>[]:[]).flatMap(r=>typeof r["slug"]==="string"&&productSuffix(r["slug"])&&typeof r["title"]==="string"&&r["title"]&&isProductMediaId(r["image"])&&Number.isSafeInteger(r["price_minor"])&&(r["price_minor"] as number)>0
 ?[{listing_id:String(r["listing_id"]),slug:r["slug"],title:r["title"],price_minor:String(r["price_minor"]),currency:markets[market].currency,image:r["image"],...(typeof r["category"]==="string"?{approved_category_slugs:[r["category"]]}:{})} as PublicListing]:[]);
/** What the product's own page says of it and up to four of its approved pictures, the best for a list first (public_feed_words). */
export type FeedWords=Readonly<Record<string,{t:string;p:string[]}>>;
export type FeedWordsReader=(market:MarketCode)=>Promise<FeedWords>;
const defaultWords:FeedWordsReader=async market=>{
 const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
 const r=await seoRequest()(new URL("/rest/v1/rpc/public_feed_words",origin),{method:"POST",headers:{apikey:key,"content-type":"application/json"},body:JSON.stringify({p_store:market})});
 if(!r.ok)throw Error("words "+r.status);
 return feedWords(await r.json());
};
export const feedWords=(x:unknown):FeedWords=>Object.fromEntries(Object.entries(x&&typeof x==="object"&&!Array.isArray(x)?x as Record<string,{t?:unknown;p?:unknown}>:{}).flatMap(([slug,w])=>productSuffix(slug)&&typeof w?.t==="string"&&Array.isArray(w.p)?[[slug,{t:w.t,p:w.p.filter(isProductMediaId).slice(0,4)}]]:[]));
const OUT_OF_STOCK:Record<FeedPlatform,string>={google:"out_of_stock",meta:"out of stock",tiktok:"out of stock",snapchat:"out of stock"};
const IN_STOCK:Record<FeedPlatform,string>={google:"in_stock",meta:"in stock",tiktok:"in stock",snapchat:"in stock"};
/** Google and Snapchat read our pictures as they are; Meta and TikTok take only JPEG and PNG, and the supplier's files are WebP. */
const feedPicture=(platform:FeedPlatform,id:string)=>SITE_ORIGIN+(platform==="meta"||platform==="tiktok"?productFeedPicture(id):productMediaPath(id));
/** Delivery: Google and Snapchat read fields, Meta and TikTok one line (country, region, service, price; TikTok names the service last). */
function feedShipping(platform:FeedPlatform,country:string,price:string):string{
 if(platform==="meta")return `<g:shipping>${country}:::${price}</g:shipping>`;
 if(platform==="tiktok")return `<g:shipping>${country}:::${price}:</g:shipping>`;
 return `<g:shipping><g:country>${country}</g:country><g:price>${price}</g:price></g:shipping>`;
}
/** A date and time to the minute, as Google and Meta write it. */
const minuteOf=(iso:string)=>new Date(iso).toISOString().slice(0,16)+"+0000";
/** Snapchat counts at most ten kinds in one list and the store has eleven sections: the men's shelf goes with beauty and care there. */
const feedSection=(platform:FeedPlatform,section:string|undefined)=>platform==="snapchat"&&section==="grooming"?"beauty":section;
/** A set's title is cut at a word: a stored one can end in «في» or «مع», and every platform asks for a title that ends. */
const feedTitle=(title:string)=>clip(title.replace(/\s+/g," ").trim(),150);
/** One feed item, or null when the product has no picture of its own yet (a feed never carries a placeholder). */
function feedItem(platform:FeedPlatform,market:MarketCode,row:PublicListing,freeFrom:number|null,out=false,words?:FeedWords[string]):string|null{
 if(!row.image)return null;
 const facts=commerceFacts[market],currency=markets[market].currency,digits=markets[market].minorDigits;
 const url=marketUrl(market,productSuffix(row.slug)!),price=(minor:string)=>`${minorToDecimal(String(minor),digits)} ${currency}`;
 const section=feedSection(platform,row.approved_category_slugs?.[0]),sectionName=section?shopCopy(market).sectionNames[section]:undefined;
 // What an order of this alone pays for delivery: the page's and the cart's own rule (0 with delivery inside the price).
 const fee=deliveryCharge(market,Number(row.price_minor),freeFrom).fee_minor;
 const shipping=feedShipping(platform,facts.countryCode,(fee?minorToDecimal(String(fee),digits):"0")+" "+currency);
 // The feed carries the very figure the product page shows (delivery is never inside it).
 // An owner-approved time-limited price: list price as the price, the offer as sale price, with its real end date.
 // In Saudi Arabia no page says a saving or an old price (pair-reason.ts), so its feeds carry the price alone.
 const sale=row.sale&&saysSaving(market)?`<g:price>${price(row.sale.list_price_minor)}</g:price><g:sale_price>${price(row.price_minor)}</g:sale_price><g:sale_price_effective_date>${minuteOf(new Date().toISOString().slice(0,10)+"T00:00:00Z")}/${minuteOf(row.sale.ends_at)}</g:sale_price_effective_date>`
  :`<g:price>${price(row.price_minor)}</g:price>`;
 // No brand unless the product page confirmed the maker (verified-brand.ts); the store's name is never a brand.
 const brand=verifiedBrand(row);
 const id=xmlEscape(feedId(row.slug)),title=feedTitle(row.title);
 // The page's own short text, cut at a word. Without it, or with a word about a price in it, the name and the kind.
 const text=words&&words.t.length>=30&&!PRICE_PROMISE.test(words.t)&&!/مجان|خصم|تخفيض|سعر|ضمان/.test(words.t)?clip(words.t,500):sectionName?title+". القسم: "+sectionName+".":title;
 // Google reads one field per picture, the others one field with commas.
 const [main=row.image,...rest]=words?.p??[],more=rest.map(id=>xmlEscape(feedPicture(platform,id)));
 const extra=!more.length?"":platform==="google"?more.map(m=>`<g:additional_image_link>${m}</g:additional_image_link>`).join(""):`<g:additional_image_link>${more.join(",")}</g:additional_image_link>`;
 return `<item><g:id>${id}</g:id>${platform==="tiktok"?`<g:sku_id>${id}</g:sku_id>`:""}<title>${xmlEscape(title)}</title>`+
  `<description>${xmlEscape(text)}</description><link>${xmlEscape(url)}</link>`+
  `<g:image_link>${xmlEscape(feedPicture(platform,main))}</g:image_link>`+extra+sale+
  `<g:availability>${(out?OUT_OF_STOCK:IN_STOCK)[platform]}</g:availability><g:condition>new</g:condition>${brand?`<g:brand>${xmlEscape(brand)}</g:brand>`:"<g:identifier_exists>no</g:identifier_exists>"}`+
  (sectionName?`<g:product_type>${xmlEscape(sectionName)}</g:product_type>`:"")+(section&&GOOGLE_CATEGORY[section]?`<g:google_product_category>${GOOGLE_CATEGORY[section]}</g:google_product_category>`:"")+
  (row.kind==="bundle"?`<g:is_bundle>yes</g:is_bundle>`:"")+shipping+`</item>`;
}
/** A set as the offers page sells it: only while every product in it is on sale and it costs less than its parts (StoreOffersPage `resolveSets`). */
function setItem(platform:FeedPlatform,market:MarketCode,set:StoreBundle,rows:readonly PublicListing[],freeFrom:number|null):string|null{
 const parts=set.items.flatMap(i=>{const row=rows.find(r=>r.listing_id===i.listing_id);return row?[{row,quantity:i.quantity}]:[];}),image=parts[0]?.row.image;
 if(!image||parts.length!==set.items.length||!SET_SLUG.test(set.slug)||set.slug.startsWith("sim-")||set.slug.includes("demo")||parts.reduce((s,p)=>s+Number(p.row.price_minor)*p.quantity,0)<=set.price_minor)return null;
 const digits=markets[market].minorDigits,currency=markets[market].currency,money=(minor:number)=>minorToDecimal(String(minor),digits)+" "+currency;
 const fee=deliveryCharge(market,set.price_minor,freeFrom).fee_minor;
 const id=xmlEscape(feedId(set.slug)),section=feedSection(platform,parts[0]!.row.approved_category_slugs?.[0]),sectionName=section?shopCopy(market).sectionNames[section]:undefined;
 // What is in the set, piece by piece: a list must describe the whole of what is sold, and its picture shows the first piece.
 const holds=metaCopy(market).setHolds(listOf(parts.map(p=>p.row.title))),line=set.tagline&&!PRICE_PROMISE.test(set.tagline)?set.tagline.trim()+" "+holds:holds;
 return `<item><g:id>${id}</g:id>${platform==="tiktok"?`<g:sku_id>${id}</g:sku_id>`:""}<title>${xmlEscape(feedTitle(setNameFor(market,set,parts.map(p=>p.row.title),140)))}</title><description>${xmlEscape(line)}</description><link>${xmlEscape(marketUrl(market,"/set/"+set.slug))}</link>`+
  `<g:image_link>${xmlEscape(feedPicture(platform,image))}</g:image_link><g:price>${money(Number(BigInt(set.price_minor)))}</g:price><g:availability>${IN_STOCK[platform]}</g:availability><g:condition>new</g:condition>`+
  `<g:identifier_exists>no</g:identifier_exists><g:is_bundle>yes</g:is_bundle>${sectionName?`<g:product_type>${xmlEscape(sectionName)}</g:product_type>`:""}${section&&GOOGLE_CATEGORY[section]?`<g:google_product_category>${GOOGLE_CATEGORY[section]}</g:google_product_category>`:""}${feedShipping(platform,commerceFacts[market].countryCode,fee?money(fee):"0 "+currency)}</item>`;
}
/**
 * One catalogue file per store, the same products and the same figures for every platform. The public catalogue holds only
 * what is on sale and in stock (a product out of stock leaves it the same night), and an item's id is the product slug:
 * exactly the content id every Pixel and server event sends (`ads-event.ts`), so a platform can match an
 * event to a product. src/test/tracking-feeds.test.ts compares the two.
 */
async function feedXml(platform:FeedPlatform,market:MarketCode,read:CatalogReader,readFree:FreeFromReader,readFeedSets:FeedSetReader,readAbsent:AbsentReader=defaultAbsent,readWords:FeedWordsReader=defaultWords):Promise<string>{
 const id=marketIdentity[market];
 // The store's live free-delivery amount. A failed read is a failed file (503): the feed never states a fee the cart does not charge.
 const failed=()=>{throw new CatalogUnavailable(market,"offers");};
 // The list of what ran out is an extra: when it cannot be read, the feed is as it was before, without them.
 const [rows,freeFrom,sets,absent,words]=await Promise.all([released(read,market),readFree(market).catch(failed),readFeedSets(market).catch(failed),readAbsent(market).catch(()=>[]),readWords(market).catch((): FeedWords=>({}))]);
 const here=new Set(rows.map(r=>r.slug));
 const items=[...rows.map(row=>feedItem(platform,market,row,freeFrom,false,words[row.slug])),...absent.filter(r=>!here.has(r.slug)).map(row=>feedItem(platform,market,row,freeFrom,true,words[row.slug])),...sets.map(set=>setItem(platform,market,set,rows,freeFrom))].filter(Boolean);
 return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>`+
  `<title>${xmlEscape(brandStore(id.name))}</title><link>${marketUrl(market)}</link>`+
  `<description>${xmlEscape(metaCopy(market).feedDescription)}</description>`+items.join("")+`</channel></rss>\n`;
}
/**
 * Google Merchant Center feed for free shopping listings: published, in-stock products with their own picture, the
 * current price in the market's currency, and delivery as the shopper pays it. The id is the slug since 28 Dec 2026 (it was
 * "sa-" + slug): no product had been submitted to Google yet, and one id has to serve the feed and the events.
 */
export async function merchantFeedXml(market:MarketCode,read:CatalogReader=defaultCatalog,readFree:FreeFromReader=defaultFreeFrom,readFeedSets:FeedSetReader=defaultFeedSets):Promise<string>{
 return feedXml("google",market,read,readFree,readFeedSets);
}
/**
 * Meta catalogue feed (one catalogue per market) for dynamic and retargeting ads. The item id is the product slug:
 * exactly the content id the Pixel and the Conversions API send, so Meta can match an event to a catalogue item.
 */
export async function metaFeedXml(market:MarketCode,read:CatalogReader=defaultCatalog,readFree:FreeFromReader=defaultFreeFrom,readFeedSets:FeedSetReader=defaultFeedSets):Promise<string>{
 return feedXml("meta",market,read,readFree,readFeedSets);
}
/** Snapchat and TikTok read the same Google-style file (RSS 2.0 with the g: fields). Each has its own address and its own switch. */
export const snapchatFeedXml=metaFeedXml,tiktokFeedXml=metaFeedXml;
/** The owner's switches for the feeds (Settings → Tracking). server.ts passes them in; without them no feed is served. */
export type FeedSwitches=()=>Promise<{feed_google:boolean;feed_snapchat:boolean;feed_tiktok:boolean}|null>;
const FEED={google:"feed_google",snapchat:"feed_snapchat",tiktok:"feed_tiktok"} as const;

const text=(body:string,type:string,maxAge=3600)=>new Response(body,{headers:{
 "content-type":type+"; charset=utf-8","cache-control":`public, max-age=${maxAge}`,
}});

/** How long a crawler should wait before asking again for a file whose catalogue read failed (the Worker's copy is retried by then). */
const RETRY_AFTER_SECONDS=300;
/** The answer for a crawler file whose catalogue could not be read: a temporary failure that nothing may store. */
function unavailable():Response{
 return new Response("temporarily unavailable\n",{status:503,headers:{
  "content-type":"text/plain; charset=utf-8","cache-control":"no-store","retry-after":String(RETRY_AFTER_SECONDS),
 }});
}

/**
 * Machine-readable store facts for one market: the same published sentences shoppers read (customer-service-copy.ts),
 * nothing more. Read by the shopping assistant's server side and by AI search; never a place for unpublished terms.
 */
/** `policy`: the confirmed customer-facing facts, when the database holds any; a confirmed number that differs from our written sentence replaces it. */
export function storeFacts(market:MarketCode,policy:PolicyFacts|null=null){
 const written=customerServiceCopy[market],id=marketIdentity[market],sentences=policySentences(market,policy),copy={...written,shipping:sentences.shipping,delivery:sentences.delivery,returns:sentences.returns};
 return {market,country:BRAIN_MARKETS[market].countryName,country_ar:id.name,currency:markets[market].currency,minor_digits:markets[market].minorDigits,locale:markets[market].locale,
  dialect:BRAIN_MARKETS[market].dialect,payment:copy.payment,shipping:copy.shipping,delivery:copy.delivery,returns:copy.returns,
  confirmation_call:standardAssistantCopy.callAnswer,tracking:copy.tracking,human:null,
  sections:SEO_EDITORIAL_SLUGS.map(slug=>({slug,name:shopCopy(market).sectionNames[slug]??slug})),
  help:marketUrl(market,"/info/help"),policies:marketUrl(market,"/info/shipping-returns"),
  // The assistant's own words for WhatsApp, from the same market dictionary (the WhatsApp adapter reads them here).
  assistant:(a=>({greeting:a.waGreeting,which_country:a.waWhichCountry,order_ask:a.waOrderAsk,order_not_found:a.waOrderNotFound,
   status:{placed:a.waStatusPlaced,confirmed:a.waStatusConfirmed,shipped:a.waStatusShipped,delivered:a.waStatusDelivered,closed:a.waStatusClosed},
   confirm_done:a.waConfirmDone,confirm_unknown:a.waConfirmUnknown,handover:a.waHandover,human_word:a.waHumanWord,confirm_word:a.waConfirmWord,text_only:a.waTextOnly,
   dont_know:a.dontKnow,nothing_fits:a.nothingFits,found:a.found(2),sections_lead:a.sectionsLead,health:a.healthAnswer}))(standardAssistantCopy)};
}
/** Returns a response for crawler files, or null for every other path. A failed catalogue read answers 503, never a file without products. */
export async function handleSeoRequest(request:Request,read:CatalogReader=defaultCatalog,readSets:SetReader=defaultSets,readFree:FreeFromReader=defaultFreeFrom,readSwitches:FeedSwitches=async()=>null,readFeedSets:FeedSetReader=defaultFeedSets):Promise<Response|null>{
 try{return await seoResponse(request,read,readSets,readFree,readSwitches,readFeedSets);}
 catch(error){if(error instanceof CatalogUnavailable)return unavailable();throw error;}
}
async function seoResponse(request:Request,read:CatalogReader,readSets:SetReader,readFree:FreeFromReader,readSwitches:FeedSwitches,readFeedSets:FeedSetReader):Promise<Response|null>{
 if(request.method!=="GET"&&request.method!=="HEAD")return null;
 const url=new URL(request.url),path=url.pathname;
 if(path==="/robots.txt")return text(robotsTxt(url.hostname),"text/plain");
 if(path==="/sitemap.xml")return text(sitemapIndexXml(),"application/xml");
 if(path==="/llms.txt")return text(await llmsTxt(read),"text/plain");
 const facts=/^\/api\/store-facts\/(sa|ae|om|eg|iq)\.json$/.exec(path);
 if(facts){
  const m=facts[1] as MarketCode;
  let policy:PolicyFacts|null=null;
  try{const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);policy=await fetchPolicyFacts(origin,key,m,seoRequest());}catch{policy=null;}
  return text(JSON.stringify(storeFacts(m,policy)),"application/json");
 }
 const sitemap=/^\/sitemaps\/(sa|ae|om|eg|iq)\.xml$/.exec(path);
 if(sitemap)return text(await marketSitemapXml(sitemap[1] as MarketCode,read,readSets),"application/xml");
 const feed=/^\/feeds\/(google|snapchat|tiktok)-(sa|ae|om|eg|iq)\.xml$/.exec(path);
 if(feed){
  const on=await readSwitches().catch(()=>null);
  // Not known is "try again", never "this feed does not exist": a platform drops a catalogue whose feed is gone.
  if(!on)return unavailable();
  if(!on[FEED[feed[1] as keyof typeof FEED]])return new Response("this feed is switched off\n",{status:404,headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});
  return text(await feedXml(feed[1] as FeedPlatform,feed[2] as MarketCode,read,readFree,readFeedSets),"application/xml");
 }
 const meta=/^\/feeds\/meta-(sa|ae|om|eg|iq)\.xml$/.exec(path);
 if(meta)return text(await metaFeedXml(meta[1] as MarketCode,read,readFree,readFeedSets),"application/xml");
 return null;
}
