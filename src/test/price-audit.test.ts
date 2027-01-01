import {describe,expect,it} from "vitest";
import {auditPrices,auditTable,exactSellers,type AuditInput,type AuditListing} from "../../supabase/functions/_shared/brain/price-audit";
import {decidePrice,marketReference,pricePoints,reprice,storeOf,usableEvidence,isTaagerSeller,type DatedEvidence} from "../../supabase/functions/_shared/brain/economics";
import {cheapestWithout,dealCeiling,ladderProposals,type OfferListing} from "../../supabase/functions/_shared/brain/offers";
import {dearerTier,singlesOnlySafe,supplierSanity,worstQuantityCost,medianCost} from "../../supabase/functions/_shared/brain/supplier-sanity";
import {prefilter} from "../../supabase/functions/_shared/brain/selection";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";
import {normalizeTaager,TAAGER_MAPPING} from "../../supabase/functions/_shared/brain/taager-normalize";
const sa=MARKETS.sa,NOW=Date.parse("2026-12-03T18:00:00Z"),day=86_400_000;
// Invented figures (never a real supplier cost).
/** Taager has every one of these on sale at its usual price: enough for a daily cut to be a Taager offer. */
const onSale=(cost:number,least:number)=>({sale_counts:true,sale:{price_minor:least,cost_minor:cost,lasts:true}});
const L=(sku:string,price:number,cost:number,floor:number,over:Partial<AuditListing>={}):AuditListing=>({listing_id:"id-"+sku,sku,slug:sku.toLowerCase(),title:"منتج "+sku,category:"home",price_minor:price,cost_minor:cost,floor_minor:floor,
 max_minor:null,tiers:[],is_bundle:false,band_exception:false,price_since:"2026-11-20T00:00:00Z",synced_at:"2026-12-03T12:00:00Z",...over});
const E=(sku:string,price:number,over:Partial<DatedEvidence>={}):DatedEvidence&{sku:string}=>({sku,retailer:"Shop",url:"https://shop.example/"+sku+"/"+price,price_minor:price,delivery_minor:null,match:"exact",confidence:0.9,credible:true,source:"web_search",seen_at:new Date(NOW-2*day).toISOString(),...over});
const input=(over:Partial<AuditInput>):AuditInput=>({listings:[],offers:[],daily_offers:[],evidence:[],delivery_rate_bps:null,...over});
const flagsOf=(r:ReturnType<typeof auditPrices>,sku:string)=>r.rows.find(x=>x.sku===sku)!.flags;

describe("the price audit",()=>{
 it("passes a product priced by the rule and prints one row with every column",()=>{
  // Cost 100, Taager's minimum 130; a shop sells it for 209 (delivery unknown): the rule's price is 169 (+28 = 197 at the door).
  const r=auditPrices(input({listings:[L("OK",16900,10000,13000)],evidence:[E("OK",20900)]}),sa,NOW);
  const row=r.rows[0]!;
  expect(row.flags).toEqual([]);expect(r.flagged).toBe(0);
  expect(row).toMatchObject({door_minor:19700,profit_minor:6900-585,margin_pct:37.4,exact_sellers:1,dearer_because:null});
  expect(row.cheapest).toMatchObject({retailer:"Shop",price_minor:20900,door_minor:20900,age_days:2,delivery_minor:null});
  expect(row.profit_usd).toBeCloseTo(16.84,2);
  const table=auditTable(r,sa);
  expect(table.split("\n")[0]).toMatch(/1 products, 0 flagged/);expect(table).toMatch(/OK\t100\t130\t-\t-\t169\t\+28\t197\t63\.15\t16\.84\t37\.4\tShop 209\+\?\t209\t2/);
 });
 it("holds a price at the owner's 40% limit instead of asking for a higher one without an exact shop price",()=>{
  // UAE, invented figures: cost 30, minimum 31, live at 43 (39% over). The rule alone would say more.
  const at=(match:"exact"|"similar")=>auditPrices(input({listings:[L("HOLD",4300,3000,3100)],evidence:[E("HOLD",15000,{match})]}),MARKETS.ae,NOW).rows[0]!;
  expect(at("similar").flags).toEqual([]);expect(at("similar").notes.join()).toMatch(/held at the owner's limit/);
  expect(at("exact").flags).toEqual(["rule_wants_another_price"]);
 });
 it("judges a product at the profit level the nightly price step saved for it",()=>{
  // UAE, invented figures: earns 9.00 (US$2.45): under the normal US$3, over the flexible US$2; at 6.00 it is under both.
  const at=(price:number,level?:"flexible"|"normal")=>auditPrices(input({listings:[L("LV",price,3000,3000,level?{profit_level:level}:{})],evidence:[E("LV",price-100)]}),MARKETS.ae,NOW).rows[0]!.flags;
  expect(at(3900)).toContain("profit_under_floor");expect(at(3900,"normal")).toContain("profit_under_floor");
  expect(at(3900,"flexible")).not.toContain("profit_under_floor");
  expect(at(3600,"flexible")).toContain("profit_under_floor");
 });
 it("flags every broken rule by name",()=>{
  const r=auditPrices(input({
   listings:[
    L("THIN",11900,10500,11000),                                  // 14 - VAT 1.35 = 12.65: 10.6% and under US$5
    L("FAT",29900,5000,6000),                                     // margin far above 50%, no approved reason
    L("FATOK",4900,300,900,{band_exception:true}),                // above the band with the approved low-cost reason
    L("UNDER",12900,10000,13000),                                 // under Taager's minimum
    L("OVER",19900,10000,13000,{max_minor:18000}),                // above Taager's maximum
    L("DEAR",18900,10000,13000),                                  // 217 at the door, a shop sells it for 199: 159 would fit
    L("BOUND",13900,10000,13000),                                 // 167 at the door, the shop is at Taager's minimum: nothing lower is allowed
    L("STALE",16900,10000,13000),
    L("NOCOST",9900,null as never,null as never)],
   evidence:[E("DEAR",19900),E("BOUND",13000),E("STALE",20900,{seen_at:new Date(NOW-31*day).toISOString()}),E("OVER",23900),E("UNDER",15900),E("THIN",15900),E("FAT",33900)]}),sa,NOW);
  expect(flagsOf(r,"THIN")).toEqual(expect.arrayContaining(["margin_below_band","profit_under_floor"]));
  expect(flagsOf(r,"FAT")).toContain("margin_above_band");expect(flagsOf(r,"FATOK")).not.toContain("margin_above_band");
  expect(flagsOf(r,"UNDER")).toContain("under_taager_minimum");
  expect(flagsOf(r,"OVER")).toContain("above_taager_maximum");
  expect(flagsOf(r,"DEAR")).toEqual(["dearer_than_cheapest"]);
  expect(flagsOf(r,"BOUND")).toEqual([]);expect(r.rows.find(x=>x.sku==="BOUND")!.dearer_because).toMatch(/Taager's minimum/);expect(r.dearer_at_lowest_allowed).toBe(1);
  // A comparison older than 30 days counts no more: the row has no shop to compare with.
  expect(r.rows.find(x=>x.sku==="STALE")!.cheapest).toBeNull();
  expect(flagsOf(r,"NOCOST")).toEqual(["no_supplier_cost"]);
  expect(r.counts.dearer_than_cheapest).toBe(1);expect(r.flagged).toBe(6);
 });
 it("checks every live deal: cheaper than singles and smaller deals, not under Taager's price for that many, earning one single sale, an honest crossed-out price",()=>{
  const tiers=[{quantity:2,price_minor:24000,cost_minor:19000},{quantity:3,price_minor:35000,cost_minor:26000}];
  const P=L("DEAL",15900,10000,13000,{tiers}),Q=L("GOOD",15900,10000,13000,{tiers});
  const offer=(l:AuditListing,q:number,price:number,problem:string|null=null)=>({id:l.sku+q,kind:"quantity" as const,listing_id:l.listing_id,quantity:q,price_minor:price,title:null,problem,separate_minor:q*l.price_minor,profit_full_minor:null,was_price_minor:null,ends_at:null});
  const r=auditPrices(input({listings:[P,Q,L("DAY",19900,10000,13000,{price_since:"2026-12-03T10:00:00Z"})],evidence:[E("DEAL",19900),E("GOOD",19900),E("DAY",24900)],
   offers:[offer(P,2,28900),offer(P,3,44900),offer(Q,2,28900),offer(Q,3,40900)],
   daily_offers:[{listing_id:"id-DAY",kind:"markdown",quantity:1,price_minor:16900,offer_day:"2026-12-04",regular_minor:19900,starts_at:"2026-12-03T21:00:00Z",was_price_minor:19900,...onSale(10000,13000)}]}),sa,NOW);
  // 3 for 449 beside 2 for 289 and a single at 159 (= 448): not worth choosing. 3 for 409 is.
  expect(flagsOf(r,"DEAL")).toEqual(["deal_not_cheaper"]);expect(flagsOf(r,"GOOD")).toEqual([]);
  expect(r.rows.find(x=>x.sku==="GOOD")!.offers.map(o=>[o.kind,o.price_minor,o.profit_minor])).toEqual([["2 for",28900,9900-735],["3 for",40900,14900-885]]); // at Taager's cost for that many
  // A daily offer's crossed-out price must have been the real price for 30 days before the offer starts.
  expect(flagsOf(r,"DAY")).toContain("was_price_not_real");
  // No crossed-out price shown ("today's price"): nothing to judge, even on a product re-priced that morning (4 Dec).
  const plain=auditPrices(input({listings:[L("DAY",19900,10000,13000,{price_since:"2026-12-03T10:00:00Z"})],evidence:[E("DAY",24900)],
   daily_offers:[{listing_id:"id-DAY",kind:"markdown",quantity:1,price_minor:16900,offer_day:"2026-12-04",regular_minor:19900,starts_at:"2026-12-03T21:00:00Z",was_price_minor:null}]}),sa,NOW);
  expect(flagsOf(plain,"DAY")).not.toContain("was_price_not_real");
  // Thirty days at the usual price: the crossed-out price is real. Twenty-nine: it is not.
  const held=(since:string)=>auditPrices(input({listings:[L("DAY",19900,10000,13000,{price_since:since})],evidence:[E("DAY",24900)],
   daily_offers:[{listing_id:"id-DAY",kind:"markdown",quantity:1,price_minor:16900,offer_day:"2026-12-04",regular_minor:19900,starts_at:"2026-12-03T21:00:00Z",was_price_minor:19900}]}),sa,NOW);
  expect(flagsOf(held("2026-11-03T21:00:00Z"),"DAY")).not.toContain("was_price_not_real");
  expect(flagsOf(held("2026-11-04T21:00:01Z"),"DAY")).toContain("was_price_not_real");
  // Retired daily kinds (a quantity deal, a free-delivery day) are a problem wherever one is still filed.
  for(const [kind,quantity] of [["quantity",3],["free_delivery",1],["markdown",2]] as const)expect(flagsOf(auditPrices(input({listings:[L("OLD",12900,6500,8500)],evidence:[E("OLD",15900)],
   daily_offers:[{listing_id:"id-OLD",kind,quantity,price_minor:10900,offer_day:"2026-12-06",regular_minor:12900,starts_at:"2026-12-05T21:00:00Z",was_price_minor:null}]}),sa,NOW),"OLD")).toContain("offer_problem");
  // So is a 4-piece deal.
  expect(flagsOf(auditPrices(input({listings:[Q],evidence:[E("GOOD",19900)],offers:[offer(Q,4,52900)]}),sa,NOW),"GOOD")).toContain("offer_problem");
  const bad=auditPrices(input({listings:[P],evidence:[E("DEAL",19900)],offers:[offer(P,2,22900),offer(P,3,29900,"earns_less_than_one_single")]}),sa,NOW);
  expect(flagsOf(bad,"DEAL")).toEqual(expect.arrayContaining(["deal_under_taager_price","deal_earns_less_than_single","offer_problem"]));
 });
 it("checks a pair as one order: Taager's second-product price, its floor, and two things that belong together",()=>{
  const A=L("A",15900,10000,13000,{title:"خلاط كهربائي",category:"kitchen"}),B=L("B",9900,6000,8000,{title:"ميزان مطبخ رقمي",category:"kitchen",second_price_minor:6000,second_cost_minor:4000});
  const pair=(price:number,items=["id-A","id-B"])=>({id:"s",kind:"bundle" as const,listing_id:null,quantity:null,price_minor:price,title:"خلاط + ميزان",problem:null,separate_minor:null,profit_full_minor:null,was_price_minor:null,ends_at:null,items:items.map(listing_id=>({listing_id,quantity:1}))});
  const flags=(price:number,b=B,a=A)=>auditPrices(input({listings:[a,b],offers:[pair(price)]}),sa,NOW).sets[0]!.flags;
  // 239 for the two: 140 at Taager, 99 left, 15% VAT on it.
  expect(auditPrices(input({listings:[A,B],offers:[pair(23900)]}),sa,NOW).sets[0]).toMatchObject({separate_minor:25800});
  expect(flags(22900)).toEqual([]);
  expect(flags(25900)).toContain("deal_not_cheaper");
  expect(flags(18900)).toEqual(expect.arrayContaining(["deal_under_taager_price"]));
  expect(flags(22900,{...B,second_price_minor:null,second_cost_minor:null})).toContain("not_a_taager_offer");
  expect(flags(22900,{...B,title:"لعبة سيارة للأطفال",category:"kids"})).toContain("set_piece_off_theme");
 });
 it("compares with the same sellers the pricing rule uses, and only with evidence that counts today",()=>{
  const ev=[E("X",20900),E("X",19900,{credible:false,confidence:0.4}),E("X",9000,{credible:false,confidence:0.4}),E("X",15000,{match:"similar"})];
  expect(exactSellers(ev,10000,NOW)[0]!.door_minor).toBe(marketReference(ev,10000).cheapest_minor);
  // Owner, 14 Dec 2026: Souq Waffar is another Taager seller, not the market. Its rows never count: read by SKU or found
  // by web research, on any of its storefronts; a real shop's row stays.
  const live=E("X",23900,{source:"taager_reseller",url:"https://souqwaffar.com/saudi/product/x/",delivery_minor:0,seen_at:new Date(NOW-day).toISOString()});
  const old=E("X",15300,{url:"https://www.souqwaffar.com/saudi/product/x-old/",retailer:"Souq Waffar"});
  const other=E("X",11900,{url:"https://souqwaffar.com/ksa/product/x/",retailer:"Souq Waffar"});
  expect(usableEvidence([live,old,other,E("X",20900)],NOW).map(e=>e.price_minor)).toEqual([20900]);
  expect(isTaagerSeller({url:"https://www.souqwaffar.com/sa/1/product/y/"})).toBe(true);
  expect(isTaagerSeller({url:"https://www.noon.com/saudi-ar/x/p/"})).toBe(false);
  expect(storeOf("https://souqwaffar.com/sa/2/product/x/")).toBe("souqwaffar.com/sa/2");expect(storeOf("https://www.amazon.sa/dp/B0")).toBe("amazon.sa");
 });
 it("names anything that would lose money on an order that ships free; earning less than its level there is allowed",()=>{
  const free=(price:number,cost:number)=>flagsOf(auditPrices(input({listings:[L("F",price,cost,cost+500)]}),sa,NOW),"F").includes("free_delivery_loses");
  expect(free(30900,24000)).toBe(false);
  expect(free(30900,27500)).toBe(false); // 29.65 after VAT, 1.65 after we pay the 28 delivery: under its level, not a loss
  expect(free(30900,28500)).toBe(true);  // 21.15 after VAT: the delivery costs more than it earns
  expect(free(9900,8800)).toBe(true);    // 10.2% of its price: an order of 239 made of it earns 24.38, under the 28 fee
 });
});

describe("rules the audit found broken (3 Dec 2026)",()=>{
 it("a bigger deal is always worth choosing: cheaper than any mix of smaller deals, and no dearer per piece",()=>{
  expect(cheapestWithout(3,15900,new Map([[2,28900]]))).toBe(44800);
  expect(dealCeiling(3,15900,new Map([[2,28900]]))).toBe(43350);          // min(448 - 3%, 3 x 144.50)
  expect(pricePoints(40100,45000,sa).filter(p=>p%1000===900)).toEqual([44900]);expect(pricePoints(40100,45000,sa,true).filter(p=>p%1000===900)).toEqual([40900,41900,42900,43900,44900]);
  // A cleaning spray at 79 (a product people buy several of; the ladder is for those only).
  const l:OfferListing={listing_id:"x",slug:"x",title:"بخاخ تنظيف",category:"kitchen",price_minor:7900,cost_minor:5000,floor_minor:6500,rank:1,
   tiers:[{quantity:2,price_minor:14500,cost_minor:9500},{quantity:3,price_minor:20000,cost_minor:13000},{quantity:4,price_minor:26000,cost_minor:17000}]};
  const q=ladderProposals([l],sa);
  expect(q.map(x=>[x.quantity,x.price_minor])).toEqual([[2,14900],[3,20900]]);
  // Where Taager's own minimum for 3 leaves no price worth choosing beside 2 for 149 (149 + 79, less 3%: 221), there is no 3-piece deal.
  expect(ladderProposals([{...l,tiers:l.tiers!.map(t=>t.quantity===3?{...t,price_minor:22200}:t)}],sa).map(x=>x.quantity)).toEqual([2]);
  let prev=l.price_minor;
  for(const x of q){expect(x.price_minor/x.quantity).toBeLessThanOrEqual(prev);prev=x.price_minor/x.quantity;expect(x.profit_minor).toBeGreaterThanOrEqual(x.single_profit_minor);}
 });
 it("counts Taager's own cost for N pieces when it is higher than N x the unit cost",()=>{
  expect(worstQuantityCost(8500,2,[{quantity:2,cost_minor:19000}])).toBe(19000);expect(worstQuantityCost(8500,2,[{quantity:2,cost_minor:15000}])).toBe(17000);expect(worstQuantityCost(8500,3,null)).toBe(25500);
  // Two pieces that cost more at Taager than two singles are no quantity price: no deal (28 Dec 2026).
  const roomy={listing_id:"x",slug:"x",title:"شامبو للشعر",category:"home",price_minor:9900,cost_minor:5650,floor_minor:6600,rank:1};
  const at=(cost:number)=>ladderProposals([{...roomy,tiers:[{quantity:2,price_minor:12600,cost_minor:cost}]}],sa).find(x=>x.quantity===2);
  expect(at(10600)!.profit_minor).toBeGreaterThan(at(10600)!.profit_full_minor);expect(at(11300)).toBeUndefined();expect(at(11400)).toBeUndefined();
 });
 it("a re-price respects Taager's maximum and never stays above a seller it can beat",()=>{
  const shops=[E("X",23900)];
  const over=reprice({inputs:{cost_minor:10000,floor_minor:13000,suggested_minor:null,max_minor:18000},competitors:shops,m:sa,current_price_minor:18900});
  expect(over).toMatchObject({action:"change",new_price_minor:17900});expect(over.reason).toMatch(/maximum/);
  // 217 at the door against a seller at 215: the rule's 179 is a move of 5.3%; at 189 vs 183 (+28 = 211 > 210) it is 3.2% and still moves.
  const near=reprice({inputs:{cost_minor:10000,floor_minor:13000,suggested_minor:null},competitors:[E("X",21000)],m:sa,current_price_minor:18300});
  expect(near.action).toBe("change");expect(near.new_price_minor!).toBeLessThan(18300);expect(near.reason).toMatch(/less at the door/);
  // A seller at Taager's minimum cannot be beaten: the price stays.
  expect(reprice({inputs:{cost_minor:10000,floor_minor:13000,suggested_minor:null},competitors:[E("X",13000)],m:sa,current_price_minor:13900}).action).toBe("keep");
 });
 it("no price is ever set with delivery hidden inside it: the door total is the price plus the store's one fee",()=>{
  for(const [cost,floor,seller] of [[6000,9000,17400],[10000,13000,20400]] as const){
   const d=decidePrice({inputs:{cost_minor:cost,floor_minor:floor,suggested_minor:null},competitors:[E("X",seller,{delivery_minor:0})],m:sa});
   expect(d.customer_total_minor).toBe(d.price_minor!+2800);expect(d.customer_total_minor!).toBeLessThanOrEqual(seller);
  }
 });
 it("sells a product with a dearer quantity price as single pieces only (owner, 23 Dec 2026)",()=>{
  // One piece 50 + 30, two pieces cost 120 (dearer than 2 x 50), three 140.
  const mat={cost_minor:5000,floor_minor:8000,tiers:[{quantity:2,cost_minor:12000,price_minor:15000},{quantity:3,cost_minor:14000,price_minor:17000}]};
  expect(dearerTier(5000,mat.tiers)).toBe(true);expect(dearerTier(5000,[{quantity:2,cost_minor:10100}])).toBe(false);
  expect(singlesOnlySafe(mat,1900)).toBe(true);                                                            // two at 80 bring 160 against 120
  expect(singlesOnlySafe({...mat,tiers:[{quantity:2,cost_minor:15000}]},1900)).toBe(false);                // two at 80 would earn 10: under the floor
  expect(singlesOnlySafe({...mat,floor_minor:null},1900)).toBe(false);
  const listing={listing_id:"m",title:"أكياس حفظ الطعام",price_minor:9900,cost_minor:5000,floor_minor:8000,category:"kitchen",is_bundle:false} as never as Parameters<typeof ladderProposals>[0][number];
  expect(ladderProposals([{...listing,tiers:[{quantity:2,cost_minor:9000,price_minor:15000}]}],sa).length).toBeGreaterThan(0);
  expect(ladderProposals([{...listing,tiers:mat.tiers}],sa)).toEqual([]);
  const row=(id:number,two:number)=>normalizeTaager("sa",sa,{market:"sa",sku:"T"+id,product_id:id,variant_id:0,item_type:"product",name:"منظم أدراج "+id,alternatives:null,listing:{financials:{price:80,originalPrice:50,profit:30}},
   detail:{name:"منظم أدراج "+id,active:true,categoryId:"900",variant:{sku:"T"+id,images:["https://media.taager.com/t"+id+".jpg"],description:"x",financials:{price:80,originalPrice:50,profit:30,tieredPricing:[{quantity:1,price:80,profit:30},{quantity:2,price:two+30,profit:30}]},availability:"available"}}} as never,NOW);
  const rows=prefilter([row(1,120),row(2,150)],TAAGER_MAPPING,sa,50,{now:NOW});
  expect(rows.find(r=>r.product_id===1)?.stage).not.toBe("excluded");
  expect(rows.find(r=>r.product_id===2)).toMatchObject({stage:"excluded",reasons:["supplier_data:tier_dearer_than_singles"]});
 });
 it("keeps supplier data that cannot be right out of builds",()=>{
  expect(supplierSanity({cost_minor:98000,floor_minor:100000})).toEqual([]);expect(supplierSanity({cost_minor:7500,floor_minor:7600})).toEqual([]);   // "cost + 1": Taager leaves the price to us
  expect(supplierSanity({cost_minor:7000,floor_minor:6000})).toEqual(["minimum_under_cost"]);
  expect(supplierSanity({cost_minor:8500,floor_minor:12000,tiers:[{quantity:2,cost_minor:19000}]})).toEqual(["tier_dearer_than_singles"]);
  expect(supplierSanity({cost_minor:11600,floor_minor:14600,tiers:[{quantity:2,cost_minor:23300}]})).toEqual([]);   // 0.4% over: rounding, left alone
  expect(supplierSanity({cost_minor:98000,floor_minor:120000},7500,81)).toEqual(["cost_far_from_similar"]);
  expect(supplierSanity({cost_minor:98000,floor_minor:120000},7500,3)).toEqual([]);                                  // too few similar products to judge
  expect(medianCost([7000,7500,8000,0])).toBe(7500);
  const row=(id:number,cost:number,floor:number,name:string)=>normalizeTaager("sa",sa,{market:"sa",sku:"S"+id,product_id:id,variant_id:0,item_type:"product",name,alternatives:null,listing:{financials:{price:floor/100,originalPrice:cost/100,profit:(floor-cost)/100}},
   detail:{name,active:true,categoryId:"900",variant:{sku:"S"+id,images:["https://media.taager.com/s"+id+".jpg"],description:"x",financials:{price:floor/100,originalPrice:cost/100,profit:(floor-cost)/100},availability:"available"}}} as never,NOW);
  const names=["معدني","دوار","قابل للطي","خشبي","شفاف","متين","قماشي","زاوية","مفرغ","أكريليك"].map(w=>"منظم تخزين "+w);
  const rows=prefilter([...names.map((n,i)=>row(i+1,6000+i*300,9000+i*300,n)),row(50,98000,100000,"رف حوض بلاستيك شفاف"),row(51,70000,95000,"منظم خزانة فاخر")],TAAGER_MAPPING,sa,50,{now:NOW});
  expect(rows.find(r=>r.product_id===50)).toMatchObject({stage:"excluded",reasons:["supplier_data:cost_far_from_similar"]});
  expect(rows.find(r=>r.product_id===51)).toMatchObject({stage:"excluded",reasons:["supplier_data:cost_far_from_similar"]});
 });
});
