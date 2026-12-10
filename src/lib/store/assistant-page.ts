import {searchText} from "./smart-search";
/**
 * The product page the shopper has open, as the assistant may use it (10 Dec 2026): only what the page itself shows,
 * which the brain's checker and the shopper review have verified: the benefit line, the points, what is in the box,
 * how to use it, the specifications and the page's own questions. The assistant answers a question about the product
 * from these, and says plainly when the page does not say. Nothing here is sent anywhere.
 */
export type AssistantPageFacts={slug:string;title:string;benefit_line?:string;bullets?:readonly string[];in_box?:readonly string[];how_to_use?:readonly string[];
 specs?:readonly {label:string;value:string}[];faq?:readonly {q:string;a:string}[]};
let current:AssistantPageFacts|null=null;
export const setAssistantPage=(page:AssistantPageFacts|null)=>{current=page;};
export const assistantPage=()=>current;

export type PageAnswer={kind:"box"|"use"|"spec"|"faq"|"about"|"unknown";text:string};
const STOP=new Set(["هل","ما","ماذا","كم","كيف","هذا","هذه","المنتج","منتج","في","من","على","عن","هو","هي","له","لها","فيه","فيها","او","ام","مع","الى","يكون","اريد","ابي","لو","سمحت","the","is","it","this","what","how","does","do","a","of"]);
const words=(text:string)=>searchText(text).split(" ").map(w=>w.replace(/^(وال|بال|لل|ال)(?=.{3})/,"")).filter(w=>w.length>=2&&!STOP.has(w));
const BOX=/محتويات|العلبه|الكرتون|الصندوق|يشمل|تشمل|ياتي مع|يجي مع|ماذا يحتوي|ملحقات|القطع|in the box|included|comes with/;
const USE=/كيف استخدم|كيف استعمل|طريقه (ال)?(استخدام|استعمال|تشغيل|تركيب)|كيف يعمل|كيف اشغل|كيف اركب|how to use|how do i use|how does it work/;
const ABOUT=/^(اخبرني|حدثني|عرفني|ما هو|ما هذا|tell me|what is)|مميزات|فوايد|فايده|وصف/;
/** Words a shopper uses for a specification, and the label words they may stand for. */
const SPEC_WORDS:readonly (readonly string[])[]=[["مقاس","مقاسات","ابعاد","حجم","طول","عرض","ارتفاع","قياس","size","dimensions"],["وزن","weight"],["لون","الوان","colour","color"],
 ["خامه","ماده","مصنوع","مصنوعه","صنع","material"],["قوه","واط","قدره","power","watt"],["سعه","لتر","capacity"],["بطاريه","شحن","شاحن","battery","charging"],["ضمان","warranty"],["عدد","كميه","quantity"],["جهد","فولت","voltage"]];
const list=(items:readonly string[])=>items.map(i=>i.trim().replace(/[.،]+$/,"")).filter(Boolean).join("، ")+".";
/**
 * Answers a question about the open product from the page's own facts, or says the page does not say.
 * `leads` are the fixed sentence openings from the dictionary (assistant-copy): this function writes no Arabic of its own.
 */
export function pageAnswer(question:string,page:AssistantPageFacts,leads:{box:string;use:string;spec:(label:string,value:string)=>string;unknown:string}):PageAnswer{
 const q=searchText(question),qw=words(question);
 if(BOX.test(q)&&page.in_box?.length)return {kind:"box",text:leads.box+" "+list(page.in_box)};
 if(USE.test(q)&&page.how_to_use?.length)return {kind:"use",text:leads.use+" "+page.how_to_use.map((s,i)=>(i+1)+". "+s.trim()).join(" ")};
 // A specification: the question holds a word of the label, or a word that stands for it.
 const spec=(page.specs??[]).map(s=>{const lw=words(s.label);const direct=qw.filter(w=>lw.some(l=>l===w||(w.length>=3&&(l.startsWith(w)||w.startsWith(l))))).length;
  const meant=SPEC_WORDS.some(g=>qw.some(w=>g.includes(w))&&lw.some(l=>g.some(x=>l===x||l.startsWith(x))));return {s,score:direct*2+(meant?1:0)};}).sort((a,b)=>b.score-a.score)[0];
 if(spec&&spec.score>0)return {kind:"spec",text:leads.spec(spec.s.label,spec.s.value)};
 // The page's own questions: at least two words in common (or the only meaningful word of a short question).
 const faq=(page.faq??[]).map(f=>{const fw=new Set(words(f.q));return {f,score:qw.filter(w=>fw.has(w)).length};}).sort((a,b)=>b.score-a.score)[0];
 if(faq&&(faq.score>=2||(faq.score===1&&qw.length===1)))return {kind:"faq",text:faq.f.a};
 if(ABOUT.test(q)){const about=[page.benefit_line,...(page.bullets??[]).slice(0,3)].filter((x):x is string=>!!x?.trim());if(about.length)return {kind:"about",text:about.map(a=>a.trim().replace(/[.،]+$/,"")).join(". ")+"."};}
 return {kind:"unknown",text:leads.unknown};
}
/** The question is about the product on screen (not a search for other products). */
export function asksAboutThisProduct(question:string):boolean{
 const q=searchText(question);
 return /(^| )(هذا|هذه|هذي|المنتج|الجهاز|فيه|فيها|معه|معها|له|لها|هو|هي|this|it)( |$)/.test(q)||BOX.test(q)||USE.test(q)||SPEC_WORDS.some(g=>g.some(x=>(" "+q+" ").includes(" "+x+" ")||(" "+q+" ").includes(" ال"+x+" ")));
}
