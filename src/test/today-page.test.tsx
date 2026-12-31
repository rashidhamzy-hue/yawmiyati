import {readFileSync} from "node:fs";
import {join} from "node:path";
import {cleanup,render,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"https://example.supabase.co",key:"sb_publishable_test"})}));
import {DailyOffersPage} from "@/components/store/DailyOffers";
import type {MarketCode} from "@/lib/store/markets";
import {PageSeedProvider} from "@/lib/store/page-seed";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import type {PublicListing} from "@/lib/store/public-catalog";
import {setSsrCatalogReader} from "@/lib/store/ssr-public-request";
/**
 * The page of today's offers on a day without one (30 Dec 2026). The pairs used to arrive after the message and push it
 * and the footer down on screen: layout shift 0.23 to 0.45 in four stores.
 */
const read=(n:string)=>readFileSync(join(process.cwd(),"scripts/local-shop/fixtures",n),"utf8");
// 30 Dec 2026: two products together are drawn only with a reason a shopper would name (pair-reason.ts): here a tent and its lamp.
const rowsOf=(m:MarketCode)=>(JSON.parse(read(`public_catalog.${m}.0.json`)) as PublicListing[]).map((r,i,all)=>{const n=all.slice(0,i+1).filter(x=>x.kind!=="bundle").length;return r.kind==="bundle"||n>2?r:{...r,title:n===1?"خيمة رحلات لأربعة أشخاص":"مصباح تخييم قابل للشحن"};});
/** Two released products of the store, sold together for a little less. */
const pairOffers=(m:MarketCode)=>{const [a,b]=rowsOf(m).filter(r=>r.kind!=="bundle"),sum=Number(a!.price_minor)+Number(b!.price_minor);
 return JSON.stringify({release:"owner_approved",market:m,bundles:[{id:"b1",slug:"pair-1",title:"قطعتان معًا",price_minor:Math.floor(sum*0.9/100)*100,items:[{listing_id:a!.listing_id,quantity:1},{listing_id:b!.listing_id,quantity:1}]}],free_delivery:null});};
beforeEach(()=>vi.stubGlobal("IntersectionObserver",class{observe(){}disconnect(){}unobserve(){}}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();setSsrCatalogReader(null);});
const server=(answer:(url:string)=>Response)=>{vi.stubGlobal("fetch",vi.fn(async(u:unknown)=>answer(String(u))));vi.stubGlobal("window",undefined);};

describe("today's offers on a day without one",()=>{
 it("the server sends the pairs with the page, and only on such a day",async()=>{
  setSsrCatalogReader(async m=>rowsOf(m));
  let today="null";
  server(u=>new Response(u.includes("offers")&&!u.includes("daily")?pairOffers("eg"):today));
  const empty=await loadPageSeed("eg",{daily:true,pairsWhenEmpty:true});
  expect(empty?.daily).toBeNull();expect(empty?.offers?.bundles).toHaveLength(1);expect(empty?.rows?.length).toBeGreaterThan(1);
  const now=new Date(),real=JSON.parse(read("public_daily_offers.sa.json"));
  today=JSON.stringify({...real,market:"eg",day:now.toISOString().slice(0,10),weekday:now.getUTCDay(),starts_at:new Date(+now-3_600_000).toISOString(),ends_at:new Date(+now+3_600_000).toISOString()});
  const full=await loadPageSeed("eg",{daily:true,pairsWhenEmpty:true});
  expect(full?.daily?.offers.length).toBeGreaterThan(0);expect(full?.rows).toBeUndefined();expect(full?.offers).toBeUndefined();
 });
 it("with that seed the pairs and the ways on stand together from the first moment",async()=>{
  setSsrCatalogReader(async m=>rowsOf(m));
  vi.stubGlobal("fetch",vi.fn(()=>new Promise(()=>{})));
  const seed={market:"eg" as const,daily:null,rows:rowsOf("eg"),offers:JSON.parse(pairOffers("eg"))};
  const {container}=render(<PageSeedProvider seed={seed}><DailyOffersPage market="eg"/></PageSeedProvider>);
  await waitFor(()=>expect(container.querySelector("[data-daily-empty]")).not.toBeNull());
  expect(container.querySelector("[data-pair-shelf]")).not.toBeNull();expect(container.textContent).not.toContain("لا توجد عروض");
 });
 it("without a pair the shopper goes on to the offers page: an empty list is never shown (owner, 31 Dec 2026)",async()=>{
  setSsrCatalogReader(async m=>rowsOf(m));const go=vi.fn();vi.stubGlobal("location",{...window.location,replace:go});
  vi.stubGlobal("fetch",vi.fn(()=>new Promise(()=>{})));
  render(<PageSeedProvider seed={{market:"eg",daily:null,rows:rowsOf("eg"),offers:{...JSON.parse(pairOffers("eg")),bundles:[]}}}><DailyOffersPage market="eg"/></PageSeedProvider>);
  await waitFor(()=>expect(go).toHaveBeenCalledWith("/eg/offers"));expect(document.querySelector("[data-daily-empty]")).toBeNull();
 });
 it("without it the skeleton stands until the store has answered: never the message first and the pairs after",async()=>{
  const answers:((r:Response)=>void)[]=[];
  vi.stubGlobal("fetch",vi.fn(()=>new Promise<Response>(r=>answers.push(r))));
  const {container}=render(<PageSeedProvider seed={{market:"om",daily:null}}><DailyOffersPage market="om"/></PageSeedProvider>);
  await waitFor(()=>expect(answers.length).toBeGreaterThan(0));await new Promise(r=>setTimeout(r,60));
  expect(container.querySelector("[data-daily-empty]")).toBeNull();expect(container.querySelector("[role=status]")).not.toBeNull();
  // The footer starts below the first screen whatever stands above it.
  expect(container.querySelector("[data-daily-offers-page]")!.className).toContain("min-h-svh");
 });
});
