import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,render,screen,waitFor} from "@testing-library/react";
import {StoreProductPage} from "@/components/store/StoreProductPage";
import type {ProductSeo} from "@/lib/seo/route-head";
import type {PublicProductPage} from "@/lib/store/public-catalog";

vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"https://example.supabase.co/",key:"anon-publishable"})}));
const catalogue=vi.fn(async()=>[] as never[]);
vi.mock("../lib/store/public-catalog",async importOriginal=>{
 const original=await importOriginal<typeof import("../lib/store/public-catalog")>();
 return {...original,fetchPublicCatalog:(...a:unknown[])=>catalogue(...(a as [])),fetchPublicDetail:vi.fn(async()=>null),fetchPublicSearch:vi.fn(async()=>[])};
});
const page:PublicProductPage={listing_id:"l1",category:"kitchen",title:"خفاقة حليب كهربائية",subtitle:"",description:"خفاقة يدوية.",bullets:["سهلة التنظيف"],benefit_line:"",in_box:["خفاقة"],how_to_use:[],specs:[],faq:[],
 seo:{title:"",description:""},images:[{id:"11111111-2222-3333-4444-555555555555.jpg",alt:"خفاقة"}],videos:[],quantity_offers:[],bundle:[],stock_signal:null,colours:[],sale:null,free_delivery:false,delivery_included:false};
const seo:ProductSeo={listing_id:"l1",slug:"milk-frother-22929",title:"خفاقة حليب كهربائية",description:"وصف",price_minor:"10900",currency:"SAR",approved_category_slugs:["kitchen"],page};
afterEach(()=>{cleanup();vi.unstubAllGlobals();catalogue.mockClear();});

/**
 * The product address has its own light frame (25 Dec 2026): the page the server read is drawn at once, nothing stands
 * between the header and the picture on a phone, and the catalogue is not read for the first screen.
 */
describe("the product page's own frame",()=>{
 it("draws the page the server read: one h1, the buy box, the strip, the path after the page in phone order",()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>Response.json(null)));
  const {container}=render(<StoreProductPage market="sa" slug="milk-frother-22929" initial={seo}/>);
  expect(container.querySelectorAll("h1")).toHaveLength(1);
  expect(screen.getByRole("heading",{level:1,name:"خفاقة حليب كهربائية"})).toBeTruthy();
  expect(container.querySelector("[data-buy-box]")).not.toBeNull();
  expect(container.querySelector("[data-top-strip]")!.textContent).toContain("الدفع نقدًا عند الاستلام");
  expect(container.querySelector("main#main-content")).not.toBeNull();
  const crumbs=container.querySelector("[data-crumbs]")!;
  expect(crumbs.className).toContain("order-last");expect(crumbs.className).toContain("md:order-none");
  expect([...crumbs.querySelectorAll("a")].map(a=>a.getAttribute("href"))).toEqual(["/sa","/sa/c/kitchen"]);
  expect(crumbs.querySelector("[aria-current=page]")!.textContent).toBe("خفاقة حليب كهربائية");
  // Nothing of the home page comes with it.
  expect(container.querySelector("#store-hero,[data-home-first-shelf],[data-daily-offers]")).toBeNull();
 });
 it("does not read the catalogue for the first screen (similar products wait until she is near them)",async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>Response.json(null)));
  vi.stubGlobal("IntersectionObserver",class{observe(){}disconnect(){}unobserve(){}});
  const {container}=render(<StoreProductPage market="sa" slug="milk-frother-22929" initial={seo}/>);
  await waitFor(()=>expect(container.querySelector("[data-recommendations-slot]")).not.toBeNull());
  await new Promise(r=>setTimeout(r,50));
  expect(catalogue).not.toHaveBeenCalled();
  expect(container.querySelector("[data-recommendations]")).toBeNull();
 });
 it("a product the server could not read is handed to the whole storefront component, as before",async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>Response.json(null)));
  const {container}=render(<StoreProductPage market="sa" slug="milk-frother-22929" initial={null}/>);
  await waitFor(()=>expect(container.querySelector("[data-yawmiyati-market=sa]")).not.toBeNull());
  await waitFor(()=>expect(container.querySelector("[data-top-strip]")).not.toBeNull());
 });
});
