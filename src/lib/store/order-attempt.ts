import type {CartLine} from "./shop-cart";
import type {MarketCode} from "./markets";
import {attemptKey} from "./order-client";
import {newEventId} from "@/lib/analytics/ads-event";
import {nameGet,nameSet} from "./tab-store";

/**
 * One order = one attempt id, also after the page was read again (30 Dec 2026, docs/handoff/ORDER-NEVER-LOST.md, section 4). An answer can get lost on the
 * way: then the same basket and phone, sent again from this tab, carry the same id, and the server answers with the order it already has.
 * Kept in this tab only, for a day, until the server has answered. The phone is never written down: only a fingerprint of id, basket and phone.
 * Where an app's browser refuses storage, the id goes along in the tab's own name with a fingerprint of the basket alone: that name can be read by another
 * address, so nothing worked out from the phone is in it. Another phone with the same basket is then told apart by the server ("new_attempt").
 */
const DAY=86_400_000,KEY=(m:MarketCode)=>"yawmiyati.order.attempt."+m;
type Kept={id:string;sum:string;at:number;/** The fingerprint is of the basket alone. */basket?:true};
const valid=(v:Kept|null)=>!!v&&/^[0-9a-f-]{36}$/.test(v.id)&&/^[0-9a-f]{64}$/.test(v.sum)&&Number.isFinite(v.at);
const here=new Map<MarketCode,Kept>();
async function fingerprint(id:string,key:string):Promise<string>{
 const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(id+"|"+key));
 return Array.from(new Uint8Array(d),b=>b.toString(16).padStart(2,"0")).join("");
}
function read(market:MarketCode):Kept|null{
 try{const v=JSON.parse(window.sessionStorage.getItem(KEY(market))??"null") as Kept|null;
  if(valid(v))return v;
 }catch{/* private mode: this page's own memory is used, then the tab's name */}
 const mine=here.get(market);if(mine)return mine;
 try{const v=JSON.parse(nameGet(KEY(market))??"null") as Kept|null;return valid(v)?{...v!,basket:true}:null;}catch{return null;}
}
/** The id of this order attempt: the one already used for this basket and phone, or a new one. Another total is the same attempt. */
export async function orderAttempt(market:MarketCode,lines:readonly CartLine[],phone:string,test=false,now=Date.now()):Promise<string>{
 const t=test?"test|":"",key=t+attemptKey(lines,phone),old=read(market);
 // Without the browser's own fingerprints (an address that is not https) the id lives as long as the page.
 const sum=(id:string)=>fingerprint(id,key).catch(()=>key);
 if(old&&now-old.at<DAY&&old.at<=now+60_000&&(old.basket?await fingerprint(old.id,t+attemptKey(lines,"")).catch(()=>""):await sum(old.id))===old.sum)return old.id;
 const id=newEventId(),kept:Kept={id,sum:await sum(id),at:now};
 here.set(market,kept);
 if(/^[0-9a-f]{64}$/.test(kept.sum))try{window.sessionStorage.setItem(KEY(market),JSON.stringify(kept));}catch{
  const basket=await fingerprint(id,t+attemptKey(lines,"")).catch(()=>null);
  if(basket)nameSet(KEY(market),JSON.stringify({id,sum:basket,at:now}));
 }
 return id;
}
/** The server answered for good: the next press is a new order. */
export function endOrderAttempt(market:MarketCode){here.delete(market);try{window.sessionStorage.removeItem(KEY(market));}catch{/* private mode */}nameSet(KEY(market),null);}
