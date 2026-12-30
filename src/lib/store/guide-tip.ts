/**
 * The guide's tip on a product page (owner, 30 Dec 2026): one sentence taken only from the product's own approved facts, never
 * written by the page. It is a step of "how to use" that reads as advice (take care before, after, never...), and only the first
 * or the last step, so the steps that stay keep their order. The page then says it once: as her tip, not again in the steps.
 * A page with fewer than three steps, or with no such step, has no tip: she is not drawn there.
 */
const ADVICE=/^(لا |تجنّب |تجنب |تأكد |تأكّد |احرص |قبل |بعد |اغسل |نظّف |جفّف |افصل )|قبل (كل |ال)?استخدام|بعد (كل |ال)?استخدام/;
export function guideTip(steps:readonly string[]):{tip:string|null;steps:string[]}{
 const last=steps.length-1;
 if(steps.length<3)return {tip:null,steps:[...steps]};
 const at=ADVICE.test(steps[last]!.trim())?last:ADVICE.test(steps[0]!.trim())?0:-1;
 return at<0?{tip:null,steps:[...steps]}:{tip:steps[at]!.trim(),steps:steps.filter((_,i)=>i!==at)};
}
