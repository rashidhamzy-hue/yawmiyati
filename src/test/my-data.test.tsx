import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
vi.mock("@/lib/store/store-catalog",async(orig)=>({...(await orig<typeof import("@/lib/store/store-catalog")>()),catalogConfig:{origin:"https://x.supabase.co",key:"pk"}}));
import {MyDataForm} from "@/components/store/MyDataForm";
import {askMyData,parseMyData,type MyDataAnswer,type MyDataAsk} from "@/lib/store/my-data";
import {shopCopy} from "@/lib/store/shop-copy";
import {pageCopy} from "@/lib/store/page-copy";
import {consentWords} from "../../supabase/functions/_shared/customer/consent-words";
import {publicHeld,takeBack} from "../../supabase/functions/_shared/customer/take-back";
import type {LookupForm} from "@/lib/store/order-lookup";
import type {MarketCode} from "@/lib/store/markets";

/** "Your data with us" (owner, 31 Dec 2026): what we hold, each tick taken back, deletion, with the order number and the phone. Invented people. */
const shop=shopCopy("sa"),KEY="k".repeat(40);
const HELD={details:true,marketing_phone:true,orders:2,under_way:0,first_order_at:"2027-01-20T09:00:00+00:00",last_order_at:"2027-02-01T09:00:00+00:00",delete_asked_at:null,emptied_at:null};
const TICKS=[{kind:"ads",version:1,wording:consentWords().ads,given_at:"2027-01-20T09:00:00+00:00"},{kind:"offers",version:1,wording:consentWords().offers,given_at:"2027-01-20T09:00:00+00:00"}];
const data=(over:Partial<{details:boolean;ticks:("offers"|"ads")[];underWay:number}>={})=>({details:over.details??true,marketingPhone:true,orders:2,underWay:over.underWay??0,deleteAskedAt:null,emptiedAt:null,
 ticks:(over.ticks??["ads","offers"]).map(kind=>({kind,wording:consentWords()[kind],givenAt:"2027-01-20T09:00:00+00:00"}))});
const fill=()=>{
 fireEvent.change(screen.getByLabelText(shop.orderNumberLabel),{target:{value:"sa 8100001"}});
 fireEvent.change(screen.getByLabelText(shop.lookupPhoneLabel),{target:{value:"0512345678"}});
 fireEvent.click(screen.getByRole("button",{name:shop.mineButton}));
};
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

describe("the server's answer",()=>{
 const deps=(answer:unknown,seen:Record<string,unknown>[]=[])=>({hashKey:KEY,address:"203.0.113.9",rpc:async(fn:string,args:Record<string,unknown>)=>{seen.push({fn,...args});return answer;}});
 it("asks the database with the hash of the phone as the order form writes it, never the phone",async()=>{
  const seen:Record<string,unknown>[]=[];
  const r=await takeBack({action:"mine",what:"what",market:"sa",order_number:"sa ٨١٠٠٠٠١",phone:"٠٥١٢٣٤٥٦٧٨"},deps({result:"done",held:HELD,ticks:TICKS},seen));
  expect(r.http).toBe(200);expect(seen).toHaveLength(1);
  expect(seen[0]!["fn"]).toBe("customer_take_back");expect(seen[0]!["p_order_number"]).toBe("SA-8100001");expect(seen[0]!["p_what"]).toBe("what");
  expect(String(seen[0]!["p_phone_hash"])).toMatch(/^[0-9a-f]{64}$/);expect(JSON.stringify(seen)).not.toContain("512345678");expect(JSON.stringify(seen)).not.toContain("203.0.113.9");
  const again:Record<string,unknown>[]=[];
  await takeBack({action:"mine",what:"what",market:"sa",order_number:"SA-8100001",phone:"+966 51 234 5678"},deps({result:"not_found"},again));
  expect(again[0]!["p_phone_hash"]).toBe(seen[0]!["p_phone_hash"]);
 });
 it("passes on kinds, dates and her sentences, and drops whatever else the database sent",async()=>{
  const r=await takeBack({action:"mine",what:"what",market:"sa",order_number:"SA-8100001",phone:"0512345678"},
   deps({result:"done",what:"what",held:{...HELD,service_box:"v1.secret",phone_hash:"a".repeat(64),name:"Sara"},ticks:TICKS.map(t=>({...t,phone_hash:"a".repeat(64),order_number:"SA-8100001"})),box:"v1.secret"}));
  expect(r.body["status"]).toBe("ok");
  const text=JSON.stringify(r.body);
  for(const never of ["v1.secret","a".repeat(64),"Sara","SA-8100001","phone_hash","service_box"])expect(text).not.toContain(never);
  expect(r.body["ticks"]).toHaveLength(2);expect((r.body["held"] as Record<string,unknown>)["orders"]).toBe(2);
 });
 it("has one answer for a wrong pair, its own for too many tries, and fails closed on anything else",async()=>{
  const ask=(answer:unknown,over:Record<string,unknown>={})=>takeBack({action:"mine",what:"delete",market:"sa",order_number:"SA-8100001",phone:"0512345678",...over},deps(answer));
  expect((await ask({result:"not_found"})).body).toEqual({status:"not_found"});
  expect((await ask({result:"limited"})).http).toBe(429);
  expect((await ask({result:"done"})).http).toBe(503);expect((await ask(null)).http).toBe(503);expect((await ask({result:"done",held:HELD,ticks:[{kind:"profile"}]})).http).toBe(503);
  expect((await ask({result:"done",held:HELD,ticks:[]},{what:"everything"})).http).toBe(400);expect((await ask({result:"done",held:HELD,ticks:[]},{market:"xx"})).http).toBe(400);
  expect((await takeBack({action:"mine",what:"what",market:"sa",order_number:"SA-8100001",phone:"0512345678"},{...deps(null),hashKey:null})).http).toBe(503);
  expect((await takeBack({action:"mine",what:"what",market:"sa",order_number:"SA-8100001",phone:"0512345678"},{hashKey:KEY,address:"",rpc:async()=>{throw Error("down");}})).http).toBe(503);
  expect(publicHeld({held:HELD,ticks:"x"})).toBeNull();
 });
 it("puts a number or a phone that cannot be right to the database all the same, so the answer and the count are those of any wrong pair",async()=>{
  const seen:Record<string,unknown>[]=[];
  const r=await takeBack({action:"mine",what:"what",market:"sa",order_number:"nonsense",phone:"12"},deps({result:"not_found"},seen));
  expect(r.body).toEqual({status:"not_found"});expect(seen[0]!["p_order_number"]).toBe("SA-0000000");
 });
});

describe("the browser's reading of the answer",()=>{
 it("shows only an answer of exactly the expected shape",()=>{
  expect(parseMyData(200,{status:"ok",result:"done",held:HELD,ticks:TICKS})).toEqual({state:"ok",result:"done",data:data()});
  expect(parseMyData(200,{status:"not_found"})).toEqual({state:"not_found"});expect(parseMyData(429,null)).toEqual({state:"limited"});
  for(const bad of [null,{status:"ok"},{status:"ok",result:"done",held:HELD,ticks:[{kind:"ads",wording:"",given_at:"2027-01-20T09:00:00Z"}]},{status:"ok",result:"sure",held:HELD,ticks:[]},{status:"ok",result:"done",held:HELD,ticks:[1,2,3]}])
   expect(parseMyData(200,bad)).toEqual({state:"unavailable"});
  expect(parseMyData(503,{status:"ok",result:"done",held:HELD,ticks:[]})).toEqual({state:"unavailable"});
 });
 it("sends the order number, the phone and what is asked to the order function, and nothing when the pair cannot be right",async()=>{
  const sent:{url:string;body:Record<string,unknown>}[]=[];
  const request=(async(url:URL,init:RequestInit)=>{sent.push({url:String(url),body:JSON.parse(String(init.body))});return new Response(JSON.stringify({status:"not_found"}),{status:200});}) as unknown as typeof fetch;
  expect(await askMyData("sa",{orderNumber:"sa 8100001",phone:"0512345678"},"stop_ads",request)).toEqual({state:"not_found"});
  expect(sent).toHaveLength(1);expect(sent[0]!.url).toBe("https://x.supabase.co/functions/v1/yawmiyati-order");
  expect(sent[0]!.body).toEqual({action:"mine",what:"stop_ads",market:"sa",order_number:"SA-8100001",phone:sent[0]!.body["phone"]});
  expect(await askMyData("sa",{orderNumber:"x",phone:"0512345678"},"what",request)).toEqual({state:"not_found"});expect(sent).toHaveLength(1);
  expect(await askMyData("sa",{orderNumber:"SA-8100001",phone:"0512345678"},"what",(async()=>{throw Error("offline");}) as unknown as typeof fetch)).toEqual({state:"unavailable"});
 });
});

describe("the form on the privacy page",()=>{
 const asked:{what:MyDataAsk;form:LookupForm;market:MarketCode}[]=[];
 const answers=(by:Partial<Record<MyDataAsk,MyDataAnswer>>)=>async(market:MarketCode,form:LookupForm,what:MyDataAsk):Promise<MyDataAnswer>=>{asked.push({what,form,market});return by[what]??{state:"unavailable"};};
 it("shows what is held as kinds and dates and each tick with its sentence, never a name, a phone or an address",async()=>{
  asked.length=0;
  const {container}=render(<MyDataForm market="sa" ask={answers({what:{state:"ok",result:"done",data:data()}})}/>);
  expect(screen.getByRole("heading",{level:2,name:shop.mineTitle})).toBeTruthy();
  fill();
  await waitFor(()=>expect(container.querySelector("[data-my-data-held]")).toBeTruthy());
  expect(asked).toEqual([{what:"what",market:"sa",form:{orderNumber:"sa 8100001",phone:"0512345678"}}]);
  expect(container.querySelector("[data-my-data-details=held]")!.textContent).toBe(shop.mineDetails);
  expect(container.querySelector("[data-my-data-orders]")!.textContent).toBe(shop.mineOrders(2));
  expect(container.querySelector("[data-my-data-tick=offers]")!.textContent).toContain(consentWords().offers);
  expect(container.querySelector("[data-my-data-tick=ads]")!.textContent).toContain(consentWords().ads);
  // The form with what she typed is gone from the page once the answer shows.
  expect(container.querySelector("input")).toBeNull();expect(container.textContent).not.toContain("0512345678");
  expect(container.querySelector(".btn-primary")).toBeNull();
  expect(window.localStorage.length+window.sessionStorage.length).toBe(0);
 });
 it("takes one tick back with one tap and says so",async()=>{
  asked.length=0;
  const {container}=render(<MyDataForm market="sa" ask={answers({what:{state:"ok",result:"done",data:data()},stop_offers:{state:"ok",result:"done",data:data({ticks:["ads"]})}})}/>);
  fill();
  await waitFor(()=>expect(container.querySelector("[data-my-data-stop=offers]")).toBeTruthy());
  fireEvent.click(container.querySelector("[data-my-data-stop=offers]")!);
  await waitFor(()=>expect(container.querySelector("[data-my-data-said]")!.textContent).toBe(shop.mineStopped));
  expect(asked.map(a=>a.what)).toEqual(["what","stop_offers"]);
  expect(container.querySelector("[data-my-data-tick=offers]")).toBeNull();expect(container.querySelector("[data-my-data-tick=ads]")).toBeTruthy();
 });
 it("asks twice before deletion, then says what happened: done, or waiting for an order under way",async()=>{
  for(const [result,sentence,after] of [["done",shop.mineDeleted,data({details:false,ticks:[]})],["waiting",shop.mineWaiting,data({ticks:[],underWay:1})]] as const){
   asked.length=0;
   const {container,unmount}=render(<MyDataForm market="sa" ask={answers({what:{state:"ok",result:"done",data:data()},delete:{state:"ok",result,data:after}})}/>);
   fill();
   await waitFor(()=>expect(container.querySelector("[data-my-data-delete]")).toBeTruthy());
   fireEvent.click(container.querySelector("[data-my-data-delete]")!);
   expect(asked.map(a=>a.what)).toEqual(["what"]);
   expect(container.querySelector("[data-my-data-sure]")!.textContent).toContain(shop.mineDeleteAsk);
   fireEvent.click(container.querySelector("[data-my-data-delete-no]")!);
   expect(container.querySelector("[data-my-data-sure]")).toBeNull();expect(asked.map(a=>a.what)).toEqual(["what"]);
   fireEvent.click(container.querySelector("[data-my-data-delete]")!);fireEvent.click(container.querySelector("[data-my-data-delete-yes]")!);
   await waitFor(()=>expect(container.querySelector("[data-my-data-said]")!.textContent).toBe(sentence));
   expect(asked.map(a=>a.what)).toEqual(["what","delete"]);
   expect(container.querySelector("[data-my-data-details]")!.getAttribute("data-my-data-details")).toBe(result==="done"?"none":"held");
   unmount();
  }
 });
 it("has one sentence for a wrong number and a wrong phone, its own for too many tries, and sends nothing for a pair that cannot be right",async()=>{
  asked.length=0;
  const {container,rerender}=render(<MyDataForm market="sa" ask={answers({what:{state:"not_found"}})}/>);
  fireEvent.click(screen.getByRole("button",{name:shop.mineButton}));
  expect(asked).toHaveLength(0);expect(container.querySelector("#mine-orderNumber-error")!.textContent).toBe(shop.lookupErrNumberRequired);
  fill();
  await waitFor(()=>expect(container.querySelector("[data-my-data-message]")!.textContent).toBe(shop.lookupNotFound));
  rerender(<MyDataForm market="sa" ask={answers({what:{state:"limited"}})}/>);
  fireEvent.click(screen.getByRole("button",{name:shop.mineButton}));
  await waitFor(()=>expect(container.querySelector("[data-my-data-message]")!.textContent).toBe(shop.lookupLimited));
 });
 it("is named on the privacy page of every store, in the sentence about the two boxes",()=>{
  for(const m of ["sa","ae","om","eg","iq"] as MarketCode[])expect(pageCopy(m).privacyGroups.some(([,text])=>text.includes("«"+shopCopy(m).mineTitle+"»"))).toBe(true);
 });
});
