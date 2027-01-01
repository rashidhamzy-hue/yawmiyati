#!/usr/bin/env node
// Once a day: what Supabase counted in the last 24 hours, and how big the backups are, written into the owner's list of free limits (docs/handoff/WATCH.md).
// Reads numbers only; prints numbers only. Never a line of a log, an address or a person.
import {execFileSync} from "node:child_process";
const REF="skhtunkknshvolturqlm",API="https://api.supabase.com/v1/projects/"+REF;
/** An answer whose size the log does not say, on average. Measured against Supabase's own page (1 Jan 2027): 0.61 GB from 29 December to 1 January,
 *  of which eight backups of 42 MB; about 5,500 such answers a day are left for the rest. The older guess of 30 KB, also for questions that carry no answer, was far too high. */
const UNSAID_KB=16;
/** Traffic of a day in MB. HEAD and OPTIONS carry no answer; a backup made that day travelled packed, so it weighs what its file weighs. */
export const trafficMb=(r,backupMb)=>Math.round((Number(r.bytes||0)+Number(r.unsaid||0)*UNSAID_KB*1024)/1048576+backupMb);
export const backupMbSince=(rows,from)=>rows.filter(x=>Date.parse(x.LastModified)>=from).reduce((n,x)=>n+Number(x.Size||0),0)/1048576;
export const missingFigures=rows=>["backup_space","function_calls","traffic"].filter(x=>!rows.some(r=>r.item===x&&Number.isFinite(r.used)));
const auth=()=>({authorization:"Bearer "+process.env.SUPABASE_ACCESS_TOKEN});
/** The old address (`logs.all`) was closed by Supabase and answered 410; this one asks in ClickHouse's words, every value is text. */
const LENGTH="log_attributes['response.headers.content_length']";
export const QUESTIONS={
 function_calls:"select count() as n from logs where source = 'function_edge_logs' limit 1",
 traffic:`select sum(toInt64OrZero(${LENGTH})) as bytes, countIf(${LENGTH} = '') as unsaid from logs where source = 'edge_logs' and log_attributes['request.method'] not in ('HEAD', 'OPTIONS') limit 1`,
};
async function logs(sql){
 const to=new Date(),from=new Date(to.getTime()-86_400_000+60_000),u=new URL(API+"/analytics/endpoints/logs");
 u.searchParams.set("sql",sql);u.searchParams.set("iso_timestamp_start",from.toISOString());u.searchParams.set("iso_timestamp_end",to.toISOString());
 const r=await fetch(u,{headers:auth(),signal:AbortSignal.timeout(60_000)}),b=await r.json().catch(()=>null);
 if(!r.ok||b?.error||!Array.isArray(b?.result))throw Error("logs_"+r.status+(b?.error?" refused the question":""));
 if(!b.result[0])throw Error("logs_empty");
 return b.result[0];
}
async function main(){
 const day=new Date().toISOString().slice(0,10),rows=[];
 let backups=0;
 try{
  const out=execFileSync("aws",["s3api","list-objects-v2","--bucket","yawmiyati-backups","--endpoint-url",process.env.R2_BACKUP_ENDPOINT,"--region","auto","--output","json"],{env:{...process.env,AWS_ACCESS_KEY_ID:process.env.R2_BACKUP_ACCESS_KEY_ID,AWS_SECRET_ACCESS_KEY:process.env.R2_BACKUP_SECRET_ACCESS_KEY},encoding:"utf8",stdio:["ignore","pipe","ignore"]}),all=JSON.parse(out).Contents??[];
  backups=backupMbSince(all,Date.now()-86_400_000);
  rows.push({item:"backup_space",used:Math.round(all.reduce((n,x)=>n+x.Size,0)/1048576),how:"read",note:"This shop's backups only. Other projects on the account share the 10 GB."});
 }catch{console.log("Backup space: could not be read.");}
 try{const r=await logs(QUESTIONS.function_calls);rows.push({item:"function_calls",day,used:Number(r.n),how:"estimate",note:"Counted from the last 24 hours of the log, added up day by day."});}
 catch(e){console.log("Function calls: "+e.message);}
 try{const r=await logs(QUESTIONS.traffic);
  rows.push({item:"traffic",day,used:trafficMb(r,backups),how:"estimate",note:"Worked out from the log and the backups made. The exact figure is on Supabase's usage page."});}
 catch(e){console.log("Traffic: "+e.message);}
 for(const r of rows)console.log(`${r.item}: ${r.used}${r.day?" in the last day":""}`);
 if(!rows.length)throw Error("nothing could be read");
 const q=await fetch(API+"/database/query",{method:"POST",headers:{...auth(),"content-type":"application/json"},body:JSON.stringify({query:`select public.watch_usage_put('${JSON.stringify(rows).replaceAll("'","''")}'::jsonb)`})});
 if(!q.ok)throw Error("the figures could not be written: "+q.status);
 console.log("Written.");
 // What could be read is written; a figure that is missing is a red run, never a green one (until 1 Jan 2027 two of three were missing and it was green).
 const missing=missingFigures(rows);
 if(missing.length)throw Error("not read: "+missing.join(", "));
}
if(import.meta.url==="file://"+process.argv[1])main().catch(e=>{console.error("FAILED: "+e.message);process.exit(1);});
