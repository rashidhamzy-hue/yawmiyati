import {describe,expect,it} from "vitest";
import {readdirSync} from "node:fs";
// @ts-expect-error plain script module
import {plan,proven} from "../../scripts/staging-sql.mjs";

describe("staging SQL runner",()=>{
 it("wraps a migration in one transaction and records it",()=>{
  const p=plan("migration","20261130160000_kids_section.sql");
  expect(p.sql.startsWith("begin;")).toBe(true);
  expect(p.sql.trimEnd().endsWith("commit;")).toBe(true);
  expect(p.sql).toContain("values ('20261130160000', 'kids_section')");
  expect(p.check).toContain("20261130160000");
 });
 it("refuses anything that is not a migration or a rollback-only test",()=>{
  expect(()=>plan("migration","../../etc/passwd")).toThrow();
  expect(()=>plan("migration","x.sql")).toThrow();
  expect(()=>plan("test","../supabase/migrations/20261130160000_kids_section.sql")).toThrow();
  expect(()=>plan("test","evil-test.sql",()=>"begin;\ndelete from x;\ncommit;\nrollback;")).toThrow();
  expect(()=>plan("test","no-rollback-test.sql",()=>"begin;\nselect 1;")).toThrow();
  expect(()=>plan("migration","20261130160000_x.sql",()=>"begin;\nselect 1;\ncommit;")).toThrow();
  expect(()=>plan("other","a")).toThrow();
  expect(()=>plan("proof","brain_retire_listing")).toThrow();
  expect(plan("proof","owner_channel_proof").proof).toBe("owner_channel_proof");
  expect(proven(400,{code:"P0001",message:"PROVEN, all undone"})).toBe(true);
  for(const [st,b] of [[200,null],[204,null],[400,{code:"21000",message:"UPDATE requires a WHERE clause"}],[400,{code:"P0001",message:"connect"}]] as const)expect(proven(st,b)).toBe(false);
 });
 it("accepts every session 3 test file in docs",()=>{
  for(const f of ["order-tracking-scorecards-test.sql","daily-loop-test.sql","blacklist-order-quality-test.sql","whatsapp-assistant-test.sql","kids-section-test.sql"]){
   expect(readdirSync("docs")).toContain(f);
   expect(plan("test",f).sql).toContain("rollback;");
  }
 });
});
