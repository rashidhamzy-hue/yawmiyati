import {readFileSync} from "node:fs";
import {beforeEach,expect,it} from "vitest";
import {MEDIA_LIMIT_BYTES,resetMediaRoom,withRoom} from "@/lib/store/media-room.server";
import type {MediaBucket} from "@/lib/store/media-store";

const MB=1024*1024;
function bucket(have:Record<string,number>){
 const sizes=new Map(Object.entries(have)),text=new Map<string,string>();let lists=0;
 return {sizes,lists:()=>lists,b:{
  get:async(k:string)=>text.has(k)?{body:new Response(text.get(k)).body,size:1}:null,
  put:async(k:string,v:ArrayBuffer)=>{sizes.set(k,v.byteLength);if(k.endsWith(".json"))text.set(k,new TextDecoder().decode(v));},
  list:async(o:{prefix:string;cursor?:string})=>{lists++;const all=[...sizes].filter(([k])=>k.startsWith(o.prefix)),from=Number(o.cursor??0),page=all.slice(from,from+2);return {objects:page.map(([,size])=>({size})),truncated:from+2<all.length,cursor:String(from+2)};},
 } as unknown as MediaBucket};
}
const bytes=(n:number)=>new ArrayBuffer(n);
beforeEach(resetMediaRoom);

it("keeps a picture while there is room, and counts every page of the list once an hour",async()=>{
 const x=bucket({"product/a.webp":MB,"product/b.webp":MB,"product/c.webp":MB,"editorial/d":MB,"public-copy/e":900*MB});
 let t=1e12;const room=()=>withRoom(x.b,undefined,()=>t)!;
 await room().put("product/n1.webp",bytes(1000));await room().put("product/n2.webp",bytes(1000));
 expect(x.sizes.has("product/n1.webp")&&x.sizes.has("product/n2.webp")).toBe(true);
 expect(x.lists()).toBe(3);
 // Another Worker reads the note and does not count again within the hour.
 resetMediaRoom();t+=1_800_000;await room().put("product/n3.webp",bytes(1000));expect(x.lists()).toBe(3);
 resetMediaRoom();t+=3_600_000;await room().put("product/n4.webp",bytes(1000));expect(x.lists()).toBeGreaterThan(3);
});
it("stops before 2 GB, and still serves what it holds",async()=>{
 const x=bucket({"product/big.webp":MEDIA_LIMIT_BYTES*0.9-500}),r=withRoom(x.b,undefined,()=>1e12)!;
 await r.put("product/last.webp",bytes(600));await r.put("product/over.webp",bytes(600));
 expect(x.sizes.has("product/last.webp")).toBe(true);expect(x.sizes.has("product/over.webp")).toBe(false);
 await expect(r.get("product/big.webp")).resolves.toBeNull();
});
it("keeps nothing new when it cannot count",async()=>{
 const x=bucket({});(x.b as unknown as {list:unknown}).list=async()=>{throw Error("down");};
 await withRoom(x.b)!.put("product/a.webp",bytes(10));expect(x.sizes.size).toBe(0);
});
it("no address keeps a video, and every reader belongs to one request",()=>{
 const s=readFileSync("src/server.ts","utf8");
 expect(s).toContain("videos ? null : withRoom(mediaBucket(own.env), own.ctx)");
 expect(s).not.toMatch(/(?:Settings|edgePublicRequest|edgeKept|mediaBucket)\(env\b/);
 expect(s.match(/setSsr\w+\(/g)).toHaveLength(3);
 expect(s).toContain("mine.run(readers");
});
