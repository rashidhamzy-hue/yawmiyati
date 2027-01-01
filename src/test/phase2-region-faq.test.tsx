import {render,screen} from "@testing-library/react";
import {describe,expect,it,vi} from "vitest";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {MarketPreview} from "../components/store/MarketPreview";
import {StoreInfoPage} from "../components/store/StoreInfoPage";
import {marketExperience} from "../lib/store/market-experience";
import {customerServiceCopy} from "../lib/store/customer-service-copy";
import {shopCopy} from "../lib/store/shop-copy";

// One language in every market (docs/ARABIC-STYLE.md): the same heading and search label, each market's own facts.
const countries=(["ae","om","eg","iq"] as const).map(m=>[m,"كل ما يحتاج إليه بيتك","ابحث عمّا تريد"] as const);
describe("distinct five-market storefronts",()=>{
 it.each(countries)("%s local heading, search and unique FAQs",(market,heading,search)=>{
  const {container}=render(<MarketPreview market={market}/>);
  expect(screen.getByRole("heading",{level:1,name:new RegExp(heading)})).toBeTruthy();
  // The hero's search says the same words in every store, then examples of what to look for (1 Jan 2027).
  const heroSearch=screen.getByRole("button",{name:new RegExp("^"+search)});
  expect(heroSearch.matches("#store-hero [data-hero-search]")).toBe(true);
  expect(heroSearch.querySelector("span > span")!.textContent).toBe(search);
  expect(heroSearch.querySelector("[data-search-examples]")!.textContent).toBe(shopCopy(market).searchExamples);
  // The four promises (30 Dec 2026): the offers and the policy are links, the helper is a button.
  const promises=screen.getByRole("region",{name:"ما نعدك به"});
  expect(promises.querySelectorAll("li")).toHaveLength(4);
  expect(Array.from(promises.querySelectorAll("a")).map(a=>a.getAttribute("href"))).toEqual(["/"+market+"/offers","/"+market+"/info/shipping-returns"]);
  expect(promises.textContent).toContain("اتصال لتأكيد طلبك قبل الشحن");
  const faq=container.querySelector("#questions");
  expect(faq).toBeTruthy();
  const faqs=Array.from(faq!.querySelectorAll("summary")).map(e=>e.textContent?.trim());
  expect(faqs).toHaveLength(3);
  expect(new Set(faqs).size).toBe(faqs.length);
 });
 it.each(countries)("%s uses direct local shipping/returns without fake prices",(market)=>{
  const {container}=render(<StoreInfoPage market={market} topic="shipping-returns"/>);
  expect(container.textContent).toContain(customerServiceCopy[market].shipping);
  expect(container.textContent).toContain(customerServiceCopy[market].returns);
  expect(container.textContent).not.toMatch(/المتوقعة|Taager|Apple Pay|تابي|تمارا|فيزا|سيكون متاحاً/);
  expect(screen.getByRole("heading",{level:1})).toBeTruthy();
 });
});
describe("Saudi FAQ",()=>{
 it("has three non-duplicated service questions",()=>{
  const {container}=render(<MarketPreview market="sa"/>);
  const summaries=Array.from(container.querySelectorAll("#questions summary")).map(n=>n.textContent?.trim());
  expect(summaries).toHaveLength(3);
  expect(new Set(summaries).size).toBe(3);
 });
});
