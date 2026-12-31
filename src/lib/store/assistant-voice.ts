import type {MarketCode} from "./markets";
import {latinKind} from "./customer-language";
/**
 * The way a customer writes (owner, 31 Dec 2026: "she answers in the way she is asked: Gulf, Egyptian, Iraqi, or simple
 * standard Arabic, also English"). Each voice has its own words (assistant-dialect.ts, assistant-standard.ts,
 * assistant-english.ts); the FACTS always stay those of the store she is in. A message that gives no sign («كم التوصيل؟», a number, a tap) keeps the voice of the
 * conversation, and before that the store's own. Pure; no customer-facing words.
 */
export type Voice=MarketCode|"std"|"en";
const fold=(t:string)=>t.replace(/[\u064b-\u0652\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").toLowerCase();
const word=(list:string)=>new RegExp("(?:^|[^\\p{L}])[وفب]?(?:"+list+")(?=$|[^\\p{L}])","gu");
// «strong»: said in that way of speaking only. «weak»: common there, heard elsewhere too; it decides only where nothing stronger does.
const EGYPT=word("ايه|ازاي|ازيك|دلوقتي|دلوقت|عايز|عايزه|عايزين|عاوز|عاوزه|مفيش|معنديش|مش|فين|امتي|بكام|ده|دي|دول|بتاع|بتاعي|بتاعتي|بتاعكم|كده|النهارده|امبارح|حاجه|حاجات|اوضه|الاوضه|اوضتي|عربيه|عربيتي|اوي|مقدرش|معرفش|عندكو|عندكوا|برضه|برضو|ليه|خلاص|لسه|جنيه|مراتي|ينفع|اوردر|الاوردر|كويس|كويسه|هاجيب|اجيب|حضرتك|موبايلي|ما?(?:وصل|ج|وصلن|رد|لقيت|استلمت|طلبت|اشتغل|جال|عجبن|ينفع)(?:يش|ش|نيش|ليش|هاش|هوش|توش)|(?:ه|بي|بت|هي|هت)(?:وصل|يوصل|توصل|يجي|تيجي|كلمن[يا]|شتغل|شحن|بعت|دفع|بيع|بيعوا)");
const IRAQ=word("شنو|شلون|اشلون|شلونكم|شكد|اشكد|اكو|ماكو|هسه|هسا|هواي|عدكم|عدنا|عدكو|اكدر|تكدر|نكدر|يكدر|انطي|انطيك|انطيه|وياكم|وياه|وياها|المن|منو|ادز|دز|دزيت|تدزون|بيش|شوكت|لويش|شبيكم|خوش|ياهو|لكيت|اريدلي|جهال|كاعد|احجي|جان|كولي|كلي|شنهي|طلبيه|ماجه|اجاني|دينار|الف دينار|يمكم|يمي|شجيب|شتنصحني|شسوي|اخابر|تخابرون|مالتي|مالكم|هيج|هاي|وين|لين|ليش|زين|حق|يصير");
const GULF=word("ابي|ابغي|ابغا|ابغاه|ابا|ابيه|بغيت|ابيها|تبي|تبغي|نبي|نبغي|يبغي|وش|ويش|ايش|الحين|للحين|مب|كيفكم|حبه|حبتين|زين|مره|ودي|هالشي|ذا|كشته|موتر|الموتر|موتري|جوالي|اروم|تروم|شحال|شحالكم|هيه|وايد|عيل|دريشه|بزران|عيالي|اللحين|حق|حال|ياني|يتني|ليش|مال|عساكم|هذي|سويلي|يصير|اشوف وين|وين|لين|بيزات|البيزات|ياخي|كفو|يبون|تعطوني|يجيني");
const GULF_ONLY=word("ابي|ابغي|ابغا|ابغاه|ابا|ابيه|بغيت|ابيها|تبي|تبغي|نبي|نبغي|يبغي|وش|ويش|ايش|الحين|للحين|مب|ودي|موتر|الموتر|موتري|اروم|تروم|شحال|هيه|وايد|دريشه|بزران|اللحين|ياني|بيزات|البيزات|كشته");
const STANDARD=word("يحق|فما|فهل|وهل|ماذا|لماذا|اين|سوف|لست|ليست|لدي|لديكم|لديك|لدينا|يمكنني|يمكنك|يمكن|اود|ارغب|ارجو|الذي|التي|الذين|هل|يوجد|توجد|متي|كيف|اريد|اعطني|اخبرني|ايهما|هاتان|هذان|حسنا|شكرا لكم|تتوفر|تستغرق|تكلفه|العميل|بالعميل|استطيع|تستطيع|يجب|عندما|بشان|لم يصل|لم تصل|لم استلم|لم اتلق|من فضلك|من فضلكم");
// Speech of other countries, answered in simple standard Arabic: the store has no voice of its own for it.
const OTHER=word("بدي|بدنا|هلق|هلا والله شو بدك|كتير|منيح|شو بدك|هيدا|هيدي|هاد|بديش|واش|بزاف|ديال|نحب نشري|قداش|برشا");
const LATIN_EGYPT=/\b(?:3ayez|3awez|3ayza|ezay|ezzay|fein|feen|emta|mesh|msh|da|dah|di|dol|elly|eh|3ayzeen|mafish|bikam|bkam|3arabeya|delwa2ti|dlw2ty|lessa)\b/i;
const LATIN_IRAQ=/\b(?:shlon|shlo+n|shgad|shged|aku|maku|hwa+ya|hwaya|shino|shinu|hassa|hessa|3idkum|3dkm|adkum|agdar|shwakit|shwaket|besh|beesh)\b/i;
const LATIN_GULF=/\b(?:abi|aby|abgha|abgh?a|aba|wayn|wain|wein|al7een|alhin|7een|sh7al|wsh|wesh|aish|eish|shu|7ag|mob|mub)\b/i;
const count=(t:string,re:RegExp)=>[...t.matchAll(re)].length;
/** The voice this message asks for, or null when it gives no sign. */
export function askedIn(typed:string,market:MarketCode):Voice|null{
 const text=typed.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g," ").replace(/\b[A-Za-z]{2}[\s_#-]{0,3}\d{5,}\b/g," ");
 const kind=latinKind(text),gulf:Voice=market==="eg"||market==="iq"?"sa":market;
 if(kind==="english")return "en";
 if(kind==="franco")return LATIN_EGYPT.test(text)?"eg":LATIN_IRAQ.test(text)?"iq":LATIN_GULF.test(text)?gulf:null;
 if(kind==="unclear")return null;
 // «إيه» at the start is "yes" in the Gulf and "what" in Egypt.
 const t=fold(text),eg=count(market==="eg"?t:t.replace(/^\s*ايه(?=$|[^\p{L}])/u," "),EGYPT),iq=count(t,IRAQ),gu=count(t,GULF)+count(t,GULF_ONLY),best=Math.max(eg,iq,gu);
 // «بدي» is «ب» + «دي» to the pattern of Egypt; it is Levantine.
 if(count(t,OTHER)>=Math.max(1,best))return "std";
 if(best){
  // The same word can be two countries' («وين», «هاي»): the store's own way wins a draw.
  const own=market==="eg"?eg:market==="iq"?iq:gu;
  if(own===best)return market;
  return eg===best?"eg":iq===best?"iq":gulf;
 }
 // «سيتواصل»، «سأستلم»: the future of the written language, said nowhere at home.
 const written=(t.match(/(?:^|[^\p{L}])س(?:ا|ي|ت|ن)[\p{L}]{4,}(?=$|[^\p{L}])/gu)??[]).filter(x=>!/سياره|سيارت|سيارات|سيليكون|ستاير|ستاره|سناب|سنوات|سيراميك|سيشوار/.test(x)).length;
 return count(t,STANDARD)+written*2>=2?"std":null;
}
