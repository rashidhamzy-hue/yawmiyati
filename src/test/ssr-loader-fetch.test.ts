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
