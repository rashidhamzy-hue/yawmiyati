import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,waitFor} from "@testing-library/react";
import {renderToString} from "react-dom/server";
import {resetTakesOrders,takesOrders} from "@/lib/store/takes-orders";
import type {PublicDetail,PublicProductPage} from "@/lib/store/public-catalog";
import type {OrderAnswer,OrderRequest} from "@/lib/store/order-client";
import type {MarketCode} from "@/lib/store/markets";

// The one-step order (28 Dec 2026, docs/handoff/ONE-STEP-ORDER.md): the form on the product page, behind a switch per store.
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222",MARKETS:MarketCode[]=["sa","ae","om","eg","iq"];
const flag=vi.hoisted(()=>({on:true,checkout:true,owner:false}));
const sent:OrderRequest[]=[],answers:OrderAnswer[]=[],events:[string,Record<string,unknown>][]=[],held:unknown[]=[];
vi.mock("@/lib/store/one-step-order",async(orig)=>({...(await orig<typeof import("@/lib/store/one-step-order")>()),oneStepOn:()=>flag.on}));
vi.mock("@/lib/store/order-client",async(orig)=>({...(await orig<typeof import("@/lib/store/order-client")>()),fetchCheckoutState:async()=>flag.checkout,submitCodOrder:async(r:OrderRequest)=>{sent.push(r);return answers.shift()??{status:"try_again"};}}));
vi.mock("@/lib/store/owner-session",async(orig)=>({...(await orig<typeof import("@/lib/store/owner-session")>()),fetchOwnerTestMode:async()=>flag.owner,ownerAccessToken:()=>"owner-token"}));
vi.mock("@/lib/analytics/analytics",async(orig)=>({...(await orig<typeof import("@/lib/analytics/analytics")>()),track:(e:string,p:Record<string,unknown>={})=>{events.push([e,p]);},holdPurchaseContact:(c:unknown)=>{held.push(c);}}));
const {ProductPageView}=await import("@/components/store/ReleasedProductPage"),{StoreCommerceGuard}=await import("@/components/store/StoreCommerceGuard"),{StoreInfoPage}=await import("@/components/store/StoreInfoPage");
const {ONE_STEP_ORDER}=await vi.importActual<typeof import("@/lib/store/one-step-order")>("@/lib/store/one-step-order");
const {rememberPlacedOrder}=await import("@/lib/store/order-client"),{rememberOrderKey}=await import("@/lib/store/order-status");
const {shopCopy}=await import("@/lib/store/shop-copy"),{customerServiceCopy}=await import("@/lib/store/customer-service-copy"),{chromeCopy}=await import("@/lib/store/chrome-copy");
const {formatPrice}=await import("@/lib/store/public-catalog"),{deliveryFee}=await import("@/lib/store/delivery-fees"),{withSecondPhone,phoneExample}=await import("@/lib/store/cod-checkout"),{adsEventFor,sentOnce}=await import("@/lib/analytics/ads-event");

const CURRENCY={sa:"SAR",ae:"AED",om:"OMR",eg:"EGP",iq:"IQD"} as const,PHONE={sa:"0521345678",ae:"0521345678",om:"92134567",eg:"01021345678",iq:"07721345678"} as const,PHONE2={sa:"0529876543",ae:"0529876543",om:"98765432",eg:"01129876543",iq:"07829876543"} as const;
const vid="aaaaaaaa-1111-2222-3333-444444444444.mp4";
const detail=(m:MarketCode):PublicDetail=>({listing_id:A,slug:"milk-frother",title:"خفاقة حليب كهربائية",price_minor:"9000",currency:CURRENCY[m],description:""} as PublicDetail);
const page:PublicProductPage={listing_id:A,category:"kitchen",title:"خفاقة حليب كهربائية",subtitle:"",description:"خفاقة يدوية.",bullets:["سهلة التنظيف"],benefit_line:"رغوة ناعمة في ثوانٍ.",in_box:[],how_to_use:[],specs:[],faq:[{q:"هل تعمل بالبطارية؟",a:"نعم، ببطاريتين."}],seo:{title:"",description:""},
 images:[{id:"11111111-2222-3333-4444-555555555555.jpg",alt:"خفاقة"}],videos:[vid],quantity_offers:[],bundle:[],colours:[],sale:null};
const ok=(m:MarketCode,total=11800,test=false):OrderAnswer=>({status:"ok",...(test?{test:true}:{}),order_number:m.toUpperCase()+"-1234567",event_id:B,next:"call",subtotal_minor:9000,delivery_minor:total-9000,total_minor:total,slugs:["milk-frother"],pieces:1});

const assign=vi.fn(),real=window.location;let seen:((e:{isIntersecting:boolean}[])=>void)[]=[];
const at=(pathname:string)=>Object.defineProperty(window,"location",{configurable:true,value:{...real,assign,replace:vi.fn(),pathname}});
beforeEach(()=>{Object.assign(flag,{on:true,checkout:true,owner:false});sent.length=0;answers.length=0;events.length=0;held.length=0;seen=[];assign.mockClear();at("/sa/p/milk-frother");
 vi.stubGlobal("requestIdleCallback",(f:()=>void)=>setTimeout(f,0));vi.stubGlobal("cancelIdleCallback",clearTimeout);
 vi.stubGlobal("IntersectionObserver",class{constructor(f:(e:{isIntersecting:boolean}[])=>void){seen.push(f);}observe(){}disconnect(){}unobserve(){}});
 Element.prototype.scrollIntoView=vi.fn();});
afterEach(()=>{cleanup();vi.unstubAllGlobals();window.localStorage.clear();window.sessionStorage.clear();document.body.className="";});
const names=()=>events.map(e=>e[0]),only=(n:string)=>events.filter(e=>e[0]===n);
const type=(id:string,value:string)=>fireEvent.change(document.getElementById(id)!,{target:{value}});
async function open(m:MarketCode="sa",p:PublicProductPage=page){
 const {container}=render(<ProductPageView page={p} detail={detail(m)} market={m}/>);
 await waitFor(()=>expect(container.querySelector("[data-one-step-order] form")).not.toBeNull());
 return container;
}
function fill(c:HTMLElement,m:MarketCode="sa",address="حي النخيل شارع 12"){
 type("cod-name","سارة أحمد");type("cod-phone",PHONE[m]);type("cod-city","المدينة");type("cod-address",address);
 const region=c.querySelector<HTMLSelectElement>("[data-order-region]");if(region)fireEvent.change(region,{target:{value:region.options[1]!.value}});
}
const press=async(c:HTMLElement)=>{const n=sent.length;fireEvent.click(c.querySelector("[data-submit-order]")!);await waitFor(()=>expect(sent).toHaveLength(n+1));await waitFor(()=>expect(c.querySelector("[data-submit-order]")!.getAttribute("aria-busy")).toBe("false"));};

describe("the switch",()=>{
 it("is on in Saudi Arabia and the UAE only (owner, 30 Dec 2026)",()=>{expect(ONE_STEP_ORDER).toEqual({sa:true,ae:true,om:false,eg:false,iq:false});});
 it("off: the product page has no form, no new line, and its order button goes to the order page as before",async()=>{
  flag.on=false;const {container:c}=render(<ProductPageView page={page} detail={detail("sa")} market="sa"/>);
  await waitFor(()=>expect(c.querySelector("[data-buy-box] [data-door-total]")).not.toBeNull());await new Promise(r=>setTimeout(r,30));
  for(const s of ["[data-order-form]","[data-one-step-order]","[data-first-screen-cod]","[data-near-video]"])expect(c.querySelector(s)).toBeNull();
  expect(c.querySelectorAll("[data-order-now]")).toHaveLength(1);expect(c.textContent).toContain(customerServiceCopy.sa.paymentHeadingCash);
 });
 // Closed, or paused by a late sync: nobody may see that the switch is on. Letter for letter the same page, in the first HTML and after the store has answered.
 it.each(["sa","ae"] as const)("%s: on, but the store takes no orders: the same page as with the switch off, from the first moment",async m=>{
  flag.checkout=false;
  const seen=async(on:boolean,p:PublicProductPage)=>{flag.on=on;const view=<ProductPageView page={p} detail={detail(m)} market={m}/>,first=renderToString(view),{container:c,unmount}=render(view);
   await waitFor(()=>expect(c.querySelector("[data-door-total]")).not.toBeNull());await new Promise(r=>setTimeout(r,60));const after=c.innerHTML;unmount();return {first,after:after.replace(/[«:]r\w+[»:]/g,"id")};};
  for(const p of [page,{...page,quantity_offers:[{quantity:2,price_minor:15000}]}]){
   const off=await seen(false,p),on=await seen(true,p);expect(on.first).toBe(off.first);expect(on.after).toBe(off.after);
   for(const html of [on.first,on.after]){expect(html).toContain("data-order-now");expect(html).toContain("data-add-to-cart");expect(html).not.toMatch(/data-form-space|data-order-form|data-first-screen-cod/);}
  }
 });
 it("the server knows the store is open: the form's place is there from the first moment, so nothing jumps",()=>{
  const html=renderToString(<ProductPageView page={page} detail={detail("sa")} market="sa" takesOrders/>);expect(html).toContain("data-form-space");expect(html).not.toContain("data-order-now");
 });
 it("the server's answer is old and the store is closed by now: the ordinary page, whole",async()=>{
  flag.checkout=false;const {container:c}=render(<ProductPageView page={page} detail={detail("sa")} market="sa" takesOrders/>);
  await waitFor(()=>expect(c.querySelector("[data-order-now]")).not.toBeNull());
  for(const s of ["[data-order-form]","[data-form-space]","[data-first-screen-cod]"])expect(c.querySelector(s)).toBeNull();
  expect(c.querySelectorAll("[data-door-total]")).toHaveLength(1);expect(c.querySelector("[data-fact=payment]")).not.toBeNull();
 });
 it("the server asks once for many visitors, and any doubt is no",async()=>{
  let n=0;const answer=(body:unknown,status=200)=>(async()=>{n++;return new Response(JSON.stringify(body),{status});}) as unknown as typeof fetch;
  resetTakesOrders();expect(await Promise.all([1,2,3].map(()=>takesOrders("sa",answer({market:"sa",checkout:true}))))).toEqual([true,true,true]);expect(n).toBe(1);
  expect(await takesOrders("ae",answer({market:"ae",checkout:false,why:"sync"}))).toBe(false);
  for(const bad of [answer({market:"sa",checkout:true}),answer({},500),(async()=>{throw Error("down");}) as unknown as typeof fetch]){resetTakesOrders();expect(await takesOrders("ae",bad)).toBe(false);}
  const t=Date.now();resetTakesOrders();expect(await takesOrders("sa",((_:unknown,i?:RequestInit)=>new Promise((_r,no)=>i?.signal?.addEventListener("abort",()=>no(Error("slow"))))) as typeof fetch)).toBe(false);expect(Date.now()-t).toBeLessThan(1500);
 });
});

describe.each(MARKETS)("%s: the form on the product page",m=>{
 it("shows the total at the door before the button, sends it through the one order path, and lands on the order's page",async()=>{
  const c=await open(m),total=9000n+BigInt(deliveryFee(m)!);
  const sum=c.querySelectorAll("[data-door-sum]");expect(sum).toHaveLength(1);expect(sum[0]!.textContent).toBe(formatPrice(total,m));
  expect(sum[0]!.compareDocumentPosition(c.querySelector("[data-submit-order]")!)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(c.querySelector("[data-submit-order]")!.compareDocumentPosition(c.querySelector("[data-add-to-cart]")!)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fill(c,m);type("cod-phone2",PHONE2[m]);answers.push(ok(m,Number(total)));await press(c);
  expect(sent[0]).toMatchObject({market:m,expected_total_minor:Number(total),ownerToken:null,lines:[{kind:"item",listing_id:A,quantity:1}]});expect(sent[0]!.event_id).toMatch(/^[0-9a-f-]{36}$/);
  expect(sent[0]!.form.address).toMatch(/^حي النخيل شارع 12، رقم آخر: \+\d+$/);expect(sent[0]!.form.notes).toBe("");
  expect(assign).toHaveBeenCalledWith(`/${m}/order/${m.toUpperCase()}-1234567`);
 });
 it("says how she pays once on the first screen, and the country's own rule once",async()=>{
  const c=await open(m),text=c.textContent!,service=customerServiceCopy[m];
  expect(c.querySelectorAll("[data-first-screen-cod]")).toHaveLength(1);expect(text.split(service.paymentHeadingCash)).toHaveLength(2);
  if(service.orderNote)expect(text.split(service.orderNote)).toHaveLength(2);
 });
 it("the thank-you page: the amount, the call from an unknown number, the phone, the delivery time, no card, keep the number",async()=>{
  const n=m.toUpperCase()+"-1234567";at(`/${m}/order/${n}`);rememberPlacedOrder({market:m,order_number:n,total_minor:11800,delivery_minor:2800,next:"call"});
  const {container:c}=render(<StoreCommerceGuard market={m} type="order"/>);await waitFor(()=>expect(c.querySelector("[data-order-next-steps]")).not.toBeNull());
  const t=c.querySelector("[data-order-placed]")!.textContent!,shop=shopCopy(m);
  for(const w of [formatPrice(11800n,m),shop.orderUnknownCaller,shop.orderPhoneNear,customerServiceCopy[m].delivery,shop.orderSafePay,shop.orderKeepNumber])expect(t.split(w)).toHaveLength(2);
  expect(c.querySelector("[data-next=hours]")).toBeNull();expect(t).not.toContain(shop.orderThanksBody);
 });
});

describe("one attempt is one order",()=>{
 it("a try again keeps the id, another phone takes a new one",async()=>{
  const c=await open();fill(c);await press(c);await press(c);expect(sent[1]!.event_id).toBe(sent[0]!.event_id);
  type("cod-phone",PHONE2.sa);await press(c);expect(sent[2]!.event_id).not.toBe(sent[0]!.event_id);
 });
 it("two pieces chosen above the form: their price, a new attempt, and an old changed total is dropped",async()=>{
  const c=await open("sa",{...page,quantity_offers:[{quantity:2,price_minor:15000}]});fill(c);answers.push({status:"price_changed",quote:{subtotal_minor:12000,delivery_minor:2800,total_minor:14800}});await press(c);
  const radios=c.querySelectorAll<HTMLInputElement>("[data-buy-box] fieldset input[type=radio]");fireEvent.click(radios[1]!);
  await waitFor(()=>expect(c.querySelector("[data-door-sum]")!.textContent).toBe(formatPrice(17800n,"sa")));expect((document.getElementById("cod-name") as HTMLInputElement).value).toBe("سارة أحمد");
  expect(c.querySelector("[data-order-notice]")).toBeNull();
  await press(c);expect(sent[1]).toMatchObject({expected_total_minor:17800,lines:[{quantity:2}]});expect(sent[1]!.event_id).not.toBe(sent[0]!.event_id);
 });
 it("a changed total is shown in the form and on the bar, and only that total is sent next",async()=>{
  const c=await open();fill(c);answers.push({status:"price_changed",quote:{subtotal_minor:12000,delivery_minor:2800,total_minor:14800}},ok("sa",14800));await press(c);
  expect(c.querySelector("[data-door-sum]")!.textContent).toBe(formatPrice(14800n,"sa"));expect(c.querySelector("[data-buy-bar]")!.textContent).toContain(formatPrice(12000n,"sa"));
  await press(c);expect(sent[1]!.expected_total_minor).toBe(14800);expect(sent[1]!.event_id).toBe(sent[0]!.event_id);
 });
 it("nothing is sent while a field is missing, and every one is named; a wrong second number stops it too",async()=>{
  const c=await open();fireEvent.click(c.querySelector("[data-submit-order]")!);
  await waitFor(()=>expect(c.querySelector("[data-order-notice]")!.textContent).toBe(shopCopy("sa").orderFixFields));
  for(const f of ["name","phone","city","address"])expect(c.querySelector(`#cod-${f}-error`)).not.toBeNull();
  fill(c);type("cod-phone2","12");fireEvent.click(c.querySelector("[data-submit-order]")!);
  await waitFor(()=>expect(c.querySelector("#cod-phone2-error")!.textContent).toBe(chromeCopy("sa").errPhone2));expect(sent).toHaveLength(0);
  type("cod-phone2","");await press(c);expect(sent[0]!.form.address).toBe("حي النخيل شارع 12");
 });
 it("a press in the very moment the form appears keeps its answer",async()=>{
  // The button is pressed as soon as it exists, before the page's own first effects have run.
  const seen=new MutationObserver(()=>{const b=document.querySelector<HTMLButtonElement>("[data-submit-order]");if(b){seen.disconnect();b.click();}});
  seen.observe(document.body,{childList:true,subtree:true});const c=await open();seen.disconnect();
  await waitFor(()=>expect(c.querySelector("[data-order-notice]")?.textContent).toBe(shopCopy("sa").orderFixFields));await new Promise(r=>setTimeout(r,50));
  expect(c.querySelector("[data-order-notice]")?.textContent).toBe(shopCopy("sa").orderFixFields);
 });
 it("the store closes meanwhile: the form goes and today's buttons come back",async()=>{
  const c=await open();fill(c);answers.push({status:"checkout_off"});fireEvent.click(c.querySelector("[data-submit-order]")!);
  await waitFor(()=>expect(c.querySelector("[data-order-form]")).toBeNull());expect(c.querySelector("[data-order-now]")).not.toBeNull();
 });
 it("the cart keeps its other products; this product leaves it once ordered",async()=>{
  const line=(id:string,slug:string)=>({kind:"item",listing_id:id,slug,title:slug,image:null,quantity:1});
  window.localStorage.setItem("yawmiyati.cart.v1.sa",JSON.stringify({lines:[line(A,"milk-frother"),line(B,"other")]}));
  const c=await open();await waitFor(()=>expect(c.querySelector("[data-only-this]")?.textContent).toBe(shopCopy("sa").onlyThisProduct));
  fill(c);answers.push(ok("sa"));await press(c);
  expect(sent[0]!.lines).toHaveLength(1);expect(JSON.parse(window.localStorage.getItem("yawmiyati.cart.v1.sa")!).lines.map((l:{slug:string})=>l.slug)).toEqual(["other"]);
 });
});

describe("events, once each",()=>{
 it("nothing until the form is touched; the first touch counts once, a field's error once, the purchase once with the order's id",async()=>{
  const c=await open();expect(names().filter(n=>n.startsWith("checkout"))).toEqual([]);
  fireEvent.focus(document.getElementById("cod-name")!);fireEvent.focus(document.getElementById("cod-city")!);
  fireEvent.blur(document.getElementById("cod-name")!);fireEvent.blur(document.getElementById("cod-name")!);
  fill(c);answers.push(ok("sa"));await press(c);
  expect(only("checkout_viewed")).toHaveLength(1);expect(only("checkout_started")).toHaveLength(1);expect(only("checkout_field_error").map(e=>e[1]["field"])).toEqual(["name"]);
  expect(only("order_submitted")).toHaveLength(1);expect(only("order_submitted")[0]![1]).toMatchObject({order_number:"SA-1234567",value_minor:"11800",slugs:["milk-frother"],event_id:B});expect(held).toHaveLength(1);
  // What the ad channels get from them: one start_checkout, one purchase named by the order.
  const ads=events.map(([e,p])=>adsEventFor(e,p,"id")).filter(Boolean),once=sentOnce("t");
  expect(ads.filter(a=>!once.already(a!.kind,a!.event_id)).map(a=>[a!.kind,a!.event_id]).filter(a=>a[0]!=="view_content")).toEqual([["start_checkout","id"],["purchase","purchase.SA-1234567"]]);
 });
 it("the owner's test order carries the owner's token and is no purchase",async()=>{
  Object.assign(flag,{checkout:false,owner:true});const c=await open();fill(c);answers.push(ok("sa",11800,true));await press(c);
  expect(sent[0]!.ownerToken).toBe("owner-token");expect(only("order_submitted")).toHaveLength(0);expect(held).toHaveLength(0);
 });
});

describe("the page around the form",()=>{
 it("the bar goes to the form, and steps aside while the form is on screen",async()=>{
  const c=await open(),bar=c.querySelector("[data-buy-bar]")!;fireEvent.click(bar.querySelector("button")!);
  expect(Element.prototype.scrollIntoView).toHaveBeenCalled();expect(document.activeElement!.id).toBe("cod-form-title");expect(assign).not.toHaveBeenCalled();
 });
 it("the video is asked for only when its slide comes into view, and plays only after a tap",async()=>{
  const c=await open();expect(c.querySelector("video")).toBeNull();expect(c.querySelector("[data-video-cover]")).not.toBeNull();
  seen.forEach(f=>f([{isIntersecting:true}]));await waitFor(()=>expect(c.querySelector("video")).not.toBeNull());
  const v=c.querySelector("video")!;expect(v.getAttribute("preload")).toBe("metadata");expect(v.hasAttribute("autoplay")).toBe(false);expect(c.querySelector("[data-video-cover]")).not.toBeNull();
 });
 it("the second number never pushes the address past what the server takes, and the first number again adds nothing",()=>{
  for(const m of MARKETS){const f={name:"س",phone:PHONE[m],city:"م",address:"ا".repeat(300),notes:""},two=withSecondPhone(m,f,PHONE2[m]);
   expect(two.address).toHaveLength(300);expect(two.address).toMatch(/رقم آخر: \+\d{11,13}$/);expect(withSecondPhone(m,f,PHONE[m])).toBe(f);expect(withSecondPhone(m,f,"")).toBe(f);expect(phoneExample(m)).toBeTruthy();}
 });
 it("the privacy page speaks of the second number and the rating only where the switch is on",()=>{
  const text=()=>{const c=render(<StoreInfoPage market="sa" topic="privacy"/>).container.textContent!;cleanup();return c;},line=shopCopy("sa").privacyOneStep;
  expect(text()).toContain(line);flag.on=false;expect(text()).not.toContain(line);
 });
});

describe("the rating of a delivered order",()=>{
 const n="SA-1234567",calls:{url:string;body:Record<string,unknown>}[]=[];let status="delivered",rating:unknown="ok";
 const steps=()=>["placed","confirmed","shipped","delivered"].slice(0,status==="delivered"?4:3).map(s=>({status:s,at:"2026-12-20T10:00:00Z"}));
 beforeEach(()=>{calls.length=0;status="delivered";rating="ok";at("/sa/order/"+n);rememberOrderKey("sa",n,B);
  vi.stubGlobal("fetch",vi.fn(async(url:URL|string,init?:RequestInit)=>{const u=String(url);calls.push({url:u,body:JSON.parse(String(init?.body??"{}"))});
   const a=u.includes("public_order_status")?{order_number:n,status,steps:steps()}:u.includes("public_rate_order")?rating:null;return new Response(JSON.stringify(a),{status:200,headers:{"content-type":"application/json"}});}));});
 const rate=()=>calls.filter(c=>c.url.includes("public_rate_order"));
 const show=async()=>{const {container}=render(<StoreCommerceGuard market="sa" type="order"/>);await waitFor(()=>expect(calls.some(c=>c.url.includes("public_order_status"))).toBe(true));return container;};
 it("is asked once the order is delivered, sent with the order's own id, and asked once",async()=>{
  const c=await show();await waitFor(()=>expect(c.querySelector("[data-order-rating]")).not.toBeNull());
  fireEvent.submit(c.querySelector("[data-order-rating]")!);expect(c.querySelector("[data-order-rating] [role=alert]")!.textContent).toBe(shopCopy("sa").rateChoose);expect(rate()).toHaveLength(0);
  fireEvent.click(c.querySelectorAll<HTMLInputElement>("[name=stars]")[3]!);type("rate-words","وصل سريعًا");fireEvent.submit(c.querySelector("[data-order-rating]")!);
  await waitFor(()=>expect(c.querySelector("[data-order-rating=done]")).not.toBeNull());
  expect(rate().map(r=>r.body)).toEqual([{p_store:"sa",p_order_number:n,p_event_id:B,p_stars:4,p_words:"وصل سريعًا"}]);
  cleanup();const again=await show();await waitFor(()=>expect(again.querySelector("[data-order-rating=done]")).not.toBeNull());expect(again.querySelector("[name=stars]")).toBeNull();
 });
 it("is not asked before delivery, nor with the switch off; a failed send says so and keeps the form",async()=>{
  status="shipped";let c=await show();await waitFor(()=>expect(c.querySelector("[data-order-timeline],[data-timeline],ol")).not.toBeNull());expect(c.querySelector("[data-order-rating]")).toBeNull();
  cleanup();status="delivered";flag.on=false;c=await show();await new Promise(r=>setTimeout(r,40));expect(c.querySelector("[data-order-rating]")).toBeNull();
  cleanup();flag.on=true;rating="no";c=await show();await waitFor(()=>expect(c.querySelector("[name=stars]")).not.toBeNull());
  fireEvent.click(c.querySelectorAll<HTMLInputElement>("[name=stars]")[0]!);fireEvent.submit(c.querySelector("[data-order-rating]")!);
  await waitFor(()=>expect(c.querySelector("[data-order-rating] [role=alert]")!.textContent).toBe(shopCopy("sa").rateFailed));
 });
});
