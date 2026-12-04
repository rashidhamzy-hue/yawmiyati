import {describe,expect,it} from "vitest";
import {parseReview,REVIEW_SYSTEM,reviewLivePages,shopperView,supplierText} from "../../supabase/functions/_shared/brain/page-review";
import type {Db} from "../../supabase/functions/_shared/brain/db";

// The shopper's review of live pages (2 Dec 2026): the boxing set's second piece was a "volleyball".
const piece="cf39cf2d-c786-44c6-b154-b73918a97b15.png",lead="6464fc05-b0bb-45f5-8705-3d2c3fab60dc.jpg";
const page={page:{title:"مدرب ملاكمة إلكتروني مع لعبة كرة طائرة هدية",bullets:["يعمل بالبلوتوث"],in_box:["مدرب ملاكمة","لعبة كرة طائرة"],specs:[]},
 images:[{id:lead}],bundle:[{name:"مدرب ملاكمة",what:null,quantity:1,image:lead},{name:"لعبة كرة طائرة",what:null,quantity:1,image:piece}],
 quantity_offers:[],sale:null,daily:null,delivery_included:false,free_delivery:true};
const hide={verdict:"hide",problems:[{kind:"mistranslation",where:"set",detail:"«لعبة كرة طائرة» means volleyball; the supplier's piece is a flying ball toy.",fix:"Call it «كرة سحرية تطير وتعود إلى اليد»."}]};

describe("shopper review: reading the model's answer",()=>{
 it("keeps known kinds, refuses an empty complaint and turns 'ok with problems' into 'fix'",()=>{
  expect(parseReview(hide)).toEqual({...hide,problems:hide.problems.map(p=>({...p,severity:"major"}))});
  // Only major problems make a page "fix": a page with only minor ones is "ok" (the minor ones are kept for reading).
  const minorOnly=parseReview({verdict:"fix",problems:[{kind:"other",severity:"minor",detail:"The page does not mention the 7-day warranty."}]})!;
  expect(minorOnly.verdict).toBe("ok");expect(minorOnly.problems).toHaveLength(1);
  expect(parseReview({verdict:"fix",problems:[{kind:"other",severity:"minor",detail:"Vague wording."},{kind:"unsupported_claim",severity:"major",detail:"Says 2 litres; the box says 1L+1L."}]})!.verdict).toBe("fix");
  expect(parseReview({verdict:"ok",problems:[]})).toEqual({verdict:"ok",problems:[]});
  // Offers are judged by the offer rules and the price audit; photos by the picture step: notes, not text rewrites (4 Dec).
  expect(parseReview({verdict:"ok",problems:[{kind:"weak_offer",detail:"Saves 3%."}]})!.verdict).toBe("ok");
  expect(parseReview({verdict:"fix",problems:[{kind:"wrong_photo",where:"photos",severity:"major",detail:"The lead photo shows a UK plug."}]})!.verdict).toBe("ok");
  // ...unless the model hides the page: a photo of a different item still takes it off.
  expect(parseReview({verdict:"hide",problems:[{kind:"wrong_photo",where:"photos",severity:"major",detail:"The lead photo shows a different product."}]})!.verdict).toBe("hide");
  // After a rewrite, a NEW major finding is a note; a previous one still there keeps the page "fix" (a page settles).
  const prev=[{kind:"unsupported_claim" as const,where:"faq"}];
  expect(parseReview({verdict:"fix",problems:[{kind:"confusing_text",where:"specs",severity:"major",detail:"«طول» for a round tub is unclear."}]},prev)!.verdict).toBe("ok");
  expect(parseReview({verdict:"fix",problems:[{kind:"unsupported_claim",where:"faq",severity:"major",detail:"Still says dishwasher safe."}]},prev)!.verdict).toBe("fix");
  expect(parseReview({verdict:"hide",problems:[]})).toBeNull();
  expect(parseReview({verdict:"maybe"})).toBeNull();
  expect(parseReview({verdict:"fix",problems:[{kind:"made_up",detail:"x"}]})!.problems[0]!.kind).toBe("other");
  // Entries that say nothing is wrong are dropped (first live run); a verdict left with no real problem is not trusted.
  const noisy={verdict:"fix",problems:[{kind:"other",detail:"The lead photo shows the machine clearly, matching the title, so no wrong-photo problem."},
   {kind:"title_mismatch",detail:"The title is consistent with the 2-piece set; no mismatch found."},{kind:"wrong_photo",detail:"The lead photo shows the neck massager, not the leg device."}]};
  expect(parseReview(noisy)!.problems.map(p=>p.kind)).toEqual(["wrong_photo"]);
  expect(parseReview({verdict:"fix",problems:[{kind:"other",detail:"The specs are consistent with the supplier data."}]})).toEqual({verdict:"ok",problems:[]});
 });
 it("shows the model what the shopper sees: price, pieces with their lines, the lead photo and every piece's photo",()=>{
  const {view,images}=shopperView(page,49900);
  expect(view).toMatchObject({title:page.page.title,price_minor:49900,set_pieces:[{name:"مدرب ملاكمة",quantity:1},{name:"لعبة كرة طائرة",quantity:1}]});
  expect(images).toEqual(["https://media.taager.com/"+lead,"https://media.taager.com/"+lead,"https://media.taager.com/"+piece]);
 });
});

describe("shopper review of live pages",()=>{
 function world(answer:unknown,opts:{reviewedAt?:string}={}){
  const inserts:{table:string;row:any}[]=[],rpcs:{fn:string;args:any}[]=[],sent:any[]=[];
  const db={
   select:async(table:string,q:string)=>{
    if(table==="country_listings")return [{id:"L1",slug:"boxing"}];
    if(table==="brain_listings")return [{listing_id:"L1",sku:"BOX",updated_at:(opts as {updatedAt?:string}).updatedAt??"2026-12-02T08:00:00Z",...((opts as {pageChangedAt?:string}).pageChangedAt?{page_changed_at:(opts as {pageChangedAt?:string}).pageChangedAt}:{}),paused:(opts as {paused?:unknown}).paused??null,price_minor:29900,
      page:(page as {page:unknown}).page,media:(page as {images:unknown}).images,extras:{bundle:(page as {bundle:unknown}).bundle}},{listing_id:"L2",sku:"OFF",updated_at:"2026-12-02T08:00:00Z",paused:null,price_minor:100}];
    if(table==="listing_reviews")return opts.reviewedAt?[{listing_id:"L1",reviewed_at:opts.reviewedAt,verdict:(opts as {lastVerdict?:string}).lastVerdict??"ok",problems:(opts as {lastProblems?:unknown[]}).lastProblems??[]}]:[];
    if(table==="public_snapshot"&&(opts as {snapshotAt?:string}).snapshotAt)return [{built_at:(opts as {snapshotAt?:string}).snapshotAt}];
    if(table==="public_snapshot_pages"&&(opts as {snapshotAt?:string}).snapshotAt)return [{page}];
    if(table==="taager_catalog")return q.includes("sku=in.")?[{sku:"P2",name:"Magic Flying Ball Toy",listing:{},detail:{description:"تطير وتعود ليدك مثل البوميرانج"}}]
     :[{sku:"BOX",name:"Boxing set",listing:{},detail:{variant:{bundleItems:[{sku:"P1",quantity:1},{sku:"P2",quantity:1}]}}}];
    throw Error("unexpected "+table);},
   insert:async(table:string,row:unknown)=>{inserts.push({table,row});return [];},
   rpc:async(fn:string,args:unknown)=>{rpcs.push({fn,args});
    if(fn==="brain_budget_state_core")return {remaining_microusd:20_000_000};
    if(fn==="public_product_page_live_one"){if((opts as {liveTimeouts?:number}).liveTimeouts&&(opts as {liveTimeouts:number}).liveTimeouts-->0)throw Error('db_POST_rpc/public_product_page_live_one_500: {"code":"57014"}');return page;}
    if(fn==="brain_pause_listing"||fn==="brain_unpause_listing")return true;
    throw Error(fn);},
  } as unknown as Db;
  const fetchImpl=(async(_u:string,init:{body:string})=>{sent.push(JSON.parse(init.body));
   return new Response(JSON.stringify({content:[{type:"text",text:JSON.stringify(answer)}],usage:{input_tokens:2500,output_tokens:150},stop_reason:"end_turn"}),{status:200});}) as unknown as typeof fetch;
  return {db,fetchImpl,inserts,rpcs,sent};
 }
 it("reviews only published pages, gives the model the supplier's own data for each piece, saves the verdict and pauses a misleading page",async()=>{
  const w=world(hide);
  const r=await reviewLivePages({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl,act:true});
  expect(r).toMatchObject({reviewed:1,hide:1,paused:["BOX"],failed:0});
  expect(w.sent).toHaveLength(1); // L2 is not on the store
  expect(JSON.stringify(w.sent[0])).toContain("Magic Flying Ball Toy");expect(JSON.stringify(w.sent[0])).toContain("البوميرانج");
  expect(w.inserts.find(i=>i.table==="listing_reviews")!.row).toMatchObject({store_code:"sa",listing_id:"L1",verdict:"hide"});
  expect(w.inserts.find(i=>i.table==="brain_cost_ledger")!.row).toMatchObject({step:"review",item_ref:"review:BOX"});
  expect(w.rpcs.find(c=>c.fn==="brain_pause_listing")!.args.p_reason).toMatch(/^Shopper review: .*volleyball/);
 });
 it("changes nothing on the store without 'act', and skips a page already reviewed since its last change",async()=>{
  const w=world(hide);
  await reviewLivePages({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl});
  expect(w.rpcs.some(c=>c.fn==="brain_pause_listing")).toBe(false);
  const fresh=world(hide,{reviewedAt:"2026-12-02T09:00:00Z"});
  const r=await reviewLivePages({db:fresh.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:fresh.fetchImpl,staleOnly:true,act:true});
  expect(r.reviewed).toBe(0);expect(fresh.sent).toHaveLength(0);
 });
 it("a new price or a pause is not a new page: reviewed again only when the page itself changed (session 8)",async()=>{
  const run=(o:Record<string,unknown>)=>{const w=world(hide,o as never);return reviewLivePages({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl,staleOnly:true}).then(r=>({r,w}));};
  // Reviewed at 09:00, re-priced at 12:00 (updated_at moved), page unchanged since 08:00: nothing to review, nothing paid.
  const priced=await run({reviewedAt:"2026-12-02T09:00:00Z",updatedAt:"2026-12-02T12:00:00Z",pageChangedAt:"2026-12-02T08:00:00Z"});
  expect(priced.r.reviewed).toBe(0);expect(priced.w.sent).toHaveLength(0);
  // The page was rewritten at 10:00: reviewed again.
  const rewritten=await run({reviewedAt:"2026-12-02T09:00:00Z",updatedAt:"2026-12-02T12:00:00Z",pageChangedAt:"2026-12-02T10:00:00Z"});
  expect(rewritten.r.reviewed).toBe(1);
 });
 it("a batch stops in time to answer and says how many are left (session 8: a long batch died with 546 and reported nothing)",async()=>{
  const w=world({verdict:"ok",problems:[]});
  const r=await reviewLivePages({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl,deadline:Date.now()-1});
  expect(r.reviewed).toBe(0);expect(r.stopped).toMatch(/^time: 1 left/);expect(w.sent).toHaveLength(0);
 });
 it("a rewritten page gets a verification of the earlier major findings, not a fresh open review (session 8)",async()=>{
  const earlier=[{kind:"mistranslation",severity:"major",where:"set",detail:"«كرة طائرة» means a volleyball",fix:"say what it is"},{kind:"confusing_text",severity:"minor",where:"faq",detail:"vague answer",fix:""}];
  const w=world({verdict:"ok",problems:[]},{reviewedAt:"2026-12-02T09:00:00Z",pageChangedAt:"2026-12-02T10:00:00Z",lastVerdict:"fix",lastProblems:earlier} as never);
  await reviewLivePages({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl,staleOnly:true});
  const user=JSON.parse(w.sent[0].messages[0].content.find((c:{type:string})=>c.type==="text").text);
  expect(user.previous_problems).toEqual([{kind:"mistranslation",where:"set",detail:"«كرة طائرة» means a volleyball"}]);
  expect(REVIEW_SYSTEM).toContain("previous_problems");
  // First review, or a page whose last review passed: no previous problems are sent.
  const first=world({verdict:"ok",problems:[]});
  await reviewLivePages({db:first.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:first.fetchImpl});
  expect(JSON.parse(first.sent[0].messages[0].content.find((c:{type:string})=>c.type==="text").text).previous_problems).toBeUndefined();
 });
 it("reads the prepared snapshot (what shoppers see) when it is newer than the product's last change",async()=>{
  const w=world(hide,{snapshotAt:"2026-12-02T08:30:00Z"} as never);
  const r=await reviewLivePages({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl});
  expect(r.reviewed).toBe(1);expect(w.rpcs.some(c=>c.fn==="public_product_page_live_one")).toBe(false);
 });
 it("builds the live page for a product changed after the snapshot, and tries once more after a timeout",async()=>{
  const w=world(hide,{snapshotAt:"2026-12-02T07:00:00Z",liveTimeouts:1} as never);
  const r=await reviewLivePages({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl});
  expect(r.reviewed).toBe(1);expect(r.failed).toBe(0);
  expect(w.rpcs.filter(c=>c.fn==="public_product_page_live_one")).toHaveLength(2);
 });
 it("reviews a page the brain paused only after it was rewritten, and brings it back when the review passes",async()=>{
  const ok={verdict:"ok",problems:[]};
  const pausedBrain={by:"brain",reason:"Shopper review: x",at:"2026-12-02T08:00:00Z"};
  const before=world(ok,{paused:pausedBrain,updatedAt:"2026-12-02T08:00:00Z"} as never); // paused, not rewritten since
  expect((await reviewLivePages({db:before.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:before.fetchImpl,act:true})).reviewed).toBe(0);
  const after=world(ok,{paused:pausedBrain,updatedAt:"2026-12-02T09:00:00Z"} as never); // rewritten after the pause
  const r=await reviewLivePages({db:after.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:after.fetchImpl,act:true});
  expect(r.reviewed).toBe(1);expect(r.unpaused).toEqual(["BOX"]);
  expect(after.rpcs.some(c=>c.fn==="public_product_page_live_one")).toBe(false); // the paused page is read from the listing itself
  expect(JSON.stringify(after.sent[0])).toContain("Magic Flying Ball Toy");
  const owner=world(ok,{paused:{by:"owner",at:"2026-12-02T08:00:00Z"},updatedAt:"2026-12-02T09:00:00Z"} as never); // the owner's pause: never
  expect((await reviewLivePages({db:owner.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:owner.fetchImpl,act:true})).reviewed).toBe(0);
  const asked=world(ok,{paused:pausedBrain,updatedAt:"2026-12-02T08:00:00Z"} as never); // named in a manual run: reviewed even before a rewrite
  expect((await reviewLivePages({db:asked.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:asked.fetchImpl,only:["BOX"]})).reviewed).toBe(1);
  const noAct=world(ok,{paused:pausedBrain,updatedAt:"2026-12-02T09:00:00Z"} as never);
  expect((await reviewLivePages({db:noAct.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:noAct.fetchImpl})).unpaused).toBeUndefined();
 });
 it("says why a review failed",async()=>{
  const w=world(hide,{liveTimeouts:5} as never);
  const r=await reviewLivePages({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl});
  expect(r.failed).toBe(1);expect(r.errors![0]).toMatchObject({sku:"BOX"});expect(r.errors![0]!.reason).toContain("57014");
 });
});

describe("shopper review: the supplier's data it checks against",()=>{
  it("reads every supplier field, not only the first description, so real supplier facts are not reported as invented",()=>{
    const row={name:"Cordless slicer",listing:{description:"<p>Electric slicer</p>"},
      detail:{product:{description:"Electric slicer with 3 blades"},variant:{attributes:[{name:"Charging time",value:"3 hours"},{name:"Size",value:"19.5 x 11 x 27 cm"}],images:["https://x/1.jpg"],id:"1234567890abcdef12345678"},
        specs:{material:"Stainless steel 304"}}};
    const t=supplierText(row,9000);
    for(const f of ["3 hours","19.5 x 11 x 27 cm","Stainless steel 304","3 blades"]) expect(t).toContain(f);
    expect(t).not.toContain("https://");
    expect(t).not.toContain("1234567890abcdef");
    expect(t.match(/Electric slicer/g)?.length).toBe(1);
  });
  it("is empty without a supplier row and respects the length cap",()=>{
    expect(supplierText(undefined,100)).toBe("");
    expect(supplierText({name:"x".repeat(50),detail:{a:"y".repeat(500)}},120).length).toBe(120);
  });
});

describe("the reviewer sees every field the shopper sees",()=>{
 it("includes the how-to-use steps (the safety line) and the questions",()=>{
  const {view}=shopperView({page:{title:"كرسي هزاز",how_to_use:["ضعي الطفل","لا تتركي طفلكِ دون مراقبة أثناء الاستخدام"],faq:[{q:"لأي عمر؟",a:"حتى 18 كجم."}]}});
  expect(view.how_to_use).toEqual(["ضعي الطفل","لا تتركي طفلكِ دون مراقبة أثناء الاستخدام"]);
  expect(view.faq).toEqual([{q:"لأي عمر؟",a:"حتى 18 كجم."}]);
 });
});
import {parseContent} from "../../supabase/functions/_shared/brain/prompts";
describe("a set's box list keeps every piece",()=>{
 it("keeps 15 items (the 15-piece coffee set could never pass with 10)",()=>{
  const items=Array.from({length:15},(_,i)=>`قطعة ${i+1}`);
  expect(parseContent({title:"طقم قهوة 15 قطعة",in_box:items}).in_box).toHaveLength(15);
 });
});
describe("session 8: a failed read of the market figures is said, never silent",()=>{
 it("the fallback carries a note; price actions refuse to run on figures they could not read",async()=>{
  const {loadMarket,loadMarketStrict,MARKET_FACTS_UNREADABLE}=await import("../../supabase/functions/_shared/brain/taager-facts");
  const broken={select:async()=>{throw Error("db_GET_taager_market_facts_503");}} as never;
  const r=await loadMarket(broken,"sa");
  expect(r.m.shippingMinor).toBe(2800);expect(r.m.factsNotes[0]).toContain(MARKET_FACTS_UNREADABLE);expect(r.m.factsNotes[0]).toContain("503");
  await expect(loadMarketStrict(broken,"sa")).rejects.toThrow(/market_facts_unreadable/);
  const fine={select:async(t:string)=>t==="store_commerce_facts"?[{delivery_fee_minor:2800,vat_added_profit_bps:1500,refusal_charge_minor:0}]:[]} as never;
  expect((await loadMarketStrict(fine,"sa")).m.factsNotes.some(n=>n.startsWith(MARKET_FACTS_UNREADABLE))).toBe(false);
 });
});
