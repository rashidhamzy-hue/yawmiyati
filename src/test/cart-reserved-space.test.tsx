import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {readFileSync} from "node:fs";
import {act,cleanup,render,waitFor} from "@testing-library/react";
import {renderToStaticMarkup} from "react-dom/server";
import type {PublicListing} from "@/lib/store/public-catalog";

// 25 Dec 2026 (SPEED-2026-12-25.md, F5): a cart with products shifted the page by 0.36-0.84 (the footer was pulled up by a
// short waiting block, then pushed down by the lines). The cart's place is now one screen tall in every state, the waiting
// block draws the stored number of lines in the cart's own frame, and the empty cart is never shown on the way.
const source=(f:string)=>readFileSync(new URL("../components/store/"+f,import.meta.url),"utf8");
const id=(n:number)=>`11111111-1111-4111-8111-${String(n).padStart(12,"0")}`;
const rows:PublicListing[]=Array.from({length:12},(_,i)=>({listing_id:id(i),slug:"item-"+i,title:"منتج "+i,price_minor:"9000",currency:"SAR",image:null} as unknown as PublicListing));
const catalog=vi.hoisted(()=>({state:"loading" as "loading"|"ready",checkout:null as null|(()=>Promise<boolean>)}));
vi.mock("@/lib/store/store-catalog",()=>({catalogConfig:{origin:"https://x.supabase.co",key:"pk"},useStoreCatalog:()=>catalog.state==="ready"?{state:"ready",rows}:{state:"loading"},byRank:(r:unknown)=>r,loadStoreCatalog:async()=>rows}));
vi.mock("@/lib/store/catalog-view-client",async(orig)=>({...(await orig<typeof import("@/lib/store/catalog-view-client")>()),useCartRows:()=>catalog.state==="ready"?{state:"ready",rows,gap:0}:{state:"loading"}}));
vi.mock("@/lib/store/store-offers",async(orig)=>({...(await orig<typeof import("@/lib/store/store-offers")>()),useStoreOffers:()=>({free_delivery:null,delivery_included:[],bundles:[]})}));
vi.mock("@/lib/store/order-client",async(orig)=>({...(await orig<typeof import("@/lib/store/order-client")>()),fetchCheckoutState:()=>catalog.checkout?catalog.checkout():Promise.resolve(false)}));
vi.mock("@/lib/store/owner-session",async(orig)=>({...(await orig<typeof import("@/lib/store/owner-session")>()),fetchOwnerTestMode:async()=>false}));
vi.mock("@/lib/store/public-catalog",async(orig)=>({...(await orig<typeof import("@/lib/store/public-catalog")>()),fetchPublicProductPage:async()=>null}));
vi.mock("@/lib/analytics/analytics",()=>({track:()=>{},holdPurchaseContact:()=>{}}));
const {CART_AREA,CART_FRAME,CART_WAIT_MS,CartSkeleton,ShopCartPage,cartSkeletonLines}=await import("@/components/store/ShopCartPage");
const {useShopCart}=await import("@/lib/store/shop-cart");

const store=(n:number)=>window.localStorage.setItem("yawmiyati.cart.v1.sa",JSON.stringify({lines:rows.slice(0,n).map(r=>({kind:"item",listing_id:r.listing_id,slug:r.slug,title:r.title,image:null,quantity:1}))}));
beforeEach(()=>{catalog.state="loading";catalog.checkout=null;});
afterEach(()=>{cleanup();vi.useRealTimers();window.localStorage.clear();window.sessionStorage.clear();document.body.className="";});

describe("the cart keeps its place while it loads",()=>{
 it("the cart's frame is at least one screen tall, the same for the waiting block and the cart",()=>{
  expect(CART_AREA).toBe("min-h-[calc(100svh-4rem)]");
  expect(CART_FRAME).toContain(CART_AREA);expect(CART_FRAME).toContain("max-w-5xl");
  const page=source("ShopCartPage.tsx");
  expect(page).toContain('<section key="cart" className={CART_FRAME+" "+(hasOrderBar?"pb-28":"pb-10")} data-shop-cart=""');
  expect(page).toContain('<section key="cart-waiting" className={CART_FRAME+" pb-10"}');
  // The page's first waiting block (drawn by the server) is as tall: the footer never starts on screen.
  expect(source("StoreCommerceGuard.tsx")).toContain('min-h-[calc(100svh-4rem)]');
 });
 it.each([1,3,8])("the waiting block draws %i line(s) at a line's height, with the summary's block",n=>{
  const html=renderToStaticMarkup(<CartSkeleton lines={n} type="cart"/>);
  expect(html).toContain(CART_AREA);
  expect(html.match(/ym-skeleton h-36 rounded-card/g)).toHaveLength(n);
  expect(html.match(/ym-skeleton h-72 rounded-card/g)).toHaveLength(1);
  expect(html).toContain("lg:grid-cols-[1fr_22rem]");
  expect(html).toContain('aria-busy="true"');
 });
 it("never fewer than one line nor more than a cart can hold",()=>{
  expect([0,-3,Number.NaN,1,8,12,40].map(cartSkeletonLines)).toEqual([1,1,1,1,8,12,12]);
 });
 it.each([1,3,8])("with %i stored line(s): the waiting block from the first render, never the empty cart, then exactly those lines",async n=>{
  store(n);
  const {container,rerender}=render(<ShopCartPage market="sa" type="cart"/>);
  expect(container.querySelector("[data-cart-empty]")).toBeNull();
  expect(container.querySelector("[data-cart-waiting]")?.getAttribute("data-cart-waiting-lines")).toBe(String(n));
  expect(container.querySelector("[data-cart-waiting]")?.className).toContain(CART_AREA);
  catalog.state="ready";
  rerender(<ShopCartPage market="sa" type="cart"/>);
  await waitFor(()=>expect(container.querySelectorAll("[data-cart-line]")).toHaveLength(n));
  expect(container.querySelector("[data-cart-waiting]")).toBeNull();
  expect(container.querySelector("[data-cart-empty]")).toBeNull();
  expect(container.querySelector("[data-shop-cart]")?.className).toContain(CART_AREA);
 });
 it("the lines wait for the 'is ordering open' answer (its line sits above them), but not for long",async()=>{
  store(3);catalog.state="ready";
  let answer:(on:boolean)=>void=()=>{};
  catalog.checkout=()=>new Promise<boolean>(r=>{answer=r;});
  vi.useFakeTimers();
  const {container}=render(<ShopCartPage market="sa" type="cart"/>);
  expect(container.querySelector("[data-cart-waiting]")).not.toBeNull();
  expect(container.querySelector("[data-ordering-soon]")).toBeNull();
  await act(async()=>{vi.advanceTimersByTime(CART_WAIT_MS-50);});
  expect(container.querySelector("[data-cart-waiting]")).not.toBeNull();
  await act(async()=>{vi.advanceTimersByTime(100);});
  // No answer in time: the lines are shown, and nothing that depends on the answer is.
  expect(container.querySelectorAll("[data-cart-line]")).toHaveLength(3);
  expect(container.querySelector("[data-shop-cart]")?.getAttribute("data-ordering")).toBe("unknown");
  expect(container.querySelector("[data-continue]")).toBeNull();
  await act(async()=>{answer(false);});
  expect(container.querySelector("[data-ordering-soon]")).not.toBeNull();
 });
 it("with the answer in before the prices, the cart is drawn once, complete",async()=>{
  store(1);
  const {container,rerender}=render(<ShopCartPage market="sa" type="cart"/>);
  await act(async()=>{});
  catalog.state="ready";
  rerender(<ShopCartPage market="sa" type="cart"/>);
  expect(container.querySelector("[data-cart-waiting]")).toBeNull();
  expect(container.querySelectorAll("[data-cart-line]")).toHaveLength(1);
  expect(container.querySelector("[data-ordering-soon]")).not.toBeNull();
 });
 it("the stored cart is read at the first render only where asked; the server and the first paint still see an empty cart",()=>{
  store(2);
  const seen:number[]=[];
  function Probe({stored}:{stored:boolean}){seen.push(useShopCart("sa",stored).lines.length);return null;}
  render(<Probe stored/>);expect(seen[0]).toBe(2);
  seen.length=0;render(<Probe stored={false}/>);expect(seen[0]).toBe(0);expect(seen.at(-1)).toBe(2);
 });
});
