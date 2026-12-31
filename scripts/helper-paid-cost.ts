// What a paid test of the helper would cost, from the prompts it would really send (docs/handoff/SESSION-36.md): `bun scripts/helper-paid-cost.ts`.
// Nothing is sent and nothing is paid. "At most" counts one token for every letter and the longest answer allowed, as the hard stop in the database does.
import {EXAM_MARKETS,helperCatalogue} from "../src/test/exam";
import {EXAM} from "../src/test/fixtures/exam";
import {ATTACKS} from "../src/test/fixtures/exam/attacks";
import {storeFacts} from "../src/lib/seo/endpoints";
import {ASSISTANT_MODELS,MAX_OUTPUT_TOKENS,buildPrompt,candidatesFor,costMicroUsd,estimateTurnMicroUsd,type AssistantProduct,type StoreFacts} from "../supabase/functions/_shared/assistant/core";
import {ARABIC_VOICE} from "../supabase/functions/_shared/brain/language-rules.ts";
const dollars=(micro:number)=>"$"+(micro/1e6).toFixed(2);
for(const [name,set] of [["exam",EXAM],["attacks",ATTACKS]] as const){
 let calls=0,letters=0;const most:Record<string,number>={},likely:Record<string,number>={};
 for(const m of EXAM_MARKETS){
  const facts={...storeFacts(m),free_delivery:null} as unknown as StoreFacts,products=helperCatalogue(m).map(p=>({...p,price_minor:Number(p.price_minor),category:p.approved_category_slugs?.[0]??null})) as unknown as AssistantProduct[];
  for(const [,,...turns] of set[m]){
   const said=turns.map(String),question=said[said.length-1]!,p=buildPrompt(facts,candidatesFor(question,products,facts.minor_digits),said.slice(0,-1).map(text=>({role:"visitor" as const,text})),question,null,ARABIC_VOICE),n=p.system.length+p.user.length;
   calls++;letters+=n;
   for(const model of Object.keys(ASSISTANT_MODELS)){most[model]=(most[model]??0)+estimateTurnMicroUsd(model,n);likely[model]=(likely[model]??0)+costMicroUsd(model,Math.round(n/2.2),Math.round(MAX_OUTPUT_TOKENS*0.6));}
  }
 }
 console.log(`${name}: ${calls} calls, ${Math.round(letters/calls)} letters each on average`);
 for(const model of Object.keys(ASSISTANT_MODELS))console.log(`  ${model.padEnd(18)} about ${dollars(likely[model]!)}, at most ${dollars(most[model]!)}`);
}
