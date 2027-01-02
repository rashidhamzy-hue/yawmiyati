/* The owner's Analytics and Products pages in a real browser at 1280 px and 390 px, signed in with MADE-UP DATA ONLY: 0, 1
   and 2,000 products, before launch and with 30 days of made-up orders, and before the database update. The server's own
   code answers (scripts/owner-pages-mock.ts, started here); no database, no PostHog, no live service.
   Run: bun run dev --host 127.0.0.1 --port 4173, then node scripts/owner-pages-qa.cjs
   Pictures: artifacts/owner-pages/<state>-<width>.png (not committed). */
const {chromium}=require("playwright"),{spawn}=require("node:child_process"),fs=require("node:fs"),path=require("node:path");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:4173",out=path.join(process.cwd(),"artifacts","owner-pages");
const pixel=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==","base64");
const STATES=[["products-0","products",0,"before"],["products-1","products",1,"before"],["products-2000","products",2000,"launched"],["analytics-before-launch","analytics",0,"before"],["analytics-30-days","analytics",300,"launched"],["marketing-before","marketing",0,"before"],["marketing-30-days","marketing",300,"launched"],["settings-off","settings",0,"before"],["settings-on","settings",0,"launched"],["not-ready-settings","settings",null],["not-ready-products","products",null],["not-ready-marketing","marketing",null],["not-ready-analytics","analytics",null]];
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const mock=spawn("bun",["scripts/owner-pages-mock.ts"],{stdio:["ignore","pipe","inherit"]});
 const port=await new Promise((ok,no)=>{mock.stdout.on("data",d=>{const m=/ready (\d+)/.exec(String(d));if(m)ok(m[1]);});mock.on("exit",()=>no(Error("the stand-in stopped")));setTimeout(()=>no(Error("the stand-in did not start")),20000);});
 const browser=await chromium.launch({headless:true}),problems=[],facts=[];
 async function check(w,h,[name,page,count,when]){
  const bad=m=>problems.push(`${name} @${w}: ${m}`),ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,acceptDownloads:true}),p=await ctx.newPage(),errors=[],asked=[];
  try{
   await ctx.addInitScript(()=>{try{window.sessionStorage.setItem("yawmiyati-owner-refresh","qa-refresh-token");}catch{}});
   p.on("pageerror",e=>errors.push(String(e).slice(0,160)));
   await p.route(u=>/^\/(rest|auth|functions)\/v1\//.test(u.pathname),async route=>{
    const u=new URL(route.request().url());
    if(u.pathname.startsWith("/auth/"))return route.fulfill({json:{access_token:"qa",refresh_token:"qa-refresh-token",expires_in:3600}});
    asked.push(u.pathname.split("/").pop()+":"+route.request().postData());
    // Before the update the function does not exist: the browser's call fails, and the database answers "no such function".
    if(count===null)return u.pathname.startsWith("/functions/")?route.abort("failed"):route.fulfill({status:404,json:{code:"PGRST202"}});
    // Recall: one product stopped earlier, two orders, and the finder's suggestions (made up).
    const call=u.pathname.split("/").pop(),old=[{recall:"r1",at:new Date(Date.now()-7200000).toISOString(),reason:"The plug gets hot",ended_at:null,items:[{store:"sa",sku:"QA1",title:"سخان ماء كهربائي صغير"},{store:"eg",sku:"QA2",title:"سخان ماء"}],orders:2}];
    if(call==="owner_recalls")return route.fulfill({json:count===2000?old:[]});
    if(call==="owner_recall_find")return route.fulfill({json:["sa","ae","eg"].map((store,i)=>({store,sku:"QA"+i,title:"سخان ماء كهربائي صغير قابل للحمل",image:null,itself:!i,likely:i<2,recalled:false}))});
    // The campaign cards: a plan, and a week of posts (made up, in the shape owner_campaign answers).
    if(call==="owner_campaign"){const what=JSON.parse(route.request().postData()||"{}").p_what,w=["Mon 18 Jan, 21:00: Picture post","Mon 18 Jan, 21:00: Story","Tue 19 Jan, 21:00: Reel","Tue 19 Jan, 21:00: Story"];return route.fulfill({json:what==="calendar"?{says:"A draft of the next seven days. Posting is off: nothing is asked and nothing goes out.",rows:w.map((t,i)=>({title:t+", Saudi Arabia",says:t.endsWith("Reel")?"An open place. It needs a finished video.":"كيف أختار السعة المناسبة لعائلتي حين أشتري قدرًا كهربائيًا جديدًا؟",state:i===2?"Open":"Draft"}))}:what==="plan"?{says:"No credit yet. Write to the bot, for example: Snapchat coupon, $500, valid 30 days from 20 January."}:{}});}
    if(call==="owner_recall")return route.fulfill({json:{recall:"r2",stopped:2}});
    if(call==="yawmiyati-order-send")return route.fulfill({json:{people:[{store:"sa",order:"SA-1000001",at:new Date().toISOString(),state:"shipped",pieces:2,name:"سارة",phone:"+966500000000",why:null},{store:"eg",order:"EG-1000002",at:new Date().toISOString(),state:"sent",pieces:1,name:null,phone:null,why:"site"}]}});
    if(call==="owner_product_place")return route.fulfill({json:"done"});
    if(call==="owner_picture_score")return route.fulfill({json:"never_promoted"});
    if(u.pathname.startsWith("/rest/")){const r=await fetch(`http://127.0.0.1:${port}/rpc/${u.pathname.split("/").pop()}/${when}`);return route.fulfill({json:await r.json()});}
    if(u.pathname!=="/functions/v1/yawmiyati-owner")return route.fulfill({json:null});
    const r=await fetch(`http://127.0.0.1:${port}/${count}/${when}`,{method:"POST",body:route.request().postData()});
    return route.fulfill({status:r.status,contentType:r.headers.get("content-type"),body:Buffer.from(await r.arrayBuffer())});
   });
   await p.route("**/media/p/**",r=>r.fulfill({contentType:"image/png",body:pixel}));
   await p.goto(base+"/admin/"+page,{waitUntil:"domcontentloaded"});
   const shot=n=>p.screenshot({path:path.join(out,`${n}-${w}.png`),fullPage:true}),wide=async n=>{const o=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(o>1)bad(`${n} scrolls sideways by ${o}px`);};
   if(page==="settings"){
    await p.locator("[data-settings]").waitFor({timeout:30000});
    if(count!==null)for(const id of ["tracking","rates"])await p.locator(`[data-more-of=${id}]`).click({timeout:20000});
    if(count===null){await p.getByText("Dollar rates").waitFor({timeout:20000});if(await p.locator("[data-dollar-rates]").count())bad("ads settings are shown before the update");await wide("settings");await p.locator("[data-settings]").screenshot({path:path.join(out,`${name}-${w}.png`)});return;}
    const rates=p.locator("[data-dollar-rates]");await rates.getByText(/of 260 shown/).waitFor({timeout:20000});await wide("settings");
    const small=await p.evaluate(()=>[...document.querySelectorAll("[data-dollar-rates] :is(button,input)")].filter(e=>e.offsetHeight&&e.offsetHeight<44).map(e=>e.textContent||e.name));if(small.length)bad("targets under 44 px: "+small.join(", "));
    const measuring=p.locator("[data-tracking-settings]");await measuring.locator("[data-tracking]").first().waitFor({timeout:20000});if(await measuring.locator("[data-tracking]").count()!==8)bad("eight measuring switches expected");
    if(when==="before"&&await measuring.getByText("on",{exact:true}).count())bad("a measuring switch is on before the owner turned it on");await measuring.screenshot({path:path.join(out,`${name}-measuring-${w}.png`)});
    if(when==="launched")await rates.screenshot({path:path.join(out,`${name}-rates-${w}.png`)});
    if(asked.some(x=>/^(owner_ads_set:|owner_rate_set|brain_set)/.test(x)))bad("the page wrote without being asked");return;
   }
   if(count===null){await p.getByText("Available after the next update.").first().waitFor({timeout:20000});await wide("page");await shot(name);return;}
   if(page==="marketing"){
    await p.locator("[data-campaign=plan]").waitFor({timeout:20000}).catch(()=>bad("the campaign card is missing"));
    await p.locator("[data-more-of=ads]").click({timeout:20000});const ads=p.locator("[data-ads-settings]");await ads.waitFor({timeout:20000});await p.locator("[data-ad-costs]").waitFor({state:"attached",timeout:20000});
    if(when==="before"&&await ads.locator("[data-ads-limit] input").evaluateAll(all=>all.some(i=>i.value)))bad("an amount is filled in before the owner gave one");
    await ads.screenshot({path:path.join(out,`${name}-ads-${w}.png`)});
    if(when==="launched"){await p.getByRole("button",{name:"30 days"}).click();await p.locator("[data-ad-table=videos]").waitFor({timeout:20000});}
    while(await p.locator("[data-fold]:not([open])").count())await p.locator("[data-fold]:not([open]) > summary").first().click();
    if(when==="launched"){const text=await p.locator("[data-owner-marketing]").innerText();for(const x of ["Stop","Advertise","Results by product","Results by video","Ready","Missing"])if(!text.includes(x))bad(`"${x}" is missing`);
     for(const t of ["products","videos"])await p.locator(`[data-ad-table=${t}]`).screenshot({path:path.join(out,`table-${t}-${w}.png`)});await p.locator("[data-ad-costs] summary").click();}
    await wide("ads");await shot(name);
    const small=await p.evaluate(()=>[...document.querySelectorAll("[data-owner-marketing] :is(button,input,select,summary)")].filter(e=>e.offsetHeight&&e.offsetHeight<44&&e.type!=="checkbox").map(e=>e.textContent||e.name));if(small.length)bad("targets under 44 px: "+small.join(", "));
    await p.getByRole("tab",{name:"Content"}).click();await p.locator("[data-videos]").waitFor({timeout:10000});await wide("content");await shot(name+"-content");
    await p.getByRole("tab",{name:"Links"}).click();await p.getByLabel("Name",{exact:true}).fill("Lunch box 1");const link=await p.locator("[data-link]").innerText();if(!/utm_source=instagram&utm_medium=organic&utm_campaign=posts-\d{4}-\d\d&utm_content=lunch-box-1$/.test(link))bad("the link is "+link);await wide("links");await shot(name+"-links");
    if(asked.some(x=>/^(owner_ad_(spend|target)|owner_ads_set:)/.test(x)))bad("the page wrote without being asked");return;
   }
   if(page==="products"){
    await p.locator("[data-total]").filter({hasText:/^[\d,]+ products?/}).waitFor({timeout:30000});
    const rows=p.locator(w>=640?"[data-product]":"[data-product-card]"),n=await rows.count();
    if(n!==Math.min(50,count))bad(`${n} rows for ${count} products`);
    await wide("list");await shot(name);
    if(count===0&&!(await p.getByText("No products in the store yet.").count()))bad("no honest empty line");
    if(count===2000){
     await p.screenshot({path:path.join(out,`${name}-top-${w}.png`)});
     await p.getByRole("button",{name:"Next"}).click();await p.getByText("Page 2 of 40").waitFor({timeout:10000});
     await p.getByLabel("Search by name, Taager ID or SKU").fill("QAEG00004");await p.locator("[data-total]").filter({hasText:/^1 product/}).waitFor({timeout:10000});
     await p.getByLabel("Search by name, Taager ID or SKU").fill("");await p.locator("[data-total]").filter({hasText:"2,000 products"}).waitFor({timeout:10000});
     if(w>=640)await p.locator("[data-view=hidden]").click();else await p.getByLabel("Quick view",{exact:true}).selectOption("hidden");
     await p.locator("[data-total]").filter({hasNotText:/2,000|updating/}).waitFor({timeout:10000});await rows.first().getByRole("button").click();
     await p.locator("[data-price-story] li").first().waitFor({timeout:10000});if(!(await p.locator("[data-hidden-why]").count()))bad("a hidden product does not say why");
     await wide("panel");await p.screenshot({path:path.join(out,`product-panel-${w}.png`)});
     // A hidden product has no place; one on sale says its place and why, and takes the owner's word.
     if(await p.locator("[data-product-place]").count())bad("a hidden product has a place");
     await p.keyboard.press("Escape");await p.locator("[data-product-panel]").waitFor({state:"detached",timeout:5000});
     if(w>=640)await p.locator("[data-view=all]").click();else await p.getByLabel("Quick view",{exact:true}).selectOption("all");
     await p.locator("[data-total]").filter({hasText:"2,000 products"}).waitFor({timeout:10000});await rows.first().getByRole("button").click();
     await p.locator("[data-place-why]").waitFor({timeout:10000});await wide("place");await p.locator("[data-product-place]").screenshot({path:path.join(out,`place-${w}.png`)});
     await p.getByRole("button",{name:"Show first"}).click();await p.getByText(/^Saved\. The store shows it/).waitFor({timeout:10000});if(!asked.some(x=>x.startsWith("owner_product_place:")&&x.includes('"first"')))bad("show first was not sent");
     await p.locator("[data-product-place] select").selectOption("5");await p.getByText(/^Not changed: this product/).waitFor({timeout:10000});
     await p.locator("[data-recall-open]").click();await p.locator("[data-recall-form]").scrollIntoViewIfNeeded();await wide("recall form");if(!(await p.locator("[data-recall-now]").isDisabled()))bad("a recall without a reason");
     const flat=await p.locator("[data-recall-form] label,[data-recall-form] button").evaluateAll(all=>all.filter(e=>e.offsetHeight&&e.offsetHeight<44).length);if(flat)bad(flat+" small targets in the recall form");
     await p.getByLabel(/Why\?/).fill("The plug gets hot");await p.screenshot({path:path.join(out,`recall-form-${w}.png`)});
     p.once("dialog",d=>d.dismiss());await p.locator("[data-recall-now]").click();if(asked.some(x=>x.startsWith("owner_recall:")))bad("recalled without a yes");
     p.once("dialog",d=>d.accept());await p.locator("[data-recall-now]").click();await p.getByText(/^Stopped in Saudi Arabia, UAE/).waitFor({timeout:10000});
     await p.keyboard.press("Escape");await p.locator("[data-product-panel]").waitFor({state:"detached",timeout:5000});
     await p.locator("[data-recall-people]").click();await p.locator("[data-recall-list] a[href^=tel]").waitFor({timeout:10000});await wide("recall list");await p.locator("[data-recalls]").screenshot({path:path.join(out,`recalls-${w}.png`)});
     const [file]=await Promise.all([p.waitForEvent("download",{timeout:20000}),p.getByRole("button",{name:"Download"}).click()]);if(!/^products-all-\d{4}-\d\d-\d\d\.csv$/.test(file.suggestedFilename()))bad("download is named "+file.suggestedFilename());
    }
   }else{
    await p.locator("[data-owner-analytics]").waitFor({timeout:30000});
    if(when==="launched"){await p.getByRole("button",{name:"30 days"}).click();await p.locator("[data-owner-analytics][aria-busy=false]").waitFor({timeout:20000});}
    // Closed, the page is short: the advice, the overview and one line a subject. Everything else is behind a tap.
    const high=await p.evaluate(()=>document.documentElement.scrollHeight);facts.push(`${name} @${w}: ${high}px closed`);if(when==="before"&&high>1500)bad(`the closed page is ${high}px high`);
    await p.setViewportSize({width:w,height:high});await p.screenshot({path:path.join(out,`${name}-closed-${w}.png`)});await p.setViewportSize({width:w,height:h});
    while(await p.locator("[data-fold]:not([open])").count())await p.locator("[data-fold]:not([open]) > summary").first().click();
    const advice=await p.locator("[data-advice] li").count();if(advice<1||advice>3)bad(advice+" sentences at the top (1 to 3)");
    const text=await p.locator("[data-owner-analytics]").innerText();
    if(when==="before"&&/\$\d/.test(text))bad("money is shown before launch");
    if(when==="launched"){for(const x of ["Snapchat","Riyadh","سماعات","Best","Worst"])if(!text.includes(x))bad(`"${x}" is missing`);}
    if(!(await p.locator("[data-small-print]").count()))bad("no line about cookies and test visits");
    const from=p.locator("[data-owner-sources]");await from.locator("[data-sources-store]").first().waitFor({timeout:20000});
    if(when==="launched"){if(!/Cost per delivered order/.test(await from.innerText()))bad("the source table lacks a column");await from.locator("[data-platform-counts] > summary").click();await from.locator("[data-reconcile]").first().waitFor({timeout:20000});}
    await from.screenshot({path:path.join(out,`${name}-sources-${w}.png`)});
    await wide("page");await shot(name);
    if(when==="launched"){await p.getByText("By campaign and by ad").click();await wide("open parts");await shot("analytics-open-parts");}
   }
   if(asked.some(x=>/^(owner_ad_(spend|target)|owner_ads_set:|owner_rate_set|owner_tracking_set:|owner_reconcile_type|owner_alert_set|brain_set)/.test(x)))bad("the page wrote without being asked");
   facts.push(`${name} @${w}: ${await p.evaluate(()=>document.documentElement.scrollHeight)}px high`);
  }catch(e){bad(String(e).split("\n").slice(0,3).join(" "));await p.screenshot({path:path.join(out,`FAILED-${name}-${w}.png`)}).catch(()=>{});}
  finally{if(errors.length)bad("page errors: "+errors.join(" | "));await ctx.close();}
 }
 // Three pages at a time: quick, and light on the machine.
 const jobs=[[1280,800],[390,844]].flatMap(([w,h])=>STATES.map(s=>()=>check(w,h,s)));
 await check(1280,800,STATES[0]).then(()=>{problems.length=0;facts.length=0;}); // the first opening compiles the page
 await Promise.all([0,1,2].map(async()=>{for(let j;(j=jobs.shift());)await j();}));
 await browser.close();mock.removeAllListeners("exit");mock.kill();
 console.log(facts.join("\n"));
 if(problems.length){console.error("PROBLEMS\n"+problems.join("\n"));process.exit(1);}
 console.log("owner pages: 0 problems at 1280 px and 390 px; pictures in artifacts/owner-pages/");
})().catch(e=>{console.error(e);process.exit(1);});
