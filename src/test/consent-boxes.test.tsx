import {describe,expect,it,vi} from "vitest";
import {fireEvent,render} from "@testing-library/react";
import {createHash} from "node:crypto";
import {CodCheckoutForm} from "@/components/store/CodCheckoutForm";
import {orderBody} from "@/lib/store/order-client";
import {pageCopy} from "@/lib/store/page-copy";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {CONSENT_STORES,CONSENT_VERSION,CONSENT_WORDS,consentWords,ticksOf} from "../../supabase/functions/_shared/customer/consent-words";
import {submitOrder,type SubmitDeps} from "../../supabase/functions/_shared/order/submit";
import {fixtureConnector} from "../../supabase/functions/_shared/order/fixtures/connector";
import {openMarketing} from "../../supabase/functions/_shared/customer/record";
import {sealingKey} from "../../supabase/functions/_shared/crypto/sealed";
import {BRAND} from "../../supabase/functions/_shared/brand";
import {shopCopy} from "@/lib/store/shop-copy";

// The two consent boxes of the order form (docs/handoff/CUSTOMER-DATA.md). Invented people only.
const A="11111111-1111-4111-8111-111111111111";
const key=sealingKey(btoa(String.fromCharCode(...Array.from({length:32},(_,i)=>i*7+3))))!;
const form={name:"نورة الاختبار",phone:"0512345678",city:"الرياض",address:"حي التجربة، شارع المثال، مبنى 7",notes:""};
function world(){
 const kept:any[]=[];
 const rpc:SubmitDeps["rpc"]=async(fn,a:any)=>{
  if(fn==="order_checkout_state")return {market:a.p_store,checkout:true};
  if(fn==="order_basket")return {offers:{market:a.p_store,release:"owner_approved",free_delivery:null,bundles:[]},catalog:[{listing_id:A,slug:"glass-jar",sku:"TG-A",list_price_minor:9000,sale_price_minor:null,quantity_offers:[]}]};
  if(fn==="order_begin")return {order_number:a.p_store.toUpperCase()+"-1000001",action:"allow",reasons:[],status:"received"};
  if(fn==="public_robot_check"||fn==="order_attempt_state")return null;
  if(fn==="order_send_claim")return {state:"send",look:false,placed_at:new Date().toISOString()};
  if(fn==="order_finish")return true;
  if(fn==="customer_record_keep"){kept.push(a);return {kept:true};}
  throw Error("unexpected rpc "+fn);
 };
 return {kept,deps:{rpc,connector:fixtureConnector(["TG-A"],{failTimes:0}),hashKey:"k".repeat(40),caller:"203.0.113.9|test",recordKey:key} as SubmitDeps};
}
const order=(consent:unknown,market="sa",over:Record<string,unknown>={})=>({market,event_id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",lines:[{kind:"item",listing_id:A,quantity:1}],form,destination:"منطقة الرياض",expected_total_minor:9000+2800,...(consent===undefined?{}:{consent}),...over});

describe("the sentences live in one place, with a version",()=>{
 it("never changes a version that customers already agreed to: a new sentence is a new version",()=>{
  // If this fails you edited version 1. Put the sentence back, add version 2 below it and raise CONSENT_VERSION.
  expect(createHash("sha256").update(JSON.stringify(CONSENT_WORDS[1])).digest("hex")).toBe(V1);
  // Version 2 names the store, so a rename changes only the name (the row beside a tick keeps the words she saw).
  expect(createHash("sha256").update(JSON.stringify(CONSENT_WORDS[2]).split(BRAND.nameAr).join("{name}")).digest("hex")).toBe(V2);
  expect(CONSENT_WORDS[CONSENT_VERSION]).toBeDefined();
  expect(Object.keys(CONSENT_WORDS).map(Number).sort((a,b)=>a-b).at(-1)).toBe(CONSENT_VERSION);
 });
 it("shows the same two sentences in the form's dictionary and on the privacy page, in every store",()=>{
  for(const m of ["sa","ae","om","eg","iq"] as const){
   expect(chromeCopy(m).consentBoxes).toEqual(consentWords());
   const privacy=pageCopy(m).privacyGroups.map(g=>g[1]).join("\n");
   expect(privacy).toContain(consentWords().offers);expect(privacy).toContain(consentWords().ads);
   // What the record would make untrue is gone.
   expect(privacy).not.toContain("لا ننشئ ملفًّا شخصيًّا");
  }
 });
});

describe("what the data protection laws ask the words to say (docs/handoff/PRIVACY-WORDS.md)",()=>{
 it("a tick names the sender, the purpose, who receives the code and the way back",()=>{
  const w=consentWords();
  for(const part of [BRAND.nameAr,"رسائل إعلانية","متى شئت"])expect(w.offers).toContain(part);
  for(const part of [BRAND.nameAr,"سناب شات","تيك توك","ميتا","خارج بلدي","سحب موافقتي"])expect(w.ads).toContain(part);
 });
 it("the page names the receivers, the rights and the authority, and promises nothing the ticks or the record make untrue",()=>{
  const authority={sa:"سدايا",ae:"مكتب الإمارات للبيانات",om:"الجهة المختصة",eg:"الجهة المختصة",iq:"الجهة المختصة"};
  for(const m of ["sa","ae","om","eg","iq"] as const){
   const text=[...pageCopy(m).privacyGroups.map(g=>g[1]),shopCopy(m).privacyOrdersText,shopCopy(m).privacyOneStep,chromeCopy(m).consentOptional].join("\n");
   for(const part of [authority[m],"خارج بلدك","شركات استضافة","خلال 30 يومًا","تصحيحه","شكوى"])expect(text,m+part).toContain(part);
   for(const untrue of ["لا يمكن معرفة الرقم منه","لا يُعرف الرقم منه","ولا نستخدمه لغير ذلك","لغير تجهيز طلبك","نظام الطلبات وحده"])expect(text,m+untrue).not.toContain(untrue);
  }
 });
 it("the boxes link to the privacy page",()=>{
  expect(render(<CodCheckoutForm market="sa" onConsent={()=>{}}/>).container.querySelector("[data-consent-privacy]")!.getAttribute("href")).toBe("/sa/info/privacy");
 });
});

describe("the two boxes in the order form",()=>{
 it("stand below every field, both empty at the start, only in the stores that show them, and only in a real order form",()=>{
  for(const m of ["sa","ae","om","eg","iq"] as const){
   const {container,unmount}=render(<CodCheckoutForm market={m} onConsent={()=>{}}/>);
   const boxes=[...container.querySelectorAll<HTMLInputElement>("[data-consent-box]")];
   expect(boxes.length,m).toBe(CONSENT_STORES.includes(m)?2:0);
   for(const b of boxes){
    expect(b.checked).toBe(false);expect(b.required).toBe(false);
    // After the last field she fills in, so no field waits behind them.
    expect(b.compareDocumentPosition(container.querySelector("#cod-address")!)&Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
   }
   unmount();
  }
  // The offline preview's form has no boxes.
  expect(render(<CodCheckoutForm market="sa"/>).container.querySelector("[data-consent-boxes]")).toBeNull();
 });
 it("tells the page each tick with the version, and an order is valid with both empty",()=>{
  const said=vi.fn(),valid=vi.fn();
  const {container}=render(<CodCheckoutForm market="sa" onConsent={said} onValidityChange={valid}/>);
  const type=(id:string,v:string)=>fireEvent.change(container.querySelector("#"+id)!,{target:{value:v}});
  type("cod-name",form.name);type("cod-phone",form.phone);type("cod-city",form.city);type("cod-address",form.address);
  expect(valid).toHaveBeenLastCalledWith(true);expect(said).not.toHaveBeenCalled();
  fireEvent.click(container.querySelector("[data-consent-box=ads]")!);
  expect(said).toHaveBeenLastCalledWith({version:CONSENT_VERSION,offers:false,ads:true});
  fireEvent.click(container.querySelector("[data-consent-box=ads]")!);
  expect(said).toHaveBeenLastCalledWith({version:CONSENT_VERSION,offers:false,ads:false});
 });
 it("sends nothing about consent with two empty boxes",()=>{
  const base={market:"sa" as const,event_id:"e",lines:[],form,destination:null,expected_total_minor:1};
  expect(JSON.parse(orderBody(base))).not.toHaveProperty("consent");
  expect(JSON.parse(orderBody({...base,consent:{version:1,offers:false,ads:false}}))).not.toHaveProperty("consent");
  expect(JSON.parse(orderBody({...base,consent:{version:1,offers:true,ads:false}})).consent).toEqual({version:1,offers:true,ads:false});
 });
});

describe("what the server keeps of a tick",()=>{
 it("reads only a real tick, of a version it knows, in a store that shows the boxes",()=>{
  expect(ticksOf("sa",{version:1,offers:true,ads:true}).map(t=>t.kind)).toEqual(["offers","ads"]);
  expect(ticksOf("sa",{version:1,offers:true,ads:false})).toEqual([{kind:"offers",version:1,wording:CONSENT_WORDS[1]!.offers}]);
  for(const bad of [undefined,null,"yes",[],{},{offers:true},{version:"1",offers:true},{version:99,offers:true},{version:1,offers:"true",ads:1},{version:1.5,ads:true},{version:1,offers:false,ads:false}])expect(ticksOf("sa",bad),JSON.stringify(bad)).toEqual([]);
  // A sentence the browser sends is never taken: the server writes its own.
  expect(ticksOf("ae",{version:1,ads:true,wording:"anything"})[0]!.wording).toBe(CONSENT_WORDS[1]!.ads);
  for(const m of ["om","eg","iq","xx"])expect(ticksOf(m,{version:1,offers:true,ads:true})).toEqual([]);
 });
 it("stores nothing of the marketing layer with two empty boxes, and accepts the order in the same way",async()=>{
  for(const empty of [undefined,null,{version:1,offers:false,ads:false},"x"]){
   const w=world(),r=await submitOrder(order(empty),w.deps);
   expect(r.body).toMatchObject({status:"ok",order_number:"SA-1000001"});
   expect(w.kept).toHaveLength(1);expect(w.kept[0].p_ticks).toEqual([]);expect(w.kept[0].p_marketing_box).toBeNull();
  }
 });
 it("with a tick keeps the server's sentence and the phone alone in a box of its own",async()=>{
  const w=world(),r=await submitOrder(order({version:1,offers:true,ads:false}),w.deps);
  expect(r.body["status"]).toBe("ok");
  const k=w.kept[0];
  expect(k.p_ticks).toEqual([{kind:"offers",version:1,wording:CONSENT_WORDS[1]!.offers}]);
  expect(JSON.stringify(k)).not.toContain("512345678");
  expect(await openMarketing(k.p_marketing_box,"sa",k.p_phone_hash,[key])).toBe("966512345678");
  // The delivery box and the marketing box never open as each other.
  await expect(openMarketing(k.p_box,"sa",k.p_phone_hash,[key])).rejects.toThrow("sealed_unreadable");
 });
 it("takes no tick in a store whose form shows no box",async()=>{
  const w=world(),r=await submitOrder(order({version:1,offers:true,ads:true},"om",{destination:undefined,form:{...form,phone:"92123456"}}),w.deps);
  if(r.body["status"]==="ok"){expect(w.kept[0].p_ticks).toEqual([]);expect(w.kept[0].p_marketing_box).toBeNull();}
  else expect(w.kept).toHaveLength(0);
 });
});
const V2="3412b03c11e1111c5b147755b244931c9e9e3fa500a4bd50bc30fdf23c05c5a5";
const V1="c4a48a626e4537f946be45c845d12214cfd1c363e300b1c358159bb2d9ec4047";
