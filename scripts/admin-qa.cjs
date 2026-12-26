/* The OLDER owner page (/admin/details, the fallback; the short page is checked by admin-simple-qa.cjs) in a real browser at 1280 px and 390 px, signed in with QA FIXTURES ONLY.
   Every request to the database is answered here from invented data (no supplier cost, no real product); nothing is
   written anywhere and no live service is contacted. It checks: the three steps are there in order, the queue shows
   every kind of card with its two buttons, nothing scrolls sideways, "Details" is closed, and saves screenshots under
   docs/qa/. Run: bun run dev --host 127.0.0.1 --port 4173, then node scripts/admin-qa.cjs */
const {chromium}=require("playwright");
const fs=require("node:fs");
const path=require("node:path");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:4173";
const out=path.join(process.cwd(),"docs","qa");
const now=Date.now(),iso=ms=>new Date(now+ms).toISOString(),H=3600e3;
const page1={title:"مرتبة التدليك الحراري لكامل الجسم",benefit_line:"استرخاء بعد يوم طويل، في بيتك.",description:"مرتبة تدليك بعشر نقاط اهتزاز وخاصية التدفئة، تُفرد على السرير أو الأريكة وتُطوى بعد الاستخدام.",
 bullets:["عشر نقاط اهتزاز موزعة على الظهر والساقين","خاصية تدفئة لمنطقة الظهر","جهاز تحكم بيد واحدة","تُطوى وتُحفظ بسهولة"],specs:[{label:"عدد نقاط الاهتزاز",value:"10"},{label:"طريقة التشغيل",value:"كهرباء"}],
 faq:[{q:"هل يمكن استخدامها على الأريكة؟",a:"نعم، تُفرد على أي سطح مستوٍ."}],issues:[]};
const item=(id,title,price,profit,extra={})=>({product_id:id,variation_id:0,title,family_key:null,offer_kind:"single",category:"wellness",stage:"selected",prefilter_score:5,score:5,economics:{},research:null,
 decision:{state:"priced",price_minor:price,profit_delivered_minor:profit,margin_on_price_pct:Math.round(profit/price*1000)/10,expected_profit_usd:Math.round(profit/375*0.32*100)/100,competitor_cheapest_minor:Math.round(price*1.08),competitor_cheapest_retailer:"Amazon.sa",needs_owner_review:false,notes:[]},
 content:{...page1,title},merchandising:null,reasons:[],flags:[],cost_microusd:31000,owner_decision:null,...extra});
const budget={month:"2026-11",limit_microusd:30e6,spent_microusd:2.9e6,brain_microusd:2.9e6,assistant_microusd:0,reserved_microusd:0.21e6,today_microusd:0.39e6,remaining_microusd:26.89e6,reached:false};
const fixtures={
 owner_home:{store:"sa",visible:true,checkout:false,sync:{last_sync_at:iso(-52*H),max_age_hours:72,hours_left:20,products:4161},on_store:{products:8,visible:8},
  builds:[{id:"b-run",stage:"research",status:"running",progress:{target:5,researched:0,cost_microusd:0,waiting:{for:"research",products:11,since:iso(-600e3)}},error:null,created_at:iso(-H),updated_at:iso(-60e3),finished_at:null,budget_stop:null,build:{target:5},waiting:0},
   {id:"b-ready",stage:"review",status:"awaiting_review",progress:{target:2,content_written:2,cost_microusd:96000},error:null,created_at:iso(-5*H),updated_at:iso(-4*H),finished_at:iso(-4*H),budget_stop:null,build:{target:2},waiting:2}],
  budget,store_today_microusd:0.39e6,store_daily_cap_microusd:10e6,health:{checked_at:iso(-3*H),trigger:"deploy",ok:true,results:[]},
  store_speed:{ok:true,visible:true,serving:"prepared",products:8,build_ms:420,age_seconds:35,last_error:null,last_error_at:null,last_good_served_24h:1,failed_24h:0},
  test_orders:[{order_number:"SA-4821907",created_at:iso(-2*H),deleted_at:iso(166*H),would_do:"allow",would_reasons:[],total_minor:42700,total_usd:113.87,products:[{quantity:1,title:"مرتبة التدليك الحراري لكامل الجسم"}]},
   {order_number:"SA-1930442",created_at:iso(-26*H),deleted_at:iso(142*H),would_do:"hold",would_reasons:["invalid_name"],total_minor:11700,total_usd:31.2,products:[{quantity:2,title:"منظّم أدراج من القماش، 6 قطع"}]}]},
 brain_analysis_page:[item(101,"مرتبة التدليك الحراري لكامل الجسم",39900,8700),item(102,"منظّم أدراج من القماش، 6 قطع",8900,2100,{content:{...page1,title:"منظّم أدراج من القماش، 6 قطع",issues:["spelling"]}})],
 store_check:{store:"sa",checked_at:iso(-1*H),products_on_store:60,visible:55,counts:{no_quantity_deal:34,weak_main_picture:13,set_not_described:11},
  sections:[{category:"home",visible:7,thin:true},{category:"wellness",visible:17,thin:false}],
  products:[{listing_id:"l1",slug:"x-1",title:"مرتبة التدليك الحراري لكامل الجسم",sku:"S1",problems:["weak_main_picture","no_quantity_deal"],price_usd:106.4,profit_usd:22.1,margin_pct:21}]},
 brain_brief:{day:"2026-11-30",created_at:iso(-4*H),days:["2026-11-30"],price_changes_waiting:1,offers_waiting:1,paused:[],autopilot_enabled:false,daily_loop_enabled:true,
  proposals:[{id:"p-add-1",kind:"add_product",ref:"1",title:"قطّاعة خضار يدوية",why:"New at Taager, stock is moving fast.",data:{},status:"proposed",day:"2026-11-30"},{id:"p-add-2",kind:"add_product",ref:"2",title:"حافظة طعام للأطفال",why:"Taager's delivered share is high.",data:{},status:"proposed",day:"2026-11-30"},
   {id:"p-ret-1",kind:"retire_product",ref:"3",title:"وشاح ساتان",why:"No order in 30 days and 400 visits.",data:{},status:"proposed",day:"2026-11-30"}],
  brief:{headline:"Last 14 days: 23 orders, 9 delivered, $61 profit from delivered orders.",sold:{orders_placed:23,delivered:9,open:6,delivered_profit_usd:61,top:[]},refusals:{refused:5,returned:1,unreachable:2,cancelled:0,reasons:[],worst:[]},
   sources:[{source:"facebook",visits:1840,orders:15,delivered:6,delivered_profit_usd:41,verdict:""},{source:"instagram",visits:960,orders:8,delivered:3,delivered_profit_usd:20,verdict:""}],
   push_in_ads:[{listing_id:"l1",slug:"s",title:"مرتبة التدليك الحراري",angle:"",creative:"",show_price_usd:106,show_offer:"",target_country:"SA",why:"Most add-to-cart per visit and a 22% margin."}]}},
 brain_reprice_list:[{id:"rp1",listing_id:"l2",title:"كرسي استحمام للأطفال",slug:"bath",action:"change",old_price_minor:29900,new_price_minor:27900,reason:"A credible shop now sells it for less.",created_at:iso(-4*H),hidden_now:false,profit_now_minor:4900,profit_new_minor:3200,per_usd:3.75,pricing:{}}],
 brain_offers_list:[{id:"of1",kind:"quantity",status:"proposed",listing_id:"l2",quantity:2,price_minor:49900,price_usd:133.07,slug:"bath",title:"كرسي استحمام للأطفال",items:[],separate_minor:59800,profit_minor:9000,profit_usd:24,profit_if_split_minor:null,profit_if_split_usd:null,problem:null,detail:"2 pieces, she saves 17%.",shown:false,profit_full_usd:20.5,profit_taager_usd:26,taager_discounts_proven:false}],
 brain_daily_offers_list:{today:"2026-11-30",time_zone:"Asia/Riyadh",release:true,stats:[],offers:[{id:"do1",day:"2026-12-01",kind:"markdown",status:"proposed",listing_id:"l1",slug:"s",title:"مرتبة التدليك الحراري",category:"wellness",quantity:1,price_minor:35900,regular_minor:39900,was_price_minor:null,price_usd:95.73,regular_usd:106.4,profit_usd:12.5,profit_full_usd:12.5,profit_taager_usd:null,required_usd:2,margin_pct:15.6,starts_at:null,ends_at:null,problem:null,meta:{why:"One-day price paid from the margin above the floor.",saving_pct:10},decided_via:null,live:false}]},
 taager_facts_overview:{facts:[{id:"f1",key:"delivery_fee",value:{},summary:"Delivery inside Saudi Arabia now costs the customer 30 SAR (was 28).",quote:"رسوم التوصيل داخل المملكة 30 ريالاً",source_path:"/shipping",source_read_at:iso(-52*H),confidence:"high",decision:"pending",previous_value:null,changed_at:iso(-52*H)}],pages:[],guards:null},
 taager_catalog_summary:{skus:4161,with_detail:4161,bundles:120,price_changed_7d:31,missing_from_last_full_sync:null,last_sync:{id:"s",completed_at:iso(-52*H),rows:4161,is_full:true}},
};
// QA_LIVE=true: the real /admin of QA_BASE_URL, signed out. It must show the sign-in form, not scroll sideways, and ask the
// database for nothing an owner may see (no owner function is called without a sign-in).
async function live(){
 const browser=await chromium.launch({headless:true,...(fs.existsSync("/usr/bin/google-chrome")&&!process.env.PLAYWRIGHT_BROWSERS_PATH?{executablePath:"/usr/bin/google-chrome"}:{})});
 const problems=[];
 for(const [w,h] of [[1280,900],[390,844]]){
  const ctx=await browser.newContext({viewport:{width:w,height:h}}),page=await ctx.newPage(),asked=[],errors=[];
  page.on("request",r=>{const m=/\/(rest|functions)\/v1\/(rpc\/)?([a-z0-9_-]+)/.exec(r.url());if(m)asked.push(m[3]);});
  page.on("pageerror",e=>errors.push(String(e).slice(0,160)));
  await page.goto(base+"/admin",{waitUntil:"networkidle",timeout:45000});
  if(!(await page.getByRole("heading",{name:"Owner sign in"}).count()))problems.push(w+": no sign-in form");
  if(asked.length)problems.push(w+": the signed-out page called "+[...new Set(asked)].join(", "));
  if(errors.length)problems.push(w+": page errors: "+errors.join(" | "));
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  if(overflow>1)problems.push(w+": page scrolls sideways by "+overflow+"px");
  fs.mkdirSync(path.join(process.cwd(),"artifacts","design-qa",process.env.QA_LABEL||"now"),{recursive:true});
  await page.screenshot({path:path.join(process.cwd(),"artifacts","design-qa",process.env.QA_LABEL||"now","admin-signed-out-"+w+".png")});
  await ctx.close();
 }
 await browser.close();
 if(problems.length){console.error("PROBLEMS\n"+problems.join("\n"));process.exit(1);}
 console.log("owner page, signed out, on "+base+": sign-in form shown, no owner function called, 0 problems at 1280 px and 390 px");
}
if(process.env.QA_LIVE==="true"){live().catch(e=>{console.error(e);process.exit(1);});return;}
(async()=>{
 const browser=await chromium.launch({headless:true,...(fs.existsSync("/usr/bin/google-chrome")&&!process.env.PLAYWRIGHT_BROWSERS_PATH?{executablePath:"/usr/bin/google-chrome"}:{})});
 const problems=[];
 for(const [w,h] of [[1280,900],[390,844]]){
  const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1});
  await ctx.addInitScript(()=>{try{window.sessionStorage.setItem("yawmiyati-owner-refresh","qa-refresh-token");}catch{}});
  const page=await ctx.newPage();
  const writes=[];
  await page.route(u=>/supabase\.co\//.test(u.href),async route=>{
   const url=new URL(route.request().url());
   if(url.pathname.startsWith("/auth/v1/token"))return route.fulfill({json:{access_token:"qa-access",refresh_token:"qa-refresh-token",expires_in:3600}});
   const m=/\/rest\/v1\/rpc\/([a-z0-9_]+)$/.exec(url.pathname);
   if(m){if(/decide|approve|set_|publish|build/.test(m[1]))writes.push(m[1]);return route.fulfill({json:m[1] in fixtures?fixtures[m[1]]:null});}
   return route.fulfill({json:[]});
  });
  await page.goto(base+"/admin/details",{waitUntil:"networkidle"});
  await page.getByRole("heading",{name:"Approve"}).waitFor({timeout:20000});
  await page.getByText("Approve all").first().waitFor({timeout:20000});
  const steps=await page.locator("section[aria-label^='Step']").evaluateAll(els=>els.map(e=>e.getAttribute("aria-label")));
  if(steps.join("|")!=="Step 1: Update from Taager|Step 2: Approve|Step 3: Results")problems.push(w+": steps are "+steps.join("|"));
  const labels=await page.locator("section[aria-label='Step 2: Approve'] li span.uppercase").allTextContents();
  for(const need of ["Taager rule","Price change","Retire a product","Quantity deal","Daily offer","New product","New products proposed"])if(!labels.some(l=>l.startsWith(need)))problems.push(w+": no card for "+need);
  if(await page.locator("details[open]").count())problems.push(w+": Details is open by default");
  // Session 7: the store's speed and the owner's test orders are in step 3.
  if(await page.locator("[data-store-speed=ok]").count()!==1)problems.push(w+": no store speed line");
  if(await page.locator("[data-test-orders] li").count()!==2)problems.push(w+": the two test orders are not listed");
  if(!(await page.locator("[data-test-orders]").innerText()).includes("held for you"))problems.push(w+": a held test order does not say what a real order would have done");
  if(await page.locator("[data-open-store-test]").getAttribute("target"))problems.push(w+": the test-order link leaves the tab (the owner session is kept per tab)");
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  if(overflow>1)problems.push(w+": page scrolls sideways by "+overflow+"px");
  if(writes.length)problems.push(w+": the page wrote without a click: "+writes.join(","));
  await page.screenshot({path:path.join(out,`owner-home-${w}.png`),fullPage:true});
  // The page preview opens in place.
  await page.getByRole("button",{name:"Read the page"}).first().click();
  await page.locator("article[lang='ar']").first().waitFor();
  await page.locator("article[lang='ar']").first().scrollIntoViewIfNeeded();
  await page.screenshot({path:path.join(out,`owner-home-${w}-page-preview.png`)});
  await ctx.close();
 }
 await browser.close();
 if(problems.length){console.error("PROBLEMS\n"+problems.join("\n"));process.exit(1);}
 console.log("owner page: 0 problems at 1280 px and 390 px; screenshots in docs/qa/owner-home-*.png");
})().catch(e=>{console.error(e);process.exit(1);});
