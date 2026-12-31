import fs from "node:fs";
import {afterEach,describe,expect,it} from "vitest";
import {CALENDAR,parseCalendar,WEEKEND} from "../../supabase/functions/_shared/calendar";
import {SEASONS,onTheseDays} from "../../supabase/functions/_shared/learn/seasonal";
import {closedDays,HOLIDAY_DELIVERY,holidayDelivery,keepCalendar,localDay,resetCalendar} from "@/lib/store/calendar";
import {isOffSeason} from "@/lib/store/season";
import {marketLocal} from "@/lib/store/market-local";
import type {MarketCode} from "@/lib/store/markets";

afterEach(resetCalendar);
const STORES:readonly MarketCode[]=["sa","ae","om","eg","iq"],HOUR=3600_000;
/** The moment at which a clock in the store shows this day and hour. */
const clock=(m:MarketCode,day:string,hour:number)=>{for(let h=-6;h<=6;h++){const t=Date.parse(`${day}T${String(hour).padStart(2,"0")}:30:00Z`)+h*HOUR;
 const f=new Intl.DateTimeFormat("en-CA",{timeZone:marketLocal[m].timeZone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"}).format(t);if(f===`${day}, ${String(hour).padStart(2,"0")}`)return t;}throw Error("no such hour");};
const shift=(day:string,n:number)=>new Date(Date.parse(day)+n*24*HOUR).toISOString().slice(0,10);

describe("the one list of dates (docs/handoff/CALENDAR.md)",()=>{
 it("the database starts from the same list and the same weekends",()=>{
  const sql=fs.readFileSync("supabase/migrations/20270112110000_calendar.sql","utf8");
  for(const d of CALENDAR)expect(sql,d.key).toContain(`('${d.key}', '${d.name}', '${d.starts}', '${d.ends}', ${d.expected}, ${d.closed}, ${d.says})`);
  for(const m of STORES)expect(sql,m).toContain(`('${m}', '{${WEEKEND[m].join(",")}}')`);
 });
 it("the season plan and the home page hold no date of their own",()=>{
  for(const s of SEASONS.filter(x=>/^(ramadan|eid)/.test(x.key))){const d=CALENDAR.find(x=>x.key===s.day)!;expect([s.date,s.ends]).toEqual([d.starts,d.ends]);}
  expect(fs.readFileSync("src/lib/store/season.ts","utf8")).not.toMatch(/["']20\d\d-/);
  expect(fs.readFileSync("supabase/functions/_shared/learn/seasonal.ts","utf8").replace(/^\/\/.*$/gm,"")).not.toMatch(/"2027-0[235]-(0\d|1\d)"/);
  const moved=CALENDAR.map(d=>d.key==="ramadan"?{...d,starts:"2027-02-09",ends:"2027-03-09"}:d);expect(onTheseDays(moved).find(s=>s.key==="ramadan-2027")).toMatchObject({date:"2027-02-09",ends:"2027-03-09"});
 });
 it.each(STORES)("%s: nothing shows the day before or the day after; first and last day do, from midnight to midnight of the store's own time",m=>{
  for(const d of CALENDAR.filter(x=>x.says)){
   const next=CALENDAR.filter(x=>x.says&&x!==d),free=(day:string)=>!next.some(x=>x.starts<=day&&day<=x.ends);
   for(const h of [0,23]){
    expect(holidayDelivery(m,clock(m,d.starts,h)),d.key).toBe(HOLIDAY_DELIVERY[d.key]);expect(holidayDelivery(m,clock(m,d.ends,h)),d.key).toBe(HOLIDAY_DELIVERY[d.key]);
    for(const day of [shift(d.starts,-1),shift(d.ends,1)]){const said=holidayDelivery(m,clock(m,day,h));if(free(day))expect(said,day).toBeNull();else expect(said).not.toBe(HOLIDAY_DELIVERY[d.key]);}
   }
  }
  // Chinese New Year alone says nothing to a shopper.
  expect(holidayDelivery(m,clock(m,"2027-02-06",12))).toBeNull();expect(holidayDelivery(m,clock(m,"2026-12-30",12))).toBeNull();
  const lantern={title:"فانوس هلال رمضان بإضاءة LED دافئة للزينة"},ramadan=CALENDAR.find(d=>d.key==="ramadan")!;
  expect([[ramadan.starts,-22],[ramadan.starts,-21],[ramadan.starts,-1],[ramadan.starts,0],[ramadan.ends,0],[ramadan.ends,1]].map(([d,n])=>isOffSeason(lantern,m,clock(m,shift(d as string,n as number),12)))).toEqual([true,false,false,false,false,true]);
  // Three weeks before, the products come forward and the store says no word of Ramadan yet.
  for(const n of [-21,-1])expect(holidayDelivery(m,clock(m,shift(ramadan.starts,n),12))).toBeNull();expect(holidayDelivery(m,clock(m,ramadan.starts,12))).toBe(HOLIDAY_DELIVERY.ramadan);
 });
 it("the owner's correction moves everything; a broken answer changes nothing",()=>{
  const at=clock("eg","2027-03-09",12);expect(holidayDelivery("eg",at)).toBe(HOLIDAY_DELIVERY.eid_al_fitr);
  for(const v of [null,"x",[],[{key:"eid_al_fitr",starts:"soon",ends:"later"}],[{key:"other",starts:"2027-01-01",ends:"2027-01-02"}]]){expect(parseCalendar(v)).toBeNull();keepCalendar(v);}
  expect(holidayDelivery("eg",at)).toBe(HOLIDAY_DELIVERY.eid_al_fitr);
  keepCalendar(CALENDAR.map(d=>d.key==="ramadan"?{...d,ends:"2027-03-09"}:d.key==="eid_al_fitr"?{...d,starts:"2027-03-10",ends:"2027-03-12"}:d));
  expect(holidayDelivery("eg",at)).toBe(HOLIDAY_DELIVERY.ramadan);expect(holidayDelivery("eg",clock("eg","2027-03-12",12))).toBe(HOLIDAY_DELIVERY.eid_al_fitr);
 });
 it("nothing else of the store names Ramadan: no headline, no picture, no page word before the first day",()=>{
  const files=(d:string):string[]=>fs.readdirSync(d,{withFileTypes:true}).flatMap(f=>f.isDirectory()?files(d+"/"+f.name):[d+"/"+f.name]);
  const naming=[...files("src/lib"),...files("src/components"),...files("src/routes")].filter(f=>/\.(tsx?|json)$/.test(f)&&/رمضان/.test(fs.readFileSync(f,"utf8")));
  // A town of Egypt, the word that marks a product, the sentence of the days themselves, and what the helper understands in a question.
  // 30 Dec 2026: and the guide's greeting of the Ramadan look (ramadan-look.ts, switched off; shown from the first day only: ramadan-look.test.tsx).
  // 31 Dec 2026: customer-language.ts and product-words.ts only read a question («Ramadan» typed in Latin letters); nothing in them is ever shown.
  // The same day: assistant-memory.ts leaves such products OUT of what the helper remembers (nothing about religion is kept).
  expect(naming.sort()).toEqual(["src/lib/store/assistant-memory.ts","src/lib/store/calendar.ts","src/lib/store/customer-language.ts","src/lib/store/egypt-shipping-evidence.ts","src/lib/store/page-copy.ts","src/lib/store/product-words.ts","src/lib/store/season.ts","src/lib/store/support-flow.ts"]);
  expect([...files("public"),...files("src")].filter(f=>/\.(webp|png|jpe?g|avif|svg)$/i.test(f)&&/ramadan|hilal|crescent/i.test(f)&&!/^public\/pictures\/(home-hero|guide)-ramadan-[0-9a-f]{8}-\d+\.(avif|webp)$/.test(f))).toEqual([]);
 });
 it("an order is not late because of the days couriers rest",()=>{
  expect(closedDays("sa",clock("sa","2027-03-07",12),clock("sa","2027-03-08",12))).toBe(0);expect(closedDays("sa",clock("sa","2027-03-08",12),clock("sa","2027-03-09",12))).toBe(1);
  expect(closedDays("sa",clock("sa","2027-03-08",12),clock("sa","2027-03-20",12))).toBe(3);expect(closedDays("sa",clock("sa","2027-02-10",12),clock("sa","2027-02-20",12))).toBe(0);
 });
 it("each sentence promises nothing: it says that it may take longer, without a number, in the general address",()=>{
  for(const s of Object.values(HOLIDAY_DELIVERY)){expect(s).toMatch(/قد يستغرق .*وقتًا أطول من المعتاد\.$/);expect(s).not.toMatch(/\d|سيصل|نضمن|مضمون/);}
  expect(localDay("iq",Date.parse("2027-02-07T21:30:00Z"))).toBe("2027-02-08");
 });
});
