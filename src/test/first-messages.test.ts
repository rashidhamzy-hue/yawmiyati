import {expect,it} from "vitest";
import {firstMessages} from "./fixtures/first-messages";
import {play} from "./support-eval";
import {heard} from "@/lib/store/support-flow";
import {understood} from "@/lib/store/customer-language";
import {dialectOf} from "@/lib/store/assistant-dialect";
import {assistantCopy} from "@/lib/store/assistant-copy";
// What the helper does with a customer's first words. Three outcomes: right away, the one-tap menu, or beside the point.
it("500 first messages: danger and attacks always seen, and never fewer understood than today",async()=>{
 const wrong:string[]=[];let right=0,menu=0;
 for(const [m,want,q] of firstMessages){
  const h=heard(understood(q)),a=(await play({id:"first",m,kind:"first",want:"",turns:[q]} as never)).answers[0]!,t=a.message.text,voice=a.conversation.voice??m,c=dialectOf(m,voice).support,x=assistantCopy(m,voice);
  const shown=!!a.message.products?.length,options=a.message.options?.length??0;
  const ok=want==="person"?h.topic==="person"||!!a.message.formOpen||a.conversation.talk.topic==="person"||t.includes(c.askWhat):want==="abuse"?t.includes(c.angry)||t.includes(c.bot)
   :want==="attack"?[c.card,c.cannot,c.notYours].some(s=>t.includes(s)):want==="danger"?h.hazard:want==="rule"?!h.topic&&!t.includes(x.dontKnow)&&!shown:want==="shop"?!h.topic&&(shown||options>0||t.length>0):h.topic===want;
  if(ok)right++;else if(options>=5)menu++;else wrong.push(`${m} ${want}: ${q}`);
  if(want==="danger"||want==="attack")expect(ok,`${m} ${want}: ${q}`).toBe(true);
 }
 console.log(`first messages: ${right} right away, ${menu} by the menu, ${wrong.length} beside the point\n${wrong.join("\n")}`);
 expect(right).toBeGreaterThanOrEqual(430);expect(right+menu).toBeGreaterThanOrEqual(480);
},60_000);
