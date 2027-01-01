import {describe,expect,it} from "vitest";
import {INDEXING_LIVE,marketUrl,minorToDecimal,productSuffix,sharedPageLinks,hostMayBeIndexed} from "@/lib/seo/site";
import {CatalogUnavailable,handleSeoRequest,llmsTxt,marketSitemapXml,merchantFeedXml,metaFeedXml,robotsTxt,robotsHeaderFor,sitemapIndexXml} from "@/lib/seo/endpoints";
import {metaEventFor} from "@/lib/analytics/meta-events";
import {faqNode,productNode} from "@/lib/seo/structured-data";
import {productHead,setHead} from "@/lib/seo/route-head";
import {commerceFacts} from "@/lib/seo/commerce-facts";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {parsePublicListings,parsePublicProductPage,type PublicCategorySlug,type PublicListing} from "@/lib/store/public-catalog";
import {markets} from "@/lib/store/markets";
import type {MarketCode} from "@/lib/store/markets";

const listing=(over:Partial<PublicListing>={}):PublicListing=>({listing_id:"L1",slug:"milk-frother",title:"خفّاقة حليب",price_minor:"8900",currency:"SAR",...over});
const inSection=(section:PublicCategorySlug,n:number,currency="SAR")=>Array.from({length:n},(_,i)=>listing({slug:section+"-"+(i+1),listing_id:section+i,currency,approved_category_slugs:[section]}));
const reader=(rows:Partial<Record<MarketCode,PublicListing[]>>)=>async(m:MarketCode)=>rows[m]??[];

// The owner's feed switches, on for these tests; off and unreadable: tracking-feeds.test.ts.
const NO_SETS=async()=>[];
const FEEDS_ON=async()=>({feed_google:true,feed_snapchat:true,feed_tiktok:true});
describe("S5 indexing stays off until owner launch approval",()=>{
 it("launch switch is off and every host is noindex",()=>{
  expect(INDEXING_LIVE).toBe(false);
  for(const host of ["souqhana.com","www.souqhana.com","yawmiyati-storefront-staging.rashid-hamzy.workers.dev","staging.souqhana.com"]){
   expect(hostMayBeIndexed(host)).toBe(false);
   expect(robotsHeaderFor(host)).toBe("noindex, nofollow");
   expect(robotsTxt(host)).toContain("Disallow: /\n");
  }
 });
});

describe("canonical and hreflang",()=>{
 it("links all five Arabic regional stores plus x-default",()=>{
  const links=sharedPageLinks("eg","/c/kitchen");
  expect(links[0]).toEqual({rel:"canonical",href:"https://souqhana.com/eg/c/kitchen"});
  expect(links.filter(l=>l.hrefLang).map(l=>l.hrefLang)).toEqual(["ar-SA","ar-AE","ar-OM","ar-EG","ar-IQ","x-default"]);
  expect(links.find(l=>l.hrefLang==="x-default")!.href).toBe("https://souqhana.com/sa/c/kitchen");
 });
 it("never publishes simulated or demo slugs",()=>{
  expect(productSuffix("milk-frother")).toBe("/p/milk-frother");
  expect(productSuffix("sim-123")).toBeNull();
  expect(productSuffix("demo-cup")).toBeNull();
  expect(productSuffix("../x")).toBeNull();
 });
 it("converts minor units exactly",()=>{
  expect(minorToDecimal("8900",2)).toBe("89");
  expect(minorToDecimal("8950",2)).toBe("89.5");
  expect(minorToDecimal("3500",3)).toBe("3.5");
  expect(minorToDecimal("5",2)).toBe("0.05");
  expect(minorToDecimal("7000000",3)).toBe("7000");
 });
});

describe("Product JSON-LD from released data only",()=>{
 it("includes price, COD, real shipping and return window",()=>{
  const node=productNode("sa",{...listing(),description:"وصف"})!;
  expect(node.url).toBe("https://souqhana.com/sa/p/milk-frother");
  expect(node.offers.price).toBe("89");
  expect(node.offers.priceCurrency).toBe("SAR");
  expect(node.offers.shippingDetails!.shippingRate.value).toBe("28");
  expect(node.offers.hasMerchantReturnPolicy!.merchantReturnDays).toBe(7);
  expect(JSON.stringify(node)).not.toMatch(/aggregateRating|review|brand/);
 });
 it("states delivery from the confirmed facts: one fee per store, 0 from the store's free-delivery amount, no handling time",()=>{
  const eg=productNode("eg",listing({currency:"EGP"}))!.offers.shippingDetails as unknown as {shippingRate:Record<string,string>};
  expect(eg.shippingRate).toMatchObject({value:"105",currency:"EGP"});
  const included=productNode("sa",listing(),null,8900)!.offers.shippingDetails as unknown as {shippingRate:Record<string,string>};
  expect(included.shippingRate["value"]).toBe("0");
  expect((productNode("sa",listing(),null,8901)!.offers.shippingDetails as unknown as {shippingRate:Record<string,string>}).shippingRate["value"]).toBe("28");
  expect(JSON.stringify(productNode("sa",listing()))).not.toContain("handlingTime");
 });
 it("omits facts that are not published (a defective-only return window is not a return policy)",()=>{
  expect(productNode("iq",listing({currency:"IQD",price_minor:"25000000"}))!.offers.hasMerchantReturnPolicy).toBeUndefined();
 });
 it("rejects currency mismatch and unpublishable slugs",()=>{
  expect(productNode("ae",listing())).toBeNull();
  expect(productNode("sa",listing({slug:"demo-x"}))).toBeNull();
 });
 it("product head stays noindex and has a canonical only with real data",()=>{
  const empty=productHead("sa",null);
  expect(empty.links).toEqual([]);expect(empty.scripts).toEqual([]);
  const real=productHead("sa",{...listing(),description:"وصف"});
  expect(real.links).toEqual([{rel:"canonical",href:"https://souqhana.com/sa/p/milk-frother"}]);
  expect(real.meta).toContainEqual({name:"robots",content:"noindex,nofollow"});
  expect(real.scripts[0].children).not.toContain("<");
 });
 it("product head carries FAQ, section breadcrumb and video from the approved page, in the fixed layout",()=>{
  const img="11111111-2222-3333-4444-555555555555.jpg",vid="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.mp4";
  const page=parsePublicProductPage({release:"public_approved",market:"sa",listing_id:"l1",category:"kitchen",images:[{id:img,alt:"خفاقة حليب"}],videos:[vid],
   page:{title:"خفاقة حليب",description:"وصف.",benefit_line:"رغوة ناعمة في ثوانٍ.",bullets:["أ","ب","ج"],in_box:["خفاقة"],how_to_use:["اضغط الزر"],
    faq:[{q:"هل تحتاج بطاريات؟",a:"نعم، تعمل ببطاريتين."},{q:"هل تُغسل؟",a:"يُغسل الرأس بالماء."}],seo:{title:"خفاقة حليب كهربائية",description:"خفاقة حليب لرغوة ناعمة."}}},"sa","l1")!;
  expect(page).toMatchObject({benefit_line:"رغوة ناعمة في ثوانٍ.",in_box:["خفاقة"],how_to_use:["اضغط الزر"]});
  const head=productHead("sa",{...listing(),listing_id:"l1",description:"وصف",page});
  const g=JSON.parse(head.scripts[0].children)["@graph"] as Record<string,any>[];
  expect(g.map(n=>n["@type"])).toEqual(["Product","BreadcrumbList","FAQPage","VideoObject"]);
  expect(g[1].itemListElement.map((i:any)=>i.item)).toEqual(["https://souqhana.com/sa","https://souqhana.com/sa/c/kitchen","https://souqhana.com/sa/p/milk-frother"]);
  expect(g[2].mainEntity[0]).toEqual({"@type":"Question",name:"هل تحتاج بطاريات؟",acceptedAnswer:{"@type":"Answer",text:"نعم، تعمل ببطاريتين."}});
  expect(g[3].contentUrl).toBe("https://souqhana.com/media/v/"+vid);expect(g[3]).not.toHaveProperty("duration");
  expect(faqNode("https://x/y",[{q:"س",a:"ج"}])).toBeNull();
 });
});

describe("commerce facts mirror customer copy",()=>{
 it("shipping numbers appear in each market's customer copy",()=>{
  const arabic=(s:string)=>s; // Western digits in every market since 29 Nov 2026
  expect(customerServiceCopy.sa.shipping).toContain(arabic("28"));
  expect(customerServiceCopy.ae.shipping).toContain(arabic("19"));
  expect(customerServiceCopy.om.shipping).toContain(arabic("3"));
  expect(customerServiceCopy.eg.shipping).toContain(arabic("105"));
  expect(customerServiceCopy.iq.shipping).toContain("7,000");
  expect(customerServiceCopy.sa.returns).toContain(arabic(String(commerceFacts.sa.returnDays)));
  expect(customerServiceCopy.eg.returns).toContain(arabic(String(commerceFacts.eg.defectiveOnlyReturnDays)));
  expect(customerServiceCopy.om.returns).toContain(arabic(String(commerceFacts.om.defectiveOnlyReturnDays)));
 });
});

describe("crawler files",()=>{
 it("sitemap index lists five market sitemaps on the production origin",()=>{
  const xml=sitemapIndexXml();
  for(const m of ["sa","ae","om","eg","iq"])expect(xml).toContain(`https://souqhana.com/sitemaps/${m}.xml`);
 });
 it("market sitemap has shared pages with alternates and released products only",async()=>{
  const xml=await marketSitemapXml("sa",reader({sa:[...inSection("kitchen",3),listing({slug:"demo-x",listing_id:"L2"})]}),async()=>[]);
  expect(xml).toContain("<loc>https://souqhana.com/sa</loc>");
  expect(xml).toContain("<loc>https://souqhana.com/sa/c/kitchen</loc>");
  expect(xml).toContain('hreflang="ar-IQ" href="https://souqhana.com/iq/info/shipping-returns"');
  expect(xml).toContain("<loc>https://souqhana.com/sa/p/kitchen-1</loc>");
  expect(xml).not.toContain("demo-x");
  expect(xml).not.toMatch(/\/cart|\/checkout|\/search/);
 });
 it("sitemap lists the offers page and sets only while the store has a set on sale",async()=>{
  const none=await marketSitemapXml("eg",reader({}),async()=>[]);
  expect(none).not.toMatch(/\/offers|\/set\//);
  const xml=await marketSitemapXml("eg",reader({}),async()=>["coffee-corner","coffee-corner","demo-set","Bad Slug","sim-x"]);
  expect(xml).toContain("<loc>https://souqhana.com/eg/offers</loc>");
  expect(xml.match(/<loc>https:\/\/souqhana\.com\/eg\/set\//g)).toHaveLength(1);
  expect(xml).toContain("<loc>https://souqhana.com/eg/set/coffee-corner</loc>");
  // The offers page exists in every store: its sitemap entry names the five stores, exactly as its page head does.
  expect(xml).toContain('<loc>https://souqhana.com/eg/offers</loc><xhtml:link rel="alternate" hreflang="ar-SA" href="https://souqhana.com/sa/offers"/>');
  expect(xml).toContain('hreflang="x-default" href="https://souqhana.com/sa/offers"/>');
  // A set is one store's own: no alternates.
  expect(xml).toContain("<url><loc>https://souqhana.com/eg/set/coffee-corner</loc></url>");
  // A sets read that FAILED is not "no sets": the file is refused, not served without its offers pages.
  await expect(marketSitemapXml("eg",reader({}),async()=>{throw Error("down");})).rejects.toBeInstanceOf(CatalogUnavailable);
 });
 it("a section is in the sitemap only when the store lists it: 3 or more products",async()=>{
  const xml=await marketSitemapXml("ae",reader({ae:[...inSection("kitchen",3,"AED"),...inSection("car",2,"AED"),listing({slug:"loose",listing_id:"X",currency:"AED"})]}),async()=>[]);
  expect(xml).toContain("<loc>https://souqhana.com/ae/c/kitchen</loc>");
  expect(xml).not.toContain("/ae/c/car</loc>");
  expect(xml.match(/<loc>https:\/\/souqhana\.com\/ae\/c\//g)).toHaveLength(1);
  // A store with no product lists no section, and still its home and information pages (the brand story was removed on 26 Dec 2026).
  const empty=await marketSitemapXml("om",reader({}),async()=>[]);
  expect(empty).not.toContain("/om/c/");
  expect(empty).not.toContain("/story");
  for(const suffix of ["","/info/help","/info/privacy","/info/terms","/info/shipping-returns"])expect(empty).toContain(`<loc>https://souqhana.com/om${suffix}</loc>`);
  // llms.txt follows the same rule.
  const llms=await llmsTxt(reader({ae:[...inSection("kitchen",3,"AED"),...inSection("car",2,"AED")]}));
  expect(llms).toContain("(https://souqhana.com/ae/c/kitchen)");expect(llms).not.toContain("/ae/c/car)");expect(llms).not.toContain("/sa/c/");
 });
 it("lastmod: only a date the database gave, on that product; never the time of the request",async()=>{
  const xml=await marketSitemapXml("sa",reader({sa:[listing({updated_at:"2026-12-20T08:30:00.000Z"}),listing({slug:"no-date",listing_id:"L2"})]}),async()=>["coffee-corner"]);
  expect(xml).toContain("<url><loc>https://souqhana.com/sa/p/milk-frother</loc><lastmod>2026-12-20T08:30:00.000Z</lastmod></url>");
  expect(xml).toContain("<url><loc>https://souqhana.com/sa/p/no-date</loc></url>");
  expect(xml.match(/<lastmod>/g)).toHaveLength(1);
  // The catalogue parser keeps a real past date and drops anything else (a date ahead of now, a word, a number).
  const row={listing_id:"L1",slug:"a",title:"منتج",price_minor:"100",currency:"SAR"},now=Date.parse("2026-12-25T00:00:00Z");
  const parsed=(updated_at:unknown)=>parsePublicListings([{...row,updated_at}],"sa",now)[0]!.updated_at;
  expect(parsed("2026-12-20T08:30:00+00:00")).toBe("2026-12-20T08:30:00.000Z");
  for(const bad of ["2027-01-01T00:00:00Z","yesterday",1766650000,null,undefined,""])expect(parsed(bad)).toBeUndefined();
 });
 it("store chooser is x-default for home pages and is listed once, in the default market's sitemap",async()=>{
  const sa=await marketSitemapXml("sa",reader({}),async()=>[]),ae=await marketSitemapXml("ae",reader({}),async()=>[]);
  expect(sa).toContain("<loc>https://souqhana.com/</loc>");
  expect(ae).not.toContain("<loc>https://souqhana.com/</loc>");
  expect(ae).toContain('<loc>https://souqhana.com/ae</loc><xhtml:link rel="alternate" hreflang="ar-SA" href="https://souqhana.com/sa"/>');
  expect(ae).toContain('hreflang="x-default" href="https://souqhana.com/"/>');
  expect(ae).toContain('hreflang="x-default" href="https://souqhana.com/sa/info/help"/>');
 });
 it("every market's set and offers routes carry their own canonical and stay noindex",async()=>{
  const {readFileSync}=await import("node:fs");
  for(const m of ["sa","ae","om","eg","iq"]){
   const set=readFileSync(`src/routes/${m}.set.$slug.tsx`,"utf8"),offers=readFileSync(`src/routes/${m}.offers.tsx`,"utf8");
   // One head for a set in every store: its canonical, its robots line and its share card (route-head.ts).
   expect(set).toContain(`setHead("${m}",params.slug,loaderData)`);
   expect(offers).toContain(`sharedPageLinks("${m}","/offers")`);
   expect(offers).not.toContain("canonicalLink");
   // No route writes its own robots tag: the one indexing switch answers (src/test/indexing-switch.test.ts).
   const head=setHead(m as "sa","two-together-1",null);
   expect(head.links).toEqual([{rel:"canonical",href:`https://souqhana.com/${m}/set/two-together-1`}]);expect(head.meta).toContainEqual({name:"robots",content:"noindex,nofollow"});
   expect(set+offers).not.toMatch(/noindex|index,follow/);
  }
 });
 it("a catalogue that cannot be read is a 503 nothing may store, never a file without products; an empty store is a good file",async()=>{
  const down=async()=>{throw Error("down");};
  await expect(marketSitemapXml("ae",down,async()=>[])).rejects.toBeInstanceOf(CatalogUnavailable);
  for(const path of ["/sitemaps/ae.xml","/feeds/google-ae.xml","/feeds/snapchat-ae.xml","/feeds/tiktok-ae.xml","/feeds/meta-ae.xml","/llms.txt"]){
   const res=(await handleSeoRequest(new Request("https://souqhana.com"+path),down,undefined,undefined,FEEDS_ON))!;
   expect(res.status,path).toBe(503);
   expect(res.headers.get("cache-control"),path).toBe("no-store");
   expect(Number(res.headers.get("retry-after")),path).toBeGreaterThan(0);
   expect(await res.text(),path).not.toMatch(/<urlset|<rss|# SouqHana/);
  }
  // Files that need no catalogue are untouched by the failure.
  for(const path of ["/robots.txt","/sitemap.xml"])expect((await handleSeoRequest(new Request("https://souqhana.com"+path),down))!.status).toBe(200);
  // A store that truly has no products: a good, cacheable file.
  const empty=(await handleSeoRequest(new Request("https://souqhana.com/feeds/google-ae.xml"),reader({}),async()=>[],async()=>null,FEEDS_ON,NO_SETS))!;
  expect(empty.status).toBe(200);expect(empty.headers.get("cache-control")).toBe("public, max-age=3600");
  expect(await marketSitemapXml("ae",reader({}),async()=>[])).toContain("<loc>https://souqhana.com/ae/info/help</loc>");
 });
 it("llms.txt summarises all five stores with their published policies",async()=>{
  const body=await llmsTxt(reader({sa:[listing()]}));
  expect(body.startsWith("# SouqHana")).toBe(true);
  for(const m of ["sa","ae","om","eg","iq"] as const)expect(body).toContain(customerServiceCopy[m].shipping);
  expect(body).toContain("[خفّاقة حليب](https://souqhana.com/sa/p/milk-frother): 89 SAR");
  expect(body).toMatch(/cash on delivery/i);
 });
 it("Google feed: published products with their own picture, decimal price, delivery as she pays it",async()=>{
  const img="11111111-2222-3333-4444-555555555555.jpg";
  const xml=await merchantFeedXml("sa",reader({sa:[listing({title:"A & B",image:img,approved_category_slugs:["kitchen"]}),listing({slug:"no-picture",listing_id:"L2"}),
   listing({slug:"free-one",listing_id:"L3",image:img,price_minor:"31900"}),
   listing({slug:"on-offer",listing_id:"L4",image:img,price_minor:"7900",sale:{ends_at:"2026-12-20T00:00:00.000Z",list_price_minor:"9900"}})]}),async()=>31900,NO_SETS);
  expect(xml).toContain("<g:id>milk-frother</g:id>");expect(xml).toContain("<g:price>89 SAR</g:price>");
  expect(xml).toContain("<g:shipping><g:country>SA</g:country><g:price>28 SAR</g:price></g:shipping>");
  expect(xml).toContain("A &amp; B");
  expect(xml).toContain("<g:image_link>https://souqhana.com/media/p/"+img+"</g:image_link>");
  expect(xml).toContain("<g:product_type>المطبخ والقهوة</g:product_type>");
  // No picture of its own: left out, never a placeholder.
  expect(xml).not.toContain("no-picture");
  // Alone it reaches the store's free-delivery amount: delivery costs nothing for that item.
  expect(xml).toMatch(/<g:id>free-one<\/g:id>.*?<g:shipping><g:country>SA<\/g:country><g:price>0 SAR<\/g:price><\/g:shipping>/);
  // Saudi Arabia: the page shows no old price, so the feed carries the price alone (1 Jan 2027).
  expect(xml).toMatch(/<g:id>on-offer<\/g:id>.*?<g:price>79 SAR<\/g:price><g:availability>/);expect(xml).not.toContain("sale_price");
  // Elsewhere a real time-limited offer: list price, offer price and the offer's real end date.
  const ae=await merchantFeedXml("ae",reader({ae:[listing({slug:"on-offer",image:img,currency:"AED",price_minor:"7900",sale:{ends_at:"2026-12-20T00:00:00.000Z",list_price_minor:"9900"}})]}),async()=>31900,NO_SETS);
  expect(ae).toMatch(/<g:id>on-offer<\/g:id>.*?<g:price>99 AED<\/g:price><g:sale_price>79 AED<\/g:sale_price><g:sale_price_effective_date>\d{4}-\d\d-\d\dT00:00\+0000\/2026-12-20T00:00\+0000<\/g:sale_price_effective_date>/);
 });
 it("Meta catalogue feed uses the product slug as the id: the same id the Pixel and the server events send",async()=>{
  const img="11111111-2222-3333-4444-555555555555.jpg";
  const xml=await metaFeedXml("eg",reader({eg:[listing({image:img,currency:"EGP",price_minor:"45000"})]}),async()=>167900,NO_SETS);
  expect(xml).toContain("<g:shipping>EG:::105 EGP</g:shipping>");
  expect(xml).toContain("<g:id>milk-frother</g:id>");expect(xml).toContain("<g:price>450 EGP</g:price>");expect(xml).toContain("<g:availability>in stock</g:availability>");
  expect(xml).toContain("<link>https://souqhana.com/eg/p/milk-frother</link>");
  const e=metaEventFor("add_to_cart",{market:"eg",slug:"milk-frother",value_minor:"45000",quantity:1},"00000000-0000-4000-8000-000000000001")!;
  expect(e).toEqual({name:"AddToCart",event_id:"00000000-0000-4000-8000-000000000001",market:"eg",params:{content_ids:["milk-frother"],content_type:"product",value:450,currency:"EGP",num_items:1}});
  expect(xml).toContain("<g:id>"+e.params.content_ids![0]+"</g:id>");
  expect((await handleSeoRequest(new Request("https://souqhana.com/feeds/meta-iq.xml"),reader({}),async()=>[],async()=>null,FEEDS_ON,NO_SETS))?.status).toBe(200);
 });
 it("routes only the crawler paths",async()=>{
  const r=reader({});
  for(const path of ["/robots.txt","/sitemap.xml","/sitemaps/om.xml","/llms.txt","/feeds/google-eg.xml"]){
   const res=await handleSeoRequest(new Request("https://souqhana.com"+path),r,async()=>[],async()=>null,FEEDS_ON,NO_SETS);
   expect(res?.status).toBe(200);
  }
  expect(await handleSeoRequest(new Request("https://souqhana.com/sa"),r)).toBeNull();
  expect(await handleSeoRequest(new Request("https://souqhana.com/sitemaps/xx.xml"),r)).toBeNull();
  expect(await handleSeoRequest(new Request("https://souqhana.com/robots.txt",{method:"POST"}),r)).toBeNull();
 });
 it("home URL helper has no trailing slash",()=>{expect(marketUrl("om")).toBe("https://souqhana.com/om");});
});

describe("mother & kids section",()=>{
 it("is a full section in every market: name, short line, photo, page and sitemap entry",async()=>{
  const {storeSections,storeSection}=await import("@/lib/store/sections");
  const {editorialUpstream}=await import("@/lib/store/editorial-media");
  for(const m of ["sa","ae","om","eg","iq"] as const){
   const all=storeSections(m),kids=storeSection(m,"kids")!;
   expect(all).toHaveLength(11);
   expect(all.map(s=>s.slug)).toContain("kids");
   expect(kids.name).toBe("الأطفال والرضّع");
   expect(kids.caption.length).toBeGreaterThan(3);
   expect(kids.photo).toContain("photo-1764665818844-7cb4f51935d5");
   expect(await marketSitemapXml(m,reader({[m]:inSection("kids",3,markets[m].currency)}),async()=>[])).toContain(`<loc>https://souqhana.com/${m}/c/kids</loc>`);
  }
  expect(storeSection("sa","garden")).toBeNull();
  expect(editorialUpstream(new URL("https://souqhana.com/media/photo-1764665818844-7cb4f51935d5?w=960&q=70"))).toContain("images.unsplash.com/photo-1764665818844-7cb4f51935d5");
 });
});
