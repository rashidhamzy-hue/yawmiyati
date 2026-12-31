/**
 * schema.org JSON-LD built only from verified data: store identity, published
 * commerce facts and release-gated public catalog listings. No ratings,
 * reviews, brands, "was" prices or stock counts are ever invented.
 */
import {deliveredOn,listingShown,shownMinor} from "@/lib/store/delivered-prices";
import {deliveryCharge} from "@/lib/store/delivery-fees";
import {verifiedBrand} from "./verified-brand";
import {markets,type MarketCode} from "@/lib/store/markets";
import {marketIdentity} from "@/lib/store/market-identity";
import type {PublicDetail,PublicListing} from "@/lib/store/public-catalog";
import {commerceFacts} from "./commerce-facts";
import {SITE_ORIGIN,marketUrl,minorToDecimal,productSuffix} from "./site";
import {BRAND,brandSameAs,brandStore} from "@/lib/brand";

export const ORG_ID=SITE_ORIGIN+"/#organization";
const websiteId=(market:MarketCode)=>marketUrl(market)+"#website";

export function organizationNode(){
 const sameAs=brandSameAs();
 return {"@type":"Organization","@id":ORG_ID,name:BRAND.nameAr,alternateName:BRAND.nameLatin,url:SITE_ORIGIN+"/",...(BRAND.contact?{email:BRAND.contact}:{}),...(sameAs.length?{sameAs}:{})};
}

export function websiteNode(market:MarketCode){
 return {"@type":"WebSite","@id":websiteId(market),url:marketUrl(market),
  name:brandStore(marketIdentity[market].name),inLanguage:markets[market].locale,
  publisher:{"@id":ORG_ID},
  potentialAction:{"@type":"SearchAction",
   target:{"@type":"EntryPoint",urlTemplate:marketUrl(market,"/search")+"?q={search_term_string}"},
   "query-input":"required name=search_term_string"}};
}

export function breadcrumbNode(market:MarketCode,trail:readonly {name:string;suffix:string}[]){
 return {"@type":"BreadcrumbList",itemListElement:[
  {"@type":"ListItem",position:1,name:brandStore(marketIdentity[market].name),item:marketUrl(market)},
  ...trail.map((step,i)=>({"@type":"ListItem",position:i+2,name:step.name,item:marketUrl(market,step.suffix)})),
 ]};
}

/**
 * What an order of this alone pays for delivery: the store's one fee, or 0 from the store's free-delivery amount up or
 * where the price already includes it (the cart's own rule, pricing/offer-rules.ts). `threshold`: the live amount. No
 * handling time is stated, because nobody has confirmed one.
 */
function shippingDetails(market:MarketCode,minor:number,threshold:number|null){
 const f=commerceFacts[market],currency=markets[market].currency;
 const rate={value:deliveredOn(market)?"0":minorToDecimal(String(deliveryCharge(market,minor,threshold).fee_minor),markets[market].minorDigits)};
 return {"@type":"OfferShippingDetails",
  shippingRate:{"@type":"MonetaryAmount",...rate,currency},
  shippingDestination:{"@type":"DefinedRegion",addressCountry:f.countryCode},
  ...(f.deliveryDays?{deliveryTime:{"@type":"ShippingDeliveryTime",
   transitTime:{"@type":"QuantitativeValue",minValue:f.deliveryDays.min,maxValue:f.deliveryDays.max,unitCode:"DAY"}}}:{})};
}

// A window for a defective or different product only (Oman, Egypt, Iraq) is not stated here: the schema's finite return
// window means "returns accepted", which would promise more than the store does. The pages say it in words.
function returnPolicy(market:MarketCode){
 const f=commerceFacts[market];
 if(f.returnDays===null)return undefined;
 return {"@type":"MerchantReturnPolicy",applicableCountry:f.countryCode,
  returnPolicyCategory:"https://schema.org/MerchantReturnFiniteReturnWindow",
  merchantReturnDays:f.returnDays};
}

export type ProductImage={url:string};

/** Product + Offer for one released listing, or null if it is not publishable. */
/** `image`: the product's verified gallery, first picture first (one picture or a list); only https addresses are published. */
export function productNode(market:MarketCode,listing:PublicListing|PublicDetail,image?:ProductImage|readonly ProductImage[]|null,threshold:number|null=null){
 const gallery=[...new Set((Array.isArray(image)?image:image?[image as ProductImage]:[]).map(i=>i.url).filter(u=>u?.startsWith("https://")))];
 const suffix=productSuffix(listing.slug);
 if(!suffix||listing.currency!==markets[market].currency)return null;
 const url=marketUrl(market,suffix);
 const description="description" in listing&&listing.description.trim()?listing.description.replace(/\s+/g," ").trim().slice(0,5000):undefined;
 const shipping=shippingDetails(market,Number(listing.price_minor),threshold),returns=returnPolicy(market);
 // A brand only when the product page confirmed the maker (verified-brand.ts); never the store's own name.
 const brand=verifiedBrand(listing);
 return {"@type":"Product","@id":url+"#product",name:listing.title.trim(),url,sku:listing.slug,
  ...(brand?{brand:{"@type":"Brand",name:brand}}:{}),
  ...(description?{description}:{}),
  ...(gallery.length?{image:gallery}:{}),
  offers:{"@type":"Offer",url,priceCurrency:listing.currency,
   price:minorToDecimal(String(listingShown(listing)),markets[market].minorDigits),
   // An owner-approved time-limited price carries its real end date (never invented).
   ...("sale" in listing&&listing.sale?{priceValidUntil:listing.sale.ends_at.slice(0,10)}:{}),
   availability:"https://schema.org/InStock",itemCondition:"https://schema.org/NewCondition",
   acceptedPaymentMethod:{"@type":"PaymentMethod",name:"Cash on delivery"},
   seller:{"@id":ORG_ID},
   shippingDetails:shipping,
   ...(returns?{hasMerchantReturnPolicy:returns}:{})}};
}

/** A product that is not available now: the same Product under the same address, OutOfStock, and no price, delivery or returns promise. */
export function outOfStockNode(market:MarketCode,slug:string,title:string,description:string,images:readonly string[]){
 const suffix=productSuffix(slug);if(!suffix)return null;
 const url=marketUrl(market,suffix),text=description.replace(/\s+/g," ").trim().slice(0,5000);
 return {"@type":"Product","@id":url+"#product",name:title.trim(),url,sku:slug,...(text?{description:text}:{}),...(images.length?{image:images}:{}),
  offers:{"@type":"Offer",url,availability:"https://schema.org/OutOfStock",itemCondition:"https://schema.org/NewCondition",seller:{"@id":ORG_ID}}};
}

/**
 * One of our own sets (2-4 published products sold together): a Product whose single Offer lists what it includes.
 * Built only from the approved set and the released listings of its pieces.
 */
export function bundleNode(market:MarketCode,set:{slug:string;title:string;price_minor:number;tagline?:string},pieces:readonly {title:string;slug:string;quantity:number;image?:string|null}[],threshold:number|null=null){
 if(!/^[a-z0-9][a-z0-9-]{2,119}$/.test(set.slug)||pieces.length<2)return null;
 const url=marketUrl(market,"/set/"+set.slug),shipping=shippingDetails(market,set.price_minor,threshold),returns=returnPolicy(market);
 const images=pieces.map(p=>p.image).filter((i):i is string=>typeof i==="string"&&i.startsWith("https://"));
 return {"@type":"Product","@id":url+"#set",name:set.title.trim(),url,sku:set.slug,...(set.tagline?{description:set.tagline}:{}),...(images.length?{image:images}:{}),
  offers:{"@type":"Offer",url,priceCurrency:markets[market].currency,price:minorToDecimal(String(shownMinor(market,set.price_minor)),markets[market].minorDigits),
   availability:"https://schema.org/InStock",itemCondition:"https://schema.org/NewCondition",acceptedPaymentMethod:{"@type":"PaymentMethod",name:"Cash on delivery"},seller:{"@id":ORG_ID},
   includesObject:pieces.map(p=>({"@type":"TypeAndQuantityNode",amountOfThisGood:p.quantity,typeOfGood:{"@type":"Product",name:p.title.trim(),...(productSuffix(p.slug)?{url:marketUrl(market,productSuffix(p.slug)!)}:{})}})),
   shippingDetails:shipping,...(returns?{hasMerchantReturnPolicy:returns}:{})}};
}
/** FAQPage from the approved page's own questions: answer-style copy a search engine or an AI assistant can quote. */
export function faqNode(url:string,faq:readonly {q:string;a:string}[],most=5){
 const items=faq.filter(f=>f.q.trim()&&f.a.trim()).slice(0,most);
 if(items.length<2)return null;
 return {"@type":"FAQPage","@id":url+"#faq",mainEntity:items.map(f=>({"@type":"Question",name:f.q.trim(),acceptedAnswer:{"@type":"Answer",text:f.a.trim()}}))};
}

/** VideoObject for a product video served from our own media path. No duration or upload date is invented. */
export function videoNode(url:string,name:string,description:string,contentUrl:string,thumbnailUrl:string|null){
 if(!contentUrl.startsWith("https://")||!thumbnailUrl?.startsWith("https://"))return null;
 return {"@type":"VideoObject","@id":url+"#video",name,description:description.slice(0,300),contentUrl,thumbnailUrl:[thumbnailUrl]};
}

export function graph(...nodes:(object|null|undefined)[]){
 return {"@context":"https://schema.org","@graph":nodes.filter(Boolean)};
}

/** Safe for an inline <script type="application/ld+json">. */
export function serializeJsonLd(value:unknown):string{
 return JSON.stringify(value).replace(/</g,"\\u003c").replace(/>/g,"\\u003e").replace(/&/g,"\\u0026");
}

/**
 * ItemList for a page that lists products (a section page): the products of the page shown, in the order shown, each
 * with its position in the whole list, its own address and its name. `first` is the position of the first one (17 on
 * page 2). No price, picture or stock is repeated here: the product's own page states them. Null when nothing is listed.
 */
export function itemListNode(market:MarketCode,suffix:string,rows:readonly Pick<PublicListing,"slug"|"title">[],first=1){
 const url=marketUrl(market,suffix);
 const items=rows.flatMap((row,i)=>{const s=productSuffix(row.slug),name=row.title.trim();
  return s&&name?[{"@type":"ListItem",position:first+i,url:marketUrl(market,s),name}]:[];});
 if(!items.length)return null;
 return {"@type":"ItemList","@id":url+"#products",url,numberOfItems:items.length,itemListElement:items};
}
/** The breadcrumb alone, for a page whose head has nothing else to say. The names are the ones the page's own path shows. */
export const crumbScript=(market:MarketCode,trail:readonly {name:string;suffix:string}[])=>[{type:"application/ld+json",children:serializeJsonLd({"@context":"https://schema.org",...breadcrumbNode(market,trail)})}];
