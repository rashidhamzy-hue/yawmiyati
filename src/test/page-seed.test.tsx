import {describe,expect,it,vi} from "vitest";
import {renderToString} from "react-dom/server";
vi.mock("@/lib/analytics/analytics",()=>({track:vi.fn()}));
import {PageSeedProvider} from "../lib/store/page-seed";
import {loadPageSeed} from "../lib/store/page-seed-loader";
import {useStoreCatalog} from "../lib/store/store-catalog";
import {useStoreOffers} from "../lib/store/store-offers";
import {ApprovedCatalogBrowser} from "../lib/store/ApprovedProductExperience";
import {productTileImage} from "../components/store/ProductTile";
import {COUNTRY_SLOT_CSS,COUNTRY_SLOT_PRECHECK_SCRIPT,countrySlotCss} from "../lib/store/visitor-country";
import {sectionHeroPreload} from "../lib/store/sections";
import type {PublicListing} from "../lib/store/public-catalog";

const rows:PublicListing[]=[1,2,3,4,5,6].map(n=>({listing_id:"id-"+n,slug:"p-"+n,title:"منتج "+n,price_minor:String(9900+n*100),currency:"SAR",image:"00000000-0000-4000-8000-00000000000"+n+".jpg",rank:7-n}));
function Probe(){const c=useStoreCatalog("sa"),o=useStoreOffers("sa");return <p data-state={c.state} data-first={c.state==="ready"?c.rows[0]?.slug:""} data-free={String(o.free_delivery?.threshold_minor??"")}/>;}

describe("session 8: pages arrive with the products the server already read",()=>{
 it("the first HTML has the products (in brain order) and the approved offers; without a seed it is the loading state",()=>{
  const html=renderToString(<PageSeedProvider seed={{market:"sa",rows,offers:{free_delivery:{threshold_minor:30000},bundles:[]}}}><Probe/></PageSeedProvider>);
  expect(html).toContain('data-state="ready"');expect(html).toContain('data-first="p-6"');expect(html).toContain('data-free="30000"');
  expect(renderToString(<PageSeedProvider seed={null}><Probe/></PageSeedProvider>)).toContain('data-state="loading"');
  // Another store's seed is never used.
  expect(renderToString(<PageSeedProvider seed={{market:"ae",rows}}><Probe/></PageSeedProvider>)).toContain('data-state="loading"');
 });
 it("a set page arrives whole: its name, price and pieces are in the first HTML, not a skeleton",async()=>{
  const {StoreSetPage}=await import("../components/store/StoreOffersPage");
  const bundle={id:"b1",slug:"routine-relax-3",title:"وقت الاسترخاء",price_minor:20000,items:[{listing_id:"id-1",quantity:1},{listing_id:"id-2",quantity:1}]};
  const html=renderToString(<PageSeedProvider seed={{market:"sa",rows,offers:{free_delivery:null,bundles:[bundle]}}}><StoreSetPage market="sa" slug="routine-relax-3"/></PageSeedProvider>);
  expect(html).toContain("وقت الاسترخاء");expect(html).toContain("منتج 1");expect(html).toContain("منتج 2");expect(html).not.toContain('aria-busy="true"');
 });
 it("a set page shows each piece in detail (from its own page), and the set's questions",async()=>{
  const {StoreSetPage}=await import("../components/store/StoreOffersPage");
  const bundle={id:"b1",slug:"closet-2",title:"ترتيب الخزانة",price_minor:20000,items:[{listing_id:"id-1",quantity:1},{listing_id:"id-2",quantity:1}]};
  const page=(id:string,line:string)=>({listing_id:id,category:null,title:"صفحة "+id,subtitle:"",description:"",bullets:["نقطة أولى "+id,"نقطة ثانية "+id],benefit_line:line,in_box:[],how_to_use:[],specs:[],
   faq:[{q:"سؤال "+id,a:"جواب "+id}],seo:{title:"",description:""},images:[{id:"00000000-0000-4000-8000-0000000000"+id.slice(-1)+"9.jpg",alt:""}],videos:[],quantity_offers:[],bundle:[],colours:[],sale:null});
  const html=renderToString(<PageSeedProvider seed={{market:"sa",rows,offers:{free_delivery:null,bundles:[bundle]},pieces:{"id-1":page("id-1","يرتّب الأحذية"),"id-2":page("id-2","يزيل التجاعيد")}}}><StoreSetPage market="sa" slug="closet-2"/></PageSeedProvider>);
  for(const t of ["يرتّب الأحذية","يزيل التجاعيد","نقطة أولى id-1","سؤال id-2","هل يمكنني شراء منتج واحد فقط؟","data-product-gallery"])expect(html,t).toContain(t);
  // The saving stands beside the price and is not added up a second time lower down (27 Dec 2026).
  expect(html).not.toContain("data-set-sum");
  // A page with pieces still has no skeleton line.
  expect(html).toContain('data-set-piece');expect(html).not.toContain('ym-skeleton');
 });
 it("set and today's-offers pages in every store have a server loader",async()=>{
  const {readFileSync}=await import("node:fs");
  for(const m of ["sa","ae","om","eg","iq"])for(const f of [`${m}.set.$slug.tsx`,`${m}.offers_.today.tsx`]){
   const src=readFileSync(`src/routes/${f}`,"utf8");
   // A set page's loader also answers 404 for a set the store does not have (setSeedOr404, 13 Dec 2026).
   expect(src,f).toMatch(new RegExp(`loader:(async)?\\(\\{?(params)?\\}?\\)=>(setSeedOr404\\(params\\.slug,await |todaySeedOrRedirect\\("${m}",await )?loadPageSeed\\("${m}"`));expect(src,f).toContain("<PageSeedProvider seed={seed}>");
  }
 });
 it("a set the store does not have is a 404 only when the server read the offers",async()=>{
  const {setSeedOr404}=await import("@/lib/store/page-seed-loader");
  const {isNotFound}=await import("@tanstack/react-router");
  const offers=(slugs:string[])=>({market:"sa",offers:{free_delivery:null,bundles:slugs.map(slug=>({slug,items:[]}))}}) as never;
  const thrown=(fn:()=>unknown)=>{try{fn();return null;}catch(e){return e;}};
  vi.stubGlobal("window",undefined);
  try{
   expect(setSeedOr404("coffee-corner",offers(["coffee-corner"]))).toBeTruthy();
   expect(isNotFound(thrown(()=>setSeedOr404("no-such-set",offers(["coffee-corner"]))))).toBe(true);
   expect(isNotFound(thrown(()=>setSeedOr404("Bad Slug",null)))).toBe(true);
   // A late Taager sync empties the store: no set turns 404 for it. A store with products and no sets still answers 404.
   expect(setSeedOr404("coffee-corner",offers([]))).toBeTruthy();
   expect(isNotFound(thrown(()=>setSeedOr404("coffee-corner",{...(offers([]) as object),sectionCounts:{kitchen:9}} as never)))).toBe(true);
   // The read failed (no seed, or a seed without offers): no 404, the page loads the set itself.
   expect(setSeedOr404("coffee-corner",null)).toBeNull();
   expect(setSeedOr404("coffee-corner",{market:"sa"} as never)).toEqual({market:"sa"});
  }finally{vi.unstubAllGlobals();}
 });
 it("in the browser the loader reads nothing (the page reads as before)",async()=>{
  expect(await loadPageSeed("sa",{rows:true,offers:true,daily:true})).toBeNull();
 });
 it("the search grid loads its first row at once, the first picture first, the rest lazily",()=>{
  const html=renderToString(<ApprovedCatalogBrowser market="sa" products={rows} images={Object.fromEntries(rows.map(r=>[r.listing_id,productTileImage(r.image!,r.title)]))}/>);
  const imgs=html.match(/<img[^>]+>/g)!;
  expect(imgs).toHaveLength(6);
  expect(imgs.slice(0,4).every(i=>i.includes('loading="eager"')&&i.includes("srcSet")||i.includes('loading="eager"')&&i.includes("srcset"))).toBe(true);
  // 25 Dec 2026: the search grid draws the store's one card (ProductTile), which marks the first row eager and no single picture "high".
  expect(html.match(/data-product-tile/g)).toHaveLength(6);
  expect(imgs.slice(4).every(i=>i.includes('loading="lazy"'))).toBe(true);
 });
 it("a section's banner photo is announced in the head with the picture's own sizes",()=>{
  // 30 Dec 2026: the section page opens with a low band and its drawing as a small tile: that is what is announced.
  const [link]=sectionHeroPreload("sa","kitchen");
  expect(link).toMatchObject({rel:"preload",as:"image",fetchPriority:"high",imageSizes:"(max-width: 639px) 96px, 144px"});
  expect(sectionHeroPreload("sa","no-such-section")).toEqual([]);
 });
});
describe("session 8: the country notice has its space from the first paint",()=>{
 const page=(path:string,country?:string)=>new Request("https://yawmiyati.shop"+path,{headers:country?{"cf-ipcountry":country}:{}});
 it("space is kept only on store pages for a visitor outside that store's country",()=>{
  expect(countrySlotCss(page("/sa/c/kitchen","US"))).toBe(COUNTRY_SLOT_CSS);
  expect(countrySlotCss(page("/sa/c/kitchen","AE"))).toBe(COUNTRY_SLOT_CSS);
  expect(countrySlotCss(page("/sa","SA"))).toBe("");expect(countrySlotCss(page("/ae/offers","AE"))).toBe("");
  expect(countrySlotCss(page("/admin","US"))).toBe("");expect(countrySlotCss(page("/","US"))).toBe("");
  expect(countrySlotCss(new Request("https://yawmiyati.shop/sa",{method:"POST",headers:{"cf-ipcountry":"US"}}))).toBe("");
 });
 it("a visitor who closed the notice in this store gets the space back before the first paint",()=>{
  window.localStorage.clear();document.head.innerHTML="";
  window.history.replaceState(null,"","/sa/c/kitchen");
  new Function(COUNTRY_SLOT_PRECHECK_SCRIPT)();
  expect(document.head.querySelector("style")).toBeNull();
  window.localStorage.setItem("yawmiyati.place.ae.elsewhere","1");
  new Function(COUNTRY_SLOT_PRECHECK_SCRIPT)();
  expect(document.head.querySelector("style")).toBeNull();
  window.localStorage.setItem("yawmiyati.place.sa.elsewhere","1");
  new Function(COUNTRY_SLOT_PRECHECK_SCRIPT)();
  expect(document.head.querySelector("style")?.textContent).toContain("min-height:0");
  window.localStorage.clear();window.history.replaceState(null,"","/");
 });
});

describe("session 12: the home page's first shelf and the day's offers arrive with the page",()=>{
 it("the home page's first HTML has the first shelf's products; without them it shows the skeleton as before",async()=>{
  const {MarketPreview}=await import("../components/store/MarketPreview");
  const html=renderToString(<PageSeedProvider seed={{market:"sa",homePicks:rows}}><MarketPreview market="sa"/></PageSeedProvider>);
  for(const r of rows)expect(html).toContain("/sa/p/"+r.slug);
  expect(html.match(/data-product-tile/g)).toHaveLength(rows.length);
  // Under the opening picture: none of these photos is fetched eagerly.
  expect(html).not.toMatch(/data-product-tile[\s\S]*loading="eager"/);
  const bare=renderToString(<PageSeedProvider seed={{market:"sa"}}><MarketPreview market="sa"/></PageSeedProvider>);
  expect(bare).not.toContain("data-product-tile");expect(bare).toContain("ym-skeleton");
 });
 it("every store's home page asks the server for its first shelf (the read that counts the sections) and for today's offers, so a day without one keeps no empty room",async()=>{
  const {readFileSync}=await import("node:fs");
  for(const m of ["sa","ae","om","eg","iq"])expect(readFileSync(`src/routes/${m}.index.tsx`,"utf8"),m).toContain(`loadPageSeed("${m}",{counts:true,home:true,daily:true})`);
 });
 it("where the day's offers open the page, their room is kept while the browser reads them; a day known to have none keeps no room",async()=>{
  const {DailyOffersSection}=await import("../components/store/DailyOffers");
  const waiting=renderToString(<PageSeedProvider seed={{market:"sa"}}><DailyOffersSection market="sa" lead/></PageSeedProvider>);
  expect(waiting).toContain("data-daily-offers-loading");expect(waiting).toContain('aria-hidden="true"');
  // The server read the day and it has no offers: nothing is drawn and nothing is asked again.
  expect(renderToString(<PageSeedProvider seed={{market:"sa",daily:null}}><DailyOffersSection market="sa" lead/></PageSeedProvider>)).toBe("");
  // On the home page the same room is kept under the awning (owner, 30 Dec 2026: nothing jumps); a day known to have none keeps no room.
  const home=renderToString(<PageSeedProvider seed={{market:"sa"}}><DailyOffersSection market="sa" standIn={false}/></PageSeedProvider>);
  expect(home).toContain("data-daily-offers-loading");expect(home).toContain("ym-offers-stall");
  expect(renderToString(<PageSeedProvider seed={{market:"sa",daily:null}}><DailyOffersSection market="sa" standIn={false}/></PageSeedProvider>)).toBe("");
 });
});
