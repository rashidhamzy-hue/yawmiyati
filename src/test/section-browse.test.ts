import {describe,expect,it} from "vitest";
import type {PublicListing} from "@/lib/store/public-catalog";
import {SECTION_SORTS,onOffer,sortSection,supplierNumber} from "@/lib/store/section-browse";

const row=(slug:string,price:number,extra:Partial<PublicListing>={}):PublicListing=>({listing_id:slug,slug,title:slug,price_minor:String(price),currency:"SAR",...extra});
const rows=[
 row("kettle-100",9900),
 row("mixer-300",19900,{offer:true}),
 row("pan-200",4900,{sale:{ends_at:"2099-01-01T00:00:00Z",list_price_minor:"5900"}}),
 row("grater-250",4900,{delivery_included:true}),
 row("cup-50",2900,{is_new:true}),
 row("no-number",9900),
];
const slugs=(r:readonly PublicListing[])=>r.map(x=>x.slug);

describe("section page: sort and the on-offer filter",()=>{
 it("featured keeps the store's own order",()=>{expect(slugs(sortSection(rows,"featured"))).toEqual(slugs(rows));});
 it("price low to high and high to low, ties in the store's order",()=>{
  expect(slugs(sortSection(rows,"low"))).toEqual(["cup-50","pan-200","grater-250","kettle-100","no-number","mixer-300"]);
  expect(slugs(sortSection(rows,"high"))).toEqual(["mixer-300","kettle-100","no-number","pan-200","grater-250","cup-50"]);
 });
 it("newest: the new mark first, then later supplier numbers",()=>{
  expect(slugs(sortSection(rows,"newest"))).toEqual(["cup-50","mixer-300","grater-250","pan-200","kettle-100","no-number"]);
  expect(supplierNumber("drain-clog-remover-granules-220g-21699")).toBe(21699);
  expect(supplierNumber("no-number")).toBe(0);
 });
 it("offers first: lower price now, delivery inside the price, quantity deal, the rest",()=>{
  expect(slugs(sortSection(rows,"offers"))).toEqual(["pan-200","grater-250","mixer-300","kettle-100","cup-50","no-number"]);
 });
 it("on offer means a lower price now or delivery inside the price, not a quantity deal",()=>{
  expect(slugs(rows.filter(onOffer))).toEqual(["pan-200","grater-250"]);
 });
 it("never loses or repeats a product, and never changes the list it was given",()=>{
  const before=slugs(rows);
  for(const sort of SECTION_SORTS)expect(slugs(sortSection(rows,sort)).sort()).toEqual([...before].sort());
  expect(slugs(rows)).toEqual(before);
 });
});

import {sectionPageNumber} from "@/lib/store/section-browse";
describe("section page addresses (?page=N)",()=>{
 it("a whole number from 2 up names a later page; anything else is the first page",()=>{
  expect(sectionPageNumber("2")).toBe(2);expect(sectionPageNumber(3)).toBe(3);
  for(const bad of [undefined,null,"","1","0","-2","2.5","abc","99999",{},1.5])expect(sectionPageNumber(bad)).toBe(1);
 });
});
