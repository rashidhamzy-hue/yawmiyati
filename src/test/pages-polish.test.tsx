import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {StoreInfoPage,type InfoTopic} from "../components/store/StoreInfoPage";
import {StoreChooser,CHOOSER_PHOTO_MEDIA} from "../components/store/StoreChooser";
import {StoreNotFound} from "../components/store/StoreNotFound";
import {StoreStoryPage} from "../components/store/StoreStoryPage";
import {EmptyState,PageHeader,ServiceFacts} from "../components/store/PageParts";
import {ApprovedCatalogBrowser} from "../lib/store/ApprovedProductExperience";
import {CodCheckoutForm} from "../components/store/CodCheckoutForm";
import {customerServiceCopy} from "../lib/store/customer-service-copy";
import {chromeCopy} from "../lib/store/chrome-copy";
import {pageCopy} from "../lib/store/page-copy";
import {ASSISTANT_EVENT} from "../lib/store/assistant-open";
import type {PublicListing} from "../lib/store/public-catalog";

// Every page outside the product and section pages, polished (owner, 25 Dec 2026): one header, the confirmed facts per
// country, no empty heading, one h1, a way onward from every dead end.
const MARKETS=["sa","ae","om","eg","iq"] as const,TOPICS:readonly InfoTopic[]=["help","shipping-returns","privacy","terms"];
afterEach(cleanup);
const headingsOk=(root:HTMLElement)=>{
 const main=root.querySelector("main")??root;
 expect(main.querySelectorAll("h1")).toHaveLength(1);
 const hs=[...main.querySelectorAll("h1,h2,h3,h4")];
 for(const h of hs)expect((h.textContent??"").trim().length,"an empty heading").toBeGreaterThan(0);
 // No level is skipped on the way down (h1 → h3 without an h2).
 let last=1;for(const h of hs){const n=Number(h.tagName[1]);expect(n-last,"heading order at "+h.textContent).toBeLessThanOrEqual(1);last=n;}
};

describe("information pages",()=>{
 for(const market of MARKETS)for(const topic of TOPICS)it(`${market} ${topic}: one h1, ordered headings, a breadcrumb home, links to the other pages and to shopping`,()=>{
  const {container}=render(<StoreInfoPage market={market} topic={topic}/>);
  headingsOk(container);
  const main=container.querySelector("main")!;
  expect(main.querySelector('[data-page-header] nav a[href="/'+market+'"]')).not.toBeNull();
  const hrefs=[...main.querySelectorAll("[data-info-links] a")].map(a=>a.getAttribute("href"));
  expect(hrefs).toEqual(TOPICS.filter(t=>t!==topic).map(t=>"/"+market+"/info/"+t));
  expect(main.querySelector('a[href="/'+market+'#discover"]')).not.toBeNull();
  expect(main.querySelector("[data-ask-assistant]")).not.toBeNull();
 });
 it.each(MARKETS)("%s: the help and delivery pages open with the store's confirmed facts, word for word",market=>{
  const service=customerServiceCopy[market];
  for(const topic of ["help","shipping-returns"] as const){
   const {container,unmount}=render(<StoreInfoPage market={market} topic={topic}/>);
   const box=container.querySelector("[data-service-facts]")!;
   expect(box.querySelector('[data-fact="payment"]')!.textContent).toContain(chromeCopy(market).formCod);
   expect(box.querySelector('[data-fact="shipping"]')!.textContent).toContain(service.shippingShort);
   expect(box.querySelector('[data-fact="returns"]')!.textContent).toContain(service.returnsShort);
   // The full sentences are on the page too (the help centre's answers; the delivery page's sections).
   for(const sentence of [service.payment,service.shipping,service.delivery,service.returns])expect(container.textContent).toContain(sentence);
   unmount();
  }
 });
 it("the facts box never states a delivery time, and privacy and terms carry no facts box",()=>{
  for(const market of MARKETS){const {container,unmount}=render(<ServiceFacts market={market}/>);expect(container.textContent).not.toMatch(/ساعة|أيام|يومين/.test(customerServiceCopy[market].returnsShort)?/ساعة/:/ساعة|يومين/);unmount();}
  for(const topic of ["privacy","terms"] as const){const {container,unmount}=render(<StoreInfoPage market="sa" topic={topic}/>);expect(container.querySelector("[data-service-facts]")).toBeNull();unmount();}
 });
 it("the help centre groups every question, each group reachable by an anchor, and opens the assistant from a button",()=>{
  const {container}=render(<StoreInfoPage market="om" topic="help"/>);
  const pc=pageCopy("om"),groups=[...container.querySelectorAll("[data-help-group]")];
  expect(groups.map(g=>g.getAttribute("id"))).toEqual(["help-delivery","help-order","help-shopping"]);
  expect([...container.querySelectorAll("[data-info-contents] a")].map(a=>a.getAttribute("href"))).toEqual(["#help-delivery","#help-order","#help-shopping"]);
  const asked=groups.flatMap(g=>[...g.querySelectorAll("summary")].map(x=>x.textContent));
  expect([...asked].sort()).toEqual(pc.helpGroups.map(([q])=>q).sort());
  for(const [,answer] of pc.helpGroups)expect(container.textContent).toContain(answer);
  const heard=vi.fn();window.addEventListener(ASSISTANT_EVENT,heard,{once:true});
  fireEvent.click(container.querySelector("main [data-ask-assistant]")!);
  expect(heard).toHaveBeenCalledTimes(1);
 });
 it("long pages are open text with a contents list whose anchors exist; nothing to read is behind a tap",()=>{
  for(const [market,topic] of [["sa","privacy"],["iq","terms"],["eg","shipping-returns"]] as const){
   const {container,unmount}=render(<StoreInfoPage market={market} topic={topic}/>);
   const main=container.querySelector("main")!,links=[...main.querySelectorAll("[data-info-contents] a")];
   expect(links.length).toBeGreaterThanOrEqual(5);
   for(const a of links)expect(main.querySelector(a.getAttribute("href")!),a.getAttribute("href")!).not.toBeNull();
   expect(main.querySelectorAll("details")).toHaveLength(0);
   unmount();
  }
 });
 it("Egypt's fees are one table of three rows under the fee answer; no other store has a fee table",()=>{
  const eg=render(<StoreInfoPage market="eg" topic="shipping-returns"/>);
  const rows=[...eg.container.querySelectorAll("[data-fee-table] tbody tr")];
  expect(rows.map(r=>r.querySelector("th")!.textContent)).toEqual(["95 جنيهًا","100 جنيه","105 جنيهات"]);
  expect(rows[0]!.querySelector("td")!.textContent).toBe("القاهرة، الجيزة، الإسكندرية");
  expect(eg.container.querySelectorAll("[data-info-section] h2")).toHaveLength(6);
  eg.unmount();
  for(const market of ["sa","ae","om","iq"] as const){const p=render(<StoreInfoPage market={market} topic="shipping-returns"/>);expect(p.container.querySelector("[data-fee-table]")).toBeNull();p.unmount();}
 });
});

describe("store chooser",()=>{
 it("five stores, one tap each, each with its currency, cash on delivery and its own delivery fee; the photograph is for wide screens only",()=>{
  const {container}=render(<StoreChooser/>);
  headingsOk(container);
  for(const market of MARKETS){
   const row=container.querySelector('[data-store-link="'+market+'"]')!;
   expect(row.getAttribute("href")).toBe("/"+market);
   expect(row.textContent).toContain(customerServiceCopy[market].topStrip);
  }
  const photo=container.querySelector("[data-chooser-photo]")!;
  expect(photo.className).toMatch(/\bhidden\b/);expect(photo.className).toMatch(/\blg:block\b/);
  expect(photo.querySelector("img")!.getAttribute("loading")).toBe("lazy");
  expect(CHOOSER_PHOTO_MEDIA).toBe("(min-width: 1024px)");
 });
});

describe("not found",()=>{
 it.each(["product","section","page"] as const)("%s: one h1 inside the store's frame, with home, all products and the help centre",kind=>{
  const {container}=render(<StoreNotFound market="eg" kind={kind}/>);
  headingsOk(container);
  expect(screen.getByRole("navigation",{name:"التنقل الرئيسي"})).toBeTruthy();
  const main=container.querySelector("main")!;
  for(const href of ["/eg","/eg/search","/eg/info/help"])expect(main.querySelector('[data-store-not-found] a[href="'+href+'"]'),href).not.toBeNull();
  expect(main.textContent).toContain("404");
 });
});

describe("story page",()=>{
 it.each(MARKETS)("%s: one h1, ordered headings, every picture with a reserved size",market=>{
  const {container}=render(<StoreStoryPage market={market}/>);
  headingsOk(container);
  for(const img of container.querySelectorAll("main img")){expect(img.getAttribute("width")).toBeTruthy();expect(img.getAttribute("height")).toBeTruthy();}
 });
});

describe("search page",()=>{
 const row=(i:number,title:string):PublicListing=>({listing_id:"p"+i,slug:"p"+i,title,price_minor:String(1000*i),currency:"SAR",approved_category_slugs:["kitchen"],rank:i} as PublicListing);
 const rows=[row(1,"مطحنة قهوة يدوية"),row(2,"إبريق قهوة زجاجي"),row(3,"منظّم أدراج")];
 it("states the count once, in words that fit (results for a search, products otherwise), and draws the store's one card",()=>{
  const {container}=render(<ApprovedCatalogBrowser market="sa" products={rows} initialQuery="قهوة"/>);
  headingsOk(container);
  expect(container.querySelectorAll("[data-result-count]")).toHaveLength(1);
  expect(container.querySelector("[data-result-count]")!.textContent).toBe("نتيجتان");
  expect(container.querySelectorAll("[data-search-results] [data-product-tile]")).toHaveLength(2);
  fireEvent.change(screen.getByRole("searchbox"),{target:{value:""}});
  expect(container.querySelector("[data-result-count]")!.textContent).toBe("3 منتجات");
  expect(screen.queryByRole("button",{name:pageCopy("sa").clearFilters})).toBeNull();
 });
 it("a search with no result helps: says so once, offers every product, the assistant, sections and a few products",()=>{
  const {container}=render(<ApprovedCatalogBrowser market="sa" products={rows} initialQuery="زرافة"/>);
  headingsOk(container);
  const none=container.querySelector("[data-search-none]") as HTMLElement;
  expect(within(none).getByRole("heading",{name:"لم نجد منتجات تطابق «زرافة»"})).toBeTruthy();
  expect(container.querySelector("[data-result-count]")!.textContent).toBe("لا توجد نتائج");
  expect(none.querySelector('a[href="/sa/c/kitchen"]')).not.toBeNull();
  expect(none.querySelectorAll("[data-product-tile]").length).toBeGreaterThan(0);
  const heard=vi.fn();window.addEventListener(ASSISTANT_EVENT,heard,{once:true});
  fireEvent.click(none.querySelector("[data-ask-assistant]")!);
  expect(heard).toHaveBeenCalledTimes(1);
  fireEvent.click(within(none).getByRole("button",{name:pageCopy("sa").showAll}));
  expect(container.querySelectorAll("[data-search-results] [data-product-tile]")).toHaveLength(3);
 });
});

describe("order form",()=>{
 it.each(MARKETS)("%s: right keyboards and autofill names, and how she pays and the call said once",market=>{
  const {container}=render(<CodCheckoutForm market={market}/>);
  const field=(id:string)=>container.querySelector("#"+id)!;
  expect(field("cod-name").getAttribute("autocomplete")).toBe("name");
  expect(field("cod-phone").getAttribute("type")).toBe("tel");expect(field("cod-phone").getAttribute("inputmode")).toBe("tel");expect(field("cod-phone").getAttribute("autocomplete")).toBe("tel-national");
  expect(field("cod-city").getAttribute("autocomplete")).toBe("address-level2");
  expect(field("cod-address").getAttribute("autocomplete")).toBe("street-address");
  for(const id of ["cod-name","cod-phone","cod-city","cod-address"])expect(field(id).getAttribute("aria-required")).toBe("true");
  const facts=container.querySelector("[data-form-facts]")!,c=chromeCopy(market);
  expect([...facts.querySelectorAll("li")].map(li=>li.textContent)).toEqual([c.formCod,c.formCall,c.formNoCard]);
  expect((container.textContent??"").split(c.formCod).length-1).toBe(1);
 });
});

describe("shared page parts",()=>{
 it("the page header gives the one h1 and marks the last crumb as the page; an empty state keeps its heading level",()=>{
  const {container}=render(<><PageHeader market="ae" crumbs={[{label:"العروض",href:"/ae/offers"},{label:"عروض اليوم"}]} title="عروض الجمعة" lead="سطر"/><EmptyState title="لا شيء" body="نص"><a href="/ae">رجوع</a></EmptyState></>);
  expect(container.querySelectorAll("h1")).toHaveLength(1);
  expect(container.querySelector('[aria-current="page"]')!.textContent).toContain("عروض اليوم");
  expect(container.querySelector('nav a[href="/ae/offers"]')).not.toBeNull();
  expect(container.querySelector("h2")!.textContent).toBe("لا شيء");
 });
});
