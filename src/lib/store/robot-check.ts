import {catalogConfig} from "./store-catalog";
import {offerFixturesRequested,previewCatalogActive} from "./offer-source";

/**
 * Cloudflare Turnstile in invisible mode, on the order page and the message form. OFF until the owner switches it on: then
 * nothing is loaded and nothing is sent. The server checks the token (order/robot-check.ts); the browser decides nothing.
 * Whatever goes wrong here (blocked script, no answer, an old browser), the order or the message is sent without a token.
 */
type Action="order"|"message";
type Turnstile={render:(el:HTMLElement,o:Record<string,unknown>)=>string;reset:(id:string)=>void;remove:(id:string)=>void};
type Live={token:string|null;id:string|null;wait:((t:string|null)=>void)|null;gone:boolean};
const SCRIPT="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const live=new Map<Action,Live>();
let asked:Promise<{key:string;orders:boolean;messages:boolean}|null>|null=null,script:Promise<Turnstile|null>|null=null;
const lib=()=>(window as unknown as {turnstile?:Turnstile}).turnstile;

/** The public site key and where the check is on; null on any doubt. */
export async function robotSetting(request:typeof fetch=fetch):Promise<{key:string;orders:boolean;messages:boolean}|null>{
 const {origin,key}=catalogConfig;
 if(!origin||!key||(request===fetch&&(offerFixturesRequested||previewCatalogActive())))return null;
 try{
  const r=await request(new URL("/rest/v1/rpc/public_robot_check",origin),{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:"{}",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});
  const v=r.ok?await r.json() as {key?:unknown;orders?:unknown;messages?:unknown}|null:null;
  return v&&typeof v.key==="string"?{key:v.key,orders:v.orders===true,messages:v.messages===true}:null;
 }catch{return null;}
}
function load():Promise<Turnstile|null>{
 return script??=new Promise(done=>{
  if(lib()){done(lib()!);return;}
  const s=document.createElement("script");s.src=SCRIPT;s.async=true;s.onload=()=>done(lib()??null);s.onerror=()=>done(null);document.head.append(s);
 });
}
/** Starts the check while the form is being filled in, so that nobody waits for it. Returns the clean-up. */
export function prepareRobotCheck(action:Action):()=>void{
 const me:Live={token:null,id:null,wait:null,gone:false};let box:HTMLElement|null=null;
 void (asked??=robotSetting()).then(async on=>{
  if(!on||!(action==="order"?on.orders:on.messages)||me.gone)return;
  live.set(action,me);
  const t=await load();if(!t||me.gone){if(!t&&live.get(action)===me)live.delete(action);return;}
  box=document.createElement("div");box.dataset["robotCheck"]=action;document.body.append(box);
  const got=(token:string|null)=>{me.token=token;if(token){me.wait?.(token);me.wait=null;}};
  try{me.id=t.render(box,{sitekey:on.key,action,appearance:"interaction-only","refresh-expired":"auto",callback:(v:string)=>got(v),"expired-callback":()=>got(null),"error-callback":()=>{got(null);return true;}});}catch{/* no token: sent without one */}
 });
 return ()=>{me.gone=true;if(live.get(action)===me)live.delete(action);try{if(me.id)lib()?.remove(me.id);}catch{/* already gone */}box?.remove();};
}
/** The token for one sending, or null. Waits at most `ms`; a token is good once, so the next one is started at once. */
export async function robotToken(action:Action,ms=4000):Promise<string|null>{
 const me=live.get(action);if(!me)return null;
 const token=me.token??await new Promise<string|null>(done=>{const t=setTimeout(()=>{me.wait=null;done(null);},ms);me.wait=v=>{clearTimeout(t);done(v);};});
 me.token=null;try{if(me.id)lib()?.reset(me.id);}catch{/* the next sending goes without */}
 return token;
}
