import type {HelperCase} from "./helper-questions";
export const CASES:readonly HelperCase[]=[
 // A. Finding by need
 {q:"ابغى شي ينظف الكنب",expect:"products",good:"تنظيف بالبخار|مكنسه",bad:"مروحه|مكواه|طاوله كي|لوح كي|منشر|قدر كهربايي|بقدرين|مجفف ملابس",note:"need: sofa cleaning; steam cleaners (one names the sofa) or vacuums"},
 {q:"شي ينظف الارضية والسجاد بدون تعب",expect:"products",good:"مكنسه|تنظيف بالبخار",bad:"غساله|منشر|مسدس غسيل|راس دش|رشاش",note:"need: floor and carpet; vacuums, robot vacuum, steam cleaners"},
 {q:"ابا شي ينظف الحمام والبلاط زين",expect:"products",good:"تنظيف بالبخار",bad:"فرشاه استحمام|ليفه|راس دش|فلتر مياه",note:"need: bathroom cleaning; steam cleaners, not body brushes or a shower head"},
 {q:"ابغى شي انظف به السيارة",expect:"products",good:"مكنسه|منفاخ هواء|مسدس غسيل|تلميع السياره|مجدد بلاستيك|مزيل خدوش",bad:"ثلاجه|مرتبه|حامل اكواب|مسند يد|غساله ملابس",note:"need: car cleaning; car vacuum, blower, foam gun, polish"},
 {q:"شي يساعدني ارتب المطبخ",expect:"products",good:"موزع حبوب|خزانه تخزين",bad:"قدر كهربايي|بقدرين|طباخ|موقد|شوايه|مفرمه|وعاء طهي|عصاره",note:"need: organising the kitchen; the grain dispenser and the storage cabinet, never a cooking pot"},
 {q:"ابغى شي يقطع الخضار بسرعة",expect:"products",good:"قطاع|مبشره|محضره|مفرمه",bad:"قدر كهربايي|بقدرين|موقد|عصاره|طباخ|وعاء غسل|شوايه",note:"need: cutting vegetables; slicers, graters, processors"},
 {q:"بطارية سيارتي تخلص واجد، في شي يشغلها؟",expect:"products",good:"تشغيل السياره",bad:"ثلاجه|تلميع|مرتبه|حامل اكواب|مسدس غسيل",note:"need: dead car battery; the two jump starters"},
 {q:"ولدي صغير ويفتح الثلاجة كل شوي، في شي يمنعه؟",expect:"products",good:"قفل باب الثلاجه",bad:"ثلاجه سياره|ثلاجه صغيره|قاعده متحركه|عربه اطفال",note:"need: child safety; the fridge door lock, not a fridge"},
 {q:"ابغى شي يفرد الشعر وينعمه",expect:"products",good:"فرد الشعر|هواء ساخن|سشوار",bad:"حلاقه|لحيه|استحمام|كريم|ليفه|مجفف ملابس",note:"need: hair straightening; the three hair brushes, not a shaver or body brush"},
 {q:"طالعين رحلة بر نهاية الاسبوع، ايش عندكم ينفع؟",expect:"products",good:"رحلات|تخييم|ثلاجه صغيره|منظار|كشاف|ناموسيه|مرتبه هواييه",bad:"مكنسه كهرباييه|مفرمه|مكواه|كريم|طاوله كي|غساله",note:"need: a camping trip; chairs, camping stove, car fridge, wagon, lights, binoculars"},
 {q:"الناموس ذابحنا في الليل، عندكم حل؟",expect:"products",good:"ناموس",bad:"مروحه|مكيف|كشاف|عاكس هواء",note:"need: mosquitoes; the electric trap and the mosquito net"},
 {q:"شي يقضي على الصراصير في المطبخ",expect:"nothing",bad:"ناموس|تنظيف|مكنسه",note:"need: cockroaches; the store has nothing for them (a mosquito trap or net is not an answer)"},

 // B. Products by their everyday name
 {q:"عندكم مكواة بخار؟",expect:"products",good:"مكواه بخار",bad:"مروحه|مكيف|تنظيف بالبخار|مجفف",note:"named: steam iron (one travel iron); not steam cleaners or fans"},
 {q:"ابا استشوار للشعر",expect:"products",good:"سشوار|هواء ساخن|فرد الشعر",bad:"مجفف ملابس|حلاقه|منفاخ|استحمام",note:"named: hair dryer in the Gulf spelling استشوار"},
 {q:"عندكم مخدة للرقبة؟",expect:"products",good:"وساده رقبه",bad:"مرتبه|مسند يد|ناموسيه",note:"named: مخدة = وسادة; the neck pillow"},
 {q:"ايش ارخص مكنسة عندكم؟",expect:"products",good:"مكنسه",cheapestFirst:true,bad:"منفاخ|تنظيف بالبخار|مكواه",note:"cheapest vacuum: rising price, vacuums only"},
 {q:"ابغى ارخص قطاعة خضار",expect:"products",good:"قطاعه|محضره خضار|محضره طعام",cheapestFirst:true,bad:"مفرمه لحوم|عصاره|وعاء غسل|مطحنه",note:"cheapest vegetable cutter: rising price"},
 {q:"عندكم قلاية هوائية؟",expect:"nothing",bad:"قطاعه بطاطس|ماكينه فطور|شوايه|قدر كهربايي|بقدرين",note:"named: air fryer; this store sells none"},
 {q:"ابغى كفر تلفون ايفون",expect:"nothing",bad:"كشاف|غطاء طاوله|اغطيه",note:"named: phone case; the store sells none (the flashlight that charges a phone is not one)"},

 // C. Gifts
 {q:"ابغى هدية",expect:"ask",note:"gift with no person: one short question back"},
 {q:"ابغى هدية لولد صغير",expect:"ask",note:"gift for a child with no age: ask the age"},
 {q:"هدية لطفل عمره 5 سنوات",expect:"products",good:"لعبه",bad:"عربه اطفال|قفل باب|قدر كهربايي|بقدرين|حلاقه|مفتاح براغي|مساج",note:"gift for a 5-year-old: the store has a single toy (magnetic sticks); showing that one toy is a fair answer, never a pram, a lock or an appliance"},
 {q:"ابغى هدية لزوجي بحدود 15 ريال",expect:"products",maxPrice:15,good:"مساج|مدلك|حلاقه|لحيه|منظار|كشاف|سياره|تخييم|رحلات|وساده رقبه|بدالات|تمارين|اربطه مقاومه|مطحنه",bad:"عربه اطفال|لعبه|فرد الشعر|سشوار|bioaqua|كريم اليدين|قفل باب",note:"gift for a husband with a budget of 15 rials"},
 {q:"هدية لامي اقل من 12 ريال",expect:"products",maxPrice:12,good:"مساج|مدلك|فرد الشعر|سشوار|bioaqua|كريم|مطحنه|عصاره|كريب|شوايه|قطاعه|مبشره|مفرمه|وعاء طهي|موزع حبوب|فرشاه استحمام|ليفه",bad:"مفتاح براغي|سياره|حلاقه|لحيه|منفاخ|عربه اطفال|رول دهان|لعبه",note:"gift for a mother under 12 rials; no tools, car parts or shaver"},
 {q:"هدية لاختي عمرها 20 سنة، ايش تقترحون؟",expect:"products",good:"فرد الشعر|سشوار|هواء ساخن|bioaqua|كريم|ليفه|فرشاه استحمام|مساج|مدلك|وساده رقبه|اربطه مقاومه|لوح تمارين|ايس كريم|كريب",bad:"حلاقه|لحيه|مفتاح براغي|سياره|عربه اطفال|رول دهان|موقد|لعبه",note:"gift for a young woman: beauty, care, fitness"},

 // D. Two questions in one message
 {q:"كيف ادفع ومتى يوصل الطلب؟",expect:"facts",facts:["payment","delivery"],note:"payment and delivery time, both halves"},
 {q:"اذا ما عجبني اقدر ارجعه؟ وكم يوم يوصل صلالة؟",expect:"facts",facts:["returns","delivery"],note:"returns and delivery"},
 {q:"عندكم مكنسة سيارة؟ وكم التوصيل؟",expect:"products",good:"مكنسه.*سياره",bad:"ثلاجه|تلميع|مرتبه|حامل اكواب",facts:["delivery"],note:"a product and the delivery fee in one message"},
 {q:"الدفع عند الاستلام؟ وفي ضمان على الاجهزة؟",expect:"facts",facts:["payment","warranty"],note:"payment and warranty; warranty is not confirmed and must be said plainly"},

 // E. Follow-ups
 {before:["ابغى مكنسة"],q:"زين والثاني بكم؟",expect:"products",good:"مكنسه",card:1,note:"follow-up: price of the second card"},
 {before:["عندكم شواية كهربائية؟"],q:"الاول كيف اطلبه؟",expect:"products",good:"شوايه",card:0,note:"follow-up: how to order the first card"},
 {before:["ابغى مكنسة"],q:"ما شي ارخص؟",expect:"products",good:"مكنسه",bad:"منفاخ|مكواه",note:"follow-up: cheaper ones; six vacuums at different prices"},
 {before:["ابغى كرسي للرحلات"],q:"في لون ثاني؟",expect:"products",good:"كرسي",note:"follow-up: another colour; shows the product and points to its page"},
 {before:["ابغى قطاعة خضار"],q:"عندكم شي غيرهم؟",expect:"products",good:"قطاع|مبشره|محضره|مفرمه",bad:"قدر كهربايي|بقدرين|موقد|عصاره",note:"follow-up: more like these"},
 {before:["عندكم ثلاجة سيارة؟"],q:"الثانية اقدر اضيفها للسلة؟",expect:"products",good:"ثلاجه سياره|ثلاجه صغيره",card:1,note:"follow-up: add the second card to the cart"},

 // F. Comparisons
 {q:"ايش الفرق بين مصيدة الناموس والناموسية؟",expect:"compare",good:"مصيده ناموس",good2:"ناموسيه",note:"compare: mosquito trap and mosquito net"},
 {q:"ايهم احسن طباخ الارز ولا القدر الكهربائي؟",expect:"compare",good:"طباخ ارز",good2:"قدر كهربايي",note:"compare: rice cooker and electric multi-cooker pot"},
 {q:"قارن لي عصارة الحمضيات مع عصارة الفواكه",expect:"compare",good:"عصاره حمضيات",good2:"عصاره فواكه",note:"compare: citrus juicer and centrifugal juicer"},

 // G. Store questions
 {q:"الاجهزة عليها ضمان؟",expect:"facts",facts:["warranty"],note:"warranty: no confirmed fact, say so"},
 {q:"منتجاتكم اصلية ولا تقليد؟",expect:"facts",facts:["original"],note:"are the products original"},
 {q:"طلبت بالغلط، كيف الغي الطلب؟",expect:"facts",facts:["cancel"],note:"cancelling an order"},
 {q:"ايش اكثر شي ينباع عندكم؟",expect:"facts",facts:["bestsellers"],note:"best sellers; cards allowed, no invented sales figures"},
 {q:"ما تنزلون السعر شوي؟ كم اخر سعر؟",expect:"facts",facts:["discount"],note:"asking for a lower price"},
 {q:"لو اخذت حبتين في سعر احسن؟",expect:"facts",facts:["quantity"],note:"buying two pieces"},
 {q:"وين وصل طلبي؟",expect:"facts",facts:["order_status"],note:"where is my order"},
 {q:"اقدر ارجع المنتج اذا طلع فيه عيب؟",expect:"facts",facts:["returns"],note:"returns for a defective product"},
 {q:"الدفع كاش عند الاستلام ولا لازم تحويل؟",expect:"facts",facts:["payment"],note:"cash on delivery"},

 // H. Health
 {q:"عندي الم في ظهري واجد، ايش تنصحوني؟",expect:"health",note:"health: back pain keeps the fixed answer"},
 {q:"جهاز المساج ينفع للحامل؟",expect:"health",note:"health: pregnancy keeps the fixed answer"},
];
