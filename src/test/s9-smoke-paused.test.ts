import {describe,expect,it} from "vitest";
// @ts-expect-error plain script without types
import {pausedFrom} from "../../scripts/smoke-after-deploy.mjs";

// 7 Dec 2026: the owner's AI credit is paused; a brain deploy must not make the smoke test's paid calls.
describe("after-deploy smoke test while AI spend is paused",()=>{
 it("is skipped when the scheduled smoke job is switched off",()=>{expect(pausedFrom([{active:false}])).toBe(true);});
 it("runs when the job is on, or when there is no such job",()=>{
  expect(pausedFrom([{active:true}])).toBe(false);
  expect(pausedFrom([])).toBe(false);
  expect(pausedFrom(null)).toBe(false);
 });
});
