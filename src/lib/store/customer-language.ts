/**
 * What a customer means, in the Arabic words the helper's rules know (28 Dec 2026): Arabic written in Latin letters
 * («wein talabi»), English («where is my order»), and spelling mistakes in the words of an order («التوصييل», «اسرتجاع»).
 * It only helps the rules read; the customer's own words are what the screen shows and what a case keeps. A word it does
 * not know stays as typed, so a product's name is never changed. Pure, no customer-facing words.
 */
import {PRODUCT_WORDS,STORE_WORDS} from "./product-words";
const fold1=(t:string)=>t.replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي");
/** English phrases first (longest first), then single words. */
const ENGLISH:readonly [RegExp,string][]=[
 [/\b(?:and )?i can.?t (?:even )?sleep\b|\banything to relax(?: it| them)?\b|\bafter \w+ing all \w+\b/g," "],
 [/\bsupposed to be \d+\b.{0,60}\b(?:only|just) (?:got|received|found|have)?\b|\b(?:only|just) (?:got|received|found) (?:one|two|three|half|\d+)\b/g," وصلني ناقص "],
 [/\bnot what i (?:picked|chose|selected|saw|wanted)\b|\btotally different (?:thing|item|product|one)\b|\b(?:sent|gave) me (?:a |an )?(?:totally |completely )?different\b/g," وصلني غير اللي طلبته "],
 [/\b(?:won.?t|will not|does ?n.?t|did ?n.?t) (?:even )?(?:turn on|switch on|start|charge|power on|light up)\b|\bthen (?:it )?(?:died|stopped)\b/g," وصلني ما يشتغل "],
 [/\bnobody (?:came|rang|knocked|showed up)\b|\bno ?one (?:came|rang|knocked|showed up)\b/g," ما استلمت "],
 [/\b(?:staying over|sleep(?:ing)? over|spare bed|guest bed|extra bed)\b/g," ضيوف يباتون وما عندي سرير "],[/\bcar\b(?=.{0,30}\b(?:won.?t|not|dead)\b)/g," السياره ما دارت "],
 [/\b(?:mosquito(?:e?s)?|bugs? bites?|getting bitten)\b/g," ناموس "],[/\b(?:room|house|bedroom|place) is (?:so |really |very )?(?:freezing|cold|icy)\b|\bi.?m (?:always )?freezing\b/g," الغرفه بارده مدفاه "],
 [/\b(?:neck|shoulders?|back) (?:is|are|feels?) (?:so |really |very )?(?:stiff|tight|tense)\b/g," جهاز مساج الرقبه "],[/\bsomething (?:nice |small |special )?for my\b/g," هديه my "],
 // Second unseen set (28 Dec 2026). What is wanted first, so that «a lunch box that doesn't leak» is not a broken parcel.
 [/\bthat (?:does ?n.?t|do ?n.?t|wo ?n.?t|never) \w+\b|\b(?:fix|repair) (?:a |my )?(?:cracked|broken) \w+/g," "],
[/\b(?:says?|marked|shows?) (?:completed|handed over)\b/g," مسجل انه وصل "],[/\bnever got (?:anything|it)\b|\bnobody at home\b/g," ما استلمت "],[/\bi ordered (?:a |an )?[\w ]{2,24} (?:and|but) (?:i )?(?:got|received) (?:a |an )?\w+/g," وصلني غير اللي طلبته "],
 [/\bi have not ordered yet\b|\bi have ?n.?t ordered(?: yet)?\b/g," قبل ما اطلب "],[/\b(?:if|when) (?:the |my |an? )?(?:item|product|order|it|parcel|something) (?:arrives?|comes?|is|turns up) (?:broken|damaged|faulty|defective|wrong)\b/g," لو وصل المنتج معيب ارجعه "],[/\bcan (?:i|we) (?:return|exchange|send back|give back) (?:a |an |any |the )?(?:broken|damaged|faulty|defective|wrong)?\s?(?:items?|products?|things?|one)\b/g," هل اقدر ارجع المنتج اذا كان معيب "],[/\bif it does ?n.?t fit\b/g," لو ما ناسبني هل اقدر ارجع "],[/\btook \d+\b.{0,30}\b(?:but|page|site|said)\b|\bthe difference back\b/g," اخذ مني زياده "],[/\bhad no (?:charger|screws|cable|remote|manual)\b/g," وصلني ناقص "],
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
 [/\bice (?:maker|machine|cubes?)\b/g," صانعه ثلج "],[/\brice cooker\b/g," طباخ ارز "],[/\bslow cooker\b|\bpressure cooker\b/g," قدر ضغط كهربائي "],[/\b(?:relax|massage|tired|sore) (?:my |the )?(?:feet|foot)\b/g," جهاز مساج القدمين "],[/\b(?:relax|massage) (?:my |the )?(?:neck|shoulders?)\b/g," جهاز مساج الرقبه "],[/\b(?:keep|stay|get) (?:me |us |the room |my room )?warm\b|\bwarm(?:er)? (?:in |for )?(?:the )?winter\b/g," شي يدفيني في الشتا "],
 [/\b(?:how many days|how fast|how soon|how quickly)\b(?:.{0,40}\b(?:arrives?|get|reach|come|deliver\w*)\b)?/g," متى يوصل الطلب "],[/\b(?:have ?n.?t|have not|did ?n.?t|not) (?:yet )?(?:ordered?|bought|buy)(?: anything)?(?: yet)?\b/g," قبل ما اطلب "],[/\bif (?:the |my |an? )?(?:item|product|order|it|parcel|something) (?:arrives?|comes?|is|gets here|turns up) (?:broken|damaged|faulty|defective)\b/g," لو وصل المنتج معيب ارجعه "],[/\breturn (?:a |an )?(?:broken|damaged|faulty|defective) (?:item|product|thing|one)\b/g," لو المنتج معيب ارجعه "],
 [/\bdrill bits?\b/g," ريش مثقاب "],[/\bwith bits\b/g," "],[/\b(?:give|hand|pay) (?:the )?(?:money|cash)\b/g," الدفع "],[/\b(?:courier|driver|delivery (?:guy|man|person))\b/g," المندوب "],[/\b(?:online|upfront|in advance)\b/g," "],
 [/\bneck fan\b/g," مروحه رقبه "],[/\bprayer (?:mat|rug)\b/g," سجاده صلاه "],[/\bquran\b/g," قران "],[/\bwaffle\w*\b/g," وافل "],[/\bmixer\b/g," خلاط عجان "],[/\btoaster\b/g," محمصه خبز "],[/\bheadlights?\b/g," مصابيح السياره "],[/\bscrew ?drivers?\b/g," مفك "],[/\btool ?(?:kit|box|set)\b/g," طقم عده "],[/\bladder\b/g," سلم "],[/\bumbrella\b/g," مظله "],[/\bswimming\b|\bpool\b/g," مسبح "],[/\bwater filter\b/g," فلتر مياه "],[/\bshower head\b|\bshower\b/g," راس دش "],[/\bbed ?sheets?\b/g," مفرش سرير "],[/\bduvet\b|\bquilt\b/g," لحاف "],[/\balarm clock\b/g," منبه "],[/\bpuzzles?\b/g," لعبه تركيب "],[/\bdolls?\b/g," دميه "],[/\bcats?\b/g," القطط "],[/\bdogs?\b/g," كلب "],[/\bplants?\b/g," نبات "],[/\bwireless mouse\b|\bcomputer mouse\b/g," ماوس "],[/\bkeyboard\b/g," لوحه مفاتيح "],[/\bwaterproof\b/g," مقاوم للماء "],[/\bbudget\b/g," ميزانيتي "],
 [/\bvacuum(?: cleaner)?\b/g," مكنسه "],[/\bhair ?dryer\b/g," مجفف شعر "],[/\b(?:hair )?straightener\b/g," مملس شعر "],[/\bblender\b/g," خلاط "],[/\bair ?fryer\b/g," قلايه هوائيه "],[/\bfans?\b/g," مروحه "],[/\bmassager\b/g," جهاز مساج "],[/\bdrill\b/g," مثقاب "],
 [/\bbeard (?:trimmer|shaver|clipper)\b/g," ماكينه حلاقه اللحيه "],[/\bbeard\b/g," اللحيه "],[/\brazor\b/g," ماكينه حلاقه "],[/\bhair (?:clipper|remover|removal)\b/g," ماكينه ازاله الشعر "],[/\bhair\b/g," الشعر "],[/\bbrush(?:es)?\b/g," فرشاه "],[/\bcurl(?:er|ing iron)\b/g," تجعيد الشعر "],[/\bperfumes?\b/g," عطر "],[/\bmake ?up\b/g," مكياج "],
 [/\bcoffee (?:maker|machine)\b|\bespresso\b/g," ماكينه قهوه "],[/\bcoffee\b/g," قهوه "],[/\bkettle\b/g," غلايه "],[/\bjuicer\b/g," عصاره "],[/\b(?:vegetable|veggie|food) (?:chopper|cutter|slicer)\b|\bchopper\b|\bslicer\b|\b(?:chop|cut|slice)(?:ping|ting|s)? (?:the )?(?:vegetables?|veggies|onions?|potato\w*|salad)\b/g," قطاعه خضار "],[/\b(?:meat )?(?:grinder|mincer)\b/g," مفرمه لحوم "],[/\bknife\b|\bknives\b/g," سكاكين "],
 [/\bfridge\b|\brefrigerator\b/g," ثلاجه "],[/\bfreezer\b/g," فريزر "],[/\bwashing machine\b/g," غساله ملابس "],[/\bdish ?washer\b/g," غساله اطباق "],[/\bmicrowave\b/g," ميكروويف "],[/\boven\b/g," فرن "],[/\bstove\b|\bcooker\b/g," موقد "],[/\bgrill\b|\bbbq\b|\bbarbecue\b/g," شوايه "],[/\bpots?\b/g," قدر "],[/\bpans?\b/g," مقلاه "],[/\blunch ?box\b/g," علبه غداء "],[/\bthermos\b/g," ترمس "],
 [/\bair (?:cooler|conditioner)\b|\bcooler\b/g," مكيف "],[/\bheater\b/g," مدفاه "],[/\bhumidifier\b|\bdiffuser\b/g," فواحه "],[/\b(?:something|anything) (?:to|that) cools?\b|\bcool (?:down )?(?:my|the|a) room\b/g," شي يبرد الغرفه "],[/\bmosquito(?:es|s)?\b|\binsects?\b|\bbugs?\b/g," ناموس "],[/\bmice\b|\bmouse trap\b|\brats?\b/g," فيران "],
 [/\bcamping\b/g," تخييم "],[/\btents?\b/g," خيمه "],[/\bflash ?lights?\b|\btorch\b|\bspot ?lights?\b/g," كشاف "],[/\blights?\b/g," اضاءه "],[/\bpower ?bank\b/g," باور بانك "],[/\bcharger\b/g," شاحن "],[/\b(?:ear|head)(?:phones?|buds?|set)\b/g," سماعات "],[/\bspeakers?\b/g," مكبر صوت "],[/\bprojector\b/g," بروجكتر "],[/\bcameras?\b/g," كاميرا "],[/\bdash ?cam\b/g," كاميرا داشكام "],[/\bphone (?:holder|mount|stand)\b/g," حامل هاتف "],[/\b(?:mobile |cell |smart ?)?phones?\b(?! number)/g," هاتف "],[/\blaptop\b/g," لابتوب "],[/\bprinter\b/g," طابعه "],
 [/\btyres?\b|\btires?\b/g," اطارات "],[/\binflator\b|\bair (?:pump|compressor)\b/g," منفاخ اطارات "],[/\bjump ?starter\b/g," جامب تشغيل السياره "],[/\bpillows?\b|\bcushions?\b/g," وساده "],[/\bblankets?\b/g," بطانيه "],[/\bmattress\b/g," مرتبه "],[/\bchairs?\b/g," كرسي "],[/\btables?\b/g," طاوله "],[/\bcurtains?\b/g," ستاره "],[/\bcarpets?\b|\brugs?\b/g," سجاد "],[/\bsofa\b|\bcouch\b/g," الكنب "],[/\bmirrors?\b/g," مراه "],
 [/\bshoes?\b/g," احذيه "],[/\bclothes\b|\bclothing\b/g," ملابس "],[/\borgani[sz]ers?\b|\bstorage\b/g," منظم "],[/\bshel(?:f|ves)\b|\brack\b/g," رف "],[/\bsewing machine\b/g," ماكينه خياطه "],[/\bbags?\b/g," حقيبه "],[/\bwatch(?:es)?\b/g," ساعه "],[/\bbi(?:ke|cycle)s?\b/g," دراجه "],[/\bscooters?\b/g," سكوتر "],[/\bstroller\b/g," عربه اطفال "],[/\bbreast pump\b/g," مضخه حليب "],[/\bscales?\b/g," ميزان "],[/\bsafe\b(?= box)/g," خزنه "],[/\bdoor lock\b|\bsmart lock\b/g," قفل باب ذكي "],
 [/\bclean(?:er|ing|s)?\b/g," تنظيف "],[/\bcook(?:ing)?\b/g," طبخ "],[/\bbathroom\b/g," حمام "],[/\bbedroom\b|\broom\b/g," غرفه "],[/\bhouse\b|\bhome\b/g," للبيت "],[/\bgarden\b/g," حديقه "],[/\btravel(?:l?ing)?\b/g," سفر "],[/\bgym\b|\bexercise\b|\bworkout\b|\bfitness\b/g," تمارين "],[/\bfridays?\b|\b(?:after|before) (?:a (?:long )?)?(?:work|day)\b|\b(?:every|all|long) (?:day|night)\b/g," "],[/\bwinter\b|\bcold weather\b/g," الشتا "],[/\bramadan\b/g," رمضان "],[/\bbirthday\b/g," عيد ميلاد "],
 [/\bbab(?:y|ies)\b|\bnewborn\b/g," رضيع "],[/\b(?:boy|kids?|child(?:ren)?|toddler|son|nephew)\b/g," طفل "],[/\b(?:girl|daughter|niece)\b/g," بنت "],[/\bwife\b/g," لزوجتي "],[/\bhusband\b/g," لزوجي "],[/\b(?:mom|mum|mother)\b/g," لامي "],[/\b(?:dad|father)\b/g," لوالدي "],[/\bsister\b/g," لاختي "],[/\bbrother\b/g," لاخوي "],[/\bmonths? old\b/g," شهور "],[/\b(\d+) ?(?:yo|yrs?|years?)\b/g," عمره $1 سنوات "],
 [/\b(?:in stock|available|still got|sold out|out of stock)\b/g," متوفر "],[/\bopen the (?:box|parcel|package)\b|\bcheck (?:it|the (?:item|product|parcel|package)) before\b/g," افتح الكرتون قبل "],[/\bbefore (?:i )?pay(?:ing)?\b/g," قبل ما ادفع "],[/\bmake \S+ cheaper\b|\bbest price\b|\bextra discount\b/g," كود خصم "],[/\bkitchen\b/g," المطبخ "],[/\bcar\b/g," السياره "],[/\btoys?\b/g," لعبه "],[/\biron\b/g," مكواه "],[/\bsteam(?:er)?\b/g," بخار "],[/\bmop\b/g," ممسحه "],[/\bshaver\b|\btrimmer\b/g," ماكينه حلاقه "],[/\blamp\b/g," مصباح "],
 [/\b(?:i )?(?:want|need|looking for|do you have|have you got|show me)\b/g," اريد "],[/\b(?:cordless|wireless|portable)\b/g," محمول "],[/\belectric\b/g," كهربائي "],[/\bsmall\b|\bmini\b/g," صغير "],[/\byes\b|\bok(?:ay)?\b|\bsure\b/g," نعم "],[/\bno\b/g," لا "],[/\b(?:for|between)\b/g," "],[/\band\b/g," و "],[/\b(?:something|anything|some|any|useful|nice|good|best|really|just|one|that|this|there|with|from|in|on|at|or|but|if|so|what|which|who|how|are|am|was|be|will|would|could|should|does|did|sell|selling|buy|get|got|give|tell|let|help|recommend|suggest|idea|ideas|about|also|too|very|much|many|more|than|rial|riyal|riyals|sar|aed|omr|egp|iqd|dirhams?|pounds?|dinars?|hot|cold|new|item|items|product|products|thing|things|stuff|guys|sir|madam|bro|we|us|our|your|his|her|he|she|they|them|like|use|using|work|works|make|makes|turning|years?|months?|old|live|please|pls)\b/g," "],[/\bmy\b|\bthe\b|\ban?\b|\bi\b|\bis\b|\bit\b|\bto\b|\bplease\b|\bcan\b|\bdo\b|\byou\b|\bof\b|\bme\b|\bhave\b/g," "],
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
 [/^(?:el|al|il)?-?daf3$|^adfa3$|^dafa3$/,"الدفع"],[/^kaif$|^ke+f$|^kef$|^kif$|^ez+ay$|^iz+ay$|^shlo+n$|^shlon$/,"كيف"],[/^a?6l[ou]?b$|^atlob$|^atlub$|^a6lib$/,"اطلب"],[/^b[ie]?ka+m$|^kam$|^cham$|^chm$|^beesh$|^besh$|^sh[ge]ad$/,"كم"],[/^s[ie]?3r(?:h|ha|o)?$|^se3er$/,"سعر"],
 [/^h[ae]?d[ie]?y+[ae]h?$|^hedeya$/,"هديه"],[/^l[ie]?um+[iy]$|^l[ie]?2?om+[iy]$|^lommi$/,"لامي"],[/^l?zoj?ti$|^l[ie]?zawj?ti$|^l[ie]mrati$/,"لزوجتي"],[/^dam+a*n$|^9aman$|^thaman$|^kafala$/,"ضمان"],[/^a9l[iy]$|^asl[iy]$|^2asli$/,"اصلي"],[/^5a?[sS]m$|^kh[ae]?sm$|^takhfeed$/,"خصم"],[/^3or[ou]+[dz]$|^3ur[ou]+[dz9]$/,"عروض"],
 [/^muwazz?[ae]f$|^mowazz?[ae]f$|^muwa9af$/,"موظف"],[/^sha?kwa$/,"شكوى"],[/^mushk[ie]la$|^moshk[ei]la$/,"مشكله"],[/^n[ae]?s+a+b(?:[ie]+n)?$|^7ar+a?mi(?:[yi]a|eya)?$|^harami(?:a|ya)?$/,"نصابين"],[/^m[ae]?knas[ae]h?$/,"مكنسه"],[/^m[ae]rwa7[ae]h?$|^marwaha$/,"مروحه"],[/^5al+a*[6t]$|^khal+a*t$/,"خلاط"],
 [/^s[ae]y+ara$|^3arab(?:i)?y+a$/,"السياره"],[/^ma[6t]ba[5]$|^matbakh$/,"المطبخ"],[/^sh?ukran$|^shokran$|^mashkoor$|^tislam$/,"شكرا"],[/^salam$|^hala$|^mar7aba$|^marhaba$|^ahlan$/,"مرحبا"],[/^3nwa?n[iy]?$|^3enwan[iy]?$|^3inwan[iy]?$/,"العنوان"],[/^a?gh?ay+[ae]r$|^a8ayer$/,"اغير"],[/^ta?[ck]?a?l+[ae]?m$|^akal+[ie]m$/,"اكلم"],
 [/^(?:7ag|7a2|haq|hag|7al|mal|3ashan|lel|lil|ll)$/,"حق"],[/^m[ae]?ja+n[iy]$|^bala+sh$|^b[ae]?bala+sh$/,"مجاني"],[/^jh?a+z$|^jiha+z$|^gh?iha+z$|^geha+z$/,"جهاز"],[/^m[ae]ssa(?:g|j)e?$|^masa+j$/,"مساج"],[/^r[ae]?[g2q][ae]?ba(?:ti)?$/,"الرقبه"],[/^zahr[iy]?$|^thahr[iy]?$|^dahr[iy]?$/,"الظهر"],[/^mawjo+[dn]$|^mowgo+d$|^maw[gj]u+d$|^m[eo]t?wa[f]+[ae]?r$|^mutawa+f[ie]r$/,"متوفر"],[/^[qg2][ae]?l+a+y[ae]h?$/,"قلايه"],[/^haw[ae]2?[iy]*[ae]h?$/,"هوائيه"],[/^b[ie]?ch?am$/,"كم"],[/^l[ie]$/,"ل"],[/^[ou]m+[iy]$/,"لامي"],[/^zoj?ti$|^zawj?ti$/,"لزوجتي"],[/^[ae]?ft[ae][7h]$/,"افتح"],[/^shaw+a+y[ae]h?$/,"شوايه"],[/^k[ae]?hr[aou]?b[ae]*2?[iey]*[ae]?h?$/,"كهربائيه"],[/^d[ae]f+a+y[ae]h?$/,"دفايه"],[/^gh?al+a+y[ae]h?t?$|^3'al+a+y[ae]h?t?$/,"غلايه"],[/^mo?w?y+[ae]h?$|^mayy?[ae]h?$|^mayy?$/,"ماء"],[/^[ou]+da$|^2o+da$|^l[ie]?l?-?[ou]+da$|^gh[ou]r?fa(?:ti)?$|^8orfa$/,"غرفه"],[/^thal+a+j[ae]h?$|^tal+a+[gj][ae]h?$/,"ثلاجه"],[/^gh?as+a+l[ae]h?$/,"غساله"],[/^s[ae]?m+a+3+[ae]h?t?$/,"سماعه"],[/^l[ie]3b[ae]h?$|^lo3ba$/,"لعبه"],[/^[ae]?3mel$|^a3mil$|^asaw+i$/,"اعمل"],[/^aywa$|^e+h$|^ee$|^na3am$|^tamam$/,"نعم"],[/^la2?$|^la2a$/,"لا"],[/^rag[ae]?m$|^ra8?2?[ae]?m$/,"رقم"],[/^3ndi$|^3andi$|^indi$/,"عندي"],[/^aqal$|^a2al$|^agal$/,"اقل"],[/^min$|^men$/,"من"],[/^astabd[ie]l$/,"استبدال"],[/^lis+a$|^lsa$|^b3d[ao]?$/,"لسه"],[/^shu$|^sho$|^wesh$|^wsh$|^eh$|^shno$|^shinu$|^aish$|^esh$/,"ايش"],[/^3ndkom$|^3andkom$|^3andko$|^3dkm$/,"عندكم"],
];
// Words of an order and the store, for spelling mistakes only: one letter added, dropped, doubled or two letters swapped,
// or one letter written as another that sounds the same. Never one letter for just any other («تفصيل» is not «توصيل»).
const KNOWN=[...new Set(["توصيل","التوصيل","استرجاع","الاسترجاع","ارجاع","الارجاع","استبدال","الطلب","طلبي","متاخر","تاخر","مكسور","خربان","ناقص","الغاء","الدفع","العنوان","ضمان","الضمان","استلمت","وصلني","فلوسي","موظف","شكوى","هديه","المطبخ","السياره","العروض"].map(fold1))];
/** What our products are called: a slip in one of them is read as meant («مروحا», «قطاعه خظار», «غسااله»). */
const KINDS=PRODUCT_WORDS.filter(w=>w.length>=4);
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
const REAL=new Set(["هعمل","هتعمل","بيعمل","هامل","مبرد","مبرده","اهديه","واهديه","اهديها","احاديه","مدفيه","يوصلني","توصلني","ارجان","الارجان","انسان","قابل","القابل","طباعه","قماشي","غطاء","الغطاء","مرطبه","دجاج","الدجاج","مطبوخ","المطبوخ","لوحي","اللوحي","عربي","العربي","فراشه","دفء","الدفء","ديناصور","الدفاع","حامله","قالب","مروه","سكان","سكاني","عطل","عطلان","شعري","سفره","السفره","لحمه","بخاري","ساعات","سامعه","ميزه","جواله","هاتفي","مكاتب","مقعده","عربات","علبه","ملبس","مكتبه","سيارته","حقايب","غرفتي","شقتي","لعبت","قهوتي","كاميرات","بطاريات","الطلبه","الطبخ","طلبني","ارجع","ضمانه","العنوانه","وصلتني","وصلت","استلم","استلمته","الطالب","الطب","تاخير","السيارات","المطابخ","خلاطه","هديته","توصل","توصلي","اوصلني","الغا","دفع","العرض","طلبتي","طلبين","متاجر","ناقصه","مكسوره","متاخره","خربانه","موظفه","استلمتها","فلوس","مروحتي","تتاخر","يتاخر","الطلبات","الطلبيه","العروضات","طلب","بالطلب","للطلب","والطلب"]);
/** In a long word one letter for any other («الاسترجاه»). */
const oneOther=(w:string,k:string)=>w.length===k.length&&[...w].filter((c,i)=>c!==k[i]).length===1;
const arabic=(f:string)=>/^[\u0621-\u064a]+$/.test(f),known=new Set([...KNOWN,...KINDS]);
/** One letter written as another that sounds the same, two letters swapped, or a final ا for ه: the only slips allowed in a product's word, which has many real neighbours. */
const soundSlip=(w:string,k:string)=>w.length===k.length&&w!==k&&([...w].every((c,i)=>c===k[i]||alike(c,k[i]!)||i===w.length-1&&"اهي".includes(c)&&"اه".includes(k[i]!))||w.length>=5&&oneSlip(w,k));
/** Everyday words with no letter doubled, for a key that sticks («متتى يووصل الطلبب»). */
const PLAIN=new Set(["متي","من","كم","بكم","بكام","يوصل","يصل","المجاني","مجاني","دبي","للبيت","للغرفه","قوي","قويه","صغير","صغيره","كبير","الغرفه","الشحن","شحن","شكد","لاسكندريه","هوا","هواء","مبرد","مبرده","مكيف","متنقل","متنقله","كهربايي","كهرباييه","كهربايه","للسياره","للمطبخ","عن","في","سعر","السعر"]);
const single=(f:string)=>f.replace(/([\u0621-\u064a])\1+/g,"$1");
/** «مكنسسه», «الشححن»: one letter pressed twice, where the word without it is one the store knows. */
const unstuck=(f:string)=>{const keep=/^(?:وو|[وفب]?لل)/.exec(f)?.[0]??"",s=keep+single(f.slice(keep.length));if(s===f)return null;for(const lead of ["","ال","لل","بال","وال","ل","ب","و"])if(s.startsWith(lead)){const b=s.slice(lead.length);if(known.has(b)||PLAIN.has(b)||PLAIN.has(s))return s;}
 return null;};
/** «ابيمكنسه», «توصيلمجاني»: two words written as one. */
const joined=(f:string)=>{if(f.length<8)return null;const m=/^(ابي|ابغي|اريد|عايز|عاوز|توصيل|التوصيل|شحن|الشحن|كم|بكم)(.{4,})$/u.exec(f);if(!m)return null;const b=m[2]!.replace(/^ال/,"");return known.has(b)||PLAIN.has(b)||known.has(single(b))||PLAIN.has(single(b))?m[1]+" "+single(m[2]!):null;};
/** Slips so common that they are simply listed. */
const LISTED:Readonly<Record<string,string>>={"ميكف":"مكيف","مكيق":"مكيف","هووه":"هواء","هوه":"هواء","خلاظ":"خلاط","توصل":"توصل"};
const slip=(w0:string)=>{
 if(LISTED[fold1(w0)])return LISTED[fold1(w0)]!;
 const f0=fold1(w0),plain=known.has(f0)||REAL.has(f0)?null:arabic(f0)?joined(f0)??unstuck(f0):null;if(plain?.includes(" "))return plain;const w=plain??w0;
 if(/^(?:ال)?كهرب(?:ا|اء|ي|اي|ائ|اءي)+ه+$/u.test(f0))return f0.startsWith("ال")?"الكهربائيه":"كهربائيه";
 const f=fold1(w);if(known.has(f)||REAL.has(f)||!arabic(f))return w;
 const lead=/^(?:وال|بال|لل|ال|ل)(?=.{4,})/.exec(f)?.[0]??"",bare=f.slice(lead.length);if(known.has(bare)||REAL.has(bare))return w;
 if(f.length>=5){const k=KNOWN.find(k=>k.length>=5&&(oneSlip(f,k)||f.length>=7&&oneOther(f,k)));if(k)return k;}
 if(f.length<4)return w;
 const kind=KINDS.find(k=>soundSlip(bare,k));return kind?lead+kind:w;};
// ---- Arabic in Latin letters, any word of the list: its consonants are compared («maknasa», «mat5abakh», «taw9eel»). ----
const LETTERS:readonly [RegExp,string][]=[[/3'|gh|8/g,"غ"],[/kh|7'|5/g,"خ"],[/sh|ch/g,"ش"],[/th/g,"ث"],[/dh|d'|9'/g,"ض"],[/3/g,"ع"],[/7/g,"ح"],[/9/g,"ص"],[/6/g,"ط"],[/[2'aeiouwy]/g,""],[/b|p/g,"ب"],[/t/g,"ت"],[/j|g/g,"ج"],[/h/g,"ه"],[/d/g,"د"],[/r/g,"ر"],[/z/g,"ز"],[/s|c/g,"س"],[/f|v/g,"ف"],[/q/g,"ق"],[/k/g,"ك"],[/l/g,"ل"],[/m/g,"م"],[/n/g,"ن"]];
const SAME:Readonly<Record<string,string>>={ط:"ت",ث:"ت",ص:"س",ح:"ه",ق:"ك",ظ:"د",ض:"د",ذ:"د",غ:"ج"};
const bones=(a:string)=>[...a.replace(/[اويءئؤ]/g,"").replace(/ه$/,"")].map(c=>SAME[c]??c).join("").replace(/(.)\1+/g,"$1");
const byBones=new Map<string,string>();for(const w of [...STORE_WORDS,...PRODUCT_WORDS]){const b=bones(fold1(w));if(b.length>=3&&!byBones.has(b))byBones.set(b,w);}
/** The Arabic word of the list with these consonants, or null. «el», «lel», «bel» before it stay the article. */
function fromLatin(word:string):string|null{
 const m=/^(?:(lel|lil|ll|bel|bil|wel|wil|el|al|il)-?)?(.{4,})$/.exec(word);if(!m)return null;
 const find=(t:string)=>{const b=bones(LETTERS.reduce((x,[re,ar])=>x.replace(re,ar),t.replace(/5kh|kh5|5abakh/g,x=>x==="5abakh"?"bakh":"5")).replace(/ه(?=$)/,""));return b.length>=3?byBones.get(b)??null:null;};
 const lead:Readonly<Record<string,string>>={lel:"لل",lil:"لل",ll:"لل",bel:"بال",bil:"بال",wel:"وال",wil:"وال"},hit=find(m[2]!);
 return hit?(m[1]?lead[m[1]]??"ال":"")+hit:m[1]?find(word):null;
}
/** «حق السفر», «حال البيت», «مال المطبخ»: "for the …" in the Gulf and Iraq; «دتنطفي», «شجيب»: Iraqi joined words. */
const spokenWords=(q:string)=>q.replace(/(^|\s)(?:حق|حال|مال|حگ)\s+(?:ال)([\u0621-\u064a]{3,})/gu,"$1لل$2").replace(/(^|\s)(?:حق|حال|مال)\s+(?!ال)([\u0621-\u064a]{3,})/gu,"$1ل$2")
 .replace(/(^|\s)د([تي][\u0621-\u064a]{4,})/gu,(all,s:string,w:string)=>/^(?:يناصور|توره|يكور|يسك|تكتور|ينار|يجيتال|يزني)/.test(w)?all:s+w).replace(/(^|\s)ش(جيب|سوي|تنصح[\u0621-\u064a]*|عندكم|عدكم)(?=\s|$)/gu,(_,s:string,w:string)=>s+"شنو "+(/^(?:جيب|سوي)$/.test(w)?"ا":"")+w);
/** Words that make a Latin sentence English, not Arabic in Latin letters. */
const ENGLISH_WORD=/^(?:the|is|are|my|a|an|for|do|does|you|your|how|what|where|when|which|can|i|it|to|much|need|want|have|has|or|and|of|if|looking|show|me|we|with|this|that|not|no|yes|order|cancel|return|delivery|price|gift|please|hello|hi|thanks|best|good|cheap|buy|portable|electric|kitchen|car|fan|vacuum|toys?|machine)$/i;
/** One Latin message, word by word: Franco Arabic is recognised by its own words before English ones («ma» and «la» are not English). */
function readLatin(q:string){
 const words=q.trim().split(/[\s?!.,]+/).filter(Boolean),franco=words.map(w=>{const bare=w.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g,"");if(!/[a-z]/.test(bare))return null;const hit=ARABIZI.find(([re])=>re.test(bare));return hit?hit[1]:null;});
 const isFranco=words.some(w=>/^(?=.*[a-z])[a-z]*[2356789][a-z0-9]*$/.test(w)&&!/^\d+[a-z]{1,3}$/.test(w))||franco.filter(Boolean).length>=2&&franco.filter(Boolean).length*2>=words.length
  ||!words.some(w=>ENGLISH_WORD.test(w))&&words.some((w,i)=>!!franco[i]||w.length>=5&&fromLatin(w)!==null);
 return {words,franco,isFranco};
}
/** Whether a message is English, Arabic in Latin letters, Arabic (null), or too short to say («ok», «air fryer», a number). */
export function latinKind(question:string):"english"|"franco"|"unclear"|null{
 const latin=(question.match(/[a-z]{2,}/gi)??[]).length,arabic=(question.match(/[\u0621-\u064a]{2,}/g)??[]).length;
 if(!latin||latin<arabic)return arabic?null:"unclear";
 const {words,isFranco}=readLatin(question.toLowerCase().replace(/[’`]/g,"'"));
 if(isFranco)return "franco";
 return words.some(w=>/^(?:the|is|are|my|a|an|for|do|does|you|your|how|what|where|when|which|can|i|i'm|it|to|much|need|want|have|has|or|of|if|looking|show|me|with|this|that|cheap|under|gift|broken|cancel|refund|delivery|help|please|hello|hi)$/.test(w))||words.length>=3?"english":"unclear";
}
/** The message in the words the rules know. */
export function understood(question:string):string{
 // «التوصييييل»: a letter drawn out three times or more; a doubled one is left to the slips below.
 let q=question.replace(/([\u0621-\u064a])\1{2,}/g,"$1").replace(/([\u0621-\u064a])اا(?=[\u0621-\u064a])/g,"$1ا");
 const latin=(q.match(/[a-z]{2,}/gi)??[]).length,arabic=(q.match(/[\u0621-\u064a]{2,}/g)??[]).length;
 if(latin&&latin>=arabic){
  q=" "+q.toLowerCase().replace(/[’`]/g,"'")+" ";
  // A slip in English («wher is my ordr») costs a letter; the commonest are read as meant.
  q=q.replace(/\bwher\b|\bwere is\b/g,m=>m==="wher"?"where":"where is").replace(/\bord(?:r|re|eer|der)\b/g,"order").replace(/\bretrun\b|\bretun\b/g,"return").replace(/\bcancle\b|\bcansel\b(?= my| the)/g,"cancel").replace(/\brecieved?\b/g,"received").replace(/\bdelivary\b|\bdilivery\b/g,"delivery");
  q=q.replace(/\b(?:[ae]?3m[ei]?l|asaw+i|a3melo?) (?:el ?|al ?)?(?:order|talab)\b/g,"a6lb");
  const {words,franco,isFranco}=readLatin(q);
  if(isFranco)q=words.map((w,i)=>franco[i]??fromLatin(w.replace(/[?!.,]+$/g,""))??w).join(" ");
  for(const [re,ar] of ENGLISH)q=q.replace(re,ar);
  // «cordless vacuum»: in Arabic the thing comes first.
  q=q.replace(/(\s)(محمول|كهربائي|صغير)\s+((?:(?:محمول|كهربائي|صغير)\s+)*)([\u0621-\u064a]{3,})/gu,"$1$4 $3$2");
  if(/[\u0621-\u064a]/.test(q))q=q.replace(/\s+/g," ").trim();else return question.trim();
 }
 return spokenWords(q).split(/(\s+|[؟?!،,.؛:]+)/).map(w=>/[\u0621-\u064a]/.test(w)?slip(w):w).join("").trim();
}
