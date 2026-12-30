import {describe,expect,it,vi} from "vitest";
import {render} from "@testing-library/react";
import {HomeShelves} from "../components/store/HomeShelves";
import {curateCatalog} from "../lib/store/curated-merchandising";
import {isOpenedCategory} from "../lib/store/opened-categories";
import {sectionPictures,storeSections} from "../lib/store/sections";
import type {PublicListing} from "../lib/store/public-catalog";
// These tests are about a section whose place for a picture is empty: its best-ranked product pictures it. (Every place is filled since 30 Dec 2026.)
vi.mock("@/lib/store/picture-places.json",()=>({default:{}}));

// Fill-week rule 3 (owner, 20 Dec 2026): power tools, car accessories, dash cams and gaming gear are sold, but never on the
// home page or in a curated shelf.
const row=(n:number,section:string,title:string):PublicListing=>({listing_id:"l"+n,slug:"p-"+n,title,image:null,currency:"SAR",price_minor:"4900",
 approved_category_slugs:[section],is_new:false,trending:false,rank:n} as unknown as PublicListing);

describe("opened categories",()=>{
 it("names a car product, a power tool, a dash cam and gaming gear, and nothing else",()=>{
  for(const [section,title] of [["car","منظم مقعد السيارة الخلفي"],["tools","دريل كهربائي لاسلكي 21 فولت"],["tools","مِثقاب كهربائي"],["home","منشار كهربائي ترددي"],
   ["appliances","كاميرا داش كام للسيارة 4K"],["home","سماعة رأس جيمنج مع ميكروفون"],["kids","ذراع تحكم لاسلكي"],["home","Gaming chair"],["home","ستاند شحن ليد تحكم PS5"]] as const)
   expect(isOpenedCategory({title,approved_category_slugs:[section]}),title).toBe(true);
  for(const [section,title] of [["kitchen","خلاط كهربائي 1.5 لتر"],["tools","طقم مفكات 32 قطعة"],["home","درج ثلاجة معلق بدون دريل"],["kitchen","جهاز لحام وإغلاق الأكياس الحراري"],
   ["kitchen","مطحنة قهوة كهربائية"],["home","كاميرا مراقبة للأطفال"]] as const)
   expect(isOpenedCategory({title,approved_category_slugs:[section]}),title).toBe(false);
 });
 const rows=[row(1,"car","منظم مقعد السيارة"),row(2,"tools","دريل كهربائي لاسلكي"),row(3,"kitchen","خلاط كهربائي"),row(4,"home","سماعة جيمنج"),
  row(5,"kitchen","قدر ضغط"),row(6,"kitchen","مقلاة هوائية"),row(7,"car","حامل جوال للسيارة"),row(8,"car","معطر سيارة"),row(9,"tools","طقم مفكات"),
  row(10,"kitchen","سكين مطبخ"),row(11,"kitchen","لوح تقطيع")];
 it("never reach the curated list",()=>{
  const out=curateCatalog(rows,["car","tools","kitchen","home"]).map(r=>r.listing_id);
  expect(out).toEqual(expect.arrayContaining(["l3","l5","l6","l9","l10","l11"]));
  for(const id of ["l1","l2","l4","l7","l8"])expect(out).not.toContain(id);
 });
 it("never reach the home shelves, even when handed to them",()=>{
  const {container}=render(<HomeShelves market="sa" rows={rows} categories={storeSections("sa").map(s=>({slug:s.slug,name:s.name}))}/>);
  const links=[...container.querySelectorAll<HTMLAnchorElement>('a[href*="/p/"]')].map(a=>a.getAttribute("href"));
  expect(links).toContain("/sa/p/p-3");
  for(const slug of ["p-1","p-2","p-4","p-7","p-8"])expect(links).not.toContain("/sa/p/"+slug);
  expect(container.querySelector('a[href="/sa/c/car"]')).toBeNull();
 });
 it("picture another section only when nothing else can",()=>{
  const id=(n:number)=>`0000000${n}-0000-4000-8000-000000000000.jpg`;
  const pics=sectionPictures([{title:"دريل كهربائي",approved_category_slugs:["tools"],image:id(1),rank:1},{title:"طقم مفكات",approved_category_slugs:["tools"],image:id(2),rank:2},
   {title:"منظم مقعد السيارة",approved_category_slugs:["car"],image:id(3),rank:3}]);
  expect(pics.tools).toBe(id(2));
  expect(pics.car).toBe(id(3));
 });
});
