import {describe,expect,it} from "vitest";
import {PRICE_PROMISE,clipName,productDescriptionFor,productTitleFor,setDescriptionFor,setNameFor} from "@/lib/seo/page-words";
import {setHead} from "@/lib/seo/route-head";
import {sectionHead} from "@/lib/seo/section-head";
import {productsAlone,sectionPageSeed} from "@/lib/store/section-browse";
import {metaCopy} from "@/lib/store/meta-copy";
import {pageCopy} from "@/lib/store/page-copy";
import {infoPageMetadata,categoryPageMetadata} from "@/lib/store/store-page-metadata";
import {MARKET_CODES,SHARED_INFO_TOPICS} from "@/lib/seo/site";
import {SEO_EDITORIAL_SLUGS} from "@/lib/store/seo-planning";
import type {MarketCode} from "@/lib/store/markets";
import type {PublicListing} from "@/lib/store/public-catalog";
import type {PageSeed} from "@/lib/store/page-seed";

const row=(id:string,title:string,section:string)=>({listing_id:id,slug:id,title,price_minor:"1000",currency:"SAR",image:"11111111-2222-3333-4444-555555555555.jpg",approved_category_slugs:[section]}) as unknown as PublicListing;
describe("the words of a search result",()=>{
 it("the product first, the store and country once, whatever the stored text ends with",()=>{
  for(const stored of ["ماكينة قهوة عربية كهربائية","ماكينة قهوة عربية كهربائية | سوق هنا","ماكينة قهوة عربية كهربائية | سوق هنا السعودية","ماكينة قهوة عربية كهربائية في السعودية"])
   expect(productTitleFor("sa",stored,"اسم آخر للمنتج")).toBe("ماكينة قهوة عربية كهربائية | سوق هنا السعودية");
  expect(productTitleFor("eg",null,"مكنسة كهربائية")).toBe("مكنسة كهربائية | سوق هنا مصر");
  expect(productTitleFor("sa","كلمة ".repeat(60),"س").length).toBeLessThanOrEqual(90);
 });
 it("a stored price promise is not shown: the product's name takes its place; a figure of the product stays",()=>{
  expect(productTitleFor("sa","أرخص ماكينة قهوة","ماكينة قهوة")).toBe("ماكينة قهوة | سوق هنا السعودية");
  expect(productDescriptionFor("sa","خصم 30% على ماكينة القهوة لفترة محدودة من الآن","ماكينة قهوة")).toBe("ماكينة قهوة. الدفع نقدًا عند الاستلام في السعودية.");
  expect(PRICE_PROMISE.test("مفرش قطن 100% بمقاس 200 سم")).toBe(false);
 });
 it("a set is named from its pieces' whole names, and never ends on a loose word",()=>{
  expect(clipName("سجادة لعب للأطفال 5 في 1 ببيانو وبروجكتور",26)).toBe("سجادة لعب للأطفال");
  const a="محول كهرباء للسيارة 300 واط بأربعة منافذ USB وشاشة رقمية",b="محول كهرباء للسيارة 300 واط بمخرجين 220 فولت ومنافذ شحن",c="حامل هاتف مغناطيسي مع شحن لاسلكي للسيارة والمكتب",set={title:"محول كهرباء للسيارة 300 واط + حامل هاتف مغناطيسي مع شحن"};
  const x=setNameFor("sa",set,[a,c]),y=setNameFor("sa",set,[b,c]);
  expect(x).not.toBe(y);for(const n of [x,y]){expect(n.length).toBeLessThanOrEqual(68);expect(n).toContain(" + ");expect(n).not.toMatch(/(?:مع|في|على|من)(?: \+|$)/);}
  expect(setNameFor("sa",{title:"روتين العناية بالشعر"},["أ","ب"])).toBe("روتين العناية بالشعر: منتجان");
  expect(setDescriptionFor("sa",{title:"س",tagline:null},["خلاط","ميزان"])).toContain("«خلاط» و«ميزان»");
 });
 it("a set's head: its own canonical, title, description and first picture; an unknown slug has no canonical",()=>{
  const seed={rows:[row("l1","خلاط يدوي","kitchen"),row("l2","ميزان مطبخ","kitchen")],offers:{bundles:[{id:"b",slug:"two-1",title:"خلاط + ميزان",tagline:null,price_minor:5000,items:[{listing_id:"l1",quantity:1},{listing_id:"l2",quantity:1}]}]}} as unknown as PageSeed;
  const h=setHead("ae","two-1",seed);
  expect(h.links).toEqual([{rel:"canonical",href:"https://yawmiyati.shop/ae/set/two-1"}]);
  expect(h.meta).toContainEqual({title:"خلاط يدوي + ميزان مطبخ | سوق هنا الإمارات"});
  expect(h.meta.find(m=>"property" in m&&m.property==="og:image")).toMatchObject({content:expect.stringContaining("/media/p/11111111")});
  expect(setHead("ae","../x",null).links).toEqual([]);
 });
});
describe("no two pages of a store share a title or a description, and none promises a price",()=>{
 it.each(MARKET_CODES)("%s",m=>{
  const c=metaCopy(m),pages=[{title:c.homeTitle,description:c.homeDescription},{title:c.offersTitle,description:c.offersDescription},{title:c.todayOffersTitle,description:c.todayOffersDescription},
   ...SHARED_INFO_TOPICS.map(t=>infoPageMetadata(m,t)),...SEO_EDITORIAL_SLUGS.flatMap(s=>[categoryPageMetadata(m,s),categoryPageMetadata(m,s,2)])];
  for(const k of ["title","description"] as const)expect(new Set(pages.map(p=>p[k])).size).toBe(pages.length);
  for(const p of pages){expect(p.title.split("سوق هنا")).toHaveLength(2);expect(p.title.length).toBeLessThanOrEqual(90);expect(PRICE_PROMISE.test(p.title+" "+p.description),p.title).toBe(false);expect(p.description.length).toBeGreaterThan(40);}
 });
});
describe("sections lead to every product",()=>{
 it("every section has its own useful paragraph, and no two are alike",()=>{
  const g=pageCopy("sa").sectionGuide;expect(Object.keys(g).sort()).toEqual([...SEO_EDITORIAL_SLUGS].sort());
  for(const t of Object.values(g)){expect(t.length).toBeGreaterThan(110);expect(t.length).toBeLessThan(320);expect(PRICE_PROMISE.test(t)).toBe(false);}expect(new Set(Object.values(g)).size).toBe(11);
 });
 it("products of a section too small to be listed are named, the others are not",()=>{
  const rows=[row("a","أ","home"),row("b","ب","home"),row("c","ج","home"),row("d","د","grooming")];
  expect(productsAlone(rows,3)).toEqual([{slug:"d",title:"د"}]);expect(productsAlone(rows.slice(0,3),3)).toEqual([]);
 });
 it("an empty section stays out of search engines, a full one does not say so",()=>{
  const seed=(rows:PublicListing[]):PageSeed=>({market:"sa",sectionPage:sectionPageSeed(rows,"home" as never,1)}) as unknown as PageSeed;
  expect(sectionHead("sa" as MarketCode,"home",undefined,seed([])).robots).toBe("noindex,nofollow");
  expect(sectionHead("sa" as MarketCode,"home",undefined,seed([row("a","أ","home")])).robots).toBeUndefined();
 });
});
