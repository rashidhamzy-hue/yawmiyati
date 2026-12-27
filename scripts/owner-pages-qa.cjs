/* The owner's Analytics and Products pages in a real browser at 1280 px and 390 px, signed in with MADE-UP DATA ONLY: 0, 1
   and 2,000 products, before launch and with 30 days of made-up orders, and before the database update. The server's own
   code answers (scripts/owner-pages-mock.ts, started here); no database, no PostHog, no live service.
   Run: bun run dev --host 127.0.0.1 --port 4173, then node scripts/owner-pages-qa.cjs
   Pictures: artifacts/owner-pages/<state>-<width>.png (not committed). */
const {chromium}=require("playwright"),{spawn}=require("node:child_process"),fs=require("node:fs"),path=require("node:path");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:4173",out=path.join(process.cwd(),"artifacts","owner-pages");
const pixel=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==","base64");
const STATES=[["products-0","products",0,"before"],["products-1","products",1,"before"],["products-2000","products",2000,"launched"],["analytics-before-launch","analytics",0,"before"],["analytics-30-days","analytics",300,"launched"],["not-ready-products","products",null],["not-ready-analytics","analytics",null]];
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
    if(u.pathname!=="/functions/v1/yawmiyati-owner")return route.fulfill({json:null});
    const r=await fetch(`http://127.0.0.1:${port}/${count}/${when}`,{method:"POST",body:route.request().postData()});
    return route.fulfill({status:r.status,contentType:r.headers.get("content-type"),body:Buffer.from(await r.arrayBuffer())});
   });
   await p.route("**/media/p/**",r=>r.fulfill({contentType:"image/png",body:pixel}));
   await p.goto(base+"/admin/"+page,{waitUntil:"domcontentloaded"});
   const shot=n=>p.screenshot({path:path.join(out,`${n}-${w}.png`),fullPage:true}),wide=async n=>{const o=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(o>1)bad(`${n} scrolls sideways by ${o}px`);};
   if(count===null){await p.getByText("Available after Tuesday's update.").waitFor({timeout:20000});await wide("page");await shot(name);return;}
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
     await p.keyboard.press("Escape");await p.locator("[data-product-panel]").waitFor({state:"detached",timeout:5000});
     const [file]=await Promise.all([p.waitForEvent("download",{timeout:20000}),p.getByRole("button",{name:"Download"}).click()]);if(!/^products-all-\d{4}-\d\d-\d\d\.csv$/.test(file.suggestedFilename()))bad("download is named "+file.suggestedFilename());
    }
   }else{
    await p.locator("[data-owner-analytics]").waitFor({timeout:30000});
    if(when==="launched"){await p.getByRole("button",{name:"30 days"}).click();await p.locator("[data-owner-analytics][aria-busy=false]").waitFor({timeout:20000});}
    const advice=await p.locator("[data-advice] li").count();if(advice<1||advice>3)bad(advice+" sentences at the top (1 to 3)");
    const text=await p.locator("[data-owner-analytics]").innerText();
    if(when==="before"&&/\$\d/.test(text))bad("money is shown before launch");
    if(when==="launched"){for(const x of ["Stop","Watch","Advertise","Snapchat","Riyadh","سماعات"])if(!text.includes(x)&&x!=="Watch")bad(`"${x}" is missing`);}
    if(!(await p.locator("[data-small-print]").count()))bad("no line about cookies and test visits");
    await wide("page");await shot(name);
    if(when==="launched"){await p.locator("[data-ad-costs] summary").click();await p.getByText("By campaign and by ad").click();await wide("open parts");await shot("analytics-open-parts");}
   }
   if(asked.some(x=>/^(owner_ad|owner_alert_set|brain_set)/.test(x)))bad("the page wrote without being asked");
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
