import {beforeEach,describe,expect,it,vi} from "vitest";
import {readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
vi.mock("@/lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"https://example.supabase.co/",key:"sb_publishable_test"})}));
import {parsePublicListings,type PublicListing} from "@/lib/store/public-catalog";
import {byRank} from "@/lib/store/store-catalog";
import {curateCatalog} from "@/lib/store/curated-merchandising";
import {seasonOrder} from "@/lib/store/season";
import {marketExperience} from "@/lib/store/market-experience";
import {listedSections,sectionCounts} from "@/lib/store/sections";
import {SECTION_PAGE,onOffer,sectionPageSeed,sortSection} from "@/lib/store/section-browse";
import {storeOrder} from "@/lib/store/store-order";
import {filterApprovedListings} from "@/lib/store/approved-product-experience";
import {smartCatalogSearch} from "@/lib/store/smart-search";
import {completeTheSet,relatedProducts} from "@/lib/store/recommendations";
import {HOME_FIRST_SHELF,homeShelfPlan} from "@/lib/store/home-shelves";
import {OFFERS_DEALS,OFFERS_READY,ROWS_MAX,SEARCH_PAGE,computeView,homeView,offersView,parseViewParams,rawListing,rawView,relatedView,rowsView,searchView,sectionView,viewParams} from "@/lib/store/catalog-views";
import {parseViewAnswer,readCatalogView,readWorkerView} from "@/lib/store/catalog-view-client";
import {handlePublicView,resetEdgeMemory} from "@/lib/store/public-edge.server";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {setSsrCatalogReader} from "@/lib/store/ssr-public-request";

/**
 * 25 Dec 2026: no page's browser reads the whole catalogue. These tests hold a store of 3,200 products (the real
 * fixture rows of Saudi Arabia, repeated with their own ids, ranks and flags) and lock what the change promised:
 * each view is the page the browser used to work out itself, its size does not grow with the catalogue, the Worker's
 * answer reads back to the same rows, search still answers when the database's search or the Worker fails, and a
 * "not featured" product is where it was before (in its section and in search; never on the home page or among offers).
 */
const fixtures=join(process.cwd(),"scripts/local-shop/fixtures");
/** The store's one parser, a database page (100 rows) at a time. */
const parseAll=(raw:unknown[]):PublicListing[]=>Array.from({length:Math.ceil(raw.length/100)},(_,i)=>parsePublicListings(raw.slice(i*100,i*100+100),"sa")).flat();
const real=parseAll([0,100].flatMap(o=>JSON.parse(readFileSync(join(fixtures,`public_catalog.sa.${o}.json`),"utf8")) as unknown[]).map(r=>({...(r as object),sale_ends_at:null,sale_price_minor:null})));
/** A sale that is still on whenever the tests run: a fixed day here made them fail from 31 Dec 2026, 21:00 UTC. */
const SALE_ENDS=new Date(Date.now()+7*86_400_000).toISOString();
const COLOURS=["الأسود","الأبيض","الرمادي","البيج","الأزرق","الأخضر","الوردي","الذهبي"];
function store(n:number):PublicListing[]{
 const out:PublicListing[]=[];
 for(let i=0;out.length<n;i++){
  const base=real[i%real.length]!,round=Math.floor(i/real.length);
  if(round===0){out.push(base);continue;}
  const {sale:_s,...plain}=base;
  out.push({...plain,listing_id:base.listing_id.slice(0,24)+String(100000+i).padStart(12,"0"),slug:base.slug.replace(/-(\d+)$/,"")+"-v"+round+"-"+(100000+i),
   title:base.title+" باللون "+COLOURS[round%COLOURS.length],rank:1000+((i*7919)%9973),
   ...(i%11===0?{not_featured:true as const}:{}),...(i%13===0?{price_minor:String(Number(base.price_minor)-1000),sale:{ends_at:SALE_ENDS,list_price_minor:base.price_minor}}:{}),...(i%17===0?{is_new:true}:{})});
 }
 // The database's order: slug, then listing id.
 return out.sort((a,b)=>a.slug<b.slug?-1:a.slug>b.slug?1:a.listing_id<b.listing_id?-1:1);
}
const BIG=store(3200),SMALL=store(400);
const slugs=(rows:readonly PublicListing[])=>rows.map(r=>r.slug);
const bytes=(v:unknown)=>Buffer.byteLength(JSON.stringify(v));
const biggest=Object.entries(sectionCounts(BIG)).sort((a,b)=>(b[1]??0)-(a[1]??0))[0]![0];
const pieces=(JSON.parse(readFileSync(join(fixtures,"public_store_offers.sa.json"),"utf8")) as {bundles:{items:{listing_id:string}[]}[]}).bundles.flatMap(b=>b.items.map(i=>i.listing_id));

describe("each view is the page the browser used to work out from the whole catalogue",()=>{
 it("a section page: the store's order, any page of it, and the section's own numbers",()=>{
  const ranked=byRank(BIG),all=storeOrder(BIG).filter(r=>r.approved_category_slugs?.some(s=>s===biggest));
  expect(all.length).toBeGreaterThan(500);
  for(const page of [1,2,7]){
   const seed=sectionPageSeed(ranked,biggest,page),view=sectionView(BIG,{slug:biggest,page});
   expect(slugs(view.rows)).toEqual(slugs(seed.rows));
   expect([view.total,view.offerCount,view.subs]).toEqual([seed.total,seed.offerCount,seed.subs]);
   expect(view.rows.length).toBe(SECTION_PAGE);
  }
  // Sort and the on-offer switch work on the whole section, one page at a time.
  const low=sortSection(all,"low"),offers=all.filter(onOffer);
  expect(slugs(sectionView(BIG,{slug:biggest,sort:"low",page:3}).rows)).toEqual(slugs(low.slice(2*SECTION_PAGE,3*SECTION_PAGE)));
  const onOfferPage=sectionView(BIG,{slug:biggest,offers:true,page:1});
  expect(onOfferPage.listed).toBe(offers.length);expect(slugs(onOfferPage.rows)).toEqual(slugs(offers.slice(0,SECTION_PAGE)));
  expect(onOfferPage.total).toBe(all.length);
  // A sub-section: its count is the chip's count, and a page past the end is empty, not an error.
  const sub=Object.entries(sectionView(BIG,{slug:biggest}).subs).sort((a,b)=>b[1]-a[1])[0]!;
  const inSub=sectionView(BIG,{slug:biggest,sub:sub[0],page:1});
  expect(inSub.listed).toBe(sub[1]);expect(inSub.rows.length).toBe(Math.min(sub[1],SECTION_PAGE));
  expect(sectionView(BIG,{slug:biggest,page:999}).rows).toEqual([]);
 });
 it("a not-featured product stays in its section and in search, and is never on the home page or among the offers",()=>{
  const hidden=BIG.filter(r=>r.not_featured);
  expect(hidden.length).toBeGreaterThan(200);
  const inSection=hidden.find(r=>r.approved_category_slugs?.some(s=>s===biggest))!;
  const everyPage=Array.from({length:Math.ceil(sectionView(BIG,{slug:biggest}).total/SECTION_PAGE)},(_,i)=>sectionView(BIG,{slug:biggest,page:i+1}).rows).flat();
  expect(everyPage.some(r=>r.listing_id===inSection.listing_id)).toBe(true);
  expect(searchView(BIG,"sa",{q:inSection.title}).products.some(r=>r.listing_id===inSection.listing_id)).toBe(true);
  expect(homeView(BIG,"sa").rows.some(r=>r.not_featured)).toBe(false);
  const offers=offersView(BIG,[]);
  expect(offers.rows.some(r=>r.not_featured)).toBe(false);
  // A set's own piece is sent whatever it is: the set's page lists it.
  expect(offersView(BIG,[inSection.listing_id]).rows.some(r=>r.listing_id===inSection.listing_id)).toBe(true);
 });
 it("search: the measured ranking, a page at a time, and 'all products' in the store's own order",()=>{
  for(const q of ["مطبخ","زيت الشعر","منظم","سماعة"]){
   const old=filterApprovedListings(smartCatalogSearch(q,BIG,100),"sa",{page:2,pageSize:SEARCH_PAGE}),view=searchView(BIG,"sa",{q,page:2});
   expect(slugs(view.products)).toEqual(slugs(old.products));expect([view.total,view.pages]).toEqual([old.total,old.pages]);
  }
  const everything=searchView(BIG,"sa",{page:3});
  expect(everything.total).toBe(3200);expect(slugs(everything.products)).toEqual(slugs(storeOrder(BIG).slice(2*SEARCH_PAGE,3*SEARCH_PAGE)));
  // The store's order: a product the store never puts in front comes after every other one, the store's rank decides before it, and the database's order (the English address) no longer does.
  const ordered=storeOrder(BIG),firstHidden=ordered.findIndex(r=>r.not_featured);
  expect(ordered.slice(firstHidden).every(r=>r.not_featured)).toBe(true);expect(slugs(ordered)).not.toEqual(slugs(BIG));expect(slugs(ordered).sort()).toEqual(slugs(BIG).sort());
  for(let i=1;i<firstHidden;i++)expect(ordered[i]!.rank??1e9).toBeGreaterThanOrEqual(ordered[i-1]!.rank??1e9);
  // «العروض فقط» on all products: every product whose card carries an offer label, and only those.
  const onOfferAll=searchView(BIG,"sa",{offers:true});
  expect(onOfferAll.total).toBe(BIG.filter(onOffer).length);expect(onOfferAll.total).toBeGreaterThan(0);expect(onOfferAll.products.every(onOffer)).toBe(true);
  expect(slugs(searchView(BIG,"sa",{sort:"newest"}).products)).toEqual(slugs(filterApprovedListings(BIG,"sa",{sort:"newest",pageSize:SEARCH_PAGE}).products));
  const cheap=searchView(BIG,"sa",{sort:"price_asc",category:biggest});
  expect(slugs(cheap.products)).toEqual(slugs(filterApprovedListings(BIG.filter(r=>r.approved_category_slugs?.some(c=>c===biggest)),"sa",{sort:"price_asc",pageSize:SEARCH_PAGE}).products));
  // Nothing found: «قد يعجبك» comes with the answer, without a not-featured product.
  const none=searchView(BIG,"sa",{q:"ققققققققق"});
  expect(none.total).toBe(0);expect(none.mayLike.length).toBeGreaterThan(0);expect(none.mayLike.some(r=>r.not_featured)).toBe(false);
 });
 it("the home page builds the same shelves from its own products as from the whole catalogue",()=>{
  const curated=seasonOrder(curateCatalog(byRank(BIG),marketExperience.sa.categoryOrder),"sa"),listed=listedSections("sa",sectionCounts(BIG)).map(s=>({slug:s.slug,name:s.name}));
  const first=Math.min(curated.length,HOME_FIRST_SHELF),full=homeShelfPlan(curated,listed,first),view=homeView(BIG,"sa"),mine=homeShelfPlan(view.rows,listed,first);
  const shape=(p:typeof full)=>({picks:slugs(p.picks),moving:slugs(p.moving),fresh:slugs(p.fresh),sections:p.sectionShelves.map(s=>[s.c.slug,slugs(s.items)]),more:slugs(p.more)});
  expect(shape(mine)).toEqual(shape(full));
  expect(slugs(view.rows.slice(0,first))).toEqual(slugs(curated.slice(0,first)));
 });
 it("under a product: the same similar products and the same 'complete the set' from a handful of rows",()=>{
  const ranked=byRank(BIG);
  for(const current of [BIG[5]!,BIG[1700]!,BIG[3100]!]){
   const view=relatedView(BIG,current.slug),mine=view.rows.find(r=>r.slug===current.slug)!;
   expect(view.rows.length).toBeLessThanOrEqual(1+10+12);
   expect(slugs(relatedProducts(mine,view.rows,10))).toEqual(slugs(relatedProducts(current,ranked,10)));
   expect(slugs(completeTheSet(mine,view.rows))).toEqual(slugs(completeTheSet(current,ranked)));
  }
  expect(relatedView(BIG,"no-such-product").rows).toEqual([]);
 });
});

describe("what a page receives does not grow with the catalogue",()=>{
 it("every view of 3,200 products is a few kilobytes, the same as of 400",()=>{
  const size=(rows:PublicListing[])=>({
   home:bytes(rawView("home",homeView(rows,"sa"))),section:bytes(rawView("section",sectionView(rows,{slug:biggest,page:2}))),
   search:bytes(rawView("search",searchView(rows,"sa",{q:"مطبخ"}))),all:bytes(rawView("search",searchView(rows,"sa",{}))),
   offers:bytes(rawView("offers",offersView(rows,pieces))),related:bytes(rawView("related",relatedView(rows,rows[9]!.slug)))});
  const big=size(BIG),small=size(SMALL);
  for(const k of Object.keys(big) as (keyof typeof big)[]){expect(big[k],k).toBeLessThan(64_000);expect(big[k],k).toBeLessThan(small[k]*1.5+4000);}
  expect(bytes(BIG.map(rawListing))).toBeGreaterThan(1_000_000);
  expect(offersView(BIG,pieces).rows.length).toBeLessThanOrEqual(new Set(pieces).size+OFFERS_READY+1+OFFERS_DEALS);
  expect(rowsView(BIG,{ids:BIG.map(r=>r.listing_id)}).rows.length).toBeLessThanOrEqual(ROWS_MAX*2);
 });
 it("the search page's and the offers page's first HTML carry only what they show",async()=>{
  vi.stubEnv("VITE_YAWMIYATI_SUPABASE_URL","https://example.supabase.co");vi.stubEnv("VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY","sb_publishable_test");
  const offersBody=readFileSync(join(fixtures,"public_store_offers.sa.json"),"utf8");
  vi.stubGlobal("fetch",vi.fn(async(url:unknown)=>String(url).includes("public_store_offers")?new Response(offersBody):new Response("null")));
  // The server's render: there is no window there.
  vi.stubGlobal("window",undefined);
  try{
   const seeds={search:[] as number[],all:[] as number[],offers:[] as number[]};
   for(const rows of [SMALL,BIG]){
    setSsrCatalogReader(async()=>rows);
    // Page 2 where the word has one (the big store), else page 1.
    const page=searchView(rows,"sa",{q:"مطبخ",page:2}).products.length?2:1;
    const search=await loadPageSeed("sa",{search:{q:"مطبخ",page}});
    expect(search?.rows).toBeUndefined();expect(search?.search?.view.products.length).toBeLessThanOrEqual(SEARCH_PAGE);expect(search?.search?.page).toBe(page);
    expect(slugs(search!.search!.view.products)).toEqual(slugs(searchView(rows,"sa",{q:"مطبخ",page}).products));
    if(rows===BIG)expect(page).toBe(2);
    const all=await loadPageSeed("sa",{search:{q:"",page:1}});
    expect(all?.search?.view.total).toBe(rows.length);
    // A page past the last one: the first page, never an empty list.
    expect((await loadPageSeed("sa",{search:{q:"مطبخ",page:9000}}))?.search?.page).toBe(1);
    const offers=await loadPageSeed("sa",{rows:true,offers:true,daily:true});
    expect(offers?.rows?.length).toBeGreaterThan(0);expect(offers!.rows!.length).toBeLessThan(80);
    seeds.search.push(bytes(search));seeds.all.push(bytes(all));seeds.offers.push(bytes(offers));
   }
   for(const [name,[small,big]] of Object.entries(seeds)){expect(big,name).toBeLessThan(60_000);expect(big,name).toBeLessThan(small!*1.5+4000);}
  }finally{setSsrCatalogReader(null);vi.unstubAllGlobals();vi.unstubAllEnvs();}
 });
});

describe("the Worker's answer (/api/public/view/<kind>)",()=>{
 const ORIGIN="https://example.supabase.co";
 /** A database: the catalogue in pages, the store's offers, and its own search (`search`: what it answers). */
 function database(rows:PublicListing[],o:{catalogue?:boolean;search?:"ok"|"fail"|"empty"}={}){
  const calls:string[]=[],raw=rows.map(rawListing);
  const request=vi.fn(async(url:unknown,init?:RequestInit)=>{
   // What the Workers runtime refuses: it throws on these two options.
   if(init&&("cache" in init||"redirect" in init))throw new TypeError("The 'cache' field on 'RequestInitializerDict' is not implemented.");
   const fn=String(url).split("/rpc/")[1]??"",body=JSON.parse(String(init?.body??"{}")) as Record<string,unknown>;
   calls.push(fn);
   if(fn==="public_catalog"){
    if(o.catalogue===false)return new Response("{}",{status:500});
    const offset=Number(body["p_offset"]??0),limit=Number(body["p_limit"]??50);
    return Response.json(raw.slice(offset,offset+limit));
   }
   if(fn==="public_store_offers")return Response.json({market:"sa",bundles:[]});
   if(fn==="public_catalog_search"){
    if(o.search==="fail")return new Response("{\"code\":\"57014\"}",{status:500});
    if(o.search==="empty")return Response.json([]);
    // The database finds what only a description holds: a product whose title does not have the word.
    const r=rows[rows.length-1]!;
    return Response.json([{listing_id:r.listing_id,slug:r.slug,title:r.title,price_minor:r.price_minor,currency:r.currency,relevance:25}]);
   }
   return new Response("null");
  }) as unknown as typeof fetch;
  // The Worker's own reads strip the two options before the network (workerSafeFetch); the stand-in is that network.
  const safe:typeof fetch=(input,init)=>{const {cache:_c,redirect:_r,...rest}=init??{};return request(input,rest);};
  return {deps:{request:safe,plain:request,origin:ORIGIN,key:"sb_publishable_test"},calls};
 }
 const ask=(kind:string,query:string,db:ReturnType<typeof database>)=>handlePublicView(kind,new URLSearchParams(query),db.deps);
 beforeEach(()=>{resetEdgeMemory();vi.stubEnv("VITE_YAWMIYATI_SUPABASE_URL",ORIGIN);vi.stubEnv("VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY","sb_publishable_test");return()=>{vi.unstubAllEnvs();};});

 it("a row travels as the database's own row and reads back the same",()=>{
  const withSale=parsePublicListings([{...rawListing(BIG[3]!),sale_price_minor:5000,sale_ends_at:new Date(Date.now()+3_600_000).toISOString(),was_price_minor:20000,price_minor:"9900"}],"sa");
  expect(withSale[0]!.sale).toBeTruthy();
  for(const rows of [BIG.slice(0,300),BIG.filter(r=>r.not_featured).slice(0,20),withSale])expect(parseAll(rows.map(rawListing))).toEqual(rows);
 });
 it("answers one page: the same rows the view holds, read by the store's parser, in a few kilobytes",async()=>{
  const db=database(BIG),response=await ask("section","store=sa&slug="+biggest+"&page=2&sort=low",db);
  expect(response.status).toBe(200);expect(response.headers.get("cache-control")).toBe("no-store");
  const text=await response.text();
  expect(text.length).toBeLessThan(20_000);
  const view=parseViewAnswer("section",JSON.parse(text),"sa");
  expect(view).toEqual(sectionView(BIG,{slug:biggest,page:2,sort:"low"}));
  // The catalogue is read once and kept a moment: the next view asks the database for nothing.
  const reads=db.calls.length;
  const home=parseViewAnswer("home",await (await ask("home","store=sa",db)).json(),"sa");
  expect(home).toEqual(homeView(BIG,"sa"));expect(db.calls.length).toBe(reads);
  const search=parseViewAnswer("search",await (await ask("search","store=sa&q="+encodeURIComponent("مطبخ")+"&page=2",db)).json(),"sa");
  expect(search).toEqual(searchView(BIG,"sa",{q:"مطبخ",page:2}));
 });
 it("what the address may ask is checked: anything else is 400, and a failed catalogue read is 503, never an empty 200",async()=>{
  const db=database(BIG);
  for(const [kind,q] of [["section","store=sa"],["section","store=sa&slug=kitchen&sort=random"],["section","store=xx&slug=kitchen"],["search","store=sa&page=0"],["search","store=sa&size=500"],["everything","store=sa"],["related","store=sa"],["rows","store=sa&ids="+"a,".repeat(200)]] as const)
   expect((await ask(kind,q,db)).status,kind+"?"+q).toBe(400);
  resetEdgeMemory();
  const down=await ask("section","store=sa&slug="+biggest,database(BIG,{catalogue:false}));
  expect(down.status).toBe(503);expect(down.headers.get("cache-control")).toBe("no-store");
  // Every address a page builds is one the Worker accepts.
  for(const [kind,query] of [["section",{slug:"kitchen",sort:"high",offers:true,sub:"x",q:"قدر",min:100,max:90000,page:4}],["search",{q:"مطبخ",category:"kitchen",sort:"title",min:1,max:2,page:3,size:10,quick:true}],["rows",{ids:["a-1"],slugs:["b-2"]}],["related",{slug:"milk-frother-22929"}],["home",{}],["offers",{}],["sections",{}]] as const)
   expect(parseViewParams(kind,viewParams(kind,query as never)),kind).not.toBeNull();
 });
 it("the search sheet: the store's ranking first, then what only the database's search found",async()=>{
  const q="store=sa&quick=1&size=10&q="+encodeURIComponent("مطبخ"),ranked=slugs(smartCatalogSearch("مطبخ",BIG,10));
  const both=await ask("search",q,database(BIG));
  expect(both.headers.get("x-yawmiyati-search")).toBe("ranked+database");
  const found=parseViewAnswer("search",await both.json(),"sa").products;
  expect(slugs(found)).toEqual([...ranked,BIG[BIG.length-1]!.slug]);
  // The database's row is replaced by the store's own row for it (its picture, its price today).
  expect(found[found.length-1]).toEqual(BIG[BIG.length-1]);
 });
 it("search still answers when the database's search fails, and when the Worker holds no catalogue",async()=>{
  const q="store=sa&quick=1&size=10&q="+encodeURIComponent("مطبخ"),ranked=slugs(smartCatalogSearch("مطبخ",BIG,10));
  // The search function fails or finds nothing: the store's own ranking answers alone.
  for(const mode of ["fail","empty"] as const){
   resetEdgeMemory();
   const response=await ask("search",q,database(BIG,{search:mode}));
   expect(response.status).toBe(200);expect(response.headers.get("x-yawmiyati-search")).toBe(mode==="fail"?"ranked-only":"ranked");
   expect(slugs(parseViewAnswer("search",await response.json(),"sa").products)).toEqual(ranked);
  }
  // No catalogue: the database's search is the source.
  resetEdgeMemory();
  const fromDatabase=await ask("search",q,database(BIG,{catalogue:false}));
  expect(fromDatabase.status).toBe(200);expect(fromDatabase.headers.get("x-yawmiyati-search")).toBe("database");
  expect(slugs(parseViewAnswer("search",await fromDatabase.json(),"sa").products)).toEqual([BIG[BIG.length-1]!.slug]);
  // Neither: a failed read, said as one (the page then ranks in the browser).
  resetEdgeMemory();
  expect((await ask("search",q,database(BIG,{catalogue:false,search:"fail"}))).status).toBe(503);
 });
 it("the browser falls back to its own ranking when the Worker's view fails",async()=>{
  const failing=vi.fn(async()=>new Response("{\"error\":\"unavailable\"}",{status:503})) as unknown as typeof fetch;
  await expect(readWorkerView("sa","search",{q:"مطبخ"},failing)).rejects.toThrow();
  // The same question, answered from the catalogue read in the browser: the same view the Worker would have sent.
  const raw=BIG.map(rawListing);
  const direct=vi.fn(async(url:unknown,init?:RequestInit)=>{
   const fn=String(url).split("/rpc/")[1]??"",body=JSON.parse(String(init?.body??"{}")) as Record<string,unknown>;
   if(fn==="public_catalog"){const offset=Number(body["p_offset"]??0);return Response.json(raw.slice(offset,offset+Number(body["p_limit"]??50)));}
   return new Response("{}",{status:500});
  }) as unknown as typeof fetch;
  const view=await readCatalogView("sa","search",{q:"مطبخ",page:2},{request:direct});
  expect(view).toEqual(computeView("search",BIG,"sa",{q:"مطبخ",page:2}));
  // The sheet's list with the database's search failing: the ranking alone, never an error.
  const quick=await readCatalogView("sa","search",{q:"مطبخ",quick:true,size:10},{request:direct});
  expect(slugs(quick.products)).toEqual(slugs(smartCatalogSearch("مطبخ",BIG,10)));
 });
});

describe("no page reads the whole catalogue",()=>{
 const root=process.cwd(),read=(p:string)=>readFileSync(join(root,p),"utf8");
 const files=(dir:string):string[]=>readdirSync(join(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(dir+"/"+e.name):/\.tsx?$/.test(e.name)?[dir+"/"+e.name]:[]);
 it("nobody asks for it: every page, the cart and the opened assistant ask for a view (26 Dec 2026)",()=>{
  const pages=[...files("src/components"),...files("src/routes"),"src/lib/store/ApprovedProductExperience.tsx"];
  const whole=pages.filter(p=>/\b(useStoreCatalog|loadStoreCatalog|fetchPublicCatalog)\s*\(/.test(read(p))).sort();
  // The whole catalogue is read in the browser only inside the fallback (catalog-view-client.ts), when a view fails.
  expect(whole).toEqual([]);
  expect(read("src/components/store/ShopCartPage.tsx")).toMatch(/useCartRows\(/);expect(read("src/lib/store/catalog-view-client.ts")).toMatch(/readCatalogView\(market,"cart",query/);
  for(const p of ["src/components/store/ShoppingAssistant.tsx","src/components/store/MarketPreview.tsx","src/components/store/ApprovedCategoryProductGrid.tsx","src/components/store/StoreSearchOverlay.tsx","src/components/store/StoreOffersPage.tsx","src/components/store/StoreProductPage.tsx","src/components/store/FreeDelivery.tsx","src/lib/store/ApprovedProductExperience.tsx"])
   expect(read(p),p).toMatch(/readCatalogView\(|useCatalogRows\(/);
 });
 it("the search and offers routes never seed the catalogue, and the search sheet waits for the typing to stop",()=>{
  for(const cc of ["sa","ae","om","eg","iq"]){
   const search=read(`src/routes/${cc}.search.tsx`);
   expect(search).toContain("search:{q:deps.q,page:deps.page}");expect(search).not.toContain("rows:true");expect(search).not.toContain("initialRows");
  }
  expect(read("src/lib/store/page-seed-loader.ts")).toMatch(/seed\.rows=offersView\(/);
  expect(read("src/components/store/StoreSearchOverlay.tsx")).toMatch(/setTimeout\([^]*SHEET_TYPING_MS\)/);
 });
});
