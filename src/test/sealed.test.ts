import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {open,seal,sealingKey} from "../../supabase/functions/_shared/crypto/sealed";
import {openOrderCopy,sealOrderCopy} from "../../supabase/functions/_shared/order/safe-copy";

// The safe copy of an order (docs/handoff/ORDER-NEVER-LOST.md): what is in the box, who can open it, and that nothing readable is left outside.
const secret=(n:number)=>Buffer.from(Array.from({length:32},(_,i)=>(i*37+n*11+5)%256)).toString("base64");
const K=sealingKey(secret(1))!,OTHER=sealingKey(secret(2))!,EVENT="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const her={name:"سارة أحمد",phone:"966512345678",city:"الرياض",address:"حي النخيل، شارع العليا، مبنى 12",notes:"اتصل قبل التوصيل",destination:"منطقة الرياض"};
describe("the encrypted safe copy",()=>{
 it("opens to exactly what she typed, and shows none of it",async()=>{
  const box=await sealOrderCopy(her,"sa",EVENT,K);expect(await openOrderCopy(box,"sa",EVENT,[K])).toEqual(her);
  expect(box).toMatch(/^v1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{40,29900}$/); // the database accepts only this shape
  const raw=Buffer.from(box.split(".")[3]!,"base64url").toString("utf8");for(const v of Object.values(her)){expect(box).not.toContain(v);expect(raw).not.toContain(v);}
 });
 it("the same order twice gives two different boxes",async()=>{expect(await sealOrderCopy(her,"sa",EVENT,K)).not.toBe(await sealOrderCopy(her,"sa",EVENT,K));});
 it("does not open for another order, store, purpose or key, nor when one letter changed",async()=>{
  const box=await sealOrderCopy(her,"sa",EVENT,K);
  for(const bad of [()=>openOrderCopy(box,"ae",EVENT,[K]),()=>openOrderCopy(box,"sa",EVENT.replace(/a$/,"b"),[K]),()=>open(box,[K],"customer",["sa",EVENT]),()=>openOrderCopy(box,"sa",EVENT,[OTHER,null]),
   ()=>openOrderCopy(box.slice(0,-2)+(box.endsWith("AA")?"BB":"AA"),"sa",EVENT,[K]),()=>openOrderCopy("v1.x","sa",EVENT,[K])])await expect(bad()).rejects.toThrow(/^sealed_(unreadable|other_key)$/);
 });
 it("an older key still opens its last boxes after a change",async()=>{expect((await openOrderCopy(await sealOrderCopy(her,"sa",EVENT,OTHER),"sa",EVENT,[K,OTHER])).name).toBe(her.name);});
 it("the longest order the form allows fits the database's limit",async()=>{
  const box=await sealOrderCopy({name:"س".repeat(120),phone:"966512345678",city:"س".repeat(80),address:"😀".repeat(150),notes:"س".repeat(200),destination:"س".repeat(60)},"sa",EVENT,K);expect(box.length).toBeLessThan(30000);
 });
 it("a missing, short or lazy key is no key",()=>{for(const s of [null,undefined,"","abc","A".repeat(43)+"=","k".repeat(40),"password password password password pass"])expect(sealingKey(s)).toBeNull();});
 it("another purpose can use it: a later customer record needs only its own name",async()=>{const b=await seal({a:1},K,"customer-record",["x"]);expect(await open(b,[K],"customer-record",["x"])).toEqual({a:1});});
 it("neither module writes a line anywhere",()=>{for(const f of ["crypto/sealed.ts","order/safe-copy.ts","order/submit.ts"])expect(readFileSync("supabase/functions/_shared/"+f,"utf8")).not.toMatch(/console\./);});
});
