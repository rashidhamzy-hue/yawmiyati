import {describe,expect,it,vi} from "vitest";
import {handleProductMedia,LIGHT_WIDTHS,productFeedPicture,productMediaPath,productMediaSrcSet} from "@/lib/store/product-media";
import {workerParts} from "@/lib/store/media-store";
import {jpegSize,shrink} from "@/lib/store/shrink-picture";
import {shelfSets} from "@/lib/store/offer-sets";
import {todaySeedOrRedirect} from "@/lib/store/page-seed-loader";
import {readFileSync} from "node:fs";

const name="studio-11111111-2222-4333-8444-555555555555",id=name+".jpg",at=(w:string|number,n=name)=>new Request(`https://shop.example/media/w/${w}/${n}.webp`);
const jpeg=()=>vi.fn(async()=>new Response(new Uint8Array([0xff,0xd8,1]),{headers:{"content-type":"image/jpeg"}})) as unknown as typeof fetch&ReturnType<typeof vi.fn>;
function bucket(){
 const held=new Map<string,{data:Uint8Array;type:string}>();
 return {held,get:async(k:string)=>{const h=held.get(k);return h?{body:new Response(h.data as BodyInit).body,size:h.data.length,httpMetadata:{contentType:h.type}}:null;},
  put:async(k:string,v:ArrayBuffer|ReadableStream,o?:{httpMetadata?:{contentType?:string}})=>{held.set(k,{data:new Uint8Array(await new Response(v as BodyInit).arrayBuffer()),type:o?.httpMetadata?.contentType??""});}};
}
describe("studio pictures in the width the screen needs (session L)",()=>{
 it("a page asks for the light files; share cards and the ad platforms' lists keep the JPEG",()=>{
  expect(productMediaPath(id,360)).toBe(`/media/w/360/${name}.webp`);
  expect(productMediaPath(id)).toBe("/media/p/"+id);expect(productFeedPicture(id)).toBe("/media/p/"+id);
  expect(productMediaSrcSet(id)).toBe(LIGHT_WIDTHS.map(w=>`/media/w/${w}/${name}.webp ${w}w`).join(", "));
 });
 it("made once, kept, and made from our own copy of the studio's file",async()=>{
  const b=bucket(),from=jpeg(),toWebp=vi.fn(async(_:ArrayBuffer,w:number)=>new Uint8Array([w/120]).buffer);
  const kept:Promise<unknown>[]=[],ctx={waitUntil:(p:Promise<unknown>)=>{kept.push(p);}},store={bucket:b,toWebp,ctx};
  const first=await handleProductMedia(at(360),from,store);await Promise.all(kept);
  expect(first!.status).toBe(200);expect(first!.headers.get("content-type")).toBe("image/webp");expect(first!.headers.get("cache-control")).toContain("immutable");
  expect([...new Uint8Array(await first!.arrayBuffer())]).toEqual([3]);
  await handleProductMedia(at(720),from,store);await Promise.all(kept);await handleProductMedia(at(360),from,store);
  expect(from).toHaveBeenCalledTimes(1);expect(toWebp).toHaveBeenCalledTimes(2);
  expect([...b.held.keys()].sort()).toEqual([`product/${id}.webp`,`product/w/360/${name}.webp`,`product/w/720/${name}.webp`]);
 });
 it("when it cannot be made she still sees the picture, for a short while only, and nothing is kept",async()=>{
  const b=bucket(),broken=async()=>{throw Error("no");};
  const r=await handleProductMedia(at(720),jpeg(),{bucket:b,toWebp:broken});
  expect(r!.status).toBe(200);expect(r!.headers.get("content-type")).toBe("image/jpeg");expect(r!.headers.get("cache-control")).toBe("public, max-age=300");
  expect([...b.held.keys()]).toEqual([`product/${id}.webp`]);
 });
 it("no other width, name or picture is an address, and a missing one is a 404",async()=>{
  const never=vi.fn() as unknown as typeof fetch;
  for(const r of [at(500),at("0360"),at(360,"af9c2568-e47f-4765-8040-daed7e138dc3"),at(360,name+"x"),new Request(at(360).url+"?x=1")])expect((await handleProductMedia(r,never))!.status,r.url).toBe(404);
  expect(never).not.toHaveBeenCalled();
  expect((await handleProductMedia(at(360),(async()=>new Response(null,{status:404})) as unknown as typeof fetch))!.status).toBe(404);
  expect((await handleProductMedia(at(360),(async()=>new Response(null,{status:500})) as unknown as typeof fetch))!.status).toBe(502);
 });
 it("smaller, never larger, and the same colours",()=>{
  const p={width:8,height:4,data:new Uint8ClampedArray(8*4*4).map((_,i)=>[200,100,50,255][i%4]!)};
  const s=shrink(p,4);expect([s.width,s.height]).toEqual([4,2]);expect([...s.data.slice(0,4)]).toEqual([200,100,50,255]);
  expect(shrink(p,8)).toBe(p);expect(shrink(p,1200)).toBe(p);
 });
 it("reads the size a JPEG states, and refuses anything else",()=>{
  expect(jpegSize(new Uint8Array([0xff,0xd8,0xff,0xe0,0,4,0,0,0xff,0xc2,0,17,8,3,0xe8,4,0xb0,3]))).toEqual({width:1200,height:1000});
  expect(jpegSize(new Uint8Array([1,2,3]))).toBeNull();
 });
 it("the build keeps the mark that ships a WebAssembly file as it is (without it the WebP writer did not start)",()=>{
  expect(readFileSync("vite.config.ts","utf8")).toContain('import.meta.url)) + "?module"');
 });
});
describe("today's offers on a day without any (session L)",()=>{
 const row=(i:string,title:string)=>({listing_id:i,slug:i,title,price_minor:"1000"}) as never;
 const pair=(a:string,b:string)=>({bundles:[{id:"b",slug:"set-1",title:"x",price_minor:"1500",items:[{listing_id:a,quantity:1},{listing_id:b,quantity:1}]}],free_delivery:null}) as never;
 const go=async(seed:unknown)=>{const w=globalThis.window;vi.stubGlobal("window",undefined);try{return await todaySeedOrRedirect("om",seed as never).then(()=>"stays",(e:{options?:{href?:string;statusCode?:number};href?:string})=>e.options?.href??e.href);}finally{vi.stubGlobal("window",w);}};
 it("the server sends her on to the offers page only when it read the day, the offers and no pair stands in",async()=>{
  const rows=[row("a","مكواة بخار"),row("b","لوح كي")];
  expect(shelfSets("om",(pair("a","b") as {bundles:never}).bundles,rows)).toHaveLength(1);
  expect(await go({market:"om",daily:null,rows:[],offers:{bundles:[],free_delivery:null}})).toBe("/om/offers");
  expect(await go({market:"om",daily:null,rows,offers:pair("a","b")})).toBe("stays");
  expect(await go({market:"om",daily:{offers:[]},rows:[],offers:{bundles:[]}})).toBe("stays");
  for(const seed of [null,{market:"om"},{market:"om",daily:null},{market:"om",daily:null,rows:[]}])expect(await go(seed)).toBe("stays");
 });
});

describe("what the Worker hands over", () => {
  it("takes storage and the after-answer handle from the request when the build tool passes only that", () => {
    const env = { MEDIA: {} }, context = { waitUntil() {} };
    const request = Object.assign(new Request("https://shop.test/media/w/360/x.webp"), { runtime: { cloudflare: { env, context } } });
    expect(workerParts(request, undefined, undefined)).toEqual({ env, ctx: context });
    const own = { MEDIA: 1 };
    expect(workerParts(request, own, undefined).env).toBe(own);
    expect(workerParts(new Request("https://shop.test/"), undefined, undefined)).toEqual({ env: undefined, ctx: undefined });
  });
  it("gives every sign of the shop's frame to the small letter files, never to the 31 KB one", () => {
    const css = readFileSync("src/styles.css", "utf8"), digits = /text-digits\.woff2[^}]*unicode-range:([^;]+);/.exec(css)![1]!;
    for (const sign of ["U+0020-0040", "U+00A9", "U+00B7", "U+00D7", "U+2026"]) expect(digits).toContain(sign);
  });
});
