import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,render} from "@testing-library/react";
import {RAMADAN_LOOK,ramadanLook,ramadanWords} from "@/lib/store/ramadan-look";
import {calendarDay} from "@/lib/store/calendar";
import {pageCopy} from "@/lib/store/page-copy";
import {placedPicture} from "@/lib/store/picture-places";

// Noon in Riyadh (UTC+3) on a calendar day.
const noon=(day:string,plus=0)=>Date.parse(day+"T09:00:00Z")+plus*86_400_000;
afterEach(()=>{cleanup();vi.resetModules();vi.doUnmock("@/lib/store/ramadan-look");});

describe("the Ramadan look: prepared, off, and by the store's calendar",()=>{
 const ramadan=calendarDay("ramadan"),eid=calendarDay("eid_al_fitr");
 it("is switched off: today's store shows nothing of it, on any day",()=>{
  expect(RAMADAN_LOOK).toBe(false);
  for(const day of [ramadan.starts,ramadan.ends,eid.starts,eid.ends])expect(ramadanLook("sa",noon(day))).toBe(false);
 });
 it("switched on: not the day before, on from the first day of Ramadan to the last day of Eid, off the day after",()=>{
  expect(ramadanLook("sa",noon(ramadan.starts,-1),true)).toBe(false);
  expect(ramadanLook("sa",noon(ramadan.starts),true)).toBe(true);
  expect(ramadanLook("sa",noon(ramadan.ends),true)).toBe(true);
  expect(ramadanLook("sa",noon(eid.starts),true)).toBe(true);
  expect(ramadanLook("sa",noon(eid.ends),true)).toBe(true);
  expect(ramadanLook("sa",noon(eid.ends,1),true)).toBe(false);
  expect(ramadanWords("sa",noon(ramadan.ends))).toBe("ramadan");expect(ramadanWords("sa",noon(eid.starts))).toBe("eid");
 });
 it("follows each store's own clock: at 21:30 UTC the day has already begun in Riyadh and Baghdad, not yet in Cairo",()=>{
  const late=Date.parse(ramadan.starts+"T00:00:00Z")-150*60_000;
  expect(ramadanLook("sa",late,true)).toBe(true);expect(ramadanLook("iq",late,true)).toBe(true);
  expect(ramadanLook("eg",late,true)).toBe(false);
 });
 it("its pictures are placed, and its words say nothing of a price or an offer",()=>{
  expect(placedPicture("home-hero-ramadan")).toBeTruthy();expect(placedPicture("guide-ramadan")).toBeTruthy();
  for(const m of ["sa","ae","om","eg","iq"] as const)for(const k of ["ramadan","eid"] as const){
   const said=pageCopy(m).guideSeason[k]("");
   expect(said).toMatch(k==="ramadan"?/رمضان/:/عيد/);expect(said).not.toMatch(/خصم|عرض|وفّر|أرخص|%/);
  }
 });
 for(const [name,on] of [["off",false],["on",true]] as const)it(`the home page's opening, look ${name}, on the first day of Ramadan`,async()=>{
  vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(noon(ramadan.starts));
  vi.doMock("@/lib/store/ramadan-look",async()=>{const real=await vi.importActual<typeof import("@/lib/store/ramadan-look")>("@/lib/store/ramadan-look");return {...real,ramadanLook:(m:Parameters<typeof real.ramadanLook>[0],now?:number)=>real.ramadanLook(m,now,on)};});
  const {HomeHero}=await import("@/components/store/HomeParts");
  const {container}=render(<HomeHero market="sa"/>);
  const hero=container.querySelector("[data-home-hero]")!,sources=[...hero.querySelectorAll("source,img")].map(e=>e.getAttribute("srcset")||e.getAttribute("src")||"").join(" ");
  expect(hero.getAttribute("data-home-hero")).toBe(on?"ramadan":"");
  expect(sources.includes("home-hero-ramadan")).toBe(on);expect(sources.includes("guide-ramadan")).toBe(on);
  expect(/رمضان/.test(hero.querySelector("[data-guide-says]")!.textContent!)).toBe(on);
  vi.useRealTimers();
 });
});
