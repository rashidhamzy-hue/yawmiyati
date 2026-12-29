import {describe,expect,it} from "vitest";
import {render} from "@testing-library/react";
import {BuyBox,doorTotal} from "@/components/store/BuyBox";
import {deliveryFee} from "@/lib/store/delivery-fees";
import {FREE_DELIVERY_FROM} from "../../supabase/functions/_shared/pricing/offer-rules";

const target={listing_id:"00000000-0000-4000-8000-000000000001",slug:"oil",title:"زيت",image:null,price_minor:"10900"};

describe("what the order costs at the door is stated before ordering (25 Dec 2026)",()=>{
 it("adds the store's own delivery fee to the chosen total in every store, Egypt too",()=>{
  for(const market of ["sa","ae","om","eg","iq"] as const)expect(doorTotal(market,10900n,null)).toEqual({fee:BigInt(deliveryFee(market)),total:10900n+BigInt(deliveryFee(market))});
  expect(doorTotal("eg",10900n,null).fee).toBe(10500n);
 });
 it("from the store's amount up the fee is zero, not one unit earlier; a cart that already reaches it counts",()=>{
  for(const market of ["sa","ae","om","eg","iq"] as const){const from=BigInt(FREE_DELIVERY_FROM[market]);
   expect(doorTotal(market,from,Number(from))).toEqual({fee:0n,total:from});
   expect(doorTotal(market,from-1n,Number(from)).fee).toBe(BigInt(deliveryFee(market)));}
  expect(doorTotal("sa",10900n,31900,true)).toEqual({fee:0n,total:10900n});
 });
 it("the buy box shows the fee and the total, and the bar is in the first HTML",()=>{
  const {container}=render(<BuyBox market="sa" target={target} offers={[]}/>);
  // The fee stands in the line under the price; the box carries it for the checks and says the total.
  expect(container.querySelector("[data-door-fee]")?.getAttribute("data-door-fee")).toBe("2800");
  expect(container.querySelector("[data-door-sum]")?.textContent).toContain("137");
  expect(container.querySelector("[data-buy-bar]")?.getAttribute("aria-hidden")).toBe("false");
 });
 it("when the cart with this choice earns free delivery, the box agrees with the bar",()=>{
  const {container}=render(<BuyBox market="sa" target={target} offers={[]} deliveryFree/>);
  expect(container.querySelector("[data-door-fee]")?.getAttribute("data-door-fee")).toBe("0");
  expect(container.querySelector("[data-door-sum]")?.textContent).toContain("109");
 });
});
