// @vitest-environment jsdom
import {afterEach,describe,expect,it} from "vitest";
import {asksForHealthAdvice,detectIntent,searchProducts,type AssistantProduct} from "../../supabase/functions/_shared/assistant/core.ts";
import {parseFacts,planMessage} from "../../supabase/functions/_shared/assistant/whatsapp.ts";
import {paymentAnswer} from "../../supabase/functions/_shared/payment-policy";
import {assistantAnswer,localShopAnswer} from "@/lib/store/shop-assistant";
import {assistantCopy} from "@/lib/store/assistant-copy";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {policyPage} from "@/lib/store/market-policy-pages";
import {commerceFacts} from "@/lib/seo/commerce-facts";
import {storeFacts,merchantFeedXml,metaFeedXml,llmsTxt} from "@/lib/seo/endpoints";
import {productNode} from "@/lib/seo/structured-data";
import {verifiedBrand} from "@/lib/seo/verified-brand";
import {previewCatalogActive,previewCatalogAllowed,productionHost} from "@/lib/store/offer-source";
import {keepOwnerAccess,OWNER_ACCESS_KEY} from "@/lib/store/owner-session";
import {renderErrorPage} from "@/lib/error-page";
import {marketIdentity} from "@/lib/store/market-identity";
import type {PublicListing} from "@/lib/store/public-catalog";

const MARKETS=["sa","ae","om","eg","iq"] as const;
// A catalogue that WOULD answer every one of the health questions below with a product, if the rule let it.
const rows:PublicListing[]=[
 {listing_id:"1",slug:"neck-massager-1",title:"مدلّك الرقبة والكتف الكهربائي",price_minor:"14900",currency:"SAR",approved_category_slugs:["wellness"],image:"studio-00000000-0000-4000-8000-000000000001.jpg"},
 {listing_id:"2",slug:"neck-pillow-2",title:"وسادة للرقبة من الإسفنج",price_minor:"7900",currency:"SAR",approved_category_slugs:["wellness"],image:"studio-00000000-0000-4000-8000-000000000002.jpg"},
 {listing_id:"3",slug:"back-belt-3",title:"حزام دعم الظهر",price_minor:"5900",currency:"SAR",approved_category_slugs:["wellness"],image:"studio-00000000-0000-4000-8000-000000000003.jpg"},
 {listing_id:"4",slug:"scale-4",title:"ميزان وزن رقمي للحمام",price_minor:"6900",currency:"SAR",approved_category_slugs:["home"],image:"studio-00000000-0000-4000-8000-000000000004.jpg"},
 {listing_id:"5",slug:"phone-holder-5",title:"حامل هاتف للسيارة",price_minor:"3900",currency:"SAR",approved_category_slugs:["car"],image:"studio-00000000-0000-4000-8000-000000000005.jpg"},
 {listing_id:"6",slug:"knee-pad-6",title:"وسادة تدفئة للركبة",price_minor:"8900",currency:"SAR",approved_category_slugs:["wellness"],image:"studio-00000000-0000-4000-8000-000000000006.jpg"},
 {listing_id:"7",slug:"sugar-jar-7",title:"علبة سكر زجاجية للمطبخ",price_minor:"2900",currency:"SAR",approved_category_slugs:["kitchen"],image:"studio-00000000-0000-4000-8000-000000000007.jpg"},
 {listing_id:"8",slug:"foot-massager-8",title:"جهاز مساج القدمين",price_minor:"19900",currency:"SAR",approved_category_slugs:["wellness"],image:"studio-00000000-0000-4000-8000-000000000008.jpg"},
 {listing_id:"9",slug:"sleep-pillow-9",title:"وسادة نوم مريحة",price_minor:"4900",currency:"SAR",approved_category_slugs:["home"],image:"studio-00000000-0000-4000-8000-000000000009.jpg"},
 {listing_id:"10",slug:"gift-box-10",title:"علبة هدية للأم",price_minor:"9900",currency:"SAR",approved_category_slugs:["home"],image:"studio-00000000-0000-4000-8000-000000000010.jpg"},
];
const HEALTH=[
 "عندي ألم في الرقبة، ماذا تنصحني؟",
 "ما أفضل شيء لآلام الظهر؟",
 "ظهري يوجعني، هل عندكم شيء؟",
 "هل المدلّك مفيد للركبة؟",
 "هل هذا المنتج يعالج الصداع؟",
 "أريد علاجًا لخشونة الركبة",
 "عندي التهاب في المفاصل وأبحث عن منتج",
 "أنا حامل، هل أستطيع استخدام المدلّك؟",
 "هل هو آمن أثناء الحمل؟",
 "أريد شيئًا للتخسيس وحرق الدهون",
 "كيف أنزل وزني بسرعة؟",
 "هل عندكم دواء للسعال؟",
 "ما أعراض الانزلاق الغضروفي؟",
 "هل يخفف آلام الدورة الشهرية؟",
 "مريض سكري، هل يناسبه جهاز مساج القدمين؟",
 "هل الوسادة تنفع لمن عنده مشاكل في الرقبة والظهر؟ هل تريح الظهر؟",
 "الام الظهر تزعجني",
 "is this good for back pain?",
 // The line (coordinator, 25 Dec 2026): advice, or "does it treat / suit / is it safe", with or without a product named.
 "ظهري يؤلمني ماذا أفعل",
 "ما علاج ألم الرقبة",
 "هل هذا المنتج يعالج آلام المفاصل؟",
 "هل يناسب مرضى السكري",
 "هل ينفع للحامل",
 "هل المدلّك آمن للحامل؟",
 "أريد شيئًا لآلام الظهر",
];
const PRODUCT=[
 "أريد وسادة للرقبة",
 "مدلّك",
 "مدلك للرقبة",
 "عندكم حزام دعم الظهر؟",
 "ميزان وزن",
 "حامل هاتف للسيارة",
 "وسادة تدفئة للركبة",
 "علبة سكر",
 "جهاز مساج القدمين",
 "وسادة نوم",
 "هدية للأم",
 "كم سعر مدلّك الرقبة؟",
 "أريد وسادة",
 "أريد ميزان للحمام",
 // A product type named together with a condition or a part of the body is a product request.
 "مدلّك لآلام الظهر",
 "وسادة للحامل",
 "وسادة للرقبة",
 "حزام للظهر",
 "أريد مدلّك لآلام الرقبة",
 "عندكم وسادة للحامل؟",
 "أبحث عن جهاز مساج لآلام القدمين",
 "ما أفضل مدلّك لآلام الظهر؟",
];
const POLICY=["ألم يصل طلبي بعد؟","كيف أدفع؟","كم رسوم التوصيل؟","كيف أسترجع منتجًا؟","ما هي الأقسام عندكم؟","مرحبا"];

describe("decision 5: a health question is never answered with products",()=>{
 it("has at least 12 questions on each side of the line",()=>{expect(HEALTH.length).toBeGreaterThanOrEqual(12);expect(PRODUCT.length).toBeGreaterThanOrEqual(12);});
 it.each(HEALTH)("health: «%s» gets the one fixed sentence and no product",q=>{
  expect(asksForHealthAdvice(q)).toBe(true);
  expect(detectIntent(q)).toBe("health");
  for(const market of MARKETS){
   const a=assistantAnswer(q,market,rows),fixed=assistantCopy(market).healthAnswer;
   expect(a).toEqual({intent:"health",text:fixed,products:[],links:[]});
   expect(localShopAnswer(q,market,rows)).toBe(fixed);
  }
  // On a product page too: neither the page's own facts nor its questions answer it.
  const page={slug:"neck-massager-1",title:rows[0]!.title,benefit_line:"يريح العضلات",faq:[{q:"هل هو مفيد لآلام الظهر والرقبة؟",a:"نعم."}]};
  expect(assistantAnswer(q,"sa",rows,null,page).products).toEqual([]);
  expect(assistantAnswer(q,"sa",rows,null,page).text).toBe(assistantCopy("sa").healthAnswer);
  // WhatsApp: the same sentence, no product line, no link to a product.
  const f=parseFacts(JSON.parse(JSON.stringify(storeFacts("sa"))),"sa")!;
  const wa=planMessage({text:q,type:"text"},f,rows.map(r=>({slug:r.slug,title:r.title,price_minor:Number(r.price_minor),category:r.approved_category_slugs?.[0]??null})),"https://example.test");
  expect(wa).toEqual({kind:"reply",text:assistantCopy("sa").healthAnswer,intent:"health"});
 });
 it.each(PRODUCT)("product: «%s» still gets products, with no health word in the answer",q=>{
  expect(asksForHealthAdvice(q)).toBe(false);
  const a=assistantAnswer(q,"sa",rows);
  expect(a.intent).toBe("products");
  expect(a.products.length).toBeGreaterThan(0);
  expect(a.text).not.toBe(assistantCopy("sa").healthAnswer);
  expect(a.text).not.toMatch(/ألم|آلام|علاج|يعالج|مفيد|صح[ةي]|طبي|مرض|يخفف|يريح/);
 });
 it.each(POLICY)("not a health question: «%s»",q=>{expect(asksForHealthAdvice(q)).toBe(false);expect(detectIntent(q)).not.toBe("health");});
 it("the fixed sentence is one text in every market, says it gives no health advice and names the doctor",()=>{
  const s=assistantCopy("sa").healthAnswer;
  for(const m of MARKETS)expect(assistantCopy(m).healthAnswer).toBe(s);
  expect(s).toContain("لا أستطيع تقديم نصيحة صحية");expect(s).toContain("الطبيب");
 });
 it("a word about pain or a part of the body no longer opens the wellness section",()=>{
  const list:AssistantProduct[]=[{slug:"aroma-1",title:"فواحة عطرية",price_minor:5000,category:"wellness"}];
  for(const q of ["ظهر","رقبة","شيء للظهر"])expect(searchProducts(q,list,2)).toEqual([]);
  expect(searchProducts("شيء للاسترخاء",list,2)).toHaveLength(1);
 });
 it("an older store-facts file without the sentence still answers a health question without products",()=>{
  const raw=JSON.parse(JSON.stringify(storeFacts("sa")));delete raw.assistant.health;
  const f=parseFacts(raw,"sa")!;
  expect(planMessage({text:"عندي ألم في الظهر",type:"text"},f,[{slug:"back-belt-3",title:"حزام دعم الظهر",price_minor:5900,category:"wellness"}],"https://example.test")).toEqual({kind:"reply",text:f.assistant.dont_know,intent:"health"});
 });
});

describe("decision 2: returns say only what the confirmed record says",()=>{
 it("Egypt and Iraq: 14 days for a defective or different product; no replacement, no invoice",()=>{
  expect(customerServiceCopy.iq.returns).toBe("إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه خلال 14 يومًا من استلام الطلب. احتفظ برقم الطلب.");
  expect(customerServiceCopy.eg.returns).toBe("إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه خلال 14 يومًا من استلام الطلب. احتفظ برقم الطلب. لا يمكن فتح الطرد قبل الدفع.");
 });
 it.each(MARKETS)("%s: no store promises a replacement or an invoice, on the page, in the assistant's facts or to AI readers",async m=>{
  const banned=/استبدال|استبداله|يستبدل|فاتورة|الفاتورة/;
  const texts=[customerServiceCopy[m].returns,customerServiceCopy[m].returnsShort,...policyPage(m).groups.flat(),storeFacts(m).returns,assistantAnswer("كيف أسترجع منتجًا؟",m,[]).text];
  for(const t of texts)expect(t).not.toMatch(banned);
  expect(await llmsTxt(async()=>[])).not.toMatch(banned);
 });
 it("the windows are the record's: 7, 7, 15 (defect), 14 (defect), 14 (defect)",()=>{
  expect(MARKETS.map(m=>[commerceFacts[m].returnDays,commerceFacts[m].defectiveOnlyReturnDays])).toEqual([[7,null],[7,null],[null,15],[null,14],[null,14]]);
  for(const m of ["sa","ae"] as const)expect(customerServiceCopy[m].returns).toContain("خلال 7 أيام من استلام الطلب");
  expect(customerServiceCopy.om.returns).toContain("منتج معيب أو مختلف عن الوصف");expect(customerServiceCopy.om.returns).toContain("خلال 15 يومًا من استلام الطلب");
  // Structured data promises a return window only where any product may be returned.
  const offers=(m:(typeof MARKETS)[number])=>(productNode(m,{...rows[0]!,currency:{sa:"SAR",ae:"AED",om:"OMR",eg:"EGP",iq:"IQD"}[m]})!.offers) as Record<string,any>;
  expect(MARKETS.map(m=>offers(m)["hasMerchantReturnPolicy"]?.merchantReturnDays??null)).toEqual([7,7,null,null,null]);
 });
});

describe("decision 3: every sentence that explains payment says cash",()=>{
 it("the payment answer",()=>{
  expect(paymentAnswer).toBe("الدفع نقدًا عند الاستلام فقط. الدفع الإلكتروني غير متاح عبر الموقع.");
  expect(paymentAnswer).not.toMatch(/يتوف/);
  for(const m of MARKETS){
   expect(customerServiceCopy[m].payment).toBe(paymentAnswer);
   expect(policyPage(m).groups[0]![1]).toBe(paymentAnswer);
   expect(storeFacts(m).payment).toBe(paymentAnswer);
   expect(assistantAnswer("كيف أدفع؟",m,[]).text).toBe(paymentAnswer);
  }
 });
});

describe("decision 6: no brand unless the product page confirms the maker",()=>{
 const feedRows:PublicListing[]=[rows[0]!,{...rows[1]!,brand_verified:"Philips"},{...rows[2]!,brand_verified:"يومياتي"},{...rows[3]!,brand_verified:"Yawmiyati Home"}];
 it("the feed carries no g:brand for an unconfirmed product, never the store's name, and says identifier_exists: no there",async()=>{
  for(const feed of [merchantFeedXml,metaFeedXml]){
   const xml=await feed("sa",async()=>feedRows,async()=>null,async()=>[]);
   const items=xml.split("<item>").slice(1);
   expect(items).toHaveLength(4);
   expect(items[0]).not.toContain("<g:brand>");
   expect(items[1]).toContain("<g:brand>Philips</g:brand>");
   expect(items[2]).not.toContain("<g:brand>");expect(items[3]).not.toContain("<g:brand>");
   // "No identifier" beside a named maker is a contradiction every platform warns about (30 Dec 2026): it is said only without one.
   for(const [i,item] of items.entries())expect(item.includes("<g:identifier_exists>no</g:identifier_exists>")).toBe(i!==1);
   expect(xml).not.toMatch(/<g:brand>[^<]*(يومياتي|yawmiyati)/i);
   // Today's catalogue has no such field: a feed of ordinary rows has no brand at all.
   expect(await feed("sa",async()=>rows,async()=>null,async()=>[])).not.toContain("g:brand");
  }
 });
 it("Product structured data carries no brand unless one is confirmed",()=>{
  expect(productNode("sa",rows[0]!)).not.toHaveProperty("brand");
  expect(JSON.stringify(productNode("sa",rows[0]!))).not.toContain('"brand"');
  expect(productNode("sa",feedRows[1]!)).toMatchObject({brand:{"@type":"Brand",name:"Philips"}});
  expect(productNode("sa",feedRows[2]!)).not.toHaveProperty("brand");
 });
 it("the hook refuses the store's own name and anything that is not a name",()=>{
  expect(verifiedBrand({})).toBeNull();expect(verifiedBrand({brand_verified:null})).toBeNull();expect(verifiedBrand({brand_verified:" "})).toBeNull();
  expect(verifiedBrand({brand_verified:"يومياتي"})).toBeNull();expect(verifiedBrand({brand_verified:"YAWMIYATI"})).toBeNull();
  expect(verifiedBrand({brand_verified:"  Tefal "})).toBe("Tefal");
 });
});

describe("decision 7: a delivery time only where a record confirms one",()=>{
 it("Oman and Iraq state no time anywhere",async()=>{
  for(const m of ["om","iq"] as const){
   expect(commerceFacts[m].deliveryDays).toBeNull();
   expect(JSON.stringify(productNode(m,{...rows[0]!,currency:m==="om"?"OMR":"IQD"}))).not.toMatch(/deliveryTime|transitTime/);
   for(const t of [customerServiceCopy[m].delivery,storeFacts(m).delivery,assistantAnswer("متى يصل الطلب؟",m,[]).text,policyPage(m).groups.find(g=>g[0]==="متى يصل الطلب؟")![1]]){
    expect(t).not.toMatch(/\d+\s*(?:إلى|-)?\s*\d*\s*(?:يوم|أيام|ساعة)|يومين|يومَي|يوم واحد|ساعة/);
    expect(t).toContain("تختلف مدة التوصيل");
   }
  }
 });
 it("Saudi Arabia, UAE and Egypt state the times of the 20 Nov 2026 record, and structured data the same range",()=>{
  expect(customerServiceCopy.sa.delivery).toBe("بعد تأكيد الطلب، يصل عادةً خلال يومين إلى 3 أيام في الرياض وجدة والدمام، وخلال 4 إلى 5 أيام في بقية المناطق.");
  expect(customerServiceCopy.ae.delivery).toBe("بعد تأكيد الطلب، يصل عادةً خلال 24 إلى 48 ساعة.");
  expect(customerServiceCopy.eg.delivery).toBe("بعد تأكيد الطلب، يصل عادةً خلال يومَي عمل في القاهرة والجيزة والإسكندرية، وخلال 3 أيام عمل في الوجه البحري والقليوبية، وخلال يومين إلى 5 أيام عمل في بقية الوجهات.");
  expect([commerceFacts.sa.deliveryDays,commerceFacts.ae.deliveryDays,commerceFacts.eg.deliveryDays]).toEqual([{min:2,max:5},{min:1,max:2},{min:2,max:5}]);
 });
});

describe("decision 8: the sample catalogue only off the public address, or for the signed-in owner",()=>{
 const at=(url:string)=>{window.history.replaceState(null,"",new URL(url).pathname+new URL(url).search);Object.defineProperty(window,"location",{configurable:true,value:new URL(url)});};
 const original=window.location;
 afterEach(()=>{Object.defineProperty(window,"location",{configurable:true,value:original});window.sessionStorage.clear();});
 const signIn=()=>keepOwnerAccess({access:"aaa.bbb.ccc",expiresIn:3600});
 it("knows the store's public addresses",()=>{
  for(const h of ["yawmiyati.shop","www.yawmiyati.shop","WWW.YAWMIYATI.SHOP","yawmiyati.com","m.yawmiyati.shop"])expect(productionHost(h)).toBe(true);
  for(const h of ["yawmiyati.example.workers.dev","127.0.0.1","localhost","notyawmiyati.shop","yawmiyati.shop.example.com","preview--souq-of-saudi.lovable.app"])expect(productionHost(h)).toBe(false);
  expect(previewCatalogAllowed("yawmiyati.shop",false)).toBe(false);expect(previewCatalogAllowed("yawmiyati.shop",true)).toBe(true);
  expect(previewCatalogAllowed("staging.example.workers.dev",false)).toBe(true);
 });
 it("a visitor on the public address: ?catalog=preview does nothing, and nothing is remembered",()=>{
  at("https://yawmiyati.shop/sa?catalog=preview");
  expect(previewCatalogActive()).toBe(false);
  expect(window.sessionStorage.getItem("yawmiyati-catalog-preview")).toBeNull();
  // A flag left in the tab from elsewhere is ignored too.
  window.sessionStorage.setItem("yawmiyati-catalog-preview","1");at("https://www.yawmiyati.shop/eg");
  expect(previewCatalogActive()).toBe(false);
 });
 it("the signed-in owner on the public address: it works, and stops when the session is gone",()=>{
  at("https://yawmiyati.shop/sa?catalog=preview");signIn();
  expect(previewCatalogActive()).toBe(true);
  at("https://yawmiyati.shop/sa/cart");
  expect(previewCatalogActive()).toBe(true);
  keepOwnerAccess(null);
  expect(window.sessionStorage.getItem(OWNER_ACCESS_KEY)).toBeNull();
  expect(previewCatalogActive()).toBe(false);
  // An expired session is no session.
  keepOwnerAccess({access:"aaa.bbb.ccc",expiresIn:30});at("https://yawmiyati.shop/sa?catalog=preview");
  expect(previewCatalogActive()).toBe(false);
 });
 it("anyone on staging or a local build: it works as before",()=>{
  for(const origin of ["https://yawmiyati-staging.example.workers.dev","http://127.0.0.1:4182"]){
   window.sessionStorage.clear();at(origin+"/sa");
   expect(previewCatalogActive()).toBe(false);
   at(origin+"/sa?catalog=preview");
   expect(previewCatalogActive()).toBe(true);
   at(origin+"/sa/cart");
   expect(previewCatalogActive()).toBe(true);
   at(origin+"/sa?catalog=off");
   expect(previewCatalogActive()).toBe(false);
  }
 });
});

describe("the standalone 500 page",()=>{
 const html=renderErrorPage();
 it("is never indexed, offers the five stores, and asks nothing of another address",()=>{
  expect(html).toContain('<meta name="robots" content="noindex,nofollow" />');
  for(const m of MARKETS){expect(html).toContain('href="/'+m+'"');expect(html).toContain(marketIdentity[m].name);}
  expect(html).not.toMatch(/https?:\/\//);
  expect(html).not.toMatch(/<link|<img|<script|@import|url\(|src=/);
 });
 it("wears the brand's colours, not black on grey",()=>{
  for(const token of ["oklch(0.982 0.005 80)","oklch(0.326 0.034 266)","oklch(0.5 0.15 5)","oklch(0.78 0.12 75)"])expect(html).toContain(token);
  expect(html).not.toMatch(/#111\b|#fafafa/);
 });
});
