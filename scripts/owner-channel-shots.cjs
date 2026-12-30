/* Pictures of the owner channel (docs/handoff/OWNER-CHANNEL-2026-12-27.md), made-up data only, no live service:
   1. every Telegram message type, from the pretend Telegram's own output:  bun scripts/owner-channel-sim.ts --out <file>
   2. the customer message form in the five stores and "Telegram" in the owner's Settings, from the local storefront
      (scripts/local-shop/README.md; the form's calls are answered here).
   ONLY=telegram stops after the first part and needs no storefront.
   Run: SIM=<file> BASE=http://127.0.0.1:4180 node scripts/owner-channel-shots.cjs [out folder] */
const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path");
const out=path.resolve(process.argv[2]||"artifacts/owner-channel"),base=process.env.BASE||"http://127.0.0.1:4180",problems=[];
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const bold=m=>{let h="",at=0;for(const e of m.entities.filter(e=>e.type==="bold").sort((a,b)=>a.offset-b.offset)){h+=esc(m.text.slice(at,e.offset))+"<b>"+esc(m.text.slice(e.offset,e.offset+e.length))+"</b>";at=e.offset+e.length;}return h+esc(m.text.slice(at));};
const bubble=s=>`<figure><figcaption>${esc(s.title)}</figcaption>${s.messages.map(m=>`<div class="m">${bold(m).split("\n").map(l=>`<div dir="auto">${l||"&nbsp;"}</div>`).join("")}</div>${m.keys.map(r=>`<div class="r">${r.map(k=>`<span dir="auto">${esc(k.text)}</span>`).join("")}</div>`).join("")}`).join("")}</figure>`;
const GROUPS=[["1-orders",[2,3,10,16,15]],["2-held-order",[4,5,6,7,8,9]],["3-customer-message",[11,12,13,14]],["4-problems",[17,18,19,20,21,22,23,24,25]],["5-morning-and-approvals",[1,27,26]],["6-commands",[28,29,30,31,33,32]]];
async function telegram(browser){
 const shots=JSON.parse(fs.readFileSync(process.env.SIM,"utf8")),byNo=shots.reduce((m,s)=>{const n=Number(s.name.slice(0,2));return m.set(n,[...(m.get(n)??[]),s]);},new Map()),used=new Set(GROUPS.flatMap(g=>g[1]));
 for(const n of byNo.keys())if(!used.has(n))problems.push("message type "+n+" is in no picture");
 await Promise.all(GROUPS.map(async([name,list])=>{const p=await browser.newPage({viewport:{width:1120,height:100},deviceScaleFactor:2});
  await p.setContent(`<!doctype html><style>body{margin:0}main{padding:20px;background:#8fb3a3;font:15px/1.4 system-ui,"Noto Sans Arabic",sans-serif;columns:3;column-gap:20px;color:#111}figure{margin:0 0 22px;break-inside:avoid}figcaption{font-size:12px;font-weight:700;color:#12372a;margin-bottom:5px}.m{background:#fff;border-radius:14px 14px 14px 4px;padding:9px 12px;overflow-wrap:anywhere;box-shadow:0 1px 1px #0002}.r{display:flex;gap:4px;margin-top:4px}.r span{flex:1;text-align:center;background:#2b5a48cc;color:#fff;border-radius:8px;padding:8px 6px;font-size:14px}</style><main>${list.flatMap(n=>byNo.get(n).map(bubble)).join("")}</main>`);
  await p.locator("main").screenshot({path:path.join(out,`telegram-${name}.png`)});await p.close();}));
}
async function shop(browser,market,width,height,todo){
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,ignoreHTTPSErrors:true}),p=await ctx.newPage(),sent=[];let answer={status:200,json:{status:"saved"}};
 await p.route(u=>/public_customer_form$/.test(u.pathname),r=>r.fulfill({json:true}));await p.route(u=>/yawmiyati-message$/.test(u.pathname),r=>{sent.push(JSON.parse(r.request().postData()));return r.fulfill(answer);});
 const wide=async n=>{const o=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(o>1)problems.push(`${market} ${n} @${width} scrolls sideways by ${o}px`);
  const small=await p.evaluate(()=>[...document.querySelectorAll("[data-customer-message] button,[data-customer-message] input,[data-customer-message] textarea")].filter(e=>e.offsetHeight&&e.offsetHeight<44).length);if(small)problems.push(`${market} ${n} @${width}: ${small} targets under 44 px`);};
 try{
  await todo({p,sent,wide,set:a=>{answer=a;},go:async(u,sel)=>{await p.goto(`${base}/${market}${u}`,{waitUntil:"domcontentloaded"});await p.locator(sel).first().waitFor({timeout:30000});const no=p.getByRole("button",{name:/^(رفض|لا أوافق|لا، شكرًا)/}).first();if(await no.isVisible().catch(()=>false))await no.click();},shot:async(n,l)=>{if(l)await p.addStyleTag({content:"nav.fixed,[data-tab-bar]{display:none!important}"});await p.waitForTimeout(250);await (l??p).screenshot({path:path.join(out,`form-${n}.png`)});}});
 }catch(e){problems.push(`${market} @${width}: ${String(e).split("\n").slice(0,2).join(" ")}`);await p.screenshot({path:path.join(out,`FAILED-${market}-${width}.png`)}).catch(()=>{});}
 finally{await ctx.close();}
}
const PHONE={sa:"0501234576",ae:"0501234576",om:"91234576",eg:"01012345687",iq:"07701234576"};
const fill=async(p,f,m)=>{await f.locator("textarea").fill("وصلني المصباح مكسورًا، وأريد استبداله.");await f.locator("input").nth(0).fill(PHONE[m]);await f.locator("input").nth(1).fill(m.toUpperCase()+"-1234567");};
async function store(browser,m){
 await shop(browser,m,390,1300,async({p,sent,go,shot,wide,set})=>{
  await go("/info/help","#message [data-customer-message=idle]");const f=p.locator("#message [data-customer-message]");await fill(p,f,m);await wide("help");if(m==="sa"||m==="eg")await shot("help-"+m,p.locator("#message"));
  await f.locator("[data-message-submit]").click();await p.getByText("وصلتنا رسالتك، وسنتواصل معك قريبًا.").waitFor({timeout:10000});if(m==="sa")await shot("sent",p.locator("#message"));
  if(sent.length!==1||sent[0].market!==m||sent[0].website!=="")problems.push(m+": the help page sent "+JSON.stringify(sent));
  await go("/info/shipping-returns","[data-info-message] [data-customer-message=folded]");await wide("returns");const s=p.locator("[data-info-section]").filter({has:p.locator("[data-info-message]")});if(m==="ae")await shot("returns-folded",s);
  await p.locator("[data-customer-message=folded]").click();await wide("returns open");if(m==="ae"){await p.locator("[data-message-submit]").click();await shot("mistakes",s);set({status:429,json:{status:"limited"}});await fill(p,p.locator("[data-info-message] [data-customer-message]"),m);await p.locator("[data-message-submit]").click();await p.locator("[data-message-problem=limited]").waitFor({timeout:10000});}
 });
 await shop(browser,m,m==="iq"?1280:390,m==="iq"?800:844,async({p,go,shot,wide})=>{
  await go("/info/help","[data-ask-assistant]");const box=p.locator("[role=dialog] form input").first();
  // The page answers taps once it has woken up (seconds in the development server).
  for(let i=0;i<20&&!(await box.isVisible());i++){await p.locator("[data-ask-assistant]").last().click();await box.waitFor({timeout:1500}).catch(()=>{});}
  await box.fill("وصلني المنتج مكسور");await p.keyboard.press("Enter");await p.locator("[role=dialog] [data-customer-message=idle]").waitFor({timeout:15000});await wide("helper");
  await p.locator("[role=dialog] [data-customer-message] textarea").scrollIntoViewIfNeeded();if(m==="om")await shot("helper-phone");if(m==="iq")await shot("helper-computer");
 });
}
async function settings(browser){
 const none={linked:false,name:null,bot:null,linked_at:null,form:false,questions:false,email:false,waiting:0,messages:0,log:[]},t=n=>new Date(Date.now()-n*36e5).toISOString();
 const on={...none,linked:true,name:"Owner",bot:"YawmiyatiOwnerBot",linked_at:t(30),form:true,messages:1,log:[{at:t(1),you:true,via:"telegram",store:"sa",what:"Send to Taager",subject:"SA-1234567"},{at:t(5),you:true,via:"admin",store:"ae",what:"Cancel",subject:"AE-7654321"},{at:t(20),you:true,via:"telegram",store:"eg",what:"Done",subject:"customer message"}]};
 for(const [name,status] of [["before-update",null],["connect",none],["connected",on]])for(const w of [390,1280]){
  const ctx=await browser.newContext({viewport:{width:w,height:900},deviceScaleFactor:2,ignoreHTTPSErrors:true}),p=await ctx.newPage();await ctx.addInitScript(()=>{try{sessionStorage.setItem("yawmiyati-owner-refresh","qa-refresh-token");}catch{}});
  await p.route(u=>/^\/(rest|auth|functions)\/v1\//.test(u.pathname),r=>{const u=new URL(r.request().url()),fn=u.pathname.split("/").pop(),b=JSON.parse(r.request().postData()||"{}");
   if(u.pathname.startsWith("/auth/"))return r.fulfill({json:{access_token:"qa",refresh_token:"qa-refresh-token",expires_in:3600}});
   if(fn==="owner_channel_status")return status?r.fulfill({json:status}):r.fulfill({status:404,json:{code:"PGRST202"}});if(fn==="yawmiyati-telegram")return r.fulfill({json:b.action==="connect"?{code:"K7M2QX9A",until:new Date(Date.now()+6e5).toISOString(),bot:"YawmiyatiOwnerBot",link:"https://t.me/YawmiyatiOwnerBot?start=K7M2QX9A"}:{bot:true,email:false,questions:false}});
   return r.fulfill({json:null});});
  try{await p.goto(base+"/admin/settings",{waitUntil:"domcontentloaded"});await p.locator("[data-settings]").waitFor({timeout:30000});const box=p.locator("[data-setting=telegram]");await box.waitFor();
   if(name==="before-update")await box.getByText("Available after Tuesday's update.").waitFor();else if(name==="connect"){await box.getByRole("button",{name:"Connect Telegram"}).click();await p.locator("[data-telegram-code]").waitFor();}else{await box.locator("[data-more-of]").click();await box.locator("[data-channel-log] summary").click();}
   const o=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(o>1)problems.push(`settings ${name} @${w} scrolls sideways by ${o}px`);if(w===390||name==="connected")await box.screenshot({path:path.join(out,`settings-${name}${w===390?"":"-computer"}.png`)});
  }catch(e){problems.push(`settings ${name} @${w}: ${String(e).split("\n")[0]}`);await p.screenshot({path:path.join(out,`FAILED-settings-${name}-${w}.png`)}).catch(()=>{});}
  await ctx.close();
 }
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch();
 if(process.env.SIM)await telegram(browser);
 if(process.env.ONLY==="telegram"){await browser.close();if(problems.length){console.error(problems.join("\n"));process.exit(1);}return;}
 const jobs=[()=>settings(browser),...["sa","ae","om","eg","iq"].map(m=>()=>store(browser,m))];
 await Promise.all([0,1].map(async()=>{for(let j;(j=jobs.shift());)await j();}));
 await browser.close();if(problems.length){console.error("PROBLEMS\n"+problems.join("\n"));process.exit(1);}console.log("owner channel: 0 problems; pictures in "+out);
})().catch(e=>{console.error(e);process.exit(1);});
