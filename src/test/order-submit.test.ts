import {describe,expect,it} from "vitest";
import {submitOrder,type SubmitDeps} from "../../supabase/functions/_shared/order/submit";
import {quoteOrder,requiredRegions,splitSetPrice,type CatalogRow,type OrderOffers} from "../../supabase/functions/_shared/order/price-order";
import {fixtureConnector} from "../../supabase/functions/_shared/order/fixtures/connector";
import {phoneHash} from "../../supabase/functions/_shared/learn/woo-orders";
import {priceCart} from "@/components/store/ShopCartPage";
import {freeDeliveryState} from "@/lib/store/free-delivery";
import {deliveryFee} from "@/lib/store/delivery-fees";
import type {CartLine} from "@/lib/store/shop-cart";
import type {PublicListing} from "@/lib/store/public-catalog";
import {metaEventFor} from "@/lib/analytics/meta-events";
import {parseOrderAnswer} from "@/lib/store/order-client";
import {normalizeWooOrder} from "../../supabase/functions/_shared/learn/woo-orders";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";

// FIXTURE-ONLY end-to-end: the order endpoint's whole path against an in-memory database double (the same decisions
// as order_begin / order_risk, which docs/cod-orders-test.sql and scripts/order-safety-sim.ts prove on Postgres) and the fixture back-office connector.
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222",C="33333333-3333-4333-8333-333333333333",SET="44444444-4444-4444-8444-444444444444";
const KEY="k".repeat(40);
const rows:CatalogRow[]=[
 {listing_id:A,slug:"glass-jar-set",sku:"TG-A",list_price_minor:9000,sale_price_minor:null,quantity_offers:[{quantity:2,price_minor:16000}]},
 {listing_id:B,slug:"kids-lunch-box",sku:"TG-B",list_price_minor:6000,sale_price_minor:5000,quantity_offers:[]},
 {listing_id:C,slug:"hair-towel",sku:"TG-C",list_price_minor:4000,sale_price_minor:null,quantity_offers:[]},
];
const offers={market:"sa",release:"owner_approved",free_delivery:{threshold_minor:22000},
 bundles:[{id:SET,slug:"kitchen-duo",title:"طقم",price_minor:12000,items:[{listing_id:A,quantity:1},{listing_id:C,quantity:1}]}]};

function world(opts:{checkout?:boolean;undelivered?:number;failTimes?:number}={}){
 const orders=new Map<string,any>(),attempts:{phone:string;basket:string;decision:string}[]=[];
 const connector=fixtureConnector(["TG-A","TG-B","TG-C"],{failTimes:opts.failTimes??0});
 const calls:string[]=[];
 const rpc:SubmitDeps["rpc"]=async(fn,a:any)=>{
  calls.push(fn);
  if(fn==="order_checkout_state")return {market:a.p_store,checkout:opts.checkout!==false};
  if(fn==="order_basket"){const ids=new Set<string>([...a.p_listing_ids,...offers.bundles.filter((b:any)=>a.p_bundle_ids.includes(b.id)).flatMap((b:any)=>b.items.map((i:any)=>i.listing_id))]);
   return {offers:{...offers,market:a.p_store},catalog:rows.filter(r=>ids.has(r.listing_id))};}
  if(fn==="order_begin"){
   if(opts.checkout===false)throw Error("checkout_off");
   const old=orders.get(a.p_event_id);
   if(old&&(old.phone_hash!==a.p_phone_hash||old.basket_hash!==a.p_basket_hash||old.total_minor!==a.p_quote.total_minor))return {conflict:true};
   if(old)return {...old,existing:true};
   const repeat=attempts.some(x=>x.phone===a.p_phone_hash&&x.basket===a.p_basket_hash&&x.decision!=="refuse");
   const reasons=[...(repeat?["duplicate_order"]:[]),...(a.p_name_problem?["unreal_name"]:[])],action=(opts.undelivered??0)>=2?"refuse":reasons.length?"hold":"allow";
   attempts.push({phone:a.p_phone_hash,basket:a.p_basket_hash,decision:action});
   const o={order_number:"SA-"+(1000001+orders.size),action,reasons,status:action==="refuse"?"refused":"received",connector_order_id:null,total_minor:a.p_quote.total_minor,quote:a.p_quote,source:a.p_source,phone_hash:a.p_phone_hash,basket_hash:a.p_basket_hash,tries:0};
   orders.set(a.p_event_id,o);return {...o,existing:false};
  }
  if(fn==="public_robot_check"||fn==="order_attempt_state")return null;
  if(fn==="order_send_claim"){const o=[...orders.values()].find(x=>x.order_number===a.p_order_number);return o.status==="sent"?{state:"sent"}:{state:"send",look:o.tries++>0,placed_at:new Date().toISOString()};}
  if(fn==="order_finish"){for(const o of orders.values())if(o.order_number===a.p_order_number){o.status=a.p_connector_order_id?"sent":"failed";o.connector_order_id=a.p_connector_order_id;}return true;}
  throw Error("unexpected rpc "+fn);
 };
 return {deps:{rpc,connector,hashKey:KEY,caller:"203.0.113.9|test"} as SubmitDeps,connector,orders,calls};
}
const form={name:"سارة أحمد",phone:"0512345678",city:"الرياض",address:"حي النخيل، شارع العليا، مبنى 12",notes:"اتصل قبل التوصيل"};
const body=(over:Record<string,unknown>={})=>({market:"sa",event_id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",lines:[{kind:"item",listing_id:A,quantity:2},{kind:"item",listing_id:C,quantity:1}],form,destination:"منطقة الرياض",
 expected_total_minor:16000+4000+2800,attribution:{first:{source:"instagram",medium:"paid",campaign:"launch",click_ids:{fbclid:"abc"}},last:{source:"facebook",medium:"paid",campaign:"winter-kitchen",click_ids:{fbclid:"xyz"}}},...over});

describe("COD order submission, end to end against the fixture connector (FIXTURE-ONLY)",()=>{
 it("says that ordering is only paused when the last Taager sync is too old, and still does nothing",async()=>{
  const w=world(),rpc=w.deps.rpc;w.deps.rpc=async(fn,a:any)=>fn==="order_checkout_state"?{market:a.p_store,checkout:false,why:"sync"}:rpc(fn,a);
  expect(await submitOrder(body(),w.deps)).toEqual({http:403,body:{status:"checkout_off",why:"sync"}});expect(w.connector.calls).toBe(0);expect(w.orders.size).toBe(0);
 });
 it("does nothing while order submission is switched off: no pricing, no order, nothing sent",async()=>{
  const w=world({checkout:false});
  const r=await submitOrder(body(),w.deps);
  expect(r).toEqual({http:403,body:{status:"checkout_off"}});
  expect(w.calls).toEqual(["order_checkout_state"]);
  expect(w.connector.calls).toBe(0);
 });
 it("the order keeps its first and last source and the click ids; the order site gets no click id",async()=>{
  const w=world(),touch=(source:string,x:Record<string,unknown>={})=>({source,medium:"paid",campaign:source+"-c",content:source+"-ad",click_ids:{},...x});
  await submitOrder(body({attribution:{first:touch("tiktok"),last:touch("snapchat",{click_ids:{sccid:"-"}}),click_ids:{sccid:"fake-snap-0001",ttclid:"fake-tiktok-01",gclid:"no",evil:"fake-evil-0001",fbclid:"<script>alert(1)"},consent:"granted"}}),w.deps);
  const kept=[...w.orders.values()][0]!.source;
  expect(kept).toEqual({source:"snapchat",medium:"paid",campaign:"snapchat-c",content:"snapchat-ad",paid_click:"sccid",first_source:"tiktok",first_medium:"paid",first_campaign:"tiktok-c",first_content:"tiktok-ad",click_ids:{sccid:"fake-snap-0001",ttclid:"fake-tiktok-01"},consent:"granted"});
  expect(JSON.stringify(w.connector.orders)).not.toMatch(/fake-snap-0001|fake-tiktok-01|granted/);
 });
 it("prices on the server, gates, sends the order with number, phone and traffic source in its meta, and answers with the shared event id",async()=>{
  const w=world();
  const r=await submitOrder(body(),w.deps);
  expect(r.http).toBe(200);
  expect(r.body).toMatchObject({status:"ok",order_number:"SA-1000001",event_id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",next:"call",subtotal_minor:20000,saving_minor:2000,delivery_minor:2800,total_minor:22800});
  expect(w.connector.orders).toHaveLength(1);
  const sent=w.connector.orders[0]!.order,meta=Object.fromEntries(sent.meta_data.map(m=>[m.key,m.value]));
  expect(sent).toMatchObject({status:"processing",payment_method:"cod",set_paid:false,currency:"SAR"});
  expect(sent.line_items).toEqual([{sku:"TG-A",quantity:2,subtotal:"160.00",total:"160.00"},{sku:"TG-C",quantity:1,subtotal:"40.00",total:"40.00"}]);
  expect(sent.shipping_lines[0]!.total).toBe("28.00");
  expect(meta).toMatchObject({ym_order_number:"SA-1000001",ym_phone:"+966512345678",ym_event_id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",ym_last_source:"facebook",ym_last_medium:"paid",ym_last_campaign:"winter-kitchen",ym_paid_click:"fbclid",ym_first_source:"instagram",ym_gate:"allow"});
  expect(sent.billing).toMatchObject({first_name:"سارة أحمد",phone:"+966512345678",city:"الرياض",country:"SA"});
  // Our own record holds the order and a one-way phone hash, never the name, the phone or the address.
  const kept=JSON.stringify([...w.orders.values()]);
  expect(kept).not.toMatch(/سارة|512345678|النخيل/);
  expect([...w.orders.values()][0]).toMatchObject({status:"sent",connector_order_id:5001,phone_hash:await phoneHash("966512345678",KEY)});
  // The daily loop reads the same order back from the connector: source, campaign and the same phone hash.
  const read=await normalizeWooOrder({id:5001,number:"5001",status:"processing",date_created_gmt:"2026-12-01T10:00:00",date_modified_gmt:"2026-12-01T10:00:00",total:"228.00",shipping_total:"28.00",billing:sent.billing,line_items:sent.line_items,meta_data:sent.meta_data},MARKETS.sa,"+966",KEY);
  expect(read).toMatchObject({source:{source:"facebook",medium:"paid",campaign:"winter-kitchen",paid_click:"fbclid"},phone_hash:await phoneHash("966512345678",KEY)});
 });
 it("order_submitted's Meta twin Purchase is named by the order number and carries the order value",async()=>{
  const r=await submitOrder(body(),world().deps),ok=parseOrderAnswer(r.body);
  if(ok.status!=="ok")throw Error("not ok");
  const e=metaEventFor("order_submitted",{market:"sa",event_id:ok.event_id,order_number:ok.order_number,value_minor:String(ok.total_minor),slugs:ok.slugs,quantity:ok.pieces},ok.event_id);
  expect(e).toMatchObject({name:"Purchase",event_id:"purchase.SA-1000001",params:{value:228,currency:"SAR",content_ids:["glass-jar-set","hair-towel"],num_items:3,order_id:"SA-1000001"}});
 });
 it("a double tap or a retry with the same event id is one order, sent once",async()=>{
  const w=world();
  const a=await submitOrder(body(),w.deps),b=await submitOrder(body(),w.deps);
  expect(b.body).toMatchObject({status:"ok",order_number:(a.body as any).order_number});
  expect(w.connector.orders).toHaveLength(1);expect(w.connector.calls).toBe(1);
 });
 it("shows the new total instead of ordering when the total she saw is not the server's",async()=>{
  const w=world();
  const r=await submitOrder(body({expected_total_minor:1}),w.deps);
  expect(r).toEqual({http:409,body:{status:"price_changed",quote:{subtotal_minor:20000,saving_minor:2000,delivery_minor:2800,total_minor:22800,free_delivery:""}}});
  expect(w.calls).not.toContain("order_begin");expect(w.connector.calls).toBe(0);
 });
 it("ships free from the store's approved amount, whatever is in the basket, and sends our set as its real pieces with the set price shared between them",async()=>{
  const w=world();
  const lines=[{kind:"bundle",bundle_id:SET,quantity:1},{kind:"item",listing_id:B,quantity:2}];
  const r=await submitOrder(body({lines,expected_total_minor:12000+10000}),w.deps);
  expect(r.body).toMatchObject({status:"ok",subtotal_minor:22000,delivery_minor:0,total_minor:22000});
  const sent=w.connector.orders[0]!.order;
  expect(sent.line_items.map(l=>l.sku+"×"+l.quantity)).toEqual(["TG-A×1","TG-C×1","TG-B×2"]);
  expect(sent.line_items.reduce((s,l)=>s+Math.round(Number(l.total)*100),0)).toBe(22000);
  expect(sent.shipping_lines[0]).toMatchObject({total:"0.00"});
  expect(Object.fromEntries(sent.meta_data.map(m=>[m.key,m.value]))).toMatchObject({ym_free_delivery:"threshold",ym_sets:"kitchen-duo"});
  expect(splitSetPrice(1000,[{weight:1},{weight:1},{weight:1}])).toEqual([333,333,334]);
 });
 it("refuses a blacklisted phone politely and sends nothing; one refused order alone goes on (Taager's call confirms it)",async()=>{
  const blocked=world({undelivered:2});
  expect(await submitOrder(body(),blocked.deps)).toEqual({http:200,body:{status:"refused"}});
  expect(blocked.connector.calls).toBe(0);
  const once=world({undelivered:1});
  expect((await submitOrder(body(),once.deps)).body).toMatchObject({status:"ok",next:"call"});
  expect(once.connector.orders[0]!.order.status).toBe("processing");
 });
 it("one digit from end to end is put right in the form; a number that only looks made up is taken, and marked so that the database holds it",async()=>{
  const w=world(),rpc=w.deps.rpc,marks:unknown[]=[];w.deps.rpc=async(fn,a:any)=>{if(fn.startsWith("order_begin"))marks.push(a.p_facts.phone);return rpc(fn,a);};
  for(const phone of ["0555555555","+966 55 555 5555","٠٥٥٥٥٥٥٥٥٥"])expect((await submitOrder(body({form:{...form,phone}}),w.deps)),phone).toEqual({http:422,body:{status:"fix_form",field:"phone",reason:"repeated_digit",other_market:null}});
  expect(w.calls).toEqual([]);expect(w.connector.calls).toBe(0);
  for(const phone of ["0500000000","0550000000","0551234567"])expect((await submitOrder(body({event_id:crypto.randomUUID(),form:{...form,phone}}),w.deps)).body,phone).toMatchObject({status:"ok"});
  expect(marks).toEqual(["unreal","unreal","unreal"]);
 });
 it("puts a test name right in the form, holds a joke name (sent on hold), asks to fix a phone from another country, and rejects an item that is no longer released",async()=>{
  const w=world();
  expect((await submitOrder(body({form:{...form,name:"test"}}),w.deps)).body).toEqual({status:"fix_form",field:"name",reason:"test_text"});expect(w.connector.calls).toBe(0);
  expect((await submitOrder(body({form:{...form,name:"Mickey Mouse"}}),w.deps)).body).toMatchObject({status:"ok",next:"review"});
  expect(w.connector.orders[0]!.order.status).toBe("on-hold");
  expect((await submitOrder(body({form:{...form,phone:"+201012345678"}}),w.deps)).body).toEqual({status:"fix_form",field:"phone",reason:"wrong_country_phone",other_market:"eg"});
  expect((await submitOrder(body({lines:[{kind:"item",listing_id:"99999999-9999-4999-8999-999999999999",quantity:1}]}),w.deps)).body).toEqual({status:"unavailable",closed:[{line:"i:99999999-9999-4999-8999-999999999999",parts:["99999999-9999-4999-8999-999999999999"]}]});
  expect((await submitOrder(body({lines:[{kind:"item",listing_id:A,quantity:7}]}),w.deps)).http).toBe(400);
  expect((await submitOrder(body({lines:[{kind:"item",listing_id:A,quantity:1,price_minor:1}],expected_total_minor:1+2800}),w.deps)).body).toMatchObject({status:"price_changed"}); // a price from the browser is ignored
 });
 it("a direct request cannot order a product that is out of stock or off sale, alone, beside others or inside a set; nothing is written",async()=>{
  // order_basket answers only what can be sold now: the glass jar (A) is not in it any more.
  const cases=[[{kind:"item",listing_id:A,quantity:1}],[{kind:"item",listing_id:C,quantity:1},{kind:"item",listing_id:A,quantity:1}],[{kind:"bundle",bundle_id:SET,quantity:1}]];
  for(const lines of cases){
   const w=world(),live=w.deps.rpc,deps:SubmitDeps={...w.deps,rpc:async(fn,a)=>{const r=await live(fn,a);return fn==="order_basket"?{...(r as {offers:unknown}),catalog:(r as {catalog:CatalogRow[]}).catalog.filter(x=>x.listing_id!==A)}:r;}};
   const r=await submitOrder(body({lines}),deps);
   expect(r.http).toBe(409);expect(r.body).toMatchObject({status:"unavailable"});
   expect(w.connector.orders).toHaveLength(0);expect(w.orders.size).toBe(0);expect(w.calls).not.toContain("order_begin");
  }
 });
 it("when the back office does not answer, the customer is asked to try again and the retry reuses the same order number",async()=>{
  const w=world({failTimes:1});
  expect(await submitOrder(body(),w.deps)).toEqual({http:503,body:{status:"try_again",reason:"connector"}});
  expect([...w.orders.values()][0].status).toBe("failed");
  const again=await submitOrder(body(),w.deps);
  expect(again.body).toMatchObject({status:"ok",order_number:"SA-1000001"});
  expect(w.connector.orders).toHaveLength(1);
 });
 it("asks for the Saudi region from the supplier's own list and hands it to the back office as the order's state",async()=>{
  for(const destination of [null,"","الرياض","Riyadh"]){
   const w=world();
   expect((await submitOrder(body({destination}),w.deps)).body).toEqual({status:"fix_form",field:"destination",reason:"required"});
   expect(w.connector.calls).toBe(0);
  }
  const w=world();
  expect((await submitOrder(body(),w.deps)).body).toMatchObject({status:"ok"});
  const sent=w.connector.orders[0]!;
  expect(sent.order.shipping).toMatchObject({state:"منطقة الرياض",country:"SA"});
  expect(sent.order.billing["state"]).toBe("منطقة الرياض");
 });
 it("asks for the governorate in Egypt before taking the order",async()=>{
  const r=await submitOrder(body({market:"eg",form:{...form,phone:"01012345678"},expected_total_minor:0}),world().deps);
  expect(r.body).toEqual({status:"fix_form",field:"destination",reason:"required"});
 });
});

describe("the server prices a basket exactly as the cart shows it",()=>{
 const listing=(r:CatalogRow):PublicListing=>({listing_id:r.listing_id,slug:r.slug,title:r.slug,price_minor:String(r.sale_price_minor??r.list_price_minor),currency:"SAR"} as PublicListing);
 const so:OrderOffers={free_delivery:{threshold_minor:22000},bundles:offers.bundles};
 const baskets:CartLine[][]=[
  [{kind:"item",listing_id:A,slug:"a",title:"a",image:null,quantity:1}],
  [{kind:"item",listing_id:A,slug:"a",title:"a",image:null,quantity:3},{kind:"item",listing_id:B,slug:"b",title:"b",image:null,quantity:1}],
  [{kind:"item",listing_id:A,slug:"a",title:"a",image:null,quantity:2},{kind:"item",listing_id:C,slug:"c",title:"c",image:null,quantity:4}],
  [{kind:"bundle",bundle_id:SET,slug:"kitchen-duo",title:"s",image:null,quantity:2}],
  [{kind:"bundle",bundle_id:SET,slug:"kitchen-duo",title:"s",image:null,quantity:1},{kind:"item",listing_id:B,slug:"b",title:"b",image:null,quantity:2}],
  [{kind:"item",listing_id:B,slug:"b",title:"b",image:null,quantity:6},{kind:"item",listing_id:C,slug:"c",title:"c",image:null,quantity:6}],
 ];
 it.each(baskets.map((b,i)=>[i,b] as const))("basket %i: same subtotal, saving, free delivery and total at the door",(_i,lines)=>{
  const lineOffers=new Map(rows.map(r=>[r.listing_id,r.quantity_offers]));
  const cart=priceCart(lines,rows.map(listing),offers.bundles as never,lineOffers);
  const fd=freeDeliveryState(cart.lines,so,cart.blocked);
  const shown=cart.subtotal+(fd.free?0n:BigInt(deliveryFee("sa")!));
  const server=quoteOrder("sa",lines.map(l=>l.kind==="item"?{kind:"item",listing_id:l.listing_id,quantity:l.quantity}:{kind:"bundle",bundle_id:l.bundle_id,quantity:l.quantity}),rows,so,"منطقة الرياض");
  if(!server.ok)throw Error(server.problem);
  expect({subtotal:BigInt(server.quote.subtotal_minor),saving:BigInt(server.quote.saving_minor),free:server.quote.free_delivery!=="",total:BigInt(server.quote.total_minor)}).toEqual({subtotal:cart.subtotal,saving:cart.saving,free:fd.free,total:shown});
  expect(server.quote.items.reduce((s,i)=>s+i.total_minor,0)).toBe(server.quote.subtotal_minor);
 });
 it("charges the cart's one fee in every market, whatever the region",()=>{
  for(const m of ["sa","ae","om","eg","iq"] as const)for(const d of requiredRegions(m)){
   const q=quoteOrder(m,[{kind:"item",listing_id:A,quantity:1}],rows,{free_delivery:null,bundles:[]},d);
   expect(q.ok&&q.quote.delivery_minor).toBe(deliveryFee(m));}
 });
});
