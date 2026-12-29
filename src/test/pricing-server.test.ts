import {afterEach,describe,expect,it} from "vitest";
import {DELIVERED_PRICING,TAAGER_DELIVERY,type PriceMarket} from "../../supabase/functions/_shared/pricing/switch";
import {DELIVERY_FEE} from "../../supabase/functions/_shared/pricing/offer-rules";
import {basePrice,deliveredPrice,shownPrice} from "../../supabase/functions/_shared/pricing/delivered";
import {quoteOrder,requiredRegions,type CatalogRow,type OrderLineIn,type OrderOffers} from "../../supabase/functions/_shared/order/price-order";
import {connectorOrder} from "../../supabase/functions/_shared/order/woo-order";
import {ladderProposals,proposeOffers,type OfferListing} from "../../supabase/functions/_shared/brain/offers";
import {floorMinor,reprice} from "../../supabase/functions/_shared/brain/economics";
import {MARKETS as FACTS} from "../../supabase/functions/_shared/brain/markets";
import {proposeReprices,proposeStandingOffers} from "../../supabase/functions/_shared/learn/daily";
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
  const server:CatalogRow[]=prices.map((p,i)=>({listing_id:id(i),slug:"p"+i,sku:"S"+i,list_price_minor:p,sale_price_minor:null,quantity_offers:deals[i]!}));
  const released:OrderOffers={free_delivery:{threshold_minor:1},bundles};
  const rows=parsePublicListings(prices.map((p,i)=>({listing_id:id(i),slug:"p"+i,title:"منتج",price_minor:String(p),currency:cur[m],category_release:"owner_approved",approved_category_slugs:["home"]})),m);
  const offers=parseStoreOffers({release:"owner_approved",market:m,...released},m);
  return {server,released,rows,offers,line:new Map(server.map(r=>[r.listing_id,r.quantity_offers.map(o=>({...o,price_minor:basePrice(m,o.price_minor)}))]))};
 };
 const item=(n:number,quantity=1):CartLine=>({kind:"item",listing_id:id(n),slug:"p"+n,title:"p",image:null,quantity});
 const set=(quantity=1):CartLine=>({kind:"bundle",bundle_id:id(9),slug:"set",title:"s",image:null,quantity});
 const wire=(c:CartLine[])=>c.map((l):OrderLineIn=>l.kind==="item"?{kind:"item",listing_id:l.listing_id,quantity:l.quantity}:{kind:"bundle",bundle_id:l.bundle_id,quantity:l.quantity});
 const baskets:[string,CartLine[]][]=[["1 product",[item(0)]],["2 products",[item(0),item(1)]],["3 products",[item(0),item(1),item(2)]],["a pair",[item(0,2)]],["5 pieces",[item(0,5)]],["a set and a product",[set(),item(2)]],["two sets",[set(2)]]];
 for(const m of MARKETS)it.each(baskets)(`${m}: %s`,(_n,cart)=>{
  on(m);const w=world(m),place=requiredRegions(m)[0]!;
  const cartTotal=priceCart(cart,w.rows,w.offers.bundles,w.line).subtotal,q=quoteOrder(m,wire(cart),w.server,w.released,place);
  if(!q.ok)throw Error(q.problem);
  expect(BigInt(q.quote.subtotal_minor)).toBe(cartTotal);
  // One fee, whatever the basket: the free-delivery threshold rests while prices hold delivery.
  expect(q.quote.delivery_minor).toBe(deliveryFee(m));expect(q.quote.free_delivery).toBe("");
  expect(q.quote.items.reduce((s,i)=>s+i.total_minor,0)).toBe(q.quote.subtotal_minor);
 });
 it("one product costs exactly the price its page shows",()=>{
  for(const m of MARKETS){on(m);const w=world(m),q=quoteOrder(m,wire([item(3)]),w.server,w.released,requiredRegions(m)[0]!);
   expect(q.ok&&q.quote.total_minor).toBe(deliveredPrice(m,188*unit[m]));}
 });
 it("off: released prices and the threshold are used as they are",()=>{
  const w=world("sa"),q=quoteOrder("sa",wire([item(0)]),w.server,w.released,requiredRegions("sa")[0]!);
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

const L=(over:Partial<OfferListing>={}):OfferListing=>({listing_id:"x",slug:"x",title:"شامبو للشعر",category:"kitchen",price_minor:6900,cost_minor:2000,floor_minor:3500,rank:1,
 tiers:[{quantity:2,price_minor:6000,cost_minor:3600},{quantity:3,price_minor:8500,cost_minor:5200}],...over});
describe("the nightly quantity ladder",()=>{
 const m=FACTS.ae;
 it("gives 2 and 3 pieces to a product outside the old sections, each cheaper per piece and above the floor",()=>{
  const p=ladderProposals([L()],m);expect(p.map(x=>x.quantity)).toEqual([2,3]);
  let per=6900;for(const s of p){expect(s.price_minor/s.quantity).toBeLessThan(per);per=s.price_minor/s.quantity;expect(s.profit_full_minor).toBeGreaterThanOrEqual(floorMinor(m));}
  for(const s of ladderProposals([L()],m,new Set(),true))expect(deliveredPrice("ae",s.price_minor)-DELIVERY_FEE.ae).toBe(s.price_minor);
  expect(p[1]!.price_minor).toBeLessThanOrEqual(Math.floor((p[0]!.price_minor+6900)*0.97));
  expect(ladderProposals([L({title:"خلاط كهربائي"})],m)).toEqual([]);expect(ladderProposals([L({price_minor:13000,floor_minor:7000,cost_minor:4000})],m)).toEqual([]); // one per home; dearer than the limit
 });
 it("is proposed in both states, and leaves an owner-approved product's pair alone",()=>{
  const args={market:m,listings:[L()]};
  expect(proposeOffers(args).quantity).toHaveLength(2);on("ae");
  expect(proposeOffers(args).quantity).toHaveLength(2);expect(proposeOffers({...args,keepPairs:new Set(["x"])}).quantity).toEqual([]);
 });
 it("needs Taager's own quantity price, and states what two would earn at two single costs",()=>{const two=ladderProposals([L()],m)[0]!;expect(two.profit_full_minor).toBe(two.price_minor-2*2000);expect(two.profit_minor).toBe(two.price_minor-3600);
  expect(ladderProposals([L({tiers:[]})],m)).toEqual([]);expect(proposeOffers({market:m,listings:[L()],trust:{quantity:false}}).quantity).toEqual([]);});
 it("no ladder where Taager charges more per piece for several",()=>{expect(ladderProposals([L({tiers:[{quantity:2,price_minor:10000,cost_minor:4500}]})],m)).toEqual([]);});
 const fake=(facts:object,owner=false,quantity=4)=>{const calls:{fn:string;args:any}[]=[];return {calls,db:{select:async(t:string)=>owner&&t==="brain_listings"?[{listing_id:"x"}]:[],rpc:async(fn:string,args:any)=>{calls.push({fn,args});
  return fn==="brain_offer_inputs_core"?{facts,listings:[L()]}:fn==="store_offer_state"?[{id:"old",kind:"quantity",status:"approved",problem:null,listing_id:"x",quantity,price_minor:quantity*10000}]:fn==="brain_offers_save_core"?{saved:1}:fn==="brain_offers_apply_rules"?{enabled:true}:[];}}};};
 it("tells the database once per night and takes an old deal off, in both states",async()=>{
  const a=fake({});await proposeStandingOffers(a.db as never,"ae",m);expect(a.calls.filter(c=>c.fn==="brain_ladder_night").map(c=>c.args)).toEqual([{p_store:"ae",p_on:false,p_ids:["old"]}]);
  on("ae");const b=fake({});await proposeStandingOffers(b.db as never,"ae",m);
  expect(b.calls.find(c=>c.fn==="brain_ladder_night")?.args).toEqual({p_store:"ae",p_on:true,p_ids:["old"]});
  const own=fake({},true,2);await proposeStandingOffers(own.db as never,"ae",m);
  expect(own.calls.find(c=>c.fn==="brain_ladder_night")?.args.p_ids).toEqual([]); // an owner-approved product keeps its pair
  const fns=b.calls.map(c=>c.fn);expect(fns.indexOf("brain_ladder_night")).toBeLessThan(fns.indexOf("brain_offers_save_core"));
 });
});

describe("the nightly price step",()=>{
 const m=FACTS.ae;
 const row=(over:object)=>({listing_id:"x",sku:"S",slug:"x",title:"x",category:"home",image:null,price_minor:9900,hidden_reason:null,cost_minor:6000,floor_minor:8500,pricing:{},has_video:false,synced_at:null,...over});
 const shop={sku:"S",retailer:"shop",url:"https://shop.example/x",price_minor:11500,delivery_minor:0,match:"exact",confidence:0.95,credible:true,source:"live",seen_at:new Date().toISOString()};
 const run=(over:object,o:{evidence?:object[];max?:string}={})=>proposeReprices({select:async(t:string)=>t==="market_price_evidence"?o.evidence??[]:o.max?[{sku:"S",financials:{maxPrice:o.max}}]:[],rpc:async()=>null} as never,"ae",m,m.defaultDeliveryRateBps,[row(over)] as never,false);
 it("never moves an owner-approved price or its delivery setting while it earns the floor inside Taager's limits",async()=>{
  const pricing={state:"priced"},price=12000;
  // The same product without the owner's mark is moved by shop prices: that was the fault.
  expect((await run({price_minor:price,pricing},{evidence:[shop]})).rows).toHaveLength(1);
  expect((await run({price_minor:price,pricing:{...pricing,owner_price:true}},{evidence:[shop]})).rows).toEqual([]);
 });
 it("still moves an owner-approved price that broke Taager's maximum",async()=>{
  const r=await run({price_minor:12000,pricing:{owner_price:true}},{max:"110"});expect(r.rows).toHaveLength(1);expect(r.rows[0]!.new_price_minor).toBeLessThanOrEqual(11000);
 });
 it("on: stores the base of the market's price style, and never one above Taager's maximum",async()=>{
  expect((await run({price_minor:10000})).rows).toEqual([]);on("ae");
  expect((await run({price_minor:10000})).rows[0]?.new_price_minor??10000).toBe(10000); // 119 at the door is already in the style
  expect((await run({price_minor:12900})).rows.filter(r=>Number(r.new_price_minor)>12900)).toEqual([]);
  for(const max of ["130","140",undefined]){
   const r=(await run({price_minor:12500,floor_minor:11000,cost_minor:8000},{...(max?{max}:{})})).rows[0];
   if(r&&max)expect(Number(r.new_price_minor)).toBeLessThanOrEqual(Number(max)*100);
   if(r&&!max)expect(basePrice("ae",Number(r.new_price_minor))).toBe(Number(r.new_price_minor));
  }
 });
});

describe("settings the nightly rules never undo",()=>{
 const m=FACTS.ae,shops=[{retailer:"shop",url:"https://shop.example/x",price_minor:11500,delivery_minor:0,match:"exact",confidence:0.95,credible:true,source:"live"}];
 const ask=(o:object)=>reprice({inputs:{cost_minor:6000,floor_minor:8500,suggested_minor:null,max_minor:null},competitors:shops as never,m,current_price_minor:12000,...o} as never);
 it("reprice() itself keeps an approved price, so the audit agrees with the night",()=>{
  expect(ask({}).action).toBe("change");expect(ask({owner_price:true}).action).toBe("keep");
  expect(ask({owner_price:true,inputs:{cost_minor:11500,floor_minor:11600,suggested_minor:null,max_minor:null}}).action).not.toBe("keep");
 });
 it("the rule's price is the same in both states: only what is shown adds the fee",()=>{
  for(const price of [9000,12000,16000,22000]){
   DELIVERED_PRICING.ae=false;const before=ask({current_price_minor:price});
   on("ae");const after=ask({current_price_minor:price});
   expect([after.action,after.new_price_minor]).toEqual([before.action,before.new_price_minor]);
  }
 });
});

describe("the assistant's prices",()=>{
 it("are the shown ones when on, the released ones when off",()=>{
  expect(shownPrice("ae",12100)).toBe(12100);on("ae");expect(shownPrice("ae",12100)).toBe(deliveredPrice("ae",12100));
  TAAGER_DELIVERY.ae="taager_adds";expect(shownPrice("ae",12100)).toBe(12100);
 });
});
