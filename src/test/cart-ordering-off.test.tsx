import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,render,screen,waitFor} from "@testing-library/react";
import type {PublicListing} from "@/lib/store/public-catalog";
import {keepOwnerAccess,ownerAccessToken,OWNER_ACCESS_KEY} from "@/lib/store/owner-session";

// Session 7: while the owner has not opened ordering, a shopper never reaches a dead button. The cart says so once, calmly,
// and shows no order button; the order page sends her back to the cart. A signed-in owner gets the order form in test mode.
const A="11111111-1111-4111-8111-111111111111";
const rows:PublicListing[]=[{listing_id:A,slug:"glass-jar",title:"برطمانات زجاجية",price_minor:"9000",currency:"SAR",image:null} as PublicListing];
const state={checkout:false,owner:false,paused:false};
vi.mock("@/lib/store/store-catalog",()=>({catalogConfig:{origin:"https://x.supabase.co",key:"pk"},useStoreCatalog:()=>({state:"ready",rows}),byRank:(r:unknown)=>r,loadStoreCatalog:async()=>rows}));
vi.mock("@/lib/store/catalog-view-client",async(orig)=>({...(await orig<typeof import("@/lib/store/catalog-view-client")>()),useCartRows:()=>({state:"ready",rows,gap:0})}));
vi.mock("@/lib/store/store-offers",async(orig)=>({...(await orig<typeof import("@/lib/store/store-offers")>()),useStoreOffers:()=>({free_delivery:null,bundles:[]}),useLineOffers:()=>new Map()}));
vi.mock("@/lib/store/order-client",async(orig)=>({...(await orig<typeof import("@/lib/store/order-client")>()),fetchCheckoutState:async()=>state.checkout,orderingPaused:()=>state.paused}));
vi.mock("@/lib/store/owner-session",async(orig)=>({...(await orig<typeof import("@/lib/store/owner-session")>()),fetchOwnerTestMode:async()=>state.owner}));
vi.mock("@/lib/analytics/analytics",()=>({track:()=>{}}));
const {ShopCartPage}=await import("@/components/store/ShopCartPage");

const replace=vi.fn();
beforeEach(()=>{
 state.checkout=false;state.owner=false;state.paused=false;replace.mockClear();
 window.localStorage.setItem("yawmiyati.cart.v1.sa",JSON.stringify({lines:[{kind:"item",listing_id:A,slug:"glass-jar",title:"برطمانات زجاجية",image:null,quantity:1}]}));
 Object.defineProperty(window,"location",{configurable:true,value:{...window.location,replace,assign:vi.fn(),pathname:"/sa/cart"}});
});
afterEach(()=>{cleanup();window.localStorage.clear();window.sessionStorage.clear();document.body.className="";});

describe("cart and order page while ordering is off",()=>{
 it("the cart says once that ordering opens soon and shows no order button; the tab bar stays",async()=>{
  const {container}=render(<ShopCartPage market="sa" type="cart"/>);
  await waitFor(()=>expect(container.querySelector("[data-shop-cart]")?.getAttribute("data-ordering")).toBe("off"));
  expect(screen.getAllByText(/الطلب من هذا المتجر يُفتح قريبًا/)).toHaveLength(1);
  expect(container.querySelector("[data-continue]")).toBeNull();
  expect(container.querySelector("[data-order-bar]")).toBeNull();
  expect(screen.queryByText("أكمل الطلب")).toBeNull();
  expect(document.body.classList.contains("yawmiyati-order-bar")).toBe(false);
  // The cash-on-delivery line is said once.
  expect(container.querySelectorAll("[data-cod-line]")).toHaveLength(1);
 });
 it("a late Taager sync only pauses ordering: the cart says that, not that the store opens soon",async()=>{
  state.paused=true;const {container}=render(<ShopCartPage market="sa" type="cart"/>);
  await waitFor(()=>expect(container.querySelector("[data-ordering-soon]")?.textContent).toContain("توقّف استقبال الطلبات مؤقتًا إلى أن نحدّث توفّر المنتجات"));
  expect(screen.queryByText(/يُفتح قريبًا/)).toBeNull();expect(container.querySelector("[data-continue]")).toBeNull();
 });
 it("nothing is drawn before the answer is known, so no button appears and then disappears",()=>{
  // 25 Dec 2026: not even the lines (the "opens soon" line sits above them and pushed them down when it came late).
  const {container}=render(<ShopCartPage market="sa" type="cart"/>);
  expect(container.querySelector("[data-cart-waiting]")).not.toBeNull();
  expect(container.querySelector("[data-shop-cart]")).toBeNull();
  expect(container.querySelector("[data-continue]")).toBeNull();
  expect(container.querySelector("[data-ordering-soon]")).toBeNull();
 });
 it("the order page shows no form and sends her back to the cart",async()=>{
  const {container}=render(<ShopCartPage market="sa" type="checkout"/>);
  await waitFor(()=>expect(replace).toHaveBeenCalledWith("/sa/cart"));
  expect(container.querySelector("form")).toBeNull();
  expect(container.querySelector("[data-submit-order]")).toBeNull();
 });
 it("with ordering on, the cart has its order button and one order bar replaces the tab bar",async()=>{
  state.checkout=true;
  const {container}=render(<ShopCartPage market="sa" type="cart"/>);
  await waitFor(()=>expect(container.querySelector("[data-shop-cart]")?.getAttribute("data-ordering")).toBe("on"));
  expect(container.querySelector("[data-continue]")).not.toBeNull();
  expect(container.querySelectorAll("[data-order-bar]")).toHaveLength(1);
  expect(container.querySelector("[data-ordering-soon]")).toBeNull();
  // The body class is set by an effect after the bar renders: wait for it (it raced on a slow CI runner, 4 Dec).
  await waitFor(()=>expect(document.body.classList.contains("yawmiyati-order-bar")).toBe(true));
 });
 it("a signed-in owner gets the order form in test mode while ordering is off, and it says so",async()=>{
  state.owner=true;
  const {container}=render(<ShopCartPage market="sa" type="checkout"/>);
  await waitFor(()=>expect(container.querySelector("form")).not.toBeNull());
  expect(replace).not.toHaveBeenCalled();
  expect(container.querySelector("[data-owner-test]")?.textContent).toMatch(/وضع الاختبار/);
  expect(container.querySelector("[data-submit-order]")?.getAttribute("data-checkout")).toBe("owner-test");
  // On the order page the cash-on-delivery line is in the form only (it used to be on the page three times).
  expect(container.querySelectorAll("[data-cod-line]")).toHaveLength(0);
  expect((container.textContent??"").split("الدفع نقدًا عند الاستلام").length-1).toBe(1);
 });
});

describe("the owner's token on the storefront",()=>{
 const jwt="aaa.bbb.ccc";
 it("is read only while it is valid for at least a minute, and removed on sign-out",()=>{
  keepOwnerAccess({access:jwt,expiresIn:3600},1_000_000);
  expect(ownerAccessToken(1_000_000)).toBe(jwt);
  expect(ownerAccessToken(1_000_000+3_600_000-59_000)).toBeNull();
  keepOwnerAccess(null);
  expect(window.sessionStorage.getItem(OWNER_ACCESS_KEY)).toBeNull();
  expect(ownerAccessToken()).toBeNull();
 });
 it("ignores anything that is not a session token",()=>{
  for(const v of ['"x"','{"token":"not-a-jwt","exp":9999999999999}','{"token":"a.b.c"}','{broken'])
  {window.sessionStorage.setItem(OWNER_ACCESS_KEY,v);expect(ownerAccessToken(1)).toBeNull();}
 });
});
