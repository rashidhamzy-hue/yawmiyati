import type {PublicListing} from "./public-catalog";
export type SearchCategory="kids"|"home"|"kitchen"|"beauty"|"wellness"|"organize"|"cleaning"|"appliances"|"grooming"|"tools"|"car";
export const SEARCH_GROUPS=[
 {slug:"kids",title:"الأطفال والرضّع",terms:["اطفال","طفل","رضع","رضيع","مولود","بيبي","العاب","حضانة","kids","baby","toys"]},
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
 ["بشرة","بشره","skin","skincare"],["سيروم","serum"],["عناية","عنايه","care"],
 ["كريم","cream","lotion","لوشن"],
 ["منظم","منظمات","organizer","organiser"],["تنظيم","ترتيب"],["تخزين","storage"],
 ["حقيبة","حقيبه","شنطة","شنطه","bag","bags"],
 ["بيت","منزل","ديكور","home","decor"],
 ["هدية","هديه","هدايا","gift","gifts"],
 ["عطر","عطور","بارفيوم","perfume","fragrance"],
 ["كرسي","كراسي","مقعد","chair","chairs","seat"],
 ["شامبو","shampoo"],["بلسم","conditioner"],["زيت","oil"],
 ["مكنسة","مكنسه","مكانس","vacuum"],
 ["خلاط","خلاطات","blender"],["خفاق","خفاقة","خفاقه","mixer","whisk"],["عصارة","عصاره","juicer"],["مطحنة","مطحنه","grinder"],
 ["محضرة","قطاعة","قطّاعة","مقطع","chopper","slicer","cutter"],
 ["قلاية","قلايه","fryer"],["مقلاة","مقلاه","pan"],["غلاية","غلايه","kettle"],["قدر","طنجرة","pot","cookware"],
 ["كاميرا","camera"],["ساعة","ساعه","watch","clock"],
 ["مساج","تدليك","مدلك","massage","massager"],
 ["شعر","hair"],["مجفف","سشوار","dryer","hairdryer"],["مكواة","مكواه","كواية","iron"],["بخار","steam","steamer"],
 ["فرشاة","فرشاه","فرشايه","brush"],["مشط","comb"],
 ["وسادة","وساده","مخدة","مخده","pillow","cushion"],
 ["خزانة","خزانه","دولاب","cabinet","wardrobe","closet"],
 // A lamp and "has lights" are two things (13 Dec 2026: «مصباح» answered a children's bike «بإضاءة وموسيقى» in the Iraq store).
 ["مصباح","مصابيح","لمبة","اباجورة","ابجورة","lamp","lamps"],["اضاءة","اضاءه","انارة","light","lights","lighting"],["ليد","led"],
 ["دراجة","دراجه","سيكل","bike","bicycle"],["سكوتر","scooter"],
 ["حذاء","احذية","احذيه","جزمة","shoes","shoe"],["ملابس","غسيل","clothes","clothing","laundry"],["تنظيف","منظف","cleaning","cleaner","clean"],["ممسحة","ممسحه","mop"],
 ["طاولة","طاوله","table","desk"],["لعبة","لعبه","لعب","العاب","toy","toys","game"],
 ["عربة","عربه","stroller","trolley"],["سيارة","سياره","car"],
 ["مرآة","مراه","مرايه","مرايا","mirror"],["رف","رفوف","ستاند","shelf","rack","stand"],["سلة","سله","basket"],
 ["صندوق","علبة","علب","box","container"],["زجاجة","زجاجه","قارورة","مطارة","bottle"],["كوب","اكواب","مج","cup","mug"],
 ["مرطب","فواحة","فواحه","humidifier","diffuser"],["مروحة","مروحه","fan"],["دفاية","دفايه","مدفاة","مدفاه","مدفأة","heater"],["مكيف","مبرد","cooler"],
 ["ميزان","scale"],["منشفة","منشفه","مناشف","فوطة","towel","towels"],["بطانية","بطانيه","blanket"],["ستارة","ستاره","curtain"],["سجادة","سجاده","rug","carpet","mat"],
 ["اكسسوارات","اكسسوار","accessories"],["حلاقة","حلاقه","ماكينة","shaver","trimmer","razor"],["لحية","لحيه","ذقن","beard"],["رجالي","رجال","men","mens"],["ادوات","عدة","عده","tools","tool"],["مفك","screwdriver"],["اظافر","مناكير","nail","nails"],
 ["تمارين","رياضة","رياضه","لياقة","fitness","exercise","sport","yoga","gym"],
 ["سماعة","سماعه","سماعات","سبيكر","مكبر","speaker","headphones","earphones"],["شاحن","charger"],["حامل","holder"],
 ["شاي","tea"],["سكين","سكاكين","knife","knives"],["مضخة","مضخه","pump"],["حوض","مغسلة","sink"],["حمام","bath","bathroom"],
 ["غسالة","غساله","washer"],["ثلاجة","ثلاجه","fridge"],["فرن","oven"],["كنبة","كنبه","صوفا","sofa","couch"],["سرير","bed"],
 ["طفل","اطفال","رضيع","بيبي","baby","kids","child"],["مطبخ","kitchen"],["سفر","travel"],
 // Added 13 Dec 2026 from the UAE, Oman, Egypt and Iraq titles (search-relevance-markets.test.ts).
 ["خضار","خضروات","خضره","vegetable","vegetables","veggies"],["بيتزا","pizza"],["اسبريسو","espresso"],["حفاضات","حفاض","حفاضه","diaper","diapers","nappy"],
 ["ثلج","ice"],["ايسكريم","icecream","gelato"],["قران","مصحف","quran","koran"],["ارز","رز","rice"],["طبخ","طهي","طباخ","cooking","cooker"],
 ["شواية","شوايه","شواء","grill","bbq","barbecue"],["موقد","بوتاجاز","stove","cooktop"],["عصير","juice"],["مسدس","gun"],["مفرمة","مفرمه","mincer"],
 ["خبازة","خبازه","خبز","bread","baker"],["سلطة","سلطه","salad"],["لحم","لحوم","meat"],["مبخرة","مبخره","بخور","incense"],["غاز","gas"],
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
const FIXED_PHRASES:readonly [RegExp,string][]=[[/(^| )((ال)?قران) (ال)?كريم(?= |$)/g,"$1$2 قرانكريم"],[/(^| )(ال)?ايس ?كريم(?= |$)/g,"$1ايسكريم"],
 // The English name too: «ice cream» is neither ice (ثلج) nor a cream (كريم).
 [/(^| )ice ?cream(?= |$)/g,"$1icecream"]];
export function searchText(value:string){let out=normalizeSearch(value);for(const [re,to] of FIXED_PHRASES)out=out.replace(re,to);return out;}
function tokens(query:string){return searchText(query).split(" ").filter(Boolean).slice(0,8);}
const stripPrefix=(word:string)=>{for(const p of ["وال","بال","لل","ال"])if(word.startsWith(p)&&word.length-p.length>=3)return word.slice(p.length);return word;};
const aliasIndex=new Map<string,readonly string[]>();
for(const group of synonymGroups){const norms=group.map(item=>normalizeSearch(item));for(const n of norms)if(!aliasIndex.has(n))aliasIndex.set(n,norms.filter(x=>x!==n));}
/** Words that mean the same only when the other one is the product's own name (the first word of its title). */
const HEAD_SYNONYMS=[[["مصباح","مصابيح","لمبة","اباجورة","ابجورة","lamp","lamps"],["اضاءة","انارة"]],[["اضاءة","انارة","light","lights","lighting"],["مصباح","لمبة","اباجورة"]]] as const;
const headAliasIndex=new Map<string,readonly string[]>();
for(const [from,to] of HEAD_SYNONYMS)for(const f of from)headAliasIndex.set(normalizeSearch(f),to.map(t=>normalizeSearch(t)));
const groupTerms=new Map<string,ReadonlySet<string>>(SEARCH_GROUPS.map(g=>[g.slug,new Set(g.terms.map(t=>normalizeSearch(t)))]));
/** How one word of the query matches a title. The order is the ranking rule: the title's own words first
 * (the product's head word above the rest), then words that mean the same, then nothing. */
const ENDINGS:ReadonlySet<string>=new Set(["ه","ات","ين","ون","ان","ي","يه","تين","تان","s","es"]);
const TITLE_WORD=70,TITLE_START=55,TITLE_STEM=45,SAME_MEANING=40,SAME_MEANING_START=32,SECTION=14,TYPO=10,HEAD=20;
function titleScore(raw:string,words:readonly string[]){
 const q=stripPrefix(raw);let best=0;
 words.forEach((w,i)=>{
  const word=stripPrefix(w),head=i===0?HEAD:0;let s=0;
  if(word===q||w===raw)s=TITLE_WORD;
  // A word of the title starts with the query («خلاط» finds «خلاطات»); never the middle of a word, so «كريم» is not found inside «قرانكريم».
  else if(q.length>=2&&word.startsWith(q))s=TITLE_START;
  // The query is the title's word with an ending («خلاطات» finds «خلاط»); never a short word («لابتوب» is not «لا»),
  // and only a real ending (13 Dec 2026: «بيتزا» answered a coffee pot «في البيت», بيت + زا).
  else if(word.length>=3&&q.startsWith(word)&&ENDINGS.has(q.slice(word.length)))s=TITLE_STEM;
  // The word with one joined letter in front («وميزان», «بحزام», «للابتوب»): the exact word only.
  else if(wordIs(w,q)||wordIs(w,raw))s=TITLE_WORD-10;
  if(s)best=Math.max(best,s+head);
 });
 if(best)return best;
 for(const alias of aliasIndex.get(q)??aliasIndex.get(raw)??[])words.forEach((w,i)=>{
  const word=stripPrefix(w),head=i===0?HEAD/2:0;
  if(word===alias||wordIs(w,alias))best=Math.max(best,SAME_MEANING+head);
  else if(alias.length>=3&&word.startsWith(alias))best=Math.max(best,SAME_MEANING_START+head);
 });
 // A lamp is also sold as «إضاءة ليلية…»: the other word counts only as the title's first word, where it names the product.
 if(!best){const first=stripPrefix(words[0]??"");for(const alias of headAliasIndex.get(q)??headAliasIndex.get(raw)??[])if(first===alias)best=SAME_MEANING_START+HEAD/2;}
 return best;
}
/**
 * The query word names the product's section (or means the same as a word that does): «اطفال» answers the kids section's
 * products whose titles do not say it. Only a word that names the SECTION does this. A word that names a product kept in
 * a section (قهوة, كوب, عطر, سيروم, مكواة, مروحة) is answered by titles only: 13 Dec 2026, in the smaller stores «قهوة»
 * answered an ice maker and a food warmer, and «عطر», which the store does not sell, answered a knee massager.
 * The wider word lists (SEARCH_GROUPS) still suggest the section's chip on the search page.
 */
const SECTION_NAMES:Readonly<Record<string,readonly string[]>>={
 kids:["اطفال","طفل","رضع","رضيع","مولود","بيبي","kids","baby"],home:["منزل","بيت","ديكور","home","decor"],kitchen:["مطبخ","kitchen"],
 beauty:["جمال","عنايه","تجميل","beauty","skincare"],wellness:["راحه","رفاهيه","استرخاء","wellness","relax"],organize:["تنظيم","ترتيب","تخزين","organize","storage"],
 cleaning:["تنظيف","غسيل","cleaning","clean","laundry"],appliances:["اجهزه","appliances"],grooming:["رجالي","رجال","grooming","men"],tools:["ادوات","عده","tools"],car:["سياره","سيارات","car","auto"],
};
const sectionNames=new Map<string,ReadonlySet<string>>(Object.entries(SECTION_NAMES).map(([slug,terms])=>[slug,new Set(terms.map(t=>normalizeSearch(t)))]));
function sectionScore(raw:string,categories:readonly string[]|undefined){
 const q=stripPrefix(raw),all=[q,raw];
 return (categories??[]).some(c=>{const terms=sectionNames.get(c);return !!terms&&all.some(x=>terms.has(x));})?SECTION:0;
}
/** One wrong or swapped letter in a word of six letters or more, same length, same first letter. Used only when nothing else answers. */
function typoScore(raw:string,words:readonly string[]){
 const q=stripPrefix(raw);if(q.length<6)return 0;
 return words.some(w=>{const word=stripPrefix(w);if(word.length!==q.length||word[0]!==q[0])return false;
  const diff:number[]=[];for(let i=0;i<q.length&&diff.length<3;i++)if(q[i]!==word[i])diff.push(i);
  return diff.length===1||(diff.length===2&&diff[1]===diff[0]+1&&q[diff[0]]===word[diff[1]]&&q[diff[1]]===word[diff[0]]);})?TYPO:0;
}
/** Deterministic lexical search on the *approved public catalog only*.
 * Ranking (10 Dec 2026, measured by src/test/search-relevance.test.ts): a product whose title holds every word of
 * the query comes first (its head word above the rest), then words that mean the same, then the product's section;
 * section-only answers are added only when the titles give fewer than six, and only for a word that names the section
 * itself (13 Dec 2026, measured on the UAE, Oman, Egypt and Iraq titles: search-relevance-markets.test.ts). A query of
 * several words may be answered by products holding at least half of them in the title when no title holds them all. A one-letter typo is forgiven
 * only when nothing else answers. Never a semantic/LLM backend; never manufactures missing products.
 */
// A title is folded and split into words once per product, not once per search (25 Dec 2026: at 3,200 products every
// keystroke folded every title again, 46 to 56 ms a word on a desktop core). Kept by the product row itself, so a new
// catalogue read starts clean and nothing outlives its rows; the words are the very same the search computed before.
const titleIndex=new WeakMap<PublicListing,{raw:string;title:string;words:string[]}>();
function indexedTitle(listing:PublicListing){
 let hit=titleIndex.get(listing);
 if(!hit||hit.raw!==listing.title){const title=searchText(listing.title);hit={raw:listing.title,title,words:title.split(" ")};titleIndex.set(listing,hit);}
 return hit;
}
export function smartCatalogSearch(query:string,listings:readonly PublicListing[],limit=40){
 if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error("Invalid search limit");
 const qs=tokens(query);
 if(!qs.length)return [...listings].slice(0,limit);
 const phrase=qs.join(" ");
 const rows=listings.map(listing=>{
  const {title,words}=indexedTitle(listing);
  const inTitle=qs.map(q=>titleScore(q,words));
  const inSection=qs.map((q,i)=>inTitle[i]?0:sectionScore(q,listing.approved_category_slugs));
  return {listing,title,words,inTitle,inSection,titled:inTitle.filter(Boolean).length,covered:qs.filter((_,i)=>inTitle[i]||inSection[i]).length};
 });
 const sum=(xs:readonly number[])=>xs.reduce((a,b)=>a+b,0);
 const byScore=(a:{score:number;listing:PublicListing},b:{score:number;listing:PublicListing})=>b.score-a.score||Number(a.listing.rank??1e9)-Number(b.listing.rank??1e9)||a.listing.title.localeCompare(b.listing.title,"ar");
 // 1. Every word answered, at least one of them by the title.
 const full=rows.filter(r=>r.covered===qs.length&&r.titled>0).map(r=>({listing:r.listing,score:1000+sum(r.inTitle)+sum(r.inSection)+(r.title===phrase?200:r.title.startsWith(phrase)?60:r.title.includes(phrase)?30:0)})).sort(byScore);
 const out:PublicListing[]=[],seen=new Set<string>();
 const add=(xs:readonly {listing:PublicListing}[])=>{for(const x of xs)if(!seen.has(x.listing.listing_id)){seen.add(x.listing.listing_id);out.push(x.listing);}};
 // 2. Several words and no title holds them all: the products above (a word answered by their section) and the products
 //    whose title holds at least half of the words are ranked together, by how much of the query their title says.
 if(qs.length>1&&!rows.some(r=>r.titled===qs.length))add(rows.filter(r=>(r.covered===qs.length&&r.titled>0)||r.titled*2>=qs.length).map(r=>({listing:r.listing,score:r.titled*100+sum(r.inTitle)+sum(r.inSection)})).sort(byScore));
 else add(full);
 // 3. The section, when the titles gave little.
 if(out.length<6)add(rows.filter(r=>r.covered===qs.length&&r.titled===0).map(r=>({listing:r.listing,score:sum(r.inSection)})).sort(byScore));
 // 4. A typo, when nothing answered.
 if(!out.length)add(rows.map(r=>({listing:r.listing,typo:qs.map((q,i)=>r.inTitle[i]||typoScore(q,r.words))})).filter(r=>r.typo.every(Boolean)).map(r=>({listing:r.listing,score:sum(r.typo)})).sort(byScore));
 return out.slice(0,limit);
}
export function suggestEditorialCategories(query:string){
 const qs=tokens(query);
 if(!qs.length)return SEARCH_GROUPS;
 return SEARCH_GROUPS.map(group=>({group,score:qs.reduce((score,q)=>score+group.terms.reduce((best,t)=>{const n=normalizeSearch(t);return Math.max(best,n===q?50:n.startsWith(q)||q.startsWith(n)?25:0);},0),0)}))
 .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.group);
}
