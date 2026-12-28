/**
 * A visitor who leaves before PostHog has started (it starts on the first tap or six seconds after load, so that it never
 * slows the page) was not counted at all: many ad visitors leave that fast. When the page is left, what still waits goes to
 * PostHog in one small beacon. The same events and properties, a random id that is not kept, no cookie. If the visitor
 * accepted earlier, PostHog's own stored id is used, so that one person stays one person.
 */
export type Waiting=[event:string,props:Record<string,unknown>];
function storedId(key:string):string|null{
 try{const id=(JSON.parse(window.localStorage.getItem("ph_"+key+"_posthog")??"null") as {distinct_id?:unknown}|null)?.distinct_id;return typeof id==="string"&&id.length<200?id:null;}catch{return null;}
}
/** PostHog's session ids are time-ordered (UUID version 7). */
export function uuid7(now=Date.now()):string{
 const b=new Uint8Array(16);crypto.getRandomValues(b);
 for(let i=0;i<6;i++)b[i]=Math.floor(now/256**(5-i))%256;
 b[6]=(b[6]!&0x0f)|0x70;b[8]=(b[8]!&0x3f)|0x80;
 const h=[...b].map(x=>x.toString(16).padStart(2,"0")).join("");
 return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join("-");
}
export function earlyExitBody(key:string,waiting:readonly Waiting[],granted:boolean,now=Date.now()):string{
 const id=(granted?storedId(key):null)??uuid7(now),session=uuid7(now),at=new Date(now).toISOString();
 const page={$session_id:session,$current_url:window.location.origin+window.location.pathname,$host:window.location.host,$pathname:window.location.pathname,$process_person_profile:false,$lib:"web",
  $device_type:/iPad|Tablet/i.test(navigator.userAgent)?"Tablet":/Mobi|Android/i.test(navigator.userAgent)?"Mobile":"Desktop"};
 return JSON.stringify({api_key:key,batch:waiting.map(([event,props])=>({event,distinct_id:id,timestamp:at,properties:{...page,...props,distinct_id:id}}))});
}
/** PostHog's own library ignores machines; so does this. */
const machine=()=>navigator.webdriver===true||/bot|crawl|spider|lighthouse|headless|preview|facebookexternalhit/i.test(navigator.userAgent);
export function sendEarlyExit(host:string,key:string,waiting:readonly Waiting[],granted:boolean):boolean{
 if(machine())return false;
 // text/plain: a beacon with JSON's own type would first need the other side's permission, and the page is already closing.
 try{return navigator.sendBeacon(host.replace(/\/$/,"")+"/batch/",new Blob([earlyExitBody(key,waiting,granted)],{type:"text/plain"}));}catch{return false;}
}
