import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,waitFor} from "@testing-library/react";
import type {PublicListing} from "@/lib/store/public-catalog";
import type {OrderAnswer} from "@/lib/store/order-client";

// The real cart and order form: an owner's test order is never reported as a purchase; a customer's order is, once, with its phone.
const A="11111111-1111-4111-8111-111111111111",rows=[{listing_id:A,slug:"glass-jar",title:"برطمانات زجاجية",price_minor:"9000",currency:"SAR",image:null} as unknown as PublicListing];
const answers:OrderAnswer[]=[],track=vi.fn(),hold=vi.fn(),OK={status:"ok",order_number:"SA-1234567",event_id:"e",next:"call",subtotal_minor:9000,delivery_minor:2800,total_minor:11800,slugs:["glass-jar"],pieces:1} as OrderAnswer;
vi.mock("@/lib/store/store-catalog",()=>({catalogConfig:{origin:"https://x.supabase.co",key:"pk"},useStoreCatalog:()=>({state:"ready",rows}),byRank:(r:unknown)=>r,loadStoreCatalog:async()=>rows}));
vi.mock("@/lib/store/catalog-view-client",async(orig)=>({...(await orig<typeof import("@/lib/store/catalog-view-client")>()),useCartRows:()=>({state:"ready",rows,gap:0})}));
vi.mock("@/lib/store/store-offers",async(orig)=>({...(await orig<typeof import("@/lib/store/store-offers")>()),useStoreOffers:()=>({free_delivery:null,bundles:[]}),useLineOffers:()=>new Map()}));
vi.mock("@/lib/store/order-client",async(orig)=>({...(await orig<typeof import("@/lib/store/order-client")>()),fetchCheckoutState:async()=>true,submitCodOrder:async()=>answers.shift()??{status:"try_again"}}));
vi.mock("@/lib/store/owner-session",async(orig)=>({...(await orig<typeof import("@/lib/store/owner-session")>()),fetchOwnerTestMode:async()=>false}));
vi.mock("@/lib/analytics/analytics",()=>({track:(...a:unknown[])=>{track(...a);},holdPurchaseContact:(...a:unknown[])=>{hold(...a);}}));
const {ShopCartPage}=await import("@/components/store/ShopCartPage");
const assign=vi.fn(),real=window.location;
beforeEach(()=>{answers.length=0;for(const f of [assign,track,hold])f.mockClear();
 window.localStorage.setItem("yawmiyati.cart.v1.sa",JSON.stringify({lines:[{kind:"item",listing_id:A,slug:"glass-jar",title:"برطمانات زجاجية",image:null,quantity:1}]}));
 Object.defineProperty(window,"location",{configurable:true,value:{...real,assign,replace:vi.fn(),pathname:"/sa/checkout"}});});
afterEach(()=>{cleanup();window.localStorage.clear();window.sessionStorage.clear();Object.defineProperty(window,"location",{configurable:true,value:real});});
async function order(answer:OrderAnswer){
 answers.push(answer);const {container}=render(<ShopCartPage market="sa" type="checkout"/>);await waitFor(()=>expect(container.querySelector("form")).not.toBeNull());
 const type=(id:string,value:string)=>fireEvent.change(document.getElementById(id)!,{target:{value}});type("cod-name","سارة أحمد");type("cod-phone","0521345678");type("cod-city","المدينة");type("cod-address","حي النخيل شارع 12");
 const region=container.querySelector<HTMLSelectElement>("[data-order-region]")!;fireEvent.change(region,{target:{value:region.options[1]!.value}});
 fireEvent.click(container.querySelector("[data-submit-order]")!);await waitFor(()=>expect(assign).toHaveBeenCalledWith("/sa/order/SA-1234567"));
}
const purchases=()=>track.mock.calls.filter(c=>c[0]==="order_submitted");
it("an owner's test order: placed, and no purchase reported to anyone",async()=>{await order({...OK,test:true} as OrderAnswer);expect(purchases()).toEqual([]);expect(hold).not.toHaveBeenCalled();});
it("a customer's order: one purchase",async()=>{await order(OK);expect(purchases()).toHaveLength(1);expect(purchases()[0]![1]).toMatchObject({order_number:"SA-1234567",slugs:["glass-jar"],value_minor:"11800"});expect(hold).toHaveBeenCalledTimes(1);});
