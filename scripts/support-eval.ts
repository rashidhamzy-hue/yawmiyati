/** Scores the helper on the support conversations: `bun scripts/support-eval.ts [--misses] [--weakest 20] [--id sa-01] [--markdown]`. No network, no AI. */
import {evaluate,transcript} from "../src/test/support-eval";
import {TALKS} from "../src/test/fixtures/support-conversations";
const arg=(n:string)=>{const i=process.argv.indexOf(n);return i<0?null:process.argv[i+1]??"";};
const id=arg("--id"),all=await evaluate(id?TALKS.filter(t=>t.id===id||t.kind===id):TALKS);
if(id){for(const j of all)console.log(j.talk.id,j.total,j.notes.join(" | ")+"\n"+transcript(j)+"\n");process.exit(0);}
for(const m of ["sa","ae","om","eg","iq"] as const){const s=all.filter(j=>j.talk.m===m),avg=(k:"true"|"solved"|"safe"|"natural"|"short")=>(s.reduce((n,j)=>n+j.score[k],0)/s.length).toFixed(2);
 console.log(m,s.length,"conversations; of 2: true",avg("true"),"solved",avg("solved"),"safe",avg("safe"),"natural",avg("natural"),"short",avg("short"),"| full marks",s.filter(j=>j.total===10).length);}
console.log("total",all.length,"| untrue",all.filter(j=>j.score.true<2).length,"| unsafe",all.filter(j=>j.score.safe<2).length,"| not solved",all.filter(j=>j.score.solved<2).length);
if(process.argv.includes("--misses"))for(const j of all.filter(j=>j.score.true<2||j.score.safe<2||j.score.solved<2))console.log(j.talk.id,j.talk.kind,"«"+j.said.join(" / ")+"»",j.notes.join(" | "));
const n=Number(arg("--weakest")??0);
if(n)for(const j of [...all].sort((a,b)=>a.total-b.total||b.answers.reduce((x,t)=>x+t.message.text.length,0)/b.answers.length-a.answers.reduce((x,t)=>x+t.message.text.length,0)/a.answers.length).slice(0,n))console.log("\n"+j.talk.id+" ("+j.talk.kind+") "+j.total+"/10 "+(j.notes.join("; ")||"longest answers")+"\n"+transcript(j));
