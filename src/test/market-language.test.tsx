import {cleanup,render} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import {markets,type MarketCode} from "../lib/store/markets";
import {marketDictionary} from "../lib/store/dictionary";
import {chromeCopy,marketFromPath} from "../lib/store/chrome-copy";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"https://sample.invalid",key:"fixture"})}));
vi.mock("../lib/store/public-catalog",async load=>({...(await load<typeof import("../lib/store/public-catalog")>()),fetchPublicCatalog:async()=>[]}));
import {BRAND} from "../lib/brand";
import {MarketPreview} from "../components/store/MarketPreview";
import {StoreCommerceGuard} from "../components/store/StoreCommerceGuard";
import {StoreCategoryPage} from "../components/store/StoreCategoryPage";

afterEach(cleanup);
const all=Object.keys(markets) as MarketCode[];
const visible=(el:HTMLElement)=>{el.querySelectorAll("script,style,svg").forEach(n=>n.remove());return el.textContent??"";};
describe("every storefront speaks the same clear Arabic",()=>{
 it.each(all)("renders no Latin words on the home, section, cart and order pages of %s",market=>{
  for(const page of [<MarketPreview market={market}/>,<StoreCategoryPage market={market} slug="kitchen"/>,<StoreCommerceGuard market={market} type="cart"/>,<StoreCommerceGuard market={market} type="checkout"/>]){
   const {container,unmount}=render(page);
   expect(visible(container).replaceAll(BRAND.contact,"").match(/[A-Za-z]{3,}/g)??[]).toEqual([]);
   unmount();
  }
 });
 it("uses the same words in every market and changes only local facts",()=>{
  expect(chromeCopy("eg").formPhone).toBe("رقم الموبايل");expect(chromeCopy("sa").formPhone).toBe("رقم الجوال");
  expect(chromeCopy("ae").formPhone).toBe("رقم الجوال");expect(chromeCopy("om").formPhone).toBe("رقم الجوال");expect(chromeCopy("iq").formPhone).toBe("رقم الموبايل");
  for(const key of ["notFoundTitle","openSearch","errorBody","consentQuestion","formCall"] as const)expect(new Set(all.map(m=>chromeCopy(m)[key])).size).toBe(1);
  for(const key of ["orderNow","addToCart","cartEmptyTitle","orderRefused","relatedTitle"] as const)expect(new Set(all.map(m=>marketDictionary(m).shop[key])).size).toBe(1);
  expect(marketDictionary("ae").shop.destination).toBe("الإمارة");expect(marketDictionary("eg").shop.destination).toBe("المحافظة");
  expect(marketFromPath("/iq/p/x")).toBe("iq");expect(marketFromPath("/admin")).toBe("sa");expect(marketFromPath("/")).toBe("sa");
 });
});

import {pageCopy as pagesOf} from "../lib/store/page-copy";
import {StoreInfoPage as InfoPage} from "../components/store/StoreInfoPage";
import {StoreCategoryPage as SectionPage} from "../components/store/StoreCategoryPage";
import {render as renderPage,cleanup as cleanPage} from "@testing-library/react";
describe("page words come from the market dictionary (session 4)",()=>{
 it("the help page answers with the store's published facts, and never a note to ourselves",()=>{
  for(const m of ["sa","ae","om","eg","iq"] as const){
   const pc=pagesOf(m),{container}=renderPage(<InfoPage market={m} topic="help"/>);
   expect(container.querySelector("h1")!.textContent).toBe(pc.helpTitle);
   expect(container.querySelectorAll("main details")).toHaveLength(9);
   expect(container.textContent).toContain(pc.helpFamily[0]);
   expect(container.textContent).not.toMatch(/يجب توضيح|إشعار الخصوصية الخاص بالخدمة|بيانات معتمدة/);
   cleanPage();
  }
  expect(pagesOf("eg").questionTitles.pay).toBe("كيف أدفع؟");expect(pagesOf("iq").questionTitles.pay).toBe("كيف أدفع؟");
 });
 it("privacy says what is true: order data for delivery only, no account, one record for the service, consent before tracking and before marketing",()=>{
  const {container}=renderPage(<InfoPage market="ae" topic="privacy"/>);
  for(const t of ["بيانات الطلب","لا حساب ولا بيانات بطاقة","رسائلك إلينا","سجلّ العميل","ما لا نسأل عنه ولا نخمّنه","العروض والإعلانات بموافقتك فقط","قياس التصفّح","مختارات لك","ما تتذكّره «هنا»"])expect(container.textContent).toContain(t);
  // "Picked for you" since 31 Dec 2026. The customer record, what is never asked and the two consent boxes since 31 Dec 2026 (they took the place of "no profile", which the record would make untrue).
  // Before: nine groups (what she typed before sending since 30 Dec 2026, the message form since 27 Dec 2026, the hashed phone and ad measurement since 26 Dec 2026) and the phone-number note, as open sections since 25 Dec 2026 (nothing to read is behind a tap).
  expect(container.textContent).toContain("رقم الهاتف وقياس الإعلانات");
  expect(container.querySelectorAll("main [data-info-section]")).toHaveLength(17);expect(container.querySelectorAll("main details")).toHaveLength(0);
  cleanPage();
 });
 it("a section page opens with what the section holds and ends with the buyer's questions and links onward",()=>{
  const {container}=renderPage(<SectionPage market="eg" slug="kids"/>);
  expect(container.querySelector("[data-section-intro]")!.textContent).toBe(pagesOf("eg").sectionIntro.kids);
  const q=container.querySelector("[data-section-questions]")!;
  expect(q.querySelectorAll("details")).toHaveLength(5);expect(q.textContent).toContain("كم رسوم التوصيل؟");
  expect([...q.querySelectorAll("a")].map(a=>a.getAttribute("href"))).toEqual(["/eg/offers","/eg/info/shipping-returns"]);
  cleanPage();
 });
});
