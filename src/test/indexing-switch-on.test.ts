import {describe,expect,it,vi} from "vitest";
// The switch is put ON here only, by replacing the one module that holds it. Nothing else is mocked: every rule below
// is the real one, reading the mocked constant. The repository's switch stays off (indexing-switch.test.ts).
vi.mock("@/lib/seo/indexing-switch",()=>({INDEXING_LIVE:true}));
import {INDEX,NOINDEX,PRODUCTION_HOSTS,hostMayBeIndexed,indexingLive,pageRobots,robotsHeaderFor} from "@/lib/seo/indexing";
import {WELCOME_BOTS,handleSeoRequest,robotsTxt} from "@/lib/seo/endpoints";
import {shareMeta} from "@/lib/seo/share-meta";
import {productHead} from "@/lib/seo/route-head";
import {categoryPageMetadata,infoPageMetadata,productPageMetadata} from "@/lib/store/store-page-metadata";
import {MARKET_CODES} from "@/lib/seo/site";
import {STAGING_HOSTS,emptyPages,listingFor,privatePages,publicPages,routeRobots} from "./indexing-pages";

describe("what turning the indexing switch on would do (mocked on, in this file only)",()=>{
 it("the mock reaches every reader",()=>{expect(indexingLive()).toBe(true);});
 it("public pages of all five stores say index,follow from their own route head",async()=>{
  const pages=publicPages();
  expect(pages.length).toBe(2+5*8);
  for(const p of pages){
   expect(await routeRobots(p.file,p.ctx),p.page).toBe(INDEX);
   expect(pageRobots(p.page),p.page).toBe(INDEX);
  }
 });
 it("cart, checkout, order, search and admin still say noindex",async()=>{
  const pages=privatePages();
  expect(pages.length).toBe(10+5*4);
  for(const p of pages){
   expect(await routeRobots(p.file,p.ctx),p.page).toBe(NOINDEX);
   expect(pageRobots(p.page),p.page).toBe(NOINDEX);
  }
  // shareMeta decides by the address: a private page cannot be opted in by what it hands over.
  for(const m of MARKET_CODES)expect(shareMeta(m,{title:"t",description:"d",robots:INDEX},"/search")).toContainEqual({name:"robots",content:NOINDEX});
 });
 it("an address that found nothing to show stays noindex: unknown section, topic, product, unpublishable slug",async()=>{
  for(const p of emptyPages())expect(await routeRobots(p.file,p.ctx),p.page).toBe(NOINDEX);
  for(const m of MARKET_CODES){
   expect(categoryPageMetadata(m,"garden").robots).toBe(NOINDEX);expect(categoryPageMetadata(m,"kitchen").robots).toBe(INDEX);
   expect(infoPageMetadata(m,"nothing").robots).toBe(NOINDEX);expect(infoPageMetadata(m,"terms").robots).toBe(INDEX);
   expect(productPageMetadata(m,null).robots).toBe(NOINDEX);expect(productPageMetadata(m,listingFor(m)).robots).toBe(INDEX);
   expect(productHead(m,null).meta).toContainEqual({name:"robots",content:NOINDEX});
   expect(productHead(m,{...listingFor(m),slug:"demo-cup",description:"وصف"}).meta).toContainEqual({name:"robots",content:NOINDEX});
   expect(productHead(m,{...listingFor(m),description:"وصف"}).meta).toContainEqual({name:"robots",content:INDEX});
   // A page may always opt out.
   expect(shareMeta(m,{title:"t",description:"d",robots:NOINDEX},"/c/kitchen")).toContainEqual({name:"robots",content:NOINDEX});
  }
 });
 it("robots.txt on the production hosts allows the store, disallows the private pages and names the sitemap",async()=>{
  for(const host of PRODUCTION_HOSTS){
   expect(hostMayBeIndexed(host)).toBe(true);
   const lines=robotsTxt(host).split("\n");
   expect(lines).toContain("Allow: /");expect(lines).not.toContain("Disallow: /");
   expect(lines).toContain("Sitemap: https://souqhana.com/sitemap.xml");
   for(const path of ["/admin","/i/",...MARKET_CODES.flatMap(m=>[`/${m}/cart`,`/${m}/checkout`,`/${m}/order/`,`/${m}/search`])])expect(lines,path).toContain("Disallow: "+path);
   expect(lines.filter(l=>l.startsWith("Disallow: "))).toHaveLength(2+5*4);
   // Every name stands in the one group that holds the rules: no blank line between the names and the closed pages.
   const first=lines.indexOf("User-agent: "+WELCOME_BOTS[0]),last=lines.indexOf("User-agent: *");
   expect(lines.slice(first,last)).toEqual(WELCOME_BOTS.map(b=>"User-agent: "+b));expect(lines[last+1]).toBe("Allow: /");expect(lines.slice(last,-3)).not.toContain("");
   expect(await (await handleSeoRequest(new Request("https://"+host+"/robots.txt")))!.text()).toBe(lines.join("\n"));
  }
 });
 it("every other host stays closed: robots.txt disallows everything and the header says noindex",()=>{
  for(const host of STAGING_HOSTS){
   expect(hostMayBeIndexed(host),host).toBe(false);
   expect(robotsTxt(host),host).toContain("User-agent: *\nDisallow: /\n");
   expect(robotsTxt(host),host).not.toMatch(/Allow:|Sitemap:/);
   for(const path of ["/","/sa","/sa/p/x","/sa/cart"])expect(robotsHeaderFor(host,path),host+path).toBe("noindex, nofollow");
  }
 });
 it("the X-Robots-Tag header leaves public pages alone on production and still marks the private ones",()=>{
  for(const host of PRODUCTION_HOSTS){
   for(const p of publicPages())expect(robotsHeaderFor(host,p.page),p.page).toBeNull();
   for(const path of ["/sitemap.xml","/sitemaps/sa.xml","/llms.txt","/robots.txt"])expect(robotsHeaderFor(host,path),path).toBeNull();
   for(const p of privatePages())expect(robotsHeaderFor(host,p.page),p.page).toBe("noindex, nofollow");
  }
 });
});
