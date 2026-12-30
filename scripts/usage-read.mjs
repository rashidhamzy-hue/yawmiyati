#!/usr/bin/env node
// Once a day: what Supabase counted in the last 24 hours, and how big the backups are, written into the owner's list of free limits (docs/handoff/WATCH.md).
// Reads numbers only; prints numbers only. Never a line of a log, an address or a person.
import {execFileSync} from "node:child_process";
const REF="skhtunkknshvolturqlm",API="https://api.supabase.com/v1/projects/"+REF;
/** An answer whose size the log does not say: a list of 100 products, packed, is about this big. */
const UNSAID_KB=30;
/** Traffic of a day in MB. A picture asked for by HEAD sends no picture; a backup made that day sent the whole database once. */
export const trafficMb=(r,backups)=>Math.round((Number(r.bytes||0)+Number(r.unsaid||0)*UNSAID_KB*1024)/1048576+backups*230);
export const backupsSince=(rows,from)=>rows.filter(x=>Date.parse(x.LastModified)>=from).length;
const auth=()=>({authorization:"Bearer "+process.env.SUPABASE_ACCESS_TOKEN});
async function logs(sql){
 const to=new Date(),from=new Date(to.getTime()-86_400_000+60_000),u=new URL(API+"/analytics/endpoints/logs.all");
 u.searchParams.set("sql",sql);u.searchParams.set("iso_timestamp_start",from.toISOString());u.searchParams.set("iso_timestamp_end",to.toISOString());
 const r=await fetch(u,{headers:auth(),signal:AbortSignal.timeout(60_000)}),b=await r.json().catch(()=>null);
 if(!r.ok||b?.error||!Array.isArray(b?.result))throw Error("logs_"+r.status+(b?.error?" refused the question":""));
 return b.result[0]??{};
}
async function main(){
 const day=new Date().toISOString().slice(0,10),rows=[];
 let backups=0;
 try{
  const out=execFileSync("aws",["s3api","list-objects-v2","--bucket","yawmiyati-backups","--endpoint-url",process.env.R2_BACKUP_ENDPOINT,"--region","auto","--output","json"],{env:{...process.env,AWS_ACCESS_KEY_ID:process.env.R2_BACKUP_ACCESS_KEY_ID,AWS_SECRET_ACCESS_KEY:process.env.R2_BACKUP_SECRET_ACCESS_KEY},encoding:"utf8",stdio:["ignore","pipe","ignore"]}),all=JSON.parse(out).Contents??[];
  backups=backupsSince(all,Date.now()-86_400_000);
  rows.push({item:"backup_space",used:Math.round(all.reduce((n,x)=>n+x.Size,0)/1048576),how:"read",note:"This shop's backups only. Other projects on the account share the 10 GB."});
 }catch{console.log("Backup space: could not be read.");}
 try{const r=await logs("select count(*) as n from function_edge_logs");rows.push({item:"function_calls",day,used:Number(r.n),how:"estimate",note:"Counted from the last 24 hours of the log, added up day by day."});}
 catch(e){console.log("Function calls: "+e.message);}
 try{const r=await logs("select sum(ifnull(safe_cast(h.content_length as int64),0)) as bytes, countif(h.content_length is null) as unsaid from edge_logs cross join unnest(metadata) as m cross join unnest(m.request) as q cross join unnest(m.response) as s cross join unnest(s.headers) as h where q.method != 'HEAD'");
  rows.push({item:"traffic",day,used:trafficMb(r,backups),how:"estimate",note:"Worked out from the log and the backups made. The exact figure is on Supabase's usage page."});}
 catch(e){console.log("Traffic: "+e.message);}
 for(const r of rows)console.log(`${r.item}: ${r.used}${r.day?" in the last day":""}`);
 if(!rows.length)throw Error("nothing could be read");
 const q=await fetch(API+"/database/query",{method:"POST",headers:{...auth(),"content-type":"application/json"},body:JSON.stringify({query:`select public.watch_usage_put('${JSON.stringify(rows).replaceAll("'","''")}'::jsonb)`})});
 if(!q.ok)throw Error("the figures could not be written: "+q.status);
 console.log("Written.");
}
if(import.meta.url==="file://"+process.argv[1])main().catch(e=>{console.error("FAILED: "+e.message);process.exit(1);});
