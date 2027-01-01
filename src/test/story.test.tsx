// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,render} from "@testing-library/react";
import {readFileSync} from "node:fs";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {MarketPreview} from "../components/store/MarketPreview";
import {StoreFooter} from "../components/store/StoreChrome";
import {dailyLine,storyCopy} from "../lib/store/story-copy";
import {marketDictionary} from "../lib/store/dictionary";
import {BRAND} from "../lib/brand";
import {whole} from "../lib/store/whole-numbers";

/** One story in one voice (owner, 1 Jan 2027), and nothing in it that the store does not do today. */
const MARKETS=["sa","ae","om","eg","iq"] as const;
afterEach(cleanup);
const strings=(v:unknown,out:string[]=[]):string[]=>{if(typeof v==="string")out.push(v);else if(v&&typeof v==="object")Object.values(v).forEach(x=>strings(x,out));return out;};
describe("the story",()=>{
 it("the home page: heading, line under it, her greeting, the promises and the closing line, in that order",()=>{
  for(const m of MARKETS){
   const {container,unmount}=render(<MarketPreview market={m}/>),hero=container.querySelector("#store-hero")!;
   expect(hero.querySelector("h1")!.textContent).toBe("كل ما يحتاج إليه بيتك… هنا");
   expect(hero.textContent).toContain("اختر ما يعجبك، يصلك إلى بابك، وتدفع عند الاستلام.");
   expect(hero.textContent).toContain("قل لي ما تبحث عنه.");
   const line=container.querySelector("[data-story-line]")!;
   expect(line.textContent).toBe(storyCopy().line);
   expect(container.querySelector("#questions")!.compareDocumentPosition(line)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
   expect([...container.querySelectorAll("[data-home-promise] li")].map(li=>li.textContent)).toEqual(storyCopy().promises.map(p=>p.join("")));
   unmount();
  }
 });
 it("says nothing about every day while the daily checks stand still, and can say it again",()=>{
  expect(dailyLine(false)).toBeNull();expect(dailyLine(true)).toContain("كل يوم");
  for(const m of MARKETS){
   const d=marketDictionary(m),{story,...rest}=d,{everyDay:_everyDay,...told}=story;
   expect(strings([rest,told]).filter(s=>/كل يوم(?! )|نراجع(?:ها)? .*كل يوم|عرض جديد/.test(s)),m).toEqual([]);
  }
  expect(strings(marketDictionary("sa").story).join(" ")).not.toMatch(/أرخص|متاجر أخرى|فريق من|آلاف|ملايين/);
 });
 it("the slogan of daily offers is used nowhere in the storefront: a day may have none",()=>{
  for(const m of MARKETS)expect(JSON.stringify(marketDictionary(m))).not.toContain(BRAND.offersSlogan);
 });
 it("the footer shows all five flags at once: no row that hides one off the screen",()=>{
  const {container}=render(<StoreFooter market="iq"/>),row=container.querySelector("[data-footer-stores]")!;
  expect(row.className).toContain("grid-cols-5");expect(row.className).not.toContain("ym-scroller");expect(row.querySelectorAll("img[data-flag]")).toHaveLength(5);
 });
 it("a closing tile of one column is the same square as a section, at every width",()=>{
  const t=readFileSync("src/components/store/HomeParts.tsx","utf8");
  for(const c of ["max-sm:aspect-square","sm:max-lg:aspect-square","lg:aspect-square"])expect(t).toContain(c);
 });
 it("a measure never breaks in the middle",()=>{
  const {container}=render(<p>{whole("خيمة رحلات 210 × 210 × 140 سم، بقدرة 1200 واط")}</p>);
  expect([...container.querySelectorAll("[data-whole-number]")].map(e=>e.textContent)).toEqual(["210 × 210 × 140","1200"]);
 });
});
