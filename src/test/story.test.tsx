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
import {pageCopy} from "../lib/store/page-copy";
import {infoPage} from "../lib/store/info-page";
import {customerServiceCopy} from "../lib/store/customer-service-copy";
import {homeQuestions} from "../lib/store/editorial-schema";
import {StoreInfoPage} from "../components/store/StoreInfoPage";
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
 it("the About page: the opening, seven short blocks, one strong button, all five countries; following an order is not said while none can be placed",()=>{
  for(const m of MARKETS){
   const a=storyCopy().about,{container,unmount}=render(<StoreInfoPage market={m} topic="about"/>),main=container.querySelector("main")!;
   expect([...main.querySelectorAll("h1")].map(h=>h.textContent)).toEqual([a.title]);
   expect([...main.querySelectorAll("h2")].map(h=>h.textContent)).toEqual([a.whatTitle,a.guideTitle,a.workTitle,a.promisesTitle,a.neverTitle,a.countriesTitle,a.contactTitle]);
   for(const t of [a.opening,a.turn,a.arrival,a.what,...a.guide,...a.never])expect(main.textContent!.split(t).length-1,t).toBe(1);
   expect(main.querySelectorAll(".btn-primary")).toHaveLength(1);
   expect(main.querySelectorAll("[data-about-work]")).toHaveLength(3);expect(main.textContent).not.toContain(a.followed[0]);expect(main.textContent).toContain(a.unsaid[0]);
   expect([...main.querySelectorAll("[data-about-countries] a")].map(x=>x.getAttribute("href"))).toEqual(MARKETS.map(x=>"/"+x));
   for(const p of main.querySelectorAll("p"))expect(p.textContent!.length,"no wall of text").toBeLessThan(190);
   expect(main.textContent).not.toMatch(/المورّد|كل يوم|تأسّس|منذ عام/);
   unmount();
  }
 });
 it("what delivery costs is said in the same words in the home questions, a section, the help centre, the delivery page and the offers",()=>{
  const pages=["HomeParts","StoreCategoryPage","StoreInfoPage","StoreOffersPage"].map(f=>readFileSync(`src/components/store/${f}.tsx`,"utf8"));
  for(const p of pages)expect(p).toContain("useFeeAnswer(market)");
  for(const m of MARKETS){
   const pc=pageCopy(m),fee=customerServiceCopy[m].shipping;
   expect(pc.helpSections.flatMap(s=>s.items).filter(([,a])=>a===fee)).toHaveLength(1);
   expect(pc.buyerQuestions.filter(([,a])=>a===fee)).toHaveLength(1);
   expect(infoPage(m,"shipping-returns").groups.filter(([,a])=>a===fee)).toHaveLength(1);
   expect(homeQuestions(m).filter(q=>q.answer.includes(fee))).toHaveLength(1);
   // The answers search engines read hold no free amount: the sentence may only follow them, never stand inside one.
   for(const t of [...homeQuestions(m).map(q=>q.answer),...pc.helpSections.flatMap(s=>s.items.map(i=>i[1]))])if(t.includes(fee))expect(t.endsWith(fee),t).toBe(true);
  }
 });
});
