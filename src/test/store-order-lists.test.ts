import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {parsePublicListings,PUBLIC_CATEGORY_SLUGS,type PublicListing} from "@/lib/store/public-catalog";
import {FIRST_SCREEN,MAX_SAME_SECTION,MAX_SAME_USE,MIN_OFFERS,MAX_SPREAD_USE,SPREAD,sectionOrder,storeOrder} from "@/lib/store/store-order";
import {computeView,curatedOf,homeView,offersView,searchView,sectionView} from "@/lib/store/catalog-views";
import {homeShelfPlan} from "@/lib/store/home-shelves";
import {isOpenedCategory,isPlainThing} from "@/lib/store/opened-categories";
import {seasonKinds} from "@/lib/store/season";
import {sameness} from "@/lib/store/recommendations";
import {headWord,subSectionOf} from "@/lib/store/sub-sections";
import {listedSections,sectionCounts} from "@/lib/store/sections";
import type {MarketCode} from "@/lib/store/markets";

/** The five stores' real titles, prices and sections; which products greet a visitor is made up here (the scores of the pictures stand in the database). */
const STORES:MarketCode[]=["sa","ae","om","eg","iq"],NOW=Date.parse("2027-01-05T09:00:00Z");
const hash=(s:string)=>{let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h;};
const load=(m:MarketCode):PublicListing[]=>{
 const raw=(JSON.parse(readFileSync(`scripts/local-shop/fixtures/public_catalog.${m}.0.json`,"utf8")) as Record<string,unknown>[]).map(r=>{const h=hash(String(r["slug"]));return {...r,...(h%5<3&&!r["not_featured"]?{lead:h%7<2?"scene":"white"}:{})};});
 const out:PublicListing[]=[];for(let i=0;i<raw.length;i+=100)out.push(...parsePublicListings(raw.slice(i,i+100),m,NOW));return out;
};
const label=(r:PublicListing)=>!!r.sale||!!r.offer||r.kind==="bundle";
const use=(r:PublicListing,section?:string)=>{const c=section??r.approved_category_slugs?.[0]??"";return c+"/"+((c&&subSectionOf(r.title,c))||headWord(r.title));};
const most=(list:readonly string[])=>Math.max(0,...Object.values(list.reduce<Record<string,number>>((n,x)=>({...n,[x]:(n[x]??0)+1}),{})));
const alike=(list:readonly PublicListing[])=>list.some((a,i)=>list.slice(i+1).some(b=>sameness(a.title,b.title)>=0.5));

describe.each(STORES)("the first screen of every list in %s",m=>{
 const rows=load(m),home=curatedOf(rows,m,NOW);
 /** The marked products a list may put in front: what its first screen can be made of. */
 const able=(list:readonly PublicListing[],section?:string)=>list.filter(r=>r.lead&&!seasonKinds(r.title).includes("ramadan")&&(section||(!isOpenedCategory(r)&&!isPlainThing(r))));
 const check=(list:readonly PublicListing[],from:readonly PublicListing[],section?:string)=>{
  const good=able(from,section),first=list.slice(0,FIRST_SCREEN).filter(r=>r.lead&&good.includes(r));
  // Two look-alikes only where the list has nothing else left to show.
  const different=list.filter((r,i)=>!r.not_featured&&!list.slice(0,i).some(x=>sameness(x.title,r.title)>=0.5)).length;
  if(different>=FIRST_SCREEN+2)expect(alike(first)).toBe(false);
  // Enough different things to choose from: the full rule. Otherwise what there is, and never a product that is not promoted before one that is.
  if(new Set(good.map(r=>use(r,section))).size>=FIRST_SCREEN){
   expect(first).toHaveLength(Math.min(FIRST_SCREEN,list.length));expect(most(first.map(r=>use(r,section)))).toBeLessThanOrEqual(MAX_SAME_USE);
   expect(first.filter(label).length).toBeGreaterThanOrEqual(Math.min(MIN_OFFERS,good.filter(label).length)-1);
  }
  const held=list.findIndex(r=>r.not_featured);if(held>=0)expect(list.slice(held).every(r=>r.not_featured)).toBe(true);
 };
 it("the home page: every rule, and nothing plain, opened or unpromoted anywhere on it",()=>{
  check(home,rows);expect(home.some(r=>r.not_featured||isOpenedCategory(r)||isPlainThing(r))).toBe(false);
  const first=home.slice(0,FIRST_SCREEN);
  if(new Set(able(rows).map(r=>r.approved_category_slugs?.[0])).size>=5)expect(most(first.map(r=>r.approved_category_slugs?.[0]??""))).toBeLessThanOrEqual(MAX_SAME_SECTION);
  // Low and high prices in the same screen.
  const prices=first.map(r=>Number(r.price_minor));expect(Math.max(...prices)).toBeGreaterThan(Math.min(...prices)*1.3);
 });
 it("all products, the offers and every section",()=>{
  check(storeOrder(rows,{now:NOW}),rows);
  const offers=rows.filter(label);check(storeOrder(offers,{now:NOW}),offers);
  for(const s of PUBLIC_CATEGORY_SLUGS){const mine=rows.filter(r=>r.approved_category_slugs?.includes(s));if(mine.length)check(sectionOrder(rows,s,NOW),mine,s);}
 });
 it("places 13 to 48: no screen of twelve is full of one kind of thing, in all products and in every section",()=>{
  const screens=(list:readonly PublicListing[],section?:string)=>{
   const free=list.filter(r=>!r.not_featured),kinds=new Set(free.map(r=>use(r,section))).size;
   for(const at of [12,24,36]){const part=free.slice(at,at+12);if(part.length<12||kinds<40)continue;
    expect([section??"all",at,most(part.map(r=>use(r,section)))<=MAX_SAME_USE,alike(part)]).toEqual([section??"all",at,true,false]);}
   if(kinds>=60)expect(most(free.slice(0,SPREAD).map(r=>use(r,section)))).toBeLessThanOrEqual(MAX_SPREAD_USE);
   expect(new Set(list.map(r=>r.listing_id)).size).toBe(list.length);
  };
  screens(storeOrder(rows,{now:NOW}));expect(storeOrder(rows,{now:NOW})).toHaveLength(rows.length);for(const s of PUBLIC_CATEGORY_SLUGS)screens(sectionOrder(rows,s,NOW),s);
 });
 it("the shelves of the home page hold no two look-alikes, and the browser works out the same ones from what it was sent",()=>{
  const sections=listedSections(m,sectionCounts(rows)).map(c=>({slug:c.slug,name:c.name}));
  const here=homeShelfPlan(home,sections,8),there=homeShelfPlan(homeView(rows,m,NOW).rows,sections,8);
  const ids=(p:ReturnType<typeof homeShelfPlan>)=>[p.moving,p.fresh,...p.sectionShelves.map(s=>s.items),p.more].map(l=>l.map(r=>r.listing_id));
  expect(ids(there)).toEqual(ids(here));
  for(const shelf of [here.moving,here.fresh,...here.sectionShelves.map(s=>s.items)])expect(alike(shelf)).toBe(false);
 });
 it("the pages ask for the same order as the lists themselves",()=>{
  const all=searchView(rows,m,{size:FIRST_SCREEN}).products.map(r=>r.listing_id),order=storeOrder(rows).map(r=>r.listing_id);
  expect(all).toEqual(order.slice(0,all.length));
  const slug=listedSections(m,sectionCounts(rows))[0]!.slug,shown=sectionView(rows,{slug}).rows.map(r=>r.listing_id);
  expect(shown.length).toBeGreaterThan(2);expect(all.length).toBe(FIRST_SCREEN);
  expect(shown).toEqual(sectionOrder(rows,slug).slice(0,shown.length).map(r=>r.listing_id));
  expect(searchView(rows,m,{q:"زززز قققق"}).mayLike.map(r=>r.listing_id)).toEqual(curatedOf(rows,m).slice(0,4).map(r=>r.listing_id));
  const deals=offersView(rows,[]).rows.filter(r=>r.offer&&r.kind!=="bundle"&&!r.not_featured).length;expect(deals).toBe(Math.min(12,rows.filter(r=>r.offer&&r.kind!=="bundle"&&!r.not_featured).length));expect(computeView("home",rows,m,{},[]).rows.length).toBeGreaterThan(0);
 });
 it("is quick: every list of a store in a fraction of a second",()=>{
  const t=performance.now();storeOrder(rows,{now:NOW});for(const s of PUBLIC_CATEGORY_SLUGS)sectionOrder(rows,s,NOW);expect(performance.now()-t).toBeLessThan(400);
 });
});
describe("the rules one by one",()=>{
 const row=(i:number,title:string,x:Partial<PublicListing>={}):PublicListing=>({listing_id:"id"+i,slug:"p"+i,title,price_minor:String(5000+i*1000),currency:"SAR",approved_category_slugs:["home"],rank:i,lead:"white",...x} as PublicListing);
 const things=["مصباح","وسادة","ستارة","ساعة","مرآة","سجادة","رف","سلة","مقلاة","خلاط","غلاية","ميزان","دمية","مكعبات","كرة","حقيبة"];
 const rows=things.map((t,i)=>row(i+1,t+" "+"ابجدهوزح"[i%8]+i,{approved_category_slugs:[["home","kitchen","kids","organize","wellness"][i%5]! as "home"]}));
 it("without a mark the rank alone decides, and the owner's choice stands before everything",()=>{
  const bare=rows.map(({lead:_,...r})=>r as PublicListing);expect(storeOrder([...bare].reverse()).map(r=>r.rank)).toEqual(bare.map(r=>r.rank));
  const mine=rows.map(r=>r.rank===14?{...r,lead:"first" as const,rank:1}:r);expect(storeOrder(mine)[0]!.slug).toBe("p14");
 });
 it("Ramadan leads from 21 days before, and waits before that",()=>{
  const list=[...rows,row(40,"فانوس رمضان للزينة")];
  expect(storeOrder(list,{now:Date.parse("2027-01-10T09:00:00Z")}).slice(0,12).some(r=>r.title.includes("رمضان"))).toBe(false);
  expect(storeOrder(list,{now:Date.parse("2027-01-20T09:00:00Z")})[0]!.title).toContain("رمضان");
 });
 it("plain useful things: never on the first screen of the store, read from the first words only",()=>{
  for(const t of ["خزان مياه قابل للطي 20 لتر","أداة تسليك البالوعات","مصيدة حشرات كهربائية","منظف الأذن بكاميرا","بخاخ ملمّع الأخشاب"])expect(isPlainThing({title:t}),t).toBe(true);
  for(const t of ["حوض استحمام قابل للنفخ مع مضخة","خلاط عصير محمول","موزع عصائر زجاجي أنيق للضيافة بحنفية"])expect(isPlainThing({title:t}),t).toBe(false);
  expect(isPlainThing({title:"مثقاب",approved_category_slugs:["tools"]})).toBe(true);
  expect(storeOrder([row(0,"خزان مياه 20 لتر"),...rows]).slice(0,12).some(isPlainThing)).toBe(false);
  expect(sectionOrder([row(1,"مفك كهربائي",{approved_category_slugs:["tools"]}),row(2,"شريط لاصق قوي",{approved_category_slugs:["tools"]})],"tools")).toHaveLength(2);
 });
});
