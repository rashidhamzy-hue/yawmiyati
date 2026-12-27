import {readFileSync,readdirSync} from "node:fs";
import {afterEach,describe,expect,it} from "vitest";
import {cleanup,render} from "@testing-library/react";
import {ProductPageView} from "@/components/store/ReleasedProductPage";
import {StoreInfoPage} from "@/components/store/StoreInfoPage";
import {DoorFacts} from "@/components/store/PageParts";
import {parsePublicDetail,parsePublicProductPage,type PublicDetail,type PublicProductPage} from "@/lib/store/public-catalog";
import {factWords,saidBy,sayOnce} from "@/lib/store/say-once";
import type {MarketCode} from "@/lib/store/markets";

/**
 * One fact and one link, once on a page (owner, 27 Dec 2026). It fails when a page draws the same line twice, when two
 * links go to the same place or carry the same words, and when say-once.ts lets through a line another line already says.
 */
const MARKETS=["sa","ae","om","eg","iq"] as const;
/** What a shopper reads as one line. The fixed bar repeats the price and the button on purpose and is left out, as are prices alone. */
function lines(c:HTMLElement):string[]{
 const out:string[]=[];
 for(const e of c.querySelectorAll("h1,h2,h3,p,li,dt,dd,summary,label,button,a")){
  if(e.closest("[data-buy-bar],[aria-hidden=true],nav")||e.querySelector("p,li,dt,dd,summary,h2,h3,label,button,a,span span"))continue;
  for(const s of (e.textContent??"").split(/(?<=[.؟])\s+/)){const t=s.trim();if(factWords(t).words.size>=2)out.push(t);}
 }
 return out;
}
function onceOnly(c:HTMLElement,where:string){
 const all=lines(c);
 expect(all.length,where).toBeGreaterThan(0);
 const twice=all.filter((l,i)=>all.indexOf(l)!==i);
 expect(twice,where+": the same line twice").toEqual([]);
 const links=[...c.querySelectorAll("a[href]")].filter(a=>!a.closest("[data-buy-bar],nav"));
 for(const of of [links.map(a=>a.getAttribute("href")!),links.map(a=>(a.getAttribute("aria-label")??a.textContent??"").trim())])
  expect(of.filter((x,i)=>of.indexOf(x)!==i),where+": the same link twice").toEqual([]);
}
const img=(n:number)=>`${String(n).repeat(8)}-2222-3333-4444-555555555555.jpg`;
const detail=(over:Partial<PublicDetail>={}):PublicDetail=>({listing_id:"l1",slug:"knee-22976",title:"جهاز مساج الركبة اللاسلكي",price_minor:"18900",currency:"SAR",description:"وصف",...over});
/** A page written the way many were: the same facts in the benefit line, the benefits, the description, the specifications and the answers. */
const repeated:PublicProductPage={listing_id:"l1",category:"wellness",title:"جهاز مساج الركبة اللاسلكي",subtitle:"",benefit_line:"جلسة مساج دافئة للركبة دون سلك.",
 bullets:["جلسة مساج دافئة للركبة دون سلك","يتوقف تلقائيًا بعد 10 دقائق","بطارية تعمل حتى 90 دقيقة","يتوقف تلقائيًا بعد 10 دقائق","درجات تختارها من لوحة لمس","أحزمة تثبّته حول الركبة"],
 description:"جلسة مساج دافئة للركبة دون سلك. تأتي معه حقيبة صغيرة لحفظه. بطارية تعمل حتى 90 دقيقة.",in_box:["جهاز مساج الركبة اللاسلكي"],how_to_use:["ثبّته على الركبة بالأحزمة."],
 specs:[{label:"وقت الشحن",value:"3 إلى 5 ساعات"}],faq:[{q:"هل يتوقف وحده؟",a:"نعم، يتوقف تلقائيًا بعد 10 دقائق."},{q:"هل يناسب الحامل؟",a:"لا تستخدمه الحامل قبل سؤال الطبيب."}],
 seo:{title:"",description:""},images:[{id:img(1),alt:""}],videos:[],quantity_offers:[],bundle:[],colours:[],sale:null};
const cases:Record<string,[Partial<PublicProductPage>,Partial<PublicDetail>?]>={
 "one picture":[{}],
 "a video":[{images:[{id:img(1),alt:""},{id:img(2),alt:""}],videos:["aaaaaaaa-1111-2222-3333-444444444444.mp4"]}],
 "a set":[{bundle:[{name:"رف للأطباق",what:"رف من طابقين",quantity:1,image:img(3)},{name:"أطباق ستانلس",what:"أطباق خفيفة",quantity:1,image:img(4)}] as never}],
 "colours":[{colours:[{slug:"knee-22976",colour:"black",current:true},{slug:"knee-22977",colour:"white",current:false}] as never}],
 "a quantity price":[{quantity_offers:[{quantity:2,price_minor:35000},{quantity:3,price_minor:50000}]}],
 "a very long title":[{title:"جهاز مساج الركبة اللاسلكي بالتدفئة والاهتزاز ولوحة لمس وأحزمة قابلة للتعديل وبطارية قابلة للشحن للبيت والمكتب"}],
 "no specifications":[{specs:[]}],
 "above the free delivery amount":[{},{price_minor:"990000"}],
};
afterEach(cleanup);

describe("a product page says each fact once",()=>{
 it.each(MARKETS)("%s: every kind of product, no line and no link twice",market=>{
  for(const [name,[patch,d]] of Object.entries(cases)){
   onceOnly(render(<ProductPageView page={{...repeated,...patch}} detail={detail(d)} market={market}/>).container,market+" "+name);cleanup();}
 });
 it("the store's own pages kept as fixtures, every store",()=>{
  const dir="scripts/local-shop/fixtures/";let seen=0;
  for(const file of readdirSync(dir).filter(f=>f.startsWith("public_product_page."))){
   const [,market,...rest]=file.split("."),slug=rest.slice(0,-1).join("."),read=(f:string)=>JSON.parse(readFileSync(dir+f,"utf8"));
   const d=parsePublicDetail(read(`public_catalog_detail.${market}.${slug}.json`),market as MarketCode,slug)!,p=parsePublicProductPage(read(file),market as MarketCode,d.listing_id);
   if(!p)continue;seen++;
   onceOnly(render(<ProductPageView page={p} detail={d} market={market as MarketCode}/>).container,file);cleanup();
  }
  expect(seen).toBeGreaterThanOrEqual(5);
 });
 it("no line of the shown page is already said in full by one line above it, but for cautions and a short list of benefits",()=>{
  const shown=sayOnce(repeated);
  expect(shown.bullets).toEqual(["يتوقف تلقائيًا بعد 10 دقائق","بطارية تعمل حتى 90 دقيقة","درجات تختارها من لوحة لمس","أحزمة تثبّته حول الركبة"]);
  expect(shown.description).toBe("تأتي معه حقيبة صغيرة لحفظه.");
  expect(shown.in_box).toEqual([]);
  // The answer that repeats a benefit goes; the caution always stays.
  expect(shown.faq.map(f=>f.q)).toEqual(["هل يناسب الحامل؟"]);
  // The approved page itself is not changed.
  expect(repeated.bullets).toHaveLength(6);
 });
 it("a line that adds a figure, a word or a negation is a different fact",()=>{
  expect(saidBy("بطارية تعمل حتى 90 دقيقة","بطارية تعمل حتى 60 دقيقة")).toBe(false);
  expect(saidBy("تعمل يدويًا بدون كهرباء","تعمل يدويًا كهرباء")).toBe(false);
  expect(saidBy("بطارية تعمل حتى 90 دقيقة متواصلة","بطارية تعمل حتى 90 دقيقة")).toBe(false);
  expect(saidBy("البطارية تعمل حتى 90 دقيقة.","بطارية تعمل حتى 90 دقيقة")).toBe(true);
 });
});

describe("the facts box and the information pages",()=>{
 it.each(MARKETS)("%s: three facts, one way on to the policy, and an opened row does not repeat its short line",market=>{
  const c=render(<DoorFacts market={market}/>).container;
  expect(c.querySelectorAll("[data-fact]")).toHaveLength(3);
  expect(c.querySelectorAll("a")).toHaveLength(1);
  const link=c.querySelector("a")!.textContent!;
  for(const label of c.querySelectorAll("summary"))expect(saidBy(link,label.textContent!)).toBe(false);
  for(const d of c.querySelectorAll("details")){
   const short=d.querySelector("[data-fact-short]")!,full=[...d.querySelectorAll("[data-fact-full] p")].map(p=>p.textContent!);
   // Opened, the short line gives way to the full sentence, or stays and is not said again below.
   if(!short.className.includes("group-open:hidden"))expect(full).not.toContain(short.textContent);
   expect(full.length).toBeGreaterThan(0);
  }
 });
 it.each(MARKETS)("%s: help, delivery and returns, privacy and terms: no line and no link twice",market=>{
  for(const topic of ["help","shipping-returns","privacy","terms"] as const){
   const c=render(<StoreInfoPage market={market} topic={topic}/>).container;onceOnly(c.querySelector("main")??c,market+" "+topic);cleanup();}
 });
});
