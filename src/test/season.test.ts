import {readFileSync} from "node:fs";
import {join} from "node:path";
import {describe,expect,it} from "vitest";
import {curatedOf,homeView} from "@/lib/store/catalog-views";
import {homeShelfPlan,HOME_FIRST_SHELF} from "@/lib/store/home-shelves";
import {marketExperience} from "@/lib/store/market-experience";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import type {MarketCode} from "@/lib/store/markets";
import type {PublicListing} from "@/lib/store/public-catalog";
import {inSeasonFirst,isOffSeason,offSeasonKinds,RAMADAN,RAMADAN_LEAD_DAYS,seasonKinds} from "@/lib/store/season";
import {LEAD_DAYS,SEASONS} from "../../supabase/functions/_shared/learn/seasonal";

/** Owner, 30 Dec 2026: a product for another season never leads the home page or a first shelf. */
const STORES:readonly MarketCode[]=["sa","ae","om","eg","iq"];
const WINTER=Date.parse("2026-12-30T09:00:00Z"),SUMMER=Date.parse("2027-07-15T09:00:00Z");
const row=(id:string,title:string,cat:string,rank:number):PublicListing=>({listing_id:id,slug:id,title,price_minor:"9900",currency:"SAR",approved_category_slugs:[cat as never],rank});
/** Real titles. */
const SUMMER_GOODS=["مبرد هواء OLSENMARK بخزان 20 لترًا وثلاث سرعات ومؤقت","مكيّف صحراوي بخزان ماء 25 لترًا","مروحة رذاذ ماء محمولة بخزان 10 لترات وأربع سرعات","مظلة تبريد بمروحة ورذاذ ماء للحماية من الشمس والمطر",
 "مسبح عائلي قابل للنفخ بمقاس 305 × 183 × 56 سم","عوامة مسبح على شكل دبابة مع رشاش ماء لشخص واحد","ماكينة سلاش وآيس كريم بسعة 2.6 لتر وستة برامج","مفرش صيفي للركنة والأريكة بيج 150 × 250 سم","نظام رذاذ لتبريد الحدائق بخرطوم 10 أمتار و10 فوهات"];
const WINTER_GOODS=["دفاية كهربائية صغيرة 1800 واط مع وضع المروحة","مدفأة كوارتز Ruay بتدفئة من الجانبين R0293","لحاف شتوي من الفايبر الناعم بلون موف وأبيض","بطانية تدفئة قابلة للارتداء تعمل عبر USB","جهاز تدفئة كوارتز 1600 واط مع خزان ماء للترطيب"];
/** Titles that name a season's word but sell something for the whole year. */
const ALL_YEAR=["رأس دش تربو بمروحة دوّارة وفلتر ماء ومفتاح تشغيل وإيقاف","طائرة مروحية لعبة بجهاز تحكم ومستشعر وأضواء","لمبة LED على شكل مروحة بسماعة بلوتوث وإضاءة RGB","فوّاحة ومرطّب هواء بشكل مدفأة مع لهب ثلاثي الأبعاد","جهاز مساج للرقبة والكتفين بخاصية التدفئة قابل للشحن",
 "عاكس هواء شفاف للمكيف بطول وزاوية قابلين للتعديل","رغوة تنظيف مكيف السيارة والبيت 60 مل","فرشاة فرد الشعر الحرارية SL008 بخمس درجات حرارة وشاشة رقمية","عصارة بطيئة REBUNE مع وحدة حمضيات وصانعة آيس كريم","عربة نقل قابلة للطي بعجلات للتسوق والرحلات والشاطئ",
 "مبرد قدم كهربائي RUAY قابل لإعادة الشحن","سخان مياه فوري كهربائي MOOG DUJA بقوة 7500 واط","4 شموع LED طويلة بضوء دافئ تعمل بالبطارية"];

describe("the season a title names",()=>{
 it("reads summer and winter goods from real titles, and leaves everything else in season all year",()=>{
  for(const t of SUMMER_GOODS)expect(seasonKinds(t),t).toContain("summer");
  for(const t of WINTER_GOODS)expect(seasonKinds(t),t).toEqual(["winter"]);
  for(const t of ALL_YEAR)expect(seasonKinds(t),t).toEqual([]);
 });
 it("each store knows what is out of season on a winter and on a summer day",()=>{
  for(const m of STORES){
   for(const t of SUMMER_GOODS){expect(isOffSeason({title:t},m,WINTER),m+" "+t).toBe(true);expect(isOffSeason({title:t},m,SUMMER),m+" "+t).toBe(false);}
   for(const t of WINTER_GOODS){expect(isOffSeason({title:t},m,WINTER),m+" "+t).toBe(false);expect(isOffSeason({title:t},m,SUMMER),m+" "+t).toBe(true);}
  }
  // Camping: the Gulf goes out in winter, Iraq does not (its home page opened with this sink on 30 December).
  const sink={title:"مغسلة متحركة بمضخة قدم وخزان 19 لترًا للرحلات"};
  expect(STORES.filter(m=>isOffSeason(sink,m,WINTER))).toEqual(["iq"]);
  expect(STORES.filter(m=>isOffSeason(sink,m,SUMMER))).toEqual(["sa","ae","om"]);
 });
 it("Ramadan things lead only in the weeks the seasonal calendar gives, with its own dates",()=>{
  const lantern={title:"فانوس هلال رمضان بإضاءة LED دافئة للزينة"},day=(d:string)=>Date.parse(d+"T09:00:00Z");
  expect(SEASONS.filter(s=>s.key.startsWith("ramadan")).map(s=>({date:s.date,ends:s.ends}))).toEqual(RAMADAN);
  expect(RAMADAN_LEAD_DAYS).toBe(LEAD_DAYS);
  expect(["2027-01-17","2027-01-18","2027-02-20","2027-03-08","2027-03-09"].map(d=>isOffSeason(lantern,"eg",day(d)))).toEqual([true,false,false,false,true]);
 });
 it("only moves: the same products, each group in its own order",()=>{
  const titles=[SUMMER_GOODS[0]!,"مقلاة",WINTER_GOODS[0]!,SUMMER_GOODS[1]!,"رف"];
  expect(inSeasonFirst(titles,"sa",t=>t,WINTER)).toEqual(["مقلاة",WINTER_GOODS[0],"رف",SUMMER_GOODS[0],SUMMER_GOODS[1]]);
  expect(inSeasonFirst(titles,"sa",t=>t,SUMMER)).toEqual([SUMMER_GOODS[0],"مقلاة",SUMMER_GOODS[1],"رف",WINTER_GOODS[0]]);
 });
});
describe("the home page",()=>{
 // The supplier's best sellers are summer goods, ranked before everything else.
 const rows=[...SUMMER_GOODS.map((t,i)=>row("s"+i,t,"appliances",i+1)),...WINTER_GOODS.map((t,i)=>row("w"+i,t,"home",i+10)),
  ...["خلاط","مقلاة","ميزان","غلاية"].map((t,i)=>row("k"+i,t,"kitchen",i+20)),...["كرسي","ساعة","رف","مرآة"].map((t,i)=>row("h"+i,t,"organize",i+30))];
 it.each(STORES)("%s: a winter date never puts a summer product first, and a summer date never a winter one",m=>{
  for(const [now,wrong] of [[WINTER,"s"],[SUMMER,"w"]] as const){
   const all=curatedOf(rows,m,now),first=all.slice(0,HOME_FIRST_SHELF);
   expect(all[0]!.listing_id.startsWith(wrong)).toBe(false);
   expect(first.filter(r=>isOffSeason(r,m,now))).toEqual([]);
   // Nothing is hidden: the same products, only later.
   expect(all).toHaveLength(rows.length);
   const plan=homeShelfPlan(homeView(rows,m,now).rows,[{slug:"kitchen",name:"k"}],HOME_FIRST_SHELF);
   expect(plan.picks.filter(r=>isOffSeason(r,m,now))).toEqual([]);
  }
 });
 it("the real Saudi products: the first shelf holds nothing of another season in any month",()=>{
  const raw=[0,100].flatMap(o=>JSON.parse(readFileSync(join(process.cwd(),`scripts/local-shop/fixtures/public_catalog.sa.${o}.json`),"utf8")) as PublicListing[]);
  for(let month=1;month<=12;month++){
   const now=Date.parse(`2027-${String(month).padStart(2,"0")}-15T09:00:00Z`);
   expect(curatedOf(raw,"sa",now).slice(0,HOME_FIRST_SHELF).filter(r=>isOffSeason(r,"sa",now)),String(month)).toEqual([]);
   expect(offSeasonKinds("sa",now).includes("summer")).not.toBe(offSeasonKinds("sa",now).includes("winter"));
  }
 });
 it("the opening picture says one short thing about the country, from its confirmed facts",()=>{
  for(const m of STORES){
   const line=marketExperience[m].heroCountry,service=customerServiceCopy[m];
   expect(line.length,line).toBeLessThanOrEqual(60);
   if(service.deliveryShort)expect(line).toBe(service.deliveryShort);
   // No confirmed delivery time (Oman, Iraq): the line gives none.
   else expect(line).not.toMatch(/يوم|أيام|ساعة|\d/);
  }
  expect(new Set(STORES.map(m=>marketExperience[m].heroCountry)).size).toBe(5);
 });
});
