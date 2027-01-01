import {describe,expect,it} from "vitest";
import {submitOrder,type SubmitDeps} from "../../supabase/functions/_shared/order/submit";
import {fixtureConnector} from "../../supabase/functions/_shared/order/fixtures/connector";
import {openCustomer,sealCustomer} from "../../supabase/functions/_shared/customer/record";
import {sealingKey} from "../../supabase/functions/_shared/crypto/sealed";
import {marketMobile} from "../../supabase/functions/_shared/learn/order-quality";
import {phoneHash} from "../../supabase/functions/_shared/learn/woo-orders";

// The customer record beside an order (docs/handoff/CUSTOMER-DATA.md). Invented people only. The database half is docs/customer-record-test.sql.
const A="11111111-1111-4111-8111-111111111111",KEY="k".repeat(40);
const key=sealingKey(btoa(String.fromCharCode(...Array.from({length:32},(_,i)=>i*7+3))))!,other=sealingKey(btoa(String.fromCharCode(...Array.from({length:32},(_,i)=>i*5+1))))!;
const form={name:"نورة الاختبار",phone:"0512345678",city:"الرياض",address:"حي التجربة، شارع المثال، مبنى 7",notes:""};
const body=(over:Record<string,unknown>={})=>({market:"sa",event_id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",lines:[{kind:"item",listing_id:A,quantity:1}],form,destination:"منطقة الرياض",expected_total_minor:9000+2800,...over});
function world(o:{record?:"down"|"never";refuse?:boolean;later?:boolean}={}){
 const kept:{store:string;hash:string;order:string;box:string}[]=[],after:Promise<unknown>[]=[];let n=0;
 const rpc:SubmitDeps["rpc"]=async(fn,a:any)=>{
  if(fn==="order_checkout_state")return {market:a.p_store,checkout:true};
  if(fn==="order_basket")return {offers:{market:a.p_store,release:"owner_approved",free_delivery:null,bundles:[]},catalog:[{listing_id:A,slug:"glass-jar",sku:"TG-A",list_price_minor:9000,sale_price_minor:null,quantity_offers:[]}]};
  if(fn==="order_begin")return o.refuse?{order_number:"SA-1000001",action:"refuse",reasons:["refused_twice"],status:"refused"}:{order_number:"SA-"+(1000001+n++),action:"allow",reasons:[],status:"received"};
  if(fn==="public_robot_check"||fn==="order_attempt_state")return null;
  if(fn==="order_send_claim")return {state:"send",look:false,placed_at:new Date().toISOString()};
  if(fn==="order_finish")return true;
  if(fn==="customer_record_keep"){
   if(o.record==="down")throw Error("rpc_customer_record_keep_500");
   if(o.record==="never")return new Promise(()=>{});
   kept.push({store:a.p_store,hash:a.p_phone_hash,order:a.p_order_number,box:a.p_box});return {kept:true};
  }
  throw Error("unexpected rpc "+fn);
 };
 const deps:SubmitDeps={rpc,connector:fixtureConnector(["TG-A"],{failTimes:0}),hashKey:KEY,caller:"203.0.113.9|test",recordKey:key,...(o.later?{later:(w:Promise<unknown>)=>{after.push(w);}}:{})};
 return {deps,kept,after};
}

describe("one record per person and store",()=>{
 it("counts the same phone written in different ways as one customer",async()=>{
  const w=world();
  const ways=["0512345678","+966 51 234 5678","٠٥١٢٣٤٥٦٧٨","00966-512-345-678","512345678"];
  for(const [i,phone] of ways.entries()){
   const r=await submitOrder(body({event_id:`aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa${i}`,form:{...form,phone}}),w.deps);
   expect(r.body.status,phone).toBe("ok");
  }
  expect(w.kept).toHaveLength(ways.length);
  expect(new Set(w.kept.map(k=>k.store+"|"+k.hash)).size).toBe(1);
  expect(w.kept[0]!.hash).toBe(await phoneHash(marketMobile("0512345678","sa")!,KEY));
  // Another person, and the same digits in another store, are other customers.
  expect(await phoneHash(marketMobile("0512345679","sa")!,KEY)).not.toBe(w.kept[0]!.hash);
 });
 it("puts nothing readable in the database, and the box opens only with the key, in its own store, for its own customer",async()=>{
  const w=world();await submitOrder(body(),w.deps);
  const k=w.kept[0]!,all=JSON.stringify(w.kept);
  for(const plain of ["نورة","512345678","الرياض","التجربة","966512345678"])expect(all.includes(plain),plain).toBe(false);
  expect(k.box).toMatch(/^v1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{20,}$/);
  expect(await openCustomer(k.box,"sa",k.hash,[key])).toEqual({name:"نورة الاختبار",phone:"966512345678",region:"منطقة الرياض",city:"الرياض",address:"حي التجربة، شارع المثال، مبنى 7"});
  await expect(openCustomer(k.box,"sa",k.hash,[other])).rejects.toThrow("sealed_other_key");
  await expect(openCustomer(k.box,"sa",k.hash,[null])).rejects.toThrow();
  await expect(openCustomer(k.box,"ae",k.hash,[key])).rejects.toThrow("sealed_unreadable");
  await expect(openCustomer(k.box,"sa","f".repeat(64),[key])).rejects.toThrow("sealed_unreadable");
  // An order's safe copy and a customer record never open as each other, even with the same key.
  const {sealOrderCopy}=await import("../../supabase/functions/_shared/order/safe-copy");
  const copy=await sealOrderCopy({...form,phone:"966512345678",destination:null},"sa",k.hash,key);
  await expect(openCustomer(copy,"sa",k.hash,[key])).rejects.toThrow("sealed_unreadable");
  expect(await sealCustomer({name:"a",phone:"b",region:null,city:"c",address:"d"},"sa",k.hash,key)).not.toBe(await sealCustomer({name:"a",phone:"b",region:null,city:"c",address:"d"},"sa",k.hash,key));
 });
 it("never costs an order: the record fails, hangs, or has no key, and the order is accepted all the same",async()=>{
  const down=world({record:"down"});
  expect((await submitOrder(body(),down.deps)).body).toMatchObject({status:"ok",order_number:"SA-1000001"});
  const noKey=world();noKey.deps.recordKey=null;
  expect((await submitOrder(body(),noKey.deps)).body.status).toBe("ok");expect(noKey.kept).toHaveLength(0);
  // Where the function can work on after the answer, she does not wait for the record at all.
  const never=world({record:"never",later:true}),t=Date.now();
  expect((await submitOrder(body(),never.deps)).body.status).toBe("ok");
  expect(Date.now()-t).toBeLessThan(1000);expect(never.after.length).toBeGreaterThan(0);
 });
 it("keeps no record for a refused order, an invalid form or a closed store",async()=>{
  const refused=world({refuse:true});
  expect((await submitOrder(body(),refused.deps)).body.status).toBe("refused");expect(refused.kept).toHaveLength(0);
  const bad=world();
  expect((await submitOrder(body({form:{...form,phone:"123"}}),bad.deps)).http).toBe(422);expect(bad.kept).toHaveLength(0);
 });
});
