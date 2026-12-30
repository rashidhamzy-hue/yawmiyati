/**
 * The owner's switches for TikTok and Google Analytics (Settings → Tracking), as the browser sees them. They live in the
 * database, so the owner turns them on and off without a new build; the Worker answers them at /api/tracking-settings.
 *
 * Asked only when a channel that needs them is configured AND the visitor accepted the consent prompt. Three answers: on,
 * off, or not known yet. "Not known" is never "on": nothing of the platform is loaded. But nothing is lost either: what
 * waits is kept in memory until the answer comes (`whenKnown`), and a failed read is asked again with the next event.
 * The last answer is kept for the browser session (no personal data) so that the next page need not wait.
 */
/** `iqd_per_usd`: the store's dollar rate for Iraq (reporting_rates), because Google does not know the dinar. */
export type TrackingSwitches={tiktok:boolean;ga4:boolean;iqd_per_usd?:number};
export const TRACKING_SETTINGS_PATH="/api/tracking-settings";
const KEY="yawmiyati.switches.v1",KEEP_MS=10*60_000,MAX_WAITING=40;

let known:{at:number;s:TrackingSwitches}|null=null,asking:Promise<void>|null=null,failedAt=0;
let waiting:((s:TrackingSwitches)=>void)[]=[];

export function parseSwitches(v:unknown):TrackingSwitches|null{
 if(!v||typeof v!=="object")return null;
 const r=v as Record<string,unknown>;
 return typeof r["tiktok"]==="boolean"&&typeof r["ga4"]==="boolean"?{tiktok:r["tiktok"],ga4:r["ga4"],...(typeof r["iqd_per_usd"]==="number"&&r["iqd_per_usd"]>0?{iqd_per_usd:r["iqd_per_usd"]}:{})}:null;
}
/** What is known now, without asking. Null = not known. */
export function switchesNow(now=Date.now()):TrackingSwitches|null{
 if(known&&now-known.at<KEEP_MS)return known.s;
 try{
  const kept=JSON.parse(window.sessionStorage.getItem(KEY)??"null") as {at?:unknown;s?:unknown}|null,s=parseSwitches(kept?.s);
  if(s&&typeof kept?.at==="number"&&now-kept.at<KEEP_MS&&kept.at<=now){known={at:kept.at,s};return s;}
 }catch{/* no storage */}
 return null;
}
function learn(s:TrackingSwitches){
 known={at:Date.now(),s};
 try{window.sessionStorage.setItem(KEY,JSON.stringify(known));}catch{/* no storage */}
 for(const run of waiting.splice(0))try{run(s);}catch{/* one never stops the next */}
}
function ask(){
 // A failed read is not repeated for every event of a busy page.
 if(asking||Date.now()-failedAt<3000)return;
 asking=(async()=>{
  try{
   const r=await fetch(TRACKING_SETTINGS_PATH,{headers:{accept:"application/json"}});
   const s=r.ok?parseSwitches(await r.json()):null;
   if(s)learn(s);else failedAt=Date.now();
  }catch{failedAt=Date.now();}
  finally{asking=null;}
 })();
}
/** Runs `run` with the answer: at once when it is known, else as soon as it is. Only call it after consent. */
export function whenKnown(run:(s:TrackingSwitches)=>void):void{
 const s=switchesNow();
 if(s)return run(s);
 waiting=[...waiting,run].slice(-MAX_WAITING);
 ask();
}
/** The visitor refused: what waited is forgotten. */
export function dropWaiting(){waiting=[];}
/** For tests: a fresh page load. */
export function resetSwitches(){known=null;asking=null;failedAt=0;waiting=[];}
