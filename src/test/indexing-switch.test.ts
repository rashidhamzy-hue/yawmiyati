import {readFileSync,readdirSync} from "node:fs";
import {describe,expect,it} from "vitest";
import {INDEXING_LIVE} from "@/lib/seo/indexing-switch";
import {NOINDEX,PRODUCTION_HOSTS,hostMayBeIndexed,indexingLive,pageRobots,pathIsPrivate,publicRobots,robotsHeaderFor} from "@/lib/seo/indexing";
import {INDEXING_LIVE as fromSite,hostMayBeIndexed as hostFromSite} from "@/lib/seo/site";
import {handleSeoRequest,robotsTxt} from "@/lib/seo/endpoints";
import {shareMeta} from "@/lib/seo/share-meta";
import {MARKET_CODES} from "@/lib/seo/site";
import {STAGING_HOSTS,emptyPages,privatePages,publicPages,routeFiles,routeRobots} from "./indexing-pages";

/**
 * One indexing switch (25 Dec 2026). Until now `INDEXING_LIVE` drove robots.txt and the header while 45 route files
 * each wrote "noindex,nofollow" by hand: turning the switch on would have opened robots.txt on pages that all still
 * said noindex. Now every decision reads `src/lib/seo/indexing-switch.ts` through `src/lib/seo/indexing.ts`.
 * This file proves the switch is OFF and what OFF means; `indexing-switch-on.test.ts` proves what ON would mean.
 */
describe("the indexing switch is off",()=>{
 it("is off, and is the same switch wherever it is read",()=>{
  expect(INDEXING_LIVE).toBe(false);expect(indexingLive()).toBe(false);expect(fromSite).toBe(false);expect(hostFromSite).toBe(hostMayBeIndexed);
  expect(readFileSync("src/lib/seo/indexing-switch.ts","utf8")).toMatch(/^export const INDEXING_LIVE=false as boolean;$/m);
 });
 it("every page type's own head says noindex: public, private and not-found, in all five stores",async()=>{
  const pages=[...publicPages(),...privatePages(),...emptyPages()];
  expect(pages.length).toBeGreaterThan(75);
  for(const p of pages){
   expect(await routeRobots(p.file,p.ctx),p.page).toBe(NOINDEX);
   expect(pageRobots(p.page),p.page).toBe(NOINDEX);
  }
  expect(publicRobots()).toBe(NOINDEX);
  for(const m of MARKET_CODES)for(const suffix of ["","/offers","/search","/c/kitchen"])
   expect(shareMeta(m,{title:"t",description:"d"},suffix)).toContainEqual({name:"robots",content:NOINDEX});
 });
 it("no route file is left out of the lists above (a new page type must be classified)",()=>{
  const covered=new Set([...publicPages(),...privatePages(),...emptyPages()].map(p=>p.file));
  // The root (its default is NOINDEX, below) and the /sa layout (it states no robots tag) are not pages.
  const notPages=["__root","sa"];
  expect(routeFiles().filter(f=>!covered.has(f)&&!notPages.includes(f))).toEqual([]);
 });
 it("the root's default, for any page that states nothing, is noindex whatever the switch says",async()=>{
  const root=readFileSync("src/routes/__root.tsx","utf8");
  expect(root).toContain('{ name: "robots", content: NOINDEX }');
  expect(await routeRobots("sa")).toBeUndefined();
 });
 it("robots.txt disallows everything on every host, and names no sitemap",async()=>{
  for(const host of [...PRODUCTION_HOSTS,...STAGING_HOSTS]){
   expect(hostMayBeIndexed(host),host).toBe(false);
   const body=robotsTxt(host);
   expect(body,host).toContain("User-agent: *\nDisallow: /\n");
   expect(body,host).not.toMatch(/Allow:|Sitemap:/);
   const served=(await handleSeoRequest(new Request("https://"+host+"/robots.txt")))!;
   expect(await served.text(),host).toBe(body);
  }
 });
 it("every response carries X-Robots-Tag: noindex, on every host and path",()=>{
  for(const host of [...PRODUCTION_HOSTS,...STAGING_HOSTS])for(const path of ["/","/sa","/eg/p/x","/sa/cart","/admin","/sitemaps/sa.xml","/llms.txt"])
   expect(robotsHeaderFor(host,path),host+path).toBe("noindex, nofollow");
  // The Worker asks with the request's own host and path.
  expect(readFileSync("src/server.ts","utf8")).toContain("robotsHeaderFor(new URL(request.url).hostname, new URL(request.url).pathname)");
 });
 it("private pages are private by their address",()=>{
  for(const p of privatePages())expect(pathIsPrivate(p.page),p.page).toBe(true);
  for(const p of [...publicPages(),...emptyPages()])expect(pathIsPrivate(p.page),p.page).toBe(false);
  for(const path of ["/sa/order","/sa/order/abc?x=1","/eg/search?q=%D9%82%D9%87%D9%88%D8%A9","/i/e","/admin/x"])expect(pathIsPrivate(path),path).toBe(true);
  for(const path of ["/","/sa","/sa/p/order","/sa/c/search","/cart","/fr/cart","/sitemap.xml","/api/store-facts/sa.json"])expect(pathIsPrivate(path),path).toBe(false);
 });
});

describe("no indexing decision is written outside the switch",()=>{
 const sources=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?sources(dir+"/"+e.name):/\.tsx?$/.test(e.name)?[dir+"/"+e.name]:[]);
 // A robots value written as a literal: "noindex…", "index,follow", an x-robots-tag header.
 const literal=/["']\s*(?:noindex|index\s*,\s*follow)|["']x-robots-tag["']/i;
 /**
  * Deliberately kept, none of them a page's tag:
  *  - indexing.ts: the two tag values and the header value themselves.
  *  - server.ts: sets the header to the value robotsHeaderFor gives.
  *  - visitor-country.ts: the header on a private JSON answer (/api/geo), never a page.
  *  - seo-planning.ts, offline-seo-release.ts: offline planning records that are noindex by type; no page reads their robots field.
  */
 // The error page is a standalone HTML answer served when the app itself failed: always noindex, and it imports nothing.
 // The page for a phone below the line (30 Dec 2026, docs/handoff/OLD-PHONES.md) is the same kind: standalone HTML, always noindex.
 const kept=["src/lib/error-page.ts","src/lib/old-phones.ts","src/lib/seo/indexing.ts","src/server.ts","src/lib/store/visitor-country.ts","src/lib/store/seo-planning.ts","src/lib/store/offline-seo-release.ts"];
 it("only the listed files hold a robots literal; no route and no component does",()=>{
  const holding=sources("src").filter(f=>!f.startsWith("src/test/")&&f!=="src/routeTree.gen.ts"&&literal.test(readFileSync(f,"utf8")));
  expect(holding.sort()).toEqual([...kept].sort());
  expect(holding.some(f=>f.startsWith("src/routes/")||f.startsWith("src/components/"))).toBe(false);
 });
 it("the switch constant is read in one module only",()=>{
  const readers=sources("src").filter(f=>!f.startsWith("src/test/")&&/from "[^"]*indexing-switch"/.test(readFileSync(f,"utf8")));
  // indexing.ts holds every rule; site.ts only hands the constant on to older imports.
  expect(readers.sort()).toEqual(["src/lib/seo/indexing.ts","src/lib/seo/site.ts"]);
  expect(readFileSync("src/lib/seo/site.ts","utf8")).not.toMatch(/INDEXING_LIVE\s*[&|?=]/);
 });
 it("the offline planning records are not what a page reads",()=>{
  expect(readFileSync("src/lib/store/store-page-metadata.ts","utf8")).toMatch(/robots:found\?publicRobots\(\):NOINDEX/);
  expect(readFileSync("src/lib/store/store-page-metadata.ts","utf8")).not.toMatch(/planned\.robots|\.robots\b(?!:)/);
 });
});
