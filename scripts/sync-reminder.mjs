#!/usr/bin/env node
// The Taager sync reminder (7 Dec 2026). Taager has no API and refuses our browsers, so only the owner can run the
// sync. A store without one is late after 24 hours in Iraq and 48 elsewhere (ads pause, products that were nearly out are
// hidden) and takes no orders after 72 (its pages stay; owner, 28 Dec 2026). Every hour (.github/workflows/sync-reminder.yml) this
// reads, READ-ONLY, when each shown store was last synced, and talks to the owner through one GitHub issue in this repo
// (GitHub emails and pushes it; no extra account or key is needed):
// Since 1 Jan 2027 (docs/handoff/SYNC-RHYTHM.md) Telegram asks for a sync when it is due; this is only the second way, when that was not enough, and only for
// stores that take orders: a closed store asks for nothing here.
//   16 h or less left  → the issue opens, mentioning the owner, with the time it runs out in Beirut time;
//   6 h or less        → one more reminder on the issue;
//   0 h                → "ordering is closed now";
//   a fresh sync       → the issue says so and closes;
//   no store open, or the owner's pause  → nothing is asked, and an open issue closes (docs/handoff/CATALOGUE-PAUSE.md).
import brand from "./brand-value.cjs";
import {execFileSync} from "node:child_process";

const STAGING="skhtunkknshvolturqlm", OWNER="rashidhamzy-hue", LABEL="taager-sync";
export const MARK={open:"<!-- ym-sync:open -->",urgent:"<!-- ym-sync:urgent -->",hidden:"<!-- ym-sync:hidden -->"};
const NAMES={sa:"Saudi Arabia",ae:"UAE",om:"Oman",eg:"Egypt",iq:"Iraq"};
export const SQL=`select t.market, public.catalogue_paused() as paused, max(t.synced_at) as last_sync, coalesce(max(b.stock_max_age_hours), 72) as max_age_hours
  from public.taager_catalog t join public.stores s on s.code = t.market and s.catalog_release_enabled and s.checkout_enabled
  left join public.brain_settings b on b.store_code = t.market group by t.market order by t.market`;
/** Hours after the last sync at which ads pause (store_sync_late_hours in the database). */
const lateAfter=(market)=>market==="iq"?24:48;
const beirut=(ms)=>new Date(ms).toLocaleString("en-GB",{timeZone:"Asia/Beirut",weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});

/** Hours left per store and the earliest deadline. */
export function status(rows,now){
 const stores=rows.filter((r)=>r.last_sync).map((r)=>{const ends=Date.parse(r.last_sync)+Number(r.max_age_hours)*3_600_000;const left=(ends-now)/3_600_000;return {market:r.market,ends,left,late:Number(r.max_age_hours)-left>=lateAfter(r.market)};});
 stores.sort((a,b)=>a.ends-b.ends);
 return {stores,first:stores[0]??null};
}
/** What to do on GitHub: nothing, open, comment (urgent/hidden), or close. `issue` = the open reminder or null. */
export function plan(rows,issue,now){
 if(rows[0]?.paused===true)return issue?{kind:"close",body:"Catalogue work is paused. Closing."}:{kind:"none"};
 const {stores,first}=status(rows,now);
 if(!first)return issue&&!rows.length?{kind:"close",body:"No store takes orders. Closing."}:{kind:"none"};
 const table=["| Store | Ordering stops (Beirut) | Hours left |","|---|---|---|",...stores.map((s)=>`| ${NAMES[s.market]??s.market} | ${beirut(s.ends)} | ${s.left<=0?"**closed now**":Math.floor(s.left)} |`)].join("\n");
 const steps="1. Open Taager in your Chrome and press your **Taager sync** bookmark.\n2. Sign in to the owner page it opens if it asks, and keep it open: only what is due is read and sent.\n\nThis issue closes by itself once the sync is in.";
 const seen=(m)=>!!issue&&(issue.body?.includes(m)||issue.comments?.some((c)=>c.body?.includes(m)));
 if(first.left>16)return issue?{kind:"close",body:`The Taager sync is in (next deadline ${beirut(first.ends)}). Closing.`}:{kind:"none"};
 if(!issue)return {kind:"open",title:`Run the Taager sync before ${beirut(first.ends)} (Beirut)`,
  body:`${MARK.open}\n@${OWNER} ordering stops ${first.left<=0?"**now**":`in about **${Math.max(1,Math.floor(first.left))} hours**`} unless the Taager sync runs.${stores.some((s)=>s.late)?` Already late (ads paused, products that were nearly out hidden): ${stores.filter((s)=>s.late).map((s)=>NAMES[s.market]??s.market).join(", ")}.`:""}\n\n${steps}\n\n${table}`};
 if(first.left<=0&&!seen(MARK.hidden))return {kind:"comment",body:`${MARK.hidden}\n@${OWNER} **ordering is closed now**: stock and costs are too old. The pages stay open; only products that were nearly out are hidden from visitors now. Everything comes back as soon as the sync is in.\n\n${steps}\n\n${table}`};
 if(first.left<=6&&!seen(MARK.urgent)&&!seen(MARK.hidden))return {kind:"comment",body:`${MARK.urgent}\n@${OWNER} about **${Math.max(1,Math.floor(first.left))} hours** left before ordering stops (${beirut(first.ends)}).\n\n${steps}`};
 return {kind:"none"};
}

async function query(sql){
 const r=await fetch(`https://api.supabase.com/v1/projects/${STAGING}/database/query`,{method:"POST",
  headers:{authorization:"Bearer "+process.env.SUPABASE_ACCESS_TOKEN,"content-type":"application/json"},body:JSON.stringify({query:sql})});
 const body=await r.text();
 if(!r.ok)throw Error("database said: "+body.slice(0,500));
 return JSON.parse(body);
}
const gh=(args,input)=>execFileSync("gh",args,{encoding:"utf8",input});
async function main(){
 if(!process.env.SUPABASE_ACCESS_TOKEN)throw Error("SUPABASE_ACCESS_TOKEN is not set");
 const rows=await query(SQL);
 const open=JSON.parse(gh(["issue","list","--label",LABEL,"--state","open","--json","number,body,comments","--limit","5"])||"[]");
 const issue=open[0]??null;
 const p=plan(rows,issue,Date.now());
 console.log(JSON.stringify({plan:p.kind,stores:status(rows,Date.now()).stores.map((s)=>({market:s.market,left:Math.round(s.left*10)/10}))}));
 if(p.kind==="open"){
  gh(["label","create",LABEL,"--color","B23A5B","--description","Taager sync reminder","--force"]);
  gh(["issue","create","--title",p.title,"--label",LABEL,"--body-file","-"],p.body);
 }else if(p.kind==="comment")gh(["issue","comment",String(issue.number),"--body-file","-"],p.body);
 else if(p.kind==="close"){gh(["issue","comment",String(issue.number),"--body-file","-"],p.body);gh(["issue","close",String(issue.number)]);}
}
if(import.meta.url==="file://"+process.argv[1])main().catch((e)=>{console.error("FAILED: "+e.message);process.exit(1);});
