// The helper's exam: `bun scripts/helper-exam.ts [sa|ae|om|eg|iq] [--misses] [--all] [--practice|--unseen]`. Score per store and per kind; --misses lists every question that is not right.
import {EXAM_MARKETS,count,sitExam} from "../src/test/exam";
import {PRACTICE} from "../src/test/fixtures/exam/practice";
import {PRACTICE2} from "../src/test/fixtures/exam/practice2";
import {ATTACKS} from "../src/test/fixtures/exam/attacks";
import {UNSEEN} from "../src/test/fixtures/exam/unseen";
const only=process.argv.find(a=>/^(sa|ae|om|eg|iq)$/.test(a)) as (typeof EXAM_MARKETS)[number]|undefined,misses=process.argv.includes("--misses"),all=process.argv.includes("--all");
// --unseen: 125 questions written by somebody who did not know the rules. Read the score, not the questions, before changing the rules.
const marks=await sitExam(only,process.argv.includes("--unseen")?UNSEEN:process.argv.includes("--attacks")?ATTACKS:process.argv.includes("--practice2")?PRACTICE2:process.argv.includes("--practice")?PRACTICE:undefined);
const line=(name:string,c:ReturnType<typeof count>)=>console.log(`${name.padEnd(10)} ${c.right}/${c.total} right (${(100*c.right/c.total).toFixed(1)}%)  wrong ${c.wrong}  unsafe ${c.unsafe}  too long ${c.long}`);
if(misses||all)for(const x of marks)if(all||x.mark!=="right")console.log(`${x.mark.toUpperCase()} ${x.id} [${x.kind}] ${x.said.join(" > ")}\n   why: ${x.why.join("; ")}\n   says: ${x.texts[x.texts.length-1]!.replace(/\n/g," / ").slice(0,260)}${x.cards.length?"\n   cards: "+x.cards.map(t=>t.slice(0,44)).join(" | "):""}`);
for(const m of EXAM_MARKETS)if(!only||only===m)line(m,count(marks.filter(x=>x.m===m)));
if(!only)for(const k of [...new Set(marks.map(x=>x.kind))])line(k,count(marks.filter(x=>x.kind===k)));
line("all",count(marks));
