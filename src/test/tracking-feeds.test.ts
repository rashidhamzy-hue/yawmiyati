import {describe,expect,it,vi} from "vitest";
vi.mock("@/lib/analytics/ads-switch",()=>({ADS_LIVE:true,ADS_HASHED_CONTACT:false}));
import {feedId} from "@/lib/analytics/feed-id";
import {handleSeoRequest} from "@/lib/seo/endpoints";
import {snapEventFor} from "@/lib/analytics/snap-events";
import {metaEventFor} from "@/lib/analytics/meta-events";
import {tiktokEventFor,tiktokProperties} from "@/lib/analytics/tiktok-events";
import {adsEventFor} from "@/lib/analytics/ads-event";
import {markets,type MarketCode} from "@/lib/store/markets";
import type {PublicListing} from "@/lib/store/public-catalog";
import type {StoreBundle} from "@/lib/store/store-offers";

const IMG="11111111-2222-3333-4444-555555555555.jpg",ID="00000000-0000-4000-8000-000000000001",STORES:MarketCode[]=["sa","ae","om","eg","iq"];
const row=(m:MarketCode,n:number,x:Partial<PublicListing>={})=>({listing_id:"L"+n,slug:`item-${n}-${m}`,title:"منتج "+n,market:m,currency:markets[m].currency,price_minor:String(n*10**(markets[m].minorDigits+1)),image:IMG,quantity_offers:[],approved_category_slugs:["kitchen"],...x}) as unknown as PublicListing;
const rowsOf=(m:MarketCode)=>[row(m,3),row(m,5),row(m,7,{image:null} as unknown as Partial<PublicListing>),row(m,9,{sale:{ends_at:"2027-02-01T00:00:00.000Z",list_price_minor:String(11*10**(markets[m].minorDigits+1))}} as unknown as Partial<PublicListing>)];
const set=(m:MarketCode,x:Partial<StoreBundle>={}):StoreBundle=>({id:"B1",slug:"kitchen-set-"+m,title:"طقم المطبخ",price_minor:7*10**(markets[m].minorDigits+1),items:[{listing_id:"L3",quantity:1},{listing_id:"L5",quantity:1}],...x});
const ON={feed_google:true,feed_snapchat:true,feed_tiktok:true},OFF={feed_google:false,feed_snapchat:false,feed_tiktok:false};
const get=(path:string,on:typeof ON|null|(()=>never)=ON,sets:(m:MarketCode)=>StoreBundle[]=m=>[set(m)])=>handleSeoRequest(new Request("https://souqhana.com"+path),async m=>rowsOf(m),async()=>[],async()=>null,typeof on==="function"?async()=>on():async()=>on,async m=>sets(m)) as Promise<Response>;
const items=(xml:string)=>[...xml.matchAll(/<item>(.*?)<\/item>/gs)].map(m=>{const g=(t:string)=>new RegExp(`<${t}>(.*?)</${t}>`).exec(m[1]!)?.[1];return {id:g("g:id")!,price:g("g:price")!,sale:g("g:sale_price"),link:g("link")!,stock:g("g:availability")!};});
const PLATFORMS=["google","snapchat","tiktok","meta"] as const;
/** The product ids each platform is sent for one shop event. Google gets no event; its feed must still speak of the same ids. */
const eventIds=(event:string,props:Record<string,unknown>)=>({snapchat:snapEventFor(event,props,ID)!.params.content_ids,meta:metaEventFor(event,props,ID)!.params.content_ids,
 tiktok:tiktokProperties(tiktokEventFor(event,props,ID)!.params).contents!.map(c=>c.content_id),google:adsEventFor(event,props,ID)!.params.content_ids});

describe("the product feeds and the events speak of the same products",()=>{
 it.each(STORES)("%s: every feed's ids are exactly the ids the four events send, sets included",async m=>{
  for(const p of PLATFORMS){
   const list=items(await (await get(`/feeds/${p}-${m}.xml`)).text()),ids=list.map(i=>i.id);
   expect(ids).toEqual([`item-3-${m}`,`item-5-${m}`,`item-9-${m}`,"kitchen-set-"+m]);
   for(const id of ids){
    const value_minor="1000";
    expect(eventIds("product_viewed",{market:m,slug:id,value_minor})[p]).toEqual([id]);expect(eventIds("add_to_cart",{market:m,slug:id,value_minor,quantity:1})[p]).toEqual([id]);
   }
   expect(eventIds("checkout_viewed",{market:m,slugs:ids,value_minor:"1000",quantity:4})[p]).toEqual(ids);expect(eventIds("order_submitted",{market:m,slugs:ids,value_minor:"1000",quantity:4,order_number:m.toUpperCase()+"-1000001"})[p]).toEqual(ids);
  }
 });
 it.each(STORES)("%s: the price is the one the shopper sees, the link is the store's own page, everything is in stock",async m=>{
  const shown=(minor:string|number|bigint)=>Number(minor)/10**markets[m].minorDigits,rows=rowsOf(m);
  for(const p of PLATFORMS)for(const i of items(await (await get(`/feeds/${p}-${m}.xml`)).text())){
   const r=rows.find(x=>x.slug===i.id),[amount,currency]=(i.sale??i.price).split(" ");
   expect(Number(amount)).toBe(r?shown(BigInt(r.price_minor)):shown(BigInt(set(m).price_minor)));expect(currency).toBe(markets[m].currency);expect(i.stock.replace("_"," ")).toBe("in stock");
   expect(i.link).toBe(`https://souqhana.com/${m}/${r?"p":"set"}/${i.id}`);
  }
 });
 it("a slug over 50 characters gets one shorter id, the same in the feed and in every event; the link keeps the slug (Google refuses a longer id)",async()=>{
  const long="cordless-electric-spin-spray-mop-with-two-pads-and-charger-22517",other=long.replace("22517","22518");
  expect(feedId("milk-frother")).toBe("milk-frother");expect(feedId(long)).toMatch(/^[a-z0-9-]{20,50}$/);expect(feedId(long)).not.toBe(feedId(other));expect(feedId(long)).toBe(feedId(long));
  for(const p of PLATFORMS){
   const xml=await (await handleSeoRequest(new Request(`https://souqhana.com/feeds/${p}-sa.xml`),async()=>[{...row("sa",3),slug:long}],async()=>[],async()=>null,async()=>ON,async()=>[]))!.text(),[i]=items(xml);
   expect(i!.id).toBe(feedId(long));expect(i!.link).toBe("https://souqhana.com/sa/p/"+long);
   expect(eventIds("product_viewed",{market:"sa",slug:long,value_minor:"1000"})[p]).toEqual([feedId(long)]);
  }
 });
 it("each platform reads its own words: availability, delivery, id field, picture file and category",async()=>{
  const one=async(p:string)=>(await (await get(`/feeds/${p}-sa.xml`)).text()).split("<item>")[1]!;
  const [google,snapchat,tiktok,meta]=await Promise.all(PLATFORMS.map(one)) as [string,string,string,string];
  expect(google).toContain("<g:availability>in_stock<");for(const x of [snapchat,tiktok,meta])expect(x).toContain("<g:availability>in stock<");
  for(const x of [google,snapchat])expect(x).toContain("<g:shipping><g:country>SA</g:country><g:price>28 SAR</g:price></g:shipping>");
  expect(meta).toContain("<g:shipping>SA:::28 SAR</g:shipping>");expect(tiktok).toContain("<g:shipping>SA:::28 SAR:</g:shipping>");
  expect(tiktok).toContain("<g:sku_id>item-3-sa</g:sku_id>");expect(google).not.toContain("sku_id");
  // Meta and TikTok refuse WebP, which is what the supplier's host answers.
  for(const x of [tiktok,meta])expect(x).toContain(`<g:image_link>https://souqhana.com/media/j/${IMG}.jpg</g:image_link>`);
  for(const x of [google,snapchat])expect(x).toContain(`<g:image_link>https://souqhana.com/media/p/${IMG}</g:image_link>`);
  for(const x of [google,snapchat,tiktok,meta])expect(x).toMatch(/<g:google_product_category>\d+</);
 });
 it("a set leaves the feed with any product in it, and a product without its own picture never enters",async()=>{
  const ids=async(b:StoreBundle)=>items(await (await get("/feeds/tiktok-sa.xml",ON,()=>[b])).text()).map(i=>i.id);
  expect(await ids(set("sa",{items:[{listing_id:"L3",quantity:1},{listing_id:"GONE",quantity:1}]}))).not.toContain("kitchen-set-sa");
  expect(await ids(set("sa",{price_minor:99_000_000}))).not.toContain("kitchen-set-sa");expect(await ids(set("sa"))).not.toContain("item-7-sa");
 });
});
describe("the owner's feed switches",()=>{
 it("off: the file is not there; unreadable: try again later; Meta's own feed is not affected",async()=>{
  for(const p of ["google","snapchat","tiktok"]){
   const off=await get(`/feeds/${p}-sa.xml`,OFF);expect(off.status).toBe(404);expect(off.headers.get("cache-control")).toBe("no-store");expect(await off.text()).not.toContain("<rss");
   for(const x of [null,()=>{throw Error("down");}] as const){const r=await get(`/feeds/${p}-sa.xml`,x);expect(r.status).toBe(503);expect(r.headers.get("retry-after")).toBe("300");}
  }
  expect((await get("/feeds/snapchat-sa.xml",{...OFF,feed_snapchat:true})).status).toBe(200);expect((await get("/feeds/tiktok-sa.xml",{...OFF,feed_snapchat:true})).status).toBe(404);
  expect((await get("/feeds/meta-sa.xml",OFF)).status).toBe(200);
 });
 it("a product says its page's own words and shows up to four approved pictures, the best for a list first; unreadable words change nothing",async()=>{
  const two=IMG.replace("5555.jpg","5556.jpg"),three=IMG.replace("5555.jpg","5557.jpg"),t="رف معدني بسيط للمطبخ والحمام. يحمل 5 كغ ويُركّب بلا مسامير.";
  let answer:()=>Response=()=>Response.json({"item-3-sa":{t,p:[two,IMG,three,"https://elsewhere.example/x.jpg"]},"item-5-sa":{t:"توصيل مجاني لكل الطلبات اليوم فقط مع هذا المنتج",p:[IMG]}});
  vi.stubGlobal("fetch",vi.fn(async(u:unknown)=>String(u).includes("public_feed_words")?answer():new Response("[]")));
  try{
   for(const p of PLATFORMS){
    const xml=await (await get(`/feeds/${p}-sa.xml`)).text(),[,a,b]=xml.split("<item>"),path=(id:string)=>"https://souqhana.com"+(p==="meta"||p==="tiktok"?`/media/j/${id}.jpg`:`/media/p/${id}`);
    expect(a).toContain(`<description>${t}</description>`);expect(a).toContain(`<g:image_link>${path(two)}</g:image_link>`);expect(a).not.toContain("elsewhere");
    expect([...a!.matchAll(/<g:additional_image_link>(.*?)<\/g:additional_image_link>/g)].flatMap(m=>m[1]!.split(","))).toEqual([path(IMG),path(three)]);
    expect(b).not.toContain("مجاني");expect(a).toContain("<g:identifier_exists>no<");expect(a).not.toContain("<g:brand>");
   }
   answer=()=>new Response("no",{status:500});expect(await (await get("/feeds/google-sa.xml")).text()).toContain("<description>منتج 3");
  }finally{vi.unstubAllGlobals();}
 });
 it("a product that ran out stays as out of stock with its id, one that is back is sent once, and an unreadable list changes nothing",async()=>{
  const gone=(slug:string)=>({listing_id:"L30",slug,title:"منتج نفد",category:"home",price_minor:9900,image:IMG});
  const asked=vi.fn(async(..._:unknown[])=>new Response(JSON.stringify([gone("ran-out-1"),gone("item-3-sa"),{slug:"broken"}])));
  vi.stubGlobal("fetch",asked);
  try{
   const before=(xml:string)=>items(xml).map(i=>i.id);
   for(const [p,words] of [["google","out_of_stock"],["meta","out of stock"],["snapchat","out of stock"],["tiktok","out of stock"]] as const){
    const xml=await (await get(`/feeds/${p}-sa.xml`)).text(),mine=xml.split("<item>").filter(x=>x.includes("ran-out-1"));
    expect(mine).toHaveLength(1);expect(mine[0]).toContain(`<g:availability>${words}</g:availability>`);
    expect(before(xml).filter(x=>x==="item-3-sa")).toHaveLength(1);expect(xml.split(words+"</g:availability>")).toHaveLength(2);expect(xml).not.toContain("broken");
   }
   expect(String(asked.mock.calls[0]![0])).toContain("public_feed_absent");
   asked.mockImplementation(async()=>new Response("no",{status:500}));
   expect(before(await (await get("/feeds/google-sa.xml")).text())).toEqual(["item-3-sa","item-5-sa","item-9-sa","kitchen-set-sa"]);
  }finally{vi.unstubAllGlobals();}
 });
});
