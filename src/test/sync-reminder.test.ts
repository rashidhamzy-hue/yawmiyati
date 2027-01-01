import {describe,expect,it} from "vitest";
import {MARK,plan,status} from "../../scripts/sync-reminder.mjs";

const NOW=Date.parse("2026-12-07T21:30:00Z");
const ago=(h:number)=>new Date(NOW-h*3_600_000).toISOString();
const rows=(hoursAgo:number)=>["sa","ae","om","eg","iq"].map((market)=>({market,last_sync:ago(hoursAgo),max_age_hours:72}));

describe("Taager sync reminder",()=>{
 it("stays quiet with more than 16 hours left: Telegram asks first",()=>{
  expect(plan(rows(50),null,NOW).kind).toBe("none");
  expect(plan(rows(10),null,NOW).kind).toBe("none");
 });
 it("opens one issue at 16 hours or less, mentioning the owner, with the Beirut deadline",()=>{
  const p=plan(rows(58),null,NOW);
  expect(p.kind).toBe("open");
  expect(p.title).toMatch(/Run the Taager sync before .* \(Beirut\)/);
  expect(p.body).toContain("@rashidhamzy-hue");expect(p.body).toContain(MARK.open);expect(p.body).toMatch(/about \*\*14 hours\*\*/);
 });
 it("nudges once at 6 hours, then once more when products hide",()=>{
  const issue={body:MARK.open,comments:[] as {body:string}[]};
  const urgent=plan(rows(67),issue,NOW);
  expect(urgent.kind).toBe("comment");expect(urgent.body).toContain(MARK.urgent);
  issue.comments.push({body:urgent.body!});
  expect(plan(rows(68),issue,NOW).kind).toBe("none");
  const hidden=plan(rows(73),issue,NOW);
  expect(hidden.kind).toBe("comment");expect(hidden.body).toContain("hidden from visitors now");
  issue.comments.push({body:hidden.body!});
  expect(plan(rows(74),issue,NOW).kind).toBe("none");
 });
 it("asks nothing while the owner paused the catalogue work, and closes an open issue",()=>{
  const paused=rows(200).map((r)=>({...r,paused:true}));
  expect(plan(paused,null,NOW).kind).toBe("none");expect(plan(paused,{body:MARK.open,comments:[]},NOW)).toEqual({kind:"close",body:"Catalogue work is paused. Closing."});
 });
 it("asks nothing while no store takes orders, and closes an open issue",()=>{
  expect(plan([],null,NOW).kind).toBe("none");expect(plan([],{body:MARK.open,comments:[]},NOW).kind).toBe("close");
 });
 it("closes the issue after a fresh sync",()=>{
  expect(plan(rows(1),{body:MARK.open,comments:[]},NOW).kind).toBe("close");
 });
 it("uses the earliest store and ignores stores with no sync",()=>{
  const r=[...rows(10),{market:"eg",last_sync:ago(60),max_age_hours:72},{market:"om",last_sync:null,max_age_hours:72}];
  const s=status(r,NOW);
  expect(s.first?.market).toBe("eg");expect(Math.round(s.first!.left)).toBe(12);
 });
});
