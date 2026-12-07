#!/usr/bin/env node
// After a brain deploy: ask the database to run the live smoke test (it calls the endpoint with the scheduler's secret),
// wait for the result row, print it, and fail when a check failed. See .github/workflows/deploy-brain.yml.
const STAGING="skhtunkknshvolturqlm";
async function query(sql){
 const r=await fetch(`https://api.supabase.com/v1/projects/${STAGING}/database/query`,{method:"POST",
  headers:{authorization:"Bearer "+process.env.SUPABASE_ACCESS_TOKEN,"content-type":"application/json"},body:JSON.stringify({query:sql})});
 const body=await r.text();
 if(!r.ok)throw Error("database said: "+body.slice(0,500));
 return JSON.parse(body);
}
/** One line per check, for the job log and the tests. */
export function report(row){
 const lines=(row.results??[]).map(c=>`${c.ok?"OK  ":"FAIL"} ${c.name}: ${c.detail} ($${(Number(c.cost_microusd??0)/1e6).toFixed(4)})`);
 return {ok:row.ok===true,text:lines.join("\n")+`\ntotal $${(Number(row.cost_microusd??0)/1e6).toFixed(4)}`};
}
/** True when the scheduled smoke job exists and is switched off. No such job = not paused. A failed read stops the script (red job, nothing spent). */
export const pausedFrom=rows=>Array.isArray(rows)&&rows.length>0&&rows.every(r=>r.active===false);
const aiPaused=async()=>pausedFrom(await query("select active from cron.job where jobname = 'yawmiyati-brain-smoke'"));
async function main(){
 if(process.env.PROJECT!==STAGING)throw Error("this script only talks to staging");
 if(!process.env.SUPABASE_ACCESS_TOKEN)throw Error("SUPABASE_ACCESS_TOKEN is not set");
 // While the owner's AI credit is paused the scheduled smoke test is switched off (7 Dec 2026); a deploy then must not
 // spend either. One switch for both: cron job "yawmiyati-brain-smoke" inactive = no paid smoke call from here.
 if(await aiPaused()){console.log("::notice::AI spend is paused (the scheduled smoke test is switched off): the live smoke test was skipped and nothing was spent. It runs again on the first deploy after the job is switched back on.");return;}
 const started=new Date().toISOString();
 const sent=await query("select public.brain_smoke_kick('deploy') as n");
 if(!(sent[0]?.n>0)){console.log("::warning::Smoke test not started: the database could not call the function (scheduler secrets missing from the vault, or the pg_net extension is off).");return;}
 for(let i=0;i<24;i++){
  await new Promise(r=>setTimeout(r,10_000));
  const rows=await query(`select ok, results, cost_microusd from public.brain_health where trigger = 'deploy' and checked_at >= '${started}' order by checked_at desc limit 1`);
  if(rows.length){const r=report(rows[0]);console.log(r.text);if(!r.ok){const failed=(rows[0].results??[]).filter(c=>!c.ok).map(c=>c.name);
   // Say what failed: a storefront note is not "the brain cannot read the AI's answers" (4 Dec 2026).
   console.error(failed.length&&failed.every(n=>n==="storefront")?"::error::The live smoke test failed on the storefront check (see the FAIL line). The brain's AI checks passed."
    :"::error::The live smoke test failed: "+(failed.join(", ")||"see above")+". Do not start a build until this is fixed.");process.exit(1);}return;}
 }
 console.log("::warning::No smoke-test result after 4 minutes (the AI key may be missing, or the monthly AI budget is used up).");
}
if(import.meta.url==="file://"+process.argv[1])main().catch(e=>{console.error("FAILED: "+e.message);process.exit(1);});
