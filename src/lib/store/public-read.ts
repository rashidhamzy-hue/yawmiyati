/**
 * How the browser reads the public catalogue answers (session 7).
 *
 * In a visitor's browser the call goes to our own Worker (`/api/public/<name>`, see public-edge.server.ts), which keeps
 * the last good answer for up to 30 minutes if the database fails. One failed or slow attempt is retried once, quietly,
 * before the page is told anything went wrong; if the Worker still has no answer, the database is asked directly once.
 * Everywhere else (the server, a test that passes its own `request`) the
 * database is asked directly, as before.
 */
import {BRAND,brandText} from "../brand";
export type PublicName="catalog"|"product"|"detail"|"offers"|"daily"|"facts"|"status";
const FN:Record<PublicName,string>={catalog:"public_catalog",product:"public_product_page",detail:"public_catalog_detail",offers:"public_store_offers",daily:"public_daily_offers",facts:"public_market_facts",status:"public_product_status"};
const RETRY_AFTER_MS=500;
/** The most products one store's catalogue may hold (public_catalog's own offset limit). The reader and the Worker's
 * route share it: at 1,000 in each of them, Saudi Arabia's catalogue stopped opening on 22 Dec 2026 with 1,099 products. */
export const CATALOG_MAX=10_000;

/** True in a real browser page; false on the server and under the unit-test runner. */
export const throughWorker=(request:typeof fetch):boolean=>
 typeof window!=="undefined"&&typeof document!=="undefined"&&request===globalThis.fetch&&import.meta.env.MODE!=="test"&&/^https?:$/.test(window.location.protocol);

const sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));

export async function publicRead(request:typeof fetch,origin:string|URL,key:string,name:PublicName,body:Record<string,unknown>,timeoutMs=10000):Promise<Response>{
 if(!throughWorker(request))
  return request(new URL("/rest/v1/rpc/"+FN[name],origin),{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(timeoutMs)});
 const q=new URLSearchParams({store:String(body["p_store"]??"")});
 if(typeof body["p_slug"]==="string")q.set("slug",body["p_slug"]);
 if(typeof body["p_offset"]==="number"&&body["p_offset"]>0)q.set("offset",String(body["p_offset"]));
 const url="/api/public/"+name+"?"+q.toString();
 const once=()=>request(url,{method:"GET",headers:{accept:"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(timeoutMs)});
 const direct=()=>request(new URL("/rest/v1/rpc/"+FN[name],origin),{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(timeoutMs)});
 try{const first=await once();if(first.ok||first.status===400)return first;}catch{/* retried below */}
 await sleep(RETRY_AFTER_MS);
 try{const second=await once();if(second.ok||second.status===400)return second;}catch{/* last resort below */}
 // Last resort: the database itself, as before session 7. If the Worker's own route is what is broken (it was, for an
 // hour, on its first deploy), the store still shows its products.
 // It does not know a new name of the store; the Worker's own answers do (public-edge.server.ts).
 const answer=await direct();
 return BRAND.former.length&&answer.ok?new Response(brandText(await answer.text()),{status:answer.status,headers:answer.headers}):answer;
}
