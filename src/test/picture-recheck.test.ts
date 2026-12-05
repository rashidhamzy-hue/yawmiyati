import {describe,expect,it} from "vitest";
import {recheckLivePictures} from "../../supabase/functions/_shared/brain/picture-recheck";
import type {Db} from "../../supabase/functions/_shared/brain/db";

// Live products' main pictures are re-checked with the picture rule; the whole-product photo leads.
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
 it("names the product to the model and never re-sorts a picture order set by hand",async()=>{
  const w=world({pictures:[{id:car[0]!.id,kind:"clean",main:false},{id:car[1]!.id,kind:"clean",main:true},{id:car[2]!.id,kind:"promo",main:false}]});
  const base=w.db.select.bind(w.db);
  (w.db as any).select=async(table:string,q:string)=>table==="brain_listings"
   ?[{listing_id:"L1",sku:"CAR",run_id:"R1",taager_product_id:1,taager_variant_id:0,media:car,title:"كاميرا مراقبة مع لوح شمسي",pinned:true}]
   :base(table,q);
  const r=await recheckLivePictures({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl});
  expect(r.checked).toBe(0);expect(w.sent).toHaveLength(0);expect(w.patches).toHaveLength(0);
  (w.db as any).select=async(table:string,q:string)=>table==="brain_listings"
   ?[{listing_id:"L1",sku:"CAR",run_id:"R1",taager_product_id:1,taager_variant_id:0,media:car,title:"كاميرا مراقبة مع لوح شمسي",pinned:null}]
   :base(table,q);
  await recheckLivePictures({db:w.db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl:w.fetchImpl});
  const prompt=JSON.stringify(w.sent[0]);
  expect(prompt).toContain("كاميرا مراقبة مع لوح شمسي");expect(prompt).toContain("never \\\"main\\\"");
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
 it("a listing with fewer than 3 photos is judged with Taager's own photos, and the whole-product one is added to lead (5 Dec)",async()=>{
  const ball={id:"44444444-4444-4444-8444-444444444444.jpg",alt:"كرة"},set="55555555-5555-4555-8555-555555555555.jpg",promo="66666666-6666-4666-8666-666666666666.png";
  const patches:{table:string;body:any}[]=[],sent:any[]=[],asked:string[]=[];
  const db={
   select:async(table:string,q:string)=>{asked.push(table+"?"+q);
    if(table==="country_listings")return [{id:"L1"}];
    if(table==="brain_listings")return [{listing_id:"L1",sku:"SET1",run_id:"R1",taager_product_id:1,taager_variant_id:0,media:[ball]}];
    if(table==="taager_catalog")return [{sku:"SET1",images:["https://media.taager.com/"+ball.id,"https://media.taager.com/"+set,"https://media.taager.com/"+promo,"https://media.taager.com/77777777-7777-4777-8777-777777777777.mp4","https://evil.example/x.jpg"]}];
    if(table==="brain_product_analysis")return [{content:{title:"طقم"}}];
    throw Error("unexpected "+table);},
   patch:async(table:string,_f:string,body:unknown)=>{patches.push({table,body});return [];},
   insert:async()=>[],
   rpc:async(fn:string)=>{if(fn==="brain_budget_state_core")return {remaining_microusd:20_000_000};throw Error(fn);},
  } as unknown as Db;
  const answer={pictures:[{id:ball.id,kind:"clean",main:false},{id:set,kind:"clean",main:true,best:true,alt:"الطقم كاملًا بقطعه الثلاث"},{id:promo,kind:"promo",main:false}]};
  const fetchImpl=(async(_u:string,init:{body:string})=>{sent.push(JSON.parse(init.body));
   return new Response(JSON.stringify({content:[{type:"text",text:JSON.stringify(answer)}],usage:{input_tokens:1500,output_tokens:80},stop_reason:"end_turn"}),{status:200});}) as unknown as typeof fetch;
  const r=await recheckLivePictures({db,market:"sa",anthropicKey:"k",model:"claude-haiku-5-5",fetchImpl});
  expect(asked.some(a=>a.startsWith("taager_catalog?")&&a.includes("sku=in.(SET1)"))).toBe(true);
  // The model saw Taager's photos (pictures only, from Taager's address only).
  const body=JSON.stringify(sent[0]);expect(body).toContain(set);expect(body).not.toContain(".mp4");expect(body).not.toContain("evil.example");
  const media=patches.find(p=>p.table==="brain_listings")!.body.media;
  expect(media).toEqual([{id:set,alt:"الطقم كاملًا بقطعه الثلاث"},ball]);
  expect(r).toMatchObject({reordered:1,added:1,dropped:0,needs_look:[]});
 });
});
