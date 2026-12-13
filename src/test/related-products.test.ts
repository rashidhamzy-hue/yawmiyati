import {describe,expect,it} from "vitest";
import catalogue from "./fixtures/search-catalogue-sa.json";
import {relatedProducts} from "@/lib/store/recommendations";
import {subSectionOf} from "@/lib/store/sub-sections";
import {searchText} from "@/lib/store/smart-search";
import type {PublicListing} from "@/lib/store/public-catalog";

const listings=(catalogue as [string,string][]).map(([title,category],i)=>({listing_id:`l${i}`,slug:`s${i}`,title,price_minor:"100",currency:"SAR",approved_category_slugs:category?[category]:[],rank:i+1})) as unknown as PublicListing[];
const shelf=(start:string)=>{const p=listings.find(l=>l.title.startsWith(start));if(!p)throw Error("not in the test catalogue: "+start);return relatedProducts(p,listings,6).map(l=>searchText(l.title));};
// Hand-judged on 10 Dec 2026: the product, and what every "similar" pick must be.
const JUDGED:readonly (readonly [string,string])[]=[
 ["كرسي طعام","كرسي|مقعد|اريك"],["مروحة","مروح"],["قلاية هوائية","قلاي|قدر|طنجر|صانع|فرن|مقلا|طباخ|شواي|صاج|موقد|جهاز|ماكين|ال[هة]"],
 ["جهاز تدليك الرقبة","تدليك|مساج|مدلك"],["ممسحة","ممسح"],["سكوتر","سكوتر|دراج|عرب|سيار|شاحن|قطار"],
 ["ماكينة حلاقة","حلاق|تشذيب|ازال|شمع|اظافر|موس|نتف"],["ساعة حائط","ساع|مصباح|اباجور|فانوس|اضاء|ديكور|الواح|طاول|عمود|مكتب|سجاد|كشاف|نبات|زراع|مرا|ورق"],
 ["ميزان مطبخ","ميزان|ادا[هة]|قطاع|خرام|مفرم|مقشر|مبشر|محضر|هراس|مقص|لوح|مطحن|ملاقط|ملقاط|مكبس|مقوار"],
];
describe("similar products on the real Saudi catalogue",()=>{
 it("every pick is in the product's own section, and never the product itself",()=>{
  for(const p of listings){const cat=p.approved_category_slugs?.[0];for(const r of relatedProducts(p,listings,8)){expect(r.approved_category_slugs?.[0],p.title+" → "+r.title).toBe(cat);expect(r.listing_id).not.toBe(p.listing_id);}}
 });
 it("hand-judged shelves hold only products for the same use",()=>{
  for(const [start,ok] of JUDGED){const picks=shelf(start);expect(picks.length,start).toBeGreaterThanOrEqual(2);for(const t of picks)expect(t,start+" → "+t).toMatch(new RegExp(ok));}
 });
 it("shows nothing rather than unrelated products (the review found a power socket beside chairs)",()=>{
  expect(shelf("مشترك كهرباء")).toEqual([]);expect(shelf("شواية فحم")).toEqual([]);
  // 13 Dec 2026: a perfume used to sit beside a towel warmer («جهاز تسخين المناشف», the same "body" sub-section by a
  // guess). With one other perfume in the store there is no shelf: one product is not a shelf.
  expect(shelf("عطر بيري")).toEqual([]);
  const none={...listings[0]!,listing_id:"x",slug:"x",approved_category_slugs:[]} as PublicListing;
  expect(relatedProducts(none,listings)).toEqual([]);
 });
 it("nearly every product has a shelf and nearly every title has a sub-section",()=>{
  const withShelf=listings.filter(p=>relatedProducts(p,listings).length>0).length,read=listings.filter(p=>subSectionOf(p.title,p.approved_category_slugs?.[0])).length;
  // Measured 10 Dec 2026: 513 of 520 with a shelf, 510 of 520 with a sub-section.
  expect(withShelf/listings.length).toBeGreaterThan(0.95);expect(read/listings.length).toBeGreaterThan(0.95);
 });
});
