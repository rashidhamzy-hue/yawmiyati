import {readdirSync,readFileSync} from "node:fs";
import {describe,expect,it} from "vitest";
import {shopCopy} from "@/lib/store/shop-copy";
import {dialectOf} from "@/lib/store/assistant-dialect";

/** The confirmation call is the delivery partner's, never ours (owner, 31 Dec 2026): no customer sentence says "we called you" or "we will call you to confirm". */
const OURS=/اتصلنا|كلّ?مناك|خابرناك|حاولنا (?:الاتصال|أن نتصل)|(?:س|ب|ح|ه)?نتصل بك|نأكده? (?:معك|معاك|وياك)|نؤكده? معك|اتصلوا ب[يه]|كلموني/u;
const dir="src/lib/store/",files=readdirSync(dir).filter(f=>/(?:-copy|-dialect|market-experience|brand-story)\.ts$/.test(f));
const sayUnreachable=(m:"sa"|"ae"|"om"|"eg"|"iq")=>(dialectOf(m).support.status as unknown as Record<string,(n:string,d:string)=>string>)["unreachable"]!("SA-1000001","");
describe("who makes the confirmation call",()=>{
 it("no customer dictionary says it is us",()=>{
  expect(files.length).toBeGreaterThan(8);
  for(const f of files)for(const line of readFileSync(dir+f,"utf8").split("\n"))if(!/^\s*(?:\/\/|\*|\/\*)/.test(line))expect(OURS.exec(line)?.[0],f+": "+line.slice(0,120)).toBeUndefined();
 });
 it("an unanswered call names the delivery partner on the order page and in the helper, in every store",()=>{
  for(const m of ["sa","ae","om","eg","iq"] as const){
   expect(shopCopy(m).orderNext.unreachable).toContain("شريك التوصيل");
   expect(sayUnreachable(m)).toContain("شريك التوصيل");
  }
 });
});
