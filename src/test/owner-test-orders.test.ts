import {describe,expect,it} from "vitest";
import {submitOrder,type SubmitDeps} from "../../supabase/functions/_shared/order/submit";
import {fixtureConnector} from "../../supabase/functions/_shared/order/fixtures/connector";
import type {CatalogRow} from "../../supabase/functions/_shared/order/price-order";
import {parseOrderAnswer} from "@/lib/store/order-client";

// Owner test orders (session 7): the whole checkout for a signed-in owner while checkout is off, on the same server path
// as a real order, never handed to the back office and never written where real orders are counted.
// The database's half (who is an owner, what is stored, the 7-day deletion) is proved in docs/owner-test-orders-test.sql.
const A="11111111-1111-4111-8111-111111111111",OWNER="00000000-0000-4000-8000-000000000001",KEY="k".repeat(40);
const rows:CatalogRow[]=[{listing_id:A,slug:"glass-jar-set",sku:"TG-A",list_price_minor:9000,sale_price_minor:null,quantity_offers:[{quantity:2,price_minor:16000}]}];
function world(o:{checkout?:boolean;owner?:string|null;gate?:string;ownerFails?:boolean}={}){
 const connector=fixtureConnector(["TG-A"]),calls:string[]=[],tests:any[]=[],writes:string[]=[];
 const rpc:SubmitDeps["rpc"]=async(fn,a:any)=>{
  calls.push(fn);
  if(fn==="order_checkout_state")return {market:a.p_store,checkout:o.checkout===true};
  if(fn==="order_basket")return {offers:{market:a.p_store,release:"owner_approved",free_delivery:null,bundles:[]},catalog:rows.filter(r=>a.p_listing_ids.includes(r.listing_id))};
  if(fn==="public_market_facts")return {};
  if(fn==="order_gate_preview")return {action:o.gate??"allow",reasons:o.gate==="hold"?["invalid_name"]:[],undelivered_90d:0};
  if(fn==="order_test_begin"){
   if(a.p_owner!==OWNER)throw Error("not_owner");
   const old=tests.find(t=>t.event===a.p_event_id);
   if(old)return {...old.answer,existing:true};
   const answer={order_number:"SA-"+(7000001+tests.length),action:a.p_gate.action,total_minor:a.p_quote.total_minor,existing:false,test:true};
   tests.push({event:a.p_event_id,answer,args:a});writes.push(fn);return answer;
  }
  // Anything that belongs to real orders must never be reached by a test order.
  if(fn==="order_begin"||fn==="order_finish"||fn==="order_gate"){writes.push(fn);throw Error("a test order reached "+fn);}
  throw Error("unexpected rpc "+fn);
 };
 const ownerOf=o.owner===undefined?undefined:async()=>{if(o.ownerFails)throw Error("auth down");return o.owner??null;};
 return {deps:{rpc,connector,hashKey:KEY,caller:"203.0.113.9|test",ownerOf} as SubmitDeps,connector,calls,tests,writes};
}
const form={name:"سارة أحمد",phone:"0512345678",city:"الرياض",address:"حي النخيل، شارع العليا، مبنى 12",notes:"اتصل قبل التوصيل"};
const body=(over:Record<string,unknown>={})=>({market:"sa",event_id:"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",lines:[{kind:"item",listing_id:A,quantity:2}],form,destination:"منطقة الرياض",expected_total_minor:16000+2800,...over});

describe("owner test orders",()=>{
 it("the server refuses without a valid owner session: a visitor, a failed check and no check at all get 'checkout off'",async()=>{
  for(const w of [world({owner:null}),world({owner:OWNER,ownerFails:true}),world()]){
   const r=await submitOrder(body(),w.deps);
   expect(r).toEqual({http:403,body:{status:"checkout_off"}});
   expect(w.calls).toEqual(["order_checkout_state"]);
   expect(w.tests).toHaveLength(0);expect(w.connector.calls).toBe(0);
  }
 });
 it("nothing the browser sends makes an order a test order",async()=>{
  const w=world({owner:null});
  const r=await submitOrder(body({test:true,is_test:true,owner:OWNER,owner_id:OWNER}),w.deps);
  expect(r.body).toEqual({status:"checkout_off"});
  expect(w.tests).toHaveLength(0);
 });
 it("a signed-in owner gets the full checkout with checkout off: same pricing and offer, a normal order number, marked as a test",async()=>{
  const w=world({owner:OWNER});
  const r=await submitOrder(body(),w.deps);
  expect(r.http).toBe(200);
  expect(r.body).toMatchObject({status:"ok",test:true,order_number:"SA-7000001",next:"call",subtotal_minor:16000,saving_minor:2000,delivery_minor:2800,total_minor:18800,slugs:["glass-jar-set"],pieces:2});
  expect(parseOrderAnswer(r.body)).toMatchObject({status:"ok",test:true,order_number:"SA-7000001"});
 });
 it("a test order never reaches the back-office connector, and never the real-order functions",async()=>{
  const w=world({owner:OWNER});
  await submitOrder(body(),w.deps);
  await submitOrder(body({event_id:"cccccccc-cccc-4ccc-8ccc-cccccccccccc"}),w.deps);
  expect(w.connector.calls).toBe(0);expect(w.connector.orders).toHaveLength(0);
  expect(w.writes).toEqual(["order_test_begin","order_test_begin"]);
  expect(w.calls).not.toContain("order_begin");expect(w.calls).not.toContain("order_gate");expect(w.calls).not.toContain("order_finish");
  expect(w.calls).toContain("order_gate_preview");
 });
 it("goes through the same validation and server pricing as a real order",async()=>{
  const w=world({owner:OWNER});
  expect((await submitOrder(body({form:{...form,phone:"123"}}),w.deps)).body).toMatchObject({status:"fix_form",field:"phone"});
  expect((await submitOrder(body({form:{...form,address:"x"}}),w.deps)).body).toMatchObject({status:"fix_form",field:"address"});
  expect((await submitOrder(body({expected_total_minor:1}),w.deps)).body).toMatchObject({status:"price_changed",quote:{total_minor:18800}});
  expect((await submitOrder(body({lines:[{kind:"item",listing_id:"99999999-9999-4999-8999-999999999999",quantity:1}]}),w.deps)).body).toEqual({status:"unavailable",closed:[{line:"i:99999999-9999-4999-8999-999999999999",parts:["99999999-9999-4999-8999-999999999999"]}]});
  expect(w.tests).toHaveLength(0);
 });
 it("stores no name, phone or address: items, totals, what a real order would have done next, and the one-way mark of the phone the look-up asks for",async()=>{
  const w=world({owner:OWNER,gate:"hold"});
  const r=await submitOrder(body(),w.deps);
  expect(r.body).toMatchObject({status:"ok",test:true,next:"review"});
  const kept=JSON.stringify(w.tests[0].args);
  expect(kept).not.toMatch(/سارة|512345678|النخيل|اتصل|browser_hash/);
  // Since 1 Jan 2027 (session M1): without it the order look-up could not find the test order. Kept 7 days with the row, like the one a real order has.
  expect(w.tests[0].args.p_phone_hash).toMatch(/^[0-9a-f]{64}$/);
  expect(w.tests[0].args).toMatchObject({p_store:"sa",p_owner:OWNER,p_gate:{action:"hold",reasons:["invalid_name"]},p_quote:{total_minor:18800,items:[{sku:"TG-A",slug:"glass-jar-set",quantity:2,total_minor:16000}]}});
 });
 it("a blacklisted phone is refused as a shopper would be, read only",async()=>{
  const w=world({owner:OWNER,gate:"refuse"});
  expect((await submitOrder(body(),w.deps)).body).toEqual({status:"refused",test:true});
  expect(w.connector.calls).toBe(0);
 });
 it("the same attempt twice is one test order",async()=>{
  const w=world({owner:OWNER});
  const a=await submitOrder(body(),w.deps),b=await submitOrder(body(),w.deps);
  expect((b.body as any).order_number).toBe((a.body as any).order_number);
  expect(w.tests).toHaveLength(1);
 });
 it("a signed-in owner's order is a test also once checkout is on (no real parcel by accident)",async()=>{
  const w=world({owner:OWNER,checkout:true});
  expect((await submitOrder(body(),w.deps)).body).toMatchObject({status:"ok",test:true});
  expect(w.connector.calls).toBe(0);expect(w.calls).not.toContain("order_begin");
 });
});
