import {cleanup,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
vi.mock("@/lib/store/store-catalog",async(orig)=>({...(await orig<typeof import("@/lib/store/store-catalog")>()),catalogConfig:{origin:"https://x.supabase.co",key:"pk"}}));
import {fetchOrderStatus,orderKey,orderOutcomeChange,orderTimeline,parseOrderOutcome,parseOrderStatus,rememberOrderKey,PUBLIC_STATUSES,type OrderStatusAnswer,type PublicStatus} from "@/lib/store/order-status";
import {submitCodOrder} from "@/lib/store/order-client";
import {OrderStatusTimeline} from "@/components/store/OrderStatusTimeline";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {shopCopy} from "@/lib/store/shop-copy";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {orderStatusEvent} from "@/lib/analytics/meta-order-status";
import type {MarketCode} from "@/lib/store/markets";

const EVENT="aaaaaaaa-1111-4222-8333-444444444444",NUMBER="SA-7000001";
/** What public_order_status answers, as the database test proves it (docs/order-status-tracking-test.sql, part 6). */
const answer=(status:PublicStatus,steps:[PublicStatus,string][],order_number=NUMBER)=>({order_number,status,steps:steps.map(([s,at])=>({status:s,at}))});
const FIXTURES:Record<PublicStatus,OrderStatusAnswer>={
 placed:answer("placed",[["placed","2027-01-20T09:00:00+00:00"]]),
 confirmed:answer("confirmed",[["placed","2027-01-20T09:00:00+00:00"],["confirmed","2027-01-20T15:30:00+00:00"]]),
 shipped:answer("shipped",[["placed","2027-01-20T09:00:00+00:00"],["shipped","2027-01-21T08:00:00+00:00"]]),   // the confirmation was never reported
 delivered:answer("delivered",[["placed","2027-01-20T09:00:00+00:00"],["confirmed","2027-01-20T15:30:00+00:00"],["shipped","2027-01-21T08:00:00+00:00"],["delivered","2027-01-23T13:00:00+00:00"]]),
 cancelled:answer("cancelled",[["placed","2027-01-20T09:00:00+00:00"],["cancelled","2027-01-20T16:00:00+00:00"]]),
 refused:answer("refused",[["placed","2027-01-20T09:00:00+00:00"],["shipped","2027-01-21T08:00:00+00:00"],["refused","2027-01-23T14:00:00+00:00"]]),
 returned:answer("returned",[["placed","2027-01-20T09:00:00+00:00"],["shipped","2027-01-21T08:00:00+00:00"],["delivered","2027-01-23T13:00:00+00:00"],["returned","2027-01-27T10:00:00+00:00"]]),
 lost:answer("lost",[["placed","2027-01-20T09:00:00+00:00"],["confirmed","2027-01-20T15:30:00+00:00"],["shipped","2027-01-21T08:00:00+00:00"],["lost","2027-02-01T10:00:00+00:00"]]),
 unreachable:answer("unreachable",[["placed","2027-01-20T09:00:00+00:00"],["unreachable","2027-01-20T16:00:00+00:00"]]),
};
beforeEach(()=>{window.localStorage.clear();window.sessionStorage.clear();});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

describe("order status: what the browser accepts",()=>{
 it("fails closed on anything that is not exactly this order's steps",()=>{
  expect(parseOrderStatus(FIXTURES.delivered,"sa",NUMBER)).toEqual(FIXTURES.delivered);
  for(const bad of [null,[],"x",{...FIXTURES.delivered,order_number:"SA-7000002"},{...FIXTURES.delivered,status:"unknown"},{...FIXTURES.delivered,steps:"x"},
   {...FIXTURES.delivered,steps:[{status:"confirmed",at:"2027-01-20T09:00:00Z"}]},{...FIXTURES.delivered,steps:[{status:"placed",at:"not a date"}]},{...FIXTURES.delivered,steps:[{status:"placed"}]}])
   expect(parseOrderStatus(bad,"sa",NUMBER)).toBeNull();
  expect(parseOrderStatus(FIXTURES.delivered,"ae",NUMBER)).toBeNull();   // another store's page
  // Extra fields a future database might send are not carried on.
  expect(Object.keys(parseOrderStatus({...FIXTURES.placed,phone:"0500000000",profit_minor:1},"sa",NUMBER)!)).toEqual(["order_number","status","steps"]);
 });
 it("keeps the order's key in this browser only, and asks the database with both the number and the key",async()=>{
  expect(orderKey("sa",NUMBER)).toBeNull();
  rememberOrderKey("sa",NUMBER,EVENT.toUpperCase());rememberOrderKey("sa","not-a-number",EVENT);rememberOrderKey("sa","SA-7000009","not-a-uuid");
  expect(orderKey("sa",NUMBER)).toBe(EVENT);expect(orderKey("ae",NUMBER)).toBeNull();expect(orderKey("sa","SA-7000009")).toBeNull();
  expect(window.localStorage.getItem("ym.order.keys")).not.toMatch(/phone|name|address/);
  for(let i=0;i<12;i++)rememberOrderKey("sa","SA-80000"+String(i).padStart(2,"0"),EVENT);
  expect(JSON.parse(window.localStorage.getItem("ym.order.keys")!)).toHaveLength(10);
  const sent:{url:string;body:unknown}[]=[];
  const request=(async(url:URL|string,init?:RequestInit)=>{sent.push({url:String(url),body:JSON.parse(String(init?.body))});return Response.json(FIXTURES.shipped);}) as typeof fetch;
  expect(await fetchOrderStatus("sa",NUMBER,EVENT,request)).toEqual(FIXTURES.shipped);
  expect(sent).toEqual([{url:"https://x.supabase.co/rest/v1/rpc/public_order_status",body:{p_store:"sa",p_order_number:NUMBER,p_event_id:EVENT}}]);
  // No key, a bad number, a database without the function yet (404), a refusal, a network fault: no status, no throw.
  expect(await fetchOrderStatus("sa",NUMBER,"",request)).toBeNull();expect(await fetchOrderStatus("sa","1234",EVENT,request)).toBeNull();expect(sent).toHaveLength(1);
  expect(await fetchOrderStatus("sa",NUMBER,EVENT,(async()=>new Response('{"code":"PGRST202"}',{status:404})) as typeof fetch)).toBeNull();
  expect(await fetchOrderStatus("sa",NUMBER,EVENT,(async()=>Response.json(null)) as typeof fetch)).toBeNull();
  expect(await fetchOrderStatus("sa",NUMBER,EVENT,(async()=>{throw Error("offline");}) as typeof fetch)).toBeNull();
 });
 it("remembers the key when the order function accepts an order, never for an owner test order or a refusal",async()=>{
  const ok={status:"ok",order_number:NUMBER,event_id:EVENT,next:"call",subtotal_minor:14900,delivery_minor:2800,total_minor:17700,slugs:["a"],pieces:1};
  const send=(body:unknown)=>submitCodOrder({market:"sa",event_id:EVENT,lines:[],form:{name:"",phone:"",city:"",address:"",notes:""},destination:null,expected_total_minor:17700},(async()=>Response.json(body)) as typeof fetch);
  await send({status:"checkout_off"});await send({...ok,test:true});expect(orderKey("sa",NUMBER)).toBeNull();
  await send(ok);expect(orderKey("sa",NUMBER)).toBe(EVENT);
 });
});

describe("order status: the timeline",()=>{
 it("shows the steps on the way, the current one, and the ones ahead only while the order is on its way",()=>{
  const rows=(s:PublicStatus)=>orderTimeline(FIXTURES[s]).map(r=>r.status+":"+r.state+(r.at?"@"+r.at.slice(8,10):""));
  expect(rows("placed")).toEqual(["placed:current@20","confirmed:ahead","shipped:ahead","delivered:ahead"]);
  // A step the nightly read never saw is passed, without a date.
  expect(rows("shipped")).toEqual(["placed:done@20","confirmed:done","shipped:current@21","delivered:ahead"]);
  expect(rows("delivered")).toEqual(["placed:done@20","confirmed:done@20","shipped:done@21","delivered:current@23"]);
  expect(rows("cancelled")).toEqual(["placed:done@20","cancelled:current@20"]);
  expect(rows("refused")).toEqual(["placed:done@20","confirmed:done","shipped:done@21","refused:current@23"]);
  expect(rows("returned")).toEqual(["placed:done@20","confirmed:done","shipped:done@21","delivered:done@23","returned:current@27"]);
  expect(rows("lost")).toEqual(["placed:done@20","confirmed:done@20","shipped:done@21","lost:current@01"]);
  expect(rows("unreachable")).toEqual(["placed:done@20","unreachable:current@20"]);
 });
 for(const market of ["sa","ae","om","eg","iq"] as MarketCode[])it(market+": every status in the store's own words, with dates, and no promise of a delivery time",()=>{
  const shop=shopCopy(market),service=customerServiceCopy[market];
  for(const status of PUBLIC_STATUSES){
   const order={...FIXTURES[status],order_number:market.toUpperCase()+"-7000001"};
   const {container,unmount}=render(<OrderStatusTimeline market={market} order={order}/>);
   const box=container.querySelector("[data-order-status]")!;
   expect(box.getAttribute("data-order-status")).toBe(status);
   expect(box.textContent).toContain(order.order_number);expect(box.textContent).toContain(shop.orderStatusTitle);
   const current=box.querySelector('[aria-current="step"]')!;expect(current.textContent).toContain(shop.orderSteps[status]);
   // One <time> per reported step, none for a step ahead.
   expect(box.querySelectorAll("time")).toHaveLength(order.steps.length);
   const next=box.querySelector("[data-order-next]")!.textContent!;
   expect(next).toBe(status==="placed"?shop.orderThanksBody:status==="delivered"?service.returns:shop.orderNext[status]);
   // Never the delivery-time sentence, a courier, a tracking number, or a count of days to arrive.
   expect(box.textContent).not.toContain(service.delivery);expect(box.textContent).not.toMatch(/يصل|مندوب|رقم التتبع|شركة الشحن/);
   if(status!=="delivered")expect(next).not.toMatch(/\d|يوم|أيام|ساعة/);
   unmount();
  }
  // In every store the cash-on-delivery sentence is the store's own.
  expect(shop.orderNext.shipped).toContain("نقدًا عند الاستلام");
 });
});

describe("order page",()=>{
 const at=(path:string)=>window.history.replaceState(null,"",path);
 it("is today's page when this browser holds no key for the order: nothing is asked, nothing changes",async()=>{
  const request=vi.fn();vi.stubGlobal("fetch",request);at("/sa/order/"+NUMBER);
  const {container}=render(<StoreCommerceGuard market="sa" type="order"/>);
  await new Promise(r=>setTimeout(r,20));
  expect(container.querySelector("[data-order-status]")).toBeNull();expect(screen.getByText(customerServiceCopy.sa.tracking)).toBeTruthy();
  expect(request.mock.calls.filter(c=>String(c[0]).includes("public_order_status"))).toHaveLength(0);
 });
 it("is today's page when the database has no status to give (an older database, a wrong key)",async()=>{
  rememberOrderKey("sa",NUMBER,EVENT);vi.stubGlobal("fetch",vi.fn(async()=>new Response("{}",{status:404})));at("/sa/order/"+NUMBER);
  const {container}=render(<StoreCommerceGuard market="sa" type="order"/>);
  await new Promise(r=>setTimeout(r,20));
  expect(container.querySelector("[data-order-status]")).toBeNull();expect(screen.getByText(customerServiceCopy.sa.tracking)).toBeTruthy();
 });
 it("shows the order's steps to the browser that placed it",async()=>{
  rememberOrderKey("sa",NUMBER,EVENT);
  const request=vi.fn(async(url:URL|string)=>String(url).includes("public_order_status")?Response.json(FIXTURES.shipped):new Response("{}",{status:404}));vi.stubGlobal("fetch",request);at("/sa/order/"+NUMBER);
  const {container}=render(<StoreCommerceGuard market="sa" type="order"/>);
  await waitFor(()=>expect(container.querySelector('[data-order-status="shipped"]')).toBeTruthy());
  expect(container.querySelector('[aria-current="step"]')!.textContent).toContain(shopCopy("sa").orderSteps.shipped);
  expect(screen.queryByText(customerServiceCopy.sa.tracking)).toBeNull();
  expect(container.textContent).toContain(shopCopy("sa").orderNext.shipped);
 });
 it("shows the guide with the parcel only for an order that is confirmed, on its way or delivered",async()=>{
  for(const status of PUBLIC_STATUSES){
   window.localStorage.clear();rememberOrderKey("sa",NUMBER,EVENT);
   vi.stubGlobal("fetch",vi.fn(async(url:URL|string)=>String(url).includes("public_order_status")?Response.json(FIXTURES[status]):new Response("{}",{status:404})));at("/sa/order/"+NUMBER);
   const {container,unmount}=render(<StoreCommerceGuard market="sa" type="order"/>);
   await waitFor(()=>expect(container.querySelector(`[data-order-status="${status}"]`)).toBeTruthy());
   expect(container.querySelector("[data-guide-panel]")!.getAttribute("data-guide-panel")).toBe(["confirmed","shipped","delivered"].includes(status)?"guide-delivery":"guide-standing");
   expect(container.querySelector("h1")!.textContent).toBe(shopCopy("sa").orderStatusTitle);   // never "we found no data" over an order that was found
   unmount();
  }
 });
});

describe("order outcomes for the ad platforms (not wired)",()=>{
 it("turns one database row into the change the ads code takes, with the same order number as the Purchase",async()=>{
  const row=parseOrderOutcome({id:4,market:"sa",order_number:NUMBER,status:"delivered",at:"2027-01-23T13:00:00+00:00",woo_order_id:502,total_minor:17700,slugs:["steam-iron"],pieces:1})!;
  const change=orderOutcomeChange(row,{phone:"0501234567"});
  expect(change).toMatchObject({market:"sa",order_number:NUMBER,status:"delivered",total_minor:17700,slugs:["steam-iron"],pieces:1,at:Date.parse("2027-01-23T13:00:00Z")});
  const event=await orderStatusEvent(change,Date.parse("2027-01-24T00:00:00Z"));
  expect(event).toMatchObject({event_name:"OrderDelivered",event_id:"delivered."+NUMBER,action_source:"system_generated",custom_data:{order_id:NUMBER,value:177,currency:"SAR"}});
  expect(JSON.stringify(event)).not.toContain("0501234567");
  // Without a phone there is nobody to match: nothing is built. A malformed row is no row.
  expect(await orderStatusEvent(orderOutcomeChange(row),Date.parse("2027-01-24T00:00:00Z"))).toBeNull();
  for(const bad of [null,{...row,status:"shipped"},{...row,order_number:"AE-7000001"},{...row,total_minor:-1},{...row,at:"x"}])expect(parseOrderOutcome(bad)).toBeNull();
 });
});

describe("the thank-you page (1 Jan 2027)",()=>{
 const open=async()=>{
  window.sessionStorage.clear();window.localStorage.clear();window.history.replaceState(null,"","/sa/order/"+NUMBER);vi.stubGlobal("fetch",vi.fn(async()=>new Response("{}",{status:404})));
  window.sessionStorage.setItem("yawmiyati.order.placed",JSON.stringify({market:"sa",order_number:NUMBER,total_minor:17600,delivery_minor:0,next:"call"}));
  const {container}=render(<StoreCommerceGuard market="sa" type="order"/>);await waitFor(()=>expect(container.querySelector("[data-order-placed]")).toBeTruthy());return container;
 };
 it("the five pictures of the road are asked for with the page and keep their place",async()=>{
  const pictures=[...(await open()).querySelectorAll<HTMLImageElement>("[data-order-road] img")];
  expect(pictures).toHaveLength(5);
  for(const i of pictures){expect(i.getAttribute("loading")).not.toBe("lazy");expect(i.getAttribute("fetchpriority")).not.toBe("low");expect(i.getAttribute("width")).toBeTruthy();expect(i.getAttribute("height")).toBeTruthy();}
 });
 it("three steps, and one tap copies the number",async()=>{
  const write=vi.fn(async()=>undefined);Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:write}});
  const c=await open();expect(c.querySelectorAll("[data-order-next-steps]>li")).toHaveLength(3);
  c.querySelector<HTMLButtonElement>("[data-copy-order]")!.click();
  await waitFor(()=>expect(c.querySelector("[data-copy-order]")!.textContent).toBe(shopCopy("sa").orderCopied));expect(write).toHaveBeenCalledWith(NUMBER);
 });
 it("the head script marks the page only for the order this tab placed",async()=>{
  const {ORDER_PLACED_PRECHECK}=await import("@/lib/store/order-precheck"),run=()=>{document.documentElement.removeAttribute("data-order-placed");new Function(ORDER_PLACED_PRECHECK)();return document.documentElement.hasAttribute("data-order-placed");};
  await open();expect(run()).toBe(true);
  window.history.replaceState(null,"","/sa/order/SA-9999999");expect(run()).toBe(false);
  window.sessionStorage.clear();window.history.replaceState(null,"","/sa/order/"+NUMBER);expect(run()).toBe(false);
 });
});
