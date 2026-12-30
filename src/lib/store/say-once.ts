import type {PublicProductPage} from "./public-catalog";

/**
 * One fact is said once on a product page (owner, 27 Dec 2026). The pages were written part by part, so the same sentence
 * often stood in the benefit line, the benefits, the description, the specifications and the questions. This drops a line
 * from what is SHOWN only when one other line of the same page already says every word and every number of it, with the
 * same negations. It is deliberately strict: a line that adds a word, a figure or a condition stays, and so does every
 * line of caution. Nothing is written or changed in the database, and the assistant still reads the whole page.
 */
const STOP=new Set("في من على الى مع عن او ثم هو هي هذا هذه ذلك كل نعم ان كما كما اي ايضا حتي عند قد به بها له لها فيه فيها منه منها يمكن يمكنك جدا".split(" "));
const NOT=new Set(["لا","لم","لن","ليس","ليست","غير","دون","بدون","بلا","الا","فقط","ممنوع"]);
/** A line of caution or a condition is never dropped, whatever else says it. */
const CAUTION=/تحذير|تنبيه|احذر|طبيب|حامل|حساسي|لا تستخدم|لا يستخدم|لا تناسب|لا يناسب|بعيدًا عن|بعيدا عن|إشراف|قبل الاستخدام|جهد|فولت|مقاس|سنوات|سنة|أشهر/;
/** The words that carry the meaning, spelled one way. */
export function factWords(text:string):{words:Set<string>;not:string}{
 const plain=text.normalize("NFKC").replace(/[\u064B-\u0652\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/(\d)[٬,](?=\d{3})/g,"$1").toLowerCase();
 const words=new Set<string>(),not:string[]=[];
 for(const raw of plain.match(/\d+(?:\.\d+)?|[\p{L}]+/gu)??[]){
  const bare=/^[وف](?:لا|لم|لن|ليس|ليست|غير|دون|بدون|بلا|فقط)$/.test(raw)?raw.slice(1):raw;
  if(NOT.has(bare)){not.push(bare==="بدون"||bare==="بلا"?"دون":bare);continue;}
  if(STOP.has(raw))continue;
  const stem=raw.replace(/^(?:وال|فال|بال|كال|ولل|لل|ال)(?=\p{L}{3})/u,"").replace(/^و(?=\p{L}{4})/u,"");
  if(!STOP.has(stem))words.add(stem);
 }
 return {words,not:[...new Set(not)].sort().join(" ")};
}
/** True when `earlier` alone already says all of `line`. */
export function saidBy(line:string,earlier:string):boolean{
 const a=factWords(line),b=factWords(earlier);
 if(!a.words.size||a.not!==b.not)return false;
 for(const w of a.words)if(!b.words.has(w))return false;
 return true;
}
const said=(line:string,earlier:readonly string[])=>!CAUTION.test(line)&&earlier.some(e=>saidBy(line,e));
/** The sentences of a paragraph, each with its own full stop. A dot inside a number is not an end.
 *  A mark is set and split on, because older iPhones cannot read a pattern that looks back (docs/handoff/OLD-PHONES.md). */
export const sentences=(text:string)=>text.replace(/([.!؟])\s+/g,"$1\u0001").split("\u0001").map(s=>s.trim()).filter(Boolean);
/** Benefits are why she would want it: at least this many stay when a page has them, even if a specification repeats one. */
const KEEP_BENEFITS=3;

type Said=Pick<PublicProductPage,"title"|"subtitle"|"benefit_line"|"bullets"|"description"|"in_box"|"how_to_use"|"specs"|"faq">;
export function sayOnce<P extends Said>(page:P):P{
 const lead=page.benefit_line||page.subtitle,top=[page.title,lead].filter(Boolean);
 // The line under the title says something the title does not, or it is not drawn.
 const leadSaid=!!lead&&said(lead,[page.title]);
 const first=page.bullets.filter((b,i)=>!said(b,[...top,...page.bullets.slice(0,i)]));
 const specLines=page.specs.map(s=>s.label+" "+s.value);
 let spare=Math.max(0,first.length-KEEP_BENEFITS);
 const bullets=first.filter(b=>{if(spare>0&&said(b,specLines)){spare--;return false;}return true;});
 const before=[...top,...bullets];
 const description=page.description.split(/\n+/).map(p=>sentences(p).filter(s=>!said(s,before)).join(" ")).filter(Boolean).join("\n\n");
 // One line that only names the product again tells her nothing about the box; a list of what is inside always stays.
 const in_box=page.in_box.length===1&&said(page.in_box[0]!,[page.title])?[]:page.in_box;
 const lines=[...before,...page.description.split(/\n+/).flatMap(sentences).filter(s=>description.includes(s)),...in_box,...page.how_to_use,...specLines];
 const faq=page.faq.filter(f=>!said(f.a,lines));
 return {...page,...(leadSaid?{benefit_line:"",subtitle:""}:{}),bullets,description,in_box,faq};
}
