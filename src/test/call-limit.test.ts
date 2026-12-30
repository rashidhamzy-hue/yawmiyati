import {describe,expect,it} from "vitest";
import {callLimit} from "../../supabase/functions/_shared/order/caller";

// One address can be a whole mobile network (docs/handoff/ORDER-NEVER-LOST.md, section 6).
const order=(phone:string)=>({form:{phone}}),AT="5.6.7.8",UA="iPhone";
describe("presses a minute",()=>{
 it("one phone that presses again and again is slowed, also with another device or another way to type it",()=>{
  const go=callLimit(3,100);for(let i=0;i<3;i++)expect(go(order("0521345678"),AT,UA,i)).toBe(true);
  expect(go(order("0521345678"),AT,UA,5)).toBe(false);expect(go(order("+971 52-134 5678"),"9.9.9.9","Galaxy",6)).toBe(false);expect(go(order("0521345678"),AT,UA,60_010)).toBe(true);
 });
 it("two hundred people with the same phone model behind one address all come in",()=>{const go=callLimit();expect(Array.from({length:200},(_,i)=>go(order("05"+(20000000+i)),AT,UA,i*100)).every(Boolean)).toBe(true);});
 it("a program behind one address reaches the ceiling, and it opens again after a minute",()=>{
  const go=callLimit(6,50);const r=Array.from({length:80},(_,i)=>go(order("05"+(30000000+i)),AT,UA,i));expect(r.filter(Boolean)).toHaveLength(50);expect(go(order("0523333333"),AT,UA,61_000)).toBe(true);expect(go(order("0524444444"),"1.1.1.1",UA,80)).toBe(true);
 });
 it("questions about an order, and requests without a phone, count per device",()=>{
  const go=callLimit(2,100);for(const q of [{action:"status",form:{phone:"0521111111"}},null,{form:{}},7])for(let i=0;i<2;i++)expect(go(q,"3.3.3."+(q===null?1:q===7?2:"form" in (q as object)&&"action" in (q as object)?3:4),UA,i)).toBe(true);
  expect(go({action:"status",form:{phone:"0522222222"}},"3.3.3.3",UA,9)).toBe(false);
 });
});
