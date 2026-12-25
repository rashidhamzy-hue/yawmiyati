import {describe,expect,it} from "vitest";
import {render} from "@testing-library/react";
import {BuyBox,doorTotal} from "@/components/store/BuyBox";
import {flatDeliveryFee} from "@/lib/store/delivery-fees";

const target={listing_id:"00000000-0000-4000-8000-000000000001",slug:"oil",title:"زيت",image:null,price_minor:"10900"};

describe("what she pays at the door is stated before she orders (25 Dec 2026)",()=>{
 it("adds the store's own delivery fee to the chosen total in the four flat-fee stores",()=>{
  for(const market of ["sa","ae","om","iq"] as const){
   const d=doorTotal(market,10900n,false);
   expect(d.fee).toBe(BigInt(flatDeliveryFee[market]));
   expect(d.total).toBe(10900n+BigInt(flatDeliveryFee[market]));
  }
 });
 it("Egypt states the lowest governorate fee and no total (the fee is known only once she picks a governorate)",()=>{
  expect(doorTotal("eg",10900n,false)).toEqual({fee:null,from:9500n,total:null});
 });
 it("free delivery: the fee is zero and the total is the price",()=>{
  expect(doorTotal("sa",10900n,true)).toEqual({fee:0n,from:null,total:10900n});
  expect(doorTotal("eg",10900n,true)).toEqual({fee:0n,from:null,total:10900n});
 });
 it("the buy box shows the fee and the total, and the bar is in the first HTML",()=>{
  const {container}=render(<BuyBox market="sa" target={target} offers={[]}/>);
  expect(container.querySelector("[data-door-fee]")?.textContent).toContain("28");
  expect(container.querySelector("[data-door-sum]")?.textContent).toContain("137");
  expect(container.querySelector("[data-buy-bar]")?.getAttribute("aria-hidden")).toBe("false");
 });
 it("a product whose price includes delivery shows no fee box (its own note says so)",()=>{
  const {container}=render(<BuyBox market="sa" target={target} offers={[]} deliveryIncluded/>);
  expect(container.querySelector("[data-door-total]")).toBeNull();
 });
 it("when her cart with this choice earns free delivery, the box agrees with the bar",()=>{
  const {container}=render(<BuyBox market="sa" target={target} offers={[]} deliveryFree/>);
  expect(container.querySelector("[data-door-fee]")?.textContent).toBe("مجاني");
  expect(container.querySelector("[data-door-sum]")?.textContent).toContain("109");
 });
});
