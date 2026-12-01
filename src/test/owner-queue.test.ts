// Session 6: the owner's one approval queue. Cards from every list, "Approve all" only for what is safe and free,
// approve = publish for products, and one failing list never hides the others.
import {describe,expect,it,vi} from "vitest";
import {approvableInBulk,buildQueue,decideCards,pagePreview,type QueueClients,type QueueInput} from "@/lib/store/owner-queue";
import {buildLine} from "@/components/owner/StoreHome";
import type {BrainItem,OwnerBuild} from "@/lib/store/brain-client";

const item=(id:number,over:Partial<BrainItem>={}):BrainItem=>({product_id:id,variation_id:0,title:"supplier title "+id,family_key:null,offer_kind:"single",category:"home",stage:"selected",prefilter_score:1,score:1,economics:{},research:null,
 decision:{state:"priced",price_minor:39900,profit_delivered_minor:8700,margin_on_price_pct:21.8,expected_profit_usd:0.74,competitor_cheapest_minor:42838,competitor_cheapest_retailer:"Amazon.sa",needs_owner_review:false,notes:[]},
 content:{title:"مرتبة تدليك حراري",benefit_line:"راحة لكامل الجسم.",description:"وصف.",bullets:["أ","ب"],specs:[{label:"اللون",value:"رمادي"}],faq:[{q:"س",a:"ج"}],issues:[],pictures:{order:["11111111-2222-3333-4444-555555555555.jpg"]}},
 merchandising:null,reasons:[],flags:[],cost_microusd:0,owner_decision:null,...over});
const input=(over:Partial<QueueInput>={}):QueueInput=>({market:"sa",builds:[],proposals:[],prices:[],offers:[],daily:null,rules:[],costPerProductUsd:0.05,...over});
const clients=():QueueClients=>({approvePublish:vi.fn(async()=>({published:2,updated:0,skipped:[{title:"X",reason:"no usable pictures"}]})),rejectProducts:vi.fn(async()=>1),dailyDecide:vi.fn(async()=>({add_product_ids:[7,8]})),buildProducts:vi.fn(async()=>({})),
 repriceDecide:vi.fn(async()=>({skipped_unsafe:1})),offerDecide:vi.fn(async()=>({})),dailyOfferDecide:vi.fn(async()=>({not_safe:0})),ruleDecide:vi.fn(async()=>({}))});

describe("one approval queue",()=>{
 it("a new product card shows price and profit in US dollars, the cheapest shop and the page to read",()=>{
  const [c]=buildQueue(input({builds:[{run:"r1",items:[item(1)]}]}));
  expect(c).toMatchObject({kind:"product",label:"New product",title:"مرتبة تدليك حراري",approveLabel:"Approve and publish",canApprove:true,costUsd:null});
  expect(c.priceUsd).toBeCloseTo(106.4,1);expect(c.profitUsd).toBeCloseTo(23.2,1); // 399 and 87 SAR at 3.75
  expect(c.lines[0]).toContain("Amazon.sa");expect(c.lines[0]).toContain("Our price $106 (399 SAR)");
  expect(c.preview).toMatchObject({title:"مرتبة تدليك حراري",bullets:["أ","ب"],picture:"/media/p/360/11111111-2222-3333-4444-555555555555.jpg"});
  expect(c.ref).toEqual({run:"r1",item:{product_id:1,variation_id:0}});
 });
 it("a page that failed, has banned wording or no price cannot be approved, and says why in plain words",()=>{
  const cards=buildQueue(input({builds:[{run:"r1",items:[item(1,{content:{error:"x",issues:["generation_failed"]}}),item(2,{content:{title:"ت",issues:["banned_wording_present","spelling"]}}),item(3,{decision:{state:"blocked"}}),item(4,{owner_decision:"approved"})]}]}));
  expect(cards).toHaveLength(3);expect(cards.every(c=>!c.canApprove)).toBe(true);
  expect(cards[0].warning).toContain("could not be written");expect(cards[1].warning).toContain("banned wording, a spelling fault");
  expect(approvableInBulk(cards)).toHaveLength(0);
 });
 it("every kind of decision becomes a card, in a fixed order, and Approve all leaves out paid work and unsafe offers",()=>{
  const cards=buildQueue(input({
   builds:[{run:"r1",items:[item(1)]}],
   proposals:[{id:"a1",kind:"add_product",ref:"1",title:"New A",why:"sells fast at Taager",data:{},status:"proposed",day:"2026-11-30"},{id:"a2",kind:"add_product",ref:"2",title:"New B",why:"new arrival",data:{},status:"proposed",day:"2026-11-30"},
    {id:"x1",kind:"retire_product",ref:"3",title:"Old C",why:"no orders in 30 days",data:{},status:"proposed",day:"2026-11-30"},{id:"d1",kind:"add_product",ref:"4",title:"Done",why:"",data:{},status:"approved",day:"2026-11-29"}],
   prices:[{id:"p1",listing_id:"l1",title:"Chair",slug:"chair",action:"change",old_price_minor:29900,new_price_minor:27900,reason:"A shop is cheaper.",created_at:"",hidden_now:false,profit_now_minor:5000,profit_new_minor:3200,per_usd:3.75,pricing:{}}],
   offers:[{id:"o1",kind:"quantity",status:"proposed",listing_id:"l1",quantity:2,price_minor:49900,price_usd:133.07,slug:"s",title:"Chair",items:[],separate_minor:null,profit_minor:9000,profit_usd:24,profit_if_split_minor:null,profit_if_split_usd:null,problem:null,detail:null,shown:false,profit_full_usd:20},
    {id:"o2",kind:"bundle",status:"proposed",listing_id:null,quantity:null,price_minor:1,price_usd:1,slug:null,title:"Set",items:[],separate_minor:null,profit_minor:null,profit_usd:null,profit_if_split_minor:null,profit_if_split_usd:null,problem:"not_cheaper_than_singles",detail:null,shown:false},
    {id:"o3",kind:"sale",status:"approved",listing_id:"l1",quantity:null,price_minor:1,price_usd:1,slug:null,title:"On already",items:[],separate_minor:null,profit_minor:null,profit_usd:null,profit_if_split_minor:null,profit_if_split_usd:null,problem:null,detail:null,shown:true}],
   daily:{today:"2026-11-30",offers:[{id:"do1",day:"2026-12-01",kind:"markdown",status:"proposed",listing_id:"l1",slug:"s",title:"Chair",category:"home",quantity:1,price_minor:25900,regular_minor:29900,was_price_minor:null,price_usd:69.07,regular_usd:79.73,profit_usd:6,profit_full_usd:6,profit_taager_usd:null,required_usd:2,margin_pct:17,starts_at:null,ends_at:null,problem:null,meta:{saving_pct:13},decided_via:null,live:false},
    {id:"do0",day:"2026-11-29",kind:"markdown",status:"proposed",listing_id:"l1",slug:"s",title:"Yesterday",category:"home",quantity:1,price_minor:1,regular_minor:1,was_price_minor:null,price_usd:1,regular_usd:1,profit_usd:1,profit_full_usd:1,profit_taager_usd:null,required_usd:2,margin_pct:17,starts_at:null,ends_at:null,problem:null,meta:null,decided_via:null,live:false}]},
   rules:[{id:"f1",key:"delivery_fee",value:{},summary:"Delivery fee is now 30 SAR",quote:"رسوم التوصيل 30 ريال",source_path:"/x",source_read_at:null,confidence:"high",decision:"pending",previous_value:null,changed_at:null},
    {id:"f2",key:"k",value:{},summary:"Agrees",quote:"",source_path:"/x",source_read_at:null,confidence:"high",decision:"agrees",previous_value:null,changed_at:null}]}));
  expect(cards.map(c=>c.kind)).toEqual(["rule","price","retire","offer","offer","daily_offer","product","prepare"]);
  const prepare=cards.at(-1)!;
  expect(prepare).toMatchObject({title:"2 new products for this store",costUsd:0.1});expect(prepare.approveLabel).toContain("$0.10");expect(prepare.ref.ids).toEqual(["a1","a2"]);
  expect(cards[4]).toMatchObject({canApprove:false,warning:"Not cheaper than buying the pieces one by one."});
  expect(cards[1].lines[0]).toContain("$79.73 → $74.40");
  expect(approvableInBulk(cards).map(c=>c.key)).toEqual(["rule:f1","price:p1","retire:x1","offer:o1","daily:do1","product:r1:1:0"]);
 });
 it("deciding: one call per list, approve = publish for products, paid additions start a build, and notes come back in plain words",async()=>{
  const cards=buildQueue(input({builds:[{run:"r1",items:[item(1),item(2)]},{run:"r2",items:[item(3)]}],
   proposals:[{id:"a1",kind:"add_product",ref:"1",title:"New A",why:"w",data:{},status:"proposed",day:"d"}],
   prices:[{id:"p1",listing_id:"l",title:"T",slug:"s",action:"pause",old_price_minor:1000,new_price_minor:null,reason:"r",created_at:"",hidden_now:false,profit_now_minor:null,profit_new_minor:null,per_usd:3.75,pricing:{}}]}));
  const c=clients();
  const r=await decideCards(c,cards,"approved");
  expect(c.approvePublish).toHaveBeenCalledTimes(2);expect(c.approvePublish).toHaveBeenCalledWith("r1",[{product_id:1,variation_id:0},{product_id:2,variation_id:0}]);
  expect(c.repriceDecide).toHaveBeenCalledWith(["p1"],"approved");
  expect(c.dailyDecide).toHaveBeenCalledWith(["a1"],"approved");expect(c.buildProducts).toHaveBeenCalledWith([7,8]);
  expect(r.done).toBe(4);expect(r.published).toBe(4);
  expect(r.notes.join(" ")).toContain("approved but not published: no usable pictures");expect(r.notes.join(" ")).toContain("1 price change(s) were not applied");expect(r.notes.join(" ")).toContain("You can close this page");
  const c2=clients();
  await decideCards(c2,cards,"rejected");
  expect(c2.approvePublish).not.toHaveBeenCalled();expect(c2.rejectProducts).toHaveBeenCalledTimes(2);expect(c2.buildProducts).not.toHaveBeenCalled();
 });
 it("one list failing does not stop the others, and the failure is reported",async()=>{
  const cards=buildQueue(input({builds:[{run:"r1",items:[item(1)]}],rules:[{id:"f1",key:"k",value:{},summary:"S",quote:"",source_path:"/x",source_read_at:null,confidence:"low",decision:"pending",previous_value:null,changed_at:null}]}));
  const c=clients();(c.ruleDecide as ReturnType<typeof vi.fn>).mockRejectedValueOnce(Error("forbidden"));
  const r=await decideCards(c,cards,"approved");
  expect(c.approvePublish).toHaveBeenCalledTimes(1);expect(r.done).toBe(1);expect(r.notes[0]).toBe("Taager rule: forbidden");
 });
 it("a daily offer the server refuses as unsafe is not counted as done, and the note says it stays off (1 Dec: the owner's approval 'did not register')",async()=>{
  const card={key:"daily:d1",kind:"daily_offer",ref:{ids:["d1","d2"],day:"2026-12-01"}} as never;
  const c=clients();(c.dailyOfferDecide as ReturnType<typeof vi.fn>).mockResolvedValueOnce({not_safe:1});
  const r=await decideCards(c,[card],"approved");
  expect(c.dailyOfferDecide).toHaveBeenCalledWith("2026-12-01","approved",["d1","d2"]);
  expect(r.done).toBe(0);
  expect(r.notes.join(" ")).toContain("1 daily offer(s) for 2026-12-01 were NOT switched on");
 });
 it("no page, no preview",()=>{expect(pagePreview(item(1,{content:null}))).toBeNull();});
});

describe("build progress line (the build runs on the server)",()=>{
 const b=(over:Partial<OwnerBuild>):OwnerBuild=>({id:"x",stage:"research",status:"running",progress:{},error:null,created_at:"",updated_at:"",finished_at:null,budget_stop:null,build:{target:5},waiting:0,...over});
 it("says what is happening and that the page can be closed",()=>{
  expect(buildLine(b({progress:{waiting:{for:"research",products:11,since:""},cost_microusd:42000}})).text).toBe("Building 5 products on the server: Checking shop prices — the AI is working on 11 price checks (usually under an hour). Spent so far $0.042. You can close this page.");
  expect(buildLine(b({stage:"ingest",progress:{ingested:1200}})).text).toContain("Reading the Taager catalogue — 1200 read");
 });
 it("explains a pause by the limit that caused it, and a failure by its reason",()=>{
  expect(buildLine(b({status:"paused_budget",budget_stop:"month"})).text).toContain("monthly AI budget is used up");
  expect(buildLine(b({status:"paused_budget",budget_stop:"day"})).text).toContain("continues by itself tomorrow");
  expect(buildLine(b({status:"failed",error:"The build stopped answering"})).text).toContain("stopped: The build stopped answering");
  expect(buildLine(b({status:"awaiting_review",waiting:5})).text).toBe("5 new pages are ready in the queue below.");
 });
});
