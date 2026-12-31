import {statSync} from "node:fs";
import {describe,expect,it} from "vitest";
import {shareMeta,sharePicture} from "@/lib/seo/share-meta";
import {productNode} from "@/lib/seo/structured-data";
import {MARKET_CODES} from "@/lib/seo/site";
import {markets} from "@/lib/store/markets";
import {categoryPageMetadata,infoPageMetadata} from "@/lib/store/store-page-metadata";
import {PUBLIC_CATEGORY_SLUGS,type PublicListing} from "@/lib/store/public-catalog";

const get=(meta:readonly Record<string,string>[],key:string)=>meta.find(m=>m.property===key||m.name===key)?.content;
describe("every page has its own share card",()=>{
 it("section and information pages carry their own title, description, address and picture in all five markets",()=>{
  for(const market of MARKET_CODES){
   const seen=new Set<string>();
   const pages:[string,{title:string;description:string;robots:string},string?][]=[
    ...PUBLIC_CATEGORY_SLUGS.map(s=>["/c/"+s,categoryPageMetadata(market,s),s] as [string,{title:string;description:string;robots:string},string]),
    ["/info/shipping-returns",infoPageMetadata(market,"shipping-returns")],["/info/help",infoPageMetadata(market,"help")]];
   for(const [suffix,m,section] of pages){
    const meta=shareMeta(market,m,suffix,section) as Record<string,string>[];
    expect(get(meta,"og:title")).toBe(m.title);expect(get(meta,"og:description")).toBe(m.description);
    expect(get(meta,"og:url")).toBe("https://souqhana.com/"+market+suffix);
    expect(get(meta,"og:image")).toMatch(/^https:\/\//);expect(get(meta,"twitter:image")).toBe(get(meta,"og:image"));
    expect(get(meta,"twitter:card")).toBe("summary_large_image");expect(get(meta,"og:locale")).toBe("ar_"+market.toUpperCase());
    expect(m.title.length).toBeGreaterThan(5);expect(m.description.length).toBeGreaterThan(20);
    expect(seen.has(m.title),market+suffix+" repeats a title").toBe(false);seen.add(m.title);
   }
  }
 });
 it("a section page shares its own photo, not the home picture",()=>{expect(sharePicture("kitchen")).not.toBe(sharePicture());});
 it("every other page shares the store's picture: an absolute address of a file that exists, small enough for WhatsApp",()=>{
  expect(sharePicture()).toBe("https://souqhana.com/share.jpg");expect(statSync("public/share.jpg").size).toBeLessThan(300_000);
 });
 it("Product JSON-LD lists every verified gallery picture once, https only",()=>{
  const listing={listing_id:"l",slug:"abc-123",title:"خلاط",price_minor:"9900",currency:markets.sa.currency} as unknown as PublicListing;
  const node=productNode("sa",listing,[{url:"https://souqhana.com/m/1"},{url:"https://souqhana.com/m/2"},{url:"https://souqhana.com/m/1"},{url:"http://plain/x"}]) as {image?:string[]}|null;
  expect(node?.image).toEqual(["https://souqhana.com/m/1","https://souqhana.com/m/2"]);
  expect((productNode("sa",listing,{url:"https://souqhana.com/m/1"}) as {image?:string[]}).image).toEqual(["https://souqhana.com/m/1"]);
  expect((productNode("sa",listing,null) as {image?:string[]}).image).toBeUndefined();
 });
});
