import {afterEach,describe,expect,it} from "vitest";
import {DELIVERED_PRICING,TAAGER_DELIVERY,type PriceMarket} from "../../supabase/functions/_shared/pricing/switch";
import {FEE_IN_PRICE,basePrice,deliveredPrice,shownPrice} from "../../supabase/functions/_shared/pricing/delivered";
import {quoteOrder,type CatalogRow,type OrderLineIn,type OrderOffers} from "../../supabase/functions/_shared/order/price-order";
import {connectorOrder} from "../../supabase/functions/_shared/order/woo-order";
import {ladderProposals,proposeOffers,quantityProposals,type OfferListing} from "../../supabase/functions/_shared/brain/offers";
import {floorMinor,quantityOffers,reprice} from "../../supabase/functions/_shared/brain/economics";
import {MARKETS as FACTS} from "../../supabase/functions/_shared/brain/markets";
import {proposeReprices,proposeStandingOffers} from "../../supabase/functions/_shared/learn/daily";
import {auditPrices} from "../../supabase/functions/_shared/brain/price-audit";
import {parsePublicListings} from "@/lib/store/public-catalog";
import {parseStoreOffers} from "@/lib/store/store-offers";
import {priceCart} from "@/components/store/ShopCartPage";
import {deliveryFee} from "@/lib/store/delivery-fees";
import type {CartLine} from "@/lib/store/shop-cart";

/** The server's half of the pricing system (docs/handoff/PRICING-V2.md). Every figure is made up. */
const MARKETS=["sa","ae","om","eg","iq"] as const;
const off={...DELIVERED_PRICING},mode={...TAAGER_DELIVERY};
const on=(m:PriceMarket)=>{DELIVERED_PRICING[m]=true;};
afterEach(()=>{Object.assign(DELIVERED_PRICING,off);Object.assign(TAAGER_DELIVERY,mode);});
const id=(n:number)=>`00000000-0000-4000-8000-00000000000${n}`,cur={sa:"SAR",ae:"AED",om:"OMR",eg:"EGP",iq:"IQD"};
const unit:Record<PriceMarket,number>={sa:100,ae:100,om:50,eg:500,iq:500_000};

describe("the order server reads the released rows and asks for the cart's total",()=>{
 const world=(m:PriceMarket)=>{
  const u=unit[m],prices=[79,121,56,188].map(x=>x*u),deals=[[{quantity:2,price_minor:141*u},{quantity:3,price_minor:197*u}],[],[{quantity:3,price_minor:140*u}],[]];
  const bundles=[{id:id(9),slug:"set",title:"طقم",price_minor:150*u,items:[{listing_id:id(0),quantity:1},{listing_id:id(1),quantity:1}]}];
  // Exactly what the database releases: no base price anywhere.
  const server:CatalogRow[]=prices.map((p,i)=>({listing_id:id(i),slug:"p"+i,sku:"S"+i,list_price_minor:p,sale_price_minor:null,free_delivery:true,delivery_included:i===3,quantity_offers:deals[i]!}));
  const released:OrderOffers={free_delivery:{threshold_minor:1},delivery_included:[],bundles};
  const rows=parsePublicListings(prices.map((p,i)=>({listing_id:id(i),slug:"p"+i,title:"منتج",price_minor:String(p),currency:cur[m],category_release:"owner_approved",approved_category_slugs:["home"],delivery_included:i===3})),m);
  const offers=parseStoreOffers({release:"owner_approved",market:m,...released},m);
  return {server,released,rows,offers,line:new Map(server.map(r=>[r.listing_id,r.quantity_offers.map(o=>({...o,price_minor:basePrice(m,o.price_minor,r.delivery_included)}))]))};
 };
 const item=(n:number,quantity=1):CartLine=>({kind:"item",listing_id:id(n),slug:"p"+n,title:"p",image:null,quantity});
 const set=(quantity=1):CartLine=>({kind:"bundle",bundle_id:id(9),slug:"set",title:"s",image:null,quantity});
 const wire=(c:CartLine[])=>c.map((l):OrderLineIn=>l.kind==="item"?{kind:"item",listing_id:l.listing_id,quantity:l.quantity}:{kind:"bundle",bundle_id:l.bundle_id,quantity:l.quantity});
 const baskets:[string,CartLine[]][]=[["1 product",[item(0)]],["2 products",[item(0),item(1)]],["3 products",[item(0),item(1),item(2)]],["a pair",[item(0,2)]],["5 pieces",[item(0,5)]],["a set and a product",[set(),item(2)]],["two sets",[set(2)]]];
 for(const m of MARKETS)it.each(baskets)(`${m}: %s`,(_n,cart)=>{
  on(m);const w=world(m),place=m==="eg"?"القاهرة":null;
  const cartTotal=priceCart(cart,w.rows,w.offers.bundles,w.line).subtotal,q=quoteOrder(m,wire(cart),w.server,w.released,place);
  if(!q.ok)throw Error(q.problem);
  expect(BigInt(q.quote.subtotal_minor)).toBe(cartTotal);
  // One fee, whatever the basket: the free-delivery threshold rests while prices hold delivery.
  expect(q.quote.delivery_minor).toBe(deliveryFee(m,place));expect(q.quote.free_delivery).toBe("");
  expect(q.quote.items.reduce((s,i)=>s+i.total_minor,0)).toBe(q.quote.subtotal_minor);
 });
 it("a product whose own price holds delivery still pays none",()=>{
  for(const m of MARKETS){on(m);const w=world(m),q=quoteOrder(m,wire([item(3)]),w.server,w.released,m==="eg"?"القاهرة":null);
   expect(q.ok&&[q.quote.total_minor,q.quote.delivery_minor]).toEqual([deliveredPrice(m,188*unit[m],true),0]);}
 });
 it("off: released prices and the threshold are used as they are",()=>{
  const w=world("sa"),q=quoteOrder("sa",wire([item(0)]),w.server,w.released,null);
  expect(q.ok&&[q.quote.total_minor,q.quote.free_delivery]).toEqual([7900,"threshold"]);
 });
});

describe("the order sent to Taager, versions (a) and (b)",()=>{
 const quote={items:[{sku:"A",slug:"a",quantity:1,total_minor:8000},{sku:"B",slug:"b",quantity:2,total_minor:12000}],subtotal_minor:20000,saving_minor:0,delivery_minor:1900,total_minor:21900,free_delivery:"" as const,lines:2,pieces:3,slugs:["a","b"]};
 const send=()=>{const o=connectorOrder("ae","AE-1",id(1),quote,{name:"نور",phone:"971500000000",city:"دبي",address:"شارع 1",notes:"",destination:null},{} as never,"allow");
  return {lines:o.line_items.map(l=>l.total),delivery:o.shipping_lines.map(l=>l.total),door:o.meta_data.find(x=>x.key==="ym_door_total")?.value};};
 it("(a), as committed: our lines and our delivery line, unchanged from today",()=>{expect(send()).toEqual({lines:["80.00","120.00"],delivery:["19.00"],door:undefined});});
 it("(b) Taager adds its fee: no delivery from us, the door total is noted",()=>{TAAGER_DELIVERY.ae="taager_adds";expect(send()).toEqual({lines:["80.00","120.00"],delivery:["0.00"],door:"219.00"});});
 it("(b) with free shipping: the first line carries delivery once",()=>{TAAGER_DELIVERY.ae="taager_free_shipping";expect(send()).toEqual({lines:["99.00","120.00"],delivery:["0.00"],door:"219.00"});});
});

const L=(over:Partial<OfferListing>={}):OfferListing=>({listing_id:"x",slug:"x",title:"خلاط",category:"kitchen",price_minor:13000,cost_minor:4000,floor_minor:7000,rank:1,...over});
describe("the nightly quantity ladder",()=>{
 const m=FACTS.ae;
 it("gives 2 and 3 pieces to a product outside the old sections, each cheaper per piece and above the floor",()=>{
  expect(quantityProposals([L()],m)).toEqual([]);
  const p=ladderProposals([L()],m);expect(p.map(x=>x.quantity)).toEqual([2,3]);
  let per=13000;for(const s of p){expect(s.price_minor/s.quantity).toBeLessThan(per);per=s.price_minor/s.quantity;expect(s.profit_full_minor).toBeGreaterThanOrEqual(floorMinor(m));
   expect(deliveredPrice("ae",s.price_minor)-FEE_IN_PRICE.ae).toBe(s.price_minor);}
  expect(p[1]!.price_minor).toBeLessThanOrEqual(Math.floor((p[0]!.price_minor+13000)*0.97));
 });
 it("is used only while the store is on, and leaves an owner-approved product's pair alone",()=>{
  const args={market:m,listings:[L()]};
  expect(proposeOffers(args).quantity).toEqual([]);on("ae");
  expect(proposeOffers(args).quantity).toHaveLength(2);expect(proposeOffers({...args,keepPairs:new Set(["x"])}).quantity).toEqual([]);
 });
 it("a pair of a product whose price holds delivery pays the fee once",()=>{
  const plain=ladderProposals([L()],m)[0]!,inside=ladderProposals([L({price_minor:14900,priced_with_delivery:true})],m)[0]!;
  expect(plain.profit_full_minor).toBe(plain.price_minor-2*4000);expect(inside.profit_full_minor).toBe(inside.price_minor-2*4000-m.shippingMinor);
 });
 it("no ladder where Taager charges more per piece for several",()=>{expect(ladderProposals([L({tiers:[{quantity:2,price_minor:20000,cost_minor:9000}]})],m)).toEqual([]);});
 const fake=(facts:object,owner=false)=>{const calls:{fn:string;args:any}[]=[];return {calls,db:{select:async(t:string)=>owner&&t==="brain_listings"?[{listing_id:"x"}]:[],rpc:async(fn:string,args:any)=>{calls.push({fn,args});
  return fn==="brain_offer_inputs_core"?{facts,listings:[L()]}:fn==="store_offer_state"?[{id:"old",kind:"quantity",status:"approved",problem:null,listing_id:"x",quantity:4,price_minor:40000}]:fn==="brain_offers_save_core"?{saved:1}:fn==="brain_offers_apply_rules"?{enabled:true}:[];}}};};
 it("tells the database once per night and takes an old deal off; off, it calls nothing new",async()=>{
  const a=fake({});await proposeStandingOffers(a.db as never,"ae",m,Date.now());expect(a.calls.some(c=>c.fn==="brain_ladder_night")).toBe(false);
  const back=fake({quantity_ladder:true});await proposeStandingOffers(back.db as never,"ae",m,Date.now());
  expect(back.calls.find(c=>c.fn==="brain_ladder_night")?.args).toEqual({p_store:"ae",p_on:false,p_ids:[]});
  on("ae");const b=fake({});await proposeStandingOffers(b.db as never,"ae",m,Date.now());
  expect(b.calls.find(c=>c.fn==="brain_ladder_night")?.args).toEqual({p_store:"ae",p_on:true,p_ids:["old"]});
  const own=fake({},true);await proposeStandingOffers(own.db as never,"ae",m,Date.now());
  expect(own.calls.find(c=>c.fn==="brain_ladder_night")?.args.p_ids).toEqual([]); // an owner-approved product keeps its deal
  const fns=b.calls.map(c=>c.fn);expect(fns.indexOf("brain_ladder_night")).toBeLessThan(fns.indexOf("brain_offers_save_core"));
 });
});

describe("the nightly price step",()=>{
 const m=FACTS.ae;
 const row=(over:object)=>({listing_id:"x",sku:"S",slug:"x",title:"x",category:"home",image:null,price_minor:9900,hidden_reason:null,cost_minor:6000,floor_minor:8500,pricing:{},has_video:false,synced_at:null,...over});
 const shop={sku:"S",retailer:"shop",url:"https://shop.example/x",price_minor:11500,delivery_minor:0,match:"exact",confidence:0.95,credible:true,source:"live",seen_at:new Date().toISOString()};
 const run=(over:object,o:{evidence?:object[];max?:string}={})=>proposeReprices({select:async(t:string)=>t==="market_price_evidence"?o.evidence??[]:o.max?[{sku:"S",financials:{maxPrice:o.max}}]:[],rpc:async()=>null} as never,"ae",m,m.defaultDeliveryRateBps,[row(over)] as never,false);
 it("never moves an owner-approved price or its delivery setting while it earns the floor inside Taager's limits",async()=>{
  const pricing={state:"priced",delivery_included:true},price=12000;
  // The same product without the owner's mark is moved by shop prices: that was the fault.
  expect((await run({price_minor:price,pricing},{evidence:[shop]})).rows).toHaveLength(1);
  expect((await run({price_minor:price,pricing:{...pricing,owner_price:true}},{evidence:[shop]})).rows).toEqual([]);
 });
 it("still moves an owner-approved price that broke Taager's maximum",async()=>{
  const r=await run({price_minor:12000,pricing:{owner_price:true}},{max:"110"});expect(r.rows).toHaveLength(1);expect(r.rows[0]!.new_price_minor).toBeLessThanOrEqual(11000);
 });
 it("on: stores the base of the market's price style, and never one above Taager's maximum",async()=>{
  expect((await run({price_minor:10000})).rows).toEqual([]);on("ae");
  expect((await run({price_minor:10000})).rows[0]?.new_price_minor??10000).toBe(10000); // 149 would need a rise the 40% limit refuses
  expect((await run({price_minor:12900})).rows.filter(r=>Number(r.new_price_minor)>8500*1.4)).toEqual([]);
  for(const max of ["130","140",undefined]){
   const r=(await run({price_minor:12500,floor_minor:11000,cost_minor:8000},{...(max?{max}:{})})).rows[0];
   if(r&&max)expect(Number(r.new_price_minor)).toBeLessThanOrEqual(Number(max)*100);
   if(r&&!max)expect(basePrice("ae",Number(r.new_price_minor))).toBe(Number(r.new_price_minor));
  }
 });
});

describe("settings the nightly rules never undo",()=>{
 const m=FACTS.ae,shops=[{retailer:"shop",url:"https://shop.example/x",price_minor:11500,delivery_minor:0,match:"exact",confidence:0.95,credible:true,source:"live"}];
 const ask=(o:object)=>reprice({inputs:{cost_minor:6000,floor_minor:8500,suggested_minor:null,max_minor:null},competitors:shops as never,m,current_price_minor:12000,current_delivery_included:true,...o} as never);
 it("reprice() itself keeps an approved price, so the audit agrees with the night",()=>{
  expect(ask({}).action).toBe("change");expect(ask({owner_price:true}).action).toBe("keep");
  expect(ask({owner_price:true,inputs:{cost_minor:11500,floor_minor:11600,suggested_minor:null,max_minor:null}}).action).not.toBe("keep");
 });
 it("a store that is on keeps each product's own delivery setting, at the same total at the door",()=>{
  for(const inc of [true,false])for(const price of [9000,12000,16000,22000]){
   DELIVERED_PRICING.ae=false;const before=ask({current_price_minor:price,current_delivery_included:inc});
   on("ae");const after=ask({current_price_minor:price,current_delivery_included:inc});
   if(after.new_delivery_included!==undefined)expect(after.new_delivery_included).toBe(inc);
   if(after.action==="change"&&before.new_price_minor!==undefined)
    expect(after.new_price_minor!+(inc?0:m.shippingMinor)).toBe(before.new_price_minor+(before.new_delivery_included?0:m.shippingMinor));
  }
 });
 it("quantityOffers counts the fee once for a price that holds delivery",()=>{
  const inp={cost_minor:4000,floor_minor:7000},a=quantityOffers(14900,inp,m)[0]!,b=quantityOffers(14900,inp,m,true)[0]!;
  expect(a.price_minor).toBe(b.price_minor);expect(a.profit_delivered_minor-b.profit_delivered_minor).toBe(m.shippingMinor);
 });
});

describe("the price audit",()=>{
 it("takes the one delivery fee out of a pair when the product's own price holds delivery",()=>{
  const pair=(delivery_included:boolean)=>auditPrices({market:"ae",listings:[{listing_id:"x",sku:"S",title:"x",price_minor:14900,delivery_included,priced_with_delivery:delivery_included,band_exception:false,cost_minor:4000,floor_minor:7000,max_minor:null,tiers:[],rank:1}],evidence:[],daily_offers:[],
   offers:[{id:"o",kind:"quantity",listing_id:"x",quantity:2,price_minor:26800,problem:null}]} as never,FACTS.ae,Date.now()).rows[0]!.offers[0]!.profit_minor!;
  expect(pair(false)-pair(true)).toBe(FACTS.ae.shippingMinor);
 });
});

describe("the assistant's prices",()=>{
 it("are the shown ones when on, the released ones when off",()=>{
  expect(shownPrice("ae",12100)).toBe(12100);on("ae");expect(shownPrice("ae",12100)).toBe(deliveredPrice("ae",12100));
  TAAGER_DELIVERY.ae="taager_adds";expect(shownPrice("ae",12100)).toBe(12100);
 });
});
