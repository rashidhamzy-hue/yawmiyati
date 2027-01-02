/* The owner's Home, Orders, Money and Settings (/admin…) in a real browser at 1280 px and 390 px, signed in with MADE-UP OWNER DATA ONLY.
   Every request to the database is answered here from invented figures (no supplier cost, no real product, no real
   order); nothing is written anywhere and no live service is contacted: taager.com itself is a stand-in page served by
   this script. It checks and pictures these states: nothing to do, sync due, products missing (also as a failed
   nightly check), a failed load, after launch; then a mocked Taager tab sends a sync for all five countries through the Live link and waits for the
   acknowledgement. Run: bun run dev --host 127.0.0.1 --port 4173, then node scripts/admin-simple-qa.cjs
   Pictures: artifacts/admin-simple/<state>-<width>.png (not committed). */
const {chromium}=require("playwright");
const fs=require("node:fs");
const path=require("node:path");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:4173";
const {STORES,COUNTRY,STATES,answer,home,iso,H,isDatabase}=require("./owner-mock.cjs");
const out=path.join(process.cwd(),"artifacts","admin-simple");
// The stand-in for the owner's Taager tab: what tools/taager/sync.js does at the end of a run (same message, same
// wait for the acknowledgement), with an invented three-product catalogue per country.
const syncFile=()=>({source:"taager-merchant-sync",version:6,created_at:new Date().toISOString(),countries:STORES.map((m,i)=>({market:m,country:COUNTRY[m],complete:true,started_at:iso(-H),finished_at:iso(0),
 listing:[1,2,3].map(n=>({productId:9000+i*10+n,variantId:90000+i*10+n,sku:"QA"+m.toUpperCase()+n,name:"منتج تجريبي "+n,type:"product",financials:{}})),details:{},errors:[]}))});
const taagerPage=(admin,file)=>`<!doctype html><title>Taager (stand-in)</title><button id="go">sync</button><pre id="log"></pre><script>
let admin=null,lastAck=null;const file=${JSON.stringify(file)};
window.addEventListener('message',e=>{if(admin&&e.source===admin&&e.data&&e.data.type==='ym-taager-ack'){lastAck=e.data;document.getElementById('log').textContent=JSON.stringify(e.data);window.__ack=e.data;window.__ackOrigin=e.origin;}});
document.getElementById('go').onclick=async()=>{admin=window.open(${JSON.stringify(admin)},'ym-admin');
 for(let i=0;i<40&&!lastAck;i++){try{admin.postMessage({type:'ym-taager-sync',file},${JSON.stringify(new URL(admin).origin)});}catch(e){}await new Promise(r=>setTimeout(r,500));}};
</script>`;

(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true});
 const problems=[],facts=[];
 const bad=(w,state,msg)=>problems.push(`${state} @${w}: ${msg}`);
 // QA_WIDTH=1280, 390 or 360 runs one width only, so that both can run side by side.
 for(const [w,h] of [[1280,640],[390,844],[360,740]].filter(([x])=>!process.env.QA_WIDTH||Number(process.env.QA_WIDTH)===x)){
  for(const [name,state] of Object.entries(STATES).filter(([n])=>!process.env.QA_STATE||process.env.QA_STATE.split(",").includes(n))){
   const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,permissions:["clipboard-read","clipboard-write"]});
   await ctx.addInitScript(()=>{try{window.sessionStorage.setItem("yawmiyati-owner-refresh","qa-refresh-token");}catch{}});
   const page=await ctx.newPage(),writes=[],errors=[];
   page.on("pageerror",e=>errors.push(String(e).slice(0,160)));
   await page.route(isDatabase,answer(state,writes));
   // The other pages of the menu, with the same answers: nothing scrolls sideways, every target can be tapped.
   const visit=async(to,mark)=>{await page.goto(base+"/admin/"+to,{waitUntil:"networkidle"});await page.locator(mark).waitFor({timeout:20000});await page.getByText("Reading…").first().waitFor({state:"detached",timeout:20000}).catch(()=>bad(w,name,to+" is still reading"));
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,to+" scrolls sideways by "+wide+"px");};
   const cards=async(...want)=>{const got=await page.locator("[data-setting]").evaluateAll(all=>all.map(c=>c.querySelector("[data-state]").dataset.state));if(got.join()!==want.join())bad(w,name,"the settings say "+got.join());
    const many=await page.locator("[data-setting]").evaluateAll(all=>all.filter(c=>c.querySelector("[data-says]").textContent.length>190).map(c=>c.id));if(many.length)bad(w,name,"too many words on: "+many.join());};
   const picture=async to=>{await page.setViewportSize({width:w,height:Math.max(h,await page.evaluate(()=>document.documentElement.scrollHeight))});await page.screenshot({path:path.join(out,`${to?to+"-":""}${name}-${w}.png`)});await page.setViewportSize({width:w,height:h});};
   if(state.stock)await visit("orders","[data-owner-orders]");else{
   await page.goto(base+"/admin",{waitUntil:"networkidle"});
   await page.locator("[data-owner-simple]").waitFor({timeout:20000});
   await page.getByText("Reading…").first().waitFor({state:"detached",timeout:20000}).catch(()=>{});
   await page.getByRole("button",{name:"Refresh"}).or(page.getByRole("button",{name:"Try again"})).first().waitFor({timeout:20000});
   }
   if(state.problems){
    const block=page.locator("[data-problems]"),said=await block.innerText();for(const need of ["Problems now","My test order did not go through","Saudi Arabia","may not be able to order","62% used","To do:"])if(!said.includes(need))bad(w,name,'the block does not say "'+need+'"');
    if(/Last night/.test(said))bad(w,name,"the night's work is said twice");
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,"scrolls sideways by "+wide+"px");
    if(writes.length||errors.length)bad(w,name,"wrote or failed: "+[...writes,...errors].join(", "));
    await block.screenshot({path:path.join(out,`${name}-${w}.png`)});await ctx.close();continue;
   }
   if(state.held){
    const block=page.locator("[data-held]"),said=await block.innerText();for(const need of ["Taager files I stopped","Egypt","10 times lower","Accept","Throw away","Prices that jumped","120 SAR before, 12 SAR now","no price now","The new price is right"])if(!said.includes(need))bad(w,name,'the block does not say "'+need+'"');
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,"scrolls sideways by "+wide+"px");
    const small=await block.locator("button").evaluateAll(b=>b.filter(x=>x.getBoundingClientRect().height<36).length);if(small)bad(w,name,small+" buttons are too small to tap");
    if(await page.locator("[data-nothing-to-do]").count())bad(w,name,"the page says that nothing needs the owner while a file waits");
    if(writes.length||errors.length)bad(w,name,"wrote or failed: "+[...writes,...errors].join(", "));
    await block.screenshot({path:path.join(out,`${name}-${w}.png`)});await ctx.close();continue;
   }
   if(state.not_sent){
    if(!/not at the order site yet/.test(await page.locator("[data-day]").innerText()))bad(w,name,"Today does not say that an order was not sent");
    await visit("orders","[data-not-sent]");const block=page.locator("[data-not-sent]");if(/\+966|\+20/.test(await block.innerText()))bad(w,name,"a phone is shown before the owner asks");
    await page.locator("[data-show-people]").click();await page.getByText("+966500000000").waitFor({timeout:5000}).catch(()=>bad(w,name,"no phone after the press"));
    const said=await block.innerText();for(const need of ["Orders not sent yet","SA-1000007","Name and phone are deleted in 22 hours. Call now.","Kept for 6 more days.","Try now","Stop this order"])if(!said.includes(need))bad(w,name,'the block does not say "'+need+'"');
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,"scrolls sideways by "+wide+"px");
    const small=await block.locator("button").evaluateAll(b=>b.filter(x=>x.getBoundingClientRect().height<36).length);if(small)bad(w,name,small+" buttons are too small to tap");
    if(await page.locator("[data-nothing-to-do]").count())bad(w,name,"the page says that nothing needs the owner while orders wait");
    if(writes.length||errors.length)bad(w,name,"wrote or failed: "+[...writes,...errors].join(", "));
    await block.screenshot({path:path.join(out,`${name}-${w}.png`)});await ctx.close();continue;
   }
   const text=state.stock?"":await page.locator("[data-owner-simple]").innerText();
   if(state.stock){
    const block=page.locator("[data-stock]"),said=await block.innerText().catch(()=>"");
    for(const need of ["12 running low, 4 closed for now","Taager counted 2 hours ago","Taager cannot fill order SA-1000042","84 orders today","16 left for us","200 promised by Taager"])if(!said.includes(need))bad(w,name,'the stock block does not say "'+need+'"');
    if(await page.locator("[data-stock-store]").count()!==1)bad(w,name,"a store that is off is in the stock block");
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,"scrolls sideways by "+wide+"px");
    if(writes.length||errors.length)bad(w,name,"wrote or failed: "+[...writes,...errors].join(", "));
    await block.screenshot({path:path.join(out,`${name}-${w}.png`)});await ctx.close();continue;
   }
   const menu=await page.getByRole("navigation",{name:w<1024?"Main pages":"Owner pages"}).locator(w<1024?"a,button":"a").evaluateAll(a=>a.map(x=>{const b=x.getBoundingClientRect();return[x.textContent,b.width>=44&&b.height>=44&&b.left>=0&&b.right<=innerWidth];}));
   if(menu.map(x=>x[0]).join()!==(w<1024?"Today,Orders,Chat,Money,More":"Today,Orders,Customers,Products,Money,Marketing,Insights,Settings")||menu.some(x=>!x[1]))bad(w,name,"the menu is "+JSON.stringify(menu));
   const headings=await page.locator("[data-owner-simple] section:not([hidden]) > h2, [data-owner-simple] section:not([hidden]) > div > h2, [data-owner-simple] summary").evaluateAll(all=>all.filter(x=>x.offsetParent&&!x.closest("[data-master-today]")).map(x=>x.textContent));
   if(headings.filter(x=>!/Money must|, (Saudi|UAE|Oman|Egypt|Iraq)/.test(x)).map(x=>x.split("\n")[0].replace(/ ·.*/,"").trim()).join("|")!==[...(w<1280?["Ask the Master"]:[]),"Your day","Your stores"].join("|"))bad(w,name,"parts are "+headings.join("|"));
   for(const gone of ["Approve","Reject","AI budget","build","Store check","brain","Retire"])if(new RegExp("\\b"+gone+"\\b").test(text))bad(w,name,'the page says "'+gone+'"');
   if(await page.locator("details[open]:not([data-master-today] details)").count())bad(w,name,"something is open by default");
   if(!(await page.locator("[data-taager-link] input[type=checkbox]").isChecked()))bad(w,name,"the Live link box is not ticked");
   if(await page.locator("[data-taager-link] li[data-state=waiting]").count()!==5)bad(w,name,"the five countries do not all say Waiting");
   const tasks=await page.locator("[data-task]").count();
   if(tasks>3)bad(w,name,tasks+" tasks (at most 3)");
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
   if(overflow>1)bad(w,name,"scrolls sideways by "+overflow+"px");
   const height=await page.evaluate(()=>document.documentElement.scrollHeight);
   facts.push(`${name} @${w}: ${tasks} task(s), page height ${height}px`);
   if(name==="nothing-to-do"){
    // The Master answers in the chat: beside the page on a laptop, a sheet on a phone, opened by the question itself.
    await page.locator("[data-ready-question]:visible").first().click();const chat=page.locator("[data-chat]");await chat.locator("[data-master-said]").waitFor({timeout:8000}).catch(()=>bad(w,name,"the Master did not answer"));
    if(!/^Source: /.test(await chat.locator("[data-answer-source]").innerText()))bad(w,name,"the answer names no source and time");await page.screenshot({path:path.join(out,`master-chat-${w}.png`)});
    if(w<1280)await chat.getByRole("button",{name:"Close the chat"}).click();
    if(!(await page.locator("[data-nothing-to-do]").count()))bad(w,name,'no friendly line that nothing needs the owner');
    if(await page.locator("[data-for-claude]").count())bad(w,name,"a line for Claude although nothing is wrong");
    const end=await page.locator("#your-stores").evaluate(e=>Math.round(e.closest("section").getBoundingClientRect().bottom+scrollY));
    if(w===1280&&end>h)bad(w,name,`what matters does not fit one ${w}x${h} screen: it ends at ${end}px`);
    if(height>(w===1280?800:1500))bad(w,name,`the page is ${height}px long`);
    if(!text.includes("Ordering is off"))bad(w,name,'nothing says "Ordering is off"');
   }
   if(name==="busy-day"){
    if(!/9 open cases, 1 late/.test(text))bad(w,name,"the open cases are not a task");
    if(await page.locator("[data-figure=orders]").innerText().then(x=>!/21\s+34 on the way/.test(x)))bad(w,name,"today's orders are wrong");
    await picture("");
    await visit("money","[data-owner-money]");await picture("money");
    {const said=(await page.locator("[data-owner-money]").innerText()).replace(/\s+/g," ");for(const need of ["$2,273","$950","$1,323","All stores 205 165 90 20","1 order is not counted"])if(!said.includes(need))bad(w,name,'Money does not say "'+need+'"');if(!/Egypt \$1,545 [\d,]+ EGP \$310 [\d,]+ EGP \$1,235 [\d,]+ EGP/.test(said))bad(w,name,"Egypt does not stand in dollars with the local amount beside them");}
    await visit("settings","[data-settings]");await cards("On","On","On","On","On","On","On","Needs you","Needs you","On","Off","On");await picture("settings");
    // The Master's card: its research is copied from here, and only an answer whose form was checked can be filed.
    await page.locator("[data-more-of=master]").click();if(!await page.getByRole("button",{name:"File it"}).isDisabled())bad(w,name,"a research can be filed before it was checked");if(!await page.locator("[data-master-model]").getByRole("button",{name:"Switch on"}).isDisabled())bad(w,name,"the paid model can be switched on without an exam");
    {const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,"the Master's card scrolls sideways by "+wide+"px");}await page.locator("#master").scrollIntoViewIfNeeded();await picture("master");await page.locator("[data-more-of=master]").click();
    // The dates of the calendar, opened: four forms, nothing sideways.
    await page.locator("#dates summary,#dates button").first().click();if(await page.locator("#dates form").count()!==4)bad(w,name,"the Dates card shows "+await page.locator("#dates form").count()+" dates");await picture("dates");
    for(const b of await page.locator("[data-more-of]").all())await b.click();for(const s of await page.locator("[data-tool] > summary").all())await s.click();await page.waitForTimeout(300);
    const spill=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(spill>1)bad(w,name,"the opened settings scroll sideways by "+spill+"px");await picture("settings-all-open");
    await visit("orders","[data-owner-orders]");
    await page.locator("[data-more-lists] > summary").click();
    await page.getByText(/2 refused, 5 delivered/).waitFor({timeout:5000}).catch(()=>bad(w,name,"no refused deliveries by city"));
    await visit("customers","[data-cases]");
    if(await page.locator("[data-case]").count()!==5)bad(w,name,"not the five most urgent cases");
    await page.locator("[data-case=SA-C100001] summary").click();
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,"opened parts scroll sideways by "+wide+"px");
    const small=await page.locator("[data-case=SA-C100001] button").evaluateAll(b=>b.filter(x=>x.getBoundingClientRect().height<36).length);if(small)bad(w,name,small+" case buttons are too small to tap");
    await page.screenshot({path:path.join(out,`busy-day-open-${w}.png`),fullPage:true});
    page.once("dialog",d=>d.dismiss());await page.locator("[data-step=paid_all]").click();if(writes.length)bad(w,name,"Cancel still wrote");
    await page.locator("[data-case=SA-C100001] [data-step=later]").click();await page.getByText(/SA-C100001: noted/).waitFor({timeout:5000}).catch(()=>bad(w,name,"a step is not confirmed"));
    if(writes.join()!=="owner_case_step")bad(w,name,"wrote "+writes.join());writes.length=0;
    // An e-mail inside its case: the draft, my own words, and one question before it leaves.
    await page.locator("[data-case=EG-C100002] summary").click();const box=page.locator("[data-case=EG-C100002]");await box.locator("[data-draft]").waitFor({timeout:5000}).catch(()=>bad(w,name,"no drafted answer in the case"));
    {const said=await box.innerText();for(const need of ["Sender check failed","1 attachment, see Gmail","Drafted answer","نعتذر عمّا حدث."])if(!said.includes(need))bad(w,name,"the e-mail does not say "+need);}
    await box.getByRole("button",{name:"Change"}).click();if(await box.locator("textarea").count()!==1)bad(w,name,"Change opens no box");await page.screenshot({path:path.join(out,`busy-day-mail-${w}.png`),fullPage:true});await box.getByRole("button",{name:"Keep the draft"}).click();
    {const side=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(side>1)bad(w,name,"an e-mail scrolls sideways by "+side+"px");}
    let asked="";page.once("dialog",d=>{asked=d.message();return d.dismiss();});await box.getByRole("button",{name:"Send",exact:true}).click();if(!asked.includes("أحتاج إلى رقم الطلب")||writes.length)bad(w,name,"the question does not show the text, or Cancel still sent");
    page.once("dialog",d=>d.accept());await box.getByRole("button",{name:"Send",exact:true}).click();await page.getByText(/EG-C100002: the answer leaves/).waitFor({timeout:5000}).catch(()=>bad(w,name,"sending is not confirmed"));if(writes.join()!=="mail_send")bad(w,name,"wrote "+writes.join());writes.length=0;
    if(errors.length)bad(w,name,"page errors: "+errors.join(" | "));await ctx.close();continue;
   }
   if(name==="sync-due"){if(tasks!==1||!/Taager sync due: 20 hours left/.test(text))bad(w,name,"no sync task with the hours left");}
   if(name==="products-missing"){
    if(tasks!==2)bad(w,name,"expected 2 tasks, got "+tasks);
    if(await page.locator('[data-task=missing] a[href="https://taager.com/eg"]').count()!==1)bad(w,name,"no link to taager.com/eg");
    await page.locator("[data-copy-block=eg]").click();
    await page.getByText(/Egypt: block 1 of 3 copied/).waitFor({timeout:10000}).catch(()=>bad(w,name,"block 1 of 3 was not copied"));
    const clip=await page.evaluate(()=>navigator.clipboard.readText()).catch(()=>"");
    if(!/^ym:eg:\d+(,\d+){49}$/.test(clip))bad(w,name,"the copied block is not ym:eg: with 50 ids: "+clip.slice(0,60));
    if((await page.locator("[data-copy-block=eg]").innerText())!=="Copy block 2 of 3")bad(w,name,"the button does not offer block 2 of 3");
   }
   if(name==="missing-last-night"){
    if(await page.locator("[data-task=missing]").count()!==3)bad(w,name,"expected 3 tasks, got "+tasks);
    if(await page.locator("[data-for-claude]").count())bad(w,name,"the missing products are shown a second time, as a line for Claude");
    if((text.match(/Hidden from shoppers until added\./g)||[]).length!==3)bad(w,name,'a task does not say "Hidden from shoppers until added."');
   }
   if(name==="failed-load"){
    if((text.match(/not available/g)||[]).length<2)bad(w,name,'unread stores do not say "not available"');
    if(await page.locator("[data-for-claude]").count()!==1)bad(w,name,'no "Claude has something to fix" line');
    if(await page.locator("[data-nothing-to-do]").count())bad(w,name,'says that nothing needs the owner although two stores could not be read');
    await page.getByRole("button",{name:"Copy for Claude"}).click();
    const clip=await page.evaluate(()=>navigator.clipboard.readText()).catch(()=>"");
    if(!/Oman: the store's status could not be read/.test(clip)||!/price_audit/.test(clip))bad(w,name,"Copy for Claude lacks the details: "+clip.slice(0,120));
    if(/price_audit|statement timeout/.test(text))bad(w,name,"a technical error is shown to the owner");
   }
   if(name==="all-failed"){if(!(await page.getByRole("button",{name:"Try again"}).count()))bad(w,name,"no Try again");}
   if(name==="after-launch"){
    if(tasks!==2)bad(w,name,"expected 2 tasks (held order, broken link), got "+tasks);
    if(!/Egypt\s+Open\s+531\s+7/.test(text)||!/Iraq\s+Ordering off\s+296\s+–/.test(text))bad(w,name,"a store's line is wrong");
   }
   const home=await page.screenshot({fullPage:true});
   if(name==="after-launch"){
    await visit("orders","[data-owner-orders]");const said=await page.locator("[data-orders-line=eg]").innerText();
    {const t=page.locator("[data-test-orders]");await t.scrollIntoViewIfNeeded();const words=await t.innerText();
     for(const need of ["Your test orders","Nothing is sent to Taager","SA-7000001","$41.87","A real one would wait for you because","A real one would go to Taager at once."])if(!words.includes(need))bad(w,name,'the test orders do not say "'+need+'"');
     if(await page.locator("[data-test-store]").count()!==5)bad(w,name,"not five stores to order in");await picture("test-orders");
     for(const g of ["sa","ae","om"])await page.locator(`[data-gate=${g}] summary`).first().click();
     if(await page.locator("[data-gate=sa] [data-no-receiver],[data-gate=ae] [data-no-receiver]").count())bad(w,name,"Saudi Arabia or the UAE offers the no-receiver switch");
     if(!/Quiet opening is on/.test(await page.locator("[data-opening=ae]").innerText())||!/Quiet opening is off/.test(await page.locator("[data-opening=sa]").innerText()))bad(w,name,"the quiet opening is not shown as it is");
     await page.locator("[data-gate=om] [data-opening=om]").scrollIntoViewIfNeeded();await picture("quiet-opening");const before=writes.length;await page.locator("[data-quiet=sa]").click();await page.waitForTimeout(300);if(!writes.slice(before).includes("opening:sa:quiet:true"))bad(w,name,"quiet opening could not be switched on: "+writes.slice(before));writes.splice(before);
     const over=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(over>1)bad(w,name,"the opened gate scrolls sideways by "+over+"px");await visit("settings","[data-settings]");await page.locator("[data-more-of=sync]").click();await page.locator("[data-rhythm-of=ae] summary").click();await page.locator("[data-limits=ae]").waitFor({timeout:8000}).catch(()=>bad(w,name,"the limits are not shown"));
     {const t=await page.locator("#sync").innerText();for(const need of ["Due: Saudi Arabia (a quick sync, about 16 min), Egypt (the products that matter now, about 1 min).","Now: Once a day.","Ads are running.","Only when needed"])if(!t.includes(need))bad(w,name,'the sync card does not say "'+need+'"');}
     const side2=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(side2>1)bad(w,name,"the sync rhythm scrolls sideways by "+side2+"px");await page.locator("#sync").scrollIntoViewIfNeeded();await picture("sync-rhythm");
     const n0=writes.length;await page.locator("[data-rhythm-of=om] select").selectOption("auto");await page.getByText("Oman: Automatic.").waitFor({timeout:8000}).catch(()=>bad(w,name,"the new rhythm is not said"));if(writes.slice(n0).join()!=='sync:om:{"rhythm":"auto"}')bad(w,name,"the rhythm was not saved: "+writes.slice(n0));writes.length=n0;
     await visit("orders","[data-owner-orders]");}
    if(said.replace(/\s+/g," ")!=="Egypt 41 18 18 4")bad(w,name,"the week's orders for Egypt are missing: "+said);
    await page.locator("[data-status-name]").waitFor({timeout:8000}).catch(()=>bad(w,name,"Taager's unknown word is not asked"));
    if(await page.locator("[data-held-order]").count()!==1)bad(w,name,"the held order is not listed");
    await picture("orders");
    for(const s of await page.locator("[data-order-tools] summary").all())await s.click();
    const side=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(side>1)bad(w,name,"the opened order tools scroll sideways by "+side+"px");await picture("orders-tools");
   }
   if(errors.length)bad(w,name,"page errors: "+errors.join(" | "));
   if(writes.length)bad(w,name,"the page wrote without being asked: "+writes.join(","));
   fs.writeFileSync(path.join(out,`${name}-${w}.png`),home);
   if(name==="nothing-to-do"){
    await visit("orders","[data-owner-orders]");if(await page.locator("[data-stock]").count())bad(w,name,"the stock block shows although every store is off");if(await page.locator("[data-nothing-waiting]").count()!==1)bad(w,name,"the Orders page does not say that nothing is waiting");await picture("orders");
    await visit("money","[data-owner-money]");if(/\$0|\b0\b/.test(await page.locator("[data-owner-money]").innerText()))bad(w,name,"Money shows a zero although nothing was ever ordered");await picture("money");
    // Settings: it shows the switches; pressing one asks first, and "Cancel" changes nothing.
    await visit("settings","[data-settings]");await cards("Off","On","Off","On","On","Off","On","On","Off","Off","Off","Off");await picture("settings");
    for(const id of ["stores","telegram"])await page.locator(`[data-more-of=${id}]`).click();
    let asked="";page.once("dialog",d=>{asked=d.message();void d.dismiss();});
    await page.locator("[data-show-hide=sa]").click();
    if(!/Hide the Saudi Arabia store\?/.test(asked))bad(w,name,"hiding a store does not ask first: "+asked);
    // Ordering: every store is off, the question names the store and real customers, and "Cancel" changes nothing.
    let order="";page.once("dialog",d=>{order=d.message();void d.dismiss();});
    await page.locator("[data-ordering=eg]").click();
    if(!/START ordering in Egypt\?/.test(order)||!/Real customers/.test(order))bad(w,name,"starting ordering does not ask clearly: "+order);
    await page.getByText("The store has no e-mail sender yet").waitFor({timeout:5000}).catch(()=>bad(w,name,"the order alert does not say it is off"));
    await page.waitForTimeout(300);
    if(writes.length)bad(w,name,"Cancel still wrote: "+writes.join(","));
    await picture("settings-open");
   }
   await ctx.close();
  }
  // The Live link, with a mocked Taager tab on https://taager.com, for all five countries.
  const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:2});
  await ctx.addInitScript(()=>{try{if(location.hostname!=="taager.com")window.sessionStorage.setItem("yawmiyati-owner-refresh","qa-refresh-token");}catch{}});
  const calls=[];
  const state={home:m=>home(m)};
  await ctx.route(isDatabase,async route=>{let b={};try{b=JSON.parse(route.request().postData()||"{}");}catch{}const fn=(/rpc\/([a-z0-9_]+)$/.exec(route.request().url())||[])[1];if(fn&&/^taager_/.test(fn))calls.push(fn+":"+b.p_store);return answer(state,[])(route);});
  await ctx.route("https://taager.com/**",route=>route.fulfill({contentType:"text/html",body:taagerPage(base+"/admin#taager-link",syncFile())}));
  const taager=await ctx.newPage();
  await taager.goto("https://taager.com/sa");
  const [admin]=await Promise.all([ctx.waitForEvent("page"),taager.locator("#go").click()]);
  await taager.waitForFunction(()=>window.__ack,null,{timeout:60000}).catch(()=>problems.push(`live link @${w}: the Taager tab got no acknowledgement`));
  const ack=await taager.evaluate(()=>({ack:window.__ack,origin:window.__ackOrigin}));
  if(!ack.ack||ack.ack.type!=="ym-taager-ack"||ack.ack.ok!==true)problems.push(`live link @${w}: acknowledgement is ${JSON.stringify(ack.ack)}`);
  if(ack.origin!==new URL(base).origin)problems.push(`live link @${w}: acknowledgement came from ${ack.origin}`);
  for(const m of STORES){
   if(!calls.includes("taager_import_begin:"+m)||!calls.includes("taager_import_rows:"+m)||!calls.includes("taager_import_finish:"+m))problems.push(`live link @${w}: ${m} was not imported (${calls.filter(c=>c.endsWith(":"+m)).join(",")})`);
   if(await admin.locator(`[data-taager-link] li[data-country=${m}][data-state=received]`).count()!==1)problems.push(`live link @${w}: ${m} does not say Received`);
  }
  // A page that is not Taager must be ignored: the same message from the owner page's own origin imports nothing.
  const before=calls.length;
  await admin.evaluate(f=>window.postMessage({type:"ym-taager-sync",file:f},"*"),{...syncFile(),created_at:"other"});
  await admin.waitForTimeout(800);
  if(calls.length!==before)problems.push(`live link @${w}: a message from another origin was imported`);
  facts.push(`live link @${w}: 5 countries imported, acknowledgement ${JSON.stringify(ack.ack).slice(0,90)}…`);
  await admin.screenshot({path:path.join(out,`sync-received-${w}.png`),fullPage:true});
  await ctx.close();
 }
 await browser.close();
 console.log(facts.join("\n"));
 if(problems.length){console.error("PROBLEMS\n"+problems.join("\n"));process.exit(1);}
 console.log("owner short page: 0 problems at 1280, 390 and 360 px; pictures in artifacts/admin-simple/");
})().catch(e=>{console.error(e);process.exit(1);});
