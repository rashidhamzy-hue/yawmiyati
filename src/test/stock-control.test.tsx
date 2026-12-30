import {openCard} from "./helpers/setting-card";
import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {submitOrder,type SubmitDeps} from "../../supabase/functions/_shared/order/submit";
import {fixtureConnector} from "../../supabase/functions/_shared/order/fixtures/connector";
import {render as message} from "../../supabase/functions/_shared/channel/messages";
import {runsOut,unfilledMessage,type Unfilled} from "../../supabase/functions/_shared/channel/stock-words";
import {languageFindings} from "../../supabase/functions/_shared/brain/language-rules";
import {parseOrderAnswer} from "@/lib/store/order-client";
import {parseOrderStatus} from "@/lib/store/order-status";
import {lineLimit,parseStoreOffers} from "@/lib/store/store-offers";
import {importTaagerStock,parseTaagerFile,parseTaagerStock,taagerImportClient} from "@/lib/store/taager-import";
import {shopCopy} from "@/lib/store/shop-copy";

import {OrderStatusTimeline} from "@/components/store/OrderStatusTimeline";
import {OwnerStock,OwnerStockSettings} from "@/components/owner/OwnerStock";
import {OwnerPageError,type OwnerPages,type StockStore} from "@/lib/store/owner-pages-client";

// Stock control outside the database (docs/handoff/STOCK-CONTROL.md): what the shopper, the owner and the bookmark's file see.
const A="11111111-1111-4111-8111-111111111111",EV="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const order={market:"sa",event_id:EV,lines:[{kind:"item",listing_id:A,quantity:3}],form:{name:"سارة أحمد",phone:"0512345678",city:"الرياض",address:"حي النخيل، شارع العليا، مبنى 12",notes:""},destination:"منطقة الرياض",expected_total_minor:27000+2800};
const item={sku:"TG-A",slug:"glass-jar",quantity:3,total_minor:27000};
function deps(over:Record<string,(a:any)=>unknown>){
 const calls:string[]=[],connector=fixtureConnector(["TG-A"],{failTimes:0});
 const base:Record<string,(a:any)=>unknown>={order_checkout_state:()=>({market:"sa",checkout:true}),order_basket:()=>({offers:{market:"sa",release:"owner_approved",free_delivery:null,bundles:[]},catalog:[{listing_id:A,slug:"glass-jar",sku:"TG-A",list_price_minor:9000,sale_price_minor:null,quantity_offers:[]}]}),order_attempt_state:()=>null,order_attempt_open:()=>null,
  order_begin:()=>({order_number:"SA-1000001",action:"allow",status:"received"}),order_send_claim:()=>({state:"send",look:false,placed_at:new Date().toISOString()}),order_finish:()=>true,...over};
 const rpc:SubmitDeps["rpc"]=async(fn,a)=>{calls.push(fn);if(!base[fn])throw Error("unexpected "+fn);return base[fn]!(a);};
 return {deps:{rpc,connector,hashKey:"k".repeat(40),caller:"x"} as SubmitDeps,calls,connector};
}
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.restoreAllMocks();});

describe("an order for more pieces than are left",()=>{
 it("is refused with how many can be ordered, and nothing reaches the order site",async()=>{
  const w=deps({order_begin:()=>({short:{slug:"glass-jar",can:2}})});
  expect(await submitOrder(order,w.deps)).toEqual({http:409,body:{status:"short",slug:"glass-jar",can:2,closed:[]}});
  expect(w.connector.calls).toBe(0);expect(w.calls).not.toContain("order_send_claim");
 });
 it("her own order closed the product and the order site failed: the second press finishes that very order",async()=>{
  const kept={subtotal_minor:27000,saving_minor:0,delivery_minor:2800,total_minor:29800,free_delivery:"",items:[item]};
  const w=deps({order_basket:()=>({offers:null,catalog:[]}),order_attempt_open:a=>a.p_event_id===EV?kept:null}),r=await submitOrder(order,w.deps);
  expect(r.body).toMatchObject({status:"ok",order_number:"SA-1000001",total_minor:29800,pieces:3,slugs:["glass-jar"]});expect(w.connector.orders).toHaveLength(1);
  // Another total, or no kept pieces: the product is simply not there.
  expect((await submitOrder({...order,expected_total_minor:1},deps({order_basket:()=>({offers:null,catalog:[]}),order_attempt_open:()=>kept}).deps)).body).toEqual({status:"unavailable",closed:[{line:"i:"+order.lines[0]!.listing_id,parts:[order.lines[0]!.listing_id]}]});
  expect((await submitOrder(order,deps({order_basket:()=>({offers:null,catalog:[]})}).deps)).body).toEqual({status:"unavailable",closed:[{line:"i:"+order.lines[0]!.listing_id,parts:[order.lines[0]!.listing_id]}]});
  // The older database, without the function, answers as before.
  expect((await submitOrder(order,deps({order_basket:()=>({offers:null,catalog:[]}),order_attempt_open:()=>{throw Error("no such function");}}).deps)).body).toEqual({status:"unavailable",closed:[{line:"i:"+order.lines[0]!.listing_id,parts:[order.lines[0]!.listing_id]}]});
 });
 it("the browser reads the answer, and fails closed on a broken one",()=>{
  expect(parseOrderAnswer({status:"short",slug:"a",can:0})).toEqual({status:"short",slug:"a",can:0,closed:[]});
  for(const x of [{status:"short"},{status:"short",slug:"a",can:-1},{status:"short",slug:"",can:1}])expect(parseOrderAnswer(x)).toEqual({status:"try_again"});
 });
 it("every sentence is plain Arabic for everyone, in the five stores, and none says how few are left as a push to buy",()=>{
  for(const m of ["sa","ae","om","eg","iq"] as const){const c=shopCopy(m),u:Unfilled={store:m,order:"SA-1000001",at:"",close:true,products:["منظم أدراج"],similar:{slug:"x",title:"علبة تخزين"}};
   for(const t of [c.orderNoneLeft("منظم أدراج"),c.orderFewer("منظم أدراج",1),c.orderFewer("منظم أدراج",2),c.orderFewer("منظم أدراج",3),c.lineLimit(2),c.orderUnfilled,c.orderUnfilledClose,c.orderUnfilledSame,unfilledMessage(u),unfilledMessage({...u,similar:null})]){
    expect(languageFindings(t,m,{address:true}),t).toEqual([]);expect(t).not.toMatch(/بق[يى]|فقط|أسرع|الأخيرة|سارع/);}
  }
  expect(shopCopy("sa").orderFewer("س",2)).toContain("حاليًا: قطعتان.");expect(shopCopy("sa").orderFewer("س",1)).toContain("قطعة واحدة");
 });
 it("a product with few pieces has a smaller limit in the cart",()=>{
  const o=parseStoreOffers({release:"owner_approved",market:"sa",free_delivery:null,bundles:[],low:{max:2,ids:["11111111","bad!"]}},"sa");
  expect(lineLimit(o,A,6)).toBe(2);expect(lineLimit(o,"22222222-1111-4111-8111-111111111111",6)).toBe(6);
  expect(lineLimit(parseStoreOffers({release:"owner_approved",market:"sa",bundles:[]},"sa"),A,6)).toBe(6);
 });
});

describe("an order Taager cannot fill",()=>{
 const raw={order_number:"SA-1000001",status:"cancelled",steps:[{status:"placed",at:"2026-12-30T10:00:00Z"},{status:"cancelled",at:"2026-12-30T12:00:00Z"}]};
 it("the customer's page says it only when the store's answer does, with the similar product",()=>{
  const plain=parseOrderStatus(raw,"sa","SA-1000001")!,told=parseOrderStatus({...raw,unfilled:true,similar:{slug:"box",title:"علبة تخزين",close:true}},"sa","SA-1000001")!;
  expect(plain.unfilled).toBeUndefined();const x=render(<OrderStatusTimeline market="sa" order={plain}/>);expect(x.container.textContent).toContain(shopCopy("sa").orderNext.cancelled);x.unmount();
  const y=render(<OrderStatusTimeline market="sa" order={told}/>);expect(y.container.textContent).toContain(shopCopy("sa").orderUnfilled);expect(y.container.querySelector("[data-order-similar] a")!.getAttribute("href")).toBe("/sa/p/box");
  expect(parseOrderStatus({...raw,unfilled:true,similar:{slug:"../x",title:"y"}},"sa","SA-1000001")!.unfilled).toEqual({similar:null});
 });
 it("the owner's message holds the text to copy, says nothing was sent, and escapes Taager's words",()=>{
  const u:Unfilled={store:"sa",order:"SA-1000001",at:"",close:false,products:["<b>منظم</b>"],similar:{slug:"box",title:"علبة"}},t=message({id:1,via:"telegram",kind:"stock_unfilled",store:"sa",chat:1,payload:u as never}).text;
  expect(t).toContain("Nothing was sent");expect(t).toContain("from the same section");expect(t).toContain("&lt;b&gt;منظم");expect(t).toContain("/sa/p/box");
 });
});

describe("the rush alarm",()=>{
 const p={slug:"a",title:"منظم",taager_id:77,today:40,left:60,usual:1,hours:3.4,ads:false,unknown:false,read_at:null};
 it("is one message with orders today, pieces left, when it runs out and what to do",()=>{
  const t=message({id:1,via:"telegram",kind:"stock_rush",store:"sa",chat:1,payload:{products:[p,{...p,slug:"b",title:"علبة",unknown:true,left:2}]}}).text;
  for(const x of ["40 orders today","no ad running","60 pieces left for us, gone in about 3 hours","https://taager.com/sa/products/77","type stock","lock pieces","2 more pieces allowed until the next sync"])expect(t).toContain(x);
  expect(t.length).toBeLessThan(3500);
  expect([runsOut({left:0,hours:0}),runsOut({left:5,hours:.4}),runsOut({left:5,hours:1.2}),runsOut({left:900,hours:72})]).toEqual(["sold out for now","gone in less than an hour","gone in about 1 hour","enough for about 3 days"]);
 });
});

describe("the bookmark's stock run",()=>{
 const file={source:"taager-stock",version:14,created_at:"x",mode:"stock",countries:[{country:"SAU",started_at:"2026-12-30T10:00:00Z",finished_at:"2026-12-30T10:03:00Z",errors:[],stock:Array.from({length:600},(_,i)=>({sku:"SKU"+i,stock:{stockBucket:"less_than_10"},financials:{}})).concat([{sku:"bad sku",stock:{stockBucket:"x"},financials:{}}])},{country:"IRQ",stock:[{sku:"IQ001",stock:null,financials:{}}]}]};
 it("is its own kind of file: the sync refuses it, and it goes only to the light functions",async()=>{
  expect(()=>parseTaagerFile(file)).toThrow(/not a Taager sync file/);expect(parseTaagerStock({source:"taager-merchant-sync"})).toBeNull();
  const all=parseTaagerStock(JSON.stringify(file))!;expect(all.map(p=>[p.market,p.rows.length])).toEqual([["sa",600],["iq",1]]);
  const calls:{fn:string;body:any}[]=[],client=taagerImportClient("https://x.supabase.co","pk","tok",(async(u:URL,i:RequestInit)=>{const fn=u.pathname.split("/").pop()!,body=JSON.parse(String(i.body));calls.push({fn,body});return Response.json(fn==="taager_import_begin"?"b":fn==="taager_stock_finish"?{rows:600,prices:0,closed:1,low:2}:1);}) as never);
  expect(await importTaagerStock(client,all[0]!)).toMatchObject({closed:1});
  expect(calls.map(c=>c.fn)).toEqual(["taager_import_begin","taager_stock_rows","taager_stock_rows","taager_stock_rows","taager_import_go","taager_stock_finish"]);
  expect(calls[0]!.body.p_meta).toMatchObject({source:"taager-stock",is_full:false,country:"SAU"});
 });
});

describe("the stock block of /admin",()=>{
 const s=(store:string,x:Partial<StockStore>={})=>({store,on:false,note:false,taken:"shipped",proven:false,read_at:null,closed:0,low:0,products:[],unfilled:[],...x}) as StockStore;
 const pages=(rows:StockStore[]|Error,x:Partial<OwnerPages>={})=>({stock:async()=>{if(rows instanceof Error)throw rows;return rows;},...x}) as unknown as OwnerPages;
 it("is not there while every store is off, or before the database update",async()=>{
  const a=render(<OwnerStock pages={pages([s("sa"),s("iq")])}/>);await waitFor(()=>expect(a.container.innerHTML).toBe(""));a.unmount();
  const b=render(<OwnerStockSettings pages={pages(new OwnerPageError("not_ready","x"))}/>);await waitFor(()=>expect(b.container.textContent).not.toContain("Reading"));expect(b.container.querySelector("button")).toBeNull();expect(b.container.textContent).toContain("Available after");
 });
 it("cannot be switched off while the store takes orders, and says so; nothing else changes",async()=>{
  vi.spyOn(window,"confirm").mockReturnValue(true);const set=vi.fn(async()=>{throw new OwnerPageError("failed","ordering_open");});
  const x=render(<OwnerStockSettings pages={pages([s("sa",{on:true}),s("om")],{setStock:set as never})}/>);await screen.findByText(/Never sells more than Taager has/);await openCard("stock");
  fireEvent.click(x.container.querySelector("[data-stock-switch=sa]")!);await screen.findByText("Stock control stays on: this store takes orders. Stop ordering first.");
  expect(set).toHaveBeenCalledWith("sa","enabled","false");expect(x.container.querySelector("[data-stock-switch=sa]")!.textContent).toBe("Switch off");
 });
 it("shows low, closed, fast sellers, the age of the count, and keeps promised pieces only after a yes",async()=>{
  const lock=vi.fn(async()=>[s("sa",{on:true})]),done=vi.fn(async()=>true),ask=vi.spyOn(window,"confirm").mockReturnValue(false);
  render(<OwnerStock pages={pages([s("iq"),s("sa",{on:true,closed:3,low:12,read_at:new Date(Date.now()-3*36e5).toISOString(),products:[{slug:"a",title:"منظم",step:"low",today:40,fast:true,pieces_left:12,locked:null}],unfilled:[{store:"sa",order:"SA-1000001",at:"",close:true,products:["علبة"],similar:null}]})],{lockStock:lock as never,unfilledDone:done as never})}/>);
  expect(await screen.findByText(/12 running low, 3 closed for now/)).toHaveTextContent(/Taager counted 3 hours ago/);expect(document.querySelector("[data-stock-product=a]")!.textContent).toMatch(/selling fast · running low · 40 orders today · 12 left for us/);
  fireEvent.change(screen.getByPlaceholderText("Locked"),{target:{value:"100"}});fireEvent.click(screen.getByRole("button",{name:"Save"}));expect(lock).not.toHaveBeenCalled();
  ask.mockReturnValue(true);fireEvent.click(screen.getByRole("button",{name:"Done"}));await waitFor(()=>expect(done).toHaveBeenCalledWith("sa","SA-1000001"));
  await waitFor(()=>expect(screen.getByRole("button",{name:"Save"})).toBeEnabled());fireEvent.click(screen.getByRole("button",{name:"Save"}));await waitFor(()=>expect(lock).toHaveBeenCalledWith("sa","a",100));
 });
});
