import {describe,expect,it} from "vitest";
import {recheckLivePictures} from "../../supabase/functions/_shared/brain/picture-recheck";
import type {Db} from "../../supabase/functions/_shared/brain/db";

// Live products' main pictures are re-checked with the picture rule; nothing is added, the whole-product photo leads.
describe("main-picture re-check of products already on the store",()=>{
 const car=[{id:"11111111-1111-4111-8111-111111111111.jpg",alt:"قريب"},{id:"22222222-2222-4222-8222-222222222222.jpg",alt:"كاملة"},{id:"33333333-3333-4333-8333-333333333333.jpg",alt:"عرض"}];
 function world(answer:unknown){
  const patches:{table:string;filter:string;body:any}[]=[],inserts:any[]=[],sent:any[]=[];
  const db={
   select:async(table:string)=>{
    if(table==="country_listings")return [{id:"L1"}];
    if(table==="brain_listings")return [{listing_id:"L1",sku:"CAR",run_id:"R1",taager_product_id:1,taager_variant_id:0,media:car},{listing_id:"L2",sku:"OFF",run_id:"R1",taager_product_id:2,taager_variant_id:0,media:car}];
    if(table==="brain_product_analysis")return [{content:{title:"سيارة",pictures:{order:car.map(c=>c.id)}}}];
    throw Error("unexpected "+table);},
   patch:async(table:string,filter:string,body:unknown)=>{patches.push({table,filter,body});return [];},
   insert:async(_t:string,row:unknown)=>{inserts.push(row);return [];},
   rpc:async(fn:string)=>{if(fn==="brain_budget_state_core")return {remaining_microusd:20_000_000};throw Error(fn);},
  } as unknown as Db;
  const fetchImpl=(async(_u:string,init:{body:string})=>{sent.push(JSON.parse(init.body));
   return new Response(JSON.stringify({content:[{type:"text",text:JSON.stringify(answer)}],usage:{input_tokens:1500,output_tokens:80},stop_reason:"end_turn"}),{status:200});}) as unknown as typeof fetch;
  return {db,fetchImpl,patches,inserts,sent};
 }
 it("puts the whole, sharp photo first, drops promo artwork, records the cost and only touches products on the store",async()=>{
  const w=world({pictures:[{id:car[0]!.id,kind:"clean",main:false},{id:car[1]!.id,kind:"clean",main:true},{id:car[2]!.id,kind:"promo",main:false}]});
  const r=await recheckLivePictures({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl});
  expect(r).toMatchObject({checked:1,reordered:1,dropped:1,needs_look:[],failed:0});
  const listing=w.patches.find(p=>p.table==="brain_listings")!;
  expect(listing.body.media.map((m:{id:string})=>m.id)).toEqual([car[1]!.id,car[0]!.id]);
  expect(w.patches.find(p=>p.table==="brain_product_analysis")!.body.content.pictures.order[0]).toBe(car[1]!.id);
  expect(w.inserts[0]).toMatchObject({step:"pictures",item_ref:"recheck:CAR",run_id:null});
  // Full-size pictures go to the model (a cut-off or blurry photo cannot be judged from a thumbnail).
  const urls=JSON.stringify(w.sent[0]);expect(urls).toContain("media.taager.com/22222222");expect(urls).not.toContain("360x360");
  expect(w.sent).toHaveLength(1); // L2 is not published: not checked, not paid for
 });
 it("flags a product with no photo that may lead, and changes nothing when the order is already right",async()=>{
  const w=world({pictures:car.map(c=>({id:c.id,kind:"clean",main:false}))});
  const r=await recheckLivePictures({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl});
  expect(r.needs_look).toEqual(["CAR"]);expect(r.reordered).toBe(0);
  expect(w.patches.some(p=>p.table==="brain_listings")).toBe(false);
 });
 it("leads with the photo that best shows what she receives and captions each photo with what it really shows",async()=>{
  // The closed case alone (car[0]) and the open set (car[1]) are both sharp; only the open set shows what she receives.
  const w=world({pictures:[{id:car[0]!.id,kind:"clean",main:true,alt:"حقيبة معدنية مغلقة"},{id:car[1]!.id,kind:"clean",main:true,best:true,alt:"الطقم مفتوحا بكل قطعه"},{id:car[2]!.id,kind:"text",main:false,alt:"no arabic here"}]});
  await recheckLivePictures({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl});
  const media=w.patches.find(p=>p.table==="brain_listings")!.body.media;
  expect(media.map((m:{id:string})=>m.id)).toEqual([car[1]!.id,car[0]!.id,car[2]!.id]);
  expect(media[0].alt).toBe("الطقم مفتوحا بكل قطعه");
  expect(media[1].alt).toBe("حقيبة معدنية مغلقة");
  expect(media[2].alt).toBe("عرض"); // no usable Arabic caption: the old one stays
  expect(JSON.stringify(w.sent[0])).toContain("WHAT THE SHOPPER RECEIVES");
 });
 it("ignores 'best' on a photo that may not lead",async()=>{
  const w=world({pictures:[{id:car[0]!.id,kind:"clean",main:true},{id:car[1]!.id,kind:"clean",main:false,best:true},{id:car[2]!.id,kind:"promo",main:false}]});
  await recheckLivePictures({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl});
  const media=w.patches.find(p=>p.table==="brain_listings")!.body.media;
  expect(media[0].id).toBe(car[0]!.id);
 });
 it("when no photo may lead, the closest one to what she receives goes first and the product is still flagged",async()=>{
  const w=world({pictures:[{id:car[0]!.id,kind:"clean",main:false},{id:car[1]!.id,kind:"text",main:false,best:true},{id:car[2]!.id,kind:"clean",main:false}]});
  const r=await recheckLivePictures({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl});
  expect(w.patches.find(p=>p.table==="brain_listings")!.body.media.map((m:{id:string})=>m.id)).toEqual([car[1]!.id,car[0]!.id,car[2]!.id]);
  expect(r.needs_look).toEqual(["CAR"]);
 });
});
