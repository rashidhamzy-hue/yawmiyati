import {describe,expect,it} from "vitest";
import {STOREFRONT_SLOW_MS,storefrontCheck} from "../../supabase/functions/_shared/brain/smoke";

// The smoke test's free storefront check: what a shopper's browser asks for, timed, for every visible store.
function db(health:Record<string,any>,ms:Record<string,number>,clock:{t:number}){
 return {rpc:async(fn:string,a:any)=>{
  if(fn==="public_read_health")return health[a.p_store]??{visible:false};
  if(fn==="public_catalog"){clock.t+=ms[a.p_store]??5;if(ms[a.p_store]===-1)return null;return [{slug:"a"},{slug:"b"}];}
  throw Error("unexpected "+fn);
 }} as any;
}
describe("smoke: storefront",()=>{
 it("passes with the time and the number of products of each visible store, and skips hidden stores",async()=>{
  const c={t:0};
  const r=await storefrontCheck(db({sa:{visible:true,ok:true,serving:"prepared"},ae:{visible:false}},{sa:40},c),()=>c.t);
  expect(r.detail).toBe("sa: 2 products in 40 ms (prepared)");
 });
 it("says so when no store is visible",async()=>{
  const c={t:0};
  expect((await storefrontCheck(db({},{},c),()=>c.t)).detail).toBe("no store is visible to visitors");
 });
 it("fails on a slow catalogue, a catalogue that does not answer, a rebuild error and failed visitor reads",async()=>{
  const c={t:0};
  await expect(storefrontCheck(db({sa:{visible:true,ok:true}},{sa:STOREFRONT_SLOW_MS+1},c),()=>c.t)).rejects.toThrow("sa: the catalogue took 1501 ms");
  await expect(storefrontCheck(db({eg:{visible:true,ok:true}},{eg:-1},c),()=>c.t)).rejects.toThrow("eg: the catalogue did not answer");
  await expect(storefrontCheck(db({sa:{visible:true,ok:false,last_error:"canceling statement"}},{sa:5},c),()=>c.t)).rejects.toThrow("rebuild error: canceling statement");
  await expect(storefrontCheck(db({sa:{visible:true,ok:false,reads_bad:true,failed_3h:9,reads_3h:200}},{sa:5},c),()=>c.t)).rejects.toThrow("9 of about 200 visitor reads failed in the last three hours");
 });
});
