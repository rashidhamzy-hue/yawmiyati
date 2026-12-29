/**
 * What a customer means, in the Arabic words the helper's rules know (28 Dec 2026): Arabic written in Latin letters
 * («wein talabi»), English («where is my order»), and spelling mistakes in the words of an order («التوصييل», «اسرتجاع»).
 * It only helps the rules read; the customer's own words are what the screen shows and what a case keeps. A word it does
 * not know stays as typed, so a product's name is never changed. Pure, no customer-facing words.
 */
const fold1=(t:string)=>t.replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي");
/** English phrases first (longest first), then single words. */
const ENGLISH:readonly [RegExp,string][]=[
 // Second unseen set (28 Dec 2026). What is wanted first, so that «a lunch box that doesn't leak» is not a broken parcel.
 [/\bthat (?:does ?n.?t|do ?n.?t|wo ?n.?t|never) \w+\b|\b(?:fix|repair) (?:a |my )?(?:cracked|broken) \w+/g," "],
[/\b(?:says?|marked|shows?) (?:completed|handed over)\b/g," مسجل انه وصل "],[/\bnever got (?:anything|it)\b|\bnobody at home\b/g," ما استلمت "],[/\bi ordered (?:a |an )?[\w ]{2,24} (?:and|but) (?:i )?(?:got|received) (?:a |an )?\w+/g," وصلني غير اللي طلبته "],
 [/\bif it does ?n.?t fit\b/g," لو ما ناسبني هل اقدر ارجع "],[/\btook \d+\b.{0,30}\b(?:but|page|site|said)\b|\bthe difference back\b/g," اخذ مني زياده "],[/\bhad no (?:charger|screws|cable|remote|manual)\b/g," وصلني ناقص "],
 [/\bhanded (?:over )?to (?:the )?(?:customer|me|recipient)\b/g," مسجل انه وصل "],[/\bi have nothing\b|\bnobody (?:gave|handed)\b/g," ما استلمت "],
 [/\bshould i keep waiting\b|\byou (?:guys )?(?:said|promised) (?:it (?:would|will) (?:come|arrive) )?(?:on |by )?(?:mon|tues|wednes|thurs|fri|satur|sun|to)\w*day\b/g," لسه ما وصل طلبي "],
 [/\b(?:typed|wrote|put|gave|entered)\b.{0,14}\bwrong\b.{0,20}\b(?:number|address|name|phone)\b/g," كتبت الرقم غلط "],
 [/\bmissed (?:a |your |the )?call\b|\bring me back\b|\bcall me (?:back|again)\b/g," ما لحقت ارد "],[/\b(?:nobody|no one|noone) (?:has )?(?:phoned|called|rang|contacted)(?: me)?\b/g," محد اتصل علي "],
 [/\byou (?:guys )?(?:have )?(?:sent|gave) me the\b|\beven though i (?:picked|ordered|chose|asked)\b/g," وصلني غير اللي طلبته "],
 [/\bonly \d+ (?:in|inside|of)\b|\bordered (?:two|three|four|\d+)\b.{0,20}\bgot (?:only )?(?:one|two|\d+)\b|\b(?:is|was)n.?t (?:in )?(?:there|the box|the bag)\b/g," وصلني ناقص "],
 [/\b(?:driver|courier)\b.{0,20}\b(?:took|charged|asked)\b.{0,20}\bmore\b/g," اخذ مني زياده "],[/\bnot what i (?:imagined|expected)\b|\bsend (?:it|this) back\b/g," ارجع طلبي "],
 [/\b(?:worked|was) (?:fine|ok|great|well)\b.{0,40}\b(?:now|then|but)\b.{0,40}\b(?:n.?t|not|stopped|clicks|dead)\b|\bstopped (?:turning on|charging|heating|spinning|working)\b/g," بعد شهر وقف ما يشتغل "],
 [/\bspark(?:ed|ing)\b|\bburn(?:ed|t)\b(?! out)|\bblisters?\b|\bbleeding\b/g," كهربني "],[/\bif i refuse\b|\brefuse the (?:parcel|package|order)\b/g," لو رفضت الاستلام "],[/\bif it breaks\b/g," لو خرب هل عليه ضمان "],
 [/\bnot what (?:i|we) (?:ordered|asked for|bought)\b|\bsent (?:me )?(?:the )?wrong\b/g," وصلني غير اللي طلبته "],[/\b(?:still |been )waiting\b|\b(?:its|it's|it is) (?:been )?(?:day )?\d+ days?\b/g," لسه ما وصل طلبي "],[/\b(?:do ?n'?t|do not|stop) (?:ship|send|deliver)(?:ing)?(?: it| this)?\b|\bordered twice\b|\bchanged my mind\b/g," الغي طلبي "],
 [/\btake (?:it|this|them) back\b/g," ارجع طلبي "],[/\b(?:charged me|overcharged|charged (?:twice|extra|more)|paid (?:extra|too much|more than))\b/g," اخذ مني زياده "],[/\b(?:big )?cracks?\b|\bleak(?:s|ing)?\b|\bsnapped\b|\bdented\b/g," وصلني مكسور "],[/\b(?:bought|purchased)\b.{0,40}\b(?:from (?:you|u)|months? ago|last (?:year|summer|month))\b/g," اشتريت منكم من شهر "],[/\b(?:does ?n[o']?t|wo?n'?t|not) (?:hold(?:ing)?|charge|charging|turn on|start|heat|spin)\b/g," ما يشتغل "],[/\bin(?:side)? (?:the|a) box\b.{0,10}\bnot\b/g," ناقص "],
 [/\b(?:where(?:'?s| is| are)|track|status of|what(?:'?s| is) (?:happening|going on) with)\b.{0,12}\b(?:order|parcel|package|delivery|shipment|stuff)\b/g," وين طلبي "],[/\b(?:order|package|parcel) status\b/g," وين طلبي "],
 [/\b(?:has ?n[o']?t|did ?n[o']?t|have ?n[o']?t|never|not|still no[t]?) (?:yet )?(?:arrived?|come|came|received?|got(?:ten)?|been delivered|get(?: it| my \w+)?)\b(?: yet)?/g," ما وصل "],
 [/\bsays? (?:it (?:was|is) )?delivered\b/g," مسجل انه وصل "],[/\b(?:is |very |so )?late\b|\bdelayed\b|\btaking too long\b/g," متاخر "],[/\b(?:my|the) (?:order|parcel|package)\b/g," طلبي "],
 [/\bmoney back\b|\brefund(?:ed)?\b/g," ارجاع فلوسي "],[/\b(?:send|give) (?:it|this|them) back\b|\breturn(?:ing|ed)?\b/g," ارجع "],[/\bexchange\b/g," استبدال "],[/\bcancel(?:ling|led|ed)?\b/g," الغي "],
 [/\b(?:change|update|edit|correct) (?:my |the )?(?:delivery )?address\b/g," اغير العنوان "],[/\b(?:change|update|edit) (?:my |the )?(?:phone )?number\b/g," اغير الرقم "],[/\b(?:change|edit|modify) (?:my |the )?order\b/g," اعدل الطلب "],
 [/\bwrong (?:item|product|thing|colou?r|size|order)\b/g," وصلني منتج غلط "],[/\b(?:missing|incomplete)\b/g," ناقص "],[/\b(?:broken|damaged|cracked|smashed)\b/g," وصلني مكسور "],[/\b(?:does ?n[o']?t|did ?n[o']?t|not|stopped|won'?t) work(?:ing)?\b/g," ما يشتغل "],
 [/\b(?:free) (?:delivery|shipping)\b/g," توصيل مجاني "],[/\b(?:delivery|shipping) (?:fee|cost|price)s?\b|\bhow much (?:is|for) (?:the )?(?:delivery|shipping)\b/g," كم التوصيل "],[/\b(?:how long|when)\b.{0,24}\b(?:arrive|delivery|deliver|shipping|get here|take)\b/g," متى يوصل "],[/\b(?:delivery|shipping|deliver)\b/g," توصيل "],
 [/\bhow (?:do|can|to) (?:i |you )?(?:order|buy|purchase)\b|\bplace an order\b/g," كيف اطلب "],[/\bpay(?:ment|ing)?\b|\bcash\b/g," الدفع "],[/\b(?:credit |debit |bank )?card\b|\bvisa\b/g," بطاقه "],
 [/\b(?:warranty|guarantee)\b/g," ضمان "],[/\b(?:original|genuine|authentic|fake)\b/g," اصلي "],[/\b(?:discount|coupon|promo code)\b/g," كود خصم "],[/\b(?:offers?|deals?)\b/g," عروض "],
 [/\b(?:human|agent|representative|real person|someone|somebody|customer service|support team)\b/g," موظف "],[/\bcomplain(?:t|ing)?\b/g," شكوى "],[/\b(?:scam(?:mers?)?|fraud|thieves|thief|liars?)\b/g," نصابين "],[/\b(?:useless|terrible|worst|awful|rubbish|garbage|stupid|idiots?)\b/g," زفت "],
 [/\bsparks?\b|\bcaught fire\b|\bon fire\b|\bsmoke\b/g," طلع منه دخان "],[/\belectric(?:al)? shock\b|\bshocked me\b/g," كهربني "],[/\b(?:thanks?|thank you|thx)\b/g," شكرا "],[/\b(?:hello|hi|hey)\b/g," مرحبا "],
 [/\bgift\b|\bpresent\b/g," هديه "],[/\bmy (?:mom|mum|mother)\b/g," لامي "],[/\bmy (?:wife)\b/g," لزوجتي "],[/\bmy (?:husband)\b/g," لزوجي "],[/\bmy (?:dad|father)\b/g," لابي "],[/\bmy (?:son)\b/g," لولدي "],[/\bmy daughter\b/g," لبنتي "],
 [/\b(?:under|below|less than|max(?:imum)?)\b/g," اقل من "],[/\byears? old\b/g," سنوات "],[/\bcheap(?:er|est)?\b/g," ارخص "],[/\bcompare\b|\bdifference between\b/g," قارن بين "],[/\bhow much\b|\bprice\b/g," كم سعر "],
 [/\bvacuum(?: cleaner)?\b/g," مكنسه "],[/\bhair ?dryer\b/g," مجفف شعر "],[/\b(?:hair )?straightener\b/g," مملس شعر "],[/\bblender\b/g," خلاط "],[/\bair ?fryer\b/g," قلايه هوائيه "],[/\bfans?\b/g," مروحه "],[/\bmassager\b/g," جهاز مساج "],[/\bdrill\b/g," مثقاب "],
 [/\bkitchen\b/g," المطبخ "],[/\bcar\b/g," السياره "],[/\btoys?\b/g," لعبه "],[/\biron\b/g," مكواه "],[/\bsteam(?:er)?\b/g," بخار "],[/\bmop\b/g," ممسحه "],[/\bshaver\b|\btrimmer\b/g," ماكينه حلاقه "],[/\blamp\b/g," مصباح "],
 [/\b(?:i )?(?:want|need|looking for|do you have|have you got|show me)\b/g," اريد "],[/\byes\b|\bok(?:ay)?\b|\bsure\b/g," نعم "],[/\bno\b/g," لا "],[/\b(?:for|between)\b/g," "],[/\band\b/g," و "],[/\bmy\b|\bthe\b|\ban?\b|\bi\b|\bis\b|\bit\b|\bto\b|\bplease\b|\bcan\b|\bdo\b|\byou\b|\bof\b|\bme\b|\bhave\b/g," "],
];
/** Arabic in Latin letters, one word at a time: digits stand for letters (2 ء, 3 ع, 5 خ, 6 ط, 7 ح, 8 ق, 9 ص). */
const ARABIZI:readonly [RegExp,string][]=[
 [/^m[ae]?stal[ae]mt?e?sh$/,"ما استلمت"],[/^maktoo?b$|^msagg?[ae]l$/,"مكتوب"],[/^delivered$/,"انه وصل"],[/^shipment$|^sha7na$/,"الشحنه"],[/^tishteghil$|^t[ie]?sht[ae]?gh[ae]?l$|^yisht[ae]?gh[ae]?l$/,"تشتغل"],[/^law$|^lw$/,"لو"],[/^2abl$|^qabl$|^gabl$/,"قبل"],
 [/^arqa+m$|^ar2am$/,"ارقام"],[/^(?:el|al|il)?-?zaba+ye?n$/,"الزباين"],[/^asma2?$/,"اسماء"],[/^twas+lo+n$|^tewas+lo+$/,"توصلون"],[/^b[ae]?da+l$/,"بدل"],[/^talba?$|^6alba?$/,"طلبت"],[/^gal[iy]$|^jan[iy]$/,"جالي"],[/^da$/,"ده"],[/^elly$|^ill?i$|^elli$/,"اللي"],[/^sora$|^soora$/,"الصوره"],
 [/^(?:w[ea]*i?[ei]?n|wayn|fe+n|fein|fain|wen)$/,"وين"],[/^(?:t|6)[ae]?l[ae]?b[iey]*(?:t[iy])?$/,"طلبي"],[/^(?:el|al|il)?-?(?:t|6)[ae]?l[ae]?b(?:ey+a|iya)?$/,"الطلب"],[/^(?:el|al|il)?-?[o]?order[iy]?$/,"طلبي"],
 [/^m[ae]?w[eai]s[ae]?l(?:sh|ni|nish)?$|^mawasal\w*$/,"ما وصل"],[/^w[ei]?[sS][ae]?l(?:ni|t?ni|et|ny)?$|^wasal\w*$/,"وصلني"],[/^y[uoe]?w[ae]?s[ae]?l\w*$|^b?[yt]iws[ae]l\w*$|^yo+s[ae]l\w*$|^hayews\w*$/,"يوصل"],[/^(?:el|al|il)?-?taws[ie]+l$|^to+s[ie]+l$|^tawseel$/,"التوصيل"],
 [/^met+a$|^mat+a$|^emta$|^imta$|^shwa[ck]t$|^shwakit$/,"متى"],[/^ma$|^mish$|^mesh$|^mo$|^mu$|^mub$|^mosh$|^msh$/,"ما"],[/^(?:et|it|t)?[ae]?2?[a']?5+[ae]r\w*$|^(?:et|it|t)a?2?a?kh+[ae]r\w*$|^mt?a?2?a?5er\w*$|^mit?akh+[ae]r$/,"تاخر"],
 [/^a(?:b|p)[iy]$|^ab(?:g|gh|3')a$|^abg[hx]?a$|^aba$|^(?:3|a)ay[ie]z(?:a|ha)?$|^3awe?z(?:a)?$|^aree?d$|^a?r[ie]d$|^bidd?i$/,"اريد"],[/^a?ra?[jg]+[ae]?3\w*$/,"ارجع"],[/^hal$/,"هل"],[/^f[ie]e?h?$/,"في"],[/^e?l$|^al$/,""],[/^bta3[iy]$|^mal[iy]$/,"حقي"],[/^m[ae]?3?n?d[iy]sh$|^m[ae]?3[ae]?ndi+sh$/,"ما عندي"],[/^(?:a|e)?l?-?(?:3|2)?[ae]?l?gh[iy]\w*$|^al8[iy]$|^kans[ei]l$|^2al3[iy]$|^algh[iy]$/,"الغي"],
 [/^m[ae]?ks[ou]+r(?:a)?$/,"مكسور"],[/^5[ae]?rb[a]*n(?:a)?$|^kharb[a]*n(?:a)?$/,"خربان"],[/^na[g2q]?[e]?[sS]$|^na2es$|^na[gq]is$/,"ناقص"],[/^ghal[ae]?t$|^8al[ae]6$|^ghal6an$/,"غلط"],[/^flo+si$|^fulu?si$|^floosy$/,"فلوسي"],
 [/^(?:el|al|il)?-?daf3$|^adfa3$|^dafa3$/,"الدفع"],[/^kaif$|^ke+f$|^kef$|^kif$|^ez+ay$|^iz+ay$|^shlo+n$|^shlon$/,"كيف"],[/^a?6l[ou]b$|^atlob$|^atlub$|^a6lib$/,"اطلب"],[/^b[ie]?ka+m$|^kam$|^cham$|^chm$|^beesh$|^besh$|^sh[ge]ad$/,"كم"],[/^s[ie]?3r(?:h|ha|o)?$|^se3er$/,"سعر"],
 [/^h[ae]?d[ie]?y+[ae]h?$|^hedeya$/,"هديه"],[/^l[ie]?um+[iy]$|^l[ie]?2?om+[iy]$|^lommi$/,"لامي"],[/^l?zoj?ti$|^l[ie]?zawj?ti$|^l[ie]mrati$/,"لزوجتي"],[/^dam+a*n$|^9aman$|^thaman$|^kafala$/,"ضمان"],[/^a9l[iy]$|^asl[iy]$|^2asli$/,"اصلي"],[/^5a?[sS]m$|^kh[ae]?sm$|^takhfeed$/,"خصم"],[/^3or[ou]+[dz]$|^3ur[ou]+[dz9]$/,"عروض"],
 [/^muwazz?[ae]f$|^mowazz?[ae]f$|^muwa9af$/,"موظف"],[/^sha?kwa$/,"شكوى"],[/^mushk[ie]la$|^moshk[ei]la$/,"مشكله"],[/^n[ae]?s+a+b(?:[ie]+n)?$|^7ar+a?mi(?:[yi]a|eya)?$|^harami(?:a|ya)?$/,"نصابين"],[/^m[ae]?knas[ae]h?$/,"مكنسه"],[/^m[ae]rwa7[ae]h?$|^marwaha$/,"مروحه"],[/^5al+a*[6t]$|^khal+a*t$/,"خلاط"],
 [/^s[ae]y+ara$|^3arab(?:i)?y+a$/,"السياره"],[/^ma[6t]ba[5]$|^matbakh$/,"المطبخ"],[/^sh?ukran$|^shokran$|^mashkoor$|^tislam$/,"شكرا"],[/^salam$|^hala$|^mar7aba$|^marhaba$|^ahlan$/,"مرحبا"],[/^3nwa?n[iy]?$|^3enwan[iy]?$|^3inwan[iy]?$/,"العنوان"],[/^a?gh?ay+[ae]r$|^a8ayer$/,"اغير"],[/^ta?[ck]?a?l+[ae]?m$|^akal+[ie]m$/,"اكلم"],
 [/^aywa$|^e+h$|^ee$|^na3am$|^tamam$/,"نعم"],[/^la2?$|^la2a$/,"لا"],[/^rag[ae]?m$|^ra8?2?[ae]?m$/,"رقم"],[/^3ndi$|^3andi$|^indi$/,"عندي"],[/^aqal$|^a2al$|^agal$/,"اقل"],[/^min$|^men$/,"من"],[/^astabd[ie]l$/,"استبدال"],[/^lis+a$|^lsa$|^b3d[ao]?$/,"لسه"],[/^shu$|^sho$|^wesh$|^wsh$|^eh$|^shno$|^shinu$|^aish$|^esh$/,"ايش"],[/^3ndkom$|^3andkom$|^3andko$|^3dkm$/,"عندكم"],
];
// Words of an order and the store, for spelling mistakes only: one letter added, dropped, doubled or two letters swapped,
// or one letter written as another that sounds the same. Never one letter for just any other («تفصيل» is not «توصيل»).
const KNOWN=["توصيل","التوصيل","استرجاع","الاسترجاع","ارجاع","استبدال","الطلب","طلبي","متاخر","تاخر","مكسور","خربان","ناقص","الغاء","الدفع","العنوان","ضمان","الضمان","استلمت","وصلني","فلوسي","موظف","شكوى","هديه","مكنسه","مروحه","خلاط","قلايه","المطبخ","السياره","العروض"].map(fold1);
const SOUNDS:readonly string[]=["ضظ","تطث","سصث","ذدز","هح","كق","اعء"];
const alike=(a:string,b:string)=>SOUNDS.some(s=>s.includes(a)&&s.includes(b));
function oneSlip(w:string,k:string):boolean{
 if(Math.abs(w.length-k.length)>1)return false;
 let i=0;while(i<w.length&&i<k.length&&w[i]===k[i])i++;
 if(w.length===k.length){if(i===w.length)return true;
  return w.slice(i+1)===k.slice(i+1)?alike(w[i]!,k[i]!):w[i]===k[i+1]&&w[i+1]===k[i]&&w.slice(i+2)===k.slice(i+2);}
 return w.length>k.length?w.slice(i+1)===k.slice(i):k.length>=5&&w.slice(i)===k.slice(i+1);
}
/** Real words that are one slip away from a known one. */
const REAL=new Set(["الطلبه","الطبخ","طلبني","ارجع","ضمانه","العنوانه","وصلتني","وصلت","استلم","استلمته","الطالب","الطب","تاخير","السيارات","المطابخ","خلاطه","هديته","توصل","توصلي","اوصلني","الغا","دفع","العرض","طلبتي","طلبين","متاجر","ناقصه","مكسوره","متاخره","خربانه","موظفه","استلمتها","فلوس","مروحتي","تتاخر","يتاخر","الطلبات","الطلبيه","العروضات","طلب","بالطلب","للطلب","والطلب"]);
const slip=(w:string)=>{const f=fold1(w);if(f.length<5||KNOWN.includes(f)||REAL.has(f)||!/^[\u0621-\u064a]+$/.test(f))return w;return KNOWN.find(k=>k.length>=5&&oneSlip(f,k))??w;};
/** The message in the words the rules know. */
export function understood(question:string):string{
 // «التوصييييل»: a letter drawn out three times or more; a doubled one is left to the slips below.
 let q=question.replace(/([\u0621-\u064a])\1{2,}/g,"$1");
 const latin=(q.match(/[a-z]{2,}/gi)??[]).length,arabic=(q.match(/[\u0621-\u064a]{2,}/g)??[]).length;
 if(latin&&latin>=arabic){
  q=" "+q.toLowerCase().replace(/[’`]/g,"'")+" ";
  // A slip in English («wher is my ordr») costs a letter; the commonest are read as meant.
  q=q.replace(/\bwher\b|\bwere is\b/g,m=>m==="wher"?"where":"where is").replace(/\bord(?:r|re|eer|der)\b/g,"order").replace(/\bretrun\b|\bretun\b/g,"return").replace(/\bcancle\b|\bcansel\b(?= my| the)/g,"cancel").replace(/\brecieved?\b/g,"received").replace(/\bdelivary\b|\bdilivery\b/g,"delivery");
  // Franco Arabic is recognised by its own words before English ones («ma» and «la» are not English).
  const words=q.trim().split(/\s+/),franco=words.map(w=>{const bare=w.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g,"");const hit=/[a-z]/.test(bare)?ARABIZI.find(([re])=>re.test(bare)):undefined;return hit?hit[1]:null;});
  const isFranco=words.some(w=>/^(?=.*[a-z])[a-z]*[2356789][a-z0-9]*$/.test(w)&&!/^\d+[a-z]{1,3}$/.test(w))||franco.filter(Boolean).length>=2&&franco.filter(Boolean).length*2>=words.length;
  if(isFranco)q=words.map((w,i)=>franco[i]??w).join(" ");
  for(const [re,ar] of ENGLISH)q=q.replace(re,ar);
  if(/[\u0621-\u064a]/.test(q))q=q.replace(/\s+/g," ").trim();else return question.trim();
 }
 return q.split(/(\s+|[؟?!،,.؛:]+)/).map(w=>/[\u0621-\u064a]/.test(w)?slip(w):w).join("").trim();
}
