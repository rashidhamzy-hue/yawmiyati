import {afterEach,describe,expect,it,vi} from "vitest";
import {readFileSync} from "node:fs";
import {renderToString} from "react-dom/server";
import {act,cleanup,fireEvent,render,waitFor} from "@testing-library/react";
import {isRedirect} from "@tanstack/react-router";
vi.mock("@/lib/analytics/analytics",()=>({track:vi.fn()}));
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"https://example.supabase.co/",key:"public-publishable"})}));
// The browser's quiet read of the whole catalogue: each test decides when it lands and with what.
const read=vi.hoisted(()=>({next:null as null|(()=>Promise<unknown[]>)}));
vi.mock("../lib/store/public-catalog",async importOriginal=>{
 const original=await importOriginal<typeof import("../lib/store/public-catalog")>();
 return {...original,fetchPublicCatalog:vi.fn(()=>read.next?read.next():Promise.resolve([]))};
});
import type {PublicListing} from "../lib/store/public-catalog";
import {SECTION_PAGE,onOffer,sectionPageExists,sectionPagePath,sectionPageSeed} from "../lib/store/section-browse";
import {sectionSeedOrRedirect} from "../lib/store/page-seed-loader";
import {PageSeedProvider,type PageSeed} from "../lib/store/page-seed";
import {ApprovedCategoryProductGrid} from "../components/store/ApprovedCategoryProductGrid";
import {sectionHead} from "../lib/seo/section-head";
import {itemListNode} from "../lib/seo/structured-data";
import {categoryPageMetadata} from "../lib/store/store-page-metadata";
import {shareMeta} from "../lib/seo/share-meta";

/** A store of `n` products: every third one is in the home section; of those, half are lamps (decor), half pillows (comfort), some at a lower price today, some with a quantity price, a few with both. */
const store=(n:number):PublicListing[]=>Array.from({length:n},(_,i)=>({listing_id:"id-"+i,slug:"item-"+i,title:(i%6===0?"مصباح مكتب ":i%6===3?"وسادة نوم ":"منتج ")+i,price_minor:String(1000+((i*37)%900)),currency:"SAR",
 approved_category_slugs:[i%3===0?"home":"kitchen"],category_release:"owner_approved",...(i%9===0?{sale:{ends_at:"2099-01-01T00:00:00Z",list_price_minor:"9999900"}}:{}),...(i%12===6?{offer:true,from:{quantity:2,price_minor:"1900"}}:{})} as PublicListing));
const seedOf=(rows:PublicListing[],page=1):PageSeed=>({market:"sa",sectionPage:sectionPageSeed(rows,"home",page)});
const grid=(seed:PageSeed|null,page=1)=><PageSeedProvider seed={seed}><ApprovedCategoryProductGrid market="sa" slug="home" categoryTitle="المنزل والديكور" page={page}/></PageSeedProvider>;
const tiles=(html:string)=>[...html.matchAll(/href="\/sa\/p\/(item-\d+)"/g)].map(m=>m[1]).filter((s,i,a)=>a.indexOf(s)===i);
// A chosen sub-section is written to the address (?sub=): each test starts from the plain address.
afterEach(()=>{cleanup();read.next=null;vi.unstubAllGlobals();vi.restoreAllMocks();window.history.replaceState(null,"","/");});

describe("a section page carries one page of products, not the section",()=>{
 it("the seed holds the 24 products of the page asked for and the section's counts",()=>{
  const rows=store(180),all=rows.filter(r=>r.approved_category_slugs?.includes("home"));
  const first=sectionPageSeed(rows,"home",1),second=sectionPageSeed(rows,"home",2),last=sectionPageSeed(rows,"home",3);
  expect(all).toHaveLength(60);
  expect(first.rows.map(r=>r.slug)).toEqual(all.slice(0,24).map(r=>r.slug));
  expect(second.rows.map(r=>r.slug)).toEqual(all.slice(24,48).map(r=>r.slug));
  expect(last.rows.map(r=>r.slug)).toEqual(all.slice(48).map(r=>r.slug));
  for(const s of [first,second,last])expect(s).toMatchObject({slug:"home",total:60,offerCount:30,subs:{decor:30,comfort:30}});
  // «العروض فقط» counts every card that carries an offer label: today's price (20), a quantity price (15), both once (5).
  expect([all.filter(r=>r.sale).length,all.filter(r=>r.offer).length,all.filter(r=>r.sale&&r.offer).length,all.filter(onOffer).length]).toEqual([20,15,5,30]);
  expect(first.page).toBe(1);expect(second.page).toBe(2);
  // No product of another section, and nothing of the section beyond the page.
  expect(first.rows.every(r=>r.approved_category_slugs?.includes("home"))).toBe(true);
 });
 it("its size does not grow with the store: 3,000 products weigh what 180 do",()=>{
  const small=JSON.stringify(sectionPageSeed(store(180),"home",1)).length,large=JSON.stringify(sectionPageSeed(store(3000),"home",1)).length;
  expect(sectionPageSeed(store(3000),"home",1).rows).toHaveLength(SECTION_PAGE);
  expect(sectionPageSeed(store(3000),"home",1).total).toBe(1000);
  expect(large-small).toBeLessThan(20);
  expect(large).toBeLessThan(JSON.stringify(store(3000).filter(r=>r.approved_category_slugs?.includes("home"))).length/40);
 });
 it("a page past the end has no rows; page addresses",()=>{
  expect(sectionPageSeed(store(180),"home",4).rows).toEqual([]);
  expect(sectionPageSeed(store(180),"no-such",1)).toMatchObject({total:0,rows:[],offerCount:0,subs:{}});
  expect([sectionPageExists(60,1),sectionPageExists(60,3),sectionPageExists(60,4),sectionPageExists(48,3),sectionPageExists(0,1),sectionPageExists(0,2)]).toEqual([true,true,false,false,true,false]);
  expect(sectionPagePath("sa","home")).toBe("/sa/c/home");expect(sectionPagePath("sa","home",1)).toBe("/sa/c/home");expect(sectionPagePath("eg","kitchen",3)).toBe("/eg/c/kitchen?page=3");
 });
 it("every store's section route reads the page asked for and sends that page only",()=>{
  for(const m of ["sa","ae","om","eg","iq"]){
   const src=readFileSync(`src/routes/${m}.c.$slug.tsx`,"utf8");
   expect(src,m).toContain("loaderDeps:({search})=>({page:sectionPageNumber(");
   expect(src,m).toContain(`sectionSeedOrRedirect("${m}",params.slug,deps.page,await loadPageSeed("${m}",{rows:true,section:params.slug,page:deps.page}))`);
   expect(src,m).toContain(`sectionHead("${m}",params.slug,`);expect(src,m).toContain(`categoryPageMetadata("${m}",params.slug,h.page)`);
  }
  expect(readFileSync("src/lib/store/page-seed.tsx","utf8")).not.toContain("sectionRows");
 });
});

describe("?page=N past the section's last page",()=>{
 it("is redirected (temporarily) to the section's own address, only when the server read the catalogue",()=>{
  vi.stubGlobal("window",undefined);
  const rows=store(180);
  let thrown:unknown;
  try{sectionSeedOrRedirect("sa","home",4,seedOf(rows,4));}catch(e){thrown=e;}
  expect(isRedirect(thrown)).toBe(true);
  const answer=thrown as Response&{options:{href?:string;statusCode?:number}};
  expect(answer.options.href).toBe("/sa/c/home");expect(answer.options.statusCode).toBe(302);
  // Pages that exist, the first page of an empty section, and a read that failed are passed through.
  for(const page of [1,2,3]){const seed=seedOf(rows,page);expect(sectionSeedOrRedirect("sa","home",page,seed)).toBe(seed);}
  const empty:PageSeed={market:"sa",sectionPage:sectionPageSeed(rows,"tools",1)};
  expect(sectionSeedOrRedirect("sa","tools",1,empty)).toBe(empty);
  expect(sectionSeedOrRedirect("sa","home",4,null)).toBeNull();
  expect(sectionSeedOrRedirect("sa","home",4,{market:"sa"})).toEqual({market:"sa"});
 });
 it("in the browser nothing is decided",()=>{
  const seed=seedOf(store(180),4);
  expect(sectionSeedOrRedirect("sa","home",4,seed)).toBe(seed);
 });
});

describe("a section page's head: canonical, neighbours, ItemList",()=>{
 const rows=store(180),href=(links:object[],rel:string)=>(links as {rel:string;href:string}[]).filter(l=>l.rel===rel).map(l=>l.href);
 it("the first page keeps the section's address and the other stores' versions; next names page 2",()=>{
  const h=sectionHead("sa","home",undefined,seedOf(rows,1));
  expect(h).toMatchObject({page:1,suffix:"/c/home"});
  expect(href(h.links,"canonical")).toEqual(["https://souqhana.com/sa/c/home"]);
  expect(href(h.links,"alternate")).toHaveLength(6);
  expect(href(h.links,"prev")).toEqual([]);expect(href(h.links,"next")).toEqual(["https://souqhana.com/sa/c/home?page=2"]);
 });
 it("page N is its own canonical, with prev and next, and names no other store's page",()=>{
  const h=sectionHead("sa","home","2",seedOf(rows,2));
  expect(h).toMatchObject({page:2,suffix:"/c/home?page=2"});
  expect(href(h.links,"canonical")).toEqual(["https://souqhana.com/sa/c/home?page=2"]);
  expect(href(h.links,"alternate")).toEqual([]);
  expect(href(h.links,"prev")).toEqual(["https://souqhana.com/sa/c/home"]);expect(href(h.links,"next")).toEqual(["https://souqhana.com/sa/c/home?page=3"]);
  const last=sectionHead("sa","home",3,seedOf(rows,3));
  expect(href(last.links,"prev")).toEqual(["https://souqhana.com/sa/c/home?page=2"]);expect(href(last.links,"next")).toEqual([]);
  // Exactly two full pages: the second is the last.
  expect(href(sectionHead("sa","home",2,seedOf(store(144),2)).links,"next")).toEqual([]);
 });
 it("the ItemList lists the products of the page shown, with their place in the section",()=>{
  const seed=seedOf(rows,2),h=sectionHead("sa","home",2,seed);
  expect(h.scripts).toHaveLength(2);
  expect(JSON.parse(h.scripts[0]!.children)["@type"]).toBe("BreadcrumbList");
  const list=JSON.parse(h.scripts[1]!.children);
  expect(list).toMatchObject({"@context":"https://schema.org","@type":"ItemList",url:"https://souqhana.com/sa/c/home?page=2",numberOfItems:24});
  expect(list.itemListElement).toHaveLength(24);
  expect(list.itemListElement[0]).toEqual({"@type":"ListItem",position:25,url:"https://souqhana.com/sa/p/"+seed.sectionPage!.rows[0]!.slug,name:seed.sectionPage!.rows[0]!.title});
  expect(list.itemListElement[23].position).toBe(48);
  expect(JSON.parse(sectionHead("sa","home",undefined,seedOf(rows,1)).scripts[1]!.children).itemListElement[0].position).toBe(1);
  // No price, picture or stock is stated in the list.
  expect(h.scripts[1]!.children).not.toMatch(/price|image|availability/i);
 });
 it("a product without a publishable address is left out; an empty list is not emitted; markup is escaped",()=>{
  const list=itemListNode("sa","/c/home",[{slug:"good-one",title:" <b>اسم</b> "},{slug:"demo-item",title:"x"},{slug:"Bad Slug",title:"y"},{slug:"second-good",title:"ثانٍ"}])!;
  expect(list.itemListElement.map(i=>[i.position,i.name])).toEqual([[1,"<b>اسم</b>"],[4,"ثانٍ"]]);
  expect(itemListNode("sa","/c/home",[])).toBeNull();expect(itemListNode("sa","/c/home",[{slug:"demo",title:"x"}])).toBeNull();
  const h=sectionHead("sa","home",1,{market:"sa",sectionPage:{slug:"home",page:1,total:1,offerCount:0,subs:{},rows:[{listing_id:"a",slug:"good-one",title:"</script><b>",price_minor:"100",currency:"SAR"}]}});
  expect(h.scripts[1]!.children).not.toContain("<");
 });
 it("without the server's rows the head still names the page asked for, and invents no list and no next page",()=>{
  const h=sectionHead("sa","home","2",null);
  expect(h.page).toBe(2);expect(href(h.links,"canonical")).toEqual(["https://souqhana.com/sa/c/home?page=2"]);
  expect(href(h.links,"prev")).toEqual(["https://souqhana.com/sa/c/home"]);expect(href(h.links,"next")).toEqual([]);expect(h.scripts).toHaveLength(1);
  // Another section's seed is never used, and an address that names no section gets neither canonical nor markup.
  expect(sectionHead("sa","kitchen",undefined,seedOf(rows,2)).page).toBe(1);
  const none=sectionHead("sa","no-such",undefined,null);
  expect(href(none.links,"canonical")).toEqual([]);expect(none.scripts).toEqual([]);
 });
 it("a later page's title and description say which page it is; robots is unchanged",()=>{
  const one=categoryPageMetadata("sa","home"),two=categoryPageMetadata("sa","home",2);
  expect(categoryPageMetadata("sa","home",1)).toEqual(one);
  expect(two.title).toBe("الصفحة 2 | "+one.title);expect(two.description).toBe("الصفحة 2. "+one.description);
  expect(two.robots).toBe(one.robots);
  const meta=shareMeta("sa",two,sectionHead("sa","home",2,seedOf(rows,2)).suffix,"home") as {property?:string;name?:string;content?:string}[];
  expect(meta.find(x=>x.property==="og:url")?.content).toBe("https://souqhana.com/sa/c/home?page=2");
  expect(meta.find(x=>x.name==="robots")?.content).toBe("noindex,nofollow");
 });
});

describe("the grid with one page of products",()=>{
 const rows=store(180),all=rows.filter(r=>r.approved_category_slugs?.includes("home"));
 it("the first HTML shows the page's 24 products, the section's count, its chips and real links to its neighbours",()=>{
  const first=renderToString(grid(seedOf(rows,1)));
  expect(tiles(first)).toEqual(all.slice(0,24).map(r=>r.slug));
  expect(first).toMatch(/data-section-count=""[^>]*>60 /);
  expect(first).toContain('data-shown-of="">24 من 60<');
  expect(first).toContain('href="/sa/c/home?page=2" rel="next"');expect(first).not.toContain("data-prev-page");
  expect(first).toMatch(/data-filter-offer=""[^>]*>.*?<span[^>]*>30<\/span>/);
  // One way to sort and one way to narrow the list, neither a native select nor the old panel; no search box inside the section.
  expect(first).toContain('data-sort-value="best"');expect(first).toContain("data-sort-open");expect(first).toContain("data-filter-toggle");expect(first).toContain("data-chip-price");
  expect(first).not.toContain("<select");expect(first).not.toContain("category-filters");expect(first).not.toContain("data-section-search");expect(first).not.toContain("تصفية");expect(first).not.toContain('role="dialog"');
  const second=renderToString(grid(seedOf(rows,2),2));
  expect(tiles(second)).toEqual(all.slice(24,48).map(r=>r.slug));
  expect(second.replace(/<!-- -->/g,"")).toContain('data-shown-of="">25 إلى 48 من 60<');
  expect(second).toContain('href="/sa/c/home" rel="prev"');expect(second).toContain('href="/sa/c/home?page=3" rel="next"');
  const last=renderToString(grid(seedOf(rows,3),3));
  expect(tiles(last)).toHaveLength(12);expect(last).not.toContain("data-load-more");expect(last).toContain('href="/sa/c/home?page=2" rel="prev"');
  // A seed for another page or section is not shown as this one: the grid loads itself.
  expect(renderToString(grid(seedOf(rows,2),1))).toContain('aria-busy="true"');
 });
 it("a filter asked for before the catalogue arrives waits, with the server's products and counts; then it answers",async()=>{
  let land:(rows:unknown[])=>void=()=>undefined;
  read.next=()=>new Promise(resolve=>{land=resolve;});
  const {container}=render(grid(seedOf(rows,1)));
  const q=(s:string)=>container.querySelector(s),count=()=>q("[data-section-count]")!.textContent;
  expect(container.querySelectorAll("[data-product-tile],a[href^='/sa/p/']").length).toBeGreaterThan(0);
  fireEvent.click(q("[data-filter-offer]")!);
  // Not answered yet: the same 24 products, the section's own count, marked busy. Never an empty section, never a wrong number.
  expect(q("[data-section-waiting]")).not.toBeNull();
  expect(tiles(container.innerHTML)).toEqual(all.slice(0,24).map(r=>r.slug));
  expect(count()).toMatch(/^60 /);expect(container.textContent).not.toContain("لا توجد");
  await act(async()=>{land(rows);});
  await waitFor(()=>expect(q("[data-section-waiting]")).toBeNull());
  const offers=all.filter(onOffer);
  expect(offers).toHaveLength(30);
  expect(count()).toMatch(new RegExp("^"+offers.length+" "));
  expect(tiles(container.innerHTML)).toEqual(offers.slice(0,SECTION_PAGE).map(r=>r.slug));
  // A card with a quantity price and no lower price today says so in one quiet line; the filter kept it.
  expect(container.querySelectorAll('[data-tile-line="quantity"]').length).toBe(offers.slice(0,SECTION_PAGE).filter(r=>r.offer&&!r.sale).length);
 });
 it("once the catalogue is there, nothing moves; more adds the next 24 in place, sort and chips work on the whole section",async()=>{
  read.next=()=>Promise.resolve(rows);
  const {container}=render(grid(seedOf(rows,2),2));
  const q=(s:string)=>container.querySelector(s);
  const before=tiles(container.innerHTML);
  await waitFor(()=>expect(q("[data-load-more]")).not.toBeNull());
  await act(async()=>{await Promise.resolve();});
  expect(tiles(container.innerHTML)).toEqual(before);
  expect(q("[data-shown-of]")!.textContent).toBe("25 إلى 48 من 60");
  fireEvent.click(q("[data-load-more]")!);
  await waitFor(()=>expect(tiles(container.innerHTML)).toEqual(all.slice(24,60).map(r=>r.slug)));
  expect(q("[data-shown-of]")!.textContent).toBe("25 إلى 60 من 60");
  // The sort is a picker, not a native select: its button opens a dialog of four choices, and a choice closes it.
  expect(q("select")).toBeNull();expect(q("[data-sort]")!.getAttribute("data-sort-value")).toBe("best");expect(q("[role=dialog]")).toBeNull();
  await act(async()=>{fireEvent.click(q("[data-sort-open]")!);});
  expect([...container.querySelectorAll("[role=dialog] [data-sort-choice]")].map(x=>[x.getAttribute("data-sort-choice"),x.textContent,x.getAttribute("aria-checked")])).toEqual([["best","الأنسب","true"],["newest","الأحدث","false"],["low","السعر: من الأقل","false"],["high","السعر: من الأعلى","false"]]);
  await act(async()=>{fireEvent.click(q('[data-sort-choice="low"]')!);});
  expect(q("[role=dialog]")).toBeNull();expect(q("[data-sort]")!.getAttribute("data-sort-value")).toBe("low");
  await waitFor(()=>expect(q("[data-section-waiting]")).toBeNull());
  const cheapest=[...all].sort((a,b)=>Number(a.price_minor)-Number(b.price_minor))[0]!;
  expect(tiles(container.innerHTML)[0]).toBe(cheapest.slug);expect(tiles(container.innerHTML)).toHaveLength(24);
  fireEvent.click(q('[data-sub="decor"]')!);
  await waitFor(()=>expect(q("[data-section-count]")!.textContent).toMatch(/^30 /));
 });
 it("when the catalogue cannot be read, a filter says so with a way to try again (never an empty section)",async()=>{
  read.next=()=>Promise.reject(new Error("offline"));
  // Past the half hour for which a page keeps the catalogue it read earlier.
  const now=Date.now();vi.spyOn(Date,"now").mockImplementation(()=>now+3_600_000);
  const {container}=render(grid(seedOf(rows,1)));
  await act(async()=>{await Promise.resolve();});
  // Nothing asked: the page stays as the server sent it.
  expect(tiles(container.innerHTML)).toHaveLength(24);
  fireEvent.click(container.querySelector("[data-filter-offer]")!);
  await waitFor(()=>expect(container.querySelector("[data-section-count]")).toBeNull());
  await waitFor(()=>expect(container.textContent).toContain("إعادة المحاولة"));
  expect(tiles(container.innerHTML)).toHaveLength(0);
 });
});
