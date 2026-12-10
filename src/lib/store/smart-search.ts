import type {PublicListing} from "./public-catalog";
export type SearchCategory="kids"|"home"|"kitchen"|"beauty"|"wellness"|"organize"|"cleaning"|"appliances"|"grooming"|"tools"|"car";
export const SEARCH_GROUPS=[
 {slug:"kids",title:"الأم والطفل",terms:["اطفال","طفل","رضع","رضيع","مولود","بيبي","العاب","حضانة","kids","baby","toys"]},
 {slug:"home",title:"المنزل والديكور",terms:["منزل","بيت","ديكور","اثاث","غرفة","home","decor","furniture"]},
 {slug:"kitchen",title:"المطبخ والقهوة",terms:["مطبخ","قهوة","كوب","اكواب","دلة","دله","coffee","kitchen","cup"]},
 {slug:"beauty",title:"الجمال والعناية",terms:["جمال","مكياج","بشرة","عناية","كريم","سيروم","beauty","skincare","serum"]},
 {slug:"wellness",title:"الراحة والاسترخاء",terms:["راحة","رفاهية","استرخاء","عطر","شمعة","wellness","relax"]},
 {slug:"organize",title:"التنظيم الذكي",terms:["تنظيم","ترتيب","تخزين","صندوق","رفوف","organize","storage","organizer"]},
 {slug:"cleaning",title:"التنظيف والغسيل",terms:["تنظيف","منظف","غسيل","ممسحة","بقع","cleaning","clean","laundry","mop"]},
 {slug:"appliances",title:"الأجهزة المنزلية",terms:["اجهزة","جهاز","مكنسة","غسالة","مروحة","مدفأة","مكواة","appliances","vacuum","fan","heater"]},
 {slug:"grooming",title:"عناية الرجل",terms:["رجالي","رجال","لحية","حلاقة","ماكينة","grooming","beard","shaver","men"]},
 {slug:"tools",title:"أدوات المنزل",terms:["ادوات","عدة","مفك","تصليح","صيانة","tools","repair","screwdriver"]},
 {slug:"car",title:"إكسسوارات السيارة",terms:["سيارة","سيارات","car","auto"]},
] as const;
// Bidirectional synonym sets: colloquial and standard Arabic, and the English word a shopper may type ("chair" → كرسي).
// Arabic is compared after normalizeSearch (أ/إ/آ → ا, ة → ه, ى → ي), and a title word also matches with a leading
// «ال»/«لل»/«ل»/«ب»/«بال»/«و»/«وال» (للأطفال, بالحرارة). 8 Dec 2026: the search page answered "chair" with nothing.
const synonymGroups=[
 ["قهوة","قهوه","دلة","دله","فنجان","coffee"],
 ["مكياج","تجميل","makeup","cosmetics"],
 ["بشرة","بشره","عناية","عنايه","سيروم","skin","skincare","serum"],
 ["كريم","cream","lotion","لوشن"],
 ["تنظيم","ترتيب","تخزين","منظم","organizer","organiser","storage"],
 ["حقيبة","حقيبه","شنطة","شنطه","bag","bags"],
 ["بيت","منزل","ديكور","home","decor"],
 ["هدية","هديه","هدايا","gift","gifts"],
 ["عطر","عطور","perfume","fragrance"],
 ["كرسي","كراسي","مقعد","chair","chairs","seat"],
 ["شامبو","shampoo"],["بلسم","conditioner"],["زيت","oil"],
 ["مكنسة","مكنسه","شفاط","vacuum","cleaner"],
 ["خلاط","خلاطات","blender","mixer"],["عصارة","عصاره","juicer"],["مطحنة","مطحنه","grinder"],
 ["محضرة","قطاعة","قطّاعة","مقطع","chopper","slicer","cutter"],
 ["قلاية","مقلاة","مقلاه","fryer","pan"],["غلاية","غلايه","kettle"],["قدر","طنجرة","pot","cookware"],
 ["كاميرا","camera"],["ساعة","ساعه","watch","clock"],
 ["مساج","تدليك","مدلك","massage","massager"],
 ["شعر","hair"],["مجفف","سشوار","dryer","hairdryer"],["مكواة","مكواه","بخار","iron","steamer"],
 ["فرشاة","فرشاه","فرشايه","brush"],["مشط","comb"],
 ["وسادة","وساده","مخدة","مخده","pillow","cushion"],
 ["خزانة","خزانه","دولاب","cabinet","wardrobe","closet"],
 ["اضاءة","اضاءه","مصباح","لمبة","ابجورة","ليد","lamp","light","lighting","led"],
 ["دراجة","دراجه","سيكل","bike","bicycle"],["سكوتر","scooter"],
 ["حذاء","احذية","احذيه","جزمة","shoes","shoe"],["ملابس","غسيل","clothes","clothing","laundry"],["تنظيف","منظف","cleaning","cleaner","clean"],["ممسحة","ممسحه","mop"],
 ["طاولة","طاوله","table","desk"],["لعبة","لعبه","العاب","toy","toys","game"],
 ["عربة","عربه","stroller","trolley"],["سيارة","سياره","car"],
 ["مرآة","مرايه","mirror"],["رف","رفوف","ستاند","shelf","rack","stand"],["سلة","سله","basket"],
 ["صندوق","علبة","علب","box","container"],["زجاجة","زجاجه","قارورة","مطارة","bottle"],["كوب","اكواب","مج","cup","mug"],
 ["مرطب","فواحة","فواحه","humidifier","diffuser"],["مروحة","مروحه","fan"],["دفاية","مدفاة","heater"],["مكيف","مبرد","cooler"],
 ["ميزان","scale"],["منشفة","منشفه","فوطة","towel"],["بطانية","بطانيه","blanket"],["ستارة","ستاره","curtain"],["سجادة","سجاده","rug","carpet","mat"],
 ["اكسسوارات","اكسسوار","accessories"],["حلاقة","حلاقه","ماكينة","shaver","trimmer","razor"],["لحية","لحيه","ذقن","beard"],["رجالي","رجال","men","mens"],["ادوات","عدة","عده","tools","tool"],["مفك","screwdriver"],["اظافر","مناكير","nail","nails"],
 ["تمارين","رياضة","رياضه","لياقة","fitness","exercise","sport","yoga","gym"],
 ["سماعة","سماعه","سماعات","speaker","headphones","earphones"],["شاحن","charger"],["حامل","holder"],
 ["شاي","tea"],["سكين","سكاكين","knife","knives"],["مضخة","مضخه","pump"],["حوض","مغسلة","sink"],["حمام","bath","bathroom"],
 ["غسالة","غساله","washer"],["ثلاجة","ثلاجه","fridge"],["فرن","oven"],["كنبة","كنبه","صوفا","sofa","couch"],["سرير","bed"],
 ["طفل","اطفال","رضيع","بيبي","baby","kids","child"],["مطبخ","kitchen"],["سفر","travel"],
] as const;
const PREFIXES=["","ال","لل","ل","ب","بال","و","وال","ف","ك"] as const;
/** The title word, or the title word without one leading prefix, equals `norm`. */
const wordIs=(word:string,norm:string)=>PREFIXES.some(p=>word===p+norm);
export function normalizeSearch(value:string){
 return value.normalize("NFKC").toLocaleLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[إأآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/ؤ/g,"و").replace(/ئ/g,"ي").replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
}
/**
 * Fixed names whose last word is also a product word: "القرآن الكريم" and "آيس كريم" must not answer a search for
 * «كريم» (cream). Each is joined into one word, in titles and in the query alike, so searching the full name still works.
 */
const FIXED_PHRASES:readonly [RegExp,string][]=[[/(^| )((ال)?قران) (ال)?كريم(?= |$)/g,"$1$2 قرانكريم"],[/(^| )(ال)?ايس ?كريم(?= |$)/g,"$1ايسكريم"]];
export function searchText(value:string){let out=normalizeSearch(value);for(const [re,to] of FIXED_PHRASES)out=out.replace(re,to);return out;}
function tokens(query:string){return searchText(query).split(" ").filter(Boolean).slice(0,8);}
function distance(a:string,b:string,max=2){
 if(Math.abs(a.length-b.length)>max)return max+1;
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const next=[i];let floor=next[0];for(let j=1;j<=b.length;j++){const v=Math.min(next[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));next[j]=v;floor=Math.min(floor,v);}if(floor>max)return max+1;prev=next;}
 return prev[b.length];
}
function tokenScore(query:string,titleTokens:string[],title:string){
 if(title===query)return 120;
 if(title.startsWith(query))return 90;
 // A word of the title starts with the query (with or without «ال»); never the middle of a word, so «كريم» is not found inside «قرانكريم».
 if(titleTokens.some(w=>w.startsWith(query)||(w.startsWith("ال")&&w.slice(2).startsWith(query))))return 65;
 let best=0;
 for(const word of titleTokens){
  if(word===query)best=Math.max(best,45);
  else if(word.startsWith(query)||query.startsWith(word))best=Math.max(best,27);
  else if(query.length>=4&&distance(query,word,2)<=1)best=Math.max(best,15);
 }
 const aliases=synonymGroups.find(group=>group.some(item=>normalizeSearch(item)===query))??[];
 for(const alias of aliases){const norm=normalizeSearch(alias);if(titleTokens.some(w=>wordIs(w,norm)||(norm.includes(" ")&&title.includes(norm))))best=Math.max(best,20);}
 return best;
}
/** Deterministic lexical intelligence on the *approved public catalog only*.
 * Arabic spelling normalization, synonyms, 1-edit typo tolerance, token ranking.
 * NOT a semantic vector/LLM backend; never manufactures missing products.
 */
export function smartCatalogSearch(query:string,listings:readonly PublicListing[],limit=40){
 if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error("Invalid search limit");
 const qs=tokens(query);
 if(!qs.length)return [...listings].slice(0,limit);
 return listings.map(listing=>{
  const title=searchText(listing.title),ws=title.split(" ");
  const scores=qs.map(q=>tokenScore(q,ws,title));const matched=scores.filter(x=>x>0).length;
  return {listing,score:matched===qs.length?scores.reduce((a,b)=>a+b,0)+35:scores.reduce((a,b)=>a+b,0)/2};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.listing.title.localeCompare(b.listing.title,"ar")).slice(0,limit).map(x=>x.listing);
}
export function suggestEditorialCategories(query:string){
 const qs=tokens(query);
 if(!qs.length)return SEARCH_GROUPS;
 return SEARCH_GROUPS.map(group=>({group,score:qs.reduce((score,q)=>score+group.terms.reduce((best,t)=>{const n=normalizeSearch(t);return Math.max(best,n===q?50:n.startsWith(q)||q.startsWith(n)?25:0);},0),0)}))
 .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.group);
}
