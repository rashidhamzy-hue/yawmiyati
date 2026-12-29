// The two profit levels per delivered order (owner, 26 Dec 2026): normal US$5 in Saudi Arabia and US$3 elsewhere,
// flexible US$3 and US$2. Flexible only to stay listed or to come closer to a known shop price, for at most 20% of a store.
import {describe,expect,it} from "vitest";
import {FLEXIBLE_MAX_SHARE_BPS,PROFIT_LEVEL_USD} from "../../supabase/functions/_shared/pricing/offer-rules";
import {chooseFlexible,flexibleCap,flexibleReason,savedLevel,type LevelCase} from "../../supabase/functions/_shared/pricing/profit-level";
import {floorMinor,floorUsd,lowestEarning,netPerDelivered,reprice} from "../../supabase/functions/_shared/brain/economics";
import {MARKETS,usdToMinor} from "../../supabase/functions/_shared/brain/markets";

const C=(id:string,over:Partial<LevelCase>={}):LevelCase=>({id,normal:{action:"keep",price_minor:10900},flexible:{action:"change",price_minor:9900},market_door_minor:13000,delivery_fee_minor:2800,...over});
describe("the two profit levels",()=>{
 it("are US$5 and US$3 in Saudi Arabia, US$3 and US$2 elsewhere, in each store's own money",()=>{
  expect(PROFIT_LEVEL_USD).toEqual({normal:{sa:5,ae:3,om:3,eg:3,iq:3},flexible:{sa:3,ae:2,om:2,eg:2,iq:2}});expect(FLEXIBLE_MAX_SHARE_BPS).toBe(2000);
  for(const m of Object.values(MARKETS)){
   expect(floorUsd(m)).toBe(m.code==="sa"?5:3);expect(floorUsd(m,"flexible")).toBe(m.code==="sa"?3:2);
   expect(floorMinor(m)).toBe(usdToMinor(m.code==="sa"?5:3,m));expect(floorMinor(m,"flexible")).toBe(usdToMinor(m.code==="sa"?3:2,m));
   expect(floorMinor(m,"flexible")).toBeLessThan(floorMinor(m,"normal"));}
  expect(floorMinor(MARKETS.sa)).toBe(1875);expect(floorMinor(MARKETS.sa,"flexible")).toBe(1125);
 });
 it("a price that earns between the two floors is hidden at the normal level and kept at the flexible one",()=>{
  const sa=MARKETS.sa,inputs={cost_minor:7400,floor_minor:8900,suggested_minor:null},args={m:sa,competitors:[],inputs,current_price_minor:8900,not_featured:true};
  const net=netPerDelivered(8900,inputs,sa,sa.defaultDeliveryRateBps);
  expect(net).toBe(1500);expect(net).toBeLessThan(floorMinor(sa));expect(net).toBeGreaterThanOrEqual(floorMinor(sa,"flexible"));
  expect(reprice({...args,level:"flexible"}).action).toBe("keep");
  // At the normal level the same price moves up to the lowest one that earns US$5, or is hidden when Taager's maximum forbids that.
  expect(reprice(args)).toMatchObject({action:"change",forced:true});expect(reprice({...args,level:"normal"}).new_price_minor!).toBeGreaterThan(8900);
  expect(reprice({...args,inputs:{...inputs,max_minor:8900}}).action).toBe("pause");
  expect(reprice({...args,inputs:{...inputs,max_minor:8900},level:"flexible"}).action).toBe("keep");
  // An ordinary (featured) product: paused under its level's floor, with the level named.
  const featured={m:sa,competitors:[],inputs,current_price_minor:8900};
  expect(reprice(featured)).toMatchObject({action:"pause"});expect(reprice(featured).reason).toMatch(/under the US\$5 floor/);
  expect(reprice({...featured,level:"flexible"}).action).not.toBe("pause");
  expect(lowestEarning({cost_minor:7400,floor_minor:8900,m:sa,level:"flexible"})).toBe(8900);
  expect(lowestEarning({cost_minor:7400,floor_minor:8900,m:sa})!).toBeGreaterThan(8900);
 });
});

describe("which products the night prices at the flexible level",()=>{
 it("only to stay listed, or to come closer to a known shop price",()=>{
  // Hidden at the normal level, on sale at the flexible one.
  expect(flexibleReason(C("a",{normal:{action:"pause",price_minor:null},market_door_minor:null}))).toBe("listed_only_at_flexible");
  // 109 + 28 at the door against a shop at 130; the flexible level's 99 is closer.
  expect(flexibleReason(C("b"))).toBe("closer_to_market");
  // No shop price known, or we are not dearer than it, or the flexible price is no lower: the normal level stays.
  expect(flexibleReason(C("c",{market_door_minor:null}))).toBeNull();
  expect(flexibleReason(C("d",{market_door_minor:13700}))).toBeNull();
  expect(flexibleReason(C("e",{flexible:{action:"keep",price_minor:10900}}))).toBeNull();
  // Never a price the owner approved, and never a product the flexible level hides too.
  expect(flexibleReason(C("f",{owner_price:true}))).toBeNull();
  expect(flexibleReason(C("g",{normal:{action:"pause",price_minor:null},owner_price:true}))).toBeNull();
  expect(flexibleReason(C("h",{normal:{action:"pause",price_minor:null},flexible:{action:"pause",price_minor:null}}))).toBeNull();
 });
 it("at most 20% of the store's shown products",()=>{
  expect([0,4,5,9,10,104,1318].map(flexibleCap)).toEqual([0,0,1,1,2,20,263]);
  const many=Array.from({length:30},(_,i)=>C("p"+String(i).padStart(2,"0")));
  expect(chooseFlexible(many,100)).toHaveLength(20);expect(chooseFlexible(many,10)).toHaveLength(2);expect(chooseFlexible(many,4)).toEqual([]);
  expect(chooseFlexible([C("x",{market_door_minor:null})],100)).toEqual([]);
 });
 it("first the products that would leave the store, then the biggest move towards the market, the same every night",()=>{
  const cases=[C("small",{flexible:{action:"change",price_minor:10500}}),C("big",{flexible:{action:"change",price_minor:8900}}),
   C("stay",{normal:{action:"pause",price_minor:null},market_door_minor:null}),C("tie-b"),C("tie-a"),C("none",{market_door_minor:null})];
  const all=chooseFlexible(cases,100);
  expect(all).toEqual([{id:"stay",reason:"listed_only_at_flexible"},{id:"big",reason:"closer_to_market"},{id:"tie-a",reason:"closer_to_market"},{id:"tie-b",reason:"closer_to_market"},{id:"small",reason:"closer_to_market"}]);
  expect(chooseFlexible(cases,10).map(c=>c.id)).toEqual(["stay","big"]);
  expect(chooseFlexible([...cases].reverse(),100)).toEqual(all);
 });
 it("reads the saved mark",()=>{
  expect(savedLevel({profit_level:{level:"flexible",reason:"closer_to_market"}})).toBe("flexible");
  for(const p of [null,undefined,{},{profit_level:null},{profit_level:"flexible"},{profit_level:{level:"normal"}}])expect(savedLevel(p as never)).toBe("normal");
 });
});
