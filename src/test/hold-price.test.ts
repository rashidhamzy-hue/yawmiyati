import {describe,expect,it} from "vitest";
import {decidePrice} from "../../supabase/functions/_shared/brain/economics";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";
const sa=MARKETS.sa;
// Invented figures (never a real supplier cost).
const seller=(price:number,url:string)=>({retailer:"Shop",url,price_minor:price,delivery_minor:0,match:"exact" as const,confidence:0.95,credible:true});
const inputs={cost_minor:6500,floor_minor:9500,suggested_minor:null};
describe("when the cheapest shop cannot be beaten",()=>{
 it("stays under what shops usually charge and within 15% of the cheapest",()=>{
  // One shop sells at 125 delivered (under our lowest allowed door total); three others sell for 169-189 delivered.
  const shops=[seller(12500,"https://a.example/1"),seller(16900,"https://a.example/2"),seller(17900,"https://a.example/3"),seller(18900,"https://a.example/4")];
  const d=decidePrice({inputs,competitors:shops,m:sa});
  expect(d.state).toBe("priced");
  const median=(16900+17900)/2;
  expect(d.customer_total_minor!).toBeLessThanOrEqual(Math.floor(median*0.98));
  expect(d.customer_total_minor!).toBeLessThanOrEqual(Math.floor(12500*1.15));
  expect(d.margin_on_price_pct!).toBeLessThanOrEqual(50);
 });
 it("with a single unbeatable shop, stays within about 8% of it, but never under Taager's minimum",()=>{
  const d=decidePrice({inputs:{...inputs,floor_minor:7900},competitors:[seller(11000,"https://a.example/1")],m:sa});
  expect(d.customer_total_minor!).toBeLessThanOrEqual(Math.floor(11000*1.1*0.98));
  // Minimum 95: 99 + 28 = 127, inside 1.30 x 110 = 143, so it is sold at the minimum instead of being dropped (owner, 23 Dec 2026).
  expect(decidePrice({inputs,competitors:[seller(11000,"https://a.example/1")],m:sa})).toMatchObject({price_minor:9900,taager_position:"within",price_blocks_sales:false});
 });
 it("never holds more than 15% above the cheapest identical item, whatever the median (owner, 14 Dec 2026)",()=>{
  // The cheapest sells at 127 delivered; three others at 169-189 would put the median hold far above 1.15 x 127.
  const shops=[seller(12700,"https://a.example/1"),seller(16900,"https://a.example/2"),seller(17900,"https://a.example/3"),seller(18900,"https://a.example/4")];
  const d=decidePrice({inputs,competitors:shops,m:sa});
  expect(d.customer_total_minor!).toBeLessThanOrEqual(Math.floor(12700*1.15));
 });
 it("still beats a shop it can beat",()=>{
  const d=decidePrice({inputs,competitors:[seller(17900,"https://a.example/2"),seller(18900,"https://a.example/3")],m:sa});
  expect(d.customer_total_minor!).toBeLessThan(17900);
 });
});
