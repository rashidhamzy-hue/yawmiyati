import {describe,expect,it} from "vitest";
import type {PriceMarket} from "../../supabase/functions/_shared/pricing/switch";
import {styleAbove,styleBelow,styleFrom} from "../../supabase/functions/_shared/pricing/price-style";
import {quantityLadder,type LadderInput} from "../../supabase/functions/_shared/pricing/ladder";
import {adProduct,adStock} from "../../supabase/functions/_shared/pricing/ad-rule";
import {MARKETS as FACTS,minorToUsd,usdToMinor} from "../../supabase/functions/_shared/brain/markets";
import {netPerDelivered} from "../../supabase/functions/_shared/brain/economics";
import {productRow} from "../../supabase/functions/_shared/owner/products";
import {taagerOrder} from "../../supabase/functions/_shared/pricing/taager-order";
import {verdicts} from "../../scripts/ad-candidates";

/** The quantity ladder, the price styles, the ad-product rule and the order sent to Taager. Every figure here is public or made up. */
const MARKETS=["sa","ae","om","eg","iq"] as const;
it("a price of the style is its own first step, and the steps above and below it lie on either side",()=>{
 for(const m of MARKETS)for(let i=1;i<2000;i+=7){
  const p=i*(m==="iq"?50_000:m==="om"?10:25),at=styleFrom(m,p),under=styleBelow(m,p);
  expect(at).toBeGreaterThanOrEqual(p);expect(styleFrom(m,at)).toBe(at);expect(styleAbove(m,p)).toBeGreaterThan(p);if(under!==null)expect(under).toBeLessThan(p);
 }
});

describe("the quantity ladder",()=>{
 const make=(m:PriceMarket,price:number,cost:number,over:Partial<LadderInput>={}):LadderInput=>({market:m,price_minor:price,featured:true,floor_minor:Math.round(price*0.1),
  minimum:q=>Math.round(q*cost*1.1),profit:(q,p)=>p-q*cost,...over});
 it("gives 2 and 3 pieces, each cheaper per piece, in the market's style, earning the floor and at least a single sale",()=>{
  for(const [m,p] of [["sa",10100],["ae",8000],["om",4900],["eg",48400],["iq",25_000_000]] as const){
   const a=make(m,p,Math.round(p*0.55)),l=quantityLadder(a);
   expect(l.steps.map(s=>s.quantity),m).toEqual([2,3]);
   let last:{q:number;p:number}={q:1,p};
   for(const s of l.steps){
    expect(s.price_minor/s.quantity).toBeLessThan(last.p/last.q);expect(s.price_minor).toBeGreaterThan(last.p);
    expect(styleFrom(m,s.price_minor)).toBe(s.price_minor);
    expect(a.profit(s.quantity,s.price_minor)).toBeGreaterThanOrEqual(a.floor_minor);
    expect(a.profit(s.quantity,s.price_minor)).toBeGreaterThanOrEqual(a.profit(1,p));
    expect(s.saving_minor).toBe(s.quantity*p-s.price_minor);
    last={q:s.quantity,p:s.price_minor};
   }
  }
 });
 it("never breaks a rule on any price, and says why a step is missing",()=>{
  let given=0;
  for(const m of MARKETS)for(let i=1;i<400;i++){
   const p=i*(m==="iq"?250_000:m==="om"?100:m==="eg"?2500:500),a=make(m,p,Math.round(p*(0.4+(i%50)/100))),l=quantityLadder(a);
   expect(l.steps.length+l.missing.length).toBe(2);given+=l.steps.length;
   for(const s of l.steps){expect(s.price_minor).toBeGreaterThanOrEqual(a.minimum(s.quantity)!);expect(a.profit(s.quantity,s.price_minor)).toBeGreaterThanOrEqual(a.floor_minor);
    expect(s.price_minor).toBeLessThanOrEqual(s.quantity*p*0.95);expect(s.price_minor).toBeGreaterThanOrEqual(s.quantity*p*0.75);}
  }
  expect(given).toBeGreaterThan(1500);
 });
 it("is not offered for a product not featured, sold singly, or already sold as a pack",()=>{
  const a=make("sa",10100,5000);
  expect(quantityLadder({...a,featured:false}).missing[0]!.reason).toBe("not_featured");
  expect(quantityLadder({...a,singles_only:true}).steps).toEqual([]);
  expect(quantityLadder({...a,packs:[{quantity:2,price_minor:15000}]}).missing).toContainEqual({quantity:2,reason:"own_pack"});
  expect(quantityLadder({...a,profit:()=>0}).missing[0]!.reason).toBe("single_under_floor");
 });
});

describe("the ad-product rule",()=>{
 const f={market:"sa" as PriceMarket,level:"A" as const,profit_usd:12,on_sale:true};
 it("asks for the database's level and the store's profit",()=>{
  expect(adProduct(f).ok).toBe(true);expect(adProduct({...f,level:"B"}).ok).toBe(true);
  expect(adProduct({...f,profit_usd:11.99}).reasons).toEqual(["profit_too_low"]);
  for(const m of ["ae","om","eg","iq"] as const){expect(adProduct({...f,market:m,profit_usd:10}).ok).toBe(true);expect(adProduct({...f,market:m,profit_usd:9.99}).ok).toBe(false);}
 });
 // What counts as A and B is judged in the database and tested there (docs/ad-levels-test.sql).
 it("without a level there is no ad, whatever else is good, and the database's reasons are the ones shown",()=>{
  const none={...f,level:null};
  expect(adProduct(none).reasons).toEqual(["market_not_checked"]);expect(adProduct({...none,level_why:[]}).reasons).toEqual(["market_not_checked"]);
  expect(adProduct({...none,level_why:["never_passes","page_not_settled"]}).reasons).toEqual(["never_passes","page_not_settled"]);
  expect(adProduct({...f,not_featured:true}).reasons).toEqual(["not_featured"]);expect(adProduct({...none,not_featured:true,level_why:["not_featured"]}).reasons).toEqual(["not_featured"]);
 });
 it("asks for stock with a margin, an approved picture and no refused orders",()=>{
  expect(adStock(29,0)).toBe("thin");expect(adStock(30,0)).toBe("safe");expect(adStock(100,8)).toBe("thin");expect(adStock(500,2,true)).toBe("thin");expect(adStock(undefined,3)).toBe("unknown");
  expect(adProduct({...f,stock:"thin",picture_ok:false,stopped:true}).reasons).toEqual(["stock_thin","picture_not_approved","refused_orders"]);
 });
 // Owner, 28 Dec 2026. The prices of three real Saudi products; every cost here is made up: the highest one that still earns the level.
 it("takes the delivery we pay out of the profit as soon as the piece alone reaches the free amount",()=>{
  const m=FACTS.sa,seen_at=new Date().toISOString(),most=(price:number,wePay:boolean)=>{let c=price;while(minorToUsd(netPerDelivered(price,{cost_minor:c,floor_minor:null},m,m.defaultDeliveryRateBps,wePay),m)<12)c--;return c;};
  const row=(price_minor:number,cost_minor:number,more:object={},free:number|null=23900)=>productRow("sa",{id:"1",slug:"x",sku:"X",title:"t",price_minor,cost_minor,orderable:true,stock:"from_200_to_300",stock_low:200,pieces:200,picture_ok:true,ad:{level:"A"},synced_at:seen_at,
   shops:[{retailer:"Noon",url:"https://www.noon.com/x",price_minor:price_minor*2,delivery_minor:0,match:"exact",confidence:0.9,credible:true,seen_at}],...more},free);
  for(const [sku,price,wePay] of [["21986",29900,true],["19998",27900,true],["21985",22900,false]] as const){
   const edge=most(price,wePay);expect(row(price,edge).ad_reasons,sku).toEqual([]);expect(row(price,edge+1).ad_reasons,sku).toEqual(["profit_too_low"]);
   // The same while the store's live amount is not known: the fixed one counts.
   expect(row(price,edge+1,{},null).ad_reasons,sku).toEqual(["profit_too_low"]);
   if(wePay){expect(most(price,false)-edge,sku).toBeGreaterThanOrEqual(2800);expect(row(price,most(price,false)).ad_ok,sku).toBe(false);expect(row(price,most(price,false),{},null).ad_ok,sku).toBe(false);}
  }
  // A one-piece daily price is today's price.
  expect(row(22900,most(22900,false),{daily_minor:21900}).ad_reasons).toEqual(["profit_too_low"]);
 });
 it("asks for 14 days of expected ad orders in stock; Iraq states no quantity and needs a sync of the last 24 hours",()=>{
  const now=Date.now(),row=(s:PriceMarket,more:object,ad_target:number|null=5)=>{const seen_at=new Date(now-3600000).toISOString();return productRow(s,{id:"1",slug:"x",sku:"X",title:"t",price_minor:usdToMinor(60,FACTS[s]),cost_minor:usdToMinor(10,FACTS[s]),orderable:true,picture_ok:true,ad:{level:"A"},synced_at:seen_at,
   shops:[{retailer:"Shop",url:"https://shop.example/x",price_minor:usdToMinor(90,FACTS[s]),delivery_minor:0,match:"exact",confidence:0.9,credible:true,seen_at}],...more},null,{now,ad_target});};
  // 10 dollars a day at 4 an order = 2.5 a day = 35 pieces; never fewer than 30 whatever an order may cost.
  expect(row("sa",{pieces:35},4).ad_ok).toBe(true);expect(row("sa",{pieces:34},4).ad_reasons).toEqual(["stock_under_14_days"]);expect(row("sa",{pieces:29}).ad_reasons).toEqual(["stock_thin"]);expect(row("sa",{pieces:30}).ad_ok).toBe(true);
  // What really sells counts when it is more.
  expect(row("sa",{pieces:60,sales_day:5}).ad_reasons).toEqual(["stock_under_14_days"]);expect(row("sa",{pieces:70,sales_day:5}).ad_ok).toBe(true);
  expect(row("sa",{}).ad_reasons).toEqual(["stock_unknown"]);
  const iq=row("iq",{});expect(iq.ad_ok).toBe(true);expect(iq.stock).toBe("Quantity unknown");
  const old=row("iq",{synced_at:new Date(now-24.1*3600000).toISOString()});expect(old.ad_reasons).toEqual(["sync_too_old"]);expect(old.ad_why[0]).toContain("Quantity unknown");
  expect(row("iq",{synced_at:undefined}).ad_reasons).toEqual(["sync_too_old"]);expect(row("sa",{pieces:100,synced_at:undefined}).ad_ok).toBe(true);
 });
 it("the tool compares delivered totals, ignores other Taager sellers and prints no supplier figure",()=>{
  const seen_at=new Date(Date.now()-86400000).toISOString(),shop={match:"exact" as const,confidence:0.9,credible:true,seen_at,delivery_minor:null};
  const row={id:"1",slug:"x",sku:"X",title:"t",price_minor:20000,cost_minor:7777,minimum_minor:9955,orderable:true,stock:"from_50_to_100",stock_low:50,picture_ok:true,ad:{level:"A"},
   shops:[{...shop,retailer:"Noon",price_minor:19000,delivery_minor:2800,url:"https://www.noon.com/x"},{...shop,retailer:"Souq Waffar",price_minor:5000,delivery_minor:0,url:"https://souqwaffar.com/x"}]};
  const of=(r:object)=>verdicts([{store:"sa",full_sync_at:null,visible:true,free_from:null,rows:[r as never]}])[0]!;
  expect(of(row)).toMatchObject({ok:true,delivered:(22800/375).toFixed(2),cheapest:(21800/375).toFixed(2)});
  expect(JSON.stringify(of(row))).not.toMatch(/77\.77|99\.55|20\.74|26\.55|profit"|cost/);
  expect(of({...row,cost_minor:undefined}).reasons).toEqual(["no_supplier_data"]);
 });
});

describe("the order sent to Taager",()=>{
 const items=[{sku:"A",quantity:2,total_minor:8900},{sku:"B",quantity:1,total_minor:5900}];
 it("(a) our total with our delivery line; (b) no delivery line; (b) with free shipping, delivery in the first line",()=>{
  expect(taagerOrder("order_total",items,1900)).toEqual({items,delivery_minor:1900,collected_minor:16700});
  expect(taagerOrder("taager_adds",items,1900)).toEqual({items,delivery_minor:0,collected_minor:14800});
  expect(taagerOrder("taager_free_shipping",items,1900)).toEqual({items:[{...items[0],total_minor:10800},items[1]],delivery_minor:0,collected_minor:16700});
 });
});
