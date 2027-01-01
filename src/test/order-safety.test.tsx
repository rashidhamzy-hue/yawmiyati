import {readFileSync} from "node:fs";
import {openCard} from "./helpers/setting-card";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import type {PublicListing} from "@/lib/store/public-catalog";
import type {OrderAnswer,OrderRequest} from "@/lib/store/order-client";
import type {MarketCode} from "@/lib/store/markets";

// Order safety in the browser (27 Dec 2026, docs/handoff/ORDER-SAFETY-2026-12-27.md). The server's half is proved by scripts/order-safety-sim.ts.
const A="11111111-1111-4111-8111-111111111111",MARKETS:MarketCode[]=["sa","ae","om","eg","iq"];
const rows:PublicListing[]=[{listing_id:A,slug:"glass-jar",title:"برطمانات زجاجية",price_minor:"9000",currency:"SAR",image:null} as unknown as PublicListing];
const sent:OrderRequest[]=[],answers:OrderAnswer[]=[],OK:OrderAnswer={status:"ok",order_number:"SA-1234567",event_id:"e",next:"call",subtotal_minor:9000,delivery_minor:2800,total_minor:11800,slugs:["glass-jar"],pieces:1} as OrderAnswer;
vi.mock("@/lib/store/store-catalog",()=>({catalogConfig:{origin:"https://x.supabase.co",key:"pk"},useStoreCatalog:()=>({state:"ready",rows}),byRank:(r:unknown)=>r,loadStoreCatalog:async()=>rows}));
vi.mock("@/lib/store/catalog-view-client",async(orig)=>({...(await orig<typeof import("@/lib/store/catalog-view-client")>()),useCartRows:()=>({state:"ready",rows,gap:0})}));
vi.mock("@/lib/store/store-offers",async(orig)=>({...(await orig<typeof import("@/lib/store/store-offers")>()),useStoreOffers:()=>({free_delivery:null,bundles:[]}),useLineOffers:()=>new Map()}));
vi.mock("@/lib/store/order-client",async(orig)=>({...(await orig<typeof import("@/lib/store/order-client")>()),fetchCheckoutState:async()=>true,submitCodOrder:async(r:OrderRequest)=>{sent.push(r);return answers.shift()??{status:"try_again"};}}));
vi.mock("@/lib/store/owner-session",async(orig)=>({...(await orig<typeof import("@/lib/store/owner-session")>()),fetchOwnerTestMode:async()=>false}));
vi.mock("@/lib/analytics/analytics",()=>({track:()=>{},holdPurchaseContact:()=>{}}));
const {ShopCartPage}=await import("@/components/store/ShopCartPage"),{StoreCommerceGuard}=await import("@/components/store/StoreCommerceGuard"),{StoreInfoPage}=await import("@/components/store/StoreInfoPage");
const {rememberPlacedOrder,parseOrderAnswer,attemptKey}=await import("@/lib/store/order-client"),{shopCopy}=await import("@/lib/store/shop-copy"),{formatPrice}=await import("@/lib/store/public-catalog");

const {endOrderAttempt,orderAttempt}=await import("@/lib/store/order-attempt");
const assign=vi.fn(),real=window.location;
beforeEach(()=>{sent.length=0;answers.length=0;assign.mockClear();
 window.localStorage.setItem("yawmiyati.cart.v1.sa",JSON.stringify({lines:[{kind:"item",listing_id:A,slug:"glass-jar",title:"برطمانات زجاجية",image:null,quantity:1}]}));
 Object.defineProperty(window,"location",{configurable:true,value:{...real,assign,replace:vi.fn(),pathname:"/sa/checkout"}});});
afterEach(()=>{cleanup();vi.unstubAllGlobals();for(const m of MARKETS)endOrderAttempt(m);window.localStorage.clear();window.sessionStorage.clear();document.body.className="";document.head.querySelectorAll("script").forEach(s=>s.remove());});
const type=(id:string,value:string)=>fireEvent.change(document.getElementById(id)!,{target:{value}});
async function checkout(){
 const {container}=render(<ShopCartPage market="sa" type="checkout"/>);
 await waitFor(()=>expect(container.querySelector("form")).not.toBeNull());
 type("cod-name","سارة أحمد");type("cod-phone","٠٥٢١٣٤٥٦٧٨");type("cod-city","المدينة");type("cod-address","حي النخيل شارع 12");
 const region=container.querySelector<HTMLSelectElement>("[data-order-region]")!;fireEvent.change(region,{target:{value:region.options[1]!.value}});
 const press=async()=>{const n=sent.length;fireEvent.click(container.querySelector("[data-submit-order]")!);await waitFor(()=>expect(sent).toHaveLength(n+1));await waitFor(()=>{if(!assign.mock.calls.length)expect(container.querySelector("[data-submit-order]")).toBeEnabled();});};
 return {container,press};
}

describe("one attempt is one order",()=>{
 it("the exact amount at the door is on the page before anything is sent",async()=>{
  const {container}=await checkout();expect(sent).toHaveLength(0);expect(container.querySelector("[data-cart-total]")!.textContent).toBe(formatPrice(11800n,"sa"));
 });
 it("a try again keeps the same id; another phone takes a new one",async()=>{
  const {press}=await checkout();await press();await press();
  expect(sent[1]!.event_id).toBe(sent[0]!.event_id);expect(sent[0]!.expected_total_minor).toBe(11800);
  type("cod-phone","0529876543");await press();expect(sent[2]!.event_id).not.toBe(sent[0]!.event_id);
 });
 it("a page read again keeps the id until there is an answer, without the phone; then the next order is a new one",async()=>{
  const {press}=await checkout();await press();const kept=window.sessionStorage.getItem("yawmiyati.order.attempt.sa")!;expect(JSON.parse(kept).id).toBe(sent[0]!.event_id);
  expect(Object.keys(JSON.parse(kept)).sort()).toEqual(["at","id","sum"]);expect(kept).not.toMatch(/521\s?345|345678/);cleanup(); // the page is gone; the tab stays
  const basket=window.localStorage.getItem("yawmiyati.cart.v1.sa")!,again=await checkout();answers.push(OK);await again.press();expect(sent[1]!.event_id).toBe(sent[0]!.event_id);expect(window.sessionStorage.getItem("yawmiyati.order.attempt.sa")).toBeNull();
  cleanup();assign.mockClear();window.localStorage.setItem("yawmiyati.cart.v1.sa",basket);const next=await checkout();await next.press();expect(sent[2]!.event_id).not.toBe(sent[0]!.event_id);
 });
 it("an old id, a damaged one and a refused order do not come back",async()=>{
  const l=[{kind:"item" as const,listing_id:A,slug:"a",title:"a",image:null,quantity:1}],t=Date.now(),id=await orderAttempt("ae",l,"0521345678",false,t);
  expect(await orderAttempt("ae",l,"0521345678",false,t+3_600_000)).toBe(id);expect(await orderAttempt("ae",l,"0521345678",true,t)).not.toBe(id);
  const b=await orderAttempt("ae",l,"0521345678",false,t);expect(await orderAttempt("ae",l,"0521345678",false,t+25*3_600_000)).not.toBe(b);
  endOrderAttempt("ae");window.sessionStorage.setItem("yawmiyati.order.attempt.ae",'{"id":"x"}');expect(await orderAttempt("ae",l,"0521345678")).toMatch(/^[0-9a-f-]{36}$/);endOrderAttempt("ae");
  const {press}=await checkout();answers.push({status:"refused"} as OrderAnswer);await press();await press();expect(sent[1]!.event_id).not.toBe(sent[0]!.event_id);
 });
 it("the same phone written another way is the same attempt",()=>{
  const l=[{kind:"item" as const,listing_id:A,slug:"a",title:"a",image:null,quantity:1}];
  expect(attemptKey(l,"٠٥٢ ١٣٤ ٥٦٧٨")).toBe(attemptKey(l,"0521345678"));expect(attemptKey(l,"0521345678")).not.toBe(attemptKey([{...l[0]!,quantity:2}],"0521345678"));
 });
 it("a changed total is shown everywhere on the page, and only that total is sent; it is still the same attempt, so a lost first answer never makes a second order",async()=>{
  const {container,press}=await checkout();answers.push({status:"price_changed",quote:{subtotal_minor:12000,delivery_minor:2800,total_minor:14800}},OK);await press();
  expect(container.querySelector("[data-cart-total]")!.textContent).toBe(formatPrice(14800n,"sa"));expect(container.querySelector("[data-cart-products]")!.textContent).toBe(formatPrice(12000n,"sa"));
  expect(container.querySelector("[data-order-bar]")!.textContent).toContain(formatPrice(14800n,"sa"));expect(container.textContent).not.toContain(formatPrice(11800n,"sa"));
  await press();expect(sent[1]!.expected_total_minor).toBe(14800);expect(sent[1]!.event_id).toBe(sent[0]!.event_id);expect(assign).toHaveBeenCalledWith("/sa/order/SA-1234567");
 });
 it("an id that belongs to another basket is dropped, and a name the server refuses is put right in the form",async()=>{
  const {container,press}=await checkout();answers.push({status:"new_attempt"},{status:"fix_form",field:"name",reason:"test_text"} as OrderAnswer);await press();await press();
  expect(sent[1]!.event_id).not.toBe(sent[0]!.event_id);expect(container.querySelector("#cod-name-error")!.textContent).toMatch(/اسم مَن سيستلم/);
  expect(parseOrderAnswer({status:"new_attempt"})).toEqual({status:"new_attempt"});
 });
});

describe("what she is told about money",()=>{
 it.each(MARKETS)("%s: the thank-you page says the amount and that nobody asks for a card, a code or a transfer",async m=>{
  rememberPlacedOrder({market:m,order_number:m.toUpperCase()+"-1234567",total_minor:11800,delivery_minor:2800,next:"call"});
  window.location.pathname=`/${m}/order/${m.toUpperCase()}-1234567`;
  const {container}=render(<StoreCommerceGuard market={m} type="order"/>);
  await waitFor(()=>expect(container.querySelector("[data-order-placed]")).not.toBeNull());const box=container.querySelector("[data-order-placed]")!;
  expect(box.textContent).toContain(formatPrice(11800n,m));expect(container.querySelectorAll("[data-safe-pay]")).toHaveLength(1);expect(shopCopy(m).orderSafePay).toMatch(/هذا المبلغ فقط.*بطاقة.*رمز تحقق.*تحويل/);
 });
 it("the help page says the same, once",()=>{
  const {container}=render(<StoreInfoPage market="sa" topic="help"/>);expect((container.textContent??"").split("رمز تحقق").length-1).toBe(1);
 });
 it("the privacy page says what the database keeps, and links to Cloudflare's own page",()=>{
  const {container}=render(<StoreInfoPage market="sa" topic="privacy"/>),t=container.textContent!;
  for(const w of ["رمزًا مشفّرًا لرقم الهاتف","والمنطقة المختارة","7 أيام","كلاودفلير"])expect(t).toContain(w);
  expect(t).not.toMatch(/واتساب|تأكيدًا إضافي/);expect(container.querySelector("[data-robot-privacy]")!.getAttribute("href")).toBe("https://www.cloudflare.com/turnstile-privacy-policy/");
 });
});

describe("the invisible robot check in the browser",()=>{
 const fresh=async()=>{vi.resetModules();return import("@/lib/store/robot-check");};
 const setting=(v:unknown)=>vi.stubGlobal("fetch",vi.fn(async()=>Response.json(v)));
 const scripts=()=>document.head.querySelectorAll('script[src*="turnstile"]').length;
 afterEach(()=>{delete (window as unknown as {turnstile?:unknown}).turnstile;});
 it("off: nothing is loaded and no token is sent",async()=>{
  setting(null);const r=await fresh(),stop=r.prepareRobotCheck("order");await new Promise(d=>setTimeout(d,20));expect(scripts()).toBe(0);expect(await r.robotToken("order",10)).toBeNull();stop();
 });
 it("on: one token for each sending, and the next one is started at once",async()=>{
  setting({key:"0x4AAA",orders:true,messages:false});let give:(t:string)=>void=()=>{};const reset=vi.fn(),remove=vi.fn(),seen:Record<string,unknown>[]=[];
  (window as unknown as {turnstile:unknown}).turnstile={render:(_:unknown,o:Record<string,unknown>)=>{seen.push(o);give=o["callback"] as never;return "w1";},reset,remove};
  const r=await fresh(),stop=r.prepareRobotCheck("order"),stop2=r.prepareRobotCheck("message");await waitFor(()=>expect(seen).toHaveLength(1));expect(seen[0]).toMatchObject({sitekey:"0x4AAA",action:"order"});
  give("t1");expect(await r.robotToken("order",50)).toBe("t1");expect(reset).toHaveBeenCalledWith("w1");expect(await r.robotToken("order",20)).toBeNull();
  const late=r.robotToken("order",500);give("t2");expect(await late).toBe("t2");expect(await r.robotToken("message",20)).toBeNull();stop();stop2();expect(remove).toHaveBeenCalledWith("w1");
 });
 it("Cloudflare's script does not load: the order goes without a token, at once",async()=>{
  setting({key:"0x4AAA",orders:true,messages:true});const r=await fresh(),stop=r.prepareRobotCheck("order");await waitFor(()=>expect(scripts()).toBe(1));document.head.querySelector<HTMLScriptElement>('script[src*="turnstile"]')!.onerror!(new Event("error"));
  await new Promise(d=>setTimeout(d,10));const t0=Date.now();expect(await r.robotToken("order")).toBeNull();expect(Date.now()-t0).toBeLessThan(500);stop();
 });
 it("Cloudflare never answers: she waits a few seconds at most",async()=>{
  setting({key:"0x4AAA",orders:true,messages:true});const r=await fresh(),stop=r.prepareRobotCheck("order");await waitFor(()=>expect(scripts()).toBe(1));const t0=Date.now();expect(await r.robotToken("order",60)).toBeNull();expect(Date.now()-t0).toBeLessThan(1000);stop();
 });
});

describe("the owner's side",()=>{
 const sql=readFileSync("supabase/migrations/20261231140000_order_safety.sql","utf8");
 const signs=[...new Set([...sql.matchAll(/v_signs := v_signs \|\| '([a-z_]+)'::text/g)].map(m=>m[1]!).concat("refused_twice","false_and_refused"))];
 it("every sign has plain words on the page and on Telegram, and none names a limit",async()=>{
  const {heldWhy}=await import("@/lib/store/held-reasons"),{reason}=await import("../../supabase/functions/_shared/channel/messages");expect(signs.length).toBeGreaterThan(14);
  for(const s of signs)for(const words of [heldWhy([s]),reason(s)]){expect(words.toLowerCase().replace(/\.$/,""),s).not.toBe(s.replace(/_/g," "));expect(words.replace("90 days",""),s).not.toMatch(/\d|more than/);}
 });
 it("order protection: everything off at first, the robot switches wait for the key, and one press saves",async()=>{
  const {OwnerOrderSafety}=await import("@/components/owner/OwnerOrderSafety");const set=vi.fn(async()=>true);
  const s={decide_unanswered:false,remind_hours:6,decide_hours:24,robot_orders:false,robot_messages:false,robot_site_key:null as string|null,judge_orders:20,refused_share:35,false_share:40,rules:[{key:"a",what:"Some limit",value:1,low:1,high:2}],week:{orders:0,held:0,refused:0,robot_ok:0,robot_failed:0,robot_missing:0,robot_down:0}};
  render(<OwnerOrderSafety pages={{orderSafety:async()=>({...s}),setOrderSafety:set} as never}/>);await openCard("protection");await screen.findByText(/Exact limits/);
  expect(document.body.textContent).toContain("Nothing is cancelled by itself");expect(screen.getAllByRole("button",{name:"Switch on"})).toHaveLength(1);fireEvent.click(screen.getByRole("button",{name:"Switch on"}));await waitFor(()=>expect(set).toHaveBeenCalledWith("decide_unanswered","true"));
  s.robot_site_key="0x4AAAAAAAkey";fireEvent.change(screen.getByLabelText(/site key/),{target:{value:" 0x4AAAAAAAkey "}});await waitFor(()=>expect(screen.getByRole("button",{name:"Save key"})).toBeEnabled());fireEvent.click(screen.getByRole("button",{name:"Save key"}));
  await waitFor(()=>expect(set).toHaveBeenCalledWith("robot_site_key","0x4AAAAAAAkey"));await waitFor(()=>expect(screen.getAllByRole("button",{name:"Switch on"})).toHaveLength(3));
 });
 it("refused orders: counts always, a share only when there are enough, and what must not be advertised",async()=>{
  const {OwnerRefusals}=await import("@/components/owner/OwnerRefusals");
  const row=(o:object)=>({kind:"product",key:"k",title:"t",placed:9,confirmed:8,delivered:1,refused:7,returned:0,no_answer:0,cancelled:0,false_orders:0,refused_share:null,false_share:null,stopped:false,...o});
  const {container}=render(<OwnerRefusals store="eg" pages={{refusals:async()=>({store:"eg",days:60,judge_orders:20,refused_limit:35,false_limit:40,rows:[row({key:"few",title:"Few"}),row({key:"bad",title:"Bad",placed:40,refused_share:80,stopped:true})]})} as never}/>);
  const d=container.querySelector("details")!;d.open=true;fireEvent(d,new Event("toggle"));await screen.findByText("Few");
  const li=(t:string)=>screen.getByText(t).closest("li")!.textContent!;expect(li("Few")).toMatch(/Too early to judge/);expect(li("Few")).not.toMatch(/%/);expect(li("Bad")).toMatch(/Do not advertise.*80% refused/);
 });
});
