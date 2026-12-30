/**
 * The shared spine of the ad channels (Snapchat, Meta): ONE description of a shopping event, whatever channel it is
 * sent to. A channel only renames it (`snap-events.ts`, `meta-events.ts`); what counts as a product id, a value, a
 * number of pieces or an order number is decided here once, so two channels can never disagree about an event.
 * - content_ids are product slugs (a very long one shortened, feed-id.ts): the same ids as the per-market catalogue feeds.
 * - value is the price the shopper was shown, in the store's currency. Never a supplier cost or a profit.
 * - A purchase is named by its order number and its id is derived from it: the same order is counted once only.
 * Pure and browser-safe: no setting, no secret, no network.
 */
import {markets,type MarketCode} from "@/lib/store/markets";
import {feedId} from "./feed-id";

export type AdsKind="page_view"|"view_content"|"add_cart"|"start_checkout"|"purchase";
export type AdsParams={content_ids?:string[];content_type?:"product";value?:number;currency?:string;num_items?:number;order_id?:string};
export type AdsEvent={kind:AdsKind;event_id:string;market:MarketCode;params:AdsParams};
/** Start of checkout is the order screen opened with products in it (`checkout_viewed`), not the first keystroke in its form. */
const KIND:Record<string,AdsKind>={"$pageview":"page_view",product_viewed:"view_content",add_to_cart:"add_cart",checkout_viewed:"start_checkout",order_submitted:"purchase"};
export const SLUG=/^[a-z0-9][a-z0-9-]{1,159}$/;
export const ORDER_NUMBER=/^(?:SA|AE|OM|EG|IQ)-\d{7}$/;
const isMarket=(v:unknown):v is MarketCode=>typeof v==="string"&&Object.hasOwn(markets,v);

/** The one id of an order's purchase, wherever it is sent from and to: browser, server, every channel. */
export const purchaseEventId=(orderNumber:string)=>"purchase."+orderNumber;
/** Minor units → the amount ad platforms expect (major units), exact for every store's currency (2 or 3 minor digits). */
export function adsValue(market:MarketCode,minor:number):number{
 const digits=markets[market].minorDigits;
 return Number((minor/10**digits).toFixed(digits));
}
/** One id for one event, made once by the dispatcher and handed to every channel and to the server. */
export function newEventId():string{
 try{if(typeof crypto.randomUUID==="function")return crypto.randomUUID();}catch{/* an old in-app browser: build it below */}
 // Older in-app browsers (and pages not served over https) have no randomUUID: a version 4 id from random bytes.
 const b=new Uint8Array(16);
 try{crypto.getRandomValues(b);}catch{for(let i=0;i<16;i++)b[i]=Math.floor(Math.random()*256);}
 b[6]=(b[6]!&0x0f)|0x40;b[8]=(b[8]!&0x3f)|0x80;
 const h=[...b].map(x=>x.toString(16).padStart(2,"0")).join("");
 return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);
}

type EventProps={market?:unknown;slug?:unknown;slugs?:unknown;value_minor?:unknown;quantity?:unknown;order_number?:unknown};
/** Our analytics event → the channel-neutral ad event, or null when it has no ad equivalent or lacks what a channel needs. */
export function adsEventFor(event:string,input:Record<string,unknown>,eventId:string):AdsEvent|null{
 const props:EventProps=input,kind=KIND[event],market=props.market;
 if(!kind||!isMarket(market))return null;
 const page=kind==="page_view";
 const slugs=(Array.isArray(props.slugs)?props.slugs:[props.slug]).filter((s):s is string=>typeof s==="string"&&SLUG.test(s)).slice(0,20).map(feedId);
 const minor=typeof props.value_minor==="string"&&/^\d{1,15}$/.test(props.value_minor)?Number(props.value_minor):typeof props.value_minor==="number"&&Number.isSafeInteger(props.value_minor)&&props.value_minor>=0?props.value_minor:null;
 const params:AdsParams={};
 if(slugs.length){params.content_ids=slugs;params.content_type="product";}
 if(minor!==null&&!page){params.value=adsValue(market,minor);params.currency=markets[market].currency;}
 if(typeof props.quantity==="number"&&Number.isInteger(props.quantity)&&props.quantity>0&&!page)params.num_items=props.quantity;
 if(!page&&!params.content_ids)return null; // a product event without a product id is useless to the catalogue
 if(kind==="purchase"){
  // No order number, or one of another store: not a purchase we can name, so it is not sent.
  if(typeof props.order_number!=="string"||!ORDER_NUMBER.test(props.order_number)||!props.order_number.startsWith(market.toUpperCase()+"-")||params.value===undefined)return null;
  params.order_id=props.order_number;
  return {kind,event_id:purchaseEventId(props.order_number),market,params};
 }
 return {kind,event_id:eventId,market,params};
}

/**
 * One start of checkout per opening of the order screen (the page reports itself again when a total changes), and one
 * purchase per order in this browser, per channel: the platform also drops a repeated id, this keeps the repeat from
 * leaving at all. `storageKey` is written only after consent (a channel is only called after consent).
 */
export function sentOnce(storageKey:string){
 const once=new Set<string>();
 return {
  already(kind:AdsKind,eventId:string):boolean{
   if(kind==="start_checkout"){const k="checkout "+window.location.pathname;if(once.has(k))return true;once.add(k);return false;}
   if(kind!=="purchase")return false;
   if(once.has(eventId))return true;
   once.add(eventId);
   try{
    const list:unknown=JSON.parse(window.localStorage.getItem(storageKey)??"[]"),ids=Array.isArray(list)?list.filter((s):s is string=>typeof s==="string"):[];
    if(ids.includes(eventId))return true;
    window.localStorage.setItem(storageKey,JSON.stringify([...ids,eventId].slice(-20)));
   }catch{/* private mode: the in-memory set and the platform's own de-duplication still hold */}
   return false;
  },
  /** Another page was opened: the next opening of the order screen counts again. */
  leftCheckout(){const here="checkout "+window.location.pathname;for(const k of once)if(k.startsWith("checkout ")&&k!==here)once.delete(k);},
 };
}

/**
 * Posts one event to our own server route. In-app browsers (Snapchat, Instagram, Facebook) do not all have a working
 * `sendBeacon`: when it is missing, refuses, or throws, the same body goes with `fetch(..., {keepalive:true})`, which also
 * survives the page being left. First-party only: no third-party cookie is involved.
 */
export function postEvent(path:string,body:string):void{
 let queued=false;
 try{queued=typeof navigator.sendBeacon==="function"&&navigator.sendBeacon(path,new Blob([body],{type:"application/json"}));}catch{queued=false;}
 if(queued)return;
 try{void fetch(path,{method:"POST",body,headers:{"content-type":"application/json"},keepalive:true}).catch(()=>undefined);}catch{/* measuring never breaks the page */}
}
