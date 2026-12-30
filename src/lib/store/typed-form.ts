import type {MarketCode} from "./markets";
import type {CodForm} from "./cod-checkout";

/**
 * What she typed in the order form, kept for this tab while she takes a call (owner, 30 Dec 2026). A phone may throw the page away meanwhile.
 * Only in `sessionStorage`: never in localStorage, never in the tab's name (another address could read it), never in analytics, never on our server before
 * she sends. At most two hours after the last letter, and gone at once when the order is accepted. Where storage is refused nothing is kept, as before.
 */
export const TYPED_FOR=2*3_600_000;
const PREFIX="yawmiyati.typed.",KEY=(m:MarketCode)=>PREFIX+m;
export type Typed={form:CodForm;second:string};
const FIELDS=["name","phone","city","address","notes"] as const;
const str=(v:unknown)=>typeof v==="string"&&v.length<=500?v:"";
function parse(raw:string|null,now:number):Typed|null{
 try{
  const v=JSON.parse(raw??"null") as {at?:unknown;form?:Record<string,unknown>;second?:unknown}|null;
  if(!v||typeof v.at!=="number"||!v.form||typeof v.form!=="object"||now-v.at>=TYPED_FOR||v.at>now+60_000)return null;
  const form=Object.fromEntries(FIELDS.map(f=>[f,str(v.form![f])])) as CodForm,second=str(v.second);
  return FIELDS.some(f=>form[f])||second?{form,second}:null;
 }catch{return null;}
}
export function keepTyped(market:MarketCode,form:CodForm,second:string,now=Date.now()){
 try{
  if(!FIELDS.some(f=>form[f])&&!second)window.sessionStorage.removeItem(KEY(market));
  else window.sessionStorage.setItem(KEY(market),JSON.stringify({at:now,form,second}));
 }catch{/* refused: kept in the page's memory only, as before */}
}
export function typedBefore(market:MarketCode,now=Date.now()):Typed|null{
 try{const found=parse(window.sessionStorage.getItem(KEY(market)),now);if(!found)window.sessionStorage.removeItem(KEY(market));return found;}catch{return null;}
}
export function forgetTyped(market:MarketCode){try{window.sessionStorage.removeItem(KEY(market));}catch{/* nothing was kept */}}
/** Removes what is older than two hours, in every store. Asked on every page and every minute, so it also goes when she never comes back to the form. */
export function sweepTyped(now=Date.now()){
 try{for(const k of Object.keys(window.sessionStorage))if(k.startsWith(PREFIX)&&!parse(window.sessionStorage.getItem(k),now))window.sessionStorage.removeItem(k);}catch{/* refused */}
}
/** Starts the sweep for as long as the page is open. */
export function watchTyped():()=>void{
 sweepTyped();
 const seen=()=>{if(document.visibilityState==="visible")sweepTyped();},timer=window.setInterval(()=>sweepTyped(),60_000);
 document.addEventListener("visibilitychange",seen);window.addEventListener("pageshow",seen);
 return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",seen);window.removeEventListener("pageshow",seen);};
}
