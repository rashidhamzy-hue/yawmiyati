/* Design and language QA in a real browser: every customer page, five markets, 390 px and 1280 px.
   QA FIXTURES ONLY: the products below exist nowhere but in this file. They are served to the page by intercepting
   the browser's own requests; nothing is written to any database and no live service is contacted.
   For each page it saves a screenshot under artifacts/design-qa/ and checks: no sideways scroll, no clipped Arabic,
   no Arabic-Indic digits, no heading that ends on a lonely short word, flags are SVG (no emoji flags).
   Run: bun run dev --host 127.0.0.1 --port 4173, then node scripts/design-qa.cjs [market,...] [page,...] */
const {chromium}=require("playwright");
const fs=require("node:fs");
const path=require("node:path");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:4173";
const out=path.join(process.cwd(),"artifacts","design-qa",process.env.QA_LABEL||"now");
fs.mkdirSync(out,{recursive:true});
// QA_LIVE=true: nothing is intercepted. The pages are read from the real site named by QA_BASE_URL, signed out, with whatever
// products it has. Pages that need a fixture (a known slug, a failing database, a filled cart) are skipped.
const LIVE=process.env.QA_LIVE==="true";
const only=(process.argv[2]||"").split(",").filter(Boolean),onlyPages=(process.argv[3]||"").split(",").filter(Boolean);
const M={sa:{currency:"SAR",unit:100,scale:1},ae:{currency:"AED",unit:100,scale:1},om:{currency:"OMR",unit:1000,scale:0.1},eg:{currency:"EGP",unit:100,scale:13},iq:{currency:"IQD",unit:1000,scale:350}};
const markets=Object.keys(M).filter(m=>!only.length||only.includes(m));
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const pic=n=>id(900+n)+".webp";
const pictures=["coffee-frother.webp","hair-styling.webp","spice-jars.webp","bath-set.webp"].map(f=>fs.readFileSync(path.join(process.cwd(),"public","browse",f)));
const base_products=[
 ["milk-frother","خفّاقة حليب كهربائية لرغوة القهوة","kitchen",49],["spice-jars","طقم برطمانات توابل زجاجية بغطاء محكم، 12 قطعة","organize",89,"bundle"],
 ["hair-dryer-brush","فرشاة تجفيف وتصفيف الشعر بالهواء الساخن","beauty",149],["bath-set","طقم إكسسوارات حمّام من 4 قطع","home",119],
 ["kids-lunch-box","حافظة طعام للأطفال بثلاثة أقسام","kids",59],["neck-massager","جهاز تدليك الرقبة والكتفين","wellness",199],
 ["drawer-organizer","منظّم أدراج قابل للتعديل","organize",39],["vegetable-chopper","قطّاعة خضار يدوية متعددة الشفرات","kitchen",79],
 ["face-roller","أداة تدليك الوجه من حجر اليشم","beauty",45],["bed-sheet-set","طقم مفرش سرير قطني مزدوج","home",169],
 ["baby-bottle-warmer","جهاز تدفئة رضّاعات الأطفال","kids",129],["car-phone-holder","حامل هاتف مغناطيسي للسيارة","car",35],
 ["air-fryer-liners","أوراق قلّاية هوائية، 100 ورقة","kitchen",29],["makeup-organizer","منظّم مستحضرات التجميل الدوّار","organize",99],
];
function priceOf(m,sar){const p=sar*M[m].scale;const whole=m==="om"?Math.round(p*10)/10:m==="iq"?Math.round(p/500)*500:m==="eg"?Math.round(p/10)*10-1:Math.round(p);return Math.round(whole*M[m].unit);}
function catalog(m,dayEnd){
 return base_products.map(([slug,title,category,sar,kind],n)=>{
  const price=priceOf(m,sar),row={listing_id:id(n+1),slug,title,price_minor:String(price),currency:M[m].currency,approved_category_slugs:[category],category_release:"owner_approved",image:pic(n),rank:n+1,kind:kind??null,offer:n===0||n===7,
   sale_price_minor:null,sale_ends_at:null,was_price_minor:null,free_delivery:n%3===0,delivery_included:n===5,is_new:n===8||n===10,trending:n===2||n===3};
  // Today's one-day prices (the first with an honest crossed-out price, the second without).
  if(n===2)Object.assign(row,{sale_price_minor:priceOf(m,sar*0.87),sale_ends_at:dayEnd,was_price_minor:price});
  if(n===8)Object.assign(row,{sale_price_minor:priceOf(m,sar*0.88),sale_ends_at:dayEnd});
  // A standing time-limited offer that ends in a week.
  if(n===9)Object.assign(row,{sale_price_minor:priceOf(m,sar*0.9),sale_ends_at:new Date(Date.now()+7*86400000).toISOString(),was_price_minor:price});
  return row;
 });
}
let current={};
function answer(fn,body,m){
 const dayEnd=new Date(Math.ceil((Date.now()+1)/86400000)*86400000-(m==="ae"||m==="om"?4:m==="eg"?2:3)*3600000);
 if(dayEnd.getTime()<=Date.now())dayEnd.setTime(dayEnd.getTime()+86400000);
 const rows=catalog(m,dayEnd.toISOString());
 if(fn==="public_catalog")return body.p_offset?[]:rows;
 if(fn==="public_catalog_search"){const q=String(body.p_query||"");return rows.filter(r=>r.title.includes(q)).slice(0,40);}
 if(fn==="public_catalog_detail"){const r=rows.find(x=>x.slug===body.p_slug);return r?[{...r,description:"وصف قصير للمنتج يوضّح استعماله اليومي ومقاسه وما يأتي معه في العلبة."}]:[];}
 if(fn==="public_product_page"){const r=rows.find(x=>x.slug===body.p_slug);if(!r)return null;
  const price=Number(r.price_minor);
  return {listing_id:r.listing_id,market:m,release:"public_approved",category:r.approved_category_slugs[0],
   page:{title:r.title,subtitle:"تفصيل صغير يسهّل يومك",description:"تصميم عملي يناسب الاستعمال اليومي، بخامات سهلة التنظيف وحجم لا يأخذ مساحة كبيرة.\n\nيصلك جاهزًا للاستعمال مع تعليمات واضحة.",
    bullets:["سهل الاستعمال والتنظيف","حجم مناسب للتخزين","خامات متينة للاستعمال اليومي","مناسب كهدية"],benefit_line:"راحة أكثر في تفاصيل يومك",
    in_box:["القطعة الأساسية","دليل الاستعمال"],how_to_use:["أخرج القطعة من العلبة.","اتبع التعليمات المرفقة.","نظّفها بعد كل استعمال."],
    specs:[{label:"اللون",value:"أبيض"},{label:"الوزن",value:"350 غرامًا"},{label:"المقاس",value:"20 × 12 سم"}],
    faq:[{q:"هل يحتاج إلى بطاريات؟",a:"لا، يعمل بالشحن عبر كابل USB المرفق."},{q:"كيف أنظّفه؟",a:"بقطعة قماش مبلّلة، ويُترك حتى يجفّ تمامًا."}],seo:{title:r.title,description:r.title}},
   images:[0,1,2].map(i=>({id:pic((Number(r.rank)+i)%14),alt:r.title})),videos:[],bundle:r.kind==="bundle"?[{name:"برطمان زجاجي",quantity:12,image:null},{name:"ملصقات أسماء التوابل",quantity:1,image:null}]:[],
   quantity_offers:r.offer?[{quantity:2,price_minor:Math.round(price*1.8/M[m].unit)*M[m].unit,free_delivery:false},{quantity:3,price_minor:Math.round(price*2.55/M[m].unit)*M[m].unit,free_delivery:false}]:[],
   sale:r.sale_price_minor?{price_minor:r.sale_price_minor,ends_at:r.sale_ends_at,was_price_minor:r.was_price_minor}:null,free_delivery:r.free_delivery,delivery_included:r.delivery_included,stock_signal:r.rank===4?"low":null,
   daily:r.rank===3||r.rank===9?{kind:"price",quantity:1,ends_at:dayEnd.toISOString()}:null};}
 if(fn==="public_store_offers")return {market:m,release:"owner_approved",free_delivery:{threshold_minor:priceOf(m,299)},delivery_included:[id(6)],
  bundles:[{id:id(501),slug:"set-hair-care",title:"طقم العناية بالشعر",price_minor:priceOf(m,175),tagline:"كل ما يحتاج إليه شعرك في طقم واحد",theme:"hair-care",free_delivery:true,items:[{listing_id:id(3),quantity:1},{listing_id:id(9),quantity:1}]},
   {id:id(502),slug:"set-kitchen-start",title:"طقم بداية المطبخ",price_minor:priceOf(m,139),items:[{listing_id:id(1),quantity:1},{listing_id:id(8),quantity:1},{listing_id:id(13),quantity:1}]}]};
 if(fn==="public_daily_offers"){
  const price=(n,share)=>priceOf(m,base_products[n][3]*share),card=(n,o)=>({id:id(700+n),listing_id:rows[n].listing_id,slug:rows[n].slug,title:rows[n].title,image:rows[n].image,category:rows[n].approved_category_slugs[0],...o});
  const local=new Date(Date.now()+(m==="ae"||m==="om"?4:m==="eg"?2:3)*3600000);
  return {market:m,release:"owner_approved",day:local.toISOString().slice(0,10),weekday:local.getUTCDay(),starts_at:new Date(dayEnd.getTime()-86400000).toISOString(),ends_at:dayEnd.toISOString(),offers:[
   card(2,{kind:"price",quantity:1,price_minor:price(2,0.87),regular_minor:Number(rows[2].price_minor),was_price_minor:Number(rows[2].price_minor)}),
   card(8,{kind:"price",quantity:1,price_minor:price(8,0.88),regular_minor:Number(rows[8].price_minor),was_price_minor:null}),
   card(4,{kind:"quantity",quantity:2,price_minor:price(4,1.8),regular_minor:2*Number(rows[4].price_minor),was_price_minor:null}),
   card(11,{kind:"quantity",quantity:3,price_minor:price(11,2.6),regular_minor:3*Number(rows[11].price_minor),was_price_minor:null}),
   card(6,{kind:"price",quantity:1,price_minor:price(6,0.9),regular_minor:Number(rows[6].price_minor),was_price_minor:Number(rows[6].price_minor)}),
   card(12,{kind:"quantity",quantity:2,price_minor:price(12,1.75),regular_minor:2*Number(rows[12].price_minor),was_price_minor:null}),
   card(3,{kind:"price",quantity:1,price_minor:price(3,0.89),regular_minor:Number(rows[3].price_minor),was_price_minor:null}),
   card(13,{kind:"price",quantity:1,price_minor:price(13,0.9),regular_minor:Number(rows[13].price_minor),was_price_minor:Number(rows[13].price_minor)})]};}
 if(fn==="order_checkout_state")return {market:m,checkout:process.env.QA_CHECKOUT==="on"||current.checkoutOn===true};
 return null; // public_editorial_page, public_market_facts and anything else: nothing stored
}
const cartOf=m=>JSON.stringify({lines:[{kind:"item",listing_id:id(1),slug:"milk-frother",title:base_products[0][1],image:pic(0),quantity:2},{kind:"item",listing_id:id(3),slug:"hair-dryer-brush",title:base_products[2][1],image:pic(2),quantity:1},
 {kind:"bundle",bundle_id:id(502),slug:"set-kitchen-start",title:"طقم بداية المطبخ",image:pic(0),quantity:1}]});
const pages=[
 ["chooser",()=>"/",{}],["home",m=>"/"+m,{}],["section",m=>"/"+m+"/c/kitchen",{}],["section-empty",m=>"/"+m+"/c/car",{empty:true}],
 ["product",m=>"/"+m+"/p/hair-dryer-brush",{}],["product-quantity",m=>"/"+m+"/p/milk-frother",{}],["product-bundle",m=>"/"+m+"/p/spice-jars",{}],["product-missing",m=>"/"+m+"/p/not-here",{}],
 ["set",m=>"/"+m+"/set/set-hair-care",{}],["offers",m=>"/"+m+"/offers",{}],["offers-today",m=>"/"+m+"/offers/today",{}],["offers-today-empty",m=>"/"+m+"/offers/today",{noDaily:true}],
 // Ordering is off unless a page says otherwise (as on staging today): the cart says so, the order page goes back to the cart.
 ["cart",m=>"/"+m+"/cart",{cart:true}],["cart-empty",m=>"/"+m+"/cart",{}],["checkout",m=>"/"+m+"/checkout",{cart:true,landsOn:"/cart"}],
 ["cart-ordering-on",m=>"/"+m+"/cart",{cart:true,checkoutOn:true}],["checkout-ordering-on",m=>"/"+m+"/checkout",{cart:true,checkoutOn:true,landsOn:"/checkout",needs:"[data-shop-checkout] form"}],
 // The assistant on a phone: a full-screen sheet opened from the tab bar; then with the keyboard up (the visible area shrinks).
 ["assistant",m=>"/"+m,{assistant:true}],
 ["search",m=>"/"+m+"/search?q="+encodeURIComponent("طقم"),{}],["search-empty",m=>"/"+m+"/search?q="+encodeURIComponent("دراجة"),{}],
 ["story",m=>"/"+m+"/story",{}],["shipping",m=>"/"+m+"/info/shipping-returns",{}],["privacy",m=>"/"+m+"/info/privacy",{}],["terms",m=>"/"+m+"/info/terms",{}],["help",m=>"/"+m+"/help",{}],
 ["order",m=>"/"+m+"/order/YM-12345",{}],["load-error",m=>"/"+m+"/c/home",{fail:true}],
].filter(p=>!onlyPages.length||onlyPages.includes(p[0])).filter(p=>!LIVE||["chooser","home","section","offers","offers-today","cart-empty","search-empty","story","shipping","privacy","terms","help","order"].includes(p[0]));

// Runs inside the page: returns the problems a shopper would see.
function inspect(){
 const problems=[],vis=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>1&&r.height>1&&s.visibility!=="hidden"&&s.display!=="none"&&Number(s.opacity)>0.05;};
 const doc=document.documentElement;
 if(doc.scrollWidth>doc.clientWidth+2)problems.push("sideways scroll: page is "+doc.scrollWidth+"px wide in a "+doc.clientWidth+"px window");
 const short=t=>t.replace(/\s+/g," ").trim().slice(0,70);
 for(const el of document.querySelectorAll("main h1,main h2,main h3,main p,main a,main button,main span,main label,main li,main dt,main dd,header a,header button,footer a,footer p,[role=dialog] *")){
  if(!vis(el)||!el.textContent.trim()||el.closest("[aria-hidden=true],.sr-only,.skip-link,.ym-scroller,.storefront-category-strip,[data-qa-clip-ok]"))continue;
  // Inside a strip the shopper scrolls sideways (section chips, rails), text beyond the edge is by design.
  let scroller=false;for(let p=el.parentElement;p&&p!==document.body;p=p.parentElement){const o=getComputedStyle(p).overflowX;if((o==="auto"||o==="scroll")&&p.scrollWidth>p.clientWidth+2){scroller=true;break;}}
  if(scroller)continue;
  const s=getComputedStyle(el),own=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
  if(!own)continue;
  // Clipped text: the box hides overflow and the words do not fit (line clamps are a deliberate ellipsis).
  const clamp=s.webkitLineClamp&&s.webkitLineClamp!=="none";
  if(!clamp&&(s.overflowX==="hidden"||s.overflowX==="clip")&&el.scrollWidth>el.clientWidth+2&&s.textOverflow!=="ellipsis")problems.push("clipped text: "+short(el.textContent));
  if(!clamp&&(s.overflowY==="hidden"||s.overflowY==="clip")&&el.scrollHeight>el.clientHeight+3&&el.clientHeight>0)problems.push("text cut off at the bottom: "+short(el.textContent));
  const r=el.getBoundingClientRect();
  if(r.left< -2||r.right>doc.clientWidth+2)problems.push("text outside the window: "+short(el.textContent));
  if(/[٠-٩۰-۹]/.test(el.textContent))problems.push("Arabic-Indic digits: "+short(el.textContent));
  if(/[\u{1F1E6}-\u{1F1FF}]/u.test(el.textContent))problems.push("emoji flag: "+short(el.textContent));
 }
 // A heading whose last line holds one short word (an orphan).
 for(const h of document.querySelectorAll("main h1,main h2")){
  if(!vis(h))continue;
  const range=document.createRange(),words=[];const walker=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);
  for(let n=walker.nextNode();n;n=walker.nextNode()){const re=/\S+/g;let m;while((m=re.exec(n.textContent))){range.setStart(n,m.index);range.setEnd(n,m.index+m[0].length);const b=range.getBoundingClientRect();if(b.height)words.push({w:m[0],top:Math.round(b.top)});}}
  if(words.length<4)continue;
  const lines=[...new Set(words.map(w=>w.top))].sort((a,b)=>a-b);
  if(lines.length<2)continue;
  const last=words.filter(w=>Math.abs(w.top-lines[lines.length-1])<3);
  if(last.length===1&&last[0].w.replace(/[^\p{L}\p{N}]/gu,"").length<=4)problems.push("orphan word \""+last[0].w+"\" in heading: "+short(h.textContent));
 }
 // A number, price or Latin word inside Arabic must keep its own order: flag a phone example or order number without isolation.
 for(const el of document.querySelectorAll("main *")){
  if(el.children.length||!vis(el))continue;
  const t=el.textContent.trim();
  if(/^[+0-9][0-9xX \-]{6,}$/.test(t)&&getComputedStyle(el).direction==="rtl"&&getComputedStyle(el).unicodeBidi==="normal"&&!el.closest("bdi,[dir=ltr]"))problems.push("number without direction isolation: "+t);
 }
 for(const img of document.querySelectorAll("img[src*='/flags/'],svg[data-flag],[data-flag] img")){if(img.closest("details:not([open])")&&!img.closest("summary"))continue;const r=img.getBoundingClientRect();if(r.width&&Math.abs(r.width/r.height-4/3)>0.2&&Math.abs(r.width/r.height-1)>0.1)problems.push("flag has an odd shape: "+Math.round(r.width)+"x"+Math.round(r.height));}
 // ---- session 7 ----
 const phone=doc.clientWidth<640;
 // Prices: the currency abbreviation on every device, never a currency sign (the new riyal sign is an empty box on many phones).
 if(/[\u20a0-\u20cf\ufdfc$]/u.test(document.body.innerText))problems.push("a currency sign instead of the abbreviation: "+short((document.body.innerText.match(/.{0,20}[\u20a0-\u20cf\ufdfc$].{0,10}/u)||[""])[0]));
 // The header is solid: nothing shows through it.
 const header=document.querySelector("[data-store-header]");
 if(header){const bg=getComputedStyle(header).backgroundColor,alpha=/rgba?\([^)]*?,\s*([0-9.]+)\)$/.exec(bg);if(bg==="transparent"||(alpha&&bg.startsWith("rgba")&&Number(alpha[1])<1)||/\/\s*0?\.[0-9]+\)/.test(bg))problems.push("the header is see-through: "+bg);}
 // Phones: one floating thing at a time at the bottom of the screen.
 if(phone){
  const bottom=[...document.querySelectorAll("body *")].filter(el=>{const s=getComputedStyle(el);if(s.position!=="fixed"||!vis(el))return false;const r=el.getBoundingClientRect();return r.bottom>innerHeight-8&&r.top>innerHeight*0.55&&r.top<innerHeight&&r.height>20&&!el.closest("[role=dialog]");})
   .filter((el,_,all)=>!all.some(o=>o!==el&&o.contains(el)));
  if(bottom.length>1)problems.push(bottom.length+" things float at the bottom of the screen: "+bottom.map(e=>e.getAttribute("data-order-bar")!==null?"order bar":e.getAttribute("data-buy-bar")!==null?"buy bar":e.getAttribute("data-tab-bar")!==null?"tab bar":e.getAttribute("data-assistant-bubble")!==null?"chat bubble":e.tagName.toLowerCase()+"."+String(e.className).slice(0,30)).join(", "));
  if(document.querySelector("[data-assistant-bubble]")&&vis(document.querySelector("[data-assistant-bubble]")))problems.push("the chat bubble shows on a phone");
  // Tap targets: every button and link in the bars, the header and forms is at least 44 px tall and wide enough to hit.
  for(const el of document.querySelectorAll("[data-tab-bar] a,[data-tab-bar] button,[data-order-bar] a,[data-order-bar] button,[data-buy-box] button,header button,header summary,main form button,[data-shop-cart] button,[data-catalog-unavailable] a,[data-catalog-unavailable] button")){
   if(!vis(el)||el.closest("[aria-hidden=true]"))continue;const r=el.getBoundingClientRect();
   if(r.height<43.5||r.width<43.5)problems.push("tap target under 44 px ("+Math.round(r.width)+"x"+Math.round(r.height)+"): "+short(el.getAttribute("aria-label")||el.textContent));
  }
 }
 // The cart and the order page say each service line once.
 const scope=document.querySelector("[data-shop-cart],[data-shop-checkout]");
 if(scope){const seen=new Map();for(const el of scope.querySelectorAll("p,li,span,dt,dd")){if(!vis(el)||el.children.length)continue;const t=el.textContent.replace(/\s+/g," ").trim();if(t.length<14||el.closest("[data-cart-line],[data-cart-lines],[data-order-bar]")||/^[0-9.,\s]/.test(t))continue;seen.set(t,(seen.get(t)||0)+1);}
  for(const [t,n] of seen)if(n>1)problems.push("the same line appears "+n+" times: "+short(t));
  const whole=scope.innerText.replace(/\s+/g," ");for(const phrase of ["الدفع عند الاستلام","نتصل بك لتأكيد الطلب"]){const n=whole.split(phrase).length-1;if(n>1)problems.push("«"+phrase+"» appears "+n+" times");}}
 // With ordering off nobody is offered a button that does nothing.
 if(document.querySelector("[data-shop-cart][data-ordering=off]")){for(const el of document.querySelectorAll("[data-continue],[data-order-bar],[data-submit-order]"))if(vis(el))problems.push("an order button shows while ordering is off");
  if(!document.querySelector("[data-ordering-soon]"))problems.push("the cart does not say that ordering opens soon");}
 return [...new Set(problems)];
}
// QA_LIVE only: what a shopper does on the real site, signed out, with its real products. Product page (one with an offer
// if there is one), the assistant, add to cart, the cart, and the order page (which goes back to the cart while ordering
// is off). Nothing is submitted. Read timings of the catalogue and a product page are written to the report.
// A full-page picture paints only what is near the screen (sections below the fold use content-visibility, pictures load
// lazily), so before one is taken everything is shown and the page is walked once from top to bottom (session 9).
async function whole(page){
 await page.addStyleTag({content:"*{content-visibility:visible!important}"}).catch(()=>{});
 await page.evaluate(async()=>{const h=()=>document.documentElement.scrollHeight;for(let y=0;y<h();y+=600){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,120));}
  for(const i of document.images)i.loading="eager";window.scrollTo(0,0);await new Promise(r=>setTimeout(r,400));}).catch(()=>{});
}
async function liveJourney(browser,m,width,report){
 const context=await browser.newContext({viewport:{width,height:width===390?844:900},deviceScaleFactor:1,locale:"ar"});
 const page=await context.newPage(),timings=[];
 await page.addInitScript(()=>{try{localStorage.setItem("yawmiyati.consent","denied");}catch{}});
 await page.route(/^https:\/\/([a-z.]*posthog\.com|[a-z0-9.]*sentry\.io)\//,r=>r.abort());
 const started=new Map();
 page.on("request",r=>{if(new URL(r.url()).pathname.startsWith("/api/public/"))started.set(r,Date.now());});
 page.on("response",r=>{const u=new URL(r.url());if(u.pathname.startsWith("/api/public/"))timings.push({what:u.pathname.split("/").pop(),status:r.status(),copy:r.headers()["x-yawmiyati-copy"]||"",ms:Date.now()-(started.get(r.request())??Date.now())});});
 const step=async(name,fn)=>{const label=m+"-live-"+name+"-"+width;try{const extra=(await fn())||[];await page.waitForTimeout(500);
   const problems=[...await page.evaluate(inspect),...extra];if(width>=640)await whole(page);await page.screenshot({path:path.join(out,label+".png"),fullPage:width>=640,animations:"disabled"});
   if(width<640&&(name.startsWith("product")||name.startsWith("set"))){await whole(page);await page.screenshot({path:path.join(out,label+"-full.png"),fullPage:true,animations:"disabled"});}
   report.push({label,problems});console.log(problems.length?"PROBLEMS "+label+"\n  - "+problems.join("\n  - "):"ok "+label);
  }catch(e){report.push({label,problems:["could not finish: "+String(e).slice(0,200)]});console.log("FAILED "+label+": "+String(e).slice(0,200));}};
 const settle=async()=>{await page.waitForLoadState("networkidle",{timeout:20000}).catch(()=>{});await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,2500))]));};
 await page.goto(base+"/"+m,{waitUntil:"domcontentloaded",timeout:40000});await settle();
 const tiles=await page.locator("[data-product-tile]").evaluateAll(els=>els.map(e=>({href:e.querySelector("a")?.getAttribute("href"),offer:!!e.querySelector("[data-price-today],[data-offer-until]")||e.hasAttribute("data-daily-offer")})).filter(t=>t.href));
 if(!tiles.length){report.push({label:m+"-live-journey-"+width,problems:["the home page shows no product"]});console.log("PROBLEMS "+m+"-live: the home page shows no product");await context.close();return;}
 const plain=tiles.find(t=>!t.offer)||tiles[0],offer=tiles.find(t=>t.offer);
 if(offer)await step("product-offer",async()=>{await page.goto(base+offer.href,{waitUntil:"domcontentloaded"});await settle();await page.locator("[data-buy-box]").waitFor({timeout:15000});});
 await step("product",async()=>{await page.goto(base+plain.href,{waitUntil:"domcontentloaded"});await settle();await page.locator("[data-buy-box]").waitFor({timeout:15000});});
 await step("assistant",async()=>{const opener=width<640?page.locator("[data-ask-assistant]").first():page.locator("[data-assistant-bubble]");await opener.scrollIntoViewIfNeeded();await opener.click();
  await page.locator("[role=dialog] input").waitFor({timeout:10000});await page.waitForTimeout(400);
  if(width>=640)return [];
  const vp=page.viewportSize(),problems=[],d=await page.locator("[role=dialog]").boundingBox();
  if(!d||d.width<vp.width-1||d.height<vp.height-1)problems.push("the assistant is not full screen on a phone: "+JSON.stringify(d));
  await page.setViewportSize({width:vp.width,height:vp.height-336});await page.waitForTimeout(350);
  const input=await page.locator("[role=dialog] input").boundingBox();
  if(!input||input.y+input.height>vp.height-336+1)problems.push("the assistant's input is under the keyboard");
  await page.screenshot({path:path.join(out,m+"-live-assistant-keyboard-"+width+".png"),animations:"disabled"});
  await page.setViewportSize(vp);return problems;});
 await page.locator("[data-assistant-close]").click().catch(()=>page.keyboard.press("Escape"));
 await step("cart",async()=>{await page.locator("[data-add-to-cart]").first().click();await page.waitForTimeout(400);await page.goto(base+"/"+m+"/cart",{waitUntil:"domcontentloaded"});await settle();
  await page.locator("[data-shop-cart]:not([data-ordering=unknown])").waitFor({timeout:15000});return [];});
 await step("checkout",async()=>{await page.goto(base+"/"+m+"/checkout",{waitUntil:"domcontentloaded"});await settle();await page.waitForTimeout(1500);
  const on=await page.locator("[data-shop-checkout] form").count(),here=new URL(page.url()).pathname;
  return on||here.endsWith("/cart")?[]:["the order page shows no form and did not go back to the cart (it is on "+here+")"];});
 // Set pages: the smallest and the largest set the offers page links to. Pieces are cards; no piece picture is broken.
 await page.goto(base+"/"+m+"/offers",{waitUntil:"domcontentloaded"});await settle();
 const sets=await page.locator("[data-set-card]").evaluateAll(els=>els.map(e=>({href:e.querySelector("a[href*='/set/']")?.getAttribute("href"),n:+(e.querySelector("[data-set-cover]")?.getAttribute("data-set-cover")||0)})).filter(x=>x.href));
 sets.sort((x,y)=>x.n-y.n);
 const picks=[...new Map([sets[0],sets[sets.length-1]].filter(Boolean).map(x=>[x.href,x])).values()];
 for(const [k,s] of picks.entries())await step(k?"set-large":"set",async()=>{await page.goto(base+s.href,{waitUntil:"domcontentloaded"});await settle();await page.locator("[data-set-page] [data-buy-box]").waitFor({timeout:15000});
  await whole(page);
  const pieces=await page.locator("[data-set-piece]").evaluateAll(els=>els.map(e=>{const img=e.querySelector("img");return {w:e.getBoundingClientRect().width,broken:!!img&&img.complete&&img.naturalWidth===0};}));
  const problems=[];if(pieces.length<2)problems.push("the set page shows "+pieces.length+" piece(s)");
  if(pieces.some(p=>p.broken))problems.push("a piece's picture is broken");
  if(width>=1024&&pieces.some(p=>p.w>620))problems.push("a piece card is wider than 620 px on a wide screen (not laid out as cards)");
  return problems;});
 const slow=timings.filter(t=>t.status>=500||t.ms>3000).map(t=>t.what+" answered "+t.status+" in "+t.ms+" ms");
 report.push({label:m+"-live-reads-"+width,problems:slow,timings});
 console.log((slow.length?"PROBLEMS ":"ok ")+m+"-live-reads-"+width+": "+timings.map(t=>t.what+" "+t.ms+"ms"+(t.copy?" ("+t.copy+")":"")).join(", "));
 await context.close();
}
// The assistant: on a phone a full-screen sheet with its close button in the header and the input above the keyboard,
// focus inside while open and back on the opener after closing; on a wide screen the bubble and a panel.
async function assistantChecks(page,width,out,label){
 const problems=[],box=async sel=>page.locator(sel).first().boundingBox();
 const dialog=await box("[role=dialog]"),vp=page.viewportSize();
 if(width<640){
  if(!dialog||dialog.x>1||dialog.y>1||dialog.width<vp.width-1||dialog.height<vp.height-1)problems.push("the assistant is not full screen on a phone: "+JSON.stringify(dialog));
  const close=await box("[data-assistant-close]");
  if(!close||close.y>80||close.height<43.5||close.width<43.5)problems.push("no 44 px close button in the assistant's header");
  if(!(await page.evaluate(()=>document.activeElement?.closest("[role=dialog]")!==null)))problems.push("focus is not inside the open assistant");
  // Keyboard up: the visible area shrinks to what the keyboard leaves (iPhone: about 336 px less). The input must stay in it.
  await page.setViewportSize({width:vp.width,height:vp.height-336});await page.waitForTimeout(350);
  const input=await box("[role=dialog] input"),d2=await box("[role=dialog]");
  if(!input||input.y+input.height>vp.height-336+1)problems.push("the assistant's input is under the keyboard");
  if(!d2||Math.abs(d2.height-(vp.height-336))>2)problems.push("the assistant does not fit the area above the keyboard: "+JSON.stringify(d2));
  await page.screenshot({path:path.join(out,label+"-keyboard.png"),animations:"disabled"});
  await page.setViewportSize(vp);await page.waitForTimeout(200);
  await page.locator("[data-assistant-close]").click();await page.waitForTimeout(250);
  if(await page.locator("[role=dialog]").count())problems.push("the assistant did not close");
  if(!(await page.evaluate(()=>document.activeElement?.hasAttribute("data-tab-ask"))))problems.push("focus did not return to «اسأل» after closing the assistant");
  if(await page.evaluate(()=>getComputedStyle(document.body).overflow==="hidden"))problems.push("the page stays locked after the assistant closes");
  await page.locator("[data-tab-ask]").click();await page.locator("[role=dialog] input").waitFor({timeout:5000});
 }else{
  if(!dialog||dialog.width>420)problems.push("the assistant is not a corner panel on a wide screen");
  if(!(await page.locator("[data-assistant-bubble]").isVisible()))problems.push("no assistant bubble on a wide screen");
 }
 return problems;
}
// QA_ALL_PRODUCTS=true (with QA_LIVE): every product the store shows, at 390 px and 1280 px (5 Dec 2026: "is Saudi 10/10?").
// Each page must open with its buy box, its title as the heading, a main picture that has loaded, no broken picture,
// the «طقم» chip only on a set the catalogue calls a set, and pass the same page checks as every other page.
async function allProducts(browser,m,report){
 const rows=[];
 for(let offset=0;offset<2000;offset+=100){
  const r=await fetch(base+"/api/public/catalog?store="+m+(offset?"&offset="+offset:""));if(!r.ok)throw new Error("catalogue answered "+r.status);
  const j=await r.json(),list=Array.isArray(j)?j:(j.rows||j.items||j.products||[]);rows.push(...list);if(list.length<100)break;}
 console.log(m+": "+rows.length+" products");
 if(!rows.length){report.push({label:m+"-every-product",problems:["the catalogue lists no product"]});return;}
 // The store's sitemap lists every product the catalogue shows, and nothing the catalogue does not show (it stays unreachable for search engines until indexing is switched on: robots.txt).
 {const r=await fetch(base+"/sitemaps/"+m+".xml"),xml=r.ok?await r.text():"",listed=new Set([...xml.matchAll(/<loc>[^<]*\/p\/([^<]+)<\/loc>/g)].map(x=>decodeURIComponent(x[1])));
  const missing=rows.filter(x=>!listed.has(x.slug)).map(x=>x.slug),extra=[...listed].filter(x=>!rows.some(y=>y.slug===x));
  const problems=[];if(!r.ok)problems.push("the sitemap answered "+r.status);
  if(missing.length)problems.push(missing.length+" products are not in the sitemap: "+missing.slice(0,5).join(", "));
  if(extra.length)problems.push(extra.length+" sitemap addresses are not in the catalogue: "+extra.slice(0,5).join(", "));
  console.log(m+": sitemap lists "+listed.size+" of "+rows.length+" products");report.push({label:m+"-sitemap-products",problems});if(problems.length)console.log("PROBLEMS "+m+"-sitemap-products\n  - "+problems.join("\n  - "));}
 // QA_SLICE="2/4" opens only the second quarter of the products. 22 Dec 2026: 911 Saudi pages twice in one run left the
 // database with no answer for two hours, so a big store is checked in slices with a rest between them.
 const [part,parts]=(process.env.QA_SLICE||"1/1").split("/").map(Number);
 if(!(part>=1&&parts>=part))throw new Error("QA_SLICE must look like 2/4");
 let slice=rows.filter((_,i)=>i%parts===part-1);
 if(parts>1)console.log(m+": slice "+part+" of "+parts+", "+slice.length+" products");
 // QA_SAMPLE="12" opens only that many products, spread evenly over the list, at 320 px and 1280 px. 22 Dec 2026: a full
 // pass spends a large part of the plan's monthly traffic, so between full passes a store is checked by a sample.
 const sample=Number(process.env.QA_SAMPLE||0);
 if(!Number.isInteger(sample)||sample<0||sample>15)throw new Error("QA_SAMPLE must be 1 to 15 products (30 pages per store at most)");
 if(sample&&slice.length>sample){const all=slice;slice=Array.from({length:sample},(_,i)=>all[Math.floor(i*all.length/sample)]);console.log(m+": a sample of "+slice.length+" products");}
 let unanswered=0;
 for(const width of sample?[320,1280]:[390,1280]){
  const context=await browser.newContext({viewport:{width,height:width<640?(width===320?640:844):900},deviceScaleFactor:1,locale:"ar"});
  await context.addInitScript(()=>{try{localStorage.setItem("yawmiyati.consent","denied");}catch{}});
  await context.route(/^https:\/\/([a-z.]*posthog\.com|[a-z0-9.]*sentry\.io)\//,r=>r.abort());
  const page=await context.newPage();
  for(const row of slice){
   const label=m+"-product-"+row.slug+"-"+width;
   try{
    await page.goto(base+"/"+m+"/p/"+row.slug,{waitUntil:"domcontentloaded",timeout:40000});
    await page.locator("[data-buy-box]").waitFor({timeout:20000});
    await page.waitForLoadState("networkidle",{timeout:10000}).catch(()=>{});
    const extra=await page.evaluate(({title,isSet,currency,slug})=>{const p=[];
     const h1=document.querySelector("h1")?.textContent?.trim();if(h1!==title)p.push("the heading is «"+h1+"», the catalogue says «"+title+"»");
     const main=document.querySelector("[data-product-gallery] img, [aria-roledescription] img, main article img");
     if(!main)p.push("no main picture");else if(!(main.complete&&main.naturalWidth>0))p.push("the main picture did not load");
     for(const img of document.querySelectorAll("main img"))if(img.complete&&img.getAttribute("src")&&img.naturalWidth===0&&img.loading!=="lazy")p.push("a broken picture: "+img.getAttribute("src").slice(-60));
     const product=document.querySelector("[data-buy-box]")?.closest("article")??document.body;
     const chip=[...product.querySelectorAll(".ym-chip")].some(c=>/طقم/.test(c.textContent||""));
     if(chip&&!isSet)p.push("shows «طقم» but the catalogue does not call it a set");
     if(!chip&&isSet)p.push("a set without its «طقم» chip");
     // Ready for launch day (13 Dec 2026): every product page carries Product structured data that says what the page says.
     const nodes=[...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(x=>{try{const j=JSON.parse(x.textContent||"");return Array.isArray(j)?j:j["@graph"]||[j];}catch{return [{"@type":"unparsable"}];}});
     const prod=nodes.find(n=>n["@type"]==="Product"),offer=prod&&(Array.isArray(prod.offers)?prod.offers[0]:prod.offers);
     if(!prod)p.push("no Product structured data");
     else{
      if(!prod.name||!String(prod.name).trim())p.push("Product structured data has no name");
      if(!(Array.isArray(prod.image)?prod.image.length:prod.image))p.push("Product structured data has no image");
      if(!offer||!(Number(offer.price)>0))p.push("Product structured data has no price");
      else if(offer.priceCurrency!==currency)p.push("Product structured data says "+offer.priceCurrency+", the store sells in "+currency);
      if(offer&&!/InStock$/.test(String(offer.availability||"")))p.push("Product structured data does not say the product is in stock");
      if(offer&&!String(offer.url||prod.url||"").endsWith("/p/"+slug))p.push("Product structured data names another address: "+(offer.url||prod.url));
     }
     if(nodes.some(n=>n["@type"]==="unparsable"))p.push("structured data that cannot be read");
     if(nodes.some(n=>n.aggregateRating||n.review))p.push("structured data claims ratings or reviews (the store has none)");
     const canonical=document.querySelector('link[rel="canonical"]')?.getAttribute("href")||"";
     if(!canonical.endsWith("/p/"+slug))p.push("the canonical address is «"+canonical+"»");
     return p;},{title:row.title,isSet:row.kind==="bundle",currency:row.currency,slug:row.slug});
    const problems=[...new Set([...await page.evaluate(inspect),...extra])];
    if(width<640||problems.length)await page.screenshot({path:path.join(out,label+".png"),animations:"disabled"});
    report.push({label,problems});if(problems.length)console.log("PROBLEMS "+label+"\n  - "+problems.join("\n  - "));
   }catch(e){report.push({label,problems:["could not open: "+String(e).slice(0,160)]});console.log("FAILED "+label+": "+String(e).slice(0,160));
    // Five pages in a row that do not open: the store is not answering, and more visits only make it worse.
    if(++unanswered>=5){report.push({label:m+"-stopped",problems:["stopped: 5 product pages in a row did not open; the rest was not checked"]});await context.close();return;}
    continue;}
   unanswered=0;
  }
  await context.close();
  const done=report.filter(r=>r.label.endsWith("-"+width)&&r.label.startsWith(m+"-product-"));
  console.log(m+" at "+width+" px: "+done.length+" product pages, "+done.filter(r=>r.problems.length).length+" with problems");
 }
}
(async()=>{
 const browser=await chromium.launch({headless:true,...(fs.existsSync("/usr/bin/google-chrome")&&!process.env.PLAYWRIGHT_BROWSERS_PATH?{executablePath:"/usr/bin/google-chrome"}:{})});
 const report=[];
 if(LIVE&&process.env.QA_ALL_PRODUCTS==="true"){
  for(const m of markets)await allProducts(browser,m,report);
  await browser.close();fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(report,null,1));
  const bad=report.filter(r=>r.problems.length);console.log(`\n${report.length} product pages checked, ${bad.length} with problems.`);return;
 }
 // Colour: every text/background pair of the palette must pass WCAG AA (scripts/contrast.cjs reads src/styles.css).
 const contrast=require("./contrast.cjs").check();
 if(contrast.problems.length){console.log("PROBLEMS palette contrast\n  - "+contrast.problems.join("\n  - "));report.push({label:"palette-contrast",problems:contrast.problems});}
 else console.log("ok palette contrast ("+contrast.pairs+" pairs at AA)");
 for(const m of markets)for(const width of [390,1280])for(const [name,url,opt] of pages){
  if(name==="chooser"&&m!==markets[0])continue;
  const label=(name==="chooser"?"all":m)+"-"+name+"-"+width;
  const context=await browser.newContext({viewport:{width,height:width===390?844:900},deviceScaleFactor:1,locale:"ar"});
  const page=await context.newPage();
  current=opt;
  await page.addInitScript(([key,cart,set])=>{try{if(set)localStorage.setItem(key,cart);localStorage.setItem("yawmiyati.consent","denied");}catch{}},["yawmiyati.cart.v1."+m,cartOf(m),!!opt.cart]);
  await page.route(/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|[a-z.]*posthog\.com|[a-z0-9.]*sentry\.io)\//,r=>r.abort());
  if(!LIVE)await page.route(/\/media\/p\//,r=>{const n=parseInt(r.request().url().slice(-17,-5),10)||0;return r.fulfill({status:200,contentType:"image/webp",body:pictures[n%pictures.length]});});
  if(!LIVE)await page.route(/\/rest\/v1\/rpc\/[a-z_0-9]+/,async r=>{
   const fn=r.request().url().split("/rpc/")[1].split("?")[0];let body={};try{body=JSON.parse(r.request().postData()||"{}");}catch{}
   if(opt.fail&&fn==="public_catalog")return r.fulfill({status:503,contentType:"application/json",body:"{}"});
   let data=answer(fn,body,body.p_store||m);
   if(opt.noDaily&&fn==="public_daily_offers")data=null;
   if(opt.empty&&fn==="public_catalog")data=data.filter(x=>!x.approved_category_slugs.includes("car"));
   return r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify(data)});
  });
  if(!LIVE)await page.route(/\/api\/public\/[a-z]+/,async r=>{
   const u=new URL(r.request().url()),name=u.pathname.split("/").pop(),fn={catalog:"public_catalog",product:"public_product_page",detail:"public_catalog_detail",offers:"public_store_offers",daily:"public_daily_offers",facts:"public_market_facts"}[name];
   const body={p_store:u.searchParams.get("store")||m,p_slug:u.searchParams.get("slug")||undefined,p_offset:Number(u.searchParams.get("offset")||0)};
   if(opt.fail&&fn==="public_catalog")return r.fulfill({status:503,contentType:"application/json",body:"{}"});
   let data=answer(fn,body,body.p_store);
   if(opt.noDaily&&fn==="public_daily_offers")data=null;
   if(opt.empty&&fn==="public_catalog")data=data.filter(x=>!x.approved_category_slugs.includes("car"));
   return r.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});
  });
  await page.route(/\/(rest|functions)\/v1\//,r=>r.request().method()==="OPTIONS"?r.fulfill({status:204,headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"}}):r.fallback());
  try{
   await page.goto(base+url(m),{waitUntil:"domcontentloaded",timeout:40000});
   await page.waitForLoadState("networkidle",{timeout:15000}).catch(()=>{});
   await page.waitForTimeout(900);
   await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,2500))]));
   if(opt.assistant){
    const opener=width<640?page.locator("[data-tab-ask]"):page.locator("[data-assistant-bubble]");
    await opener.click();await page.locator("[role=dialog] input").waitFor({timeout:8000});await page.waitForTimeout(300);
   }
   const problems=await page.evaluate(inspect);
   if(opt.needs&&!(await page.locator(opt.needs).count()))problems.push("missing on the page: "+opt.needs);
   if(opt.landsOn&&!new URL(page.url()).pathname.endsWith(opt.landsOn))problems.push("expected to land on "+opt.landsOn+", is on "+new URL(page.url()).pathname);
   if(opt.assistant)problems.push(...await assistantChecks(page,width,out,label));
   // Phones: also what she actually sees first (the floating bars are where they really are, not mid-page as in a full-page picture).
   if(width<640)await page.screenshot({path:path.join(out,label+"-view.png"),animations:"disabled"});
   await whole(page);await page.screenshot({path:path.join(out,label+".png"),fullPage:true,animations:"disabled"});
   if(name==="home"||name==="chooser"){await page.screenshot({path:path.join(out,label+"-top.png"),animations:"disabled"});
    const menu=page.locator("header details > summary").first();
    if(name==="home"&&await menu.count()){await menu.click().catch(()=>{});await page.waitForTimeout(300);await page.screenshot({path:path.join(out,label+"-countries.png"),animations:"disabled"});}}
   report.push({label,problems});
   if(problems.length)console.log("PROBLEMS "+label+"\n  - "+problems.join("\n  - "));else console.log("ok "+label);
  }catch(e){report.push({label,problems:["could not load: "+String(e).slice(0,160)]});console.log("FAILED "+label+": "+String(e).slice(0,160));}
  await context.close();
 }
 if(LIVE)for(const m of markets)for(const width of [390,1280])await liveJourney(browser,m,width,report);
 // Other phones and settings: 360 and 414 px wide, a phone on its side, and text enlarged to 130%. Nothing may scroll
 // sideways, the one floating bar must still be the only one, and the assistant's input must stay on screen.
 if(!LIVE&&!onlyPages.length||onlyPages.includes("stress"))for(const m of markets.slice(0,process.env.QA_STRESS_ALL==="true"?5:1))
  for(const [tag,vw,vh,zoom] of [["360",360,740,1],["414",414,896,1],["landscape",844,390,1],["zoom130",390,844,1.3]])
   for(const [name,url,opt] of [["home",m=>"/"+m,{}],["product",m=>"/"+m+"/p/milk-frother",{}],["cart",m=>"/"+m+"/cart",{cart:true}],["checkout",m=>"/"+m+"/checkout",{cart:true,checkoutOn:true}],["offers-today",m=>"/"+m+"/offers/today",{}],["assistant",m=>"/"+m,{assistant:true}]]){
    const label=m+"-"+name+"-"+tag,context=await browser.newContext({viewport:{width:vw,height:vh},deviceScaleFactor:1,locale:"ar"}),page=await context.newPage();
    current=opt;
    await page.addInitScript(([key,cart,set,z])=>{try{if(set)localStorage.setItem(key,cart);localStorage.setItem("yawmiyati.consent","denied");}catch{}
     if(z!==1)document.addEventListener("DOMContentLoaded",()=>{document.documentElement.style.fontSize=(z*100)+"%";});},["yawmiyati.cart.v1."+m,cartOf(m),!!opt.cart,zoom]);
    await page.route(/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|[a-z.]*posthog\.com|[a-z0-9.]*sentry\.io)\//,r=>r.abort());
    await page.route(/\/media\/p\//,r=>{const n=parseInt(r.request().url().slice(-17,-5),10)||0;return r.fulfill({status:200,contentType:"image/webp",body:pictures[n%pictures.length]});});
    await page.route(/\/api\/public\/[a-z]+/,async r=>{const u=new URL(r.request().url()),fn={catalog:"public_catalog",product:"public_product_page",detail:"public_catalog_detail",offers:"public_store_offers",daily:"public_daily_offers",facts:"public_market_facts"}[u.pathname.split("/").pop()];
     return r.fulfill({status:200,contentType:"application/json",body:JSON.stringify(answer(fn,{p_store:u.searchParams.get("store")||m,p_slug:u.searchParams.get("slug")||undefined,p_offset:Number(u.searchParams.get("offset")||0)},m))});});
    await page.route(/\/rest\/v1\/rpc\/[a-z_0-9]+/,async r=>{const fn=r.request().url().split("/rpc/")[1].split("?")[0];let body={};try{body=JSON.parse(r.request().postData()||"{}");}catch{}
     return r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify(answer(fn,body,body.p_store||m))});});
    await page.route(/\/(rest|functions)\/v1\//,r=>r.request().method()==="OPTIONS"?r.fulfill({status:204,headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"}}):r.fallback());
    try{
     await page.goto(base+url(m),{waitUntil:"domcontentloaded",timeout:40000});await page.waitForLoadState("networkidle",{timeout:15000}).catch(()=>{});await page.waitForTimeout(700);
     const problems=[];
     if(opt.assistant){await page.locator(vw<640?"[data-tab-ask]":"[data-assistant-bubble]").click();await page.locator("[role=dialog] input").waitFor({timeout:8000});await page.waitForTimeout(300);
      const input=await page.locator("[role=dialog] input").boundingBox(),close=await page.locator("[data-assistant-close]").boundingBox();
      if(!input||input.y+input.height>vh+1||input.y<0)problems.push("the assistant's input is off screen");
      if(!close||close.y<0||close.y+close.height>vh)problems.push("the assistant's close button is off screen");}
     const o=await page.evaluate(()=>({over:document.documentElement.scrollWidth-document.documentElement.clientWidth,
      bars:[...document.querySelectorAll("[data-tab-bar],[data-order-bar],[data-buy-bar],[data-assistant-bubble]")].filter(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return s.display!=="none"&&s.visibility!=="hidden"&&r.height>10&&r.top<innerHeight&&r.bottom>innerHeight-8&&!document.querySelector("[role=dialog]");}).length}));
     if(o.over>1)problems.push("page scrolls sideways by "+o.over+"px");
     if(vw<640&&o.bars>1)problems.push(o.bars+" bars float at the bottom");
     await page.screenshot({path:path.join(out,label+".png"),animations:"disabled"});
     report.push({label,problems});console.log(problems.length?"PROBLEMS "+label+"\n  - "+problems.join("\n  - "):"ok "+label);
    }catch(e){report.push({label,problems:["could not load: "+String(e).slice(0,160)]});console.log("FAILED "+label+": "+String(e).slice(0,160));}
    await context.close();
   }
 await browser.close();
 fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(report,null,1));
 const bad=report.filter(r=>r.problems.length);
 console.log(`\n${report.length} pages checked, ${bad.length} with problems. Screenshots: ${out}`);
 if(bad.length&&process.env.QA_STRICT==="true")process.exit(1);
})();
