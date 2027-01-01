/**
 * Walks home, product, order form, cart and thank-you page the way an advertisement's visitor does: with the names of TikTok's, Snapchat's and
 * Instagram's own browsers, small screens, slow internet, blocked storage, the keyboard open, and a phone call in the middle.
 *   BASE=http://127.0.0.1:8703 NODE_PATH=$(npm root -g) node scripts/in-app-walk.cjs [out folder]
 * APPS=tiktok-android,snapchat-iphone walks only those; STORES=sa,om chooses the stores (one with the one-step form, one without).
 * CHROME=/path/to/an/old/chrome walks with that browser itself (docs/handoff/OLD-PHONES.md: 88, 91, 99; PLAIN_NAME=1 for 88, which takes the app's name only at its start); MODES=plain,blocked chooses the ways. The way "old" takes the
 * newer functions away from today's browser; in "plain" and "old" the phone throws the page away during the call.
 * "robot": the robot check is on and its program never finishes. "older": the Worker's copy of the catalogue does not know the product yet, so the page calls
 * it closed; the order server answers with the true total and she confirms it (1 Jan 2027: the button was dead there for ever).
 * BASE is a local shop with ordering on (scripts/local-shop/README, CHECKOUT_ON=1). Every order is answered here in the browser: nothing is ever sent.
 */
const {chromium}=require("playwright");
const BASE=process.env.BASE||"http://127.0.0.1:8703",OUT=process.argv[2]||null,STORES=(process.env.STORES||"sa,om").split(",");
if(!/^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(BASE))throw Error("local only: this walk fills in and sends the order form");
const AND="Mozilla/5.0 (Linux; Android 13; SM-A135F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/127.0.6533.103 Mobile Safari/537.36";
const IOS="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const APPS={
 "tiktok-android":AND+" trill_350003 BytedanceWebview/d8a21c6","tiktok-iphone":IOS+" musical_ly_35.1.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/ar Region/SA",
 "snapchat-android":AND+"Snapchat/12.92.0.40 (SM-A135F; Android 13#1#33; gzip; )","snapchat-iphone":IOS+" Snapchat/12.92.0.40 (like Safari/8617.2, panda)",
 "instagram-android":AND+" Instagram 340.0.0.22.109 Android (33/13; 450dpi; 1080x2208; samsung; SM-A135F)","instagram-iphone":IOS+" Instagram 340.0.0.18.111 (iPhone12,1; iOS 17_5; ar; scale=2.00)"};
// The app's own bars take part of the screen: what is left for the page on a small and on an ordinary phone. The keyboard takes about 270 px more.
const SIZES=[[360,560],[390,664]],KEYBOARD=270;
const PHONE={sa:"0512345678",ae:"0501234567",om:"92123456",eg:"01012345678",iq:"07701234567"};
const MODES=(process.env.MODES||"plain,slow,blocked,old,robot,older").split(",");
// Everything a page's code could ask for that came after iOS 14.5 and Android 88. Taken away before any code of the page runs.
const TAKE_AWAY=()=>{const drop=(o,...names)=>{for(const n of names)try{if(o)delete o[n];}catch{/* not there */}};
 drop(Crypto.prototype,"randomUUID");drop(AbortSignal,"timeout","any");drop(Object,"hasOwn","groupBy");drop(Map,"groupBy");drop(window,"structuredClone","requestIdleCallback","cancelIdleCallback","reportError","CSSLayerBlockRule","BroadcastChannel","scheduler","CompressionStream","DecompressionStream");
 drop(Array.prototype,"at","findLast","findLastIndex","toSorted","toReversed","toSpliced","with");drop(String.prototype,"at","isWellFormed","toWellFormed");drop(Array,"fromAsync");drop(Promise,"withResolvers","try");
 drop(Set.prototype,"union","intersection","difference","symmetricDifference","isSubsetOf","isSupersetOf","isDisjointFrom");drop(HTMLDialogElement.prototype,"showModal");drop(Element.prototype,"checkVisibility");drop(HTMLInputElement.prototype,"showPicker");drop(Document.prototype,"startViewTransition");drop(Navigator.prototype,"locks");};
(async()=>{
 const only=process.env.APPS?.split(",");
 const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME,args:["--no-sandbox",...(process.env.PLAIN_NAME?["--user-agent="+APPS[(process.env.APPS||"tiktok-android").split(",")[0]]]:[])]}:{}),jobs=[],bad=[];let steps=0;
 for(const app of Object.keys(APPS).filter(a=>!only||only.includes(a)))for(const [i,size] of SIZES.entries())for(const mode of MODES)jobs.push({app,size,mode,market:STORES[(i+MODES.indexOf(mode))%STORES.length]});
 // EVERY=1: every app in every chosen store (one of the two sizes each, in turn), and a table at the end. PARALLEL: walks at the same time (4).
 if(process.env.EVERY){jobs.length=0;let n=0;for(const app of Object.keys(APPS).filter(a=>!only||only.includes(a)))for(const market of STORES)for(const mode of MODES)jobs.push({app,size:SIZES[n++%2],mode,market});}
 const all=[...jobs];
 const walk=async({app,size,mode,market})=>{
  const name=`${app} ${size[0]}x${size[1]} ${mode} ${market}`,fail=what=>bad.push(name+": "+what),ok=(yes,what)=>{steps++;if(!yes)fail(what);};
  const ctx=await browser.newContext({viewport:{width:size[0],height:size[1]},...(process.env.PLAIN_NAME?{}:{userAgent:APPS[app]}),isMobile:true,hasTouch:true,deviceScaleFactor:2,locale:"ar",ignoreHTTPSErrors:true});
  if(mode==="blocked")await ctx.addInitScript(()=>{for(const k of ["localStorage","sessionStorage"])Object.defineProperty(window,k,{get(){throw new DOMException("blocked","SecurityError");}});});
  if(mode==="old")await ctx.addInitScript(TAKE_AWAY);
  const g=await ctx.newPage();let sent=[];
  g.on("pageerror",e=>{if(!/unloadhandler/i.test(e.message))fail("page error: "+e.message.slice(0,140));});
  await g.route("**/functions/v1/yawmiyati-order",async r=>{if(r.request().method()==="OPTIONS")return r.fulfill({status:200,headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*, authorization, apikey, content-type"}});const b=r.request().postDataJSON();sent.push(b);await r.fulfill({status:200,headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*"},contentType:"application/json",
   body:JSON.stringify(sent.length===1&&mode==="slow"?{status:"try_again"}:sent.length===1&&mode==="older"&&b.expected_total_minor!==17600?{status:"price_changed",quote:{subtotal_minor:15000,delivery_minor:2600,total_minor:17600}}:{status:"ok",order_number:market.toUpperCase()+"-1000001",event_id:b.event_id,subtotal_minor:b.expected_total_minor,delivery_minor:0,total_minor:b.expected_total_minor,currency:"SAR",slugs:["case-video"],pieces:1,next:"call"})});});
  await g.route("**/i/**",r=>r.abort()); // no visit of this walk in the store's own figures
  if(mode==="slow"){const c=await ctx.newCDPSession(g);await c.send("Network.emulateNetworkConditions",{offline:false,latency:300,downloadThroughput:1.6e6/8,uploadThroughput:75e4/8});}
  if(mode==="robot"){await g.route("**/rest/v1/rpc/public_robot_check",r=>r.fulfill({status:200,headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*, apikey, content-type"},contentType:"application/json",body:JSON.stringify({key:"0x4AAAAAAA",orders:true,messages:true})}));
   await g.route("**/challenges.cloudflare.com/**",()=>{/* never answered */});}
  if(mode==="older")await g.route("**/api/public/view/cart*",r=>r.fulfill({status:200,contentType:"application/json",body:'{"rows":[]}'}));
  const go=async p=>{await g.goto(BASE+p,{waitUntil:"load",timeout:45000});await g.waitForTimeout(mode==="slow"?1800:900);};
  const side=async where=>ok(await g.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),where+": sideways scroll");
  /** Is the middle of this element really what a finger touches? Says what lies over it. */
  const free=(loc)=>loc.evaluate(e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(y<0||y>innerHeight)return "off screen at "+Math.round(y)+" of "+innerHeight;const t=document.elementFromPoint(x,y);
   return !t||e.contains(t)||t.contains(e)?"":"under "+(t.closest("[data-tab-bar],[data-consent],[data-sticky-order],nav,header,[role=dialog]")?.outerHTML??t.outerHTML).slice(0,90);});
  try{
   await go("/"+market);await side("home");
   ok(await g.locator('main a[href*="/p/"]').count()>0,"home: no product");
   await go(`/${market}/p/case-video`);await side("product");
   // The order button is under the thumb from the first screen.
   const first=g.locator("[data-buy-bar] button");
   ok(await first.count()>0,"product: no order button on the first screen");
   if(await first.count()){const f=await free(first);ok(!f,"product: order button "+f);}
   const refuse=g.getByRole("button",{name:"أرفض"});if(await refuse.count()&&await refuse.first().isVisible())await refuse.first().click();
   if(await g.locator("#cod-phone").count()===0){
    await g.locator("[data-add-to-cart]:visible").first().click();await g.locator("[data-early-tap]").waitFor({state:"detached",timeout:20000}).catch(()=>{});await g.waitForTimeout(500);
    await go(`/${market}/cart`);await side("cart");
    await g.locator("[data-cart-line]").first().waitFor({timeout:8000}).catch(()=>{});const full=await g.locator("[data-cart-line]").count()>0;ok(full,"cart: the product she added is gone");
    if(!full)return;
    await go(`/${market}/checkout`);
   }
   await g.locator("#cod-phone").waitFor({timeout:20000}).catch(()=>{});
   if(!await g.locator("#cod-phone").count()){ok(false,"no order form on "+g.url());return;}
   // The keyboard opens: every field stays visible and free while she types.
   const type=async()=>{await g.setViewportSize({width:size[0],height:size[1]-KEYBOARD});
    for(const [id,v] of [["name","سارة أحمد"],["phone",PHONE[market]],["city","الرياض"],["address","شارع الملك فهد، مبنى 12، شقة 3"]]){
     const el=g.locator("#cod-"+id);await el.tap();await g.waitForTimeout(150);const f=await free(el);ok(!f,`keyboard open, ${id}: ${f}`);await el.fill(v);
     if(OUT&&id==="address")await g.screenshot({path:`${OUT}/walk-${name.replace(/\W+/g,"-")}-keyboard.png`});}
    const region=g.locator("[data-order-region]");if(await region.count())await region.selectOption({index:1});};
   await type();
   const send=g.locator("[data-submit-order]:visible").first();
   await send.scrollIntoViewIfNeeded();await g.waitForTimeout(200);{const f=await free(send);ok(!f,"keyboard open, send button: "+f);}
   await g.setViewportSize({width:size[0],height:size[1]});
   // The phone rings: the page is hidden and comes back.
   const other=await ctx.newPage();await other.goto("about:blank");await other.waitForTimeout(300);await other.close();await g.bringToFront();
   // The phone needed the memory and threw the page away: it is read again when she comes back.
   if(mode==="plain"||mode==="old"){await g.reload({waitUntil:"load"});await g.locator("#cod-phone").waitFor({timeout:20000}).catch(()=>{});await g.waitForFunction(()=>document.querySelector("#cod-name")?.value,null,{timeout:8000}).catch(()=>{});
    ok(await g.locator("#cod-phone").inputValue()===PHONE[market],"after the page was thrown away: the phone she typed is gone");
    ok(await g.evaluate(()=>!Object.keys(localStorage).some(k=>JSON.stringify(localStorage.getItem(k)).includes("سارة"))&&!window.name.includes("سارة")),"what she typed is outside this tab's own storage");}
   ok(await g.locator("#cod-address").inputValue()==="شارع الملك فهد، مبنى 12، شقة 3","after the call: the address she typed is gone");
   if(OUT)await g.screenshot({path:`${OUT}/walk-${name.replace(/\W+/g,"-")}-form.png`});
   await send.scrollIntoViewIfNeeded();{const f=await free(send);ok(!f,"send button: "+f);}
   await send.tap();
   if(mode==="older"&&await g.locator("[data-order-notice]").waitFor({timeout:8000}).then(()=>1,()=>0)+sent.length>1&&!/\/order\//.test(g.url())){ok(await g.locator("#cod-name").inputValue()==="سارة أحمد","after the new total: the form is empty");await send.tap();}
  if(mode==="slow"){await g.locator("[data-order-notice]").waitFor({timeout:15000}).catch(()=>{});ok(await g.locator("#cod-name").inputValue()==="سارة أحمد","after a lost answer: the form is empty");await send.tap();}
   await g.waitForURL(/\/order\//,{timeout:20000}).catch(()=>{});ok(/\/order\//.test(g.url()),"the order did not reach its page");
   await g.waitForFunction(n=>document.querySelector("main")?.innerText.includes(n)||[...document.querySelectorAll("main input")].some(i=>i.value.includes(n)),market.toUpperCase()+"-1000001",{timeout:15000}).catch(()=>{});await side("thank-you");
   // Also where storage is refused: the thank-you itself, never "we did not find this order".
   ok(await g.locator("[data-order-placed]").count()===1,"thank-you: the page does not know this order");
   ok(!await g.evaluate(()=>{try{return Object.keys(sessionStorage).some(k=>k.includes("typed"));}catch{return false;}})&&!(await g.evaluate(()=>window.name)).includes("سارة"),"after the order: what she typed is still kept");
   const shown=await g.locator("main").evaluate(m=>m.innerText+" "+[...m.querySelectorAll("input")].map(i=>i.value).join(" "));
   ok(shown.includes(market.toUpperCase()+"-1000001"),"thank-you: the order number is not shown");
   if(mode==="slow")ok(sent.length===2&&sent[0].event_id===sent[1].event_id,"sent again under another id: "+sent.length);
   else if(mode==="older")ok(sent.length<=2&&sent.at(-1).expected_total_minor===17600,"the true total was not confirmed: "+sent.map(x=>x.expected_total_minor));
   else ok(sent.length===1,"sent "+sent.length+" times");
   if(OUT)await g.screenshot({path:`${OUT}/walk-${name.replace(/\W+/g,"-")}-thanks.png`});
  }catch(e){
   // Why the send button did not answer is said here, or the next one has to guess (1 Jan 2027: session L could only say "disabled").
   const why=await g.evaluate(()=>{const b=[...document.querySelectorAll("[data-submit-order]")].find(x=>x.offsetParent);return b?` [send button: disabled=${b.disabled} busy=${b.getAttribute("aria-busy")} ordering=${b.dataset.checkout??document.querySelector("[data-checkout]")?.dataset.checkout} closed=${!!document.querySelector("[data-closed-products]")}]`:"";}).catch(()=>"");
   fail("stopped: "+String(e.message).split("\n")[0].slice(0,160)+why);}finally{await ctx.close().catch(()=>{});}
 };
 await Promise.all(Array.from({length:Number(process.env.PARALLEL||4)},async()=>{for(let j;(j=jobs.shift());)await walk(j);}));
 await browser.close();
 console.log(`${steps} checks, ${bad.length} problems`);
 const by=new Map();for(const b of bad){const [who,...rest]=b.split(": ");const k=rest.join(": ");by.set(k,[...(by.get(k)??[]),who]);}
 for(const [k,who] of by)console.log(`  ${k}   (${who.length}: ${who.slice(0,3).join("; ")}${who.length>3?" …":""})`);
 if(process.env.EVERY)for(const mode of MODES){console.log(`\n| ${mode} | ${STORES.join(" | ")} |\n|---|${STORES.map(()=>"---|").join("")}`);
  for(const app of new Set(all.map(j=>j.app)))console.log(`| ${app} | ${STORES.map(m=>{const j=all.find(x=>x.app===app&&x.mode===mode&&x.market===m);return bad.some(b=>b.startsWith(`${app} ${j.size[0]}x${j.size[1]} ${mode} ${m}:`))?"PROBLEM":"ordered";}).join(" | ")} |`);}
 process.exitCode=bad.length?1:0;
})();
