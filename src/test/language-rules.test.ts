import {describe,expect,it} from "vitest";
import {ARABIC_VOICE,BANNED_DIALECT,BANNED_WORDING,SPELLING,feminineAddress,languageFindings} from "../../supabase/functions/_shared/brain/language-rules";
import {counted,NOUNS,westernDigits,DAY_NAMES} from "../../supabase/functions/_shared/arabic";
import {marketDictionary} from "../lib/store/dictionary";
import {BUNDLE_THEMES} from "../../supabase/functions/_shared/brain/bundles";
import {marketLocal} from "../lib/store/market-local";
import {dialectOf} from "../lib/store/assistant-dialect";
import type {MarketCode} from "../lib/store/markets";

const all=["sa","ae","om","eg","iq"] as const;
const why=(text:string)=>languageFindings(text,"sa",{address:true}).map(f=>f.kind+":"+f.hit);

describe("one language rule for all five stores (docs/ARABIC-STYLE.md)",()=>{
 it("catches the sentence that started the rule, in every market",()=>{
  // «بعد» = "also" in the Gulf, "not yet" for most other readers.
  for(const m of all)expect(languageFindings("نوصّل بعد داخل باقي دولنا الخمس",m).some(f=>f.kind==="dialect"&&f.hit==="بعد")).toBe(true);
  expect(why("يمكن يعجبكِ بعد")).toContain("dialect:بعد");
  // «بعد» meaning "after" is ordinary Arabic and stays allowed.
  expect(why("بعد تسجيل الطلب نتصل بك لتأكيده قبل الشحن.")).toEqual([]);
  expect(why("ينتهي العرض بعد 3 أيام")).toEqual(["banned:ينتهي العرض"]); // urgency wording: only the real-end-date line may say it
  expect(languageFindings("ينتهي العرض بعد 3 أيام","sa",{allowRealEndDate:true})).toEqual([]);
 });
 it("bans every dialect word the owner listed, and says what to write instead",()=>{
  const listed:Record<string,string>={"الطلب بس":"بس","يعجبكِ هم":"هم","باجي الأقسام":"باجي","الصفحة مب موجودة":"مب","المنتج ده":"ده","التوصيل جوه مصر":"جوه","الصفحة دي":"دي",
   "عشان نحسّن":"عشان","إيش تحتاجين":"إيش","شلون أدفع":"شلون","بيتچ":"چ","ما گدرنا":"گ","إنتي في مصر":"إنتي","أبغى هدية":"أبغى","أبا أطلب":"أبا","رقم الموبايل حق اللي":"حق","ردّي للرئيسية":"ردّي"};
  for(const [text,word] of Object.entries(listed)){
   const found=languageFindings(text,"ae").filter(f=>f.kind==="dialect");
   expect(found.map(f=>f.hit).join(" "),text).toContain(word);
   expect(found.every(f=>!!f.say),text).toBe(true);
  }
  // The same words inside ordinary Arabic are not flagged: حقوقكِ, دول, هم as "they", بعدها.
  expect(why("حقوقك النظامية محفوظة، ولدينا متاجر في دول أخرى.")).toEqual([]);
  expect(BANNED_DIALECT.length).toBeGreaterThan(40);
 });
 it("enforces the spelling standard: tanween, hamza, ة and ى, punctuation, digits, the general address",()=>{
  const wrong:Record<string,string>={"شكراً لكِ":"اً","الدفع نقدا":"نقدا","انتقلي الى المتجر":"الى","إختاري الكمية":"إختاري","أضيفي للسله":"للسله","يومياتى":"يومياتى",
   "السعر ٢٨ ريالًا":"٢","هل تريدين المساعدة?":"?","اختاري ،ثم أكملي":" ،","انتظري...":"...","جـــديد":"ـ","تسوقي الآن":"تسوقي","واتس اب":"واتس اب"};
  for(const [text,hit] of Object.entries(wrong)){
   const found=languageFindings(text,"sa").filter(f=>f.kind==="spelling");
   expect(found.length,text).toBeGreaterThan(0);
   if(hit)expect(found.map(f=>f.hit).join(" "),text).toContain(hit.trim()||hit);
  }
  expect(feminineAddress("طلبكِ في سلتكِ، وذلك هناك")).toEqual(["طلبكِ","سلتكِ"]);
  expect(feminineAddress("طلبك في سلتك من البلاستيك والسيراميك. اختر وأضف، تخزين وتسخين")).toEqual([]);
  expect(why("يمكنك الدفع نقدًا عند الاستلام، وشكرًا لك.")).toEqual([]);
  expect(feminineAddress("لفّي جهاز الساقين، ثم شدّيه جيدًا")).toEqual(["لفّي","شدّيه"]);
  expect(feminineAddress("لُفّ جهاز الساقين، ثم شدّه. لفي القماش وشدي")).toEqual([]);
  expect(SPELLING.length).toBeGreaterThan(12);
 });
 it("every dictionary string of every market passes, and the brain's set names too",()=>{
  const strings=(v:unknown,out:string[]=[]):string[]=>{if(typeof v==="string")out.push(v);else if(typeof v==="function"){try{out.push(String((v as (...a:unknown[])=>unknown)(3,5)));}catch{/* a function that needs other arguments is read by the CI guard */}}else if(v&&typeof v==="object")Object.values(v).forEach(x=>strings(x,out));return out;};
  const spoken=(m:MarketCode)=>new Set(strings(dialectOf(m).talk));
  for(const m of all){
   const d=marketDictionary(m) as Record<string,unknown>;
   for(const [part,value] of Object.entries(d))for(const text of strings(value)){
    // The helper talks each country's own dialect (owner, 28 Dec 2026; assistant-dialect.ts). It keeps the general address and the banned wording.
    if(part==="support"||spoken(m).has(text)){expect(feminineAddress(text),m+" "+text).toEqual([]);expect(BANNED_WORDING.filter(([re])=>re.test(text)),m+" "+text).toEqual([]);continue;}
    if(/^[a-z0-9-]+$/.test(text))continue; // slugs and picture keys
    const found=languageFindings(text,m,{address:true,allowRealEndDate:part==="shop"&&text.startsWith("ينتهي العرض بعد")});
    expect(found.map(f=>f.why+": "+f.hit),m+" "+part+": "+text).toEqual([]);
   }
  }
  for(const t of BUNDLE_THEMES)expect(why(t.name+". "+t.tagline),t.id).toEqual([]);
 });
 it("writes numbers with their nouns correctly",()=>{
  expect([1,2,3,10,11,14,99,100,101,102,103,110,111,7000].map(n=>counted(n,NOUNS.product))).toEqual(["منتج واحد","منتجان","3 منتجات","10 منتجات","11 منتجًا","14 منتجًا","99 منتجًا","100 منتج","101 منتج","102 منتج","103 منتجات","110 منتجات","111 منتجًا","7,000 منتج"]);
  expect(counted(2,NOUNS.day,true)).toBe("يومين");expect(counted(2,NOUNS.day)).toBe("يومان");expect(counted(14,NOUNS.day)).toBe("14 يومًا");
  expect(westernDigits("٠١٢٣ و۴۵")).toBe("0123 و45");expect(DAY_NAMES[2]).toBe("الثلاثاء");expect(DAY_NAMES).toHaveLength(7);
 });
 it("only local facts differ between markets",()=>{
  expect(new Set(all.map(m=>marketLocal[m].phone))).toEqual(new Set(["الجوال","الموبايل"]));
  expect(marketLocal.eg.phone).toBe("الموبايل");expect(marketLocal.iq.phone).toBe("الموبايل");expect(marketLocal.om.phone).toBe("الجوال");
  expect(all.map(m=>marketLocal[m].timeZone)).toEqual(["Asia/Riyadh","Asia/Dubai","Asia/Muscat","Africa/Cairo","Asia/Baghdad"]);
  const sa=marketDictionary("sa"),eg=marketDictionary("eg");
  expect(eg.chrome.notFoundBody).toBe(sa.chrome.notFoundBody);// The helper's own talk is each country's (28 Dec 2026); the rest of its words are the same.
  const rest=(m:MarketCode)=>Object.fromEntries(Object.entries(marketDictionary(m).assistant).filter(([k])=>!(k in dialectOf(m).talk)).map(([k,v])=>[k,typeof v==="function"?String(v):v]));
  expect(rest("eg")).toEqual(rest("sa"));
  expect(eg.service.shipping).not.toBe(sa.service.shipping); // a fact, not wording
 });
 it("gives every model that writes for shoppers the same rule",()=>{
  expect(ARABIC_VOICE).toMatch(/Modern Standard Arabic/);expect(ARABIC_VOICE).toMatch(/GENERAL form/);expect(ARABIC_VOICE).toMatch(/NEVER the feminine address/);expect(ARABIC_VOICE).toMatch(/Western digits/);
  expect(ARABIC_VOICE).toContain("يمكنك،");expect(languageFindings("يمكنكِ الدفع","sa",{address:true}).map(f=>f.why)).toContain("feminine address");
 });
});

// Session 9 (7 Dec 2026): every kind of mistake found in the titles of the four newer stores is now a rule.
describe("session 9: mistakes found in the newer stores' titles",()=>{
 const kinds=(t:string)=>languageFindings(t,"ae").map(f=>f.why);
 it.each([
  ["بكرة إضاءة للزينة بطول 8 متر للداخل والخارج","singular after 3–10"],
  ["مكنسة 3 في 1 للشفط الجاف والرطب بسعة 10 لتر","singular after 3–10"],
  ["قدر كهربائي مزدوج 450 وات لطهي وجبتين معًا","unit spelling «وات»"],
  ["ترابيزة سفر للأطفال قابلة للطي","«ترابيزة»"],
  ["حقيبتان لغسل الأحذية مع سوستة وخطّاف","«سوستة»"],
  ["طقم تنظيف الأحذية: منظف وفرشاة وفوطة مايكروفايبر","«فوطة»"],
  ["مخدة مساج كهربائية للمنزل","«مخدة»"],
  ["خزانة ملابس بضلفتين من المعدن والقماش","«ضلفة»"],
  ["خزانة أحذية وستاند 3 في 1","«ستاند»"],
  ["سبراي مزيل البقع الجاف","«سبراي»"],
  ["حقيبة زجاجة مياه مغناطيسية للجيم","«الجيم»"],
  ["شازلونج شاطئ قابل للطي","transliterated household word"],
  ["كفر ظهر السرير 180 سم بيج","«كفر» for a cover"],
  ["ساعة ذكية مع ايربودز لاسلكية","another maker's brand name used for a generic product (سماعات لاسلكية)"],
 ])("%s",(text,why)=>{expect(kinds(text)).toContain(why);});
 it("leaves correct wording alone",()=>{
  for(const ok of ["بكرة إضاءة بطول 8 أمتار","حوض سباحة بحجم 2.6 متر","مبرد هواء 20 لترًا","ديسبنسر".replace("ديسبنسر","موزّع عصير 3.5 لتر"),"قدر كهربائي 450 واط","شاشة تتحكمين بها من هاتفكِ","يمكنكِ الطلب لأهلكِ","الكفر عن الذنب","وسادة رقبة","حامل ملابس","بخاخ مزيل البقع"])
   expect(kinds(ok),ok).toEqual([]);
 });
});
