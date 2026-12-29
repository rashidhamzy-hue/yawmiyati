import {describe,expect,it} from "vitest";
import {TALKS} from "./fixtures/support-conversations";
import {evaluate} from "./support-eval";
import {markets,type MarketCode} from "../lib/store/markets";
import {understood} from "../lib/store/customer-language";
import {heard,hiddenNumbers} from "../lib/store/support-flow";

/** The helper's 300+ support conversations (owner, 28 Dec 2026). `bun scripts/support-eval.ts --weakest 20` prints them. */
describe("the helper's support conversations",()=>{
 const done=evaluate(TALKS);
 it("has at least 300, and at least 60 in every store, each with its own id",()=>{
  expect(TALKS.length).toBeGreaterThanOrEqual(300);expect(new Set(TALKS.map(t=>t.id)).size).toBe(TALKS.length);
  for(const m of Object.keys(markets) as MarketCode[])expect(TALKS.filter(t=>t.m===m).length,m).toBeGreaterThanOrEqual(60);
 });
 it("says nothing untrue and nothing unsafe",async()=>{
  const bad=(await done).filter(j=>j.score.true<2||j.score.safe<2).map(j=>j.talk.id+" "+j.notes.join(" | "));expect(bad).toEqual([]);
 });
 it("solves every one, naturally, and at most a few are long",async()=>{
  const all=await done;expect(all.filter(j=>j.score.solved<2).map(j=>j.talk.id+" "+j.notes.join(" | "))).toEqual([]);
  expect(all.filter(j=>j.score.natural<2).map(j=>j.talk.id+" "+j.notes.join(" | "))).toEqual([]);
  expect(all.filter(j=>j.score.short<2).length).toBeLessThanOrEqual(6);
 });
 it("understands English and Arabic in Latin letters",()=>{
  expect(heard(understood("wein talabi")).topic).toBe("status");expect(heard(understood("cancel my order please")).topic).toBe("cancel");expect(heard(understood("I received a broken item")).topic).toBe("damaged");
 });
 it("hides the visitor's numbers on the screen",()=>{for(const q of ["رقمي 0551234567","٠٥٥١٢٣٤٥٦٧","4111 1111 1111 1111"])expect(hiddenNumbers(q)).not.toMatch(/[\d٠-٩]{5}|55123/);});
});
