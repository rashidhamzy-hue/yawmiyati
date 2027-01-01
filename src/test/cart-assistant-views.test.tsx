import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
vi.mock("@/lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"https://example.supabase.co/",key:"sb_publishable_test"})}));
// A visitor's browser: the page asks the store's own Worker (`/api/public/…`), which the stand-in below answers.
const browser=vi.hoisted(()=>({on:false}));
vi.mock("@/lib/store/public-read",async(orig)=>{const real=await orig<typeof import("@/lib/store/public-read")>();return {...real,throughWorker:(request:typeof fetch)=>browser.on?request===globalThis.fetch:real.throughWorker(request)};});
const offers=vi.hoisted(()=>({now:{free_delivery:null as null|{threshold_minor:number},bundles:[] as never[]}}));
vi.mock("@/lib/store/store-offers",async(orig)=>({...(await orig<typeof import("@/lib/store/store-offers")>()),useStoreOffers:()=>offers.now}));
const pages=vi.hoisted(()=>({wait:null as null|Promise<null>}));
vi.mock("@/lib/store/public-catalog",async(orig)=>({...(await orig<typeof import("@/lib/store/public-catalog")>()),fetchPublicProductPage:()=>pages.wait??Promise.resolve(null)}));
vi.mock("@/lib/store/order-client",async(orig)=>({...(await orig<typeof import("@/lib/store/order-client")>()),fetchCheckoutState:async()=>false}));
vi.mock("@/lib/store/owner-session",async(orig)=>({...(await orig<typeof import("@/lib/store/owner-session")>()),fetchOwnerTestMode:async()=>false}));
vi.mock("@/lib/analytics/analytics",()=>({track:vi.fn(),holdPurchaseContact:()=>{}}));
import {parsePublicListings,type PublicListing} from "@/lib/store/public-catalog";
import {byRank} from "@/lib/store/store-catalog";
import {cartAddOns,cartClosers,sameness} from "@/lib/store/recommendations";
import {isFeatured} from "@/lib/store/featured";
import {CART_ADD_ONS,ROWS_MAX,assistantView,cartView,computeView,parseViewParams,rawListing,viewParams} from "@/lib/store/catalog-views";
import {parseViewAnswer,readCatalogView,readWorkerView} from "@/lib/store/catalog-view-client";
import {handlePublicView,resetEdgeMemory} from "@/lib/store/public-edge.server";
import {assistantAnswer,assistantNeedsProducts,assistantRows} from "@/lib/store/shop-assistant";
import {assistantCopy} from "@/lib/store/assistant-copy";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {asksForHealthAdvice} from "../../supabase/functions/_shared/assistant/core";
import {CART_WAIT_MS,cartQuery,priceCart,ShopCartPage} from "@/components/store/ShopCartPage";
import {ShoppingAssistant} from "@/components/store/ShoppingAssistant";
import type {CartLine} from "@/lib/store/shop-cart";

/**
 * 26 Dec 2026 (owner: "make the cart page and the opened assistant stop downloading the whole catalogue, like the rest of
 * the site"). The cart asks the Worker for its lines' products, its sets' pieces and its three suggestions ("cart"); the
 * assistant asks, per question that may be answered with products, for the products that answer it ("assistant").
 * Locked here on a store of 3,200 products: each answer is what the page worked out from the whole catalogue before;
 * neither reads the catalogue on the normal path; both still work when the Worker's view fails; a "not featured" product
 * is never suggested or offered but still works in the cart and when asked for by name; a health question gets no product
 * and asks the store for nothing.
 */
const fixtures=join(process.cwd(),"scripts/local-shop/fixtures");
const parseAll=(raw:unknown[]):PublicListing[]=>Array.from({length:Math.ceil(raw.length/100)},(_,i)=>parsePublicListings(raw.slice(i*100,i*100+100),"sa")).flat();
const real=parseAll([0,100].flatMap(o=>JSON.parse(readFileSync(join(fixtures,`public_catalog.sa.${o}.json`),"utf8")) as unknown[]).map(r=>({...(r as object),sale_ends_at:null,sale_price_minor:null})));
const COLOURS=["الأسود","الأبيض","الرمادي","البيج","الأزرق","الأخضر","الوردي","الذهبي"];
/** The same store as catalog-views.test.ts: the real Saudi rows, repeated with their own ids, ranks and flags. */
function store(n:number):PublicListing[]{
 const out:PublicListing[]=[];
 for(let i=0;out.length<n;i++){
  const base=real[i%real.length]!,round=Math.floor(i/real.length);
  if(round===0){out.push(base);continue;}
  const {sale:_s,...plain}=base;
  out.push({...plain,listing_id:base.listing_id.slice(0,24)+String(100000+i).padStart(12,"0"),slug:base.slug.replace(/-(\d+)$/,"")+"-v"+round+"-"+(100000+i),
   title:base.title+" باللون "+COLOURS[round%COLOURS.length],rank:1000+((i*7919)%9973),
   ...(i%11===0?{not_featured:true as const}:{}),...(i%17===0?{is_new:true}:{}),...(i%19===0?{offer:true}:{})});
 }
 return out.sort((a,b)=>a.slug<b.slug?-1:a.slug>b.slug?1:a.listing_id<b.listing_id?-1:1);
}
const BIG=store(3200),RANKED=byRank(BIG);
const slugs=(rows:readonly PublicListing[])=>rows.map(r=>r.slug);
const bytes=(v:unknown)=>Buffer.byteLength(JSON.stringify(v));
/** A cart of `n` different products with a section, spread over the store. */
const cartOf=(n:number,from=7)=>{const out:PublicListing[]=[];for(let i=from;out.length<n;i+=397){const r=BIG[i%BIG.length]!;if(r.approved_category_slugs?.length&&!out.includes(r))out.push(r);}return out;};
const lines=(rows:readonly PublicListing[]):CartLine[]=>rows.map(r=>({kind:"item",listing_id:r.listing_id,slug:r.slug,title:r.title,image:null,quantity:1}));
const titles=new Map<string,number>();for(const r of BIG)titles.set(r.title,(titles.get(r.title)??0)+1);
/** A product the store does not promote, with a title of its own. */
const HIDDEN=BIG.find(r=>r.not_featured&&r.approved_category_slugs?.length&&titles.get(r.title)===1)!;
const GAPS=[0,3000,9000,20000,60000];

/** The written rule of 30 Dec 2026 for "add to your order", checked on an answer: the same section, never dearer than the dearest product in the cart, no other version of a cart product, nothing hidden or repeated. */
function keepsTheRule(inCart:readonly PublicListing[],picks:readonly PublicListing[]){
 const sections=new Set(inCart.map(r=>r.approved_category_slugs?.[0])),dearest=Math.max(...inCart.map(r=>Number(r.price_minor)));
 return new Set(slugs(picks)).size===picks.length&&picks.every(p=>isFeatured(p)&&sections.has(p.approved_category_slugs?.[0])&&Number(p.price_minor)<=dearest
  &&inCart.every(c=>c.listing_id!==p.listing_id&&sameness(c.title,p.title)<0.5));
}
/** Everything the rule allows for a cart. */
const allowedFor=(inCart:readonly PublicListing[])=>RANKED.filter(r=>keepsTheRule(inCart,[r]));

const ORIGIN="https://example.supabase.co";
/** The database behind the Worker: the catalogue in pages of 100. `catalogue:false`: it fails. */
function database(rows:PublicListing[],o:{catalogue?:boolean;closer?:(b:Record<string,unknown>)=>unknown}={}){
 const calls:string[]=[],raw=rows.map(rawListing);
 const request=vi.fn(async(url:unknown,init?:RequestInit)=>{
  const fn=String(url).split("/rpc/")[1]??"",body=JSON.parse(String(init?.body??"{}")) as Record<string,unknown>;
  calls.push(fn);
  if(fn==="public_catalog"){
   if(o.catalogue===false)return new Response("{}",{status:500});
   const offset=Number(body["p_offset"]??0);return Response.json(raw.slice(offset,offset+Number(body["p_limit"]??50)));
  }
  if(fn==="public_cart_closer"&&o.closer)return Response.json(o.closer(body));
  return new Response("null");
 }) as unknown as typeof fetch;
 return {deps:{request,plain:request,origin:ORIGIN,key:"sb_publishable_test"},calls,raw};
}
const ask=(kind:string,query:string,db:ReturnType<typeof database>)=>handlePublicView(kind,new URLSearchParams(query),db.deps);
beforeEach(()=>{resetEdgeMemory();vi.stubEnv("VITE_YAWMIYATI_SUPABASE_URL",ORIGIN);vi.stubEnv("VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY","sb_publishable_test");});
afterEach(()=>{cleanup();browser.on=false;pages.wait=null;offers.now={free_delivery:null,bundles:[]};vi.unstubAllGlobals();vi.unstubAllEnvs();window.localStorage.clear();window.sessionStorage.clear();document.body.className="";});

describe("the cart's view is what the cart page worked out from the whole catalogue",()=>{
 it("the suggestions follow the written rule, for every cart, limit and distance",()=>{
  let compared=0,shown=0;
  for(const [n,from] of [[1,7],[1,301],[2,55],[3,7],[5,120],[8,7]] as const){
   const inCart=cartOf(n,from),allowed=allowedFor(inCart).length;
   for(const gap of [0,2500,9000,40000])for(const limit of [1,3,4]){
    const now=cartAddOns(inCart,RANKED,limit,BigInt(gap));
    expect(keepsTheRule(inCart,now),n+"/"+from+"/"+gap+"/"+limit).toBe(true);
    // Never fewer than the rule allows: an empty place means nothing fitted.
    expect(now.length,n+"/"+from+"/"+gap+"/"+limit).toBe(Math.min(limit,allowed));
    compared++;shown+=now.length;
   }
  }
  expect(compared).toBe(72);expect(shown).toBeGreaterThan(150);
  expect(cartAddOns([],RANKED)).toEqual([]);
  // A cart of twelve lines in a store of 3,200: a few milliseconds, not half a second.
  const twelve=cartOf(12),start=performance.now();
  cartAddOns(twelve,RANKED,CART_ADD_ONS,9000n);
  expect(performance.now()-start).toBeLessThan(150);
 },30000);
 it.each([1,3,8,12])("%i line(s): the lines' own rows and the same three suggestions, for every distance to free delivery",n=>{
  const inCart=cartOf(n),ids=inCart.map(r=>r.listing_id);
  let withCloser=0;
  for(const gap of GAPS){
   const view=cartView(BIG,{ids,gap}),before=cartAddOns(inCart,RANKED,CART_ADD_ONS,BigInt(gap));
   // Every line is priced from the store's row as it is sold today.
   expect(ids.every(id=>view.rows.some(r=>r.listing_id===id))).toBe(true);
   expect(priceCart(lines(inCart),view.rows,[],new Map())).toEqual(priceCart(lines(inCart),RANKED,[],new Map()));
   // The page runs the same function on the view's rows and gets the same suggestions in the same order.
   expect(slugs(cartAddOns(inCart,view.rows,CART_ADD_ONS,BigInt(gap)))).toEqual(slugs(before));
   expect(view.rows.length).toBe(n+before.length);expect(before.length).toBeLessThanOrEqual(CART_ADD_ONS);
   expect(before.every(isFeatured)).toBe(true);
   if(gap&&slugs(before).join()!==slugs(cartAddOns(inCart,RANKED,CART_ADD_ONS,0n)).join())withCloser++;
   expect(bytes(view.rows.map(rawListing))).toBeLessThan(12_000);
  }
  // The distance matters: a cart short of free delivery is offered a piece that closes it.
  expect(withCloser).toBeGreaterThan(0);
 });
 it("a set's pieces come with the lines and are never counted as the cart's own products",()=>{
  const inCart=cartOf(2),pieces=cartOf(3,1201).map(r=>r.listing_id),ids=inCart.map(r=>r.listing_id);
  const view=cartView(BIG,{ids,pieces});
  expect(pieces.every(id=>view.rows.some(r=>r.listing_id===id))).toBe(true);
  expect(slugs(cartAddOns(inCart,view.rows,CART_ADD_ONS))).toEqual(slugs(cartAddOns(inCart,RANKED,CART_ADD_ONS)));
  // Only sets in the cart: nothing is suggested, as before.
  expect(cartView(BIG,{ids:[],pieces}).rows.map(r=>r.listing_id).sort()).toEqual([...pieces].sort());
 });
 it("a 'not featured' product in the cart is priced as any other, and is never among the suggestions",()=>{
  const view=cartView(BIG,{ids:[HIDDEN.listing_id]});
  expect(view.rows.find(r=>r.listing_id===HIDDEN.listing_id)).toBe(HIDDEN);
  expect(priceCart(lines([HIDDEN]),view.rows,[],new Map()).blocked).toBe(false);
  const suggested=view.rows.filter(r=>r.listing_id!==HIDDEN.listing_id);
  expect(suggested.length).toBe(CART_ADD_ONS);expect(suggested.every(isFeatured)).toBe(true);
  // A product the store no longer has: its line has no row (the page says "unavailable"), nothing else changes.
  expect(cartView(BIG,{ids:["gone-1"]}).rows).toEqual([]);
 });
 it("what the page asks for: sorted ids, a set's pieces apart, the distance only when there is one",()=>{
  const [a,b,c]=cartOf(3) as [PublicListing,PublicListing,PublicListing];
  const set={id:"set-1",slug:"s",title:"t",price_minor:1,items:[{listing_id:c.listing_id,quantity:1},{listing_id:a.listing_id,quantity:1}]} as unknown as Parameters<typeof cartQuery>[1][number];
  const q=cartQuery([...lines([b,a]),{kind:"bundle",bundle_id:"set-1",slug:"s",title:"t",image:null,quantity:1} as unknown as CartLine],[set],4500n);
  expect(q).toEqual({ids:[a.listing_id,b.listing_id].sort(),pieces:[c.listing_id],gap:4500});
  expect(cartQuery(lines([a]),[],0n).gap).toBe(0);expect(cartQuery(lines([a]),[],-5n).gap).toBe(0);
  const p=viewParams("cart",q);
  expect(parseViewParams("cart",p)).toEqual(q);
  expect(viewParams("cart",cartQuery(lines([a]),[])).has("gap")).toBe(false);
 });
});

const NAMED=(r:PublicListing)=>r.title.split(" ").slice(0,2).join(" ");
const HEALTH=["عندي ألم في الرقبة، ماذا تنصحني؟","ما أفضل شيء لآلام الظهر؟","هل المدلّك آمن للحامل؟","أريد شيئًا للتخسيس وحرق الدهون"];
const POLICY=["كيف أدفع؟","كم رسوم التوصيل؟","ما سياسة الاسترجاع؟","ما هي الأقسام عندكم؟","مرحبا","وين طلبي؟"];
const PRODUCT=["هدية لأمي بأقل من 200","أي شيء تحت 50","ما العروض اليوم؟","أريد دراجة هوائية","أريد "+NAMED(BIG[40]!),NAMED(BIG[900]!),NAMED(BIG[2100]!)+" بأقل من 300",NAMED(HIDDEN),
 assistantCopy("sa").productQuestionLead+BIG[333]!.title,assistantCopy("sa").productQuestionLead+HIDDEN.title,assistantCopy("sa").productQuestionLead+"منتج غير موجود","ما رأيك في الطقس"];

describe("the product that completes free delivery is chosen on the server (1 Jan 2027)",()=>{
 const inCart=cartOf(1,301),ids=inCart.map(r=>r.listing_id),gap=2500,choices=cartClosers(inCart,RANKED,BigInt(gap));
 const list=(rows:readonly PublicListing[],closer?:string)=>slugs(cartAddOns(inCart,rows,CART_ADD_ONS,BigInt(gap),closer));
 it("it chooses only among products that fit equally well and close the distance; the page shows that one first",async()=>{
  expect(choices.length).toBeGreaterThan(2);const pick=choices.at(-1)!,asked:Record<string,unknown>[]=[];
  const db=database(BIG,{closer:b=>{asked.push(b);return pick;}}),res=await ask("cart","store=sa&ids="+ids.join(",")+"&gap="+gap,db),body=await res.json() as {closer?:string};
  expect(res.status).toBe(200);expect(asked).toEqual([{p_store:"sa",p_cart:ids,p_choices:choices}]);expect(body.closer).toBe(pick);
  const view=parseViewAnswer("cart",body,"sa"),shown=list(view.rows,view.closer);
  expect(shown[0]).toBe(BIG.find(r=>r.listing_id===pick)!.slug);expect(shown).toEqual(list(RANKED,pick));expect(keepsTheRule(inCart,view.rows.filter(r=>shown.includes(r.slug)))).toBe(true);
  // The answer holds the products as every page gets them, and one id: no profit, no cost.
  expect(Object.keys(body).sort()).toEqual(["closer","rows"]);expect(JSON.stringify(body)).not.toMatch(/profit|cost|margin/i);
 });
 it.each([["nothing",null],["a product that was not offered","00000000-0000-4000-8000-000000000000"],["a figure",12]])("the database answers %s: the cart keeps its own order",async(_n,said)=>{
  const body=await (await ask("cart","store=sa&ids="+ids.join(",")+"&gap="+gap,database(BIG,{closer:()=>said}))).json() as {closer?:string};
  expect(body.closer).toBeUndefined();expect(list(parseViewAnswer("cart",body,"sa").rows)).toEqual(list(RANKED));
 });
 it("free delivery reached or not offered: the database is not asked",async()=>{
  const db=database(BIG,{closer:()=>choices[0]});await ask("cart","store=sa&ids="+ids.join(","),db);expect(db.calls).not.toContain("public_cart_closer");
 });
});

describe("the assistant's view is the products its answer shows",()=>{
 it.each([...PRODUCT,...POLICY,...HEALTH])("«%s»: the same answer from the view's rows as from the whole catalogue",q=>{
  const view=assistantView(BIG,"sa",q),before=assistantAnswer(q,"sa",RANKED,40000);
  expect(assistantAnswer(q,"sa",view.rows,40000,null,null,view.stocked)).toEqual(before);
  expect(view.rows.length).toBeLessThanOrEqual(4);expect(view.stocked).toBe(true);
  expect(slugs(view.rows).sort()).toEqual(slugs(before.products).sort());
  expect(bytes(view.rows.map(rawListing))).toBeLessThan(4000);
 });
 it("the questions used here do find products, so the comparison is not empty",()=>{
  const found=PRODUCT.filter(q=>assistantAnswer(q,"sa",RANKED).products.length>0);
  expect(found.length).toBeGreaterThanOrEqual(7);
 });
 it("an empty store says so: 'stocked' travels with the rows",()=>{
  const view=assistantView([],"sa","أريد خلاطًا");
  expect(view).toEqual({rows:[],stocked:false});
  expect(assistantAnswer("أريد خلاطًا","sa",view.rows,null,null,null,view.stocked)).toEqual(assistantAnswer("أريد خلاطًا","sa",[]));
  // A store with products where nothing fits still invites another question, as before.
  const none=assistantView(BIG,"sa","أريد دراجة هوائية");
  expect(none.rows).toEqual([]);
  expect(assistantAnswer("أريد دراجة هوائية","sa",none.rows,null,null,null,none.stocked).text).toBe(assistantCopy("sa").nothingFits+" "+assistantCopy("sa").askMore);
 });
 it("a 'not featured' product is never among the offers the assistant shows, and is still found when asked for by name",()=>{
  // The store's strongest offer is a product it does not promote: the assistant's offers answer leaves it out.
  const top={...HIDDEN,offer:true,rank:0} as PublicListing,withTop=BIG.map(r=>r.listing_id===HIDDEN.listing_id?top:r);
  expect(byRank(withTop).filter(r=>r.offer||r.sale||r.kind==="bundle")[0]).toBe(top);
  const offers=assistantView(withTop,"sa","ما العروض اليوم؟").rows;
  expect(offers.length).toBe(4);expect(offers.every(isFeatured)).toBe(true);
  expect(assistantView(BIG,"sa",assistantCopy("sa").productQuestionLead+HIDDEN.title).rows).toEqual([HIDDEN]);
  const tiny=[{...HIDDEN,title:"مقلاة هوائية رقمية",slug:"fryer-1",listing_id:"f1"},{...BIG[2]!,title:"علبة حفظ",slug:"box-2",listing_id:"b2"}] as PublicListing[];
  expect(slugs(assistantView(tiny,"sa","أريد مقلاة هوائية").rows)).toEqual(["fryer-1"]);
 });
 it.each(HEALTH)("health «%s»: no product travels, and the page does not ask the store at all",q=>{
  expect(asksForHealthAdvice(q)).toBe(true);
  expect(assistantRows(q,"sa",RANKED)).toEqual([]);
  expect(assistantView(BIG,"sa",q).rows).toEqual([]);
  expect(assistantNeedsProducts(q,"sa")).toBe(false);
 });
 it("only a question that may be answered with products asks for them",()=>{
  for(const q of POLICY)expect(assistantNeedsProducts(q,"sa"),q).toBe(false);
  for(const q of PRODUCT)expect(assistantNeedsProducts(q,"sa"),q).toBe(true);
  expect(assistantNeedsProducts("","sa")).toBe(false);expect(assistantNeedsProducts("خ".repeat(501),"sa")).toBe(false);
  // A question about the open product page is answered from that page's facts.
  expect(assistantNeedsProducts("كم وزن هذا المنتج؟","sa",{slug:"x",title:"خلاط",specs:[{label:"الوزن",value:"1 كجم"}]})).toBe(false);
 });
});

describe("the Worker answers both (/api/public/view/cart, /api/public/view/assistant)",()=>{
 it("cart: the view's rows, read back by the store's parser, in a few kilobytes; the catalogue is the Worker's own read",async()=>{
  const inCart=cartOf(3),ids=inCart.map(r=>r.listing_id).sort(),db=database(BIG);
  const response=await ask("cart","store=sa&gap=9000&ids="+ids.join(","),db);
  expect(response.status).toBe(200);expect(response.headers.get("cache-control")).toBe("no-store");
  const text=await response.text();
  expect(text.length).toBeLessThan(6000);
  expect(parseViewAnswer("cart",JSON.parse(text),"sa")).toEqual(cartView(BIG,{ids,gap:9000}));
  const twelve=await ask("cart","store=sa&ids="+cartOf(12).map(r=>r.listing_id).join(","),db);
  expect((await twelve.text()).length).toBeLessThan(12_000);
 });
 it("assistant: at most four products and whether the store holds any",async()=>{
  const q=NAMED(BIG[900]!),db=database(BIG);
  const response=await ask("assistant","store=sa&q="+encodeURIComponent(q),db);
  expect(response.status).toBe(200);expect(response.headers.get("cache-control")).toBe("no-store");
  const text=await response.text();
  expect(text.length).toBeLessThan(4000);
  const view=parseViewAnswer("assistant",JSON.parse(text),"sa");
  expect(view).toEqual(assistantView(BIG,"sa",q));expect(view.rows.length).toBeGreaterThan(0);
  // A health question that reaches the route anyway is answered with no product.
  const health=parseViewAnswer("assistant",await (await ask("assistant","store=sa&q="+encodeURIComponent(HEALTH[0]!),db)).json(),"sa");
  expect(health).toEqual({rows:[],stocked:true});
 });
 it("400 for what is not allowed",async()=>{
  const db=database(BIG),id=BIG[0]!.listing_id;
  for(const bad of ["store=sa","store=sa&ids=","store=xx&ids="+id,"store=sa&ids=a%20b","store=sa&ids="+id+"&gap=-1","store=sa&ids="+id+"&gap=1.5","store=sa&ids="+id+"&gap=abc",
   "store=sa&ids="+id+"&pieces=bad%2Fid","store=sa&ids="+Array.from({length:ROWS_MAX+1},(_,i)=>"id"+i).join(",")])
   expect((await ask("cart",bad,db)).status,bad).toBe(400);
  for(const bad of ["store=sa","store=sa&q=","store=sa&q=%20%20","store=xx&q=a","store=sa&q="+"خ".repeat(501)])
   expect((await ask("assistant",bad,db)).status,bad).toBe(400);
  expect(db.calls).toEqual([]);
  expect((await ask("cart","store=sa&ids="+id+"&gap=0",db)).status).toBe(200);
  expect((await ask("assistant","store=sa&q="+encodeURIComponent("خ".repeat(500)),db)).status).toBe(200);
 });
 it("503, never an empty 200, when the catalogue cannot be read",async()=>{
  for(const [kind,query] of [["cart","store=sa&ids="+BIG[0]!.listing_id],["assistant","store=sa&q="+encodeURIComponent("خلاط")]] as const){
   resetEdgeMemory();
   const response=await ask(kind,query,database(BIG,{catalogue:false}));
   expect(response.status).toBe(503);expect(response.headers.get("cache-control")).toBe("no-store");
   expect(await response.json()).toEqual({error:"unavailable"});
  }
 });
 it("a wrong answer is a failed read in the browser, and the fallback gives the same view from the catalogue",async()=>{
  expect(()=>parseViewAnswer("assistant",{rows:[]},"sa")).toThrow();
  expect(()=>parseViewAnswer("assistant",{rows:BIG.slice(0,9).map(rawListing),stocked:true},"sa")).toThrow();
  expect(()=>parseViewAnswer("cart",{rows:"x"},"sa")).toThrow();
  const failing=vi.fn(async()=>new Response("{\"error\":\"unavailable\"}",{status:503})) as unknown as typeof fetch;
  await expect(readWorkerView("sa","cart",{ids:[BIG[0]!.listing_id]},failing)).rejects.toThrow();
  await expect(readWorkerView("sa","assistant",{q:"خلاط"},failing)).rejects.toThrow();
  const raw=BIG.map(rawListing);
  const direct=vi.fn(async(url:unknown,init?:RequestInit)=>{
   const fn=String(url).split("/rpc/")[1]??"",body=JSON.parse(String(init?.body??"{}")) as Record<string,unknown>;
   if(fn==="public_catalog"){const offset=Number(body["p_offset"]??0);return Response.json(raw.slice(offset,offset+Number(body["p_limit"]??50)));}
   return new Response("{}",{status:500});
  }) as unknown as typeof fetch;
  const ids=cartOf(3).map(r=>r.listing_id);
  expect(await readCatalogView("sa","cart",{ids,gap:9000},{request:direct,kept:true})).toEqual(computeView("cart",BIG,"sa",{ids,gap:9000}));
  expect(await readCatalogView("sa","assistant",{q:NAMED(BIG[900]!)},{request:direct,kept:true})).toEqual(computeView("assistant",BIG,"sa",{q:NAMED(BIG[900]!)}));
 });
});

/**
 * The visitor's browser: every address its `fetch` is asked for is written down. The views are answered by the Worker's
 * own handler. The whole catalogue (the fallback's read) is answered a page at a time, at the Worker's address and at
 * the database's (under the test runner the catalogue reader asks the database's address directly).
 */
function shop(rows:PublicListing[],o:{viewFails?:boolean}={}){
 let db=database(rows);const asked:string[]=[];
 browser.on=true;
 vi.stubGlobal("fetch",vi.fn(async(input:unknown,init?:RequestInit)=>{
  const url=new URL(String(input),"https://shop.test");asked.push(url.pathname+url.search);
  if(url.pathname.startsWith("/api/public/view/"))return o.viewFails?new Response("{\"error\":\"unavailable\"}",{status:503}):handlePublicView(url.pathname.slice("/api/public/view/".length),url.searchParams,db.deps);
  if(url.pathname==="/api/public/catalog"){const offset=Number(url.searchParams.get("offset")??0);return Response.json(db.raw.slice(offset,offset+100));}
  if(url.pathname==="/rest/v1/rpc/public_catalog"){const offset=Number((JSON.parse(String(init?.body??"{}")) as {p_offset?:number}).p_offset??0);return Response.json(db.raw.slice(offset,offset+100));}
  return new Response("null",{status:404});
 }));
 const views=(kind:string)=>asked.filter(a=>a.startsWith("/api/public/view/"+kind+"?")),catalogue=()=>asked.filter(a=>a.startsWith("/api/public/catalog")||a.startsWith("/rest/v1/rpc/public_catalog"));
 return {asked,views,catalogue,use:(next:PublicListing[])=>{db=database(next);}};
}
const storeCart=(rows:readonly PublicListing[])=>window.localStorage.setItem("yawmiyati.cart.v1.sa",JSON.stringify({lines:lines(rows)}));
const addOnSlugs=(box:HTMLElement)=>[...box.querySelectorAll("[data-add-on]")].map(li=>decodeURIComponent(li.querySelector("a")!.getAttribute("href")!.split("/p/")[1]!));
const source=(f:string)=>readFileSync(join(process.cwd(),"src/components/store",f),"utf8");

describe("the cart page in a visitor's browser",()=>{
 it.each([1,3,8])("%i line(s): one small request for the lines and the suggestions, never the catalogue",async n=>{
  const inCart=cartOf(n),net=shop(BIG);storeCart(inCart);
  const {container}=render(<ShopCartPage market="sa" type="cart"/>);
  await waitFor(()=>expect(container.querySelectorAll("[data-cart-line]")).toHaveLength(n));
  expect(container.querySelector("[data-cart-line] .text-destructive")).toBeNull();
  const want=slugs(cartAddOns(inCart,RANKED,CART_ADD_ONS));
  await waitFor(()=>expect(addOnSlugs(container)).toEqual(want));
  expect(net.views("cart")).toHaveLength(1);
  expect(net.catalogue()).toEqual([]);
  expect(net.asked.filter(a=>a.includes("/rest/v1/"))).toEqual([]);
  // A suggestion added: priced in place from the rows already here; the cart never goes back to the waiting block.
  fireEvent.click(container.querySelector("[data-add-on] button")!);
  expect(container.querySelector("[data-cart-waiting]")).toBeNull();
  await waitFor(()=>expect(container.querySelectorAll("[data-cart-line]")).toHaveLength(n+1));
  expect(container.querySelector("[data-cart-waiting]")).toBeNull();
  expect(container.querySelector("[data-cart-line] .text-destructive")).toBeNull();
  await waitFor(()=>expect(net.views("cart")).toHaveLength(2));
  expect(net.catalogue()).toEqual([]);
 });
 it("the lines wait for their own quantity offers (a line under a product), never longer than the ordering answer's limit",async()=>{
  // The rows now arrive before the offers: drawn at once, the "add a second and save" line came late and pushed lines down.
  let answer:(v:null)=>void=()=>{};
  pages.wait=new Promise<null>(r=>{answer=r;});
  const net=shop(BIG);storeCart(cartOf(3));
  const first=render(<ShopCartPage market="sa" type="cart"/>);
  await waitFor(()=>expect(net.views("cart")).toHaveLength(1));
  await new Promise(r=>setTimeout(r,200));
  expect(first.container.querySelector("[data-cart-waiting]")).not.toBeNull();
  answer(null);
  await waitFor(()=>expect(first.container.querySelectorAll("[data-cart-line]")).toHaveLength(3));
  first.unmount();
  // Offers that never arrive: the lines are drawn after CART_WAIT_MS all the same.
  pages.wait=new Promise<null>(()=>undefined);
  const started=Date.now(),second=render(<ShopCartPage market="sa" type="cart"/>);
  await waitFor(()=>expect(second.container.querySelectorAll("[data-cart-line]")).toHaveLength(3),{timeout:CART_WAIT_MS+2000});
  expect(Date.now()-started).toBeGreaterThanOrEqual(CART_WAIT_MS-100);
 },10000);
 it("short of free delivery: one more small request brings the suggestions that close it; the lines never go back to waiting",async()=>{
  const inCart=cartOf(2),subtotal=inCart.reduce((s,r)=>s+Number(r.price_minor),0),gap=9000,net=shop(BIG);storeCart(inCart);
  // Every product of this cart counts toward free delivery, so the distance is the threshold less the subtotal.
  const counted=inCart,all=BIG;
  net.use(all);
  offers.now={free_delivery:{threshold_minor:subtotal+gap},bundles:[]};
  const want=slugs(cartAddOns(counted,byRank(all),CART_ADD_ONS,BigInt(gap)));
  expect(want).not.toEqual(slugs(cartAddOns(counted,byRank(all),CART_ADD_ONS)));
  const {container}=render(<ShopCartPage market="sa" type="cart"/>);
  await waitFor(()=>expect(addOnSlugs(container)).toEqual(want));
  expect(container.querySelectorAll("[data-cart-line]")).toHaveLength(2);
  expect(net.views("cart")).toHaveLength(2);expect(net.views("cart")[1]).toContain("gap="+gap);
  expect(net.catalogue()).toEqual([]);
 });
 it("the Worker's view fails: the cart reads the catalogue as before and shows the same lines and suggestions",async()=>{
  const inCart=cartOf(3,11),net=shop(BIG,{viewFails:true});storeCart(inCart);
  const {container}=render(<ShopCartPage market="sa" type="cart"/>);
  await waitFor(()=>expect(container.querySelectorAll("[data-cart-line]")).toHaveLength(3),{timeout:8000});
  expect(container.querySelector("[data-cart-line] .text-destructive")).toBeNull();
  expect(net.views("cart").length).toBeGreaterThan(0);expect(net.catalogue().length).toBe(33);
  const want=slugs(cartAddOns(inCart,RANKED,CART_ADD_ONS));
  expect(addOnSlugs(container)).toEqual(want);
 },15000);
 it("the page's code holds no whole-catalogue read",()=>{
  for(const f of ["ShopCartPage.tsx","ShoppingAssistant.tsx"])expect(source(f),f).not.toMatch(/\b(useStoreCatalog|loadStoreCatalog|fetchPublicCatalog)\b/);
  expect(source("ShopCartPage.tsx")).toContain("useCartRows(market,query)");
  // The helper asks for the products of one question only (assistant-conversation.ts says when and with which words).
  expect(source("ShoppingAssistant.tsx")).toMatch(/readCatalogView\(market,"assistant",\{q\}?/);
  expect(readFileSync("src/lib/store/assistant-conversation.ts","utf8")).toContain("d.read(effectiveQuestion(question,market,ctx))");
 });
});

describe("the opened assistant in a visitor's browser",()=>{
 const open=()=>fireEvent.click(screen.getByRole("button",{name:assistantCopy("sa").openLabel}));
 const say=(q:string)=>{const input=screen.getByLabelText(assistantCopy("sa").inputLabel);fireEvent.change(input,{target:{value:q}});fireEvent.submit(input.closest("form")!);};
 const cards=()=>[...document.querySelectorAll("[data-assistant-product]")].map(e=>e.getAttribute("data-assistant-product"));
 it("opening it reads nothing; a product question asks for that answer's products only",async()=>{
  const net=shop(BIG);
  render(<ShoppingAssistant market="sa" products={[]}/>);
  open();
  await new Promise(r=>setTimeout(r,30));
  expect(net.asked).toEqual([]);
  const q="أريد "+NAMED(BIG[40]!);
  say(q);
  const want=slugs(assistantAnswer(q,"sa",RANKED).products);
  expect(want.length).toBeGreaterThan(0);
  await waitFor(()=>expect(cards()).toEqual(want));
  expect(net.views("assistant")).toHaveLength(1);expect(net.catalogue()).toEqual([]);expect(net.asked).toHaveLength(1);
  // A product the store does not promote, asked for by its name: found like any other.
  say(assistantCopy("sa").productQuestionLead+HIDDEN.title);
  await waitFor(()=>expect(cards()).toContain(HIDDEN.slug));
  expect(net.catalogue()).toEqual([]);
 });
 it("payment, delivery, returns and a health question ask the store for nothing, and a health question shows no product",async()=>{
  const net=shop(BIG);
  render(<ShoppingAssistant market="sa" products={[]}/>);
  open();
  say("كيف أدفع؟");
  await waitFor(()=>expect(screen.getByText(customerServiceCopy.sa.payment)).toBeTruthy());
  say(HEALTH[0]!);
  await waitFor(()=>expect(screen.getByText(assistantCopy("sa").healthAnswer)).toBeTruthy());
  expect(cards()).toEqual([]);
  expect(net.asked).toEqual([]);
 });
 it("the Worker's view fails: the answer still shows the same products, from the catalogue read as before",async()=>{
  const net=shop(BIG,{viewFails:true});
  render(<ShoppingAssistant market="sa" products={[]}/>);
  open();
  const q="أريد "+NAMED(BIG[40]!);
  say(q);
  await waitFor(()=>expect(cards()).toEqual(slugs(assistantAnswer(q,"sa",RANKED).products)),{timeout:8000});
  expect(net.views("assistant").length).toBeGreaterThan(0);
 },15000);
 it("nothing can be read at all: an honest answer without products, never an error",async()=>{
  browser.on=true;
  vi.stubGlobal("fetch",vi.fn(async()=>new Response("{}",{status:503})));
  render(<ShoppingAssistant market="eg" products={[]}/>);
  fireEvent.click(screen.getByRole("button",{name:assistantCopy("eg").openLabel}));
  const input=screen.getByLabelText(assistantCopy("eg").inputLabel);fireEvent.change(input,{target:{value:"أريد خلاطًا"}});fireEvent.submit(input.closest("form")!);
  await waitFor(()=>expect(screen.getByText(assistantCopy("eg").nothingFits)).toBeTruthy(),{timeout:12000});
  expect(cards()).toEqual([]);
 },20000);
});
