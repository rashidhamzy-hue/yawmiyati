import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
vi.mock("@/lib/store/store-catalog",async(orig)=>({...(await orig<typeof import("@/lib/store/store-catalog")>()),catalogConfig:{origin:"https://x.supabase.co",key:"pk"}}));
// The store's order switch, as the page reads it (order_checkout_state; its own 60-second memory is not under test here).
const checkout=vi.hoisted(()=>({on:false,asked:0,paused:false}));
vi.mock("@/lib/store/order-client",async(orig)=>({...(await orig<typeof import("@/lib/store/order-client")>()),fetchCheckoutState:async()=>{checkout.asked++;return checkout.on;},orderingPaused:()=>checkout.paused}));
import {OrderLookupForm} from "@/components/store/OrderLookupForm";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {shopCopy} from "@/lib/store/shop-copy";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {rememberOrderKey} from "@/lib/store/order-status";
import type {LookupAnswer,LookupForm} from "@/lib/store/order-lookup";
import type {MarketCode} from "@/lib/store/markets";

/** The "follow your order" form on the order page: order number + the phone the order was placed with (owner, 26 Dec 2026). */
const MARKETS:MarketCode[]=["sa","ae","om","eg","iq"];
const NUMBER="SA-8100001",shop=shopCopy("sa");
const ORDER={order_number:NUMBER,status:"shipped" as const,steps:[{status:"placed" as const,at:"2027-01-20T09:00:00+00:00"},{status:"shipped" as const,at:"2027-01-22T09:00:00+00:00"}]};
const fill=(number:string,phone:string)=>{
 fireEvent.change(screen.getByLabelText(shop.orderNumberLabel),{target:{value:number}});
 fireEvent.change(screen.getByLabelText(shop.lookupPhoneLabel),{target:{value:phone}});
 fireEvent.click(screen.getByRole("button",{name:shop.lookupButton}));
};
beforeEach(()=>{checkout.paused=false;window.localStorage.clear();window.sessionStorage.clear();});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

describe("the look-up form",()=>{
 it("has two labelled fields a phone keyboard and autofill understand, and one button of the store's set",()=>{
  const {container}=render(<OrderLookupForm market="sa" initialNumber={NUMBER}/>);
  expect(screen.getByRole("heading",{level:2,name:shop.lookupTitle})).toBeTruthy();
  const number=screen.getByLabelText(shop.orderNumberLabel) as HTMLInputElement,phone=screen.getByLabelText(shop.lookupPhoneLabel) as HTMLInputElement;
  expect(number.value).toBe(NUMBER);expect(number.dir).toBe("ltr");expect(number.required).toBe(true);expect(number.getAttribute("autocomplete")).toBe("off");
  expect(phone.type).toBe("tel");expect(phone.inputMode).toBe("tel");expect(phone.getAttribute("autocomplete")).toBe("tel");expect(phone.dir).toBe("ltr");expect(phone.required).toBe(true);
  // 16 px text in both fields (a smaller size makes iOS zoom the page on focus) and the tap height of the order form.
  for(const input of [number,phone]){expect(input.className).toMatch(/\btext-base\b/);expect(input.className).toMatch(/\bmin-h-12\b/);expect(input.className).toMatch(/\bfield\b/);}
  // Each field's example is tied to it, in left-to-right digits.
  expect(document.getElementById(phone.getAttribute("aria-describedby")!)!.textContent).toBe(shop.lookupExample+" 05xxxxxxxx");
  expect(document.getElementById(number.getAttribute("aria-describedby")!)!.querySelector("bdi[dir=ltr]")!.textContent).toBe("SA-1234567");
  const button=screen.getByRole("button",{name:shop.lookupButton}) as HTMLButtonElement;
  expect(button.type).toBe("submit");expect(button.className).toMatch(/\bbtn-primary\b/);
  expect(container.querySelector("[data-order-lookup]")!.getAttribute("data-order-lookup")).toBe("idle");
  expect(container.querySelector("form")!.hasAttribute("data-private")).toBe(true);
  expect(container.querySelector("[role=alert]")).toBeNull();
 });
 it("ties each error to its field, focuses the first one, and asks nothing while a field is wrong",async()=>{
  const lookup=vi.fn(async():Promise<LookupAnswer>=>({state:"not_found"}));
  render(<OrderLookupForm market="sa" lookup={lookup}/>);
  fireEvent.click(screen.getByRole("button",{name:shop.lookupButton}));
  const number=screen.getByLabelText(shop.orderNumberLabel),phone=screen.getByLabelText(shop.lookupPhoneLabel);
  expect(number.getAttribute("aria-invalid")).toBe("true");expect(phone.getAttribute("aria-invalid")).toBe("true");
  const errorOf=(el:HTMLElement)=>el.getAttribute("aria-describedby")!.split(" ").map(id=>document.getElementById(id)!).find(e=>e.getAttribute("role")==="alert")!;
  expect(errorOf(number).textContent).toBe(shop.lookupErrNumberRequired);expect(errorOf(phone).textContent).toBe(shop.lookupErrPhoneRequired);
  expect(document.activeElement).toBe(number);
  fireEvent.change(number,{target:{value:"sa 8100001"}});fireEvent.change(phone,{target:{value:"123"}});
  fireEvent.click(screen.getByRole("button",{name:shop.lookupButton}));
  expect(number.hasAttribute("aria-invalid")).toBe(false);expect(errorOf(phone).textContent).toContain("05xxxxxxxx");expect(document.activeElement).toBe(phone);
  expect(lookup).not.toHaveBeenCalled();
  fireEvent.change(phone,{target:{value:"٠٥١٢٣٤٥٦٧٨"}});
  fireEvent.click(screen.getByRole("button",{name:shop.lookupButton}));
  await waitFor(()=>expect(lookup).toHaveBeenCalledTimes(1));
  expect(lookup).toHaveBeenCalledWith("sa",{orderNumber:"sa 8100001",phone:"٠٥١٢٣٤٥٦٧٨"});
 });
 it("shows ONE neutral sentence for an unknown order and for a phone that is not the order's",async()=>{
  // The two failures as the order function answers them: the same body, so the page cannot tell them apart either.
  const asked:LookupForm[]=[];
  vi.stubGlobal("fetch",vi.fn(async(_url:URL|string,init?:RequestInit)=>{asked.push(JSON.parse(String(init?.body)));return Response.json({status:"not_found"});}));
  const texts:string[]=[];
  for(const [number,phone] of [["SA-8199999","0512345678"],[NUMBER,"0598765432"]] as const){
   const {container}=render(<OrderLookupForm market="sa"/>);
   fill(number,phone);
   const message=await waitFor(()=>{const m=container.querySelector("[data-lookup-message]");expect(m).toBeTruthy();return m!;});
   expect(message.getAttribute("role")).toBe("alert");
   expect(container.querySelector("[data-order-lookup]")!.getAttribute("data-order-lookup")).toBe("not_found");
   // No field is blamed, and no timeline is drawn.
   expect(container.querySelector("[aria-invalid]")).toBeNull();expect(container.querySelector("[data-order-status]")).toBeNull();
   texts.push(container.querySelector("[data-order-lookup]")!.textContent!);
   cleanup();
  }
  expect(texts[0]).toBe(texts[1]);expect(texts[0]).toContain(shop.lookupNotFound);expect(asked).toHaveLength(2);
 });
 it("shows the loading state, then the same timeline the device that placed the order sees, and can start again",async()=>{
  let answer!:(a:LookupAnswer)=>void;
  const lookup=vi.fn(()=>new Promise<LookupAnswer>(r=>{answer=r;}));
  const {container}=render(<OrderLookupForm market="sa" lookup={lookup}/>);
  fill(NUMBER,"0512345678");
  const busy=await screen.findByRole("button",{name:shop.lookupLoading}) as HTMLButtonElement;
  expect(busy.disabled).toBe(true);expect(container.querySelector("form")!.getAttribute("aria-busy")).toBe("true");expect(screen.getByRole("status").textContent).toBe(shop.lookupLoading);
  expect(container.querySelector("[data-order-lookup]")!.getAttribute("data-order-lookup")).toBe("loading");
  fireEvent.submit(container.querySelector("form")!);expect(lookup).toHaveBeenCalledTimes(1);   // a second tap while waiting asks nothing
  answer({state:"found",order:ORDER});
  const timeline=await waitFor(()=>{const t=container.querySelector("[data-order-status]");expect(t).toBeTruthy();return t!;});
  expect(timeline.getAttribute("data-order-status")).toBe("shipped");expect(timeline.textContent).toContain(NUMBER);expect(timeline.textContent).toContain(shop.orderSteps.shipped);
  expect(timeline.querySelector("[data-order-next]")!.textContent).toBe(shop.orderNext.shipped);
  expect(container.querySelector("form")).toBeNull();
  // Nothing typed is kept in the browser.
  expect(window.localStorage.length+window.sessionStorage.length).toBe(0);
  fireEvent.click(screen.getByRole("button",{name:shop.lookupAgain}));
  expect((screen.getByLabelText(shop.orderNumberLabel) as HTMLInputElement).value).toBe("");expect((screen.getByLabelText(shop.lookupPhoneLabel) as HTMLInputElement).value).toBe("");
 });
 it.each([["limited",shop.lookupLimited],["unavailable",shop.lookupUnavailable]] as const)("says so quietly when the look-up is %s, and keeps the form",async(state,text)=>{
  const {container}=render(<OrderLookupForm market="sa" lookup={async()=>({state})}/>);
  fill(NUMBER,"0512345678");
  await waitFor(()=>expect(container.querySelector("[data-lookup-message]")!.textContent).toBe(text));
  expect(container.querySelector("[data-order-lookup]")!.getAttribute("data-order-lookup")).toBe(state);
  expect((screen.getByLabelText(shop.lookupPhoneLabel) as HTMLInputElement).value).toBe("0512345678");
  expect((screen.getByRole("button",{name:shop.lookupButton}) as HTMLButtonElement).disabled).toBe(false);
 });
 it("a look-up that throws is 'unavailable', never a broken page",async()=>{
  const {container}=render(<OrderLookupForm market="sa" lookup={async()=>{throw Error("boom");}}/>);
  fill(NUMBER,"0512345678");
  await waitFor(()=>expect(container.querySelector("[data-lookup-message]")!.textContent).toBe(shop.lookupUnavailable));
 });
 it.each(MARKETS)("%s: the same form and the same words, with the country's own word for a mobile and its own examples",market=>{
  const copy=shopCopy(market),{container}=render(<OrderLookupForm market={market}/>);
  expect(screen.getByLabelText(copy.lookupPhoneLabel)).toBeTruthy();
  expect(container.textContent).toContain(market.toUpperCase()+"-1234567");
  for(const line of [copy.lookupIntro,copy.lookupNotFound,copy.lookupLimited,copy.lookupUnavailable,copy.lookupLoading]){
   // Nothing promises a time of delivery or names a day; the limit is said in general words.
   expect(line).not.toMatch(/يوم|أيام|خلال|التوصيل|\d/);
  }
  expect(copy.lookupNotFound.replace(/الجوال|الموبايل/,"")).toBe(shop.lookupNotFound.replace(/الجوال|الموبايل/,""));
 });
});

describe("the order page",()=>{
 const page=(on:boolean,lookupStatus=503)=>{
  const asked:string[]=[];checkout.on=on;checkout.asked=0;
  vi.stubGlobal("fetch",vi.fn(async(url:URL|string)=>{
   const u=String(url);asked.push(u.replace("https://x.supabase.co",""));
   if(u.endsWith("/functions/v1/yawmiyati-order"))return new Response(JSON.stringify({status:"try_again",reason:"unavailable"}),{status:lookupStatus});
   return new Response("{}",{status:404});
  }));
  return asked;
 };
 it("ordering off (today, every store): exactly the page it was, no form, nothing promised",async()=>{
  for(const market of MARKETS){
   const asked=page(false);
   window.history.replaceState(null,"","/"+market+"/order/"+market.toUpperCase()+"-8100001");
   const {container}=render(<StoreCommerceGuard market={market} type="order"/>);
   await waitFor(()=>expect(checkout.asked).toBe(1));
   await new Promise(r=>setTimeout(r,20));
   expect(container.querySelector("[data-order-lookup]")).toBeNull();expect(container.querySelector("form")).toBeNull();
   expect(container.textContent).toContain(customerServiceCopy[market].tracking);
   expect(asked.filter(a=>a.includes("yawmiyati-order")||a.includes("order_status"))).toEqual([]);
   cleanup();vi.unstubAllGlobals();
  }
 });
 it("ordering on: the form is on the page with the address's order number, and a look-up that is not there yet is one quiet sentence",async()=>{
  const asked=page(true);
  window.history.replaceState(null,"","/ae/order/AE-8100001");
  const copy=shopCopy("ae"),{container}=render(<StoreCommerceGuard market="ae" type="order"/>);
  const number=await screen.findByLabelText(copy.orderNumberLabel) as HTMLInputElement;
  expect(number.value).toBe("AE-8100001");
  expect(container.querySelectorAll("h1")).toHaveLength(1);
  fireEvent.change(screen.getByLabelText(copy.lookupPhoneLabel),{target:{value:"0501234567"}});
  fireEvent.click(screen.getByRole("button",{name:copy.lookupButton}));
  await waitFor(()=>expect(container.querySelector("[data-lookup-message]")!.textContent).toBe(copy.lookupUnavailable));
  expect(asked.filter(a=>a.includes("yawmiyati-order"))).toHaveLength(1);
  // An address that is not an order number (the stable link /<cc>/order/track): the form starts empty.
  cleanup();window.history.replaceState(null,"","/ae/order/track");
  render(<StoreCommerceGuard market="ae" type="order"/>);
  expect((await screen.findByLabelText(copy.orderNumberLabel) as HTMLInputElement).value).toBe("");
 });
 it("the browser that placed the order still sees its status at once, without the form",async()=>{
  rememberOrderKey("sa",NUMBER,"aaaaaaaa-1111-4222-8333-444444444444");
  checkout.on=true;
  vi.stubGlobal("fetch",vi.fn(async()=>Response.json(ORDER)));
  window.history.replaceState(null,"","/sa/order/"+NUMBER);
  const {container}=render(<StoreCommerceGuard market="sa" type="order"/>);
  await waitFor(()=>expect(container.querySelector("[data-order-status]")).toBeTruthy());
  await new Promise(r=>setTimeout(r,20));
  expect(container.querySelector("[data-order-lookup]")).toBeNull();
 });
});

describe("ordering is paused for a late Taager sync",()=>{
 it("orders that were placed can still be followed",async()=>{
  checkout.on=false;checkout.paused=true;window.history.replaceState(null,"","/sa/order/"+NUMBER);
  const {container}=render(<StoreCommerceGuard market="sa" type="order"/>);
  await waitFor(()=>expect(container.querySelector("form")).not.toBeNull());
 });
});
