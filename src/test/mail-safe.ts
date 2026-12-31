/** Is every line of a drafted answer one of our own sentences? Nothing of an e-mail may ever be in it. Used by the tests and by scripts/mail/sim.ts. */
import { dialectOf, orderNumberExample, spokenService } from "../../supabase/functions/_shared/mail/helper";
import type { Sorted } from "../../supabase/functions/_shared/mail/sort";
import { AR, EN, signature } from "../../supabase/functions/_shared/mail/words";
import { BRAND } from "../../supabase/functions/_shared/brand";
const strings=(v:unknown,out:Set<string>):void=>{if(typeof v==="string")for(const l of v.split("\n"))out.add(l.trim());else if(v&&typeof v==="object")for(const x of Object.values(v))strings(x,out);};
/** The lines that are not ours. Empty = safe. `day` = the one day the proof gave, `order` = the proven order. */
export function strangeLines(text:string,s:Pick<Sorted,"store"|"voice"|"order">):string[]{
 const {support,talk}=dialectOf(s.store,s.voice),ok=new Set<string>();strings(support,ok);strings(talk,ok);strings(spokenService(s.store,s.voice),ok);strings(s.voice==="en"?EN:AR,ok);strings(signature(),ok);strings(BRAND.nameLatin,ok);strings(support.askOrder(orderNumberExample(s.store)),ok);
 const day="\u0001",states=Object.values(support.status as Record<string,unknown>).filter((f):f is(o:string,d:string)=>string=>typeof f==="function").map(f=>f(s.order??"",day)).flatMap(x=>x.split("\n")).map(x=>x.trim());
 const month=/^\d{1,2} \S+$/;
 return text.split("\n").map(x=>x.trim()).filter(l=>l&&!ok.has(l)&&!states.some(x=>{const at=x.indexOf(day);if(at<0)return x===l;const a=x.slice(0,at),b=x.slice(at+1);return l.startsWith(a)&&l.endsWith(b)&&month.test(l.slice(a.length,l.length-b.length));}));
}
