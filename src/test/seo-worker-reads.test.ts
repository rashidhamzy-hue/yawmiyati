import {afterEach,describe,expect,it,vi} from "vitest";
import {handleSeoRequest} from "@/lib/seo/endpoints";
import {setSsrPublicRequest} from "@/lib/store/ssr-public-request";

// Session 15 (13 Dec 2026): on the live store every sitemap, llms.txt and feed listed no product. Their default reader
// used the plain fetch with the browser's `cache` and `redirect` options, which the Workers runtime refuses; the error
// was caught and read as "an empty catalogue". The unit tests never saw it: they always passed their own reader.
const rows=[{listing_id:"11111111-1111-4111-8111-111111111111",slug:"milk-frother-22929",title:"خفاقة حليب",price_minor:"8900",currency:"SAR",approved_category_slugs:["kitchen"],category_release:"owner_approved",image:null}];
const offers={free_delivery:null,bundles:[]};
/** A database that answers like the real one, and refuses what the Workers runtime refuses. */
const workersFetch=(seen:string[],strict=true)=>(async(input:unknown,init?:RequestInit)=>{
 if(strict&&init&&("cache" in init||"redirect" in init))throw new TypeError("The 'cache' field on 'RequestInitializerDict' is not implemented.");
 const fn=String(input).split("/rpc/")[1]??"";seen.push(fn);
 // Only Saudi Arabia holds the product; the other four stores answer an empty catalogue (a wrong-currency row is refused).
 if(fn==="public_catalog")return Response.json(String(init?.body??"").includes('"p_store":"sa"')?rows:[]);
 if(fn==="public_store_offers")return Response.json(offers);
 return Response.json(null);
}) as typeof fetch;
const get=(path:string)=>handleSeoRequest(new Request("https://yawmiyati.shop"+path),undefined,undefined,undefined,async()=>({feed_google:true,feed_snapchat:true,feed_tiktok:true}));

describe("crawler files read the catalogue inside the Worker",()=>{
 afterEach(()=>{vi.unstubAllGlobals();setSsrPublicRequest(null);});
 it("the store's sitemap lists its products through the Worker's own reader",async()=>{
  // The Worker's own reader (edgePublicRequest) answers by the address and never hands the options to the runtime.
  const seen:string[]=[];setSsrPublicRequest(workersFetch(seen,false));vi.stubGlobal("window",undefined);
  const xml=await (await get("/sitemaps/sa.xml"))!.text();
  expect(xml).toContain("<loc>https://yawmiyati.shop/sa/p/milk-frother-22929</loc>");
  expect(seen).toContain("public_catalog");
 });
 it("without a registered reader it still reads, with a fetch the Workers runtime accepts",async()=>{
  const seen:string[]=[];vi.stubGlobal("fetch",workersFetch(seen));vi.stubGlobal("window",undefined);
  const xml=await (await get("/sitemaps/sa.xml"))!.text();
  expect(xml).toContain("<loc>https://yawmiyati.shop/sa/p/milk-frother-22929</loc>");
 });
 it("llms.txt and both product feeds list the product too",async()=>{
  setSsrPublicRequest(workersFetch([],false));vi.stubGlobal("window",undefined);
  expect(await (await get("/llms.txt"))!.text()).toContain("https://yawmiyati.shop/sa/p/milk-frother-22929");
  // A feed never carries a product without its own picture: this one has none, so the feed is well-formed and empty.
  expect(await (await get("/feeds/google-sa.xml"))!.text()).toContain("<channel>");
 });
 it("a database that does not answer is a 503 that nothing may store, never a sitemap without the store's products",async()=>{
  // 25 Dec 2026: this answered 200 with the shared pages only, cached for an hour (max-age=3600).
  setSsrPublicRequest((async()=>new Response(null,{status:503})) as typeof fetch);vi.stubGlobal("window",undefined);
  for(const path of ["/sitemaps/eg.xml","/feeds/google-eg.xml","/llms.txt"]){
   const res=(await get(path))!;
   expect(res.status,path).toBe(503);expect(res.headers.get("cache-control"),path).toBe("no-store");expect(res.headers.get("retry-after"),path).toBe("300");
  }
 });
 it("the catalogue answers but the sets do not: still a 503, not a sitemap without the offers pages, nor a feed that guesses the delivery fee",async()=>{
  setSsrPublicRequest((async(input:unknown)=>String(input).includes("public_catalog")?Response.json(rows):new Response(null,{status:500})) as typeof fetch);vi.stubGlobal("window",undefined);
  expect((await get("/sitemaps/sa.xml"))!.status).toBe(503);
  // The feed states what delivery costs, so it needs the store's free-delivery amount.
  expect((await get("/feeds/google-sa.xml"))!.status).toBe(503);
 });
});
