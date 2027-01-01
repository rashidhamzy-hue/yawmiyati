import {describe,expect,it} from "vitest";
import {readFileSync,readdirSync} from "node:fs";
import {marketDictionary} from "../lib/store/dictionary";
import {freeSentence} from "../lib/store/customer-service-copy";
import {HOUSE_ADDRESS,HOUSE_SPELLING,feminineAddress} from "../../supabase/functions/_shared/brain/language-rules";

/** Words audit, 25 Dec 2026 (docs/handoff/WORDS-AUDIT-2026-12-25.md): the decisions that must not come back. */
const MARKETS=["sa","ae","om","eg","iq"] as const;
const house=(text:string)=>[...HOUSE_SPELLING,...HOUSE_ADDRESS].filter(d=>d.re.test(text)).map(d=>d.name);
describe("signals rest on our own prices and offers, or are not said",()=>{
 it("no demand or scarcity word that comes from the supplier's stock",()=>{
  for(const m of MARKETS){
   const shop=marketDictionary(m).shop as Record<string,unknown>,pages=marketDictionary(m).pages as Record<string,unknown>;
   expect(shop["trendingShelfTitle"]).toBe("جولة في السوق");expect(shop["newShelfTitle"]).toBe("أُضيف حديثًا");
   expect(shop["lowStock"]).toBeUndefined();expect(pages["mostPopular"]).toBeUndefined();expect(pages["popularNow"]).toBeUndefined();expect(pages["youMayLike"]).toBe("قد يعجبك");
   expect((shop["labelQuantity"] as (n:number)=>string)(2)).toBe("×2");expect(shop["bestValue"]).toBe("أقل سعر للقطعة");
   expect(String(shop["dailyIntro"])).not.toContain("فقط");expect(marketDictionary(m).meta.todayOffersDescription).not.toMatch(/فقط|أسعار خاصة/);
   // Free delivery is never said as if every order had it, and the progress bar is not labelled "reached".
   expect(freeSentence("200")).toBe("وإذا بلغ مجموع منتجاتك 200 أو أكثر، فالتوصيل مجاني. كل المنتجات تدخل في الحساب.");
   expect(marketDictionary(m).shop.freeDeliveryProgress).not.toBe(marketDictionary(m).shop.freeDeliveryReached);
  }
 });
 it("the product page shows no low-stock chip, and the free-delivery bar is labelled as progress",()=>{
  const page=readFileSync("src/components/store/ReleasedProductPage.tsx","utf8"),bar=readFileSync("src/components/store/FreeDeliveryBar.tsx","utf8");
  expect(page).not.toMatch(/data-stock-signal|copy\.lowStock/);expect(page).not.toContain("low_stock:");
  expect(bar).toContain("aria-label={copy.freeDeliveryProgress}");expect(bar).not.toContain("aria-label={copy.freeDeliveryReached}");
 });
});
describe("the general address, in nouns too",()=>{
 it("the dictionaries hold no feminine noun, no bare «المساعدة», no «حكاية», no tatweel",()=>{
  for(const m of MARKETS){
   const d=marketDictionary(m);
   expect(d.pages.termsNote).toContain("بصفتك مستهلكًا");expect(d.pages.privacyGroups[3]![1]).toContain("لجميع العملاء");
   expect(d.assistant.waHumanWord).toBe("موظف");expect(d.assistant.closeDialog).toBe("إغلاق المحادثة مع «هنا»");
   expect(d.pages.noMatchFor("كوب")).toBe("لم نجد منتجات تطابق «كوب»");
   expect(d.shop.sectionNames["kids"]).toBe("الأطفال والرضّع");
  }
 });
 it("the guard now fails the forms it used to let through",()=>{
  for(const wrong of ["الأسعار واحدة لجميع العميلات.","حقوقك بصفتك مستهلكة محفوظة.","اكتب «موظّفة» لنساعدك.","إغلاق المساعدة","البحث والمساعدة","من حكايتنا","لم نجد منتجات لـ«كوب»",
   "الإجمالي عند الاستلام","الأم والطفل","مطلوبة هذه الأيام","الكمية محدودة","وصل حديثًا","أسعار خاصة بهذا اليوم فقط","إذا لم تردّ نعاود الاتصال","اشتري الآن","استكشفي الأقسام"])
   expect(house(wrong),wrong).not.toEqual([]);
  for(const right of ["الأسعار واحدة لجميع العملاء.","حقوقك بصفتك مستهلكًا محفوظة.","اكتب «موظف» إذا أردت المساعدة.","مركز المساعدة","إغلاق محادثة هنا","من قصتنا","المجموع عند الاستلام","اطلب الآن","تدفع سعره فقط عند الاستلام."])
   expect(house(right),right).toEqual([]);
  // The page checker's own rule is unchanged: a product page may speak of a girl or a mother.
  expect(feminineAddress("هدية للأم، وتضغط الطفلة على الدواسة")).toEqual([]);
 });
 it("the preview pages hold no Arabic of their own: their words are in the dictionary, in the general address",()=>{
  for(const f of readdirSync("src/components/preview").filter(x=>x.endsWith(".tsx")))expect(readFileSync("src/components/preview/"+f,"utf8"),f).not.toMatch(/[\u0600-\u06ff]/);
  for(const m of MARKETS){
   const p=marketDictionary(m).preview;
   expect(p.orderNow).toBe("اطلب الآن");expect(p.addToCart).toBe("أضف إلى السلة");expect(p.sendOrder).toBe("إرسال الطلب");expect(p.doorTotal).toBe("المجموع عند الاستلام");expect(p.free).toBe("مجاني");
  }
 });
});
describe("promises the store can keep today",()=>{
 it("says nothing about a second call, a caller who knows the order number, or a WhatsApp confirmation",()=>{
  for(const m of MARKETS){
   const d=marketDictionary(m);
   // The pages say it in the store's standard Arabic; the helper in the country's dialect (owner, 28 Dec 2026), the same fact.
   expect(d.pages.terms[2]![1]).toContain("بعد إرسال الطلب تتلقّى اتصالًا على رقمك لتأكيده، ولا يُشحن الطلب قبل التأكيد.");
   expect(d.assistant.callAnswer).toMatch(/قبل التأكيد/);expect(d.assistant.callAnswer).not.toMatch(/مرة ثانية|واتساب|رقم الطلب/);
   expect(d.shop.orderKeepNumber).not.toContain("فسنذكره");expect(d.shop.privacyOrdersText).not.toContain("واتساب");
   expect(d.pages.privacyGroups[0]![1]).toContain("شريك تجهيز الطلبات وشركة التوصيل");
   expect(d.experience.heroDescription).not.toContain("كل ما تحتاج إليه العائلة");
  }
 });
 it("the top strip is the short fee with the price tags' own currency label",()=>{
  const want={sa:"التوصيل 28 ر.س لكل طلب",ae:"التوصيل 19 د.إ لكل طلب",om:"التوصيل 3 ر.ع لكل طلب",eg:"التوصيل 105 ج.م لكل طلب",iq:"التوصيل 7,000 د.ع لكل طلب"};
  for(const m of MARKETS){const s=marketDictionary(m).service;expect(s.topStripShort).toBe(want[m]+" · الدفع نقدًا عند الاستلام");}
 });
});
