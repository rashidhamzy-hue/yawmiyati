import {cleanup,render} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {readFileSync,readdirSync} from "node:fs";
import path from "node:path";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {sentencesOf,Crumbs,DoorFacts,FACT_ICON,PageHeader,QuestionList} from "../components/store/PageParts";
import {TopStrip} from "../components/store/StoreChrome";
import {marketDictionary} from "../lib/store/dictionary";
import {customerServiceCopy,topStrip} from "../lib/store/customer-service-copy";
import {FREE_DELIVERY_FROM} from "../../supabase/functions/_shared/pricing/offer-rules";
import {pageCopy} from "../lib/store/page-copy";
import {shopCopy} from "../lib/store/shop-copy";

// An ordinary day: in Ramadan and on the Eids the delivery facts add a sentence of their own, and these tests turned red from 8 February to 11 March 2027.
const ORDINARY_DAY=new Date("2027-01-20T09:00:00Z");
beforeEach(()=>{vi.useFakeTimers({toFake:["Date"],now:ORDINARY_DAY});});afterEach(()=>{vi.useRealTimers();});

/**
 * One look, one voice, one set of components (26 Dec 2026, docs/handoff/CONSISTENCY-REVIEW-2026-12-26.md). The review
 * merged the parts several hands had each drawn their own way; these tests keep them merged: a second breadcrumb, a
 * second top strip, a second icon for "cash on delivery" or a dictionary string nobody reads fails here.
 */
const MARKETS=["sa","ae","om","eg","iq"] as const;
const walk=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
const all=walk("src").map(f=>f.split(path.sep).join("/")).filter(f=>/\.tsx?$/.test(f)&&f!=="src/routeTree.gen.ts");
const isTest=(f:string)=>f.startsWith("src/test/")||/\.test\.tsx?$/.test(f);
const isDictionary=(f:string)=>/-copy\.ts$|\/market-experience\.ts$|\/market-policy-pages\.ts$|\/payment-policy\.ts$/.test(f);
// What a shopper sees: not the owner's English pages, not the offline demonstrations no store page imports, not tests.
const shopper=all.filter(f=>!isTest(f)&&!f.startsWith("src/components/owner/")&&f!=="src/routes/admin.tsx"&&f!=="src/routes/admin_.details.tsx"&&!f.startsWith("src/lib/store/simulation/"));
const source=Object.fromEntries(all.map(f=>[f,readFileSync(f,"utf8")]));
const filesWith=(pattern:RegExp,files=shopper)=>files.filter(f=>pattern.test(source[f]!));
/**
 * Three files another change was rewriting during the review; what is left to unify in them is listed in the review
 * document ("Left for the three files"). Take a file off this list when it has been brought in line.
 */
const PENDING=["src/components/store/ShopCartPage.tsx","src/components/store/ApprovedCategoryProductGrid.tsx","src/lib/store/product-media.ts"];
afterEach(cleanup);

describe("one set of components",()=>{
 it("one breadcrumb: only PageParts draws the path",()=>{
  expect(filesWith(/aria-label=\{[a-zA-Z]+\.(crumbs|crumbPath|breadcrumb)\}/)).toEqual(["src/components/store/PageParts.tsx"]);
 });
 it("one top strip: only StoreChrome draws it, and every frame uses it",()=>{
  expect(filesWith(/data-top-strip=/)).toEqual(["src/components/store/StoreChrome.tsx"]);
  for(const frame of ["src/components/store/StoreChrome.tsx","src/components/store/MarketPreview.tsx","src/components/store/StoreProductPage.tsx"])expect(source[frame],frame).toMatch(/<TopStrip market=\{market\}\/>/);
 });
 it("one list of closed questions: only PageParts draws it",()=>{
  expect(filesWith(/data-question-list=/)).toEqual(["src/components/store/PageParts.tsx"]);
 });
 it("one icon per fact: payment, delivery, the call and returns come from FACT_ICON",()=>{
  expect(Object.keys(FACT_ICON)).toEqual(["payment","delivery","call","returns"]);
  // The coin hand and the banknote both stood for cash on delivery; the banknote won, and only PageParts imports it.
  expect(filesWith(/\bHandCoins\b/)).toEqual([]);
  expect(filesWith(/\b(Banknote|PhoneCall|RotateCcw)\b/).filter(f=>!PENDING.includes(f))).toEqual(["src/components/store/PageParts.tsx"]);
 });
 it("one text link: a link that stands alone is ym-link, not underline classes written by hand",()=>{
  const byHand=/className="[^"]*inline-flex min-h-11[^"]*(?<!hover:)\bunderline\b[^"]*"/;
  expect(filesWith(byHand).filter(f=>!PENDING.includes(f))).toEqual([]);
  expect(readFileSync("src/styles.css","utf8")).toMatch(/@utility ym-link \{/);
 });
 it("no heading is sized by hand outside the hero and the wordmark",()=>{
  // ym-h1/h2/h3 and ym-display are the heading sizes (docs/DESIGN-SYSTEM.md). A product card's title is body text.
  const byHand=/<h[123][^>]*className="[^"]*\bfont-display\b[^"]*\btext-(2xl|3xl|4xl|5xl)\b/;
  expect(filesWith(byHand).filter(f=>!PENDING.includes(f))).toEqual([]);
 });
});

describe("one voice",()=>{
 it("every dictionary string is read by a page (a string nobody reads drifts from the rest)",()=>{
  const KEPT=new Set<string>();
  const dictionary=marketDictionary("sa") as unknown as Record<string,Record<string,unknown>>;
  const readers=all.filter(f=>!isTest(f));
  const unused:string[]=[];
  for(const [group,entries] of Object.entries(dictionary)){
   if(!entries||typeof entries!=="object")continue;
   for(const key of Object.keys(entries)){
    const anywhere=new RegExp("\\b"+key+"\\b"),read=new RegExp("\\??\\."+key+"\\b");
    const used=readers.some(f=>isDictionary(f)?read.test(source[f]!):anywhere.test(source[f]!));
    if(!used&&!KEPT.has(group+"."+key))unused.push(group+"."+key);
   }
  }
  expect(unused).toEqual([]);
 });
 it.each(MARKETS)("%s: the top strip, the short facts and the long facts are the country's own confirmed sentences",market=>{
  const service=customerServiceCopy[market];
  const strip=render(<TopStrip market={market}/>);
  expect(strip.container.querySelector("[data-top-strip]")!.textContent).toBe(topStrip(market,null));
  // The label is short everywhere else; a sentence says "نقدًا" (words audit, section 10), and so does the top strip
  // (owner, 26 Dec 2026: "Top strip: yes, «الدفع نقدًا عند الاستلام»").
  expect(service.paymentHeading).toBe("الدفع عند الاستلام");
  expect(topStrip(market,null)).toMatch(/^التوصيل .+ لكل طلب · الدفع نقدًا عند الاستلام$/);
  expect(topStrip(market,FREE_DELIVERY_FROM[market])).toMatch(/^الدفع نقدًا عند الاستلام · توصيل مجاني من [^·]+$/);
  expect(service.payment).toContain("نقدًا");
  cleanup();
  const door=render(<DoorFacts market={market}/>).container;
  expect([...door.querySelectorAll("[data-fact]")].map(e=>e.getAttribute("data-fact"))).toEqual(["payment","delivery","returns"]);
  expect(door.querySelector("[data-fact=payment]")!.textContent).toContain(service.paymentHeadingCash);
  expect(door.querySelector("[data-fact=returns]")!.textContent).toContain(service.returnsShort);
  // Opened in place, the row says the full sentences (the order note has its own line, so it is not said again).
  for(const s of sentencesOf(service.returns))expect(door.textContent).toContain(s);
  expect(door.querySelector("a[data-policy-link]")!.getAttribute("href")).toBe("/"+market+"/info/shipping-returns");
 });
});

describe("one thing, one name",()=>{
 // The same label kept in two dictionaries (a page's and the shop's): identical today, and they must stay identical.
 const SAME:readonly (readonly string[])[]=[
  ["shop.productDetails","pages.productDetails"],["shop.allProducts","chrome.navAll","pages.allProducts"],["shop.retry","chrome.errorRetry","pages.retry"],
  ["shop.priceRangeError","pages.priceRangeCheck"],
  ["shop.cartEmptyTitle","pages.cartTitle"],["shop.totalAtDoor","pages.totalWithShipping","preview.doorTotal"],["shop.gallery","pages.galleryLabel"],["shop.specs","pages.specsTitle"],
  ["shop.reassureCall","chrome.formCall"],["chrome.skip","pages.skip"],["shop.serviceFacts","chrome.footerShipping"],["chrome.footerHelp","pages.linkHelp"],
  ["chrome.tabHome","pages.crumbHome"],["chrome.footerBySection","pages.shopBySection"],["shop.offersNav","chrome.navOffers"],
  ["shop.offersTitle","chrome.footerOffers"],["shop.addedToCart","assistant.added"],["shop.orderNow","preview.orderNow"],
 ];
 it.each(MARKETS)("%s: a label that lives in two dictionaries reads the same in both",market=>{
  const dictionary=marketDictionary(market) as unknown as Record<string,Record<string,unknown>>;
  for(const keys of SAME){
   const values=keys.map(k=>{const [group,key]=k.split(".") as [string,string];return dictionary[group]![key];});
   for(const v of values){expect(typeof v,keys.join(" = ")).toBe("string");expect(v,keys.join(" = ")).toBe(values[0]);}
  }
 });
});

describe("five stores, one structure",()=>{
 const shape=(root:Element)=>[...root.querySelectorAll("*")].map(e=>e.tagName.toLowerCase()+[...e.attributes].filter(a=>a.name.startsWith("data-")).map(a=>"["+a.name+"]").join("")).join(" ");
 it("the shared parts draw the same elements in every store",()=>{
  const drawn=MARKETS.map(market=>{
   const {container}=render(<div>
    <PageHeader market={market} crumbs={[{label:"a",href:"/"+market+"/offers"},{label:"b"}]} title="t" lead="l"/>
    <DoorFacts market={market}/>
    <QuestionList items={[["q","a"]]}/>
   </div>);
   const s=shape(container);cleanup();return s;
  });
  // The order note is a per-country fact (customer-service-copy.ts): a store without one draws no line for it.
  // A store with one delivery sentence has nothing to open in that row, so the row is no button there.
  // So is the delivery time (owner, 26 Dec 2026): a store with a confirmed time shows its full sentence in the fold.
  const plainRow=(s:string)=>s.replace(/ li\[data-fact\](?: details\[data-fact-more\] summary| div) svg path path path circle circle span span span\[data-fact-short\](?: span svg path div\[data-fact-full\])? span(?= li)| li\[data-fact\](?: details\[data-fact-more\] summary| div) svg path path path circle circle span span span\[data-fact-short\](?: span svg path div\[data-fact-full\])?(?: span)?/," delivery-row");
  const withoutNote=(s:string)=>plainRow(s.replaceAll(" span[data-order-note]","").replaceAll(" p[data-delivery-full]",""));
  for(const s of drawn)expect(withoutNote(s)).toBe(withoutNote(drawn[0]!));
 });
 it.each(MARKETS)("%s: the path starts at home, links its steps and ends with the page itself",market=>{
  const {container}=render(<Crumbs market={market} crumbs={[{label:"القسم",href:"/"+market+"/c/kitchen"},{label:"المنتج"}]}/>);
  const nav=container.querySelector("nav")!;
  expect(nav.getAttribute("aria-label")).toBe(pageCopy(market).crumbs);
  expect([...nav.querySelectorAll("a")].map(a=>[a.getAttribute("href"),a.textContent])).toEqual([["/"+market,pageCopy(market).crumbHome],["/"+market+"/c/kitchen","القسم"]]);
  expect(nav.querySelector("[aria-current=page]")!.textContent).toBe("المنتج");
  expect(shopCopy(market).brand).not.toBe(pageCopy(market).crumbHome);
 });
});
