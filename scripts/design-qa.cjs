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
 ["baby-bottle-warmer","جهاز تدفئة رضّاعات الأطفال","kids",129],["satin-scarf","وشاح ساتان ناعم بألوان متعددة","fashion",35],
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
   page:{title:r.title,subtitle:"تفصيل صغير يسهّل يومكِ",description:"تصميم عملي يناسب الاستعمال اليومي، بخامات سهلة التنظيف وحجم لا يأخذ مساحة كبيرة.\n\nيصلكِ جاهزًا للاستعمال مع تعليمات واضحة.",
    bullets:["سهل الاستعمال والتنظيف","حجم مناسب للتخزين","خامات متينة للاستعمال اليومي","مناسب كهدية"],benefit_line:"راحة أكثر في تفاصيل يومكِ",
    in_box:["القطعة الأساسية","دليل الاستعمال"],how_to_use:["أخرجي القطعة من العلبة.","اتبعي التعليمات المرفقة.","نظّفيها بعد كل استعمال."],
    specs:[{label:"اللون",value:"أبيض"},{label:"الوزن",value:"350 غرامًا"},{label:"المقاس",value:"20 × 12 سم"}],
    faq:[{q:"هل يحتاج إلى بطاريات؟",a:"لا، يعمل بالشحن عبر كابل USB المرفق."},{q:"كيف أنظّفه؟",a:"بقطعة قماش مبلّلة، ويُترك حتى يجفّ تمامًا."}],seo:{title:r.title,description:r.title}},
   images:[0,1,2].map(i=>({id:pic((Number(r.rank)+i)%14),alt:r.title})),videos:[],bundle:r.kind==="bundle"?[{name:"برطمان زجاجي",quantity:12,image:null},{name:"ملصقات أسماء التوابل",quantity:1,image:null}]:[],
   quantity_offers:r.offer?[{quantity:2,price_minor:Math.round(price*1.8/M[m].unit)*M[m].unit,free_delivery:false},{quantity:3,price_minor:Math.round(price*2.55/M[m].unit)*M[m].unit,free_delivery:false}]:[],
   sale:r.sale_price_minor?{price_minor:r.sale_price_minor,ends_at:r.sale_ends_at,was_price_minor:r.was_price_minor}:null,free_delivery:r.free_delivery,delivery_included:r.delivery_included,stock_signal:r.rank===4?"low":null,
   daily:r.rank===3||r.rank===9?{kind:"price",quantity:1,ends_at:dayEnd.toISOString()}:null};}
 if(fn==="public_store_offers")return {market:m,release:"owner_approved",free_delivery:{threshold_minor:priceOf(m,299)},delivery_included:[id(6)],
  bundles:[{id:id(501),slug:"set-hair-care",title:"طقم العناية بالشعر",price_minor:priceOf(m,175),tagline:"كل ما يحتاج إليه شعركِ في طقم واحد",theme:"hair-care",free_delivery:true,items:[{listing_id:id(3),quantity:1},{listing_id:id(9),quantity:1}]},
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
 if(fn==="order_checkout_state")return {market:m,checkout:process.env.QA_CHECKOUT==="on"};
 return null; // public_editorial_page, public_market_facts and anything else: nothing stored
}
const cartOf=m=>JSON.stringify({lines:[{kind:"item",listing_id:id(1),slug:"milk-frother",title:base_products[0][1],image:pic(0),quantity:2},{kind:"item",listing_id:id(3),slug:"hair-dryer-brush",title:base_products[2][1],image:pic(2),quantity:1},
 {kind:"bundle",bundle_id:id(502),slug:"set-kitchen-start",title:"طقم بداية المطبخ",image:pic(0),quantity:1}]});
const pages=[
 ["chooser",()=>"/",{}],["home",m=>"/"+m,{}],["section",m=>"/"+m+"/c/kitchen",{}],["section-empty",m=>"/"+m+"/c/fashion",{empty:true}],
 ["product",m=>"/"+m+"/p/hair-dryer-brush",{}],["product-quantity",m=>"/"+m+"/p/milk-frother",{}],["product-bundle",m=>"/"+m+"/p/spice-jars",{}],["product-missing",m=>"/"+m+"/p/not-here",{}],
 ["set",m=>"/"+m+"/set/set-hair-care",{}],["offers",m=>"/"+m+"/offers",{}],["offers-today",m=>"/"+m+"/offers/today",{}],["offers-today-empty",m=>"/"+m+"/offers/today",{noDaily:true}],
 ["cart",m=>"/"+m+"/cart",{cart:true}],["cart-empty",m=>"/"+m+"/cart",{}],["checkout",m=>"/"+m+"/checkout",{cart:true}],
 ["search",m=>"/"+m+"/search?q="+encodeURIComponent("طقم"),{}],["search-empty",m=>"/"+m+"/search?q="+encodeURIComponent("دراجة"),{}],
 ["story",m=>"/"+m+"/story",{}],["shipping",m=>"/"+m+"/info/shipping-returns",{}],["privacy",m=>"/"+m+"/info/privacy",{}],["terms",m=>"/"+m+"/info/terms",{}],["help",m=>"/"+m+"/help",{}],
 ["order",m=>"/"+m+"/order/YM-12345",{}],["load-error",m=>"/"+m+"/c/home",{fail:true}],
].filter(p=>!onlyPages.length||onlyPages.includes(p[0]));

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
 return [...new Set(problems)];
}
(async()=>{
 const browser=await chromium.launch({headless:true});
 const report=[];
 for(const m of markets)for(const width of [390,1280])for(const [name,url,opt] of pages){
  if(name==="chooser"&&m!==markets[0])continue;
  const label=(name==="chooser"?"all":m)+"-"+name+"-"+width;
  const context=await browser.newContext({viewport:{width,height:width===390?844:900},deviceScaleFactor:1,locale:"ar"});
  const page=await context.newPage();
  await page.addInitScript(([key,cart,set])=>{try{if(set)localStorage.setItem(key,cart);localStorage.setItem("yawmiyati.consent","denied");}catch{}},["yawmiyati.cart.v1."+m,cartOf(m),!!opt.cart]);
  await page.route(/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|[a-z.]*posthog\.com|[a-z0-9.]*sentry\.io)\//,r=>r.abort());
  await page.route(/\/media\/p\//,r=>{const n=parseInt(r.request().url().slice(-17,-5),10)||0;return r.fulfill({status:200,contentType:"image/webp",body:pictures[n%pictures.length]});});
  await page.route(/\/rest\/v1\/rpc\/[a-z_0-9]+/,async r=>{
   const fn=r.request().url().split("/rpc/")[1].split("?")[0];let body={};try{body=JSON.parse(r.request().postData()||"{}");}catch{}
   if(opt.fail&&fn==="public_catalog")return r.fulfill({status:503,contentType:"application/json",body:"{}"});
   let data=answer(fn,body,body.p_store||m);
   if(opt.noDaily&&fn==="public_daily_offers")data=null;
   if(opt.empty&&fn==="public_catalog")data=data.filter(x=>!x.approved_category_slugs.includes("fashion"));
   return r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify(data)});
  });
  await page.route(/\/(rest|functions)\/v1\//,r=>r.request().method()==="OPTIONS"?r.fulfill({status:204,headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"}}):r.fallback());
  try{
   await page.goto(base+url(m),{waitUntil:"domcontentloaded",timeout:40000});
   await page.waitForLoadState("networkidle",{timeout:15000}).catch(()=>{});
   await page.waitForTimeout(900);
   await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,2500))]));
   const problems=await page.evaluate(inspect);
   await page.screenshot({path:path.join(out,label+".png"),fullPage:true,animations:"disabled"});
   if(name==="home"||name==="chooser"){await page.screenshot({path:path.join(out,label+"-top.png"),animations:"disabled"});
    const menu=page.locator("header details > summary").first();
    if(name==="home"&&await menu.count()){await menu.click().catch(()=>{});await page.waitForTimeout(300);await page.screenshot({path:path.join(out,label+"-countries.png"),animations:"disabled"});}}
   report.push({label,problems});
   if(problems.length)console.log("PROBLEMS "+label+"\n  - "+problems.join("\n  - "));else console.log("ok "+label);
  }catch(e){report.push({label,problems:["could not load: "+String(e).slice(0,160)]});console.log("FAILED "+label+": "+String(e).slice(0,160));}
  await context.close();
 }
 await browser.close();
 fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(report,null,1));
 const bad=report.filter(r=>r.problems.length);
 console.log(`\n${report.length} pages checked, ${bad.length} with problems. Screenshots: ${out}`);
 if(bad.length&&process.env.QA_STRICT==="true")process.exit(1);
})();
