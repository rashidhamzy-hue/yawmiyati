// Session mode (9 Dec 2026): a build whose research and pages are answered by a Claude session on the owner's Max plan.
// The build must never call the API, must bill nothing, and must otherwise behave exactly like a batched build.
import {describe,expect,it} from "vitest";
import {step,waitingForBatches,sessionRefusal,buildProducts} from "../../supabase/functions/_shared/brain/runner.ts";
import {toLine,isSessionBatch} from "../../supabase/functions/_shared/brain/session.ts";
import {fakePostgrest} from "./helpers/fake-postgrest";
import {fakeAnthropic} from "./helpers/fake-anthropic";
import {taagerRow} from "./helpers/taager-fixture";
// @ts-expect-error plain ESM script
import {answersOf,sqlFor,controlSql} from "../../scripts/session-answers.mjs";

const RUN="22222222-2222-4222-8222-222222222222";
const SETTINGS={store_code:"sa",daily_budget_microusd:0,research_model:"claude-haiku-5-5",content_model:"claude-haiku-5-5",shortlist_size:12,selection_size:6,max_searches_per_product:2,delivery_rate_bps:null,field_mapping:{},use_batches:false};

function world(){
 // No budget at all: a session build must not need one.
 const pg=fakePostgrest({rpc:{brain_budget_state_core:()=>({remaining_microusd:0})}});
 pg.t.brain_settings.push({...SETTINGS});
 pg.t.brain_runs.push({id:RUN,store_code:"sa",stage:"ingest",status:"running",cursor:{},progress:{},summary:{build:{target:4,session:true}},locked_until:null,kicks_since_save:0});
 for(let i=1;i<=10;i++)pg.t.taager_catalog.push(taagerRow(i));
 // The paid API: every call is counted, and the test requires zero.
 const api=fakeAnthropic();
 // The "session": answers each waiting request with what the API would have said (the same fake, called offline).
 const session=fakeAnthropic();
 const deps={db:pg.db,market:"sa" as const,woo:null,anthropicKey:"sk-test",fetchImpl:api.fetchImpl,timeBudgetMs:600_000};
 const answerAll=async()=>{
  for(const r of pg.t.brain_session_requests as {custom_id:string;params:Record<string,unknown>;answer:unknown;answered_at:string|null}[]){
   if(r.answered_at)continue;
   const res=await session.fetchImpl("https://api.anthropic.com/v1/messages",{method:"POST",headers:{},body:JSON.stringify(r.params)});
   const msg=await res.json() as {content:unknown[]};
   r.answer={content:msg.content};r.answered_at=new Date().toISOString();
  }
 };
 const advance=async(max=40)=>{let run=await step(deps,RUN);for(let i=0;i<max&&run.status==="running"&&!waitingForBatches(run);i++)run=await step(deps,RUN);return run;};
 return {...pg,api,deps,answerAll,advance};
}

describe("session mode",()=>{
 it("builds through the session: requests wait in the database, the API is never called, nothing is billed",async()=>{
  const w=world();
  let run=await w.advance();
  expect(run.stage).toBe("research");expect(waitingForBatches(run)).toBe(true);
  const waiting=w.t.brain_session_requests as {batch_id:string;custom_id:string;kind:string;run_id:string;params:{system?:unknown}}[];
  expect(waiting.length).toBeGreaterThan(0);
  expect(waiting.every(r=>isSessionBatch(r.batch_id)&&r.kind==="r"&&r.run_id===RUN&&r.params.system)).toBe(true);
  // Unanswered: the build waits and asks for nothing more.
  run=await step(w.deps,RUN);expect(waitingForBatches(run)).toBe(true);
  const asked=waiting.length;
  expect(w.t.brain_session_requests.length).toBe(asked);
  // Answer whatever waits (research waves, then pages and photo checks) until the build is done.
  for(let i=0;i<10&&run.status==="running";i++){await w.answerAll();run=await w.advance();}
  expect((w.t.brain_session_requests as {kind:string}[]).some(r=>r.kind==="c")).toBe(true);
  expect(run.status).toBe("awaiting_review");
  const selected=w.t.brain_product_analysis.filter(r=>r.stage==="selected");
  expect(selected.length).toBeGreaterThan(0);
  for(const s of selected)expect((s.content as {title?:string}).title).toBe("منتج مميز");
  // The paid API saw nothing, and every ledger line (if any) is free.
  expect(w.api.calls).toMatchObject({direct:0,batchCreates:0,research:0,page:0,pictures:0});
  expect(w.t.brain_cost_ledger.every((l:{cost_microusd:number})=>Number(l.cost_microusd)===0)).toBe(true);
 });

 it("a product the session refuses leaves the build with the reason, and is never priced",async()=>{
  const w=world();
  let run=await w.advance();
  const first=(w.t.brain_session_requests as {custom_id:string;answer:unknown;answered_at:string|null}[])[0]!;
  first.answer={refused:"branded replica"};first.answered_at=new Date().toISOString();
  await w.answerAll();
  for(let i=0;i<10&&run.status==="running";i++){run=await w.advance();await w.answerAll();}
  const [,pid,vid]=first.custom_id.split("_").map(Number);
  const row=w.t.brain_product_analysis.find((r:{product_id:number;variation_id:number})=>r.product_id===pid&&r.variation_id===vid) as {stage:string;reasons:string[];decision:unknown};
  expect(row.stage).toBe("excluded");expect(row.reasons).toContain("session_refused: branded replica");expect(row.decision??null).toBeNull();
  expect((w.t.brain_session_requests as {custom_id:string}[]).some(r=>r.custom_id===`c_${pid}_${vid}`)).toBe(false);
 });

 it("a session build may choose up to 200 products (the owner's button sends at most 50)",()=>{
  const ids=Array.from({length:250},(_,i)=>i+1);
  expect(buildProducts({build:{product_ids:ids}})!.size).toBe(200);
 });

 it("only a session's own refusal counts as a refusal",()=>{
  expect(sessionRefusal(toLine("r_1_0",{refused:"off-audience"},"m"))).toBe("off-audience");
  expect(sessionRefusal(toLine("r_1_0",null,"m"))).toBeNull();
  expect(sessionRefusal({custom_id:"r_1_0",result:{type:"errored",error:{error:{message:"overloaded"}}}})).toBeNull();
 });

 it("a refused product is an errored line, never a page",()=>{
  expect(toLine("c_1_0",{refused:"photos show another item"},"m").result).toMatchObject({type:"errored"});
  expect(toLine("c_1_0",null,"m").result.type).toBe("errored");
  const ok=toLine("r_1_0",{content:[{type:"text",text:"{}"}]},"m");
  expect(ok.result.type).toBe("succeeded");expect(ok.result.message?.usage).toEqual({input_tokens:0,output_tokens:0});
 });

 it("control files start or publish a session build, nothing else",()=>{
  expect(controlSql(JSON.stringify({action:"start",store:"sa",product_ids:[1,2]}))).toContain("brain_session_control($c$");
  expect(controlSql(JSON.stringify({action:"publish_for_studio",store:"ae",run_id:RUN,product_ids:[1]}))).toContain("brain_session_control($c$");
  expect(()=>controlSql(JSON.stringify({action:"drop",store:"sa"}))).toThrow();
  expect(()=>controlSql(JSON.stringify({action:"start",store:"xx"}))).toThrow();
 });

 it("answer files are checked before anything is written, and quoted so no JSON can break the statement",()=>{
  const b="session_00000000-0000-4000-8000-000000000000";
  expect(()=>answersOf(JSON.stringify({batch_id:"x",custom_id:"r_1_0",answer:{content:[]}}))).toThrow();
  expect(()=>answersOf(JSON.stringify({batch_id:b,custom_id:"r_1_0",answer:{}}))).toThrow();
  const list=answersOf(JSON.stringify([{batch_id:b,custom_id:"r_1_0",answer:{content:[{type:"text",text:"it's $a$ here"}]}}]));
  const sql=sqlFor(list);
  expect(sql).toContain("$aa$");expect(sql).toContain("brain_session_answer('"+b+"', 'r_1_0'");
 });
});
