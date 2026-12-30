/**
 * Google Analytics 4: the same five shopping events, straight from the page with Google's own gtag.js. No Tag Manager.
 * - Nothing of Google is loaded before the visitor accepted, the measurement ID exists in the build (`VITE_GA4_ID`) and
 *   the owner's switch "Google Analytics" is on (`tracking-switches.ts`). It does not depend on the ads switch: it is a
 *   counting tool, not an ad platform.
 * - Consent mode: the default is "denied" for all four signals and is written before anything else; then only
 *   `analytics_storage` is granted. The three advertising signals stay denied: no Google ad runs, and none was asked for.
 * - Google's automatic page view is off (`send_page_view:false`); ours is sent, once per page.
 * - `item_id` is the product slug, as in the Google feed. A purchase carries the order number as `transaction_id`, by which
 *   Google itself drops a repeat. It is kept until Google's script has taken it: the page changes right after an order, and
 *   an order must not be lost because the script was still loading.
 * - Google does not list the Iraqi dinar among its currencies, so Iraq's amounts go in US dollars at the store's own rate
 *   (reporting_rates, sent with the switches). Without a rate the event goes without an amount, never with a wrong one.
 */
import type {MarketCode} from "@/lib/store/markets";
import {adsEventFor,newEventId,sentOnce,type AdsKind,type AdsParams} from "./ads-event";
import {ga4IdFromBuild,validGa4Id} from "./ga4-settings";
import {switchesNow,whenKnown} from "./tracking-switches";

export const GTAG_SRC="https://www.googletagmanager.com/gtag/js";
export type Ga4EventName="page_view"|"view_item"|"add_to_cart"|"begin_checkout"|"purchase";
export type Ga4Params={page_location:string;event_id:string;store:MarketCode;currency?:string;value?:number;items?:{item_id:string;quantity?:number}[];transaction_id?:string};
export type Ga4Event={name:Ga4EventName;params:Ga4Params};
const NAME:Record<AdsKind,Ga4EventName>={page_view:"page_view",view_content:"view_item",add_cart:"add_to_cart",start_checkout:"begin_checkout",purchase:"purchase"};

const CAMPAIGN=/^(?:utm_(?:source|medium|campaign|content|term)|gclid|gbraid|wbraid)$/;
/** The address Google sees: the page and its campaign tags, never anything else that may stand in an address. */
export function pageLocation(href:string):string{
 const u=new URL(href),keep=new URLSearchParams();
 // An order's page is one page: its number is in the purchase only.
 const path=u.pathname.replace(/\/order\/[^/]+/,"/order");
 u.searchParams.forEach((v,k)=>{if(CAMPAIGN.test(k))keep.set(k,v.slice(0,300));});
 const q=keep.toString();
 return u.origin+path+(q?"?"+q:"");
}
const money=(p:AdsParams)=>p.value===undefined||!p.currency?{}:{value:p.value,currency:p.currency};
/** The last step before Google: dinars become dollars at the rate that came with the switches. */
export function forGoogle(p:Ga4Params,rate=switchesNow()?.iqd_per_usd):Ga4Params{
 if(p.currency!=="IQD")return p;
 const {value,currency:_dinar,...rest}=p;
 return rate&&value!==undefined?{...rest,value:Math.round(value/rate*100)/100,currency:"USD"}:rest;
}
export function ga4EventFor(event:string,input:Record<string,unknown>,eventId:string,href:string):(Ga4Event&{kind:AdsKind;event_id:string})|null{
 const e=adsEventFor(event,input,eventId);
 if(!e)return null;
 const ids=e.params.content_ids??[];
 return {kind:e.kind,event_id:e.event_id,name:NAME[e.kind],params:{page_location:pageLocation(href),event_id:e.event_id,store:e.market,...money(e.params),
  ...(ids.length?{items:ids.map(item_id=>({item_id,...(ids.length===1&&e.params.num_items?{quantity:e.params.num_items}:{})}))}:{}),...(e.params.order_id?{transaction_id:e.params.order_id}:{})}};
}

type W={dataLayer?:unknown[];gtag?:(...args:unknown[])=>void};
let startedId:string|null=null;
function gtag(id:string):(...args:unknown[])=>void{
 const w=window as unknown as W;
 if(startedId!==id||!w.gtag){
  w.dataLayer=w.dataLayer??[];
  // gtag.js reads `arguments` objects from the layer, not arrays.
  w.gtag=function(){w.dataLayer!.push(arguments);} as (...args:unknown[])=>void; // eslint-disable-line prefer-rest-params
  const denied={ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied",analytics_storage:"denied"};
  w.gtag("consent","default",denied);
  w.gtag("consent","update",{analytics_storage:"granted"});
  w.gtag("js",new Date());
  w.gtag("config",id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:pageLocation(window.location.href)});
  startedId=id;
  const s=document.createElement("script");s.async=true;s.src=GTAG_SRC+"?id="+encodeURIComponent(id);document.head.appendChild(s);
 }
 return w.gtag;
}

const sent=sentOnce("yawmiyati.ga4.sent"),PENDING="yawmiyati.ga4.pending",PENDING_DAYS=2;
type Pending={at:number;params:Ga4Params;/** When a page last tried. Another tab, or the page after the order, waits this long before it tries too. */tried?:number};
const TRY_AGAIN_MS=5000;let later:number|undefined;
const readPending=():Pending[]=>{try{const v:unknown=JSON.parse(window.localStorage.getItem(PENDING)??"[]");return Array.isArray(v)?(v as Pending[]).filter(p=>typeof p?.at==="number"&&Date.now()-p.at<PENDING_DAYS*86_400_000&&typeof p.params?.transaction_id==="string"):[];}catch{return [];}};
const writePending=(p:Pending[])=>{try{if(p.length)window.localStorage.setItem(PENDING,JSON.stringify(p.slice(-5)));else window.localStorage.removeItem(PENDING);}catch{/* no storage */}};
const flying=new Set<string>();
/** Purchases Google's script has not confirmed yet. Its confirmation takes them off the list; the next page tries again. */
function sendPending(id:string){
 for(const p of readPending()){
  const n=p.params.transaction_id!;
  if(flying.has(n))continue;
  const wait=(p.tried??0)+TRY_AGAIN_MS-Date.now();
  if(wait>0){later??=window.setTimeout(()=>{later=undefined;if(switchesNow()?.ga4)sendPending(id);},wait);continue;}
  flying.add(n);
  writePending(readPending().map(x=>x.params.transaction_id===n?{...x,tried:Date.now()}:x));
  gtag(id)("event","purchase",{...forGoogle(p.params),event_callback:()=>{writePending(readPending().filter(x=>x.params.transaction_id!==n));}});
 }
}
/** Called for every analytics event after consent. Null when nothing may be sent (or it was sent before). */
export function forwardToGa4(event:string,props:Record<string,unknown>,consent:string,opts:{id?:string|null;newId?:()=>string}={}):Ga4Event|null{
 try{
  if(consent!=="granted"||typeof window==="undefined")return null;
  const id=opts.id===undefined?ga4IdFromBuild():opts.id;
  if(!validGa4Id(id))return null;
  const e=ga4EventFor(event,props,(opts.newId??newEventId)(),window.location.href);
  if(!e)return null;
  if(e.kind==="page_view")sent.leftCheckout();
  if(sent.already(e.kind,e.event_id))return null;
  if(e.kind==="purchase")writePending([...readPending(),{at:Date.now(),params:e.params}]);
  whenKnown(s=>{
   if(!s.ga4){if(e.kind==="purchase")writePending([]);return;}
   if(e.kind!=="purchase")gtag(id)("event",e.name,forGoogle(e.params,s.iqd_per_usd));
   sendPending(id);
  });
  return {name:e.name,params:e.params};
 }catch{return null;} // measuring never breaks a page or an order
}
/** The visitor refused: what was waiting is dropped, and a script that already runs is told. */
export function ga4Refused(){
 writePending([]);window.clearTimeout(later);later=undefined;
 const w=window as unknown as W;
 if(startedId&&w.gtag)w.gtag("consent","update",{analytics_storage:"denied"});
}
/** For tests: a fresh page load. */
export function resetGa4(){window.clearTimeout(later);later=undefined;startedId=null;flying.clear();const w=window as unknown as W;delete w.gtag;delete w.dataLayer;}
