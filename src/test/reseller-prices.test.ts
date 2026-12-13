import {describe,expect,it} from "vitest";
import {parseResellerProducts,refreshResellerPrices,RESELLERS} from "../../supabase/functions/_shared/learn/reseller-prices";
import {decidePrice} from "../../supabase/functions/_shared/brain/economics";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";
const sa=MARKETS.sa, shop=RESELLERS.sa![0]!;
// Invented figures (never a real supplier cost).
const api=[{sku:"SKU-A",name:"جهاز",permalink:"https://shop.example/p/a",is_in_stock:true,prices:{price:"209",currency_code:"SAR",currency_minor_unit:0}},
 {sku:"SKU-B",prices:{price:"15900",currency_code:"SAR",currency_minor_unit:2}},
 {sku:"SKU-C",is_in_stock:false,prices:{price:"99",currency_code:"SAR",currency_minor_unit:0}},
 {sku:"SKU-D",prices:{price:"99",currency_code:"AED",currency_minor_unit:0}},
 {sku:"NOT-ASKED",prices:{price:"99",currency_code:"SAR",currency_minor_unit:0}},
 {sku:"SKU-E",prices:{price:"0",currency_code:"SAR",currency_minor_unit:0}}];
describe("Taager resellers' prices by SKU",()=>{
 it("reads in-stock SKUs we asked for, in our minor units, as exact credible shops; their door total adds the market's delivery fee (session 14)",()=>{
  const rows=parseResellerProducts(api,new Set(["SKU-A","SKU-B","SKU-C","SKU-D","SKU-E"]),shop,sa,"2026-12-03T12:00:00Z");
  expect(rows.map(r=>[r.sku,r.price_minor])).toEqual([["SKU-A",20900],["SKU-B",15900]]);
  expect(rows[0]).toMatchObject({match:"exact",credible:true,delivery_minor:sa.shippingMinor,source:"taager_reseller",url:"https://shop.example/p/a",retailer:"Souq Waffar"});
  expect(parseResellerProducts({error:1},new Set(["SKU-A"]),shop,sa,"x")).toEqual([]);
 });
 it("a product with no other shop is no longer priced at Taager's minimum when a reseller sells it for much more",()=>{
  const inputs={cost_minor:10500,floor_minor:13500,suggested_minor:null};
  const alone=decidePrice({inputs,competitors:[],m:sa});
  const row=parseResellerProducts(api,new Set(["SKU-A"]),shop,sa,"x")[0]!;
  const withShop=decidePrice({inputs,competitors:[row],m:sa});
  expect(alone.price_minor).toBeLessThan(15000);
  expect(withShop.competitor_basis).toBe("exact");
  expect(withShop.price_minor!).toBeGreaterThan(alone.price_minor!);
  expect(withShop.customer_total_minor!).toBeLessThan(20900+sa.shippingMinor);
  expect(withShop.margin_on_price_pct!).toBeLessThanOrEqual(50);
 });
 it("asks each shop in batches, writes what it finds and survives a failing shop",async()=>{
  const calls:string[]=[],written:unknown[]=[];
  const db={upsert:async(_t:string,rows:unknown[])=>{written.push(...rows);}} as never;
  const fetchImpl=(async(url:string)=>{calls.push(url);return url.includes("/saudi/")?new Response(JSON.stringify(api),{status:200}):new Response("no",{status:500});}) as typeof fetch;
  const r=await refreshResellerPrices({db,market:"sa",m:sa,skus:["SKU-A","SKU-B","bad sku!"],fetchImpl});
  // Four Saudi storefronts of the same reseller, each asked once; three of them fail here.
  expect(calls).toHaveLength(4);expect(calls[0]).toContain("sku=SKU-A,SKU-B");
  expect(calls.map(u=>new URL(u).pathname.split("/wp-json")[0])).toEqual(["/saudi","/sa/2","/sa/1","/ksa"]);
  expect(r).toEqual({asked:2,found:2,failed:3});expect(written).toHaveLength(2);
  expect(await refreshResellerPrices({db,market:"om",m:MARKETS.om,skus:["SKU-X1"],fetchImpl})).toEqual({asked:1,found:0,failed:0});
 });
});
