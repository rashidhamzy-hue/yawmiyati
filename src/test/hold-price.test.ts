import {describe,expect,it} from "vitest";
import {decidePrice} from "../../supabase/functions/_shared/brain/economics";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";
const sa=MARKETS.sa;
// Invented figures (never a real supplier cost).
const seller=(price:number,url:string)=>({retailer:"Shop",url,price_minor:price,delivery_minor:0,match:"exact" as const,confidence:0.95,credible:true});
const inputs={cost_minor:6500,floor_minor:9500,suggested_minor:null};
describe("when the cheapest shop cannot be beaten",()=>{
 it("holds just under what shops usually charge instead of the lowest allowed price",()=>{
  // One reseller storefront sells at Taager's minimum with delivery paid; three others sell for 169-189 delivered.
  const shops=[seller(11000,"https://a.example/1"),seller(16900,"https://a.example/2"),seller(17900,"https://a.example/3"),seller(18900,"https://a.example/4")];
  const d=decidePrice({inputs,competitors:shops,m:sa});
  expect(d.state).toBe("priced");
  const median=(16900+17900)/2;
  expect(d.customer_total_minor!).toBeLessThanOrEqual(Math.floor(median*0.98));
  expect(d.customer_total_minor!).toBeGreaterThan(11000);
  expect(d.margin_on_price_pct!).toBeLessThanOrEqual(50);
  expect(d.notes.join(" ")).toContain("held just under");
 });
 it("with a single unbeatable shop, stays within about 8% of it",()=>{
  const d=decidePrice({inputs,competitors:[seller(11000,"https://a.example/1")],m:sa});
  expect(d.customer_total_minor!).toBeLessThanOrEqual(Math.floor(11000*1.1*0.98));
 });
 it("still beats a shop it can beat",()=>{
  const d=decidePrice({inputs,competitors:[seller(17900,"https://a.example/2"),seller(18900,"https://a.example/3")],m:sa});
  expect(d.customer_total_minor!).toBeLessThan(17900);
 });
});
