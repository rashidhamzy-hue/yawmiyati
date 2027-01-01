import {cleanup,fireEvent,render,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import type {PublicListing} from "@/lib/store/public-catalog";
import type {OrderAnswer,OrderRequest} from "@/lib/store/order-client";

// 1 Jan 2027: the send button may be grey only while an order is on its way, and never for ever. On the local shop it stayed dead in every store whose order page
// reads the cart from the Worker, as soon as that copy of the catalogue was older than the product (docs/handoff/SESSION-M1.md, section 1).
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222",C="33333333-3333-4333-8333-333333333333",PAIR="44444444-4444-4444-8444-444444444444";
const row=(id:string,slug:string,title:string,price:string)=>({listing_id:id,slug,title,price_minor:price,currency:"SAR",image:null}) as unknown as PublicListing;
const all=[row(A,"jar","برطمان",'9000'),row(B,"lamp","مصباح",'5000'),row(C,"mat","سجادة",'3000')],pair={id:PAIR,slug:"jar-mat",title:"برطمان مع سجادة",price_minor:11000,items:[{listing_id:A,quantity:1},{listing_id:C,quantity:1}],theme:"pair"};
let rows=all,hang=false,state:()=>Promise<Response>=async()=>Response.json({market:"sa",checkout:true});let robot:unknown={orders:false};const sent:OrderRequest[]=[],answers:OrderAnswer[]=[];
vi.mock("@/lib/store/store-catalog",()=>({catalogConfig:{origin:"https://x.supabase.co",key:"pk"},useStoreCatalog:()=>({state:"ready",rows}),byRank:(r:unknown)=>r,loadStoreCatalog:async()=>rows}));
vi.mock("@/lib/store/catalog-view-client",async(orig)=>({...(await orig<typeof import("@/lib/store/catalog-view-client")>()),useCartRows:()=>({state:"ready",rows,gap:0})}));
vi.mock("@/lib/store/store-offers",async(orig)=>({...(await orig<typeof import("@/lib/store/store-offers")>()),useStoreOffers:()=>({free_delivery:null,bundles:[pair]}),useLineOffers:()=>new Map()}));
vi.mock("@/lib/store/order-client",async(orig)=>({...(await orig<typeof import("@/lib/store/order-client")>()),submitCodOrder:async(r:OrderRequest)=>{sent.push(r);return hang?new Promise<OrderAnswer>(()=>{}):answers.shift()??{status:"try_again"};}}));
vi.mock("@/lib/store/owner-session",async(orig)=>({...(await orig<typeof import("@/lib/store/owner-session")>()),fetchOwnerTestMode:async()=>false}));
vi.mock("@/lib/analytics/analytics",()=>({track:()=>{},holdPurchaseContact:()=>{}}));
const {ShopCartPage}=await import("@/components/store/ShopCartPage"),{SEND_CEILING_MS}=await import("@/lib/store/use-order-send");

const item=(r:PublicListing,quantity=1)=>({kind:"item",listing_id:r.listing_id,slug:r.slug,title:r.title,image:null,quantity});
const cart=(...lines:unknown[])=>window.localStorage.setItem("yawmiyati.cart.v1.sa",JSON.stringify({lines}));
beforeEach(()=>{rows=all;hang=false;robot={orders:false};state=async()=>Response.json({market:"sa",checkout:true});
 vi.stubGlobal("fetch",async(u:unknown)=>String(u).includes("order_checkout_state")?state():String(u).includes("public_robot_check")?Response.json(robot):new Response("",{status:404}));
 sent.length=0;answers.length=0;});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.useRealTimers();vi.unstubAllGlobals();window.localStorage.clear();window.sessionStorage.clear();document.body.className="";});
const type=(id:string,value:string)=>fireEvent.change(document.getElementById(id)!,{target:{value}});
async function checkout(){
 const {container}=render(<ShopCartPage market="sa" type="checkout"/>);await waitFor(()=>expect(container.querySelector("form")).not.toBeNull());
 type("cod-name","سارة أحمد");type("cod-phone","0521345678");type("cod-city","المدينة");type("cod-address","حي النخيل شارع 12");
 const region=container.querySelector<HTMLSelectElement>("[data-order-region]")!;fireEvent.change(region,{target:{value:region.options[1]!.value}});
 return {container,press:async()=>{const n=sent.length;fireEvent.click(container.querySelector("[data-submit-order]")!);await waitFor(()=>expect(sent).toHaveLength(n+1));}};
}
const button=(c:HTMLElement)=>[...c.querySelectorAll<HTMLButtonElement>("[data-submit-order]")];
describe("the send button",()=>{
 // First: a good answer is remembered for a minute.
 it("no answer about the store is not 'closed': the order page stays and the button works",async()=>{
  let asked=0;state=async()=>{asked++;throw new TypeError("network");};cart(item(all[0]!));
  const {container,press}=await checkout();expect(asked).toBe(2);for(const b of button(container))expect(b.disabled).toBe(false);await press();
 });
 it("works when the page's copy of the catalogue does not know the product: the server answers with the true total, she confirms it, and it is sent",async()=>{
  rows=[];cart(item(all[0]!));answers.push({status:"price_changed",quote:{subtotal_minor:9000,delivery_minor:2800,total_minor:11800}});
  const {container,press}=await checkout();expect(container.querySelector("[data-closed-products]")).not.toBeNull();
  for(const b of button(container))expect(b.disabled).toBe(false);
  await press();await waitFor(()=>expect(container.querySelector("[data-order-notice]")).not.toBeNull());await press();
  expect(sent[1]!.expected_total_minor).toBe(11800);expect(sent[1]!.event_id).toBe(sent[0]!.event_id);
 });
 it("the cart's way to the order form stays open too",async()=>{
  rows=[];cart(item(all[0]!));const {container}=render(<ShopCartPage market="sa" type="cart"/>);
  const a=await waitFor(()=>{const x=container.querySelector("[data-continue]");expect(x).not.toBeNull();return x!;});expect(a.getAttribute("href")).toBe("/sa/checkout");
 });
 it("a robot check that never finishes and a server that never answers: the button comes back by itself",async()=>{
  robot={key:"0x4AAA",orders:true,messages:true};hang=true;cart(item(all[0]!)); // the check's own program is never loaded here (jsdom), so it never answers
  const {container}=await checkout();// The attempt's fingerprint is worked out on a real thread, here slowed down: the test's own clock does not wait for that, so it is awaited first.
  const real=crypto.subtle.digest.bind(crypto.subtle),later=globalThis.setTimeout;let going=0,done=0;
  vi.spyOn(crypto.subtle,"digest").mockImplementation(async(...x:Parameters<typeof real>)=>{going++;try{await new Promise(r=>later(r,250));return await real(...x);}finally{going--;done++;}});
  vi.useFakeTimers({shouldAdvanceTime:true});
  fireEvent.click(button(container)[0]!);await vi.waitFor(()=>expect(done>0&&!going).toBe(true),{timeout:4000});await vi.advanceTimersByTimeAsync(5000);expect(sent).toHaveLength(1);expect(sent[0]!.robot??null).toBeNull();
  expect(button(container)[0]!.disabled).toBe(true);await vi.advanceTimersByTimeAsync(SEND_CEILING_MS);vi.useRealTimers();
  await waitFor(()=>{for(const b of button(container))expect(b.disabled).toBe(false);});expect(container.querySelector("[data-order-notice]")).not.toBeNull();
 });
});
