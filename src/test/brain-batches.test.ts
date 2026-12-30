// Session 6: research and page writing go through the Message Batches API (half the token price), a build is advanced
// by the server without a browser, and one monthly budget stops paid work for all stores. Postgres-like fake database
// (NOT NULL, unknown columns, statement timeouts) and an Anthropic fake that rejects what the real API rejected.
import {describe,expect,it} from "vitest";
import {step,waitingForBatches,budgetRoom,RESEARCH_MAX_AGE_DAYS} from "../../supabase/functions/_shared/brain/runner.ts";
import {costOf,estimateMax,messageParams,batchId,parseBatchId,extractJson,repairJson,jsonAnswer} from "../../supabase/functions/_shared/brain/anthropic.ts";
import {fakePostgrest} from "./helpers/fake-postgrest";
import {fakeAnthropic} from "./helpers/fake-anthropic";
import {taagerRow} from "./helpers/taager-fixture";

const SETTINGS={store_code:"sa",daily_budget_microusd:10_000_000,research_model:"claude-haiku-5-5",content_model:"claude-haiku-5-5",shortlist_size:12,selection_size:6,max_searches_per_product:2,delivery_rate_bps:null,field_mapping:{},use_batches:true};
function world(over:{settings?:Record<string,unknown>;products?:number;budget?:{remaining_microusd:number}|null;ai?:Parameters<typeof fakeAnthropic>[0];trouble?:Parameters<typeof fakePostgrest>[0] extends infer O?O extends {trouble?:infer T}?T:never:never}={}){
 const pg=fakePostgrest({trouble:over.trouble,rpc:{brain_budget_state_core:()=>over.budget===undefined?{remaining_microusd:30_000_000}:over.budget}});
 pg.t.brain_settings.push({...SETTINGS,...over.settings});
 pg.t.brain_runs.push({id:"11111111-1111-4111-8111-111111111111",store_code:"sa",stage:"ingest",status:"running",cursor:{},progress:{},summary:{build:{target:4}},locked_until:null,kicks_since_save:3});
 for(let i=1;i<=(over.products??10);i++)pg.t.taager_catalog.push(taagerRow(i));
 const ai=fakeAnthropic(over.ai);
 const deps={db:pg.db,market:"sa" as const,woo:null,anthropicKey:"sk-test",fetchImpl:ai.fetchImpl,timeBudgetMs:600_000};
 const advance=async(max=60,until?:(r:Awaited<ReturnType<typeof step>>)=>boolean)=>{let run=await step(deps,"11111111-1111-4111-8111-111111111111");for(let i=0;i<max&&run.status==="running"&&!until?.(run);i++)run=await step(deps,"11111111-1111-4111-8111-111111111111");return run;};
 return {...pg,ai,deps,advance};
}

describe("batched builds",()=>{
 it("a whole build runs through batches, with no direct paid call, and is billed at half the token price",async()=>{
  const w=world();
  const run=await w.advance();
  expect(run.status).toBe("awaiting_review");expect(run.stage).toBe("review");
  // The only direct call is the audience screen: one small call per 100 shortlisted titles, before research.
  expect(w.ai.calls.direct).toBeLessThanOrEqual(1);
  expect(w.ai.calls.batchCreates).toBeGreaterThanOrEqual(2); // research, then pages (and pictures in the same batch)
  expect(w.ai.calls.research).toBeGreaterThan(0);expect(w.ai.calls.page).toBeGreaterThan(0);
  const ledger=w.t.brain_cost_ledger;
  expect(ledger.length).toBeGreaterThan(0);expect(ledger.filter(r=>r.step!=="other").every(r=>r.batch===true)).toBe(true);
  const research=ledger.find(r=>r.step==="research")!;
  // 8,000 input + 600 output + 700 cache-read tokens on Haiku at half price, plus one search at the full $0.01.
  expect(research.cost_microusd).toBe(Math.ceil((8000*100_000+600*500_000+700*10_000)/1e6*0.5)+10_000);
  const selected=w.t.brain_product_analysis.filter(r=>r.stage==="selected");
  expect(selected.length).toBeGreaterThan(0);
  for(const s of selected){expect((s.content as Record<string,unknown>).title).toBe("منتج مميز");expect((s.content as Record<string,unknown>).pending_rewrite).toBeUndefined();}
  // Nothing stays reserved once the build has ended, and the save reset the scheduler's stall counter.
  expect((run.summary as Record<string,unknown>).reserved_microusd).toBeUndefined();
  expect(w.t.brain_runs[0].kicks_since_save).toBe(0);
  // Every request carried the cached system prompt and the thinking control; none carried a temperature.
  for(const body of w.ai.seen){expect("temperature" in body).toBe(false);expect(body.thinking).toBeTruthy();}
  expect(w.ai.seen.filter(b=>Array.isArray(b.system)).every(b=>(b.system as {cache_control?:{ttl?:string}}[])[0].cache_control?.ttl==="1h")).toBe(true);
 });

 it("looks at the photos BEFORE paying for research or a page: a product with no photo fit to lead and none honest leaves the shortlist for the cleaning step, and nobody looks twice",async()=>{
  // Pictures as Taager really names them (the default fixture's names are not picture ids, so its builds skip this step).
  const pic=(i:number,k:string)=>`https://media.taager.com/${String(i).padStart(8,"0")}-0000-4000-8000-00000000000${k}.jpg`;
  const ids=(body:Record<string,unknown>)=>{const m=/in this order: ([^\n]+)\./.exec(JSON.stringify(body).replace(/\\n/g,"\n"));return m?m[1]!.split(", "):[];};
  const w=world({ai:{pictures:(_n,body)=>{const list=ids(body);const weak=/^0000000[27]-/.test(list[0]??"");
   return {content:[{type:"text",text:JSON.stringify({pictures:list.map((id,j)=>({id,kind:"clean",main:!weak,best:j===0,alt:"صورة المنتج كاملة"}))})}],usage:{input_tokens:3000,output_tokens:300},stop_reason:"end_turn"};}}});
  for(const r of w.t.taager_catalog){const i=Number(r.product_id)-1000;(r.detail as {variant:{images:string[]}}).variant.images=[pic(i,"a"),pic(i,"b")];}
  const run=await w.advance();
  expect(run.status).toBe("awaiting_review");
  const rows=w.t.brain_product_analysis as {product_id:number;stage:string;reasons:string[];research:unknown;content:{pictures?:{main_ok?:boolean}}|null;economics:{pictures?:{main_ok:boolean}}}[];
  const weak=rows.filter(r=>r.reasons.includes("no_lead_photo"));
  expect(weak.map(r=>r.product_id).sort()).toEqual([1002,1007].filter(id=>rows.some(r=>r.product_id===id&&r.economics?.pictures)));
  expect(weak.length).toBeGreaterThan(0);
  // Nothing was paid for them: no research, no page.
  for(const r of weak){expect(r.stage).toBe("excluded");expect(r.research??null).toBeNull();expect(r.content??null).toBeNull();expect(r.economics.pictures!.main_ok).toBe(false);}
  // Every page that was written carries the verdict taken before research, and the page batch asked for no second look.
  const written=rows.filter(r=>r.content&&!("error" in (r.content as object)));
  expect(written.length).toBeGreaterThan(0);
  for(const r of written)expect(r.content!.pictures?.main_ok).toBe(true);
  const judged=rows.filter(r=>r.economics?.pictures).length;
  expect(w.ai.calls.pictures).toBe(judged);
  expect((run.summary as {photo_screen?:{checked:number;no_lead_photo:number}}).photo_screen).toMatchObject({checked:judged,no_lead_photo:weak.length});
  // Not forgotten: each is named for the next steps (video frames, cleaning).
  expect((run.summary as {photo_screen:{to_clean:string[]}}).photo_screen.to_clean).toHaveLength(weak.length);
  expect(w.t.brain_cost_ledger.filter((x:{step?:string})=>x.step==="pictures")).toHaveLength(judged);
 });

 it("keeps a product whose best photo is weak but honest: it gets its page and says so (step 4, 29 Dec 2026)",async()=>{
  const pic=(i:number,k:string)=>`https://media.taager.com/${String(i).padStart(8,"0")}-0000-4000-8000-00000000000${k}.jpg`;
  const ids=(body:Record<string,unknown>)=>{const m=/in this order: ([^\n]+)\./.exec(JSON.stringify(body).replace(/\\n/g,"\n"));return m?m[1]!.split(", "):[];};
  const w=world({ai:{pictures:(_n,body)=>({content:[{type:"text",text:JSON.stringify({pictures:ids(body).map((id,j)=>({id,kind:"text",main:false,best:j===0,honest:j===1,alt:"صورة المنتج"}))})}],usage:{input_tokens:3000,output_tokens:300},stop_reason:"end_turn"})}});
  for(const r of w.t.taager_catalog){const i=Number(r.product_id)-1000;(r.detail as {variant:{images:string[]}}).variant.images=[pic(i,"a"),pic(i,"b")];}
  const run=await w.advance();
  const rows=w.t.brain_product_analysis as {reasons:string[];content:{pictures?:{main_ok?:boolean;weak?:boolean;order?:string[]}}|null}[];
  expect(rows.some(r=>r.reasons.includes("no_lead_photo"))).toBe(false);
  const written=rows.filter(r=>r.content&&!("error" in (r.content as object)));
  expect(written.length).toBeGreaterThan(0);
  for(const r of written){expect(r.content!.pictures).toMatchObject({main_ok:false,weak:true});expect(r.content!.pictures!.order![0]).toMatch(/b\.jpg$/);}
  expect((run.summary as {photo_screen:{weak_photo:number;no_lead_photo:number}}).photo_screen).toMatchObject({weak_photo:w.ai.calls.pictures,no_lead_photo:0});
 });

 it("waits for the batch without spending or re-submitting, and reserves the money while it waits",async()=>{
  const w=world({ai:{pollsBeforeEnd:3}});
  let run=await w.advance(60,r=>waitingForBatches(r));
  expect(run.stage).toBe("research");expect(waitingForBatches(run)).toBe(true);
  const created=w.ai.calls.batchCreates;
  expect(Number((run.summary as Record<string,unknown>).reserved_microusd)).toBeGreaterThan(0);
  expect((run.progress as {waiting?:{for:string}}).waiting?.for).toBe("research");
  run=await step(w.deps,run.id);run=await step(w.deps,run.id);
  expect(run.stage).toBe("research");expect(w.ai.calls.batchCreates).toBe(created);expect(w.t.brain_cost_ledger.filter((x:{step?:string})=>x.step!=="other")).toHaveLength(0);
  run=await w.advance();
  expect(run.status).toBe("awaiting_review");
 });

 it("a product whose batch answer failed, expired or never came back is set aside; the others go on",async()=>{
  const ids=[1,2,3].map(i=>batchId("r",1000+i,5000+i));
  const w=world({ai:{errored:[ids[0]],expired:[ids[1]],missing:[ids[2]]}});
  const run=await w.advance();
  expect(run.status).toBe("awaiting_review");
  const a=w.t.brain_product_analysis;
  for(const i of [1,2,3]){const r=a.find(x=>x.product_id===1000+i);if(r&&r.research)expect(["batch_errored","batch_expired","batch_no_result"].some(e=>String((r.research as {error?:string}).error).includes(e))||r.stage==="excluded"||r.stage==="killed").toBe(true);}
  expect(a.filter(r=>r.stage==="selected").length).toBeGreaterThan(0);
 });

 it("a draft that breaks a rule gets exactly one rewrite in a second batch",async()=>{
  let pages=0;
  const bad={content:[{type:"text",text:JSON.stringify({title:"منتج مميز",benefit_line:"سطر.",description:"السعر 99 ريال فقط مع ضمان سنتين.",bullets:["أ","ب","ج"],seo:{title:"منتج",meta_description:"وصف",slug:"p"},category:"home",image_alt:["صورة"],faq:[]})}],usage:{input_tokens:3000,output_tokens:1500},stop_reason:"end_turn"};
  const w=world({ai:{page:(_n,body)=>{pages++;return JSON.stringify(body.messages).includes("Fix")||JSON.stringify(body.messages).includes("fix")?null:bad;}}});
  const run=await w.advance();
  expect(run.status).toBe("awaiting_review");
  const selected=w.t.brain_product_analysis.filter(r=>r.stage==="selected");
  expect(pages).toBe(selected.length*2); // one draft + one rewrite each, never a third
  for(const s of selected)expect((s.content as Record<string,unknown>).pending_rewrite).toBeUndefined();
 });

 it("a first page answer with no readable JSON is written again in the rewrite batch instead of being lost",async()=>{
  let pages=0;
  const prose={content:[{type:"text",text:"Here is the page you asked for. I hope it helps!"}],usage:{input_tokens:3000,output_tokens:40},stop_reason:"end_turn"};
  const w=world({ai:{page:(_n,body)=>{pages++;return JSON.stringify(body.messages).includes("answer_was_not_valid_json")?null:prose;}}});
  const run=await w.advance();
  expect(run.status).toBe("awaiting_review");
  const selected=w.t.brain_product_analysis.filter(r=>r.stage==="selected");
  expect(selected.length).toBeGreaterThan(0);expect(pages).toBe(selected.length*2);
  for(const s of selected){const c=s.content as Record<string,unknown>;expect(c.title).toBe("منتج مميز");expect(c.error).toBeUndefined();expect(c.pending_rewrite).toBeUndefined();expect(c.unreadable_answer).toBeUndefined();}
  // Both answers were paid for and both are in the ledger.
  expect(w.t.brain_cost_ledger.filter((x:{step?:string})=>x.step==="content")).toHaveLength(selected.length*2);
 });
 it("reads an answer that is almost JSON: a trailing comma, or cut off before its closing brackets",async()=>{
  expect(extractJson('```json\n{"title":"منتج","bullets":["أ","ب",],}\n```')).toEqual({title:"منتج",bullets:["أ","ب"]});
  // Cut off inside the FAQ at the token limit: everything complete before the cut is kept, the open value is dropped.
  const cut='{"title":"منتج مميز","description":"وصف \\"واضح\\" وكامل.","bullets":["أ","ب"],"faq":[{"q":"سؤال؟","a":"جواب"},{"q":"سؤال ثا';
  expect(extractJson(cut)).toEqual({title:"منتج مميز",description:'وصف "واضح" وكامل.',bullets:["أ","ب"],faq:[{q:"سؤال؟",a:"جواب"}]});
  expect(repairJson('{"a":1,"b":{"c":[1,2')).toEqual({a:1,b:{c:[1]}});
  expect(repairJson("no braces here")).toBeNull();
  expect(()=>extractJson("I could not write this page.")).toThrow(/no_json_in_model_output/);
  // jsonAnswer: one more try on an unreadable answer, never on any other error, and never a third.
  let asked=0;
  const res=(text:string)=>({text,blocks:[],stop_reason:"end_turn",searchedUrls:[],metered:{model:"m",input_tokens:1,output_tokens:1,cache_read_tokens:0,cache_write_tokens:0,web_searches:0,cost_microusd:5}}) as never;
  expect(await jsonAnswer(async()=>res(++asked===1?"sorry":'{"ok":true}'),raw=>raw)).toEqual({ok:true});expect(asked).toBe(2);
  asked=0;await expect(jsonAnswer(async()=>{asked++;return res("still prose");},raw=>raw)).rejects.toThrow(/no_json_in_model_output/);expect(asked).toBe(2);
  asked=0;await expect(jsonAnswer(async()=>{asked++;return res('{"x":1}');},()=>{throw Error("bad_page");})).rejects.toThrow(/bad_page/);expect(asked).toBe(1);
 });

 it("research is reused for 30 days unless Taager's price moved since",async()=>{
  expect(RESEARCH_MAX_AGE_DAYS).toBe(30);
  const w=world();
  const now=Date.now(),day=86_400_000;
  const cached=(i:number,age:number)=>w.t.market_research_cache.push({store_code:"sa",sku:taagerRow(i).sku,research:{listings:[{retailer:"noon",url:"https://www.noon.com/p/"+i,price_minor:(120+i)*100,match:"exact",confidence:0.9}],demand_signals:[]},researched_at:new Date(now-age*day).toISOString()});
  cached(7,20);cached(8,40);cached(9,5);
  w.t.taager_catalog.find(r=>r.sku===taagerRow(9).sku)!.price_changed_at=new Date(now-2*day).toISOString(); // moved after the research
  await w.advance();
  const asked=new Set([...w.ai.batches.values()].flatMap(b=>b.requests.map(r=>parseBatchId(r.custom_id))).filter(x=>x?.kind==="r").map(x=>x!.product_id));
  const researched=(i:number)=>w.t.brain_product_analysis.find(r=>r.product_id===1000+i)?.stage;
  if(researched(7)!=="excluded")expect(asked.has(1007)).toBe(false); // 20 days old: free
  if(researched(8)!=="excluded")expect(asked.has(1008)).toBe(true);  // 40 days old: again
  if(researched(9)!=="excluded")expect(asked.has(1009)).toBe(true);  // fresh, but Taager's price moved
 });
});

describe("the monthly budget is hard",()=>{
 it("a build pauses before any paid call when the month is used up, and says which limit stopped it",async()=>{
  const w=world({budget:{remaining_microusd:0}});
  const run=await w.advance();
  expect(run.status).toBe("paused_budget");expect((run.summary as Record<string,unknown>).budget_stop).toBe("month");
  expect(w.ai.calls.batchCreates).toBe(0);expect(w.ai.calls.direct).toBe(0);expect(w.t.brain_cost_ledger).toHaveLength(0);
 });
 it("only as many products are submitted as the remaining budget covers",async()=>{
  const each=estimateMax("claude-haiku-5-5",3400,2200,2,9000,true);
  const w=world({budget:{remaining_microusd:each*3+1}});
  const run=await w.advance(60,r=>waitingForBatches(r));
  const sent=[...w.ai.batches.values()].flatMap(b=>b.requests).length;
  expect(sent).toBe(3);expect(Number((run.summary as Record<string,unknown>).reserved_microusd)).toBe(each*3);
 });
 it("the smaller of the daily cap and the month decides",async()=>{
  const w=world({settings:{daily_budget_microusd:50_000},budget:{remaining_microusd:9_000_000}});
  const r=await budgetRoom(w.deps,{id:"x",store_code:"sa",stage:"research",status:"running",cursor:{},progress:{},summary:{reserved_microusd:20_000}},w.t.brain_settings[0] as never);
  expect(r).toEqual({room:30_000,limit:"day"});
 });
});

describe("prices used for metering (docs/AI-COSTS.md)",()=>{
 it("batch halves tokens, never the search fee; a one-hour cache write costs 2x input; Sonnet reads cache at 0.05x",()=>{
  const u={input_tokens:1_000_000,output_tokens:1_000_000,server_tool_use:{web_search_requests:3}};
  expect(costOf("claude-haiku-5-5",{input_tokens:50_000,output_tokens:10_000}).cost_microusd).toBe(5_000+5_000);
  expect(costOf("claude-sonnet-5-5",u).cost_microusd).toBe(12_000_000+30_000);
  expect(costOf("claude-sonnet-5-5",u,{batch:true}).cost_microusd).toBe(6_000_000+30_000);
  expect(costOf("claude-sonnet-5-5",{cache_creation_input_tokens:1_000_000,cache_creation:{ephemeral_1h_input_tokens:1_000_000}}).cost_microusd).toBe(4_000_000);
  expect(costOf("claude-sonnet-5-5",{cache_creation_input_tokens:1_000_000}).cost_microusd).toBe(2_500_000);
  expect(costOf("claude-sonnet-5-5",{cache_read_input_tokens:1_000_000}).cost_microusd).toBe(100_000);
  expect(costOf("claude-haiku-5-5",{cache_read_input_tokens:1_000_000,input_tokens:1}).cost_microusd).toBe(50_001); // over 100k tokens: the long-prompt tier
 });
 it("the request body never carries a temperature and always controls thinking",()=>{
  const p=messageParams({model:"claude-haiku-5-5",system:"s",user:"u",maxTokens:100,cacheSystem:"1h"});
  expect(p).not.toHaveProperty("temperature");expect(p.thinking).toEqual({type:"disabled"});
  expect((p.system as {cache_control:unknown}[])[0].cache_control).toEqual({type:"ephemeral",ttl:"1h"});
  expect(messageParams({model:"claude-sonnet-5-5",system:"s",user:"u",maxTokens:100}).thinking).toEqual({type:"between_tools"});
  expect(parseBatchId(batchId("r",12,0))).toEqual({kind:"r",product_id:12,variation_id:0});
 });
});

import {decidePrice} from "../../supabase/functions/_shared/brain/economics.ts";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets.ts";
import {roomFactor,deliveredFactor,prefilterRank,type PrefilterRow} from "../../supabase/functions/_shared/brain/selection.ts";
import {researchWave} from "../../supabase/functions/_shared/brain/runner.ts";

describe("research less, but better (survival 1 in 3 -> 1 in 2)",()=>{
 const shop=(price:number,over:Record<string,unknown>={})=>({retailer:"shop"+price,url:"https://shop.test/p/"+price,price_minor:price,match:"exact" as const,confidence:0.8,credible:true,...over});
 it("the cheapest shop a little under Taager's minimum: sold at Taager's minimum instead of being dropped",()=>{
  // Invented figures in the shape of the real rejections: cost 200, Taager minimum 250, shops at 262-290 SAR.
  const d=decidePrice({inputs:{cost_minor:20000,floor_minor:25000,suggested_minor:null},competitors:[shop(26200),shop(27900),shop(29000)],m:MARKETS.sa,deliveryRateBps:3200});
  expect(d.state).toBe("priced");expect(d.taager_position).toBe("within");
  expect(d.price_minor!).toBeGreaterThanOrEqual(25000);expect(d.price_blocks_sales).toBe(false);
  expect(d.profit_delivered_minor!).toBeGreaterThan(0);
 });
 it("shops far under Taager's minimum: still not sellable, and it says so",()=>{
  const d=decidePrice({inputs:{cost_minor:8000,floor_minor:13500,suggested_minor:null},competitors:[shop(4700),shop(5000),shop(5900)],m:MARKETS.sa,deliveryRateBps:3200});
  expect(d.state==="priced"&&(d.taager_position==="below_minimum"||d.price_blocks_sales===true)).toBe(true);
 });
 it("a price above Taager's maximum comes down to it when that still earns the floor",()=>{
  const d=decidePrice({inputs:{cost_minor:30000,floor_minor:34000,suggested_minor:null,max_minor:36000},competitors:[shop(52000),shop(55000)],m:MARKETS.sa,deliveryRateBps:3200});
  expect(d.state).toBe("priced");
  if(d.taager_position==="within"){expect(d.price_minor!).toBeLessThanOrEqual(36000);expect(d.price_minor!).toBeGreaterThanOrEqual(34000);}
  else expect(d.taager_position).toBe("above_maximum"); // no price point inside Taager's range earns the floor
 });
 it("free signals rank the shortlist: a minimum far above cost, or equal to it, is researched last",()=>{
  expect(roomFactor(10000,11800)).toBe(1);expect(roomFactor(10000,14500)).toBe(0.85);expect(roomFactor(10000,18300)).toBe(0.5);expect(roomFactor(10000,10000)).toBe(0.6);
  expect(deliveredFactor(null)).toBe(1);expect(deliveredFactor(3000)).toBe(0.85);expect(deliveredFactor(6000)).toBeGreaterThan(1);expect(deliveredFactor(9000)).toBe(1.2);expect(deliveredFactor(500)).toBe(0.8);
 });
 it("the same product under two Taager ids with different pictures is researched once",()=>{
  const row=(id:number,title:string,score:number):PrefilterRow=>({product_id:id,variation_id:0,title,family_key:"f"+id,offer_kind:"single",category:"kids",stage:"shortlisted",prefilter_score:score,
   economics:{cost_minor:37500,floor_minor:42500,dedup:{sku:"S"+id,alternatives:[],first_image:"https://media.taager.com/"+id+".jpg"}},reasons:[],flags:[]}) as unknown as PrefilterRow;
  const out=prefilterRank([row(1,"سيارة كهربائية للأطفال مرسيدس سوداء 12 فولت",5),row(2,"سيارة مرسيدس كهربائية للأطفال 12 فولت مع ريموت",4),row(3,"كرسي استحمام للأطفال",3)],10);
  expect(out.find(r=>r.product_id===1)!.stage).toBe("shortlisted");
  expect(out.find(r=>r.product_id===2)!.stage).toBe("excluded");expect(out.find(r=>r.product_id===2)!.reasons.join()).toContain("near_duplicate_of:1:0");
  expect(out.find(r=>r.product_id===3)!.stage).toBe("shortlisted");
  // 4,000 candidates stay fast (the first version of the duplicate check took 29.5 s on the real Saudi file, #224).
  const many=Array.from({length:4000},(_,i)=>row(100+i,"منتج رقم "+i+" للمطبخ والمنزل",1+i/4000));
  const t=performance.now();prefilterRank(many,250);expect(performance.now()-t).toBeLessThan(1500);
 });
 it("research is bought in waves: 1.6x the target first, a top-up only when pricing left the build short",async()=>{
  expect(researchWave(5,1)).toBe(11);expect(researchWave(5,2)).toBe(5);expect(researchWave(100,1)).toBe(163);expect(researchWave(null,1)).toBe(400);
  // Target 2 from 10 products: the first wave (7 products) is enough, the other candidates are never paid for.
  const w=world();w.t.brain_runs[0].summary={build:{target:2}};
  const run=await w.advance();
  expect(run.status).toBe("awaiting_review");
  expect(w.ai.calls.research).toBeLessThanOrEqual(7);
  expect(w.t.brain_product_analysis.filter(r=>r.stage==="selected")).toHaveLength(2);
  expect(w.t.brain_product_analysis.some(r=>r.stage==="shortlisted")).toBe(false);
 });
 it("a build short of its target buys a second, smaller wave instead of stopping",async()=>{
  // Every shop price of the first products is absurdly low, so they fail the money rules; later products are fine.
  let n=0;
  const w=world({products:30,ai:{research:()=>{n++;const price=n<=8?"3":String(150+n);return {content:[{type:"web_search_tool_result",content:[{type:"web_search_result",url:"https://www.amazon.sa/dp/"+n}]},{type:"text",text:JSON.stringify({listings:[{retailer:"amazon.sa",url:"https://www.amazon.sa/dp/"+n,price,currency:"SAR",match:"exact",confidence:0.9},{retailer:"noon",url:"https://www.amazon.sa/dp/"+n,price,currency:"SAR",match:"exact",confidence:0.9}],demand_signals:[]})}],usage:{input_tokens:8000,output_tokens:600,server_tool_use:{web_search_requests:1}},stop_reason:"end_turn"};}}});
  w.t.brain_runs[0].summary={build:{target:3}}; // first wave: 8 of the 9 candidates
  const run=await w.advance(120);
  expect(run.status).toBe("awaiting_review");
  expect(Number((run.cursor as {wave?:number}).wave)).toBeGreaterThanOrEqual(2);
  expect(w.t.brain_product_analysis.filter(r=>r.stage==="selected").length).toBeGreaterThanOrEqual(1);
  expect(n).toBe(9);expect((run.cursor as Record<string,unknown>).decide_next).toBeUndefined();
 });
});

import {languageFindings} from "../../supabase/functions/_shared/brain/language-rules.ts";
describe("found when the stuck Saudi build finally ran on the server (30 Nov)",()=>{
 it("a build for the owner's chosen products researches exactly those, even when they are not the catalogue's top-ranked",async()=>{
  const w=world({products:40});
  // The weakest candidates by rank: before the fix they were cut with the shortlist and the build ended empty.
  w.t.brain_runs[0].summary={build:{target:2,product_ids:[1038,1039]}};
  const run=await w.advance();
  expect(run.status).toBe("awaiting_review");
  const asked=[...w.ai.batches.values()].flatMap(b=>b.requests.map(r=>parseBatchId(r.custom_id))).filter(x=>x?.kind==="r").map(x=>x!.product_id).sort();
  expect(asked).toEqual([1038,1039]);
  expect(w.t.brain_product_analysis.filter(r=>r.stage==="selected").map(r=>r.product_id).sort()).toEqual([1038,1039]);
 });
 it("the checker names the one word to write instead of a household dialect word",()=>{
  const f=languageFindings("سيارة أطفال مع ريموت للأهل","sa").find(x=>x.hit.includes("ريموت"));
  expect(f?.say).toBe("جهاز التحكم");
 });
});

describe("the big build (100 products from a full catalogue)",()=>{
 it("finishes on the server in small steps: batches of at most 15 research requests, never a product researched twice, no raw payload after the audit",async()=>{
  const w=world({products:900,settings:{daily_budget_microusd:50_000_000}});
  // Sections spread like a real catalogue, so the 35% section cap does not empty the shortlist.
  const cats=[553,560,570,580,590,600,610];w.t.taager_catalog.forEach((r,i)=>{(r.detail as {categoryId:number}).categoryId=cats[i%cats.length];});
  w.t.brain_runs[0].summary={build:{target:100}};
  const run=await w.advance(400);
  expect(run.status).toBe("awaiting_review");
  const research=[...w.ai.batches.values()].map(b=>b.requests.filter(r=>r.custom_id.startsWith("r_")));
  expect(Math.max(...research.map(r=>r.length))).toBeLessThanOrEqual(15);
  const ids=research.flat().map(r=>r.custom_id);expect(new Set(ids).size).toBe(ids.length);
  const selected=w.t.brain_product_analysis.filter(r=>r.stage==="selected").length;
  expect(selected).toBeGreaterThan(0);expect(ids.length).toBeLessThanOrEqual(400);
  // What was paid for, per page that came out: the figure docs/AI-COSTS.md is about.
  const spent=w.t.brain_cost_ledger.reduce((s,r)=>s+Number(r.cost_microusd),0);
  expect(spent/selected).toBeLessThan(80_000);
  expect(w.log.filter(l=>l.table==="supplier_offers"&&l.op==="select"&&/product_id=in/.test(l.q??"")).every(l=>!/[,=]raw(&|,|$)/.test(l.q??""))).toBe(true);
 },30_000);
});

import {recheckPages} from "../../supabase/functions/_shared/brain/runner.ts";
describe("a flag that no longer applies stops blocking a page (free re-check)",()=>{
 it("clears a stale flag, keeps a real one, never changes the page text",async()=>{
  const w=world();const run=await w.advance();
  const pages=w.t.brain_product_analysis.filter(r=>r.stage==="selected");
  expect(pages.length).toBeGreaterThanOrEqual(2);
  const stale=pages[0],real=pages[1];
  const honest=[...((stale.content as {issues:string[]}).issues)];
  (stale.content as Record<string,unknown>).issues=[...honest.filter(x=>x!=="needs_fix"),"spelling","needs_fix"]; // "spelling": a flag the checker does not raise for this page
  Object.assign(real.content as Record<string,unknown>,{description:"هذا المنتج حلو كتير وبس.",issues:[]});       // dialect the checker must find
  const text=JSON.stringify((stale.content as {description:string;title:string;bullets:string[]}).description+(stale.content as {title:string}).title);
  const calls=w.ai.calls.direct+w.ai.calls.batchCreates;
  const r=await recheckPages(w.deps,run.id);
  expect(r.checked).toBe(pages.length);
  expect((stale.content as {issues:string[]}).issues).not.toContain("spelling");
  expect((stale.content as {issues:string[]}).issues.slice().sort()).toEqual(honest.slice().sort());
  expect((real.content as {issues:string[]}).issues).toEqual(expect.arrayContaining(["wrong_dialect","needs_fix"]));
  expect(JSON.stringify((stale.content as {description:string}).description+(stale.content as {title:string}).title)).toBe(text);
  expect(w.ai.calls.direct+w.ai.calls.batchCreates).toBe(calls); // no AI call
 });
});

describe("audience screen",()=>{
 it("parses the products to drop and ignores anything out of range",async()=>{
  const {parseAudience,audiencePrompt}=await import("../../supabase/functions/_shared/brain/selection");
  const m=parseAudience({drop:[{i:0,why:"petrol generator"},{i:7,why:"x"},{i:"2"}]},3);
  expect([...m.keys()]).toEqual([0]);expect(m.get(0)).toBe("petrol generator");
  expect(audiencePrompt(["مولد كهرباء بنزين","مرطب يدين"]).user).toContain("1: مرطب يدين");
 });
 it("the word list now stops the products that reached the store on 30 Nov",async()=>{
  const {audienceCheck}=await import("../../supabase/functions/_shared/brain/selection");
  for(const t of ["مولد كهربائي بنزين 8 كيلو واط","جزازة عشب كهربائية لاسلكية","مضخة مياه سطحية 0.5 حصان","مجهر رقمي بشاشة 7 بوصة"])
   expect(audienceCheck({title:t})).toContain("off_brand");
  // 10 Dec 2026: the store is for everyone. Men's and car products and household hand tools are no longer left out;
  // power tools and vehicle parts are; phones, tablets and drones are kills; fashion is a kill.
  const {riskCheck,fashionCheck,mapCategory}=await import("../../supabase/functions/_shared/brain/selection");
  for(const t of ["ماكينة حلاقة رجالية قابلة للشحن","حامل هاتف مغناطيسي للسيارة","طقم مفكات 32 قطعة","سلم تلسكوبي من الألمنيوم","زيت لحية للرجال"])expect(audienceCheck({title:t})).toEqual([]);
  // Fill-week rule 3 (owner, 20 Dec 2026): power tools, dash cams and gaming gear are open; a games console, CCTV, car
  // parts and smartwatches stay closed.
  for(const t of ["دريل كهربائي لاسلكي 21 فولت","منشار كهربائي ترددي","سماعة رأس جيمنج مع ميكروفون","ستاند شحن ليد تحكم PS5","قاعدة شحن مزدوجة لذراع تحكم بلايستيشن 5","كاميرا داش كام للسيارة بدقة 4K","كاميرا مراقبة للسيارة أمامية وخلفية","Dash Cam 1080p"])expect(audienceCheck({title:t}),t).toEqual([]);
  for(const t of ["جهاز بلايستيشن 5 سليم","Xbox Series X console","PS5 اصدار ديجيتال"])expect(audienceCheck({title:t}),t).toContain("game_console");
  for(const t of ["سيستم كاميرات مراقبة 4 كاميرات","كاميرا مراقبة لاسلكية للمنزل","CCTV camera system 8 channel"])expect(audienceCheck({title:t}),t).toContain("off_brand");
  expect(audienceCheck({title:"إطارات سيارة مقاس 15"})).toContain("vehicle_parts");
  // Tyre care and tyre pumps are car accessories (owner, 20 Dec 2026).
  for (const title of ["• ضاغط هواء محمول لنفخ الاطارات - Portable air compressor to inflate tires",
    "• رافعة سيارة مزودة ب بمنفاخ للاطارات", "كمبروسر و باوربانك", "دريل كفرات لاسيلكي", "ملمع اطارات السيارة",
    "• عرض حبتين رقع إطار الكفرات", " Tire Repair Plugs – 10 Pieces", "• منفاخ اطارات مزود بباور بانك للجوال", " 288W Car Tire Air Compressor with 6-Month Warranty ",
    "ماطور هواء لكفرات السيارة بقوة 288 واط وضمان عام", "•  ماتور هواء لكفرات السيارة"]) {
    expect(audienceCheck({title})).toEqual([]);
  }
  // An anti-theft lock is an accessory (owner, 24 Dec 2026); a motorcycle or its parts are not.
  expect(audienceCheck({title:"قفل ضد السرقه لجادون الموتوسيكل"})).toEqual([]);
  expect(audienceCheck({title:"مرايات موتوسيكل"})).toContain("vehicle_parts");
  expect(audienceCheck({title:"كمبروسر هواء 50 لتر"})).toContain("off_brand");
  expect(audienceCheck({title:"زيت محرك 4 لتر"})).toContain("vehicle_parts");
  const kills=(title:string)=>riskCheck({title,categories:[],description:""}).kills;
  expect(kills("تابلت SU16 بشاشة 9 بوصات")).toContain("phones_drones");expect(kills("درون بكاميرا 4K")).toContain("phones_drones");
  expect(kills("حامل جوال للسيارة")).toEqual([]);
  for(const t of ["ساعة ذكية T900 Ultra","جديد ساعة ذكية مقاومة للماء","Smart Watch Series 9"])expect(kills(t),t).toContain("smartwatch");
  for(const t of ["دريل كهربائي لاسلكي 21 فولت","سماعة رأس جيمنج مع ميكروفون","ستاند شحن ليد تحكم PS5","كاميرا داش كام للسيارة","شاحن ساعة ذكية مغناطيسي"])expect(kills(t),t).toEqual([]);
  for(const t of ["عباية هودي سوداء، مقاس XL","حقيبة يد جلدية بقفل بصمة","4 أحجبة شيفون","سواران ذهبيان بسلسلة عملات","نظارات شمسية بإطار معدني","حذاء رياضي خفيف","غطاء حذاء من السيليكون، مقاس L","خاتم تسبيح ذكي، مقاس 19","محفظة جلدية رجالية","ساعة يد كوارتز","ساعة ذكية مع سماعات","ساعة ذكية A8 MAX مع سماعات لاسلكية","حزام وجه على شكل حرف V","حزام شد البطن","مصحح الظهر والأكتاف"])expect(fashionCheck({title:t}),t).toBe(true);
  for(const t of ["منظم أحذية بطابقين","خزانة ملابس ببابين","غسالة ملابس صغيرة","مجفف أحذية كهربائي","كريم تنظيف الأحذية البيضاء","ساعة حائط رقمية","لوح تمارين متعدد مع أشرطة مقاومة","حزام أمان للسيارة","وسادة تدليك الرقبة بالتسخين وشد الرقبة","جوارب تقشير القدمين","حقيبة أم كبيرة لمستلزمات الطفل","كرسي تخييم مع حقيبة حمل","قفازات مطبخ سيليكون","مرتبة مقاس 200 سم","خاتم تسبيح إلكتروني بعدّاد"])expect(fashionCheck({title:t}),t).toBe(false);
  expect(kills("عباية سوداء")).toContain("fashion");
  expect(mapCategory({title:"ماكينة حلاقة رجالية",categories:[]})).toBe("grooming");expect(mapCategory({title:"مكنسة روبوت ذكية للمنزل",categories:[]})).toBe("appliances");
  expect(mapCategory({title:"حامل هاتف للسيارة",categories:[]})).toBe("car");expect(mapCategory({title:"بخاخ منظف الدهون للمطبخ",categories:[]})).not.toBe("fashion");
  expect(audienceCheck({title:"مرتبة تدليك حراري لكامل الجسم"})).toEqual([]);
 });
});

import {reviseFromReviews} from "../../supabase/functions/_shared/brain/runner.ts";
import {WRITER_RULES_VERSION} from "../../supabase/functions/_shared/brain/prompts.ts";
describe("what the shopper review finds goes back to the page writer",()=>{
 // A page the checker finds nothing wrong with (three questions, nothing invented).
 const CLEAN={title:"منتج مميز",benefit_line:"يرتّب يومك بخطوة بسيطة.",description:"وصف عربي واضح.",bullets:["فائدة أولى","فائدة ثانية","فائدة ثالثة"],
  faq:[{q:"هل هو سهل؟",a:"نعم، سهل الاستخدام."},{q:"هل يناسب البيت؟",a:"نعم، يناسب البيت."},{q:"هل يحتاج تركيب؟",a:"لا يحتاج تركيبا."}],
  seo:{title:"منتج مميز",meta_description:"وصف",slug:"product"},category:"home"};
 async function published(over:Parameters<typeof world>[0]={}){
  const w=world({...over,ai:{page:()=>({content:[{type:"text",text:JSON.stringify(CLEAN)}],usage:{input_tokens:3000,output_tokens:1500},stop_reason:"end_turn"})}});const run=await w.advance();
  const page=w.t.brain_product_analysis.find(r=>r.stage==="selected")!;
  page.owner_decision="approved";
  const sku=String(w.t.taager_catalog.find(t=>t.product_id===page.product_id)!.sku);
  const listing={store_code:"sa",listing_id:"aaaaaaaa-1111-4111-8111-111111111111",variant_id:"bbbbbbbb-1111-4111-8111-111111111111",sku,taager_product_id:page.product_id,taager_variant_id:page.variation_id,
   run_id:run.id,price_minor:14900,category:"home",page:{},media:[],updated_at:"2026-12-02T08:00:00Z"};
  (w.t.brain_listings ??= []).push(listing);
  const shelf={id:listing.listing_id,store_code:"sa",status:"published",slug:"product-1"};
  (w.t.country_listings ??= []).push(shelf);
  const review={listing_id:listing.listing_id,reviewed_at:"2026-12-02T09:00:00Z",verdict:"fix",problems:[{kind:"unsupported_claim",severity:"major",detail:"The page says «2 لتر» per pot; the supplier says 1 litre per pot.",fix:"Write 1 litre per pot."},
   {kind:"other",severity:"minor",detail:"The page never names the lid colour (MINOR-MARKER)."}]};
  const replaced:Record<string,unknown>[]=[];const pauses:Record<string,unknown>[]=[];const unpauses:Record<string,unknown>[]=[];
  const db={...w.db,rpc:async(fn:string,args:Record<string,unknown>)=>{
   if(fn==="listing_review_latest_core")return [review];
   if(fn==="brain_pause_listing"){pauses.push(args);return true;}
   if(fn==="brain_unpause_listing"){unpauses.push(args);return true;}
   if(fn==="brain_revise_page_core"){replaced.push(args);return {updated:1,published:0,skipped:[]};}
   return w.db.rpc(fn,args as never);}} as typeof w.db;
  return {w,run,page,listing,shelf,review,replaced,pauses,unpauses,deps:{...w.deps,db}};
 }
 it("rewrites the page with the reviewer's findings and replaces it only when the checker finds nothing",async()=>{
  const x=await published();
  (x.page.content as Record<string,unknown>).pictures={verdicts:[{id:"a.jpg",kind:"clean",main:true,alt:"قدران أسودان مع غطاءين زجاجيين"}]};
  const before=x.w.ai.calls.page;
  const r=await reviseFromReviews(x.deps);
  expect(r.revised).toEqual([x.listing.sku]);
  expect(x.w.ai.calls.page).toBe(before+1);
  // The writer was told exactly what the reviewer found.
  const sent=JSON.stringify(x.w.ai.seen.at(-1));
  expect(sent).toContain("shopper_review");expect(sent).toContain("1 litre per pot");
  expect(sent).not.toContain("MINOR-MARKER"); // a minor finding is not sent to the writer
  expect(sent).toContain("قدران أسودان مع غطاءين زجاجيين"); // what the photos show reaches the writer
  const c=x.replaced[0]!.p_content as Record<string,unknown>;
  expect(x.replaced[0]!.p_listing).toBe(x.listing.listing_id);
  expect(c.issues).toEqual([]);expect(c.revised_for_review).toBe(x.review.reviewed_at);expect(c.review_revisions).toBe(1);
  expect(x.w.t.brain_cost_ledger.some(l=>String(l.item_ref).startsWith("revise:"))).toBe(true);
 },30_000);
 it("facts the store confirmed by hand reach every rewrite (6 Dec: the sofa's random design was dropped)",async()=>{
  const x=await published();
  (x.listing as Record<string,unknown>).extras={page_facts:["يصلك شكل واحد من الأشكال الظاهرة في الصور، ويُحدَّد عشوائيًا."," ",7]};
  await reviseFromReviews(x.deps);
  const sent=JSON.stringify(x.w.ai.seen.at(-1));
  expect(sent).toContain("MUST stay on the page");expect(sent).toContain("يُحدَّد عشوائيًا");
  const {pageFacts}=await import("../../supabase/functions/_shared/brain/page-review.ts");
  expect(pageFacts({page_facts:["أ"," ",3,"ب"]})).toEqual(["أ","ب"]);expect(pageFacts(null)).toEqual([]);
 },30_000);
 it("never rewrites a product taken off the store (retired, 4 Dec)",async()=>{
  const x=await published();
  x.shelf.status="suspended";
  const before=x.w.ai.calls.page;
  const r=await reviseFromReviews(x.deps);
  expect(r.revised).toEqual([]);expect(r.skipped).toEqual([]);expect(x.w.ai.calls.page).toBe(before);
 },30_000);
 it("never rewrites a retired product even if its shelf says published (4 Dec)",async()=>{
  const x=await published();
  (x.listing as Record<string,unknown>).paused={by:"claude",kind:"retired",reason:"photos contradict the product",at:"2026-12-04T15:00:00Z"};
  const before=x.w.ai.calls.page;
  const r=await reviseFromReviews(x.deps);
  expect(r.revised).toEqual([]);expect(r.unpaused??[]).toEqual([]);expect(r.settled??[]).toEqual([]);expect(x.w.ai.calls.page).toBe(before);
 },30_000);
 it("the writer has a fixed safety line for adult devices when the supplier gives none (4 Dec)",async()=>{
  const {readFileSync}=await import("node:fs");
  const src=readFileSync("supabase/functions/_shared/brain/prompts.ts","utf8");
  for(const line of ["توقّف عن الاستخدام إذا شعرت بألم أو دوار","لا تستخدمه على جلد مجروح أو متهيّج","لا تتركه يعمل دون مراقبة","استخدمه في مكان جيد التهوية"])expect(src).toContain(line);
  expect(WRITER_RULES_VERSION).toBe("2026-12-10a");
  // A set piece that is itself a pack keeps the supplier's quantity and says what it holds (4 Dec: lunch-box set).
  expect(src).toContain("طقم 3 علب غداء مع حقيبة عازلة");
  expect(readFileSync("supabase/functions/_shared/brain/page-review.ts","utf8")).toContain("Never ask to split a pack into pieces");
 });
 it("settles a review left with only photo or offer findings by the rules, for free, and brings a paused page back (4 Dec)",async()=>{
  const x=await published();
  x.review.problems=[{kind:"wrong_photo",where:"photos",severity:"major",detail:"The lead photo shows a UK plug.",fix:"Use another photo."} as never,
   {kind:"weak_offer",where:"offer",severity:"major",detail:"3 for 549 saves 12%.",fix:"Deepen the deal."} as never];
  (x.listing as Record<string,unknown>).paused={at:"2026-12-02T08:00:00Z",by:"brain",kind:"page"};
  const before=x.w.ai.calls.page;
  const r=await reviseFromReviews(x.deps);
  expect(r.settled).toEqual([x.listing.sku]);expect(r.unpaused).toEqual([x.listing.sku]);expect(r.revised).toEqual([]);
  expect(x.w.ai.calls.page).toBe(before); // nothing rewritten, nothing paid
  const row=x.w.t.listing_reviews.at(-1)!;
  expect(row.verdict).toBe("ok");expect(row.model).toBe("rules");expect((row.problems as {severity:string}[]).every(p=>p.severity==="minor")).toBe(true);
 },30_000);
 it("does not pay twice for the same review, stops after two rewrites, and skips a page changed since its review",async()=>{
  const x=await published();
  (x.page.content as Record<string,unknown>).revised_for_review=x.review.reviewed_at;
  expect((await reviseFromReviews(x.deps)).skipped[0]!.reason).toMatch(/already rewritten/);
  (x.page.content as Record<string,unknown>).revised_for_review="earlier";(x.page.content as Record<string,unknown>).review_revisions=2;
  (x.page.content as Record<string,unknown>).review_rules=WRITER_RULES_VERSION;
  // Out of tries with a major finding: the page comes off the store (brain pause, with the finding as the reason).
  expect((await reviseFromReviews(x.deps)).paused).toEqual([x.listing.sku]);
  expect(x.pauses[0]!.p_listing).toBe(x.listing.listing_id);expect(String(x.pauses[0]!.p_reason)).toContain("1 litre per pot");
  expect(String(x.pauses[0]!.p_reason)).not.toContain("MINOR-MARKER");
  // Already paused: nothing more to do.
  Object.assign(x.listing,{paused:{by:"brain",at:"2026-12-02T08:00:00Z"}});
  expect((await reviseFromReviews(x.deps)).skipped[0]!.reason).toMatch(/rewritten 2 times/);
  delete (x.listing as Record<string,unknown>).paused;
  (x.page.content as Record<string,unknown>).review_rules="older rules"; // the writer's rules changed since: new tries
  expect((await reviseFromReviews(x.deps)).revised).toEqual([x.listing.sku]);
  expect((x.replaced.at(-1)!.p_content as Record<string,unknown>).review_revisions).toBe(1);
  x.replaced.length=0;(x.page.content as Record<string,unknown>).revised_for_review=x.review.reviewed_at;delete (x.page.content as Record<string,unknown>).revision_issues;
  x.listing.updated_at="2026-12-02T10:00:00Z"; // the page changed after the review: the next review reads it first
  const r=await reviseFromReviews(x.deps);
  expect(r.skipped).toEqual([]);expect(r.revised).toEqual([]);expect(x.replaced).toEqual([]);
 },30_000);
 it("a page paused because of its review is still rewritten (pausing does not change what the page says)",async()=>{
  const x=await published();
  Object.assign(x.listing,{updated_at:"2026-12-02T09:30:00.123Z",paused:{by:"brain",at:"2026-12-02T09:30:00.123Z"}});
  expect((await reviseFromReviews(x.deps)).revised).toEqual([x.listing.sku]);
 },30_000);
 it("a rewrite the checker still flags leaves the live page alone and is recorded",async()=>{
  const bad={content:[{type:"text",text:JSON.stringify({title:"منتج مميز",benefit_line:"سطر.",description:"هذا المنتج حلو كتير وبس.",bullets:["أ","ب","ج"],seo:{title:"منتج",meta_description:"وصف",slug:"p"},category:"home",faq:[]})}],usage:{input_tokens:3000,output_tokens:1500},stop_reason:"end_turn"};
  const x=await published();
  const n0=x.w.ai.calls.page;
  const deps={...x.deps,fetchImpl:fakeAnthropicWith(x,bad,n0)};
  const r=await reviseFromReviews(deps);
  expect(r.still_flagged).toEqual([x.listing.sku]);expect(x.replaced).toEqual([]);
  expect((x.page.content as Record<string,unknown>).revised_for_review).toBe(x.review.reviewed_at);
  expect((x.page.content as Record<string,unknown>).revision_issues).toEqual(expect.arrayContaining(["needs_fix"]));
  // The page did not change, so no new review comes: the same review gets its second (and last) try.
  const again=await reviseFromReviews(deps);
  expect(again.still_flagged).toEqual([x.listing.sku]);expect((x.page.content as Record<string,unknown>).review_revisions).toBe(2);expect((x.page.content as Record<string,unknown>).review_rules).toBe(WRITER_RULES_VERSION);
  expect((await reviseFromReviews(deps)).paused).toEqual([x.listing.sku]);
 },30_000);
 it("the second try is told WHICH invented claim to remove, and an answer with no JSON gets one more try",async()=>{
  const invented={content:[{type:"text",text:JSON.stringify({...CLEAN,bullets:["فائدة أولى","فائدة ثانية","جهاز طبي معتمد"]})}],usage:{input_tokens:3000,output_tokens:1500},stop_reason:"end_turn"};
  const noJson={content:[{type:"text",text:"Here is the page you asked for."}],usage:{input_tokens:3000,output_tokens:20},stop_reason:"end_turn"};
  const clean={content:[{type:"text",text:JSON.stringify(CLEAN)}],usage:{input_tokens:3000,output_tokens:1500},stop_reason:"end_turn"};
  const x=await published();
  const bodies:string[]=[];const replies=[noJson,invented,clean];
  const f=(async(_u:unknown,init?:{body?:string})=>{bodies.push(String(init?.body??""));return new Response(JSON.stringify(replies.shift()??clean),{status:200});}) as unknown as typeof fetch;
  const r=await reviseFromReviews({...x.deps,fetchImpl:f});
  expect(r.revised).toEqual([x.listing.sku]);
  expect(bodies).toHaveLength(3);
  expect(bodies[2]).toContain("remove this, it is not in the supplier");
 },30_000);
});
function fakeAnthropicWith(_x:unknown,reply:unknown,_n:number){
 return (async()=>new Response(JSON.stringify(reply),{status:200})) as unknown as typeof fetch;
}

describe("web search location (6 Dec 2026)",()=>{
 it("names the searcher's country only where the tool serves it: UAE, Oman, Egypt and Iraq were refused",()=>{
  const tool=(country:string)=>(messageParams({model:"claude-haiku-5-5",system:"s",user:"u",maxTokens:100,webSearch:{maxUses:2,country}}).tools as {user_location?:{country:string}}[])[0]!;
  expect(tool("SA").user_location).toEqual({type:"approximate",country:"SA"});
  for(const c of ["AE","OM","EG","IQ"])expect(tool(c).user_location,c).toBeUndefined();
 });
});

describe("a refused research batch (6 Dec 2026)",()=>{
 it("stops the build with the API's reason instead of pricing every product as if no shop sold it",async()=>{
  const ids=Array.from({length:10},(_,k)=>batchId("r",1001+k,5001+k));
  const w=world({ai:{errored:ids}});
  const run=await w.advance();
  expect(run.status).toBe("failed");
  expect(String((run as {error?:string}).error)).toMatch(/Research was refused for every product/);
  expect(w.t.brain_product_analysis.filter(r=>r.stage==="selected"&&r.content)).toHaveLength(0);
  expect(w.ai.calls.page).toBe(0);
 });
});

describe("similar items never lift a price (6 Dec 2026)",()=>{
 it("one similar slicer at 19 OMR does not price a 7.5 OMR hand grater at 18.9",async()=>{
  const {decidePrice}=await import("../../supabase/functions/_shared/brain/economics.ts");
  const {MARKETS}=await import("../../supabase/functions/_shared/brain/markets.ts");
  const similar={retailer:"Noon Oman",url:"https://www.noon.com/x",price_minor:19070,match:"similar" as const,confidence:0.5,credible:true};
  const d=decidePrice({inputs:{cost_minor:6500,floor_minor:7500,suggested_minor:null},competitors:[similar],m:MARKETS.om,deliveryRateBps:3367});
  const none=decidePrice({inputs:{cost_minor:6500,floor_minor:7500,suggested_minor:null},competitors:[],m:MARKETS.om,deliveryRateBps:3367});
  expect(d.price_minor).toBe(none.price_minor);
  expect(d.price_minor!).toBeLessThan(12000);
  // The same shop selling THIS product still sets the price.
  const exact=decidePrice({inputs:{cost_minor:6500,floor_minor:7500,suggested_minor:null},competitors:[{...similar,match:"exact" as const,confidence:0.8}],m:MARKETS.om,deliveryRateBps:3367});
  expect(exact.price_minor!).toBeGreaterThan(d.price_minor!);
 });
});
