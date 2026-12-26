import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,render,waitFor} from "@testing-library/react";
import type {PublicListing} from "@/lib/store/public-catalog";
import {formatPrice} from "@/lib/store/public-catalog";
import {DELIVERED_PRICING} from "../../supabase/functions/_shared/pricing/switch";

// Prices with delivery inside (docs/handoff/PRICING-V2.md): what the cart page itself prints, switch on and off. Made-up prices.
const ids=["11111111-1111-4111-8111-111111111111","22222222-2222-4222-8222-222222222222","33333333-3333-4333-8333-333333333333"];
const rows=[12100,7100,10100].map((p,i)=>({listing_id:ids[i],slug:"p"+i,title:"منتج",price_minor:String(p),currency:"SAR",image:null}) as PublicListing);
const deals=new Map([[ids[0],[{quantity:2,price_minor:20100}]]]);
vi.mock("@/lib/store/store-catalog",()=>({catalogConfig:{origin:"https://x.supabase.co",key:"pk"},useStoreCatalog:()=>({state:"ready",rows}),byRank:(r:unknown)=>r,loadStoreCatalog:async()=>rows}));
vi.mock("@/lib/store/catalog-view-client",async(orig)=>({...(await orig<typeof import("@/lib/store/catalog-view-client")>()),useCartRows:()=>({state:"ready",rows,gap:0})}));
vi.mock("@/lib/store/store-offers",async(orig)=>({...(await orig<typeof import("@/lib/store/store-offers")>()),useStoreOffers:()=>({free_delivery:null,delivery_included:[],bundles:[]})}));
vi.mock("@/lib/store/public-catalog",async(orig)=>({...(await orig<typeof import("@/lib/store/public-catalog")>()),fetchPublicProductPage:async(_o:string,_k:string,_m:string,_s:string,id:string)=>({listing_id:id,quantity_offers:deals.get(id)??[]})}));
vi.mock("@/lib/store/order-client",async(orig)=>({...(await orig<typeof import("@/lib/store/order-client")>()),fetchCheckoutState:async()=>false}));
vi.mock("@/lib/store/owner-session",async(orig)=>({...(await orig<typeof import("@/lib/store/owner-session")>()),fetchOwnerTestMode:async()=>false}));
vi.mock("@/lib/analytics/analytics",()=>({track:()=>{}}));
const {ShopCartPage}=await import("@/components/store/ShopCartPage");
afterEach(()=>{DELIVERED_PRICING.sa=false;cleanup();window.localStorage.clear();});
async function cart(quantities:number[]){
 window.localStorage.setItem("yawmiyati.cart.v1.sa",JSON.stringify({lines:quantities.map((quantity,i)=>({kind:"item",listing_id:ids[i],slug:"p"+i,title:"منتج",image:null,quantity}))}));
 const {container}=render(<ShopCartPage market="sa" type="cart"/>);
 await waitFor(()=>expect(container.querySelector("[data-cart-total]")).not.toBeNull());
 return container;
}
const text=(c:Element,s:string)=>c.querySelector(s)?.textContent??null,sar=(n:number)=>formatPrice(n*100,"sa");
describe("the cart, prices with delivery inside",()=>{
 it.each([[1,149,null],[2,248,28],[3,377,56]])("%d product(s): the lines' prices, one line off, one fee in the total",async(n,shown,once)=>{
  const base=[121,71,101].slice(0,n).reduce((a,b)=>a+b,0);
  DELIVERED_PRICING.sa=true;const c=await cart(Array(n).fill(1));
  expect(text(c,"[data-cart-products]")).toBe(sar(shown));
  expect(text(c,"[data-delivery-once]")).toBe(once===null?null:"التوصيل مرة واحدة−"+sar(once));
  await waitFor(()=>expect(text(c,"[data-cart-total]")).toBe(sar(base+28)));
  expect([...c.querySelectorAll("[data-line-price]")].map(x=>x.textContent)).toEqual([149,99,129].slice(0,n).map(sar));
  // The same basket with the switch off comes to the same total.
  cleanup();window.localStorage.clear();DELIVERED_PRICING.sa=false;const off=await cart(Array(n).fill(1));
  expect(text(off,"[data-cart-total]")).toBe(sar(base+28));expect(text(off,"[data-delivery-once]")).toBeNull();expect(text(off,"[data-cart-products]")).toBe(sar(base));
 });
});
