// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,render} from "@testing-library/react";
import {existsSync,readdirSync,readFileSync,statSync} from "node:fs";
import path from "node:path";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {StoreFooter,StoreHeader,TopStrip} from "../components/store/StoreChrome";
import {StoreInfoPage} from "../components/store/StoreInfoPage";
import {StoreNotFound} from "../components/store/StoreNotFound";
import {StoreChooser} from "../components/store/StoreChooser";
import {DoorFacts} from "../components/store/PageParts";
import {marketDictionary} from "../lib/store/dictionary";
import {customerServiceCopy,topStrip} from "../lib/store/customer-service-copy";
import {FREE_DELIVERY_FROM} from "../../supabase/functions/_shared/pricing/offer-rules";
import {commerceFacts} from "../lib/seo/commerce-facts";
import {llmsTxt,marketSitemapXml,storeFacts} from "../lib/seo/endpoints";
import {organizationNode,websiteNode} from "../lib/seo/structured-data";
import {assistantAnswer} from "../lib/store/shop-assistant";
import {sameSpotIn} from "../lib/store/visitor-country";
import {pageContext} from "../lib/analytics/page-context";
import {ADS_HASHED_CONTACT,ADS_LIVE} from "../lib/analytics/ads-switch";
import type {MarketCode} from "../lib/store/markets";

// An ordinary day: in Ramadan and on the Eids the delivery facts add a sentence of their own, and these tests turned red from 8 February to 11 March 2027.
const ORDINARY_DAY=new Date("2027-01-20T09:00:00Z");
beforeEach(()=>{vi.useFakeTimers({toFake:["Date"],now:ORDINARY_DAY});});afterEach(()=>{vi.useRealTimers();});

/**
 * The owner's decisions of 26 December 2026, in his words:
 *  A. "Remove the story" (replaced on 1 January 2027: a new, true story on the About page and in story-copy.ts; the old origin story, its page and its address stay gone)
 *  B. "Delivery times from the 20 November supplier-policy file: yes, treat them as confirmed, shown as 'usually X–Y days'."
 *  C. "Keep «وحقوقك النظامية محفوظة» in the Saudi returns sentence."
 *  D. "Hashed phone to ad platforms at purchase: yes, hashed only, and say so on the privacy page."
 *  E. "Top strip: yes, «الدفع نقدًا عند الاستلام»."
 */
const MARKETS:readonly MarketCode[]=["sa","ae","om","eg","iq"];
const root=path.resolve(__dirname,"../..");
const walk=(dir:string):string[]=>readdirSync(dir).flatMap(n=>{const p=path.join(dir,n);return statSync(p).isDirectory()?walk(p):[p];});
const strings=(value:unknown,out:string[]=[]):string[]=>{
 if(typeof value==="string")out.push(value);
 else if(typeof value==="function"){try{out.push(String((value as (...a:unknown[])=>unknown)("3",5)));}catch{/* needs other arguments */}}
 else if(Array.isArray(value))value.forEach(v=>strings(v,out));
 else if(value&&typeof value==="object")Object.values(value).forEach(v=>strings(v,out));
 return out;
};
// The origin story and everything that was derived from it: the claim, its headings, its links.
const ORIGIN=/قصتنا|قصة سوق هنا|كيف بدأت|بدأت سوق هنا|بدأنا نحكي|مساحةً? للمحتوى|للمحتوى والأفكار|البداية فكرة|من الإلهام إلى الاختيار|أين أجد ما أعجبني|Our story|began as|content space/;
const reader=async()=>[];
afterEach(cleanup);

describe("A. the old origin story is gone",()=>{
 it("no route, page, dictionary or link of the story is left in the source",()=>{
  for(const m of MARKETS)expect(existsSync(path.join(root,"src/routes",m+".story.tsx")),m).toBe(false);
  expect(existsSync(path.join(root,"src/lib/store/brand-story.ts"))).toBe(false);
  expect(existsSync(path.join(root,"src/components/store/StoreStoryPage.tsx"))).toBe(false);
  // The generated route tree (the build runs before the tests) knows no story address: /sa/story is an unknown address
  // inside the store, which answers 404 (scripts/browser-qa.cjs asserts the status in a real browser).
  expect(readFileSync(path.join(root,"src/routeTree.gen.ts"),"utf8")).not.toMatch(/story/i);
  const source=walk(path.join(root,"src")).filter(f=>/\.(tsx?|css)$/.test(f)&&!f.includes(path.join("src","test")+path.sep));
  for(const f of source){const text=readFileSync(f,"utf8");expect(/["'`/]story\b(?!-copy)|brandStory|StoreStoryPage|storyPageMetadata|navStory|id="story"/.test(text),path.relative(root,f)).toBe(false);}
 });
 it.each(MARKETS)("%s: no word of the dictionary tells the origin story or names it",market=>{
  const d=marketDictionary(market);
  expect(strings(d).filter(s=>ORIGIN.test(s))).toEqual([]);
  expect(JSON.stringify(Object.keys(d.experience))).not.toMatch(/story/i);expect(JSON.stringify(Object.keys(d.pages))).not.toMatch(/story|journey/i);
  expect(JSON.stringify(Object.keys(d.chrome))).not.toMatch(/story/i);expect(JSON.stringify(Object.keys(d.meta))).not.toMatch(/story/i);
 });
 it.each(MARKETS)("%s: header, footer, help page, 404 and the store chooser neither link to it nor tell it",market=>{
  (globalThis as {__path?:string}).__path="/"+market;
  const views=[render(<StoreHeader market={market}/>),render(<StoreFooter market={market}/>),render(<StoreInfoPage market={market} topic="help"/>),render(<StoreNotFound market={market} kind="page"/>),render(<StoreChooser/>)];
  for(const v of views){
   expect(Array.from(v.container.querySelectorAll("a")).map(a=>a.getAttribute("href")).filter(h=>/story/.test(h??""))).toEqual([]);
   expect(v.container.textContent).not.toMatch(ORIGIN);
  }
 });
 it("sitemaps, llms.txt, store facts, structured data and the assistant: no story address and no origin claim",async()=>{
  const llms=await llmsTxt(reader);
  expect(llms).not.toMatch(/\/story/);expect(llms).not.toMatch(ORIGIN);
  // What the store IS stays: what it sells, cash on delivery, one store per country.
  expect(llms).toContain("cash on delivery");
  for(const m of MARKETS){
   const xml=await marketSitemapXml(m,reader,reader);
   expect(xml).not.toMatch(/story/);expect(xml).toContain(`<loc>https://souqhana.com/${m}/info/help</loc>`);
   expect(JSON.stringify(storeFacts(m))).not.toMatch(ORIGIN);
   expect(JSON.stringify(websiteNode(m))).not.toMatch(ORIGIN);
   for(const q of ["ما قصة سوق هنا؟","كيف بدأت سوق هنا؟","من أنتم؟","حدثني عن قصتكم"])expect(assistantAnswer(q,m,[]).text,q).not.toMatch(ORIGIN);
   // "Your store" from an old story address leads to that store's home, and analytics has no story page type.
   expect(sameSpotIn(m,"/sa/story")).toBe("/"+m);expect(pageContext("/"+m+"/story").page_type).toBe("other");
  }
  const org=organizationNode() as Record<string,unknown>;
  for(const key of ["description","about","foundingDate","founder","slogan","knowsAbout"])expect(org,key).not.toHaveProperty(key);
  expect(JSON.stringify(org)).not.toMatch(ORIGIN);
 });
 it("the live checks no longer expect a story page",()=>{
  expect(readFileSync(path.join(root,"scripts/browser-qa.cjs"),"utf8")).toMatch(/story\?\.status\(\),404/);
  for(const f of ["scripts/design-qa.cjs","scripts/local-shop/speed.mjs","scripts/sentry-smoke.cjs",".github/workflows/lighthouse-staging.yml",".github/workflows/lighthouse-compare.yml"])expect(readFileSync(path.join(root,f),"utf8"),f).not.toMatch(/\/story/);
 });
});

describe("B. delivery times: the 20 Nov 2026 supplier-policy file, confirmed by the owner, as a usual time",()=>{
 const full={
  sa:"بعد تأكيد الطلب، يصل عادةً خلال يومين إلى 3 أيام في الرياض وجدة والدمام، وخلال 4 إلى 5 أيام في بقية المناطق.",
  ae:"بعد تأكيد الطلب، يصل عادةً خلال 24 إلى 48 ساعة.",
  eg:"بعد تأكيد الطلب، يصل عادةً خلال يومَي عمل في القاهرة والجيزة والإسكندرية، وخلال 3 أيام عمل في الوجه البحري والقليوبية، وخلال يومين إلى 5 أيام عمل في بقية الوجهات.",
 } as const;
 const short={sa:"يصل الطلب عادةً خلال يومين إلى 5 أيام",ae:"يصل الطلب عادةً خلال 24 إلى 48 ساعة",eg:"يصل الطلب عادةً خلال يومين إلى 5 أيام عمل"} as const;
 it("one full sentence and one short form per country, with the file's numbers",()=>{
  for(const m of ["sa","ae","eg"] as const){
   const s=customerServiceCopy[m];
   expect(s.delivery).toBe(full[m]);expect(s.deliveryShort).toBe(short[m]);
   for(const t of [s.delivery,s.deliveryShort]){expect(t).toContain("عادةً");expect(t).not.toMatch(/مضمون|نضمن|ضمان|حتمًا|بالتأكيد|فوري/);}
  }
  // The short form is the whole range of the full sentence, and structured data states the same range.
  expect([commerceFacts.sa.deliveryDays,commerceFacts.ae.deliveryDays,commerceFacts.eg.deliveryDays]).toEqual([{min:2,max:5},{min:1,max:2},{min:2,max:5}]);
  // The record itself is in the repository and says these numbers.
  const record=readFileSync(path.join(root,"docs/archive/SUPPLIER-POLICIES-2026-11-20.md"),"utf8");
  expect(record).toContain("**2–3 days** for Riyadh, Jeddah, Dammam; **4–5 days** for other areas");expect(record).toContain("delivery **24–48 hours**");
  expect(record).toContain("Cairo/Giza/Alexandria **2 working days**, Lower Egypt/Qalyubia **3 working days**, Upper Egypt/Sinai/Matrouh/Red Sea **2–5 working days**");
  expect(readFileSync(path.join(root,"src/lib/store/customer-service-copy.ts"),"utf8")).toMatch(/SUPPLIER-POLICIES-2026-11-20\.md, confirmed by\n? ?\*? ?the owner on 26 Dec 2026/);
 });
 it("Oman and Iraq: the file gives no time, so none is shown, in either form",()=>{
  for(const m of ["om","iq"] as const){
   const s=customerServiceCopy[m];
   expect(s.deliveryShort).toBe("");expect(commerceFacts[m].deliveryDays).toBeNull();
   expect(s.delivery).not.toMatch(/\d|يومين|يومَي|يوم واحد|ساعة|عادةً/);
  }
 });
 it.each(MARKETS)("%s: the facts box of a selling page shows the short form in its row and the full sentence in its fold",market=>{
  const s=customerServiceCopy[market],box=render(<DoorFacts market={market}/>).container;
  const row=box.querySelector("[data-fact=delivery] [data-fact-short]")!;
  expect(row.textContent).toBe(s.deliveryShort||s.delivery);
  const full=box.querySelector("[data-fact=delivery] [data-fact-full]");
  if(s.deliveryShort)expect(full!.querySelector("p")!.textContent).toBe(s.delivery);
  // One sentence only (Oman, Iraq): it stays in the row, and what opens does not say it again.
  else{expect(row.className).not.toContain("group-open:hidden");expect(full?.textContent??"").not.toContain(s.delivery);}
  // Every other place states the one full sentence: the questions, the policy page, the assistant, the machine-readable facts.
  const d=marketDictionary(market);
  expect(d.experience.questions.some(q=>q.answer.includes(s.delivery))).toBe(true);
  expect(d.policyPage.groups.find(g=>g[0]==="متى يصل الطلب؟")![1]).toBe(s.delivery);
  expect(assistantAnswer("متى يصل الطلب؟",market,[]).text).toContain(s.delivery);
  expect(storeFacts(market).delivery).toBe(s.delivery);
 });
});

describe("B2. on a holiday the facts add that it may take longer, and change nothing else",()=>{
 it.each(MARKETS)("%s: a day in Ramadan",market=>{
  vi.setSystemTime(new Date("2027-02-20T09:00:00Z"));
  const box=render(<DoorFacts market={market}/>).container;
  expect(box.textContent).toContain("في شهر رمضان قد يستغرق التوصيل وقتًا أطول من المعتاد.");expect(box.textContent).toContain(customerServiceCopy[market].delivery);
 });
});

describe("C. the Saudi returns sentence keeps the shopper's legal rights",()=>{
 it("«وحقوقك النظامية محفوظة» is still there, word for word",()=>{
  expect(customerServiceCopy.sa.returns).toBe("يمكنك طلب الاسترجاع خلال 7 أيام من استلام الطلب. احتفظ برقم الطلب، وحقوقك النظامية محفوظة.");
  expect(readFileSync(path.join(root,"README.md"),"utf8")).toContain("وحقوقك النظامية محفوظة");
 });
});

describe("D. the hashed phone, at purchase, and the privacy page says so",()=>{
 it("the lock is on and the launch switch is still off: nothing is sent today",()=>{
  expect(ADS_HASHED_CONTACT).toBe(true);expect(ADS_LIVE).toBe(false);
 });
 it.each(MARKETS)("%s: the privacy page states what is shared, with whom, when, and what is not",market=>{
  const group=marketDictionary(market).pages.privacyGroups.find(g=>g[0]==="رقم الهاتف وقياس الإعلانات")!;
  expect(group).toBeDefined();
  const text=group[1];
  for(const part of ["عندما نعلن","سناب شات","ميتا","عند إرسال طلبك","رمزًا مشفّرًا لرقم هاتفك","تقارنه المنصة بأرقام مستخدميها","لا نشارك الرقم نفسه ولا الاسم ولا العنوان","إلا بعد موافقتك","ويمكنك الرفض"])expect(text,part).toContain(part);
  const page=render(<StoreInfoPage market={market} topic="privacy"/>).container;
  expect(page.textContent).toContain(text);
 });
 it("the code sends what the sentence says: the phone alone, hashed, from the server routes only",()=>{
  const read=(f:string)=>readFileSync(path.join(root,"src/lib/analytics",f),"utf8");
  // Browser: the phone alone goes to our own route, with a purchase, for a visitor who accepted.
  for(const f of ["meta-events.ts","snap-events.ts"]){expect(read(f)).toContain("customer:{phone:held.phone.slice(0,40)}");expect(read(f)).not.toMatch(/held\.name|customer:\{[^}]*name/);expect(read(f)).toMatch(/consent!=="granted"/);}
  // Server: only `customer.phone` is read, and only through the hashing function.
  expect(read("meta-capi.server.ts")).toContain('hashedContact(market,{phone:customer["phone"]})');expect(read("snap-capi.server.ts")).toContain('snapHashedContact(market,{phone:customer["phone"]})');
  for(const f of ["meta-capi.server.ts","snap-capi.server.ts","meta-hash.ts","snap-hash.ts","meta-order-status.ts"])expect(read(f),f).not.toMatch(/customer\["(?:name|email|address)"\]|\bfn\b|\bln\b|\bem\b|name:change\.name/);
 });
});

describe("E. the top strip is one line with two facts: cash at the door, and the amount delivery is free from",()=>{
 const want={sa:["التوصيل 28 ر.س لكل طلب","239 ر.س"],ae:["التوصيل 19 د.إ لكل طلب","159 د.إ"],om:["التوصيل 3 ر.ع لكل طلب","24.900 ر.ع"],eg:["التوصيل 105 ج.م لكل طلب","999 ج.م"],iq:["التوصيل 7,000 د.ع لكل طلب","59,000 د.ع"]} as const;
 it.each(MARKETS)("%s: the owner's words (26 Dec 2026, evening); without a known amount it says only what is certain",market=>{
  const [fee,free]=want[market],cash="الدفع نقدًا عند الاستلام";
  expect(topStrip(market,FREE_DELIVERY_FROM[market])).toBe(cash+" · توصيل مجاني من "+free);
  expect(render(<TopStrip market={market}/>).container.querySelector("[data-top-strip]")!.textContent).toBe([fee,cash].join(" · "));
  expect(customerServiceCopy[market].paymentHeading).toBe("الدفع عند الاستلام");
 });
});
