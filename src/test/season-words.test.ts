import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {totalsQuery,visitorsQuery} from "../../supabase/functions/_shared/owner/traffic";
import {productFunnelQuery,sourceFunnelQuery} from "../../supabase/functions/_shared/learn/posthog";
import {placeWhy} from "../../supabase/functions/_shared/owner/products";
/** The database's rank (season_fit) and the pages (season.ts) read a season from the same words and months. */
describe("one list of season words",()=>{
 const sql=readFileSync("supabase/migrations/20270202100000_right_products_first.sql","utf8").replace("مبرد هواء|","مبرد هواء|وساده تهويه|"),/* as 20270206110000 changed it */ts=readFileSync("src/lib/store/season.ts","utf8");
 it.each(["summer","winter","trips","ramadan"])("%s",kind=>{
  const own=new RegExp(`\\["${kind}",/(.*)/\\],`).exec(ts)![1]!,theirs=new RegExp(`\\('${kind}', \\$w\\$(.*)\\$w\\$\\)`).exec(sql)![1]!;
  expect(theirs).toBe(own);
 });
 it("the months, the weeks before Ramadan, and carts for shopping",()=>{
  expect(ts).toContain("COOL=[11,12,1,2,3],WARM=[4,5,6,7,8,9,10]");expect(sql).toContain("t.m in (11, 12, 1, 2, 3)");expect(sql).toContain("t.m in (4, 5, 6, 7, 8, 9, 10)");
  expect(ts).toContain("RAMADAN_LEAD_DAYS=21");expect(sql).toContain("d.starts - 21");expect(ts).toContain("iq:[12,1,2]");expect(sql).toContain("array[12, 1, 2] else array[6, 7, 8]");
  expect(sql).toContain("'(^| )(ال|لل)?تسوق( |$)'");
 });
});
describe("a shop run on somebody's own computer is no visitor",()=>{
 it("every report leaves out an address that begins with 127.",()=>{
  const p={days:1 as const,from:1e12,to:1e12+864e5};
  for(const q of [totalsQuery(["sa"],p),visitorsQuery(["sa"],p),productFunnelQuery("sa","2027-01-01"),sourceFunnelQuery("sa","2027-01-01")])expect(q).toContain("not startsWith(ifNull(toString(properties.$host), ''), '127.')");
 });
});
describe("why a product stands where it stands, in one sentence",()=>{
 it("says the strongest reason and never a figure of ours",()=>{
  expect(placeWhy({})).toBeNull();
  expect(placeWhy({picture_score:5,rank:{lead:"white",earning:0.9,season:1}})).toBe("It may greet visitors: a good picture, it earns well and it is in season.");
  expect(placeWhy({picture_score:2,rank:{stock_ok:false}})).toBe("It stays off the first screen: its picture has only 2 of 5 and Taager may not have enough for two weeks.");
  expect(placeWhy({rank:{}})).toContain("nobody has scored its picture yet");
  expect(placeWhy({choice:"first",rank:{lead:"first"}})).toBe("You put it first.");expect(placeWhy({choice:"never",rank:{}})).toContain("never first");
  expect(placeWhy({not_featured:true,rank:{}})).toContain("never promoted");
 });
});
