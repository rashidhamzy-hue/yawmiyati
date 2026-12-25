/**
 * Meta (Facebook/Instagram) events for ads, sent twice with ONE shared event id so Meta counts each once:
 * from the browser (Pixel) and from our server (Conversions API, /api/meta-events).
 * - Nothing loads and nothing is sent unless the ads switch is on (`ads-switch.ts`), the store has a Pixel ID
 *   (`meta-settings.ts`) AND the visitor accepted the consent prompt. Any one missing: silent, no script, no cookie.
 * - content_ids are product slugs: the same ids as the per-market catalogue feed (/feeds/meta-<market>.xml), so
 *   dynamic and retargeting ads can show the exact product.
 * - value is the price the shopper was shown, in the store's currency. Never a supplier cost or a profit.
 * - A Purchase's id comes from the order number, so a reload or a second tab cannot count an order twice.
 * The brain never spends: this only measures. Campaigns and budgets stay with the owner in Ads Manager.
 */
import {markets,type MarketCode} from "@/lib/store/markets";
import {ADS_HASHED_CONTACT,ADS_LIVE} from "./ads-switch";
import {pixelIdFor,pixelIdsFromBuild,validPixelId,type PixelIds} from "./meta-settings";

export type MetaEventName="PageView"|"ViewContent"|"AddToCart"|"InitiateCheckout"|"Purchase";
export type MetaEvent={name:MetaEventName;event_id:string;market:MarketCode;params:{content_ids?:string[];content_type?:"product";value?:number;currency?:string;num_items?:number;order_id?:string}};
/** InitiateCheckout is the order screen opened with products in it (`checkout_viewed`), not the first keystroke in its form. */
const MAP:Record<string,MetaEventName>={"$pageview":"PageView",product_viewed:"ViewContent",add_to_cart:"AddToCart",checkout_viewed:"InitiateCheckout",order_submitted:"Purchase"};
const SLUG=/^[a-z0-9][a-z0-9-]{1,159}$/;
export const ORDER_NUMBER=/^(?:SA|AE|OM|EG|IQ)-\d{7}$/;
const isMarket=(v:unknown):v is MarketCode=>typeof v==="string"&&Object.hasOwn(markets,v);

/** The one id of an order's Purchase, wherever it is sent from: browser, server, and the later delivery events' order id. */
export const purchaseEventId=(orderNumber:string)=>"purchase."+orderNumber;
/** Minor units → the amount Meta expects (major units), exact for every store's currency (2 or 3 minor digits). */
export function metaValue(market:MarketCode,minor:number):number{
 const digits=markets[market].minorDigits;
 return Number((minor/10**digits).toFixed(digits));
}

/** Our analytics event → the Meta standard event, or null when it has no Meta equivalent or lacks what Meta needs. */
type EventProps={market?:unknown;slug?:unknown;slugs?:unknown;value_minor?:unknown;quantity?:unknown;order_number?:unknown};
export function metaEventFor(event:string,input:Record<string,unknown>,eventId:string):MetaEvent|null{
 const props:EventProps=input,name=MAP[event],market=props.market;
 if(!name||!isMarket(market))return null;
 const slugs=(Array.isArray(props.slugs)?props.slugs:[props.slug]).filter((s):s is string=>typeof s==="string"&&SLUG.test(s)).slice(0,20);
 const minor=typeof props.value_minor==="string"&&/^\d{1,15}$/.test(props.value_minor)?Number(props.value_minor):typeof props.value_minor==="number"&&Number.isSafeInteger(props.value_minor)&&props.value_minor>=0?props.value_minor:null;
 const params:MetaEvent["params"]={};
 if(slugs.length){params.content_ids=slugs;params.content_type="product";}
 if(minor!==null&&name!=="PageView"){params.value=metaValue(market,minor);params.currency=markets[market].currency;}
 if(typeof props.quantity==="number"&&Number.isInteger(props.quantity)&&props.quantity>0&&name!=="PageView")params.num_items=props.quantity;
 if(name!=="PageView"&&!params.content_ids)return null; // a product event without a product id is useless to the catalogue
 if(name==="Purchase"){
  // No order number, or one of another store: not a purchase we can name, so it is not sent.
  if(typeof props.order_number!=="string"||!ORDER_NUMBER.test(props.order_number)||!props.order_number.startsWith(market.toUpperCase()+"-")||params.value===undefined)return null;
  params.order_id=props.order_number;
  return {name,event_id:purchaseEventId(props.order_number),market,params};
 }
 return {name,event_id:eventId,market,params};
}

/** Kept for callers and tests: is this a well-formed Pixel ID? */
export const pixelConfigured=validPixelId;

type Fbq=((...args:unknown[])=>void)&{queue?:unknown[];loaded?:boolean;callMethod?:(...a:unknown[])=>void;push?:unknown;version?:string};
const started=new Set<string>();
/** Loads the Pixel once (after consent) and returns fbq, with this store's Pixel started. */
function pixel(id:string):Fbq{
 const w=window as unknown as {fbq?:Fbq;_fbq?:Fbq};
 if(!w.fbq){
  const f:Fbq=function(...args:unknown[]){f.callMethod?f.callMethod(...args):f.queue!.push(args);} as Fbq;
  f.queue=[];f.loaded=true;f.version="2.0";f.push=f;w.fbq=f;w._fbq=f;started.clear();
  const s=document.createElement("script");s.async=true;s.src="https://connect.facebook.net/en_US/fbevents.js";document.head.appendChild(s);
 }
 if(!started.has(id)){started.add(id);w.fbq!("init",id);}
 return w.fbq!;
}

// One InitiateCheckout per opening of the order screen (the page reports itself again when a total changes), and one
// Purchase per order in this browser: Meta also drops a repeated id, this keeps the repeat from leaving at all.
const once=new Set<string>();
const SENT_KEY="yawmiyati.meta.sent";
function alreadySent(e:MetaEvent):boolean{
 if(e.name==="InitiateCheckout"){const k="checkout "+window.location.pathname;if(once.has(k))return true;once.add(k);return false;}
 if(e.name!=="Purchase")return false;
 if(once.has(e.event_id))return true;
 once.add(e.event_id);
 try{
  const list:unknown=JSON.parse(window.localStorage.getItem(SENT_KEY)??"[]"),ids=Array.isArray(list)?list.filter((s):s is string=>typeof s==="string"):[];
  if(ids.includes(e.event_id))return true;
  window.localStorage.setItem(SENT_KEY,JSON.stringify([...ids,e.event_id].slice(-20)));
 }catch{/* private mode: the in-memory set and Meta's own de-duplication still hold */}
 return false;
}
/** Another page was opened: the next opening of the order screen counts again. */
function leftCheckout(){const here="checkout "+window.location.pathname;for(const k of once)if(k.startsWith("checkout ")&&k!==here)once.delete(k);}

const beacon=(b:string)=>{try{navigator.sendBeacon?.("/api/meta-events",new Blob([b],{type:"application/json"}))||void fetch("/api/meta-events",{method:"POST",body:b,headers:{"content-type":"application/json"},keepalive:true}).catch(()=>undefined);}catch{/* measuring never breaks the page */}};
/**
 * Called for every analytics event. Sends the Meta twin to the Pixel and to our server with the same event id.
 * `consent` must be "granted": Meta's Pixel sets cookies, so it never runs for a visitor who has not accepted.
 */
export function forwardToMeta(event:string,props:Record<string,unknown>,consent:string,opts:{pixelIds?:PixelIds;send?:(body:string)=>void;newId?:()=>string;
 /** The phone and name of the order form, for a Purchase only. Goes to OUR server (which hashes it), never to the Pixel. Ignored while the contact lock is off. */
 contact?:{phone:string;name:string}|null}={}):MetaEvent|null{
 try{
  if(!ADS_LIVE||consent!=="granted"||typeof window==="undefined")return null;
  const e=metaEventFor(event,props,(opts.newId??(()=>crypto.randomUUID()))());
  if(!e)return null;
  const id=pixelIdFor(e.market,opts.pixelIds??pixelIdsFromBuild());
  if(e.name==="PageView")leftCheckout();
  if(!id||alreadySent(e))return null;
  // trackSingle: the event goes to this store's Pixel only, also when another store's Pixel was started in this tab.
  pixel(id)("trackSingle",id,e.name,e.params,{eventID:e.event_id});
  const held=e.name==="Purchase"&&ADS_HASHED_CONTACT?opts.contact??null:null;
  (opts.send??beacon)(JSON.stringify({...e,consent:"granted",url:window.location.href.slice(0,500),...(held?{customer:{phone:held.phone.slice(0,40),name:held.name.slice(0,120)}}:{})}));
  return e;
 }catch{return null;} // an ad event must never break a page or an order
}
