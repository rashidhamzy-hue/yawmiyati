// Writes docs/handoff/HELPER-SENTENCES.md: 25 sentences of the helper in each way of speaking, for a native speaker to check.
// They are read from the helper's own dictionaries, so what is checked is what a customer reads. `--check` fails when the file is old.
import fs from "node:fs";
import {assistantCopy} from "../src/lib/store/assistant-copy";
import {dialectOf} from "../src/lib/store/assistant-dialect";
import type {Voice} from "../src/lib/store/assistant-voice";
import type {MarketCode} from "../src/lib/store/markets";
import {spokenAmount,spokenCountry} from "../src/lib/store/assistant-facts";
import {formatMoney} from "../src/lib/store/money";
const VOICES:readonly [string,MarketCode,Voice,string][]=[["Gulf (Saudi Arabia; the Emirates and Oman differ in a few words: شو / إيش for وش)","sa","sa","someone from Saudi Arabia, the Emirates or Oman"],["Egyptian","eg","eg","someone from Egypt"],["Iraqi","iq","iq","someone from Iraq"],["Simple standard Arabic","sa","std","any careful Arabic reader"],["English","sa","en","anyone who reads English well"]];
export function sentences(m:MarketCode,v:Voice):[string,string][]{
 const t=assistantCopy(m,v),c=dialectOf(m,v).support,n=m.toUpperCase()+"-1234567",k=m.toUpperCase()+"-C700101",day=v==="en"?"20 January":"20 يناير",sum=spokenAmount(formatMoney(m==="iq"?25000n:20000n,m),m,v);
 return [["Hello",t.greeting(spokenCountry(m,v))],["She found products",t.found(3)],["Within a budget",t.foundInBudget(sum)],["Nothing fits",t.nothingFits+" "+t.askMore],["Asks who a gift is for",t.giftWho],["Cheaper ones",t.cheaperLead],["In stock",t.inStock],
  ["Warranty",t.warrantyAnswer],["Is it original?",t.originalAnswer],["Can you lower the price?",t.discountAnswer],["The confirmation call",t.callAnswer],["Cancelling",t.cancelAnswer],["Opening the parcel first",t.openParcel],["She does not know",t.dontKnow],
  ["How to order",c.howToOrder.replace(/\n/g," ")],["Asks for the order number",c.askOrder(n)],["Asks for the phone",c.askPhone],["Order shipped",c.status.shipped(n,day)],["No answer to the call",c.status.unreachable(n,day)],["Late order",c.late+" "+c.askCase],
  ["Anger",c.angry],["Danger",c.safety],["Case opened",c.opened(k)+" "+c.byPhone+" "+c.next.product],["Asked for someone else's order",c.notYours],["Are you a robot?",c.bot]];
}
if(import.meta.main){
 const out=["# The helper's sentences, for a native speaker to check","","Written by `bun scripts/helper-sentences.ts` from the helper's own words (31 Dec 2026): what stands here is what a customer reads.","",
  "How to check: read each sentence aloud. Would a polite shop assistant in your country say it like that on a phone? Write the better sentence next to it, or leave it. Please keep the meaning: the sentences promise no day, no refund and no warranty on purpose, and they speak to men and women alike.",""];
 for(const [name,m,v,who] of VOICES){const list=sentences(m,v);if(list.length!==25)throw Error("25 sentences wanted");out.push("## "+name,"","To be checked by "+who+".","","| | When | She says | Better |","|---|---|---|---|",...list.map(([w,s],i)=>`| ${i+1} | ${w} | ${s} | |`),"");}
 const file=new URL("../docs/handoff/HELPER-SENTENCES.md",import.meta.url),text=out.join("\n");
 if(process.argv.includes("--check")){if(fs.readFileSync(file,"utf8")!==text){console.error("docs/handoff/HELPER-SENTENCES.md is old: run bun scripts/helper-sentences.ts");process.exit(1);}console.log("The list of sentences is up to date.");}
 else fs.writeFileSync(file,text);
}
