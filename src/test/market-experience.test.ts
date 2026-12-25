import {describe,expect,it} from "vitest";
import {marketExperience} from "../lib/store/market-experience";
import {markets} from "../lib/store/markets";
describe("country-specific editorial experience",()=>{
 it("defines precisely five distinct market narratives and valid local category slugs",()=>{
  const codes=Object.keys(markets);
  expect(Object.keys(marketExperience).sort()).toEqual(codes.sort());
  // One language rule since 29 Nov 2026: the same words in every market, a different photograph and section order.
  expect(new Set(codes.map(code=>marketExperience[code as keyof typeof marketExperience].heroStart))).toHaveProperty("size",1);
  expect(new Set(codes.map(code=>marketExperience[code as keyof typeof marketExperience].eyebrow)).size).toBe(5);
  expect(new Set(codes.map(code=>marketExperience[code as keyof typeof marketExperience].heroImage)).size).toBe(5);
  for(const market of codes){
   const cfg=marketExperience[market as keyof typeof marketExperience];
   expect(cfg.categoryOrder).toHaveLength(11);
   expect(new Set(cfg.categoryOrder).size).toBe(11);
   expect(cfg.categoryOrder.every(slug=>Object.hasOwn(cfg.categoryCaptions,slug))).toBe(true);
   expect(cfg.questions.every(q=>Boolean(q.question.trim())&&Boolean(q.answer.trim()))).toBe(true);
   for(const field of ["discoveryNote","beautyLinkLabel","homeLinkLabel","faqEyebrow","storyLinkLabel","storyBrowseLabel"] as const){expect(cfg[field].trim().length).toBeGreaterThan(3);}
  }
 });
 it("preserves established Saudi hero and localized other-market CTAs",()=>{
  expect(marketExperience.sa.heroStart).toBe("كل ما يحتاج إليه بيتك");
  expect(marketExperience.sa.searchCta).toBe("ابحث عمّا تريد");
  for(const m of ["ae","om","eg","iq"] as const){
   expect(marketExperience[m].searchCta).toBe(marketExperience.sa.searchCta);
   expect(marketExperience[m].discoverDescription).toBe(marketExperience.sa.discoverDescription);
   expect(JSON.stringify(marketExperience[m])).not.toMatch(/[چگ]|اللي|شنو|إيه|ودّج/);
  }
  expect(marketExperience.eg.questions[2]!.question).toBe("هل الأسعار بالجنيه المصري؟");
  expect(marketExperience.iq.faqDescription).toContain("العراق");
 });
 it("contains no invented shipping guarantees or payment brand promises",()=>{
  const text=JSON.stringify(marketExperience);
  for(const banned of ["تابي","تمارا","Apple Pay","مدى","توصيل مجاني","تاچر","تاجر"]){
   expect(text).not.toContain(banned);
  }
 });
});
