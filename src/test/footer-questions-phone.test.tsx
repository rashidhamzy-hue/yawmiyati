import {describe,expect,it,vi} from "vitest";
import {render} from "@testing-library/react";
import {readFileSync} from "node:fs";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {StoreFooter} from "../components/store/StoreChrome";
import {MarketPreview} from "../components/store/MarketPreview";
import {marketExperience} from "../lib/store/market-experience";
import {saudiHomeQuestions} from "../lib/store/saudi-commerce-content";
import {customerServiceCopy} from "../lib/store/customer-service-copy";
import {BRAND} from "../lib/brand";
import {chromeCopy} from "../lib/store/chrome-copy";

const stores=["sa","ae","om","eg","iq"] as const;
// The footer and the home page's questions fold on phones (25 Dec 2026: 793 and 700 px of a 390 px phone). Nothing left the page.
describe("footer on phones",()=>{
 it.each(stores)("%s: every link is in the HTML, inside two groups that start closed",market=>{
  const {container}=render(<StoreFooter market={market}/>);
  const footer=container.querySelector("footer")!;
  const hrefs=Array.from(footer.querySelectorAll("a")).map(a=>a.getAttribute("href"));
  const p="/"+market;
  expect(hrefs).toEqual([p,p+"#discover",p+"/search",p+"/offers",p+"/info/help",p+"/info/about",p+"/info/shipping-returns",p+"/info/privacy",p+"/info/terms","/sa","/ae","/om","/eg","/iq",...BRAND.social.map(s=>s.url),"mailto:"+BRAND.contact]);
  const groups=Array.from(footer.querySelectorAll<HTMLDetailsElement>("details[data-footer-group]"));
  expect(groups).toHaveLength(2);
  expect(groups.every(g=>!g.open&&!g.hasAttribute("open"))).toBe(true);
  expect(groups.map(g=>g.querySelector("summary h2")?.textContent)).toEqual([chromeCopy(market).footerDiscover,chromeCopy(market).footerInfo]);
  expect(groups.map(g=>g.querySelectorAll("a").length)).toEqual([4,4]);
  // A phone opens a group with its heading: a real summary, at least 44 px, reachable by keyboard.
  for(const g of groups){const s=g.querySelector("summary")!;expect(s.className).toContain("min-h-11");expect(s.getAttribute("tabindex")).toBeNull();}
 });
 it("keeps the five stores outside the groups, one tap away, and the name, line and country",()=>{
  const {container}=render(<StoreFooter market="eg"/>);
  const row=container.querySelector("footer [data-footer-stores]")!;
  expect(row.closest("details")).toBeNull();
  const links=Array.from(row.querySelectorAll("a"));
  expect(links.map(a=>a.getAttribute("href"))).toEqual(["/sa","/ae","/om","/eg","/iq"]);
  expect(links.every(a=>a.className.includes("min-h-11"))).toBe(true);
  expect(links.find(a=>a.getAttribute("aria-current")==="page")?.getAttribute("href")).toBe("/eg");
  const text=container.querySelector("footer")!.textContent!;
  expect(text).toContain(marketExperience.eg.footerDescription);
  expect(text).toContain(chromeCopy("eg").rights);
  // The fixed tab bar still has its room under the footer on phones.
  expect(container.querySelector("footer")!.className).toContain("pb-16");
 });
 it("from 640 px the groups are plain open columns (the links show whatever the open state)",()=>{
  const css=readFileSync("src/styles.css","utf8");
  expect(css).toMatch(/@media \(min-width: 640px\) \{\s*\.ym-foot-group::details-content \{ content-visibility: visible; display: block; \}/);
 });
});
describe("home questions on phones",()=>{
 // Three questions since 30 Dec 2026 (how to pay, delivery, returning); the others are one link away, on the help page.
 it.each(stores)("%s: three questions and their answers are in the block, all closed, with the way to all the others",market=>{
  const {container}=render(<MarketPreview market={market}/>);
  const block=container.querySelector("#questions")!;
  const questions=(market==="sa"?saudiHomeQuestions:marketExperience[market].questions).filter((_,i)=>i===1||i===3||i===4);
  const items=Array.from(block.querySelectorAll<HTMLDetailsElement>("[data-questions-list] > details"));
  expect(items).toHaveLength(questions.length);
  expect(items.every(d=>!d.open&&!d.hasAttribute("open"))).toBe(true);
  expect(items.map(d=>d.querySelector("summary")?.textContent?.trim())).toEqual(questions.map(q=>q.question));
  expect(items.map(d=>d.querySelector("p")?.textContent)).toEqual(questions.map(q=>q.answer));
  expect(items.every(d=>/min-h-1[12]/.test(d.querySelector("summary")!.className))).toBe(true);
  expect(items).toHaveLength(3);
  expect(block.textContent).toContain(customerServiceCopy[market].payment);
  expect(block.querySelector('a[href="/'+market+'/info/help"]')?.className).toContain("ym-link");
 });
});
