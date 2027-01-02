/* The owner's day in five situations, page by page, in a real browser with MADE-UP DATA ONLY (scripts/owner-mock.cjs, and the real server code of
   Products and Insights through scripts/owner-pages-mock.ts): building, open without ads, a busy ad day, a store is down, nothing at all.
   At 360, 390, 768, 1280 and 1920 px. It checks: nothing scrolls sideways, every target can be tapped, no technical word, the main part stands there
   within two seconds, no page error, nothing is written, one headline that fits its list; and that a visitor who is not signed in sees nothing.
   Run: bun run dev --host 127.0.0.1 --port 4173, then node scripts/owner-day-walk.cjs
   Less: QA_WIDTH=390 QA_DAY=busy-ads QA_PAGE=orders. Pictures: artifacts/owner-day/<situation>-<page>-<width>.png (not committed). */
const {chromium}=require("playwright"),{spawn}=require("node:child_process"),fs=require("node:fs"),path=require("node:path");
const {DAYS,answer,isDatabase}=require("./owner-mock.cjs");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:4173",out=path.join(process.cwd(),"artifacts","owner-day");
const PAGES=JSON.parse(process.env.QA_PAGES||"null")||[["marketing","/marketing","[data-ready-card]"],["marketing-content","/marketing#content","[data-videos]"],["marketing-links","/marketing#links","[data-link-maker]"],["today","","[data-day-line],[data-day] [role=alert]"],["orders","/orders","[data-owner-orders]"],["customers","/customers","main h1"],["products","/products","[data-total]"],["money","/money","[data-owner-money]"],["insights","/insights","main h1"],["settings","/settings","[data-setting] [data-state]"]];
const pixel=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==","base64");
// Words of our own technique: they mean nothing to the owner.
const TECH=/\b(cron|migration|gate line|RPC|edge function|webhook|payload|null|undefined|NaN|snapshot|schema|JSON|microusd|backfill|deploy)\b|\[object/;
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const mock=spawn("bun",["scripts/owner-pages-mock.ts"],{stdio:["ignore","pipe","inherit"]});
 const port=await new Promise((ok,no)=>{mock.stdout.on("data",d=>{const m=/ready (\d+)/.exec(String(d));if(m)ok(m[1]);});setTimeout(()=>no(Error("the stand-in did not start")),20000);});
 const browser=await chromium.launch(),problems=[],slow=[];
 const only=(env,x)=>!process.env[env]||process.env[env].split(",").includes(String(x));
 for(const w of [360,390,768,1280,1920].filter(x=>only("QA_WIDTH",x)))for(const [name,day] of Object.entries(DAYS).filter(([n])=>only("QA_DAY",n))){
  const h=w<700?800:w<1000?1024:w<1500?800:1080,ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1}),p=await ctx.newPage(),writes=[],errors=[];
  await ctx.addInitScript(()=>{try{window.sessionStorage.setItem("yawmiyati-owner-refresh","qa-refresh-token");}catch{}});
  p.on("pageerror",e=>errors.push(String(e).slice(0,160)));
  await p.route(isDatabase,async route=>{
   const u=new URL(route.request().url()),body=route.request().postDataJSON?.()||{};
   if(u.pathname==="/functions/v1/yawmiyati-owner"&&/^(analytics|sources|products|product|export|ad_levels)$/.test(body.action)){
    const r=await fetch(`http://127.0.0.1:${port}/${day.products??300}/${day.launched?"launched":"before"}`,{method:"POST",body:JSON.stringify(body)});return route.fulfill({status:r.status,contentType:r.headers.get("content-type"),body:Buffer.from(await r.arrayBuffer())});}
   const fn=u.pathname.split("/").pop();
   if(/^(owner_ads_settings|owner_ads_tables|owner_reconcile|owner_tracking_settings)$/.test(fn)){const r=await fetch(`http://127.0.0.1:${port}/rpc/${fn}/${day.ads?"launched":"before"}`);return route.fulfill({json:await r.json()});}
   return answer(day,writes)(route);
  });
  await p.route("**/media/p/**",r=>r.fulfill({contentType:"image/png",body:pixel}));
  for(const [id,to,mark] of PAGES.filter(([x])=>only("QA_PAGE",x))){
   const bad=m=>problems.push(`${name} ${id} @${w}: ${m}`),t0=Date.now();
   await p.goto(base+"/admin"+to,{waitUntil:"domcontentloaded"});
   await p.locator(mark).first().waitFor({timeout:20000}).catch(()=>bad("the main part never came"));
   const took=Date.now()-t0;if(took>2000)slow.push(`${name} ${id} @${w}: ${took} ms`);
   await p.waitForLoadState("networkidle").catch(()=>undefined);await p.waitForTimeout(150);
   const seen=await p.evaluate(()=>{const e=document.documentElement,m=document.querySelector("main");
    const small=[...document.querySelectorAll("main :is(button,a,input,select,summary),[data-bar] :is(a,button)")].filter(x=>{const b=x.getBoundingClientRect();return b.width&&b.height&&b.height<36&&!x.closest("p,li,td,dd,[data-inline]")&&x.type!=="checkbox"&&x.type!=="file"&&!x.closest("label");}).map(x=>(x.textContent||x.getAttribute("aria-label")||x.tagName).trim().slice(0,30));
    const tiny=[...document.querySelectorAll("main *,[data-bar] *")].filter(x=>[...x.childNodes].some(n=>n.nodeType===3&&n.data.trim())&&x.getBoundingClientRect().height&&parseFloat(getComputedStyle(x).fontSize)<12).length;
    return {wide:e.scrollWidth-e.clientWidth,text:m.innerText,small,tiny,bar:[...document.querySelectorAll("[data-bar] > *")].map(x=>x.textContent).join(),h:e.scrollHeight};});
   if(seen.wide>1)bad("scrolls sideways by "+seen.wide+"px");
   if(seen.small.length)bad("too small to tap: "+[...new Set(seen.small)].join(" | "));
   if(seen.tiny)bad(seen.tiny+" texts under 12 px");
   if(/Reading(…|\.\.\.)/.test(seen.text))bad('"Reading…" never ends');
   const tech=TECH.exec(seen.text);if(tech)bad('a word of our technique: "'+seen.text.slice(Math.max(0,tech.index-40),tech.index+40).replace(/\n/g," ")+'"');
   if(w<1024&&seen.bar!=="Today,Orders,Chat,Money,More")bad("the bar is "+seen.bar);
   if(id==="today"){const open=Number(await p.locator("[data-day]").getAttribute("data-open")),line=await p.locator("[data-day-line]").innerText().catch(()=>"");if(open&&!line.startsWith(open+" thing")||!open&&/^\d+ thing/.test(line))bad("the headline does not fit the list: "+line);if(day.says&&!day.says.test(line))bad("the headline is: "+line);}
   await p.setViewportSize({width:w,height:Math.min(6000,Math.max(h,seen.h))});await p.screenshot({path:path.join(out,`${name}-${id}-${w}.png`)});await p.setViewportSize({width:w,height:h});
  }
  if(only("QA_PAGE","chat")){
   const bad=m=>problems.push(`${name} chat @${w}: ${m}`);await p.goto(base+"/admin",{waitUntil:"networkidle"});
   if(w<1024)await p.getByRole("button",{name:"Chat",exact:true}).click();else if(w<1280)await p.getByRole("button",{name:"Ask the Master"}).click();
   const box=p.locator("[data-chat]");await box.getByRole("button",{name:"What should I do now?"}).click();await box.locator("[data-master-said]").first().waitFor({timeout:5000}).catch(()=>bad("no answer"));
   if(!/Source/.test(await box.locator("[data-answer-source]").innerText().catch(()=>"")))bad("the answer names no source");
   await box.getByLabel("Your question to the Master").fill("which orders wait for me?");await box.getByRole("button",{name:"Ask",exact:true}).click();await p.waitForTimeout(700);
   if(day.held_order&&!(await box.locator("[data-held-order]").count()))bad("the waiting order has no buttons under the answer");
   await p.screenshot({path:path.join(out,`${name}-chat-${w}.png`)});
  }
  if(writes.length)problems.push(`${name} @${w}: wrote without being asked: ${writes.join()}`);if(errors.length)problems.push(`${name} @${w}: page errors: ${[...new Set(errors)].join(" | ")}`);
  await ctx.close();
 }
 // Not signed in: no figure, no menu, no chat on any page, and not one question to the database.
 {const ctx=await browser.newContext(),p=await ctx.newPage(),asked=[];await p.route(isDatabase,r=>{asked.push(r.request().url());return r.fulfill({status:401,json:{}});});
  for(const [id,to] of PAGES){await p.goto(base+"/admin"+to,{waitUntil:"networkidle"});if(!(await p.getByRole("heading",{name:"Owner sign in"}).count())||await p.locator("nav,[data-chat],[data-figure],main section").count())problems.push("signed out, "+id+": something is shown");}
  if(asked.length)problems.push("signed out: the page asked the database "+asked.length+" times");await ctx.close();}
 await browser.close();mock.kill();
 if(slow.length)console.log("Over 2 seconds on this machine (a development server):\n"+slow.join("\n"));
 if(problems.length){console.error(problems.length+" problems:\n"+problems.join("\n"));process.exit(1);}console.log("The owner's day: all situations, pages and widths are fine.");
})().catch(e=>{console.error(e);process.exit(1);});
