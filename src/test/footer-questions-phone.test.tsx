import {describe,expect,it,vi} from "vitest";
import {render} from "@testing-library/react";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {StoreFooter} from "../components/store/StoreChrome";
import {MarketPreview} from "../components/store/MarketPreview";
import {marketExperience} from "../lib/store/market-experience";
import {saudiHomeQuestions} from "../lib/store/saudi-commerce-content";
import {customerServiceCopy} from "../lib/store/customer-service-copy";
import {BRAND} from "../lib/brand";
import {chromeCopy} from "../lib/store/chrome-copy";
import {marketIdentity} from "../lib/store/market-identity";

const stores=["sa","ae","om","eg","iq"] as const;
// The home page's questions fold on phones (25 Dec 2026). The footer folded too until 1 Jan 2027: now it is four short open columns
// (shop, help, about, follow), two beside two on a phone, and nothing in it has to be opened. Nothing left the page.
describe("footer on phones",()=>{
 it.each(stores)("%s: every link is in the HTML, in three open columns of links and the column to follow us",market=>{
  const {container}=render(<StoreFooter market={market}/>);
  const footer=container.querySelector("footer")!,copy=chromeCopy(market);
  const hrefs=Array.from(footer.querySelectorAll("a")).map(a=>a.getAttribute("href"));
  const p="/"+market;
  expect(hrefs).toEqual([p,p+"#discover",p+"/search",p+"/search?sort=newest",p+"/offers",p+"/info/help",p+"/info/shipping-returns",p+"/info/about",p+"/info/privacy",p+"/info/terms",...BRAND.social.map(s=>s.url),"mailto:"+BRAND.contact,"/sa","/ae","/om","/eg","/iq"]);
  // Nothing is folded: no accordion, no closed group, nothing hidden at any width.
  expect(footer.querySelector("details,summary,[data-footer-group],[hidden]")).toBeNull();
  expect(Array.from(footer.querySelectorAll("[class]")).filter(e=>/(^|\s)(max-\S+:|sm:|md:|lg:)?hidden(\s|$)/.test(e.getAttribute("class")!))).toEqual([]);
  const columns=Array.from(footer.querySelectorAll<HTMLElement>("nav[data-footer-column]"));
  expect(columns.map(c=>c.querySelector("h2")?.textContent)).toEqual([copy.footShop,copy.footHelp,copy.footAbout]);
  expect(columns.map(c=>c.getAttribute("aria-label"))).toEqual([copy.footShop,copy.footHelp,copy.footAbout]);
  expect(columns.map(c=>Array.from(c.querySelectorAll("a")).map(a=>[a.textContent,a.getAttribute("href")]))).toEqual([
   [[copy.footerBySection,p+"#discover"],[copy.navAll,p+"/search"],[copy.navNew,p+"/search?sort=newest"],[copy.footerOffers,p+"/offers"]],
   [[copy.footerHelp,p+"/info/help"],[copy.footerShipping,p+"/info/shipping-returns"]],
   [[copy.footerAbout,p+"/info/about"],[copy.footerPrivacy,p+"/info/privacy"],[copy.footerTerms,p+"/info/terms"]]]);
  // A phone taps a link directly: each one is a row of at least 44 px, reachable by keyboard.
  for(const a of columns.flatMap(c=>Array.from(c.querySelectorAll("a")))){expect(a.className).toContain("min-h-11");expect(a.getAttribute("tabindex")).toBeNull();}
  // The fourth column: its heading, the store's accounts (each with a name of its own) and the address.
  const follow=footer.querySelector("[data-footer-follow]")!;
  expect(follow.querySelector("h2")?.textContent).toBe(copy.footFollow);
  expect(Array.from(follow.querySelectorAll("a")).map(a=>a.getAttribute("href"))).toEqual([...BRAND.social.map(s=>s.url),"mailto:"+BRAND.contact]);
  expect(Array.from(follow.querySelectorAll("[data-footer-social] a")).map(a=>a.getAttribute("aria-label"))).toEqual(BRAND.social.map(s=>copy.socialOn(s.label)));
 });
 it("keeps the five stores one tap away, each with its flag and short name, and the name and the line",()=>{
  const {container}=render(<StoreFooter market="eg"/>);
  const row=container.querySelector("footer [data-footer-stores]")!;
  expect(row.closest("details")).toBeNull();
  const links=Array.from(row.querySelectorAll("a"));
  expect(links.map(a=>a.getAttribute("href"))).toEqual(["/sa","/ae","/om","/eg","/iq"]);
  expect(links.every(a=>a.className.includes("ym-option"))).toBe(true); // ym-option is 44 px tall (styles.css)
  expect(links.find(a=>a.getAttribute("aria-current")==="page")?.getAttribute("href")).toBe("/eg");
  // A drawn flag (never an emoji), the short name, and the full name for a screen reader.
  expect(links.map(a=>a.textContent)).toEqual(stores.map(m=>marketIdentity[m].name));
  expect(links.map(a=>a.getAttribute("aria-label"))).toEqual(stores.map(m=>chromeCopy("eg").storeOf(marketIdentity[m].fullName)));
  expect(links.every(a=>a.querySelector("img,svg")!==null)).toBe(true);expect(row.textContent).not.toMatch(/[\u{1F1E6}-\u{1F1FF}]/u);
  const text=container.querySelector("footer")!.textContent!;
  expect(text).toContain(marketExperience.eg.footerDescription);
  expect(text).toContain(chromeCopy("eg").rights);
  // The line "country | currency" is gone (1 Jan 2027): the currency is said by the header's country list and by every price.
  expect(text).not.toContain(marketIdentity.eg.fullName+" |");expect(text).not.toContain(marketIdentity.eg.currencyLabel);
  // The fixed tab bar still has its room under the footer on phones.
  expect(container.querySelector("footer")!.className).toContain("pb-16");
 });
 it("the columns stand two beside two on a phone and four in a row from 640 px, the name and the line above them",()=>{
  const {container}=render(<StoreFooter market="sa"/>);
  const grid=container.querySelector("footer [data-footer-column]")!.parentElement!;
  expect(grid.className).toMatch(/(^|\s)grid-cols-2(\s|$)/);expect(grid.className).toMatch(/(^|\s)sm:grid-cols-4(\s|$)/);
  expect(Array.from(grid.children).map(c=>c.hasAttribute("data-footer-column")?"links":c.hasAttribute("data-footer-follow")?"follow":"name")).toEqual(["name","links","links","links","follow"]);
  expect(grid.firstElementChild!.className).toMatch(/(^|\s)col-span-2(\s|$)/);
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
