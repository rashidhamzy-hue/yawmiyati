import {describe,expect,it} from "vitest";
import {BANNED_DIALECT,BANNED_WORDING,HOUSE_ADDRESS,HOUSE_SPELLING,SPELLING,feminineAddress} from "../../supabase/functions/_shared/brain/language-rules";
import {sectionGuide} from "@/lib/store/section-guides";
import {guideWords} from "@/lib/store/section-guides/words";
import {ADVICE,QUESTIONS} from "@/lib/store/section-guides/advice";
import {PUBLIC_CATEGORY_SLUGS} from "@/lib/store/public-catalog";
import {MARKET_CODES,sharedPageLinks} from "@/lib/seo/site";
import {NOT_LISTED,storesWith} from "@/lib/seo/section-stores";
import {marketSitemapXml,robotsTxt,WELCOME_BOTS} from "@/lib/seo/endpoints";

const all=(await Promise.all(MARKET_CODES.flatMap(m=>PUBLIC_CATEGORY_SLUGS.map(async s=>({m,s,g:(await sectionGuide(m,s))!})))));
const words=(t:string)=>t.trim().split(/\s+/).length;
describe("the guide of a section page",()=>{
 it("stands in every section of every store: 80 to 120 words, three questions",()=>{
  expect(all).toHaveLength(55);
  for(const {m,s,g} of all){const n=words(g.intro.join(" "));expect(n,`${m}/${s}: ${n} words`).toBeGreaterThanOrEqual(80);expect(n,`${m}/${s}: ${n} words`).toBeLessThanOrEqual(120);expect(new Set(g.questions.map(q=>q[0])).size,m+s).toBe(3);}
 });
 it("no two stores and no two sections open with the same words",()=>{expect(new Set(all.map(x=>x.g.intro[0])).size).toBe(55);});
 it("every word follows the store's language rules, in Saudi Arabia too: no price, no saving, no cure, no promise",()=>{
  const texts=[...all.flatMap(({m,s,g})=>[...g.intro,...g.questions.flat()].map(t=>[m+"/"+s,t] as const)),...Object.entries(ADVICE),...Object.values(QUESTIONS).flatMap(b=>Object.entries(b).flatMap(([k,x])=>[[k,x.q],[k,x.a]] as [string,string][])),["questions",guideWords.questions]] as const;
  const bad:string[]=[];
  for(const [where,t] of texts){
   for(const [re,why] of BANNED_WORDING)if(re.test(t))bad.push(`${where}: ${why}: ${t}`);
   for(const d of [...BANNED_DIALECT,...SPELLING,...HOUSE_SPELLING,...HOUSE_ADDRESS]){const hit=t.match(d.re);if(hit)bad.push(`${where}: ${d.name} "${hit[0]}" → ${d.say}`);}
   for(const w of feminineAddress(t))bad.push(`${where}: feminine ${w}`);
   if(/خصم|تخفيض|وفّر|توفير المال|أرخص|أقل سعر|٪|%|يعالج|يشفي|مضمون|الأصلي|!|—|حكاية/u.test(t))bad.push(`${where}: a word these texts do without: ${t}`);
  }
  expect([...new Set(bad)]).toEqual([]);
 });
 it("an address that names no section has no guide",async()=>{expect(await sectionGuide("sa","garden")).toBeNull();expect(await sectionGuide("sa","constructor")).toBeNull();});
});
describe("another country's version is named only where that store has the page",()=>{
 it("pages and sitemaps read the same list, both ways",()=>{
  for(const s of PUBLIC_CATEGORY_SLUGS){const stores=storesWith("/c/"+s);
   for(const m of MARKET_CODES){const alt=sharedPageLinks(m,"/c/"+s).filter(l=>l.rel==="alternate");expect(alt).toHaveLength(stores.includes(m)?stores.length+1:0);}}
  expect(storesWith("/c/kids")).toEqual(["sa","ae","eg","iq"]);expect(storesWith("")).toHaveLength(5);expect(storesWith("/offers")).toHaveLength(5);
  // The default store is the fallback of every shared page, so it must have them all.
  for(const out of Object.values(NOT_LISTED))expect(out).not.toContain("sa");
 });
 it("the sitemap of a store names no section page of a store without it",async()=>{
  const xml=await marketSitemapXml("sa",async()=>[1,2,3].map(n=>({listing_id:"k"+n,slug:"kids-"+n,title:"لعبة "+n,price_minor:"1000",currency:"SAR",approved_category_slugs:["kids"]})) as never,async()=>[]);
  const url=/<url><loc>[^<]*\/sa\/c\/kids<\/loc>.*?<\/url>/.exec(xml)![0];
  expect(url).toContain('hreflang="ar-AE"');expect(url).not.toContain("ar-OM");
 });
});
describe("robots.txt while the store is closed to search engines",()=>{
 it("names nobody and closes everything",()=>{for(const b of WELCOME_BOTS)expect(robotsTxt("souqhana.com")).not.toContain(b);expect(robotsTxt("souqhana.com")).toContain("Disallow: /\n");});
});
