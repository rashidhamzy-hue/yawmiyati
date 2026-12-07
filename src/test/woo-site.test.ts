import {describe,expect,it} from "vitest";
import {checkTaagerHooks,fetchSiteSkus,readOrderSite} from "../../supabase/functions/_shared/learn/woo-site.ts";

const creds={origin:"https://ops-sa.yawmiyati.shop",key:"ck_test",secret:"cs_test"};
type Route=(url:URL,init?:RequestInit)=>Response|undefined;
function fakeFetch(route:Route){
 const calls:{url:string;method:string;body?:string}[]=[];
 const f=(async(input:unknown,init?:RequestInit)=>{
  const url=new URL(String(input));calls.push({url:url.toString(),method:init?.method??"GET",body:init?.body as string|undefined});
  return route(url,init)??new Response("not found",{status:404});
 }) as unknown as typeof fetch;
 return {f,calls};
}
const json=(v:unknown,pages=1)=>new Response(JSON.stringify(v),{status:200,headers:{"content-type":"application/json","x-wp-totalpages":String(pages)}});
const hook=(id:number,status:string,topic="order.created",url="https://stores.api.taager.com/woo/webhook")=>({id,status,topic,delivery_url:url});

describe("order site: products",()=>{
 it("reads every page and the variations of variable products",async()=>{
  const page1=Array.from({length:100},(_,i)=>({id:i+1,sku:"SKU"+i,type:"simple"}));
  const {f}=fakeFetch((u)=>{
   if(u.pathname==="/wp-json/wc/v3/products"&&u.searchParams.get("page")==="1")return json(page1,2);
   if(u.pathname==="/wp-json/wc/v3/products"&&u.searchParams.get("page")==="2")return json([{id:500,sku:"",type:"variable"},{id:501,sku:"LAST",type:"simple"}],2);
   if(u.pathname==="/wp-json/wc/v3/products/500/variations")return json([{sku:"VAR-RED"},{sku:"VAR-BLUE"}]);
  });
  const skus=await fetchSiteSkus(creds,f);
  expect(skus).toHaveLength(103);
  expect(skus).toEqual(expect.arrayContaining(["SKU0","SKU99","LAST","VAR-RED","VAR-BLUE"]));
 });
 it("throws on a failed read, so nothing is hidden from a partial list",async()=>{
  const {f}=fakeFetch((u)=>u.pathname==="/wp-json/wc/v3/products"?new Response("no",{status:401}):undefined);
  await expect(fetchSiteSkus(creds,f)).rejects.toThrow(/woo_products_http_401/);
  await expect(readOrderSite(creds,f)).rejects.toThrow();
 });
 it("refuses a site that is not https",async()=>{
  await expect(fetchSiteSkus({...creds,origin:"http://ops-sa.yawmiyati.shop"},fakeFetch(()=>json([])).f)).rejects.toThrow(/https/);
 });
});

describe("order site: Taager order hook",()=>{
 it("one active Taager hook is fine; other hooks do not count",async()=>{
  const {f,calls}=fakeFetch((u)=>u.pathname==="/wp-json/wc/v3/webhooks"?json([hook(3,"active"),hook(4,"active","product.updated"),hook(5,"active","order.created","https://example.com/x")]):undefined);
  const h=await checkTaagerHooks(creds,f);
  expect(h).toMatchObject({ok:true,active:1,paused_now:[]});
  expect(calls.every((c)=>c.method==="GET")).toBe(true);
 });
 it("pauses duplicate active Taager hooks and keeps the newest",async()=>{
  const {f,calls}=fakeFetch((u,init)=>{
   if(u.pathname==="/wp-json/wc/v3/webhooks")return json([hook(1,"active"),hook(7,"active"),hook(2,"paused")]);
   if(u.pathname==="/wp-json/wc/v3/webhooks/1"&&init?.method==="PUT")return json({id:1,status:"paused"});
  });
  const h=await checkTaagerHooks(creds,f);
  expect(h).toMatchObject({ok:true,active:1,paused_now:[1]});
  const put=calls.find((c)=>c.method==="PUT")!;
  expect(put.url).toMatch(/webhooks\/1$/);expect(JSON.parse(put.body!)).toEqual({status:"paused"});
 });
 it("no active hook (switched off by WooCommerce) is red and says what to do",async()=>{
  const {f}=fakeFetch((u)=>u.pathname==="/wp-json/wc/v3/webhooks"?json([hook(9,"disabled")]):undefined);
  const h=await checkTaagerHooks(creds,f);
  expect(h.ok).toBe(false);expect(h.inactive).toBe(1);expect(h.detail).toMatch(/link the store in Taager again/);
 });
 it("a failed hook read is reported, the products still count",async()=>{
  const {f}=fakeFetch((u)=>u.pathname==="/wp-json/wc/v3/products"?json([{id:1,sku:"A",type:"simple"}]):u.pathname==="/wp-json/wc/v3/webhooks"?new Response("x",{status:500}):undefined);
  const r=await readOrderSite(creds,f);
  expect(r.skus).toEqual(["A"]);expect(r.hooks.ok).toBe(false);expect(r.hooks.detail).toMatch(/could not be read/);
 });
});
