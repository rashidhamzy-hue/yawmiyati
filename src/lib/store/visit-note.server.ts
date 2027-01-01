import type {MediaContext} from "./media-store";
import {BRAND,BRAND_WWW_HOST} from "../brand";

/**
 * How many people arrive (session M3, 1 Jan 2027; docs/handoff/SYNC-RHYTHM.md): a number per store and day for the sync's "Automatic" rhythm, and the
 * mark "this product page was once opened from a search engine or another site", which keeps its address 90 days instead of 60 after it runs out.
 * Nothing about the person is read, kept or sent: no address, no cookie, no referring page. Most arrivals are only counted here; the database is told
 * about one in VISIT_SAMPLE, for that many, and about a marked page once from this Worker.
 */
export const VISIT_SAMPLE=10;
const BOT=/bot|crawl|spider|slurp|preview|monitor|headless|lighthouse|pingdom|uptime|curl|wget|python|facebookexternalhit|whatsapp|telegram/i;
const FROM_OUTSIDE=/^(utm_source|gclid|gbraid|wbraid|fbclid|ttclid|srsltid|msclkid|ScCid)$/;
const marked=new Set<string>();
export function resetVisits(){marked.clear();}
/** What one request says: a person arriving from outside the store, or null. `outside` = a search engine, another site or an ad sent them. */
export function arrival(request:Request):{store:string;slug:string|null;outside:boolean}|null{
 if(request.method!=="GET")return null;
 const url=new URL(request.url),h=request.headers,m=/^\/(sa|ae|om|eg|iq)(?:\/(?:p\/([a-z0-9][a-z0-9_-]{0,139}))?[^?]*)?$/.exec(url.pathname);
 if(!m||!(h.get("accept")??"").includes("text/html")||!h.get("user-agent")||BOT.test(h.get("user-agent")!)||/prefetch/i.test((h.get("sec-purpose")??"")+(h.get("purpose")??"")))return null;
 let from="";try{from=new URL(h.get("referer")??"").hostname;}catch{/* none */}
 if(from===url.hostname||from===BRAND.domain||from===BRAND_WWW_HOST)return null;
 return {store:m[1]!,slug:m[2]??null,outside:!!from||[...url.searchParams.keys()].some(k=>FROM_OUTSIDE.test(k))};
}
export function noteVisit(request:Request,status:number,db:{origin:string;key:string},ctx:MediaContext|undefined,send:typeof fetch=fetch,random:()=>number=Math.random):void{
 if(status!==200||!db.origin||!db.key)return;
 const a=arrival(request);if(!a)return;
 const id=a.store+"/"+a.slug,mark=a.outside&&a.slug!==null&&!marked.has(id),count=random()*VISIT_SAMPLE<1;
 if(!mark&&!count)return;
 if(mark){if(marked.size>5000)marked.clear();marked.add(id);}
 const told=send(new URL("/rest/v1/rpc/public_visit_note",db.origin),{method:"POST",headers:{apikey:db.key,"content-type":"application/json"},
  body:JSON.stringify({p_store:a.store,p_visits:count?VISIT_SAMPLE:0,p_slug:mark?a.slug:null}),signal:AbortSignal.timeout(5000)}).then(()=>undefined,()=>undefined);
 ctx?.waitUntil?.(told);
}
