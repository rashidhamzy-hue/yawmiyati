import {readFileSync} from "node:fs";
import {pairSlug} from "../../supabase/functions/_shared/brain/pairs";
import {describe,expect,it} from "vitest";
import type {Db} from "../../supabase/functions/_shared/brain/db.ts";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets.ts";
import {NIGHT_WARN_S,applyRepriceRules,changedOffers,offerChunks,proposeStandingOffers,runDaily,runDailyChecks,timeLine} from "../../supabase/functions/_shared/learn/daily.ts";
import {FIXTURE_WOO_ORDERS} from "../../supabase/functions/_shared/learn/fixtures/woo-orders.ts";
import {EMPTY_COUNTS} from "../../supabase/functions/_shared/learn/scorecard.ts";
import {loadMarket} from "../../supabase/functions/_shared/brain/taager-facts.ts";
import {buildBrief} from "../../supabase/functions/_shared/learn/brief.ts";
import {SEASONS,seasonalPlans,seasonCalendar} from "../../supabase/functions/_shared/learn/seasonal.ts";
import {fixturesAllowed} from "../../supabase/functions/_shared/learn/fixtures/flag.ts";
import {audienceDefinitions} from "../../supabase/functions/_shared/learn/audiences.ts";

const NOW=Date.parse("2026-11-28T03:20:00Z");
const listing=(id:string,sku:string,over:Record<string,unknown>={})=>({listing_id:id,sku,slug:sku.toLowerCase(),title:"منتج "+sku,category:"kitchen",image:null,price_minor:7900,hidden_reason:null,cost_minor:4500,floor_minor:7900,pricing:{},has_video:false,synced_at:"2026-11-27T20:00:00Z",...over});
const win=(l:ReturnType<typeof listing>,counts:Partial<typeof EMPTY_COUNTS>={},over:Record<string,unknown>={})=>({listing_id:l.listing_id,slug:l.slug,title:l.title,visible:l.hidden_reason===null,hidden_reason:l.hidden_reason,price_minor:l.price_minor,cost_minor:l.cost_minor,floor_minor:l.floor_minor,cheapest_minor:11900,median_minor:12900,counts:{...EMPTY_COUNTS,...counts},...over});
function fakeDb(state:{listings:ReturnType<typeof listing>[];windows:ReturnType<typeof win>[];evidence?:Record<string,unknown>[];candidates?:unknown[];lastSync?:string|null}){
 const calls:{fn:string;args:any}[]=[];const saved:{brief?:any;proposals?:any[];reprice:any[];orders:any[];paused:string[];syncState?:any}={reprice:[],orders:[],paused:[]};
 const db={
  select:async(table:string,_q:string)=>{
   if(table==="brain_settings")return [{daily_budget_microusd:10_000_000,delivery_rate_bps:null,stock_max_age_hours:72,...((state as {settings?:object}).settings??{})}];
   if(table==="brain_runs")return [{summary:{prefilter:{taager_success_median_bps:3200}}}];
   if(table==="taager_catalog")return state.lastSync===null?[]:[{synced_at:state.lastSync??"2026-11-27T20:00:00Z"}];
   if(table==="order_sync_state")return [{synced_through:"2026-11-01T00:00:00Z"}];
   if(table==="market_price_evidence")return state.evidence??[];
   if(table==="store_offers")return _q.includes("kind=eq.bundle")?(state as {sets?:unknown[]}).sets??[]:[{id:"o1"},{id:"o2"}];
   if(table==="store_daily_offers")return (state as {todayApproved?:number}).todayApproved===undefined?[{id:"d1"},{id:"d2"},{id:"d3"},{id:"d4"}]:Array.from({length:(state as {todayApproved:number}).todayApproved},(_,i)=>({id:"d"+i}));
   if(table==="source_scorecard_daily")return [{source:"facebook",medium:"paid",campaign:"launch",visits:300,product_views:200,add_to_cart:20,checkout_starts:6,orders:6,delivered:2,profit_delivered_minor:6000},{source:"facebook",medium:"paid",campaign:"launch",visits:200,product_views:100,add_to_cart:8,checkout_starts:3,orders:2,delivered:1,profit_delivered_minor:3000}];
   if(table==="order_tracking")return saved.orders.map(o=>({status:o.status,profit_minor:o.status==="delivered"?11400:null}));
   if(table==="brain_listings")return []; // no owner-approved price
   throw Error("unexpected table "+table);},
  patch:async(table:string,_q:string,body:unknown)=>{if(table==="order_sync_state")saved.syncState=body;return [];},
  insert:async()=>[],upsert:async()=>null,
  rpc:async(fn:string,args:any)=>{calls.push({fn,args});
   if(fn==="order_tracking_upsert"){saved.orders.push(...args.p_rows);return {new:args.p_rows.length,status_changed:0};}
   if(fn==="scorecard_write_funnel"||fn==="scorecard_rollup_orders")return {};
   if(fn==="brain_daily_listings")return state.listings;
   if(fn==="scorecard_window")return args.p_days===1?state.windows.map(w=>({...w,counts:{...w.counts,orders:Math.min(w.counts.orders,2)}})):state.windows;
   if(fn==="brain_reprice_save"){saved.reprice.push(...args.p_rows);return args.p_rows.length;}
   if(fn==="brain_reprice_apply_rules")return (state as {repriceRules?:unknown}).repriceRules??{enabled:true,applied:saved.reprice.filter((r:any)=>r.action==="change").length,refused:0,superseded:0,left:saved.reprice.filter((r:any)=>r.action==="pause").length};
   if(fn==="brain_pause_listing"){saved.paused.push(args.p_listing);return true;}
   if(fn==="brain_daily_candidates")return state.candidates??[];
   if(fn==="brain_spent_today")return 120000;
   if(fn==="brain_daily_offer_inputs")return (state as {dailyInputs?:unknown}).dailyInputs??null;
   if(fn==="brain_daily_offer_inputs_day"){const d=(state as {dailyInputs?:{target:unknown}}).dailyInputs;return d?{...d,target:{day:args.p_day,starts_at:"2026-11-27T21:00:00Z",ends_at:"2026-11-28T21:00:00Z"}}:null;}
   if(fn==="brain_daily_offers_topup")return {saved:args.p_proposals.length};
   if(fn==="daily_offer_stats_write"||fn==="brain_daily_offers_save")return {};
   if(fn==="brain_daily_offers_autopilot")return {enabled:true,approved:1};
   if(fn==="brain_daily_offers_brief")return {waiting:(calls.find(c=>c.fn==="brain_daily_offers_save")?.args.p_proposals.length)??0,approved_tomorrow:0,live_today:0,stats:[{day:"2026-11-27",offers:2,views:40,clicks:9,add_to_cart:3,orders:1,revenue_usd:25.07}]};
   if(fn==="brain_offer_inputs_core")return (state as {offerInputs?:unknown}).offerInputs??{listings:[]};
   if(fn==="store_offer_state")return (state as {offerState?:unknown}).offerState??[];
   if(fn==="brain_offers_save_core")return {saved:args.p_proposals.length};
   if(fn==="brain_live_sets")return (state as {liveSets?:unknown}).liveSets??[];
   if(fn==="brain_ladder_night")return args.p_ids.length;
   if(fn==="brain_pairs_weak")return 0;
   if(fn==="store_market_apply")return {too_dear:0,newly_marked:0,back_to_normal:0};
   if(fn==="brain_bundle_inputs")return [];
   if(fn==="brain_bundle_queue_save")return {ready:0,look:0,left_out:0};
   if(fn==="brain_offers_retire"){(saved as {retired?:string[]}).retired=args.p_ids;return args.p_ids.length;}
   if(fn==="brain_offers_apply_rules")return {enabled:true,via:"rules",approved:2,refused:1,waiting_on_product:0,taken_off:1};
   if(fn==="store_read_once")return {}; // answers, and leaves each read to its own call
   if(fn==="store_check_core")return {products_on_store:3,products:[{sku:"x",problems:["weak_main_picture"]}],counts:{weak_main_picture:1},sections:[{category:"home",visible:2,thin:true}]};
   if(fn==="brain_daily_save"){saved.brief=args.p_brief;saved.proposals=args.p_proposals;return {proposals:args.p_proposals.length};}
   throw Error("unexpected rpc "+fn);},
 } as unknown as Db;
 return {db,calls,saved};
}
const deps=(db:Db,over:Record<string,unknown>={})=>({db,market:"sa" as const,now:()=>NOW,woo:null,posthog:null,phoneHashKey:"k".repeat(32),dialingCode:"+966",...over});

describe("the brain's daily loop",()=>{
 it("measures yesterday's daily offers, proposes tomorrow's from real economics and leaves approval to the database's rules",async()=>{
  const A=listing("a","SKU-A");
  const dailyInputs={today:"2026-11-28",target:{day:"2026-11-29",starts_at:"2026-11-28T21:00:00Z",ends_at:"2026-11-29T21:00:00Z"},
   yesterday:{day:"2026-11-27",starts_at:"2026-11-26T21:00:00Z",ends_at:"2026-11-27T21:00:00Z",slugs:["blender"]},
   facts:{vat_added_profit_bps:1500,taager_discounts_proven:false,proven:true,margin_floor_minor:750,margin_min_bps:1500,undelivered_cost_minor:0},
   listings:[{listing_id:"x1",slug:"blender",title:"خلاط كهربائي",category:"kitchen",price_minor:14900,cost_minor:7000,floor_minor:11000,sale:{price_minor:11000,cost_minor:7000,lasts:true}},
    {listing_id:"x2",slug:"thin",title:"منتج بهامش ضيّق",category:"home",price_minor:12900,cost_minor:11800,floor_minor:12000}]};
  const {db,calls,saved}=fakeDb({listings:[A],windows:[win(A)],dailyInputs} as never);
  const r=await runDaily(deps(db));
  expect(r.steps["daily_offers"]).toBe("ok");
  const save=calls.find(c=>c.fn==="brain_daily_offers_save")!;
  expect(save.args.p_day).toBe("2026-11-29");
  expect(save.args.p_proposals.map((p:{listing_id:string})=>p.listing_id)).toEqual(["x1"]); // the thin product cannot carry an offer
  expect(calls.find(c=>c.fn==="daily_offer_stats_write")!.args).toMatchObject({p_day:"2026-11-27",p_views:0,p_clicks:0,p_add_to_cart:0}); // analytics not connected: orders still counted
  // The database decides what goes live by the rules (brain_settings.daily_offers_by_rules); the loop always asks it.
  expect(calls.find(c=>c.fn==="brain_daily_offers_autopilot")!.args).toEqual({p_store:"sa",p_day:"2026-11-29"});
  expect(saved.brief.daily_offers).toMatchObject({for_day:"2026-11-29",proposed:1,waiting:1,autopilot_approved:1});
  expect(save.args.p_proposals.every((p:{kind:string;quantity:number})=>p.kind==="markdown"&&p.quantity===1)).toBe(true);
  expect(saved.brief.daily_offers.note).toMatch(/Only 1 real offers/);
  expect(saved.brief.daily_offers.stats[0]).toMatchObject({views:40,orders:1});
 });
 it("tops a thin TODAY up the same day (4 Dec: Friday had one offer and the home section disappeared)",async()=>{
  const A=listing("a","SKU-A");
  const dailyInputs={today:"2026-11-28",target:{day:"2026-11-29",starts_at:"2026-11-28T21:00:00Z",ends_at:"2026-11-29T21:00:00Z"},
   facts:{vat_added_profit_bps:1500,taager_discounts_proven:false,proven:true,margin_floor_minor:750,margin_min_bps:1500,undelivered_cost_minor:0},
   listings:[{listing_id:"x1",slug:"blender",title:"خلاط كهربائي",category:"kitchen",price_minor:14900,cost_minor:7000,floor_minor:11000,sale:{price_minor:11000,cost_minor:7000,lasts:true}}]};
  const thin=fakeDb({listings:[A],windows:[win(A)],dailyInputs,todayApproved:1} as never);
  await runDaily(deps(thin.db));
  const top=thin.calls.find(c=>c.fn==="brain_daily_offers_topup")!;
  expect(top.args.p_proposals.map((p:{listing_id:string})=>p.listing_id)).toEqual(["x1"]);
  expect(thin.calls.some(c=>c.fn==="brain_daily_offers_autopilot"&&c.args.p_day==="2026-11-28")).toBe(true);
  // A day that already has enough is left alone.
  const full=fakeDb({listings:[A],windows:[win(A)],dailyInputs,todayApproved:4} as never);
  await runDaily(deps(full.db));
  expect(full.calls.some(c=>c.fn==="brain_daily_offers_topup"||c.fn==="brain_daily_offer_inputs_day")).toBe(false);
 });
 it("leaves the store's checks to a second call, which joins the same brief and the same health record (29 Dec 2026)",async()=>{
  const A=listing("a","SKU-A"),{db,saved,calls}=fakeDb({listings:[A],windows:[win(A)]} as never),rows:any[]=[],asked:string[]=[],waits:number[]=[],read=db.select.bind(db),ask=db.rpc.bind(db);
  const night={...db,insert:async(t:string,row:any)=>{if(t==="brain_health")rows.push({id:7,...row});return [];},
   patch:async(t:string,q:string,row:any)=>{expect([t,q]).toEqual(["brain_health","id=eq.7"]);Object.assign(rows[0],row);return [];},
   select:async(t:string,q:string)=>t==="public_snapshot_changes"?(asked.push(q),asked.length<3?[{id:1}]:[]):t==="brain_health"?rows:t==="brain_briefs"?[{brief:saved.brief}]:read(t,q),
   rpc:async(fn:string,args:any)=>{if(fn!=="brain_brief_merge")return ask(fn,args);Object.assign(saved.brief,args.p_patch);return true;}} as unknown as Db;
  const names=()=>rows[0].results.map((x:{name:string})=>x.name),checks=["background_calls","store_check","duplicates","main_pictures","integrity","amounts"].map(x=>"nightly "+x);
  const first=await runDaily(deps(night,{checksLater:true}));
  expect(first.brief.health.notes.join(" ")).not.toMatch(/Store check/);
  expect(calls.some(c=>c.fn==="store_check_core")).toBe(false);
  expect(rows[0].ok).toBe(false); // red until the second call is back
  expect(names()).toContain("nightly checks");
  const before=saved.brief.health.notes.length;
  // The two heaviest reads of a large store never run beside each other: together they passed the database's limit (30 Dec 2026).
  let open=0;const heavy=new Set(["store_read_once","store_check_core","store_twin_candidates","store_picture_check"]),rpc=night.rpc.bind(night);
  night.rpc=(async(fn:string,args:unknown)=>{if(!heavy.has(fn))return rpc(fn,args as never);expect(++open).toBe(1);try{await new Promise(r=>setTimeout(r,2));return await rpc(fn,args as never);}finally{open--;}}) as never;
  const steps=await runDailyChecks({db:night,market:"sa",pause:async(ms:number)=>{waits.push(ms);expect(calls.some(c=>c.fn==="store_check_core")).toBe(false);}} as never,first.day);
  expect(waits).toEqual([5000,5000]); // the store's copy is rebuilt first
  expect(asked[0]).toContain("store_code.eq.sa");
  expect(Object.keys(steps).sort()).toEqual(checks.map(x=>x.slice(8)).sort());
  expect(names()).toEqual(expect.arrayContaining([...checks,"nightly price_audit"]));
  expect(names()).not.toContain("nightly checks");
  // How long each half took, for the warning before the limit (31 Dec 2026).
  for(const half of ["work","checks"])expect(rows[0].results.filter((x:{name:string})=>x.name==="nightly time_"+half)).toEqual([expect.objectContaining({ok:true,ms:expect.any(Number)})]);
  expect(rows).toHaveLength(1);
  expect(saved.brief.health.notes.length).toBeGreaterThan(before);
  expect(saved.brief.health.notes.join(" ")).toMatch(/Store check: 1 of 3 products need attention/);
  expect(saved.brief.health.sync_ok).toBe(true);
 });
 it("leaves a live step of the ladder alone and takes the old 4-piece deal off (26 Dec 2026)",async()=>{
  const A=listing("a","SKU-A");
  const offerInputs={facts:{taager_discounts_proven:false},listings:[{listing_id:"id-rack",slug:"rack",title:"رف",category:"organize",price_minor:9900,cost_minor:5000,floor_minor:6500,rank:1,tiers:[{quantity:2,price_minor:12000,cost_minor:9000},{quantity:3,price_minor:17500,cost_minor:13000}]}]};
  const offerState=[{kind:"quantity",status:"approved",problem:null,listing_id:"id-rack",id:"two",quantity:2,price_minor:17900},
   {kind:"quantity",status:"approved",problem:"saving_too_small_beside_smaller_deal",listing_id:"id-rack",id:"four",quantity:4,price_minor:39900}];
  const {db,calls}=fakeDb({listings:[A],windows:[win(A)],offerInputs,offerState} as never);
  await runDaily(deps(db));
  const props=(calls.filter(c=>c.fn==="brain_offers_save_core").flatMap(c=>c.args.p_proposals as {kind:string;listing_id?:string;quantity?:number;price_minor:number}[]));
  // Worked out at the live price, and therefore not sent again (23 Dec 2026).
  expect(calls.find(c=>c.fn==="brain_ladder_night")!.args).toEqual({p_store:"sa",p_on:false,p_ids:["four"]});
  const {m}=await loadMarket(db as never,"sa");
  const worked=(await proposeStandingOffers(db as never,"sa",m,false)).rows;
  expect(worked.find(p=>p["kind"]==="quantity"&&p["listing_id"]==="id-rack"&&p["quantity"]===2)?.["price_minor"]).toBe(17900);
  expect(props.some(p=>p.kind==="quantity"&&p.listing_id==="id-rack"&&p.quantity===2)).toBe(false);
  expect(props.filter(p=>p.kind==="quantity").map(p=>p.quantity)).toEqual([3]);
 });
 it("files standing offers every morning, takes off the old themed sets, and approves the safe ones by the rules",async()=>{
  const A=listing("a","SKU-A");
  const L=(slug:string,category:string,price:number,cost:number,floor:number,rank:number)=>({listing_id:"id-"+slug,slug,title:"منتج "+slug,category,price_minor:price,cost_minor:cost,floor_minor:floor,rank});
  const offerInputs={facts:{taager_discounts_proven:false},listings:[L("blender","kitchen",14900,7700,10000,1),L("rack","organize",9900,5000,6500,2),L("lamp","home",8900,4500,5800,3),L("serum","beauty",6900,3000,4000,4),L("mask","wellness",5900,2500,3300,5)]};
  // A themed set is no Taager offer (owner, 28 Dec 2026): it comes off before the save.
  const liveSets=[{id:"set-bad",title:"وقت الاسترخاء",theme:"relax",pieces:["جهاز تدليك القدم بالتسخين","ساعة حائط رقمية بشاشة كبيرة وإضاءة ليلية ومنبه"]},
   {id:"set-good",title:"خلاط + ميزان",theme:"pair",pieces:["خلاط كهربائي","ميزان مطبخ رقمي"]}];
  // Tonight's own list still holds the good pair: it stays.
  const second={second_price_minor:4500,second_cost_minor:2800};
  offerInputs.listings.push({...L("mixer","kitchen",16900,9000,12000,6),title:"خلاط كهربائي"},{...L("scale","kitchen",7900,3500,5000,7),title:"ميزان مطبخ رقمي",...second} as never);
  // The long answer about every offer stops at 1,000 rows: no pair is in the part that arrives, and the good one still stays (29 Dec 2026).
  const sets=[{id:"set-bad",kind:"bundle",status:"approved",slug:"relax-1",price_minor:20000},{id:"set-good",kind:"bundle",status:"approved",slug:pairSlug("id-mixer","id-scale"),price_minor:20900}];
  const {db,calls,saved}=fakeDb({listings:[A],windows:[win(A)],offerInputs,liveSets,sets} as never);
  const r=await runDaily(deps(db));
  expect((saved as {retired?:string[]}).retired).toEqual(["set-bad"]);
  const order=calls.map(c=>c.fn).filter(f=>["brain_offers_retire","brain_offers_save_core","brain_offers_apply_rules"].includes(f));
  expect(order).toEqual(["brain_offers_retire","brain_offers_save_core","brain_offers_apply_rules"]);
  expect(r.steps["standing_offers"]).toMatch(/2 approved by the rules, 1 refused, 0 waiting on their product, 1 live offer\(s\) taken off \(their numbers no longer hold\), 1 old set\(s\) or pair\(s\) taken off/);
  const save=calls.find(c=>c.fn==="brain_offers_save_core");
  expect(save).toBeTruthy();
  expect(save!.args.p_store).toBe("sa");
  expect(save!.args.p_proposals.length).toBeGreaterThan(0);
  for(const p of save!.args.p_proposals)expect(["quantity","bundle","free_delivery"]).toContain(p.kind);
  expect(r.steps["standing_offers"]).toMatch(/worked out/);
  expect(calls.some(c=>c.fn==="brain_offers_save"||c.fn==="brain_offer_decide")).toBe(false); // never the owner's functions (approval only through the database's rules)
 });
 it("puts the store check (the rules over every product) into the morning brief",async()=>{
  const A=listing("a","SKU-A");
  const {db,saved}=fakeDb({listings:[A],windows:[win(A)]} as never);
  const r=await runDaily(deps(db));
  expect(r.steps["store_check"]).toBe("1 flagged");
  expect(saved.brief.health.notes.join(" ")).toMatch(/Store check: 1 of 3 products need attention \(1 weak main picture\)/);
  expect(saved.brief.health.notes.join(" ")).toMatch(/Thin sections \(under 12 products\): home 2/);
 });
 it("reads orders, re-prices, pauses a refused product, proposes additions and retirements, and writes one brief",async()=>{
  const A=listing("a","SKU-A"),B=listing("b","SKU-B",{price_minor:5300}),C=listing("c","SKU-C"),D=listing("d","SKU-D"),E=listing("e","SKU-E",{hidden_reason:"missing_from_catalogue"});
  const shop=(sku:string,price:number)=>({sku,retailer:"noon",url:"https://noon.com/"+sku,price_minor:price,delivery_minor:null,match:"exact",confidence:0.9,credible:true});
  const {db,calls,saved}=fakeDb({listings:[A,B,C,D,E],
   windows:[win(A,{views:500,add_to_cart:40,list_impressions:3000,list_clicks:120,orders:9,delivered:3,profit_delivered_minor:9000}),
    win(B,{views:60}),win(C,{views:900,add_to_cart:80,orders:12,delivered:1,refused:6,unreachable:3,refusal_reasons:{refused_at_door:6,unreachable:3}}),win(D,{views:400,add_to_cart:2}),win(E)],
   evidence:[shop("SKU-A",11900),shop("SKU-B",11900),shop("SKU-C",11900),shop("SKU-D",11900)]});
  const r=await runDaily(deps(db,{fixtureOrders:FIXTURE_WOO_ORDERS}));
  expect(r.day).toBe("2026-11-28");expect(r.steps.orders).toBe("fixture");expect(r.steps.analytics).toBe("not connected");
  // Orders: 7 Saudi fixture orders stored without anything personal; the sync cursor moves to the newest change.
  expect(saved.orders).toHaveLength(7);expect(JSON.stringify(saved.orders)).not.toMatch(/Fixture|street|example\.invalid/);
  expect(saved.syncState.synced_through).toBe("2026-12-01T02:00:00.000Z");
  // Re-pricing: B sells at 53 against Taager's cost of 45, under Saudi's US$5 floor: hidden with the price that fits (79); A is left alone.
  expect(saved.reprice.map(x=>x.listing_id)).toEqual(["b"]);expect(saved.reprice[0]).toMatchObject({action:"pause",new_price_minor:7900});
  // C: 1 delivered of 10 finished orders at a 32% planning rate → hidden now, with the reason.
  expect(saved.paused).toEqual(["c"]);
  const b=saved.brief;
  expect(b.paused[0].reason).toMatch(/10% of 10 finished orders/);
  expect(b.push_in_ads.map((x:any)=>x.listing_id)).toEqual(["a"]);
  expect(b.push_in_ads[0]).toMatchObject({target_country:"Saudi Arabia",show_price_usd:21.07});expect(b.push_in_ads[0].angle).toMatch(/cheaper at the door/);
  expect(b.retire.map((x:any)=>x.listing_id).sort()).toEqual(["d","e"]);
  expect(b.sources[0]).toMatchObject({source:"facebook / paid / launch",visits:500,orders:8,delivered:3,delivered_profit_usd:24});
  expect(b.to_approve).toEqual({products_to_add:0,products_to_retire:2,price_changes:1,offers:2});
  expect(b.health).toMatchObject({sync_ok:true,orders_connected:true,analytics_connected:false,spend_today_usd:0.12,daily_cap_usd:10});
  expect(b.health.notes.join(" ")).toMatch(/status name the brain does not know/);
  expect(b.audiences).toHaveLength(5);expect(b.headline).toMatch(/Last 14 days: 7 orders, 1 delivered/);
  expect(saved.proposals!.map(p=>p.kind+":"+p.ref).sort()).toEqual(["retire_product:d","retire_product:e"]);
  // It never publishes, approves or flips a switch.
  expect(calls.map(c=>c.fn).filter(f=>/publish|decide|release|autopilot|approve/.test(f))).toEqual([]);
 });
 it("proposes no new products where the owner switched them off (5 Dec: no new Saudi products until Saudi is 10/10)",async()=>{
  const A=listing("a","SKU-A");
  const off=fakeDb({listings:[A],windows:[win(A)],settings:{propose_new_products:false}} as never);
  await runDaily(deps(off.db));
  expect(off.calls.some(c=>c.fn==="brain_daily_candidates")).toBe(false);
  expect((off.saved.proposals??[]).filter((p:any)=>p.kind==="add_product")).toEqual([]);
  const on=fakeDb({listings:[A],windows:[win(A)]});
  await runDaily(deps(on.db));
  expect(on.calls.some(c=>c.fn==="brain_daily_candidates")).toBe(true);
 });
 it("puts safe re-prices live by the rules before working out offers; the brief asks the owner for none of them (5 Dec)",async()=>{
  const A=listing("a","SKU-A",{price_minor:9900});
  const shop=(sku:string,price:number)=>({sku,retailer:"noon",url:"https://noon.com/"+sku,price_minor:price,delivery_minor:null,match:"exact",confidence:0.9,credible:true});
  const {db,calls,saved}=fakeDb({listings:[A],windows:[win(A)],evidence:[shop("SKU-A",17900),shop("SKU-A",18900)],repriceRules:{enabled:true,applied:1,refused:0,superseded:0,left:0}} as any);
  const r=await runDaily(deps(db));
  const order=calls.map(c=>c.fn);
  expect(order.indexOf("brain_reprice_apply_rules")).toBeGreaterThan(order.lastIndexOf("brain_reprice_save"));
  expect(order.indexOf("brain_reprice_apply_rules")).toBeLessThan(order.indexOf("brain_offer_inputs_core"));
  expect(r.steps.reprice_rules).toBe("1 applied by the rules, 0 refused, 0 left for review");
  expect(saved.brief.to_approve.price_changes).toBe(Math.max(0,saved.reprice.length-1));
 });
 it("keeps going when a step fails, and says so in the brief",async()=>{
  const {db,saved}=fakeDb({listings:[listing("a","SKU-A")],windows:[],lastSync:"2026-11-20T00:00:00Z"});
  const broken={...db,rpc:async(fn:string,args:unknown)=>{if(fn==="brain_daily_listings")throw Error("db down");return (db.rpc as any)(fn,args);}} as unknown as Db;
  const r=await runDaily(deps(broken));
  expect(r.steps.listings).toMatch(/^failed/);expect(r.steps.orders).toBe("not connected");
  expect(saved.brief.health.notes.join(" ")).toMatch(/listings failed/);
  expect(saved.brief.health.notes.join(" ")).toMatch(/older than 72 hours/);expect(saved.brief.health.sync_ok).toBe(false);
  expect(saved.brief.headline).toMatch(/WooCommerce connection for this market is not set up/);
 });
});

describe("seasonal calendar",()=>{
 it("holds the checked 2027 dates with how sure each one is",()=>{
  const by=Object.fromEntries(SEASONS.map(s=>[s.key,s]));
  expect(by["ramadan-2027"]).toMatchObject({date:"2027-02-08",confidence:"astronomical forecast"});
  expect(by["eid-al-fitr-2027"].date).toBe("2027-03-09");expect(by["mothers-day-2027"]).toMatchObject({date:"2027-03-21",confidence:"fixed"});
  expect(by["eid-al-adha-2027"].date).toBe("2027-05-16");expect(by["white-friday-2027"].date).toBe("2027-11-26");
  expect(new Date("2027-11-26T00:00:00Z").getUTCDay()).toBe(5);expect(by["back-to-school-2027"].confidence).toBe("planning estimate");
  expect(by["mothers-day-2027"].sections[0]).toBe("kids");
 });
 it("starts planning five weeks ahead and wants the assortment approved three weeks ahead",()=>{
  expect(seasonalPlans(NOW,"sa",{})).toEqual([]);
  const jan=seasonalPlans(Date.parse("2027-01-10T06:00:00Z"),"sa",{kitchen:4,home:9,organize:8});
  expect(jan).toHaveLength(1);
  expect(jan[0]).toMatchObject({key:"ramadan-2027",stage:"plan_now",days_until:29,act_by:"2027-01-18"});
  expect(jan[0].sections[0]).toEqual({section:"kitchen",on_store:4,target:12,gap:8});expect(jan[0].next_step).toMatch(/Add about 8 products in kitchen/);
  const feb=seasonalPlans(Date.parse("2027-02-20T06:00:00Z"),"eg",{});
  expect(feb.map(p=>[p.key,p.stage])).toEqual([["ramadan-2027","live_window"],["eid-al-fitr-2027","live_window"],["mothers-day-2027","plan_now"]]);
  expect(seasonCalendar(NOW).map(s=>s.key)[0]).toBe("ramadan-2027");
  expect(JSON.stringify(SEASONS)).not.toMatch(/countdown|hurry|last chance/i);
 });
});

describe("morning brief and audiences",()=>{
 it("is plain data in dollars with nothing invented",()=>{
  const b=buildBrief({market:"iq",m:MARKETS.iq,day:"2026-11-28",window_days:14,planningDeliveryBps:3300,products:[],yesterday:[],sources:[],
   orders:{placed:0,delivered:0,refused:0,returned:0,unreachable:0,cancelled:0,open:0,unknown_status:0,profit_delivered_minor:0},
   sync:{last_sync_at:null,max_age_hours:72,orders_connected:true,analytics_connected:true},reprice:{changes:0,pauses:0,examples:[]},paused_today:[],add:[],search_gaps:[],offers_waiting:0,seasonal:[],spend_today_usd:0,daily_cap_usd:10,notes:[]});
  expect(b.headline).toBe("Last 14 days: 0 orders, 0 delivered, $0 profit from delivered orders.");expect(b.currency_note).toMatch(/1310 IQD per dollar/);
  expect(b.push_in_ads).toEqual([]);expect(b.health.sync_ok).toBe(false);
 });
 it("defines retargeting audiences per market on the Pixel's standard events",()=>{
  const a=audienceDefinitions("eg");
  expect(a.map(x=>x.event)).toEqual(["ViewContent","AddToCart","InitiateCheckout","Purchase","PageView"]);
  expect(a.every(x=>x.url_contains==="/eg/"&&x.name.includes("YM EG"))).toBe(true);
  expect(a.find(x=>x.key==="added_to_cart")!.exclude).toEqual(["purchased_30d"]);
 });
});

describe("local fixture flag",()=>{
 it("lets fixtures in only on a developer's machine with the flag on, never on a deployed function",()=>{
  expect(fixturesAllowed("true","http://localhost:54321/functions/v1/yawmiyati-daily",undefined)).toBe(true);
  expect(fixturesAllowed("true","http://127.0.0.1:54321/x",undefined)).toBe(true);
  expect(fixturesAllowed(undefined,"http://localhost:54321/x",undefined)).toBe(false);
  expect(fixturesAllowed("1","http://localhost:54321/x",undefined)).toBe(false);
  expect(fixturesAllowed("true","https://skhtunkknshvolturqlm.supabase.co/functions/v1/yawmiyati-daily",undefined)).toBe(false);
  expect(fixturesAllowed("true","http://localhost:54321/x","dpl_abc")).toBe(false);
  expect(fixturesAllowed("true","not a url",undefined)).toBe(false);
 });
});

// Session 9 (7 Dec 2026): the nightly loop was believed to need no AI; it reviews changed pages, rewrites some and
// refreshes old shop prices. While the owner's switch is off it must not make one paid call.
describe("the nightly loop while AI spend is paused",()=>{
 const A=listing("a","SKU-A");
 const net=()=>{const urls:string[]=[];const f=(async(u:unknown)=>{urls.push(String(u));return new Response("{}",{status:500});}) as typeof fetch;return {urls,f};};
 it("makes no call to the AI and says so in the brief",async()=>{
  const {db,saved}=fakeDb({listings:[A],windows:[win(A)]});
  const {urls,f}=net();
  const paused={...db,rpc:async(fn:string,args:unknown)=>fn==="brain_ai_paused"?true:db.rpc(fn,args)} as unknown as Db;
  const r=await runDaily(deps(paused,{anthropicKey:"sk-test",fetchImpl:f}));
  expect(r.steps["ai"]).toBe("paused");
  expect(r.steps["shopper_review"]).toBeUndefined();expect(r.steps["page_revisions"]).toBeUndefined();
  expect(urls.filter(u=>u.includes("anthropic"))).toEqual([]);
  expect(JSON.stringify(saved.brief)).toContain("AI is paused");
 });
 it("is paused too when the switch cannot be read (a missed review is free, an unwanted one is not)",async()=>{
  const {db}=fakeDb({listings:[A],windows:[win(A)]});
  const {urls,f}=net();
  const r=await runDaily(deps(db,{anthropicKey:"sk-test",fetchImpl:f}));
  expect(r.steps["ai"]).toBe("paused");expect(urls.filter(u=>u.includes("anthropic"))).toEqual([]);
 });
 it("is not marked paused when the switch is on",async()=>{
  const {db}=fakeDb({listings:[A],windows:[win(A)]});
  const on={...db,rpc:async(fn:string,args:unknown)=>fn==="brain_ai_paused"?false:db.rpc(fn,args)} as unknown as Db;
  const r=await runDaily(deps(on));
  expect(r.steps["ai"]).toBeUndefined();
 });
});

describe("the night's time",()=>{
 it("names the slowest steps, says when the limit is close, and warns at the figure the database reads",()=>{
  const took={standing_offers:32_000,daily_offers:26_000,price_audit:10_000,reprice:900};
  expect(timeLine("work",112_400,took)).toEqual({name:"nightly time_work",ok:true,cost_microusd:0,ms:112_400,detail:"112 of 150 seconds, close to the limit; slowest: standing_offers 32, daily_offers 26, price_audit 10"});
  expect(timeLine("checks",70_000,{}).detail).toBe("70 of 150 seconds; slowest: ");
  expect(readFileSync("supabase/migrations/20270128100000_night_time_warning.sql","utf8")).toContain(`v_left > ${NIGHT_WARN_S*1000}`);
 });
});

describe("the nightly order-site check",()=>{
 const A=listing("a","SKU-A");
 const site=(skus:string[],hooks:unknown[],file=true)=>(async(u:unknown)=>{const url=new URL(String(u));
  if(url.pathname==="/wp-json/wc/v3/orders")return new Response("[]",{status:200});
  if(url.pathname==="/wp-json/wc/v3/products")return new Response(JSON.stringify(skus.map((sku,i)=>({id:i+1,sku,type:"simple"}))),{status:200});
  if(url.pathname==="/wp-json/wc/v3/webhooks")return new Response(JSON.stringify(hooks),{status:200});
  if(file&&url.pathname==="/wp-json/wc-ym/v1/order")return new Response('{"id":null,"event":null,"count":0}',{status:200});
  return new Response("{}",{status:500});}) as typeof fetch;
 const woo={origin:"https://ops-sa.yawmiyati.shop",key:"ck",secret:"cs"};
 const hook={id:3,status:"active",topic:"order.created",delivery_url:"https://stores.api.taager.com/x"};
 it("hands the site's SKUs and hooks to the database and turns red when a product is missing",async()=>{
  const {db,calls}=fakeDb({listings:[A],windows:[win(A)]});
  const withSite={...db,rpc:async(fn:string,args:any)=>fn==="woo_site_apply"?(calls.push({fn,args}),{missing:["SKU-B"],hidden:1,back:0,refused:false,detail:"1 product(s) not on the order site, hidden until they are (SKU-B): run Taager add all"}):db.rpc(fn,args)} as unknown as Db;
  const r=await runDaily(deps(withSite,{woo,fetchImpl:site(["SKU-A"],[hook])}));
  const call=calls.find(c=>c.fn==="woo_site_apply")!;
  expect(call.args.p_skus).toEqual(["SKU-A"]);expect(call.args.p_hooks.ok).toBe(true);
  expect(r.steps["order_site"]).toMatch(/^failed: 1 product/);
  expect(r.brief.notes?.join(" ")??JSON.stringify(r.brief)).toContain("Taager add all");
 });
 it("is green with every product on the site and one hook; says 'not connected' without a site",async()=>{
  const {db}=fakeDb({listings:[A],windows:[win(A)]});
  const ok={...db,rpc:async(fn:string,args:any)=>fn==="woo_site_apply"?{missing:[],hidden:0,back:0,refused:false,detail:"all 1 products are on the order site"}:db.rpc(fn,args)} as unknown as Db;
  expect((await runDaily(deps(ok,{woo,fetchImpl:site(["SKU-A"],[hook])}))).steps["order_site"]).toBe("all 1 products are on the order site; 1 active Taager order hook");
  const bare=await runDaily(deps(ok,{woo,fetchImpl:site(["SKU-A"],[hook],false)}));expect(bare.steps["order_site"]).not.toMatch(/^failed/);expect(bare.steps["order_lookup"]).toMatch(/^failed: the site cannot find an order by our number/);
  expect((await runDaily(deps(ok))).steps["order_site"]).toBe("not connected");
 });
});

describe("nightly steps at 1,000 products (10 Dec 2026)",()=>{
 it("re-price rules run in rounds until the database says nothing is left",async()=>{
  const rounds=[{enabled:true,applied:60,refused:1,superseded:2,left:0,more:true},{enabled:true,applied:59,refused:0,superseded:0,left:1,more:true},{enabled:true,applied:40,refused:0,superseded:0,left:1,more:false}];
  let n=0;const db={rpc:async(fn:string)=>{expect(fn).toBe("brain_reprice_apply_rules");return rounds[n++];}};
  const r=await applyRepriceRules(db as never,"sa");
  expect(r).toMatchObject({enabled:true,applied:159,refused:1,superseded:2,left:1,more:false,rounds:3});
  const off=await applyRepriceRules({rpc:async()=>({enabled:false})} as never,"sa");
  expect(off).toMatchObject({enabled:false,applied:0,rounds:1});
  let calls=0;const stuck=await applyRepriceRules({rpc:async()=>{calls++;return {enabled:true,applied:1,more:true};}} as never,"sa");
  expect(calls).toBe(12);expect(stuck.more).toBe(true);
 });
 it("standing offers are saved in batches under the database's 400, a product's deals together",()=>{
  const rows:Record<string,unknown>[]=[];
  for(let i=0;i<450;i++)for(const q of [2,3])rows.push({kind:"quantity",listing_id:"L"+i,quantity:q,price_minor:1000*q});
  for(let i=0;i<20;i++)rows.push({kind:"bundle",slug:"s"+i,price_minor:5000,items:[]});
  rows.push({kind:"free_delivery",price_minor:20000,meta:{min_margin_bps:1500}});
  const chunks=offerChunks(rows);
  expect(chunks.flat()).toHaveLength(rows.length);
  for(const c of chunks)expect(c.length).toBeLessThanOrEqual(300);
  const where=new Map<string,number>();
  chunks.forEach((c,i)=>c.filter(r=>r.kind==="quantity").forEach(r=>{const k=String(r.listing_id);if(where.has(k))expect(where.get(k)).toBe(i);where.set(k,i);}));
  expect(offerChunks([])).toEqual([]);
 });
 // 23 Dec 2026: Saudi's 2,455 live deals were sent back unchanged every night, nine batches of about 4 s each.
 it("sends only new or changed quantity deals; every other kind always",()=>{
  const q=(listing_id:string,quantity:number,price_minor:number)=>({kind:"quantity",listing_id,quantity,price_minor});
  const state=[{...q("a",2,100),status:"approved"},{...q("a",3,140),status:"approved"},{...q("b",2,100),status:"rejected"},{kind:"sale",listing_id:"c",quantity:null,price_minor:50,status:"approved"}];
  const sale={kind:"sale",listing_id:"c",price_minor:50},set={kind:"bundle",slug:"s",price_minor:300};
  expect(changedOffers([q("a",2,100),q("a",3,135),q("b",2,100),q("d",2,90),sale,set],state)).toEqual([q("a",3,135),q("b",2,100),q("d",2,90),sale,set]);
 });
});
