/**
 * The helper's window on small phones and inside TikTok, Snapchat and Instagram: it opens, is asked, answers with products, with the
 * keyboard open and closed, with storage blocked and on an old phone (owner, 31 Dec 2026).
 *   BASE=http://127.0.0.1:8703 NODE_PATH=$(npm root -g) node scripts/helper-window-walk.cjs [out folder]
 * It checks: nothing sticks out sideways, the field and the send button stay in the free part above the keyboard, the last answer can be read,
 * a closed window covers no order button, the page stands where it stood, no error, and nothing of the window is loaded before the page stands.
 * BASE is a local shop (scripts/local-shop/README). No order and no message is sent.
 */
const {chromium}=require("playwright");
const BASE=process.env.BASE||"http://127.0.0.1:8703",OUT=process.argv[2]||null;
if(!/^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(BASE))throw Error("local only");
const AND="Mozilla/5.0 (Linux; Android 13; SM-A135F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/127.0.6533.103 Mobile Safari/537.36";
const IOS="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const APPS={"tiktok-android":AND+" trill_350003 BytedanceWebview/d8a21c6","snapchat-iphone":IOS+" Snapchat/12.92.0.40 (like Safari/8617.2, panda)","instagram-android":AND+" Instagram 340.0.0.22.109 Android (33/13; 450dpi; 1080x2208; samsung; SM-A135F)"};
const SIZES=[[320,454],[360,560],[390,664]],KEYBOARD=270,ASK={sa:"ابغى قطاعة خضار",om:"أريد مكنسة",eg:"عايز هدية لأمي"};
(async()=>{
 const browser=await chromium.launch(),bad=[];let steps=0;const jobs=[];
 for(const app of Object.keys(APPS))for(const [i,size] of SIZES.entries())jobs.push({app,size,mode:["plain","blocked","keyboard-pans"][(i+Object.keys(APPS).indexOf(app))%3],market:Object.keys(ASK)[i]});
 const walk=async({app,size:[w,h],mode,market})=>{
  const name=`${app} ${w}x${h} ${mode} ${market}`,ok=(yes,what)=>{steps++;if(!yes)bad.push(name+": "+what);};
  const ctx=await browser.newContext({viewport:{width:w,height:h},userAgent:APPS[app],isMobile:true,hasTouch:true,deviceScaleFactor:1,locale:"ar"});
  if(mode==="blocked")await ctx.addInitScript(()=>{for(const k of ["localStorage","sessionStorage"])Object.defineProperty(window,k,{get(){throw new DOMException("blocked","SecurityError");}});});
  const p=await ctx.newPage(),loaded=[];let stands=false;p.on("pageerror",e=>ok(/unloadhandler/i.test(e.message),"page error: "+e.message.slice(0,140)));p.on("request",r=>{if(!stands&&/ShoppingAssistant-/.test(r.url()))loaded.push(r.url());});
  await p.goto(`${BASE}/${market}`,{waitUntil:"load"});stands=true;await p.waitForTimeout(900);
  const no=p.getByRole("button",{name:"أرفض"});if(await no.count()&&await no.first().isVisible())await no.first().click();
  // A product page: the place where the order button lives.
  const href=await p.evaluate(()=>[...document.querySelectorAll("main a[href*='/p/']")].map(a=>a.getAttribute("href"))[0]);
  if(href){await p.goto(BASE+href,{waitUntil:"load"});await p.waitForTimeout(700);}
  const no2=p.getByRole("button",{name:"أرفض"});if(await no2.count()&&await no2.first().isVisible())await no2.first().click();
  ok(loaded.length===0,"the window's code was loaded before the page stood");
  await p.evaluate(()=>window.scrollTo(0,300));await p.waitForTimeout(150);const stood=await p.evaluate(()=>window.scrollY);
  const covered=()=>p.evaluate(()=>[...document.querySelectorAll("main .btn-primary,[data-buy-bar] .btn-primary,.fixed .btn-primary")].filter(b=>{const r=b.getBoundingClientRect();return r.width&&r.top>=0&&r.bottom<=innerHeight&&!b.disabled;}).filter(b=>{const r=b.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return t&&!!t.closest("[data-shopping-assistant]");}).length);
  ok(await covered()===0,"the closed helper lies on an order button");
  const tab=p.locator("[data-tab-ask]");if(await tab.count()&&await tab.first().isVisible())await tab.first().click();else await p.evaluate(()=>window.dispatchEvent(new CustomEvent("yawmiyati:assistant")));
  const sheet=p.locator(".ym-assistant-sheet");await sheet.waitFor({timeout:8000}).catch(()=>{});ok(await sheet.count()===1,"the window did not open");if(await sheet.count()!==1){await ctx.close();return;}
  await p.waitForTimeout(400);
  /** The part of the screen the keyboard leaves free, and where the field and its button stand in it. */
  const fits=(what)=>p.evaluate(()=>{const f=document.querySelector(".ym-assistant-sheet form").getBoundingClientRect(),s=document.querySelector(".ym-assistant-sheet").getBoundingClientRect(),x=document.querySelector("[data-assistant-close]").getBoundingClientRect(),box=document.querySelector(".ym-assistant-sheet [aria-live]"),v=window.__vv||{height:innerHeight,offsetTop:0};
   return {field:f.bottom<=v.offsetTop+v.height+1&&f.top>=v.offsetTop,wide:s.right<=innerWidth+1&&s.left>=-1&&box.scrollWidth<=box.clientWidth+1,close:x.top>=v.offsetTop-1&&x.width>=44&&x.height>=44,talk:Math.round(box.clientHeight)};}).then(r=>{ok(r.field,what+": the field is not in the free part");ok(r.wide,what+": something sticks out sideways");ok(r.close,what+": the close button is out of reach");ok(r.talk>=90,what+`: only ${r.talk} px left for the talk`);});
  await fits("open");
  const input=p.locator(".ym-assistant-sheet form input"),send=p.locator(".ym-assistant-sheet form button");
  ok(await input.evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=16,"the field is under 16 px: an iPhone zooms in");
  // The keyboard: Android gives the page a shorter screen; an iPhone keeps the screen and moves the visible part.
  if(mode==="keyboard-pans")await p.evaluate(k=>{const v=window.visualViewport,height=innerHeight-k;window.__vv={height,offsetTop:40};Object.defineProperty(v,"height",{configurable:true,get:()=>height});Object.defineProperty(v,"offsetTop",{configurable:true,get:()=>40});v.dispatchEvent(new Event("resize"));},Math.min(KEYBOARD,h-250));
  else await p.setViewportSize({width:w,height:Math.max(230,h-KEYBOARD)});
  await p.waitForTimeout(250);await fits("keyboard open");
  await input.fill(ASK[market]);await send.click();
  await p.waitForFunction(()=>document.querySelectorAll("[data-assistant-message=assistant]").length>1&&!document.querySelector(".ym-assistant-sheet [aria-busy]"),null,{timeout:9000}).catch(()=>ok(false,"no answer"));
  await p.waitForTimeout(500);await fits("answered");
  ok(await p.evaluate(()=>{const box=document.querySelector(".ym-assistant-sheet [aria-live]").getBoundingClientRect(),a=[...document.querySelectorAll("[data-assistant-message=assistant]")].pop().getBoundingClientRect();return a.top<box.bottom-20&&a.bottom>box.top+20;}),"the answer is not in view");
  if(OUT)await p.screenshot({path:`${OUT}/${app}-${w}.png`});
  if(mode==="keyboard-pans")await p.evaluate(()=>{const v=window.visualViewport;delete v.height;delete v.offsetTop;window.__vv=null;v.dispatchEvent(new Event("resize"));});else await p.setViewportSize({width:w,height:h});
  await p.waitForTimeout(250);await fits("keyboard closed");
  await p.locator("[data-assistant-close]").click();await p.waitForTimeout(300);
  ok(await sheet.count()===0,"the window did not close");ok(Math.abs(await p.evaluate(()=>window.scrollY)-stood)<3,"the page moved while the window was open");ok(await covered()===0,"after closing, the helper lies on an order button");
  await ctx.close();
 };
 let next=0;await Promise.all([0,1,2].map(async()=>{while(next<jobs.length){const j=jobs[next++];try{await walk(j);}catch(e){bad.push(j.app+" "+j.size+": "+String(e.message).slice(0,200));}}}));
 await browser.close();for(const b of bad)console.log("PROBLEM",b);console.log(`${jobs.length} walks, ${steps} checks, ${bad.length} problems`);process.exit(bad.length?1:0);
})();
