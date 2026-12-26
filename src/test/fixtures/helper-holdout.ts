/**
 * The shopping helper's HELD-OUT question set (26 Dec 2026): 12 questions per store that the helper was never tuned
 * on. Same format and scoring as the tuned sets (see helper-questions.ts); every expectation was written from that
 * store's titles of 26 Dec 2026 and common sense only, never from what the helper answers.
 *
 * Per store: 4 needs in the shopper's words, 3 named products (one the store does not sell), 2 gifts, 1 message with
 * two questions, 1 follow-up, 1 store fact. Patterns are in the folded spelling (أ/إ/آ → ا, ة → ه, ى → ي, ئ → ي, ؤ → و).
 */
import type {HelperCase} from "./helper-questions";
export const HOLDOUT:Record<"sa"|"ae"|"om"|"eg"|"iq",HelperCase[]>={
 sa:[
  {q:"ريحة البيت كتمه ابي شي يعطره ويخلي ريحته حلوه",expect:"products",good:"^فواحه|^مبخره (مكعبه|كهرباييه متنقله)",bad:"سياره|فلاتر دش|حامل ملابس|مروحه|شفاط",note:"need: a nice smell at home; diffusers and incense burners, not the car freshener or the shower filters"},
  {q:"الغسيل ياخذ يومين لين ينشف بالشقه، وين انشره؟",expect:"products",good:"منشر|حبل غسيل|مجفف ملابس",bad:"مجفف (شعر|احذيه|فواكه)|غساله|مكواه|استشوار",note:"need: drying laundry in a flat; drying racks, clothes lines, clothes dryers"},
  {q:"دوامي طويل وابي اكلي يبقى حار لين وقت الغدا",expect:"products",good:"علبه غداء|حافظه طعام|ترمس",bad:"حافظه (لوحه|حاسوب|الاعشاب|ماء)|مقلاه|(^| )قدر |ثلاجه|مذوب",note:"need: warm lunch at work; electric lunch boxes and food flasks, not a keyboard case"},
  {q:"ولدي بدا يحبي واخاف يطيح من الدرج او يضرب راسه",expect:"products",good:"بوابه حاجز|حمايه راس الطفل",bad:"لعبه|سياره|دراجه|سكوتر|كرسي طعام|مضخه حليب",note:"need: baby safety; the stair gate and the head-protection cushion, not toys"},
  {q:"عندكم خلاط يدوي؟",expect:"products",good:"خلاط يدوي|هاند بلندر",bad:"مضرب (صاعق|ناموس)|لعبه المضرب|خلاط (اسمنت|دهان)",note:"named product: hand blenders"},
  {q:"ابي ميزان مطبخ للمقادير",expect:"products",good:"ميزان (مطبخ|قهوه)",bad:"ميزان (ليزر|جسم)|مقلاه",note:"named product: kitchen scale; not the laser level or the body scale"},
  {q:"عندكم بلايستيشن 5؟",expect:"nothing",note:"named product the store does not sell (no consoles): say so, no card"},
  {q:"ابي هديه لابوي، عمره فوق الستين",expect:"products",good:"تدليك|مساج|قران|اذان|مبخره|ترمس|حافظه ماء|كشاف|ميزان جسم|ماكينه حلاقه|سجاده صلاه|منظار",bad:"لعبه|للاطفال|اطفال|مكياج|رموش|احمر شفاه|مضخه حليب|فرد الشعر",note:"gift for an elderly father: comfort, prayer and coffee things, never toys or make-up"},
  {q:"هديه لاخوي الصغير عمره 12 سنه وما ابي تتعدى 180 ريال",expect:"products",good:"لعبه|سياره (تحكم|سباق|روبوت)|طايره نفاثه|قارب سباق|كره (سله|قدم)|طاوله كره قدم|ووكي توكي|سحليه|كيس ملاكمه|مايك مع سبيكر|سكوتر|كره سحريه|مجموعه بناء|عصي مضييه",bad:"حوض استحمام|كرسي طعام|سلم تدريب|مضخه حليب|حماله اطفال|عربه اطفال|مقعد سياره|فرشاه اسنان|(^| )قدر |مقلاه|مكياج|بصمه يد",maxPrice:180,note:"gift for a 12-year-old boy with a budget: games and remote-control toys, not baby gear"},
  {q:"ابي شوايه تنفع للكشته، وهل الدفع يكون عند الاستلام؟",expect:"products",good:"^شوايه",bad:"قلايه|اريكه|فشار|لوح بيتزا",facts:["payment"],note:"a product and the payment question in one message: grills plus the payment sentence"},
  {q:"لا ابيها للسياره مو للبيت",before:["ابي مروحه"],expect:"products",good:"مروحه سياره|مروحه.*للسياره",bad:"مروحه (سقف|برجيه|عموديه|مكتب|هولوغرام)|مكيف صحراوي|مبرد هواء",note:"follow-up that narrows the earlier request: a fan for the car"},
  {q:"كم يوم ياخذ الشحن لين يوصل ابها؟",expect:"facts",facts:["delivery"],note:"store fact: delivery time, asked with a city name"},
 ],
 ae:[
  {q:"الحر وايد والمكيف ما يكفي الغرفة، شو عندكم يبردها؟",expect:"products",good:"مبرد هواء|مكيف هواء صحراوي|مروحه سقف",bad:"عاكس هواء|وساده مقعد|مظله شمس|ثلاجه|منفاخ|صانعه ثلج|ستاير",note:"need: cooling a room; air coolers and the ceiling fan, not the car seat cushion or the fridge"},
  {q:"طلع لي شيب وايد في شعري وابا اغطيه",expect:"products",good:"صبغه",bad:"فرد الشعر|تصفيف الشعر|قلم تحديد اللحيه|فرشاه الاستحمام|كريم اساس",note:"need: covering grey hair; hair dyes"},
  {q:"ابا اضاءة حلوة تغير جو الغرفة بالليل",expect:"products",good:"مصباح الغروب|بروجكتور النجوم|بكره اضاءه|مصباح فيجازر",bad:"شاشه ايموجي|مراه كاميرا|كشاف تخييم|مروحه سقف|طقم تصوير",note:"need: mood lighting at home; lamps and light strips, not the car LED screen"},
  {q:"العيال يبون يسبحون في الحوش، شو عندكم حقهم؟",expect:"products",good:"حوض سباحه",bad:"غساله|راس دش|فرشاه الاستحمام|مرتبه هواييه",note:"need: children swimming in the yard; the inflatable family pool"},
  {q:"عندكم ماكينة خياطة؟",expect:"products",good:"ماكينه خياطه",bad:"ماكينه (حلاقه|اسبريسو)|غساله",note:"named product: sewing machine"},
  {q:"ابا صانعة ثلج حق البيت",expect:"products",good:"صانعه ثلج",bad:"ثلاجه سياره|مبرد هواء|صانعه اللقم",note:"named product: ice maker"},
  {q:"في ميزان حق الوزن؟",expect:"nothing",note:"named product the store does not sell (no scale of any kind): say so, no card"},
  {q:"ابا هدية حق يدتي، عمرها 70 سنة",expect:"products",good:"مشغل قران|تدليك|مساج|وساده|كوب سيراميك|محضر القهوه|مصباح|قفازات سبا|حصيره تدفيه",bad:"لعبه|عجله البطن|تمرين|دواسه|كشف المعادن|كريم اساس|carplay|شاشه ايموجي|حلاقه|لحيه",note:"gift for a grandmother of 70: comfort and home things, not toys or exercise gear"},
  {q:"ربيعي شرى سيارة يديدة وابا اهديه شي لها، لين 150 درهم",expect:"products",good:"سيار",bad:"لعبه|صبغه|كريم|مكنسه روبوت",maxPrice:150,note:"gift for a friend's new car with a budget: car accessories up to 150 AED"},
  {q:"ابا ثلاجة حق السيارة، ولو طلعت خربانه ترجعونها؟",expect:"products",good:"ثلاجه سياره",bad:"صانعه ثلج|مبرد هواء|وساده مقعد",facts:["returns"],note:"a product and the returns question in one message"},
  {q:"ابا واحد حق الريول بس",before:["ابا جهاز مساج"],expect:"products",good:"تدليك القدم|مساج القدمين",bad:"عجله البطن|دواسه|تمرين الساعد|وساده رقبه قطنيه",note:"follow-up that narrows the earlier request: a foot massager (ريول = feet)"},
  {q:"غيرت رايي وما ابا الطلبية، شو اسوي؟",expect:"facts",facts:["cancel"],note:"store fact: cancelling an order, without the word cancel"},
 ],
 om:[
  {q:"الكهرب ينقطع عندنا واجد وابغى نور للحوش",expect:"products",good:"^كشاف",bad:"منظار|مصيده|مقبض باب|رشاش",note:"need: light for the yard during power cuts; the rechargeable and solar floodlights"},
  {q:"ثيابي تتكرمش وما عندي مكان اكوي عليه",expect:"products",good:"طاوله كي|لوح كي",bad:"منشر|غساله|مجفف|غطاء طاوله|طاوله للتسوق",note:"need: somewhere to iron; ironing boards (the steam iron is acceptable, a drying rack is not)"},
  {q:"ابغى اتمرن في البيت بدون ما اروح النادي",expect:"products",good:"تمارين|تمرين|مقاومه",bad:"مساج|مدلك|وساده رقبه|كرسي",note:"need: exercising at home; resistance bands, pedal exerciser, exercise board, not massagers"},
  {q:"ولدي صغير ونطلع واجد، ابغى شي اشيله فيه في المول",expect:"products",good:"عربه اطفال",bad:"عربه نقل|مرتبه هواييه|قفل باب الثلاجه|كرسي (تخييم|رحلات)",note:"need: carrying a small child outdoors; the stroller, not the shopping trolley"},
  {q:"عندكم مفرمة لحم؟",expect:"products",good:"مفرمه",bad:"مطحنه كهرباييه للقهوه|عصاره|قطاعه بطاطس",note:"named product: meat mincers"},
  {q:"ابغى ماكينة ايس كريم",expect:"products",good:"يس ?كريم|ماكينه صنع",bad:"صانعه اللقيمات|ماكينه (كريب|حلاقه|تلميع)|ثلاجه",note:"named product: ice-cream maker"},
  {q:"عندكم خيمة للتخييم؟",expect:"nothing",note:"named product the store does not sell (camping chairs and stoves, but no tent): say so, no card"},
  {q:"هدية لابوي، عمره 65 سنة",expect:"products",good:"مساج|مدلك|وساده رقبه|كشاف|منظار|كرسي (تخييم|رحلات)|مطحنه كهرباييه للقهوه|ماكينه حلاقه",bad:"لعبه|عربه اطفال|قفل باب الثلاجه|كريم اليدين|فرشاه (فرد|سشوار|هواء)|bioaqua|ليفه",note:"gift for a father of 65: comfort, outings and coffee, not toys or women's hair tools"},
  {q:"صديقتي عروس وابغى اهديها شي في حدود 20 ريال",expect:"products",good:"bioaqua|فرشاه (فرد|هواء|سشوار|استحمام)|كريم اليدين|مساج|مدلك|ماكينه (كريب|فطور|صنع الايس كريم)|صانعه|عصاره|وساده رقبه|محضر|مطحنه|شوايه كهرباييه|طباخ ارز|قدر كهربايي|وعاء طهي|صينيه تسخين",bad:"مفتاح براغي|سلم|مزيل خدوش|مجدد بلاستيك|جامب|رول دهان|ماكينه حلاقه|لحيه|مكنسه كهرباييه|منفاخ|غالق الابواب|لعبه",maxPrice:20,note:"gift for a bride with a budget: beauty and new-home kitchen things up to 20 OMR, not tools or car care"},
  {q:"عندكم شواية كهربائية؟ والبضاعة اصلية ولا لا؟",expect:"products",good:"شوايه كهرباييه",bad:"موقد غاز|ماكينه كريب|مفرمه",facts:["original"],note:"a product and the originality question in one message"},
  {q:"ابغاه للرقبة بالذات",before:["عندكم جهاز مساج؟"],expect:"products",good:"(مساج|مدلك).*رقبه",bad:"بدالات|اربطه مقاومه|لوح تمارين|ماكينه حلاقه",note:"follow-up that narrows the earlier request: a neck massager"},
  {q:"الناس ايش تطلب من عندكم بالعادة؟ ابغى شي مجرب",expect:"facts",facts:["bestsellers"],note:"store fact: best sellers, without the words most sold"},
 ],
 eg:[
  {q:"البرد جامد اوي الايام دي، عايز حاجة تدفيني في البيت",expect:"products",good:"دفايه|بطانيه|لحاف",bad:"^مروحه|مبرد هواء|ترمس|موقد غاز|بوتجاز",note:"need: keeping warm at home; heaters, the wearable blanket and the winter quilt, never fans"},
  {q:"عايزة اعمل محشي ورق عنب كتير من غير ما اقعد الف بايدي",expect:"products",good:"لف ورق العنب",bad:"خلاط|مفرمه لحم|حشو السجق|قطاعه لحوم",note:"need: rolling stuffed vine leaves; the leaf-rolling tools"},
  {q:"عايز حاجة تنضف سناني كويس بعد الاكل غير الفرشة العادية",expect:"products",good:"خيط الاسنان المايي|فرشاه اسنان كهرباييه",bad:"فرشاه شعر|باديكير|ازاله الشعر|مكياج",note:"need: cleaning teeth; water flossers and the electric toothbrush, not hair brushes"},
  {q:"بطارية العربية نامت ومش راضية تدور، عندكم حاجة تشغلها؟",expect:"products",good:"كابل تشغيل بطاريه السياره",bad:"باور بانك|شاحن متنقل|داشكام|غطاء مقود|قفل مقود",note:"need: a dead car battery; the jump cables, not a phone power bank"},
  {q:"عندكوا ماكينة وافل؟",expect:"products",good:"وافل",bad:"ماكينه (حلاقه|ازاله الشعر|ايس كريم)|مكبس قطايف",note:"named product: waffle maker"},
  {q:"عايز سكوتر للواد",expect:"products",good:"سكوتر",bad:"قفل مقود الدراجه|دراجه صغيره للتمارين|سرير اطفال",note:"named product: the folding scooter"},
  {q:"فيه غسالة اطباق؟",expect:"nothing",note:"named product the store does not sell (dish racks and a clothes washer exist, no dishwasher): say so, no card"},
  {q:"عايز هدية لبنت اختي، عندها 3 سنين",expect:"products",good:"لعبه|فقاعات|مكعبات|خيمه لعب|سجاده العاب|سبوره|بروجيكتور رسم|مضارب تنس",bad:"مثقاب|مفك|حلاقه|مكياج|بوتجاز|مضخه كهرباييه لاسلكيه للرضاعه|حافظ حراره|مقلمه|مكحله",note:"gift for a 3-year-old girl: toys, never tools, make-up or the breast pump"},
  {q:"عيد ميلاد ابويا الستين وعايز اجيبله هدية ب 700 جنيه",expect:"products",good:"حلاقه|مساج|مدلك|تدليك|راديو|كشاف|سجاده صلاه|ترمس|مكبس قهوه|وساده|باور بانك|سماعه|مكبر صوت|مفك|زراديه|كماشه|طقم ذراع",bad:"لعبه|للاطفال|مكياج|بلاشر|مكحله|ازاله الشعر|رضاعه|باديكير|بودره سوداء",maxPrice:700,note:"gift for a father of 60 with a budget: grooming, comfort, radio and tools up to 700 EGP"},
  {q:"عايز خلاط للعصير، وعليه ضمان ولا لا؟",expect:"products",good:"خلاط",bad:"مفرمه لحم|قطاعه لحوم|موزع عصير|ماكينه وافل",facts:["warranty"],note:"a product and the warranty question in one message (no confirmed warranty: say so plainly)"},
  {q:"لا انا عايزه يشتغل بالطاقة الشمسية",before:["عايز كشاف"],expect:"products",good:"طاقه (ال)?شمسيه",bad:"بروجيكتور|مروحه|شموع|اباجوره",note:"follow-up that narrows the earlier request: solar floodlights"},
  {q:"الحاجة اللي عندكم دي ماركة ولا مضروبة؟",expect:"facts",facts:["original"],note:"store fact: original or fake, in Egyptian slang (مضروبة = fake)"},
 ],
 iq:[
  {q:"الوطنية تطفي هواي، اريد شي اشحن بي الموبايل ويضوي البيت",expect:"products",good:"باور بانك|محطه طاقه|لوح شمسي|كشاف",bad:"^مروحه (سقف|رقبه|قابله للطي|صغيره)|مدفاه|^مكنسه|اضاءه داخليه للسياره",note:"need: power cuts (الوطنية = grid power); power banks, the power station, solar panel, rechargeable lights"},
  {q:"سيارتي لونها باهت واريدها ترجع تلمع",expect:"products",good:"ملمع وحمايه طلاء السياره|تلميع وحمايه طلاء السياره|شمع بخاخ للسياره|طلاء كريستالي",bad:"معجون تلميع الاواني|ملمع الاخشاب|منفاخ|حامل هاتف|غطاء سياره",note:"need: making car paint shine; car polish and wax, not the pot polish or the wood polish"},
  {q:"اريد اعلم ابني الصغير شلون يصلي",expect:"products",good:"تعليم الصلاه",bad:"كرسي الصلاه|عكاز|لعبه القفز|ترامبولين",note:"need: teaching a child to pray; the interactive prayer mat"},
  {q:"السطح ينضح مي من تمطر، شنو يفيد وياه؟",expect:"products",good:"عازل|شريط المنيوم لاصق",bad:"دوش|راس دش|زجاجه ماء|فلتر مياه|مسبح|مضخه|مغسله",note:"need: a leaking roof; waterproofing sealants and the aluminium tape, not showers or water filters"},
  {q:"عدكم ماكينة فشار؟",expect:"products",good:"فشار",bad:"ماكينه (حلاقه|خياطه|قهوه|ازاله الشعر)|صانعه ثلج",note:"named product: popcorn maker"},
  {q:"اريد ترامبولين للجهال",expect:"products",good:"ترامبولين",bad:"مسبح|خيمه|مرتبه",note:"named product: trampoline (جهال = children)"},
  {q:"عدكم غسالة ملابس؟",expect:"nothing",note:"named product the store does not sell (a sewing machine and a shoe dryer exist, no washer): say so, no card"},
  {q:"اريد هدية لابوي الحجي، عمره 70 سنة",expect:"products",good:"عكاز|كرسي الصلاه|قراءه القران|مشغل القران|مساج|تدليك|مدلك|كرسي استراحه|وساده رقبه",bad:"لعبه|للاطفال|اطفال|مكبر الشفاه|كريم اساس|ترامبولين|ازاله الشعر|حفاضات",note:"gift for a father of 70: walking stick, prayer chair, Quran reader, massagers; never toys or cosmetics"},
  {q:"هدية لخطيبتي بحدود 30 الف",expect:"products",good:"مبخره|فرشاه (تمليس|شعر)|كريم اساس|حمام كريم|مصباح|ستاره اضاءه|شريط اضاءه led ذكي|مساج|زجاجه ماء|كوب صانع السموذي|خلاط عصير|كريم تمليس",bad:"صبغ|ماكينه حلاقه|لحيه|مفك|منشار|لحام|عازل|معطر الفم|اخفاء فراغات|ليفه|للسياره|السياره|شفاط مخاط|مقعد تدريب",maxPrice:30000,note:"gift for a fiancee with a budget: beauty and pretty home things up to 30,000 IQD, not hair dye, tools or car care"},
  {q:"اريد مدفأة كهربائية، واذا غيرت رايي اكدر الغي الطلب؟",expect:"products",good:"مدفاه",bad:"مروحه|مبرد|مكيف|مبرده",facts:["cancel"],note:"a product and the cancellation question in one message"},
  {q:"اريد وحدة ما تعبر 25 الف",before:["اريد مروحة"],expect:"products",good:"مروحه",bad:"مدفاه|مكنسه|شفاط هواء",maxPrice:25000,note:"follow-up that adds a budget to the earlier request: fans up to 25,000 IQD (two exist)"},
  {q:"لازم ادفع مقدم لو من يجي المندوب انطي الفلوس؟",expect:"facts",facts:["payment"],note:"store fact: payment (in advance or to the courier), without the words cash on delivery"},
 ],
};
