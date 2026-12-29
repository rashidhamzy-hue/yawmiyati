#!/usr/bin/env node
// Does the scheduled run copy the database today? One copy sends the whole database out of Supabase (about 230 MB on 28 December 2026),
// and on the Free plan Supabase stops all five stores at 5 GB a month. The owner's days (29 December 2026): Free or unknown plan, the
// 1st and the 15th of the month; any paid plan, Monday and Thursday. All in UTC. A run started by hand always copies. Prints yes or
// no, never an answer from Supabase.
import {appendFileSync} from "node:fs";
export const decide=(event,plan,date)=>event!=="schedule"||(plan&&plan!=="free"?[1,4].includes(date.getUTCDay()):[1,15].includes(date.getUTCDate()));
async function planOf(project,token){
 try{
  const get=async p=>{const r=await fetch("https://api.supabase.com/v1/"+p,{headers:{authorization:"Bearer "+token},signal:AbortSignal.timeout(20000)});if(!r.ok)throw 0;return r.json();};
  const org=(await get("projects/"+project)).organization_id,plan=(await get("organizations/"+org)).plan;
  return ["free","pro","team","enterprise"].includes(plan)?plan:null;
 }catch{return null;}
}
if(import.meta.url==="file://"+process.argv[1]){
 const event=process.env.GITHUB_EVENT_NAME,plan=event==="schedule"?await planOf("skhtunkknshvolturqlm",process.env.SUPABASE_ACCESS_TOKEN):null;
 const run=decide(event,plan,new Date());
 if(event==="schedule")console.log("Supabase plan: "+(plan??"could not be read, treated as Free")+".");
 console.log(run?"A backup is made now.":"No backup today: "+(plan&&plan!=="free"?"on a paid plan the scheduled run copies on Monday and Thursday.":"on the Free plan the scheduled run copies on the 1st and the 15th of the month, to stay under the 5 GB limit."));
 if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,"run="+(run?"yes":"no")+"\n");
}
