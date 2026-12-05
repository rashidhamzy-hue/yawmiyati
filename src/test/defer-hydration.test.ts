import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {deferHydration,deferHydrationText,loaderScript} from "@/lib/defer-hydration";

const page=`<!DOCTYPE html><html lang="ar"><head><link rel="preload" as="image" href="/media/x?w=768"/><link rel="modulepreload" href="/assets/index-A.js"/><link rel="modulepreload" href="/assets/route-B.js"/><link rel="preload" as="font" href="/assets/f.woff2"/></head><body><main>يومياتي — منتجات</main><script>x()</script><script type="module" async="" src="/assets/index-A.js"></script><script>document.currentScript.remove();</script></body></html>`;
const stream=async(html:string,size:number)=>{
 const bytes=new TextEncoder().encode(html);let i=0;
 const body=new ReadableStream<Uint8Array>({pull(c){if(i>=bytes.length){c.close();return;}c.enqueue(bytes.slice(i,i+size));i+=size;}});
 return await deferHydration(new Response(body,{headers:{"content-type":"text/html; charset=utf-8"}})).text();
};

describe("page code starts after the first paint (5 Dec: Lighthouse LCP 2.9-4.6 s, 0.3 s observed)",()=>{
 it("removes the code's preloads from the head and loads the same files from a small script at the end",()=>{
  const out=deferHydrationText(page);
  expect(out).not.toContain('<link rel="modulepreload"');
  expect(out).not.toContain('<script type="module" async="" src="/assets/index-A.js"></script>');
  expect(out).toContain(loaderScript(["/assets/index-A.js","/assets/route-B.js"],"/assets/index-A.js"));
  // Pictures, fonts and the page itself are untouched, and the code is still loaded as a module.
  expect(out).toContain('<link rel="preload" as="image" href="/media/x?w=768"/>');
  expect(out).toContain('as="font"');expect(out).toContain("يومياتي — منتجات");
  expect(loaderScript(["/a.js"],"/e.js")).toContain('s.type="module"');
  const l=loaderScript(["/a.js"],"/e.js");
  expect(l).toContain("setTimeout(g,1500)");expect(l).toContain('addEventListener("load",a');expect(l).toContain('"pointerdown"');
 });
 it("streams the same result whatever the chunk size, Arabic letters split across chunks included",async()=>{
  const want=deferHydrationText(page);
  for(const size of [1,3,7,64,4096])expect(await stream(page,size)).toBe(want);
 });
 it("a page without the expected entry script keeps its own script and gets its preloads back",async()=>{
  const odd=page.replace('async="" ','');
  const out=await stream(odd,16);
  expect(out).toContain('<script type="module" src="/assets/index-A.js"></script>');
  expect(out).toContain('<link rel="modulepreload" href="/assets/route-B.js"/>');
 });
 it("only HTML is touched",async()=>{
  const r=new Response("{\"a\":1}",{headers:{"content-type":"application/json"}});
  expect(deferHydration(r)).toBe(r);
 });
 it("the Worker applies it to every server-drawn page (not in development)",()=>{
  expect(readFileSync("src/server.ts","utf8")).toContain("deferHydration(page)");
 });
});
