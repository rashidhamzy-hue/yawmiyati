/**
 * The owner's measuring switches as the Worker reads them (`public_tracking_settings()`: five yes/no answers and Iraq's dollar rate, nothing else),
 * and the small route the browser asks: GET /api/tracking-settings → {"tiktok":false,"ga4":false}.
 * Kept in memory for one minute. When the database does not answer, the last answer holds for one hour; before any answer
 * (or before the migration is applied) the result is null, which every reader treats as "off for now", never as "on".
 */
import {publicBrowserConfig} from "@/lib/store/staging-public-config";
import {workerSafeFetch} from "@/lib/seo/route-head";
import {sharedRead,type Slots} from "@/lib/shared-read";
import {TRACKING_SETTINGS_PATH} from "./tracking-switches";

export type ServerSwitches={tiktok:boolean;ga4:boolean;feed_snapchat:boolean;feed_tiktok:boolean;feed_google:boolean;iqd_per_usd?:number};
const KEYS=["tiktok","ga4","feed_snapchat","feed_tiktok","feed_google"] as const;
const FRESH_MS=60_000,LAST_MS=3600_000,RETRY_MS=5_000,TIMEOUT_MS=2500;
let last:{at:number;s:ServerSwitches}|null=null,failedAt=0;
const asking:Slots<ServerSwitches|null>=new Map();
export function resetServerSwitches(){last=null;failedAt=0;asking.clear();}

function parse(v:unknown):ServerSwitches|null{
 if(!v||typeof v!=="object")return null;
 const r=v as Record<string,unknown>;
 return KEYS.every(k=>typeof r[k]==="boolean")?{...Object.fromEntries(KEYS.map(k=>[k,r[k]])) as ServerSwitches,...(Number(r["iqd_per_usd"])>0?{iqd_per_usd:Number(r["iqd_per_usd"])}:{})}:null;
}
export async function serverSwitches(send:typeof fetch=fetch,now=Date.now()):Promise<ServerSwitches|null>{
 if(last&&now-last.at<FRESH_MS)return last.s;
 const old=last&&now-last.at<LAST_MS?last.s:null;
 if(now-failedAt<RETRY_MS)return old;
 const mine=await sharedRead(asking,"switches",{waitMs:TIMEOUT_MS+200,read:async()=>{
  try{
   const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
   const r=await workerSafeFetch(TIMEOUT_MS,send)(new URL("/rest/v1/rpc/public_tracking_settings",origin),{method:"POST",headers:{apikey:key,"content-type":"application/json"},body:"{}"});
   const s=r.ok?parse(await r.json()):null;
   if(s){last={at:now,s};return s;}
  }catch{/* below */}
  failedAt=now;return null;
 }});
 return mine??old;
}
export async function handleTrackingSettings(request:Request,read:()=>Promise<ServerSwitches|null>=serverSwitches):Promise<Response|null>{
 if(new URL(request.url).pathname!==TRACKING_SETTINGS_PATH)return null;
 if(request.method!=="GET")return new Response(null,{status:405});
 const s=await read().catch(()=>null),headers={"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
 return s?new Response(JSON.stringify({tiktok:s.tiktok,ga4:s.ga4,...(s.iqd_per_usd?{iqd_per_usd:s.iqd_per_usd}:{})}),{headers}):new Response(JSON.stringify({error:"unavailable"}),{status:503,headers});
}
