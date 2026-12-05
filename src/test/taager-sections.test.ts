import {describe,expect,it,vi} from "vitest";
import {prepareSections,taagerPagesClient} from "../lib/store/taager-pages";

// Taager's best-seller and featured lists (sync v6, 5 Dec 2026): read per country, stored privately, used only to rank
// products when the brain chooses what to build.
describe("Taager's lists from the sync file",()=>{
 it("keeps clean SKUs in Taager's order, once each, per market; drops empty lists and unknown sections",()=>{
  const file={sections:{
   sa:{best_seller:{path:"/sa/explore/products/best-seller",read_at:"2026-12-05T09:00:00Z",skus:["SA1","SA2","SA1","bad sku","<x>",7]},featured:{skus:[]},offers:{skus:["SA9"]}},
   ae:{featured:{error:"could not open",skus:[]}},
   xx:{best_seller:{skus:["Z"]}}}};
  expect(prepareSections(JSON.stringify(file))).toEqual([{market:"sa",sections:{best_seller:{skus:["SA1","SA2"],read_at:"2026-12-05T09:00:00Z"}}}]);
  expect(prepareSections("{not json")).toEqual([]);
  expect(prepareSections({countries:[]})).toEqual([]); // a v5 file has no lists
 });
 it("sends them to the owner-only import",async()=>{
  const request=vi.fn(async()=>Response.json({best_seller:2}));
  const r=await taagerPagesClient("https://x.supabase.co","pk","tok",request as unknown as typeof fetch).importSections({market:"sa",sections:{best_seller:{skus:["SA1","SA2"],read_at:null}}});
  expect(r).toEqual({best_seller:2});
  const [url,init]=(request.mock.calls[0] as unknown) as [URL,RequestInit];
  expect(String(url)).toBe("https://x.supabase.co/rest/v1/rpc/taager_sections_import");
  expect(JSON.parse(String(init.body))).toEqual({p_store:"sa",p_sections:{best_seller:{skus:["SA1","SA2"],read_at:null}}});
 });
});
