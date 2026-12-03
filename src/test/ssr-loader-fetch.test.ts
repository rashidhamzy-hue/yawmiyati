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
  const net=vi.fn(async(_input:unknown,init?:RequestInit)=>{
   if(init&&("cache" in init||"redirect" in init))throw new TypeError("not implemented");
   return Response.json({ok:1});
  });
  vi.stubGlobal("fetch",net);
  try{
   const r=edgePublicRequest(null);
   const call=()=>r(new URL("/rest/v1/rpc/public_catalog_detail",origin),{method:"POST",body:JSON.stringify({p_store:"sa",p_slug:"x-1"}),cache:"no-store",redirect:"error"});
   const first=await call();
   expect(first.headers.get("x-yawmiyati-copy")).toBe("database");
   const second=await call();
   expect(second.headers.get("x-yawmiyati-copy")).toBe("fresh");
   expect(net).toHaveBeenCalledTimes(1);
   const other=await r("https://example.com/a",{redirect:"error"});
   expect(other.ok).toBe(true);expect(net).toHaveBeenCalledTimes(2);
  }finally{vi.unstubAllGlobals();resetEdgeMemory();}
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
   expect(loaded?.title).toBe("خفاقة حليب");expect(seen.sort()).toEqual(["public_catalog_detail","public_product_page"]);
  }finally{vi.unstubAllGlobals();setSsrPublicRequest(null);}
 });
});
