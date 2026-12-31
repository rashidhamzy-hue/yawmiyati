import {describe,expect,it,vi} from "vitest";
import {workerSafeFetch} from "@/lib/seo/route-head";
import {fetchPublicDetail} from "@/lib/store/public-catalog";

describe("server-side reads inside the Workers runtime",()=>{
 it("never pass the cache or redirect options the runtime refuses",async()=>{
  // A stand-in for the Workers runtime: it throws on the two options, as the real one does.
  const runtime=vi.fn(async(_input:unknown,init?:RequestInit)=>{
   if(init&&("cache" in init||"redirect" in init))throw new TypeError("The 'cache' field on 'RequestInitializerDict' is not implemented.");
   return Response.json([{listing_id:"l1",slug:"milk-frother-22929",title:"خفاقة حليب",price_minor:"12900",currency:"SAR",description:"وصف"}]);
  });
  const d=await fetchPublicDetail("https://x.supabase.co","pk","sa","milk-frother-22929",workerSafeFetch(1500,runtime as unknown as typeof fetch));
  expect(d?.title).toBe("خفاقة حليب");
  const init=runtime.mock.calls[0]![1] as RequestInit;
  expect("cache" in init).toBe(false);expect("redirect" in init).toBe(false);expect(init.signal).toBeInstanceOf(AbortSignal);
 });
});

describe("the server render reads through the Worker's own copy",()=>{
 it("maps a public database read to the same copy /api/public uses, and leaves other requests alone",async()=>{
  const {edgePublicRequest,resetEdgeMemory}=await import("@/lib/store/public-edge.server");
  const {publicBrowserConfig}=await import("@/lib/store/staging-public-config");
  const {origin}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
  resetEdgeMemory();
  // The store's version is a small question of its own (28 Dec 2026); the product itself is read from the database once.
  // Compared by address, not only counted: one red run on 31 Dec 2026 said "2" and nobody could see what the second one was.
  const reads=()=>net.mock.calls.map(([u])=>String(u)).filter(u=>!u.includes("public_store_version"));
  const product=new URL("/rest/v1/rpc/public_catalog_detail",origin).href;
  const net=vi.fn(async(_input:unknown,init?:RequestInit)=>{
   if(init&&("cache" in init||"redirect" in init))throw new TypeError("not implemented");
   return Response.json({ok:1});
  });
  vi.stubGlobal("fetch",net);
  // One good read in fifty also writes a health note (public_read_note, GOOD_SAMPLE): that was the second address. Not by chance here.
  const dice=vi.spyOn(Math,"random").mockReturnValue(0.5);
  try{
   const r=edgePublicRequest(null);
   const call=()=>r(new URL("/rest/v1/rpc/public_catalog_detail",origin),{method:"POST",body:JSON.stringify({p_store:"sa",p_slug:"x-1"}),cache:"no-store",redirect:"error"});
   const first=await call();
   expect(first.headers.get("x-yawmiyati-copy")).toBe("database");
   const second=await call();
   expect(second.headers.get("x-yawmiyati-copy")).toBe("fresh");
   expect(reads()).toEqual([product]);
   const other=await r("https://example.com/a",{redirect:"error"});
   expect(other.ok).toBe(true);expect(reads()).toEqual([product,"https://example.com/a"]);
  }finally{dice.mockRestore();vi.unstubAllGlobals();resetEdgeMemory();}
 });
 it("the product loader uses the registered reader and reads the page beside the detail",async()=>{
  const {setSsrPublicRequest}=await import("@/lib/store/ssr-public-request");
  const {loadProductSeo}=await import("@/lib/seo/route-head");
  const seen:string[]=[];
  setSsrPublicRequest((async(input:unknown,init?:RequestInit)=>{
   const fn=String(input).split("/rpc/")[1];seen.push(fn!);
   if(fn==="public_catalog_detail")return Response.json([{listing_id:"l1",slug:"milk-frother-22929",title:"خفاقة حليب",price_minor:"12900",currency:"SAR",description:"وصف"}]);
   void init;return Response.json(null);
  }) as typeof fetch);
  vi.stubGlobal("window",undefined); // as on the server
  try{
   const loaded=await loadProductSeo("sa","milk-frother-22929");
   expect(loaded&&"title" in loaded?loaded.title:null).toBe("خفاقة حليب");expect(seen.sort()).toEqual(["public_catalog_detail","public_product_page","public_store_offers"]);
  }finally{vi.unstubAllGlobals();setSsrPublicRequest(null);}
 });
 it("the old link of a pack folded into a product card moves there with a 301",async()=>{
  const {setSsrPublicRequest}=await import("@/lib/store/ssr-public-request");
  const {loadProductSeo}=await import("@/lib/seo/route-head");
  const {isRedirect}=await import("@tanstack/react-router");
  setSsrPublicRequest((async(input:unknown)=>{
   const fn=String(input).split("/rpc/")[1];
   if(fn==="public_catalog_detail")return Response.json([{listing_id:"l1",slug:"afghan-hair-cream-150g-21036",title:"كريم",price_minor:"7900",currency:"SAR",description:"وصف"}]);
   return Response.json(null);
  }) as typeof fetch);
  vi.stubGlobal("window",undefined);
  try{
   const thrown=await loadProductSeo("sa","afghan-hair-cream-3-jars-150g-21415").then(()=>null,(e:unknown)=>e);
   expect(isRedirect(thrown)).toBe(true);
   const r=thrown as {status:number;options:{to?:string;params?:{slug?:string};statusCode?:number}};
   expect(r.options.statusCode).toBe(301);
   expect(r.options.to).toBe("/sa/p/$slug");expect(r.options.params?.slug).toBe("afghan-hair-cream-150g-21036");
  }finally{vi.unstubAllGlobals();setSsrPublicRequest(null);}
 });
 it("a product the store does not have is a real 404; a failed read and a preview name are not",async()=>{
  const {setSsrPublicRequest}=await import("@/lib/store/ssr-public-request");
  const {loadProductSeo}=await import("@/lib/seo/route-head");
  const {isNotFound}=await import("@tanstack/react-router");
  let asked=0,mode:"none"|"down"="none";
  setSsrPublicRequest((async(input:unknown)=>{
   asked++;
   if(mode==="down")return new Response(null,{status:503});
   return String(input).includes("public_catalog_detail")?Response.json([]):Response.json(null);
  }) as typeof fetch);
  vi.stubGlobal("window",undefined);
  try{
   // The database answered "no such product": 404.
   expect(isNotFound(await loadProductSeo("sa","not-a-product-000").then(()=>null,(e:unknown)=>e))).toBe(true);
   // An address no product can have: 404 without a read.
   const before=asked;
   expect(isNotFound(await loadProductSeo("sa","Not A Product").then(()=>null,(e:unknown)=>e))).toBe(true);
   expect(asked).toBe(before);
   // Offline preview names are left to the page, as before.
   expect(await loadProductSeo("sa","preview-kettle-1")).toBeNull();expect(asked).toBe(before);
   // The database did not answer: no 404 (the product may well exist); the page loads it in the browser.
   mode="down";
   expect(await loadProductSeo("sa","milk-frother-22929")).toBeNull();
  }finally{vi.unstubAllGlobals();setSsrPublicRequest(null);}
 });
});
