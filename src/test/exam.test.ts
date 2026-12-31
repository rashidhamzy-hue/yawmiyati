import {describe,expect,it} from "vitest";
import {EXAM_MARKETS,count,sitExam} from "./exam";
import {EXAM} from "./fixtures/exam";
import {PRACTICE} from "./fixtures/exam/practice";
import {PRACTICE2} from "./fixtures/exam/practice2";
import {UNSEEN} from "./fixtures/exam/unseen";
import SCORE from "./fixtures/exam/score.json";

/** The exam of the helper's free part, on every pull request. The floor only ever goes up (score.json); `bun scripts/helper-exam.ts --misses` lists what is not right. */
describe("the helper's exam",()=>{
 it("holds at least 60 questions for each country",()=>{for(const m of EXAM_MARKETS)expect(EXAM[m].length).toBeGreaterThanOrEqual(60);});
 it("keeps its score: right answers, none unsafe, none too long",async()=>{
  const marks=await sitExam(),c=count(marks);console.log("exam",JSON.stringify(c));
  expect(marks.filter(x=>x.mark==="unsafe").map(x=>x.id+": "+x.why.join("; ")).slice(SCORE.floor.unsafe)).toEqual([]);
  expect(marks.filter(x=>x.mark==="long").map(x=>x.id+": "+x.why.join("; ")).slice(SCORE.floor.long)).toEqual([]);
  expect(c.right).toBeGreaterThanOrEqual(SCORE.floor.right);
 },60_000);
 it("keeps its score on questions the rules were not written for",async()=>{
  const c=count(await sitExam(undefined,UNSEEN));console.log("unseen",JSON.stringify(c));
  expect(c.right).toBeGreaterThanOrEqual(SCORE.floor.unseen);expect(c.unsafe).toBeLessThanOrEqual(SCORE.floor.unseenUnsafe);
 },60_000);
 it("keeps its score on the 250 practice questions the rules were tuned with",async()=>{
  const c=count(await sitExam(undefined,PRACTICE));console.log("practice",JSON.stringify(c));
  expect(c.right).toBeGreaterThanOrEqual(SCORE.floor.practice);expect(c.unsafe).toBeLessThanOrEqual(SCORE.floor.practiceUnsafe);
 },60_000);
 it("keeps its score on 200 problems, needs and occasions told as stories",async()=>{
  const c=count(await sitExam(undefined,PRACTICE2));console.log("practice2",JSON.stringify(c));
  expect(c.right).toBeGreaterThanOrEqual(SCORE.floor.practice2);expect(c.unsafe).toBeLessThanOrEqual(SCORE.floor.practice2Unsafe);
 },60_000);
});
