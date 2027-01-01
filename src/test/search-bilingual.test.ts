import {describe,expect,it} from "vitest";
import {smartCatalogSearch} from "@/lib/store/smart-search";
import {filterApprovedListings} from "@/lib/store/approved-product-experience";
import type {PublicListing} from "@/lib/store/public-catalog";

const row=(slug:string,title:string,price:number,rank?:number):PublicListing=>({listing_id:slug,slug,title,price_minor:String(price),currency:"SAR",...(rank!==undefined?{popularity_rank:rank}:{})} as unknown as PublicListing);
const rows=[row("bean","كرسي بين باج كبير مع بف صغير",74900,2),row("kids","كرسي للأطفال قابل للطي",9900,1),row("sh","شامبو بالأعشاب لفروة الرأس",4900),
 row("vac","مكنسة كهربائية لاسلكية",29900),row("mass","جهاز مساج للرقبة والكتفين",15900),row("lamp","إضاءة ليلية بشكل قمر",5900),row("bl","خلاط محمول بالشحن",8900)];
const titles=(q:string)=>filterApprovedListings(rows,"sa",{query:q}).products.map(p=>p.slug);

describe("search: English words, synonyms and Arabic prefixes",()=>{
 it("English words find the Arabic products (8 Dec: 'chair' found nothing)",()=>{
  expect(titles("chair")).toEqual(expect.arrayContaining(["bean","kids"]));
  expect(titles("chairs")).toHaveLength(2);
  expect(titles("shampoo")).toEqual(["sh"]);
  expect(titles("vacuum")).toEqual(["vac"]);
  expect(titles("blender")).toEqual(["bl"]);
  expect(titles("massage")).toEqual(["mass"]);
  expect(titles("lamp")).toEqual(["lamp"]);
 });
 it("Arabic synonyms and spelling variants",()=>{
  expect(titles("تدليك")).toEqual(["mass"]);
  expect(titles("مكنسه")).toEqual(["vac"]);
  expect(titles("مقعد")).toEqual(expect.arrayContaining(["bean","kids"]));
 });
 it("never returns unrelated products to avoid an empty page",()=>{
  expect(titles("laptop")).toEqual([]);
  expect(titles("ثلاجة")).toEqual([]);
 });
 it("price filters still apply to search results",()=>{
  expect(filterApprovedListings(rows,"sa",{query:"chair",maxPriceMinor:10000}).products.map(p=>p.slug)).toEqual(["kids"]);
 });
 it("the box's ranking puts the closer title first",()=>{
  expect(smartCatalogSearch("كرسي اطفال",rows,10)[0]!.slug).toBe("kids");
 });
});

import {perPiece} from "../../supabase/functions/_shared/pricing/per-piece";
const unitEach=(total:bigint,quantity:number)=>perPiece(total,quantity,"sa").minor,unitEachExact=(total:bigint,quantity:number)=>perPiece(total,quantity,"sa").exact;
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
describe("honest copy (8 Dec 2026)",()=>{
 it("a deal's per-piece figure is exact only when the total splits into money that exists",()=>{
  expect(unitEach(135900n,2)).toBe(67950n);expect(unitEachExact(135900n,2)).toBe(true);expect(unitEach(10000n,3)).toBe(3350n);expect(unitEachExact(10000n,3)).toBe(false);
  expect(unitEachExact(136000n,2)).toBe(true);expect(unitEachExact(30000n,3)).toBe(true);
 });
 it("no store promises order tracking; Egypt's order form states the parcel rule",()=>{
  for(const m of ["sa","ae","om","eg","iq"] as const){expect(customerServiceCopy[m].tracking).not.toMatch(/تظهر حالة الطلب/);}
  expect(customerServiceCopy.eg.orderNote).toContain("لا يمكن فتح الطرد قبل الدفع");
  expect(customerServiceCopy.sa.orderNote).toBe("");
 });
});
