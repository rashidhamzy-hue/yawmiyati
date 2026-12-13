import {readFileSync} from "node:fs";
import {describe,expect,it} from "vitest";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {MARKET_CODES} from "@/lib/seo/site";

// Session 15 (13 Dec 2026): the README said Iraq returns were «with the order number» and Egypt's were any return
// within 14 days, while the store says "a defective or different product, within 14 days". The documents repeat the
// store's own sentences; when a sentence changes in customer-service-copy.ts, this test says which document is behind.
const read=(file:string)=>readFileSync(new URL("../../"+file,import.meta.url),"utf8");
describe("README and CLAUDE.md state the store's real policies",()=>{
 const readme=read("README.md"),guide=read("CLAUDE.md");
 it.each(MARKET_CODES)("README repeats the %s store's delivery fee and returns sentences word for word",m=>{
  expect(readme).toContain(customerServiceCopy[m].shipping);
  expect(readme).toContain(customerServiceCopy[m].returns);
  expect(readme).toContain("«"+customerServiceCopy[m].returnsShort+"»");
 });
 it("neither document keeps a retired returns line",()=>{
  for(const doc of [readme,guide]){
   expect(doc).not.toMatch(/return or exchange with the order number/i);
   expect(doc).not.toMatch(/Iraq[^\n]*no returns window/i);
  }
 });
 it("CLAUDE.md names the returns window of every store",()=>{
  for(const line of ["Saudi Arabia and UAE: 7 days","Oman: 15 days for a defective or different product","Egypt and Iraq: 14 days for a defective or different product"])expect(guide).toContain(line);
 });
});
