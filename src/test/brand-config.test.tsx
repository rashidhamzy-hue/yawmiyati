import {describe,expect,it,vi} from "vitest";
import {render,waitFor} from "@testing-library/react";
import type {ReactElement} from "react";
import {readFileSync,readdirSync,statSync} from "node:fs";
import {join} from "node:path";
/**
 * The brand is one configuration (supabase/functions/_shared/brand.ts, read by the storefront through src/lib/brand.ts).
 * This file proves a rename: the configuration is swapped for another brand, and everything a customer, a search engine,
 * a share card or the owner reads must carry the new name and none of the old one. (25 Dec 2026, owner: "the brand
 * name may change before launch… a rename is one change plus new logo files".)
 */
const FAKE={nameAr:"نوارة",nameLatin:"Nawara",domain:"nawara.example",move:{to:"",stage:"off"} as const};
const SOCIAL=[{network:"instagram",url:"https://instagram.example/nawara",label:"إنستغرام"},{network:"snapchat",url:"https://snapchat.example/add/nawara",label:"سناب شات"}];
vi.mock("../../supabase/functions/_shared/brand",async importOriginal=>{
 const real=await importOriginal<typeof import("../../supabase/functions/_shared/brand")>();
 return {...real,...real.brandFrom({...real.BRAND,nameAr:"نوارة",nameLatin:"Nawara",domain:"nawara.example",move:{to:"",stage:"off"},otherDomains:[],connectorDomain:"nawara.example",
  social:[{network:"instagram",url:"https://instagram.example/nawara",label:"إنستغرام"},{network:"snapchat",url:"https://snapchat.example/add/nawara",label:"سناب شات"}]})};
});
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
vi.mock("@tanstack/react-router",async importOriginal=>{
 const real=await importOriginal<typeof import("@tanstack/react-router")>();
 return {...real,useRouterState:({select}:{select:(s:unknown)=>unknown})=>select({location:{pathname:(globalThis as {__path?:string}).__path??"/sa/no-such-page"}}),useRouter:()=>({invalidate(){}})};
});
import {StoreFooter,StoreHeader} from "../components/store/StoreChrome";
import {StoreCommerceGuard} from "../components/store/StoreCommerceGuard";
import {rememberPlacedOrder} from "../lib/store/order-client";
import {StoreChooser} from "../components/store/StoreChooser";
import {MarketPreview} from "../components/store/MarketPreview";
import {marketDictionary} from "../lib/store/dictionary";
import {metaCopy} from "../lib/store/meta-copy";
import {chromeCopy} from "../lib/store/chrome-copy";
import {infoPageMetadata,categoryPageMetadata,productPageMetadata} from "../lib/store/store-page-metadata";
import {productHead} from "../lib/seo/route-head";
import {shareMeta} from "../lib/seo/share-meta";
import {SITE_ORIGIN,marketUrl,sharedPageLinks} from "../lib/seo/site";
import {PRODUCTION_HOSTS} from "../lib/seo/indexing";
import {organizationNode,websiteNode,breadcrumbNode,productNode} from "../lib/seo/structured-data";
import {robotsTxt,sitemapIndexXml,marketSitemapXml,llmsTxt,merchantFeedXml,metaFeedXml,storeFacts} from "../lib/seo/endpoints";
import {verifiedBrand} from "../lib/seo/verified-brand";
import {renderErrorPage} from "../lib/error-page";
import {sentryEnvironment} from "../lib/monitoring/sentry-config";
import {productionHost} from "../lib/store/offer-source";
import {wooAuthorizeUrl} from "../lib/store/brain-client";
import {wwwRedirect} from "../server";
import {Route as RootRoute} from "../routes/__root";
import {Route as HomeRoute} from "../routes/sa.index";
import {Route as ChooserRoute} from "../routes/index";
import {ARABIC_VOICE,BANNED_WORDING,HOUSE_SPELLING} from "../../supabase/functions/_shared/brain/language-rules";
import {audiencePrompt} from "../../supabase/functions/_shared/brain/selection";
import {ownerNote} from "../../supabase/functions/_shared/assistant/whatsapp";
import {BRAND,brandManifest} from "../lib/brand";
import {scanSource,SKIP} from "../../scripts/brand-scan";
import type {PublicListing} from "../lib/store/public-catalog";

const stores=["sa","ae","om","eg","iq"] as const;
/**
 * Things that carry the old word and are NOT the brand: technical names no customer reads. They are not renamed with
 * the brand (docs/handoff/BRAND-RENAME.md, "not covered by the configuration"), so the proof removes them before it looks.
 */
const IDENTIFIERS:RegExp[]=[
 /\byawmiyati-market-options\b/g,/\bmobile-yawmiyati-menu\b/g,/\bdata-yawmiyati-market\b/g, // DOM ids and data attributes of the header
 /\byawmiyati-(?:product-page|order-bar|assistant-open)\b/g,                               // body classes the stylesheet reads
 /\byawmiyati:[a-z-]+/g,/\byawmiyati\.[a-z_]+(?:\.v\d+)?\.?/g,                              // browser event names and storage keys
 /"Yawmiyati Fallback"/g,                                                                  // the fallback font's internal family name
];
const OLD=/يومياتي|yawmiyati/i;
const clean=(text:string)=>IDENTIFIERS.reduce((t,re)=>t.replace(re,""),text);
const expectRenamed=(text:string,needs:readonly string[]=[FAKE.nameAr])=>{
 const seen=clean(text),at=seen.search(OLD);
 expect(at<0?"":seen.slice(Math.max(0,at-60),at+60)).toBe("");
 for(const word of needs)expect(seen).toContain(word);
};
const listing={slug:"abc",title:"منظّم أدراج من ثلاث قطع",price_minor:"4900",currency:"SAR",image:"studio-11111111-2222-3333-4444-555555555555.jpg",approved_category_slugs:["organize"],updated_at:"2026-12-01T00:00:00Z"} as unknown as PublicListing;
const read=async()=>[listing],sets=async()=>["coffee-corner"];
const headText=(head:{meta?:readonly object[];links?:readonly object[];scripts?:readonly object[]})=>JSON.stringify(head);

describe("a rename is one change: the configuration",()=>{
 it("the test really runs on another brand",()=>{
  expect(BRAND.nameAr).toBe(FAKE.nameAr);expect(SITE_ORIGIN).toBe("https://nawara.example");
  expect(PRODUCTION_HOSTS).toEqual(["nawara.example","www.nawara.example"]);
 });
 it.each(stores)("%s: every word of the dictionary follows it",market=>{
  const texts:string[]=[];
  const walk=(v:unknown)=>{
   if(typeof v==="string")texts.push(v);
   else if(typeof v==="function"){try{texts.push(String((v as (...a:unknown[])=>unknown)("3",5)));}catch{/* a function that needs other arguments carries no name */}}
   else if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==="object")Object.values(v).forEach(walk);
  };
  walk(marketDictionary(market));
  expect(texts.length).toBeGreaterThan(700);
  expectRenamed(texts.join("\n"),[FAKE.nameAr,"اسأل هنا","نوارة. جميع الحقوق محفوظة."]);
 });
 it.each(stores)("%s: the home page, header, footer and meta titles",market=>{
  (globalThis as {__path?:string}).__path="/"+market;
  const home=render(<MarketPreview market={market}/>);
  // The home page shows three questions since 30 Dec 2026; the one that names the helper is on the help page.
  expectRenamed(home.container.innerHTML,[FAKE.nameAr]);
  home.unmount();
  const header=render(<StoreHeader market={market}/>);
  expect(header.container.querySelector("[data-wordmark] img[data-logo=wide]")!.getAttribute("alt")).toBe("نوارة");
  expectRenamed(header.container.innerHTML);
  header.unmount();
  const footer=render(<StoreFooter market={market}/>);
  expectRenamed(footer.container.innerHTML,["نوارة","نوارة. جميع الحقوق محفوظة."]);
  const meta=metaCopy(market);
  expectRenamed(JSON.stringify(meta,(_,v)=>typeof v==="function"?v("س"):v),[meta.homeTitle,"| نوارة "]);
  for(const m of [infoPageMetadata(market,"help"),categoryPageMetadata(market,"home"),productPageMetadata(market,listing),productPageMetadata(market,null)])
   expectRenamed(m.title+"\n"+m.description,["نوارة"]);
  expectRenamed(headText({meta:shareMeta(market,{title:meta.homeTitle,description:meta.homeDescription},"/info/help"),links:sharedPageLinks(market,"/info/help")}),['"og:site_name","content":"نوارة"',"https://nawara.example/"+market+"/info/help"]);
 });
 it("the Saudi home route's head, the root head and the store chooser",()=>{
  expectRenamed(headText(HomeRoute.options.head!({} as never) as object),["نوارة السعودية","https://nawara.example/sa"]);
  const root=RootRoute.options.head!({} as never) as {meta:{title?:string}[];links:{rel:string;href:string}[]};
  expectRenamed(headText(root),['"title":"نوارة"',"نوارة: متجر"]);
  // The logo files are named by the configuration.
  expect(root.links.filter(l=>/icon|manifest/.test(l.rel)).map(l=>l.href)).toEqual([BRAND.assets.faviconSvg,BRAND.assets.faviconIco,BRAND.assets.appleTouchIcon,BRAND.assets.manifest]);
  expectRenamed(headText(ChooserRoute.options.head!({} as never) as object),["نوارة — "+BRAND.slogan]);
  const chooser=render(<StoreChooser/>);
  expectRenamed(chooser.container.innerHTML,["نوارة"]);
 });
 it("a product page's head: title, canonical address, structured data",()=>{
  const head=productHead("sa",listing as never);
  expectRenamed(headText(head),["نوارة","https://nawara.example/sa/p/abc"]);
  const node=JSON.stringify(productNode("sa",listing));
  expectRenamed(node,["https://nawara.example/sa/p/abc"]);
  // The store's name is never a product's brand, whatever the store is called.
  expect(verifiedBrand({brand_verified:"نوارة"})).toBeNull();expect(verifiedBrand({brand_verified:"NAWARA"})).toBeNull();
  expect(verifiedBrand({brand_verified:"Philips"})).toBe("Philips");
 });
 it("the 404 inside a store, the 404 outside the stores and the app's error page",()=>{
  const NotFound=RootRoute.options.notFoundComponent as ()=>ReactElement;
  (globalThis as {__path?:string}).__path="/sa/no-such-page";
  const inStore=render(<NotFound/>);
  expectRenamed(inStore.container.innerHTML,["نوارة",chromeCopy("sa").notFoundTitle]);
  inStore.unmount();
  (globalThis as {__path?:string}).__path="/kw";
  const outside=render(<NotFound/>);
  expectRenamed(outside.container.innerHTML,["نوارة"]);
  // Outside the stores the page carries its own wordmark (inside a store the store's frame draws it).
  expect(outside.container.querySelector("main a img")!.getAttribute("alt")).toBe("نوارة");
 });
 it("the standalone 500 page (the server's own, when the app could not render)",()=>{
  const html=renderErrorPage();
  expectRenamed(html,[chromeCopy("sa").errorTitle,'<div class="brand">نوارة<span aria-hidden="true"></span></div>',"العودة إلى نوارة",'aria-label="متاجر نوارة"']);
 });
 it("robots.txt, the sitemaps, llms.txt, both feeds and the store facts",async()=>{
  // Indexing is off, so every host answers the closed file; with the switch on the Sitemap line reads the same origin (sitemapIndexXml below).
  expectRenamed(robotsTxt("nawara.example"),["# Nawara — "]);
  expectRenamed(robotsTxt("yawmiyati.shop").replace("yawmiyati.shop",""),["# Nawara — not open for indexing on this host.","Disallow: /"]);
  expectRenamed(sitemapIndexXml(),["https://nawara.example/sitemaps/iq.xml"]);
  expectRenamed(await llmsTxt(read as never),["# Nawara (نوارة)","> Nawara is an Arabic online lifestyle store","نوارة العراق","https://nawara.example/sa/p/abc"]);
  for(const market of stores){
   expectRenamed(await marketSitemapXml(market,read as never,sets),["https://nawara.example/"+market+"/p/abc","https://nawara.example/"+market+"/set/coffee-corner"]);
   const google=await merchantFeedXml(market,read as never);
   expectRenamed(google,["<title>نوارة ","https://nawara.example/media/"]);
   expect(google).not.toContain("<g:brand>");
   expectRenamed(await metaFeedXml(market,read as never),["<title>نوارة "]);
   expectRenamed(JSON.stringify(storeFacts(market)),["نوارة","https://nawara.example/"+market+"/info/help"]);
  }
 });
 it("structured data: Organization (with the social accounts), WebSite, breadcrumbs",()=>{
  const org=organizationNode() as Record<string,unknown>;
  expect(org).toMatchObject({name:"نوارة",alternateName:"Nawara",url:"https://nawara.example/","@id":"https://nawara.example/#organization",sameAs:SOCIAL.map(s=>s.url)});
  expectRenamed(JSON.stringify([org,websiteNode("eg"),breadcrumbNode("eg",[{name:"مركز المساعدة",suffix:"/info/help"}])]),["نوارة مصر",marketUrl("eg","/info/help")]);
 });
 it("the footer shows the social accounts the configuration lists",()=>{
  const {container}=render(<StoreFooter market="ae"/>);
  const links=Array.from(container.querySelectorAll("footer [data-footer-social] a"));
  expect(links.map(a=>[a.getAttribute("href"),a.getAttribute("aria-label"),a.getAttribute("data-social"),!!a.querySelector("svg path")])).toEqual(SOCIAL.map(s=>[s.url,"نوارة على "+s.label,s.network,true]));
  expect(links.every(a=>a.className.includes("ym-social")&&a.getAttribute("target")==="_blank"&&a.getAttribute("rel")!.includes("noopener"))).toBe(true);
  expect(container.querySelector("footer [data-footer-social]")!.getAttribute("aria-label")).toBe(chromeCopy("ae").footerSocial);
 });
 // Owner, 30 Dec 2026: links to follow the store under a new order's thanks, only while the configuration lists an account.
 it("the thank-you page shows the social accounts once: under the thanks, and then not again in the footer",async()=>{
  window.history.pushState({},"","/ae/order/YW-AE-1001");
  rememberPlacedOrder({market:"ae",order_number:"YW-AE-1001",total_minor:12900,delivery_minor:0,next:"call"});
  const {container,unmount}=render(<StoreCommerceGuard market="ae" type="order"/>);
  await waitFor(()=>expect(container.querySelector("[data-order-placed]")).not.toBeNull());
  const links=Array.from(container.querySelectorAll("[data-follow-links] a"));
  expect(links.map(a=>[a.getAttribute("href"),a.getAttribute("aria-label")])).toEqual(SOCIAL.map(s=>[s.url,"نوارة على "+s.label]));
  expect(links.every(a=>a.className.includes("ym-social")&&a.getAttribute("target")==="_blank"&&a.getAttribute("rel")!.includes("noopener"))).toBe(true);
  expect(container.querySelector("[data-footer-social]")).toBeNull();
  for(const s of SOCIAL)expect(container.querySelectorAll(`a[href="${s.url}"]`)).toHaveLength(1);
  unmount();window.sessionStorage.clear();
  // No new order on the page (an old link): the footer keeps its row.
  const old=render(<StoreCommerceGuard market="ae" type="order"/>).container;
  expect(old.querySelector("[data-follow-links]")).toBeNull();expect(old.querySelector("[data-footer-social]")).not.toBeNull();
  window.history.pushState({},"","/");
 });
 it("hosts, redirects and the order sites follow the domain",()=>{
  expect(wwwRedirect("https://www.nawara.example/sa/p/x?a=1")!.headers.get("location")).toBe("https://nawara.example/sa/p/x?a=1");
  expect(wwwRedirect("https://www.yawmiyati.shop/sa")).toBeNull();
  expect(sentryEnvironment("nawara.example")).toBe("production");expect(sentryEnvironment("yawmiyati.shop")).toBe("staging");
  expect(productionHost("preview.nawara.example")).toBe(true);expect(productionHost("yawmiyati.shop")).toBe(false);
  expect(wooAuthorizeUrl("https://ops-sa.nawara.example","t","https://nawara.example/admin","https://x.example/cb")).toContain("app_name=Nawara");
  expect(()=>wooAuthorizeUrl("https://ops-sa.yawmiyati.shop","t","https://nawara.example/admin","https://x.example/cb")).toThrow();
 });
 it("the manifest, the page writer's rules, the screening prompt and the owner's WhatsApp note",()=>{
  expect(JSON.parse(brandManifest())).toMatchObject({name:"نوارة",short_name:"نوارة",theme_color:BRAND.colours.primary.hex,background_color:BRAND.colours.background.hex,icons:[{src:"/icon-192.png"},{src:"/icon-512.png"},{src:"/favicon.svg"}]});
  expectRenamed(ARABIC_VOICE,["all five Nawara stores"]);
  expectRenamed(audiencePrompt(["x"]).system,["for Nawara,"]);
  expectRenamed(ownerNote("sa","966500000000","مرحبًا","human"),["Nawara SA"]);
  expect(BANNED_WORDING.some(([re])=>re.test("قريبًا في نوارة"))).toBe(true);
  expectRenamed(JSON.stringify(HOUSE_SPELLING.map(r=>[r.re.source,r.say])),["قصة نوارة"]);
 });
});

describe("the brand is written in one place only",()=>{
 const files=(dir:string,out:string[]=[]):string[]=>{
  for(const name of readdirSync(dir)){const path=join(dir,name);if(statSync(path).isDirectory())files(path,out);else if(/\.tsx?$/.test(name))out.push(path);}
  return out;
 };
 it("no source file outside the configuration writes the name, the Latin name or the domain",()=>{
  const found=[...files("src"),...files("supabase/functions")].flatMap(path=>scanSource(path.replace(/\\/g,"/"),readFileSync(path,"utf8")));
  expect(found.map(f=>f.file+":"+f.line+" "+f.what+": "+f.text.slice(0,80))).toEqual([]);
 });
 it("the guard catches a new literal, in either brand, and leaves identifiers and comments alone",()=>{
  const scan=(code:string)=>scanSource("src/components/store/New.tsx",code).map(f=>f.what);
  expect(scan('export const a="مرحبًا بك في يومياتي";')).toEqual(["the Arabic name"]);
  expect(scan('export const a="مرحبًا بك في نوارة";')).toEqual(["the Arabic name"]);
  // Written with vowel marks it is the same name (1 Jan 2027: «يوميّاتي» stood in seven pages and no check saw it).
  expect(scan('export const a="من متجر يوميّاتي";')).toEqual(["the Arabic name"]);
  expect(scan("export const A=()=><p>تسوّق من يومياتي</p>;")).toEqual(["the Arabic name"]);
  expect(scan("export const a=`Welcome to Yawmiyati ${1}`;")).toEqual(["the Latin name"]);
  expect(scan('export const a="Nawara store";')).toEqual(["the Latin name"]);
  expect(scan('export const a="https://yawmiyati.shop/sa";')).toEqual(["the domain"]);
  expect(scan('export const a="https://www.nawara.example/sa";')).toEqual(["the domain"]);
  expect(scan('export const a="yawmiyati";')).toEqual(["a `yawmiyati` that is not a known identifier"]);
  // Technical names and comments are not the brand.
  expect(scan('// Yawmiyati يومياتي yawmiyati.shop\nexport const a=["yawmiyati.cart.v1.sa","yawmiyati:open-search","yawmiyati-order-bar","/functions/v1/yawmiyati-order",import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"]];')).toEqual([]);
  // Tests and fixtures may say today's words.
  expect(SKIP.test("src/test/x.test.ts")).toBe(true);expect(scanSource("src/test/x.test.ts",'export const a="يومياتي";')).toEqual([]);
 });
 it("the manifest in public/ says what the real configuration says, and every logo file exists",async()=>{
  const real=await vi.importActual<typeof import("../../supabase/functions/_shared/brand")>("../../supabase/functions/_shared/brand");
  expect(JSON.parse(readFileSync("public"+real.BRAND.assets.manifest,"utf8"))).toEqual(JSON.parse(real.brandManifest()));
  for(const path of Object.values(real.BRAND.assets))expect(statSync("public"+path).size).toBeGreaterThan(100);
  // The owner's four accounts, in his order (31 Dec 2026).
  expect(real.BRAND.social.map(s=>s.network)).toEqual(["snapchat","tiktok","instagram","facebook"]);expect(real.brandSameAs()).toHaveLength(4);
  expect(real.BRAND_ORIGIN).toBe("https://"+real.BRAND.domain);expect(real.BRAND.contact).toBe("hi@souqhana.com");
 });
 it("a text kept in the database shows today's name after a rename, and is left alone before one",async()=>{
  const real=await vi.importActual<typeof import("../../supabase/functions/_shared/brand")>("../../supabase/functions/_shared/brand");
  const text="خلاط يدوي | يومياتي عُمان · Yawmiyati · https://yawmiyati.shop/om/p/abc";
  expect(real.brandFrom({...real.BRAND,former:[]}).brandText(text)).toBe(text);
  const former=[{nameAr:"يومياتي",nameLatin:"Yawmiyati",domain:"yawmiyati.shop"}],now=real.brandFrom({...real.BRAND,...FAKE,former});
  expect(now.brandText(text)).toBe("خلاط يدوي | نوارة عُمان · Nawara · https://nawara.example/om/p/abc");
  // Renamed, on the same domain.
  expect(real.brandFrom({...real.BRAND,...FAKE,domain:"yawmiyati.shop",former:[{...former[0]!,domain:""}]}).brandText(text)).toContain("https://yawmiyati.shop/om/p/abc");
 });
 it("the colours of the stylesheet and of the standalone error page are the configuration's",async()=>{
  const real=await vi.importActual<typeof import("../../supabase/functions/_shared/brand")>("../../supabase/functions/_shared/brand"),css=readFileSync("src/styles.css","utf8"),page=renderErrorPage();
  for(const [token,colour] of Object.entries(real.BRAND.colours))expect(css).toContain(`\n  --${token}: ${colour.css};`);
  expect(page).toContain(real.BRAND.colours.primary.hex);
 });
});
