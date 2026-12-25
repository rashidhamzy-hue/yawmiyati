import {describe,it,expect,vi} from "vitest";
import {readFileSync} from "node:fs";
import {render} from "@testing-library/react";
import type {MarketCode} from "../lib/store/markets";
import {MarketPreview} from "../components/store/MarketPreview";
import {StoreInfoPage,type InfoTopic} from "../components/store/StoreInfoPage";
import {StoreCommerceGuard} from "../components/store/StoreCommerceGuard";
import {marketExperience} from "../lib/store/market-experience";
import {brandStory} from "../lib/store/brand-story";
import {customerServiceCopy} from "../lib/store/customer-service-copy";
import {marketPolicyPages} from "../lib/store/market-policy-pages";
import {saudiShippingPage} from "../lib/store/saudi-commerce-content";
import {historicSupplierTerms} from "../lib/store/historic-supplier-terms";
import {egyptScreenshotShippingEvidence} from "../lib/store/egypt-shipping-evidence";
import {localShopAnswer} from "../lib/store/shop-assistant";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));

const markets=["sa","ae","om","eg","iq"] as const;
const topics:readonly InfoTopic[]=["help","privacy","terms","shipping-returns"];
const banned=/المتوقعة|المتوقع|سيكون متاح|سيتم نشر|ستظهر الشروط|سنوضح|بنوضح|هنوضح|راح يتوفر|عند بدء استقبال الطلبات|بدء استقبال الطلبات|قبل بدء الطلبات|مع بدء الطلبات|مع تشغيل الطلبات|المورّد السابق|المورد السابق|الشحن الإرشادي|إرشادي|تقديرات سابقة|Taager|Zambeel|TasteWP/i;
const fees={sa:"28",ae:"19",om:"3",eg:"95",iq:"7,000"} as const;

describe("M9 consistent five-market customer language",()=>{
 it.each(markets)("%s: homepage shipping, payments, FAQ and highlights use evergreen copy",market=>{
  const {container}=render(<MarketPreview market={market}/>);
  const text=container.textContent??"";
  expect(text).toContain("يومياتي");
  expect(container.querySelector("#questions")?.textContent).toContain(customerServiceCopy[market].payment);
  expect(text).not.toMatch(banned);
  expect(text).toContain(fees[market]);
  expect(text).toMatch(/الشحن|التوصيل/);
  expect(text).not.toMatch(/طلبك مؤكد|تم الدفع|تم شحن طلبك/);
 });
 it.each(markets.flatMap(market=>topics.map(topic=>({market,topic}))))("$market $topic: no supplier quotes, future-launch filler, or invented policy",({market,topic})=>{
  const {container}=render(<StoreInfoPage market={market} topic={topic}/>);
  const text=container.textContent??"";
  expect(text).not.toMatch(banned);
  if(topic==="shipping-returns")expect(text).toContain(fees[market]);
  if(topic==="shipping-returns")expect(text).toMatch(/استرجاع|إرجاع/);
 });
 it.each(markets.flatMap(market=>(["cart","checkout","order"] as const).map(type=>({market,type}))))("$market $type: explicit non-transactional guard remains",({market,type})=>{
  const {container}=render(<StoreCommerceGuard market={market} type={type}/>);
  expect(container.textContent).not.toMatch(banned);
  expect(container.textContent).not.toMatch(/تم الدفع بنجاح|طلبك مؤكد|تم إرسال طلبك/);
  if(type!=="order")expect(container.textContent).toContain(customerServiceCopy[market].preCheckoutNotice);
 });
 it.each(markets)("%s: source modules and local assistant agree without unverified price",market=>{
  const c=customerServiceCopy[market];
  expect(JSON.stringify(c)).not.toMatch(banned);
  expect(c.paymentHeading).toBe("الدفع عند الاستلام");
  expect(c.payment).toBe("الدفع نقدًا عند الاستلام فقط. الدفع الإلكتروني غير متاح عبر الموقع.");
  for(const question of ["هل الدفع أونلاين متاح؟","هل تقبلون البطاقة عند الباب؟","Apple Pay available?"])
   expect(localShopAnswer(question,market,[])).toBe(c.payment);
  const page=market==="sa"?saudiShippingPage:marketPolicyPages[market];
  expect(JSON.stringify([page,marketExperience[market],brandStory[market]])).not.toMatch(banned);
  expect(localShopAnswer("كم رسوم الشحن؟",market,[])).toContain(c.shipping);
  expect(localShopAnswer("كيف الاسترجاع؟",market,[])).toContain(c.returns);
  expect(localShopAnswer("هل الدفع عند الاستلام؟",market,[])).toContain(c.payment);
  expect(localShopAnswer("كم رسوم الشحن؟",market,[])).toContain(fees[market]);
 });
 it.each(markets)("%s homepage metadata has no source-specific coming-soon narration",market=>{
  const route=readFileSync("src/routes/"+market+".index.tsx","utf8");
  expect(route).not.toMatch(/التصفح متاح والشراء لم يُفعّل بعد|المتوقعة|المتوقع|سيتم نشر|سيكون متاحاً/);
  // The robots tag comes from the one indexing switch (src/test/indexing-switch.test.ts proves what it answers).
  expect(route).toContain('{name:"robots",content:pageRobots("/'+market+'")}');
 });
 it("retains internal shipping evidence and refuses to market it as confirmed customer price",()=>{
  const t=historicSupplierTerms;
  expect([t.sa.shippingQuote?.amount,t.ae.shippingQuote?.amount,t.om.shippingQuote?.amount,t.iq.shippingQuote?.amount])
   .toEqual(["28","19","3","7000"]);
  expect(Object.values(t).every(x=>x.status==="historic_unverified"&&!x.customerPriceAuthorized)).toBe(true);
  expect(egyptScreenshotShippingEvidence.customerPriceAuthorized).toBe(false);
  expect(egyptScreenshotShippingEvidence.bands).toHaveLength(3);
 });
});
