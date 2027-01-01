import {describe,expect,it} from "vitest";
import type {PublicListing} from "@/lib/store/public-catalog";
import {SECTION_SORTS,listSortOf,onOffer,sectionSortOf,sortSection,supplierNumber} from "@/lib/store/section-browse";
import {LIST_SORTS,storeOrder} from "@/lib/store/store-order";

const row=(slug:string,price:number,extra:Partial<PublicListing>={}):PublicListing=>({listing_id:slug,slug,title:slug,price_minor:String(price),currency:"SAR",...extra});
const rows=[
 row("kettle-100",9900),
 row("mixer-300",19900,{offer:true}),
 row("pan-200",4900,{sale:{ends_at:"2099-01-01T00:00:00Z",list_price_minor:"5900"}}),
 row("grater-250",4900,{}),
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
 it("offers first: lower price now, quantity deal, the rest",()=>{
  expect(slugs(sortSection(rows,"offers"))).toEqual(["pan-200","mixer-300","kettle-100","grater-250","cup-50","no-number"]);
 });
 it("on offer means every card that carries an offer label: a lower price now or a quantity price, and nothing else",()=>{
  expect(slugs(rows.filter(onOffer))).toEqual(["mixer-300","pan-200"]);
  expect(onOffer(row("plain-1",100))).toBe(false);expect(onOffer(row("new-1",100,{is_new:true}))).toBe(false);expect(onOffer(row("flag-off-1",100,{offer:false}))).toBe(false);
 });
 it("the four orders the shopper chooses between each name one of the section's own, and come back the same",()=>{
  expect(LIST_SORTS.map(sectionSortOf)).toEqual(["featured","newest","low","high"]);
  for(const s of LIST_SORTS)expect(listSortOf(sectionSortOf(s))).toBe(s);
  // «العروض أولًا» is still read in an old address; the picker shows it as the default order.
  expect(listSortOf("offers")).toBe("best");
 });
 it("the store's order: never-featured products last, then the store's rank, unranked after, ties as they came",()=>{
  const list=[row("d-4",1),row("c-3",1,{rank:2}),row("h-8",1,{rank:1,not_featured:true}),row("b-2",1,{rank:1}),row("a-1",1),row("e-5",1,{rank:2})];
  expect(slugs(storeOrder(list))).toEqual(["b-2","c-3","e-5","d-4","a-1","h-8"]);
  expect(slugs(list)).toEqual(["d-4","c-3","h-8","b-2","a-1","e-5"]);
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
