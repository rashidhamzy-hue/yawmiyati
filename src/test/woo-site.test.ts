import {describe,expect,it} from "vitest";
import {checkTaagerHooks,fetchSiteSkus,probeOrderSite,readOrderSite} from "../../supabase/functions/_shared/learn/woo-site.ts";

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
  expect(r.skus).toEqual(["A"]);expect(r.hooks.ok).toBe(false);expect(r.hooks.detail).toMatch(/could not be read/);expect(r.finder).toBe(false);
 });
});

import {missingPicks,pickListMissing} from "../../supabase/functions/_shared/learn/woo-site.ts";
import {pickListMessage} from "@/components/owner/StoreHome";
describe("Taager add all: only the missing products",()=>{
 const rows=[{id:11,sku:"SA-A"},{id:12,sku:"SA-B"},{id:13,sku:"sa-c "},{id:14,sku:null},{id:15,sku:"SA-E"},{id:15,sku:"SA-E2"}];
 it("keeps a product only when one of its SKUs is not on the site (case and spaces ignored)",()=>{
  expect(missingPicks(rows,["SA-A","SA-C","SA-E"])).toEqual([12,14,15]);
  expect(missingPicks(rows,["SA-A","SA-B","SA-C","SA-E","SA-E2"])).toEqual([14]);
 });
 it("reads the site and lists the missing ones",async()=>{
  const {f}=fakeFetch((u)=>u.pathname==="/wp-json/wc/v3/products"?json([{id:1,sku:"SA-A",type:"simple"},{id:2,sku:"SA-B",type:"simple"},{id:3,sku:"SA-C",type:"simple"},{id:4,sku:"SA-E",type:"simple"},{id:5,sku:"SA-E2",type:"simple"}]):undefined);
  const r=await pickListMissing(creds,rows.filter((x)=>x.id!==14),f);
  expect(r).toEqual({ids:[],total:4,missing:0,site_read:true,site_skus:5,on_site:[11,12,13,15]});
 });
 it("falls back to the full list when the site cannot be read or is not linked",async()=>{
  const {f}=fakeFetch(()=>new Response("down",{status:503}));
  const r=await pickListMissing(creds,rows,f);
  expect(r.site_read).toBe(false);expect(r.ids).toEqual([11,12,13,14,15]);expect(r.error).toMatch(/503/);
  expect((await pickListMissing(null,rows,f)).ids).toHaveLength(5);
 });
 it("says how many are missing, and 0 means nothing to do",()=>{
  expect(pickListMessage("sa",{ids:[],total:274,missing:0,site_read:true})).toMatch(/^0 missing.*Nothing to do/);
  expect(pickListMessage("sa",{ids:[1,2],total:274,missing:2,site_read:true})).toMatch(/^2 missing \(of 274/);
  expect(pickListMessage("sa",{ids:[1,2,3],total:3,missing:3,site_read:false})).toMatch(/could not be read.*full list: 3/);
 });
});

describe("order site: read-only probe",()=>{
 it("only reads, keeps secrets out, and one failed part does not lose the others",async()=>{
  const {f,calls}=fakeFetch((u)=>{
   if(u.pathname==="/wp-json/wc/v3/products")return json(u.searchParams.get("status")==="trash"?[{id:9,sku:"GONE",status:"trash"}]:[{id:1,sku:"A",status:"publish"}]);
   if(u.pathname==="/wp-json/wc/v3/webhooks")return json([{...hook(4,"active"),secret:"hidden-value"}]);
   return new Response("no",{status:500});
  });
  const r=await probeOrderSite(creds,["A","GONE"],f);
  expect(calls.every(c=>c.method==="GET")).toBe(true);
  expect(r.wanted).toMatchObject({any:[{sku:"A"}],trash:[{sku:"GONE"}]});
  expect(r.hooks).toMatchObject([{id:4,host:"stores.api.taager.com"}]);
  expect(r.health).toMatchObject({error:expect.stringContaining("500")});
  expect(JSON.stringify(r)).not.toMatch(/hidden-value|ck_test|cs_test/);
 });
});
