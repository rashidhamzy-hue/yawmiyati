/**
 * A made-up visit from each platform, from its link to the order, on a local shop: does the right source, campaign, video and click id reach the order,
 * and is every event counted once?
 *   BASE=http://127.0.0.1:8703 NODE_PATH=$(npm root -g) node scripts/visit-source-walk.cjs
 * The shop MUST be built so that its events come here and nowhere else, and runs with ordering on (scripts/local-shop/README, FIXTURES=fixtures-cases CHECKOUT_ON=1):
 *   VITE_YAWMIYATI_POSTHOG_KEY=phc_fake_local VITE_YAWMIYATI_POSTHOG_HOST=http://127.0.0.1:8799 bun run build
 * The walk refuses any other build: a browser's last requests as a page closes cannot be held back from the outside, and with the real key they reached the
 * store's own figures (1 Jan 2027). The order is answered here in the browser. The click ids are invented.
 * Ways: "agrees" and "refuses" the consent question, "silent" (no answer), "blocked" (the app refuses storage). In every way the page is loaded again at the
 * order form, as a phone does that had thrown it away.
 */
const {chromium}=require("playwright"),zlib=require("node:zlib"),http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const SINK="127.0.0.1:8799",ASSETS=path.join(__dirname,"../.output/public/assets");
const BASE=process.env.BASE||"http://127.0.0.1:8703",STORES=(process.env.STORES||"sa,om").split(",");
if(!/^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(BASE))throw Error("local only: this walk sends the order form");
if(!fs.readdirSync(ASSETS).some(f=>f.endsWith(".js")&&fs.readFileSync(path.join(ASSETS,f),"utf8").includes(SINK)))throw Error("this build would send its events to the real project: build it as the top of this file says");
const AND="Mozilla/5.0 (Linux; Android 13; SM-A135F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/127.0.6533.103 Mobile Safari/537.36";
const IOS="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",PHONE="Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.6533.103 Mobile Safari/537.36";
const ad=(source,medium="paid")=>`utm_source=${source}&utm_medium=${medium}&utm_campaign=camp_${source}&utm_content=video_7`;
const paid=source=>({source,medium:"paid",campaign:"camp_"+source,content:"video_7"}),free=(source,medium)=>({source,medium,campaign:null,content:null});
/** name: [browser, referrer, address tags, what the order must say, its click id] */
const VISITS={
 "TikTok ad":[AND+" trill_350003 BytedanceWebview/d8a21c6","https://www.tiktok.com/",ad("tiktok")+"&ttclid=made-up-tiktok-01",paid("tiktok"),{ttclid:"made-up-tiktok-01"}],
 "Snapchat ad":[IOS+" Snapchat/12.92.0.40 (like Safari/8617.2, panda)","",ad("snapchat")+"&ScCid=made-up-snap-0001",paid("snapchat"),{sccid:"made-up-snap-0001"}],
 "Instagram ad":[IOS+" Instagram 340.0.0.18.111 (iPhone12,1; iOS 17_5; ar; scale=2.00)","https://l.instagram.com/",ad("instagram")+"&fbclid=made-up-insta-001",paid("instagram"),{fbclid:"made-up-insta-001"}],
 "Facebook ad":[AND+" [FB_IAB/FB4A;FBAV/470.0.0.0.1;]","https://l.facebook.com/",ad("facebook")+"&fbclid=made-up-face-0001",paid("facebook"),{fbclid:"made-up-face-0001"}],
 "Google ad":[PHONE,"https://www.google.com/",ad("google")+"&gclid=made-up-google-01",paid("google"),{gclid:"made-up-google-01"}],
 "Google search":[PHONE,"https://www.google.com/","",free("google.com","organic"),{}],
 "ChatGPT":[PHONE,"https://chatgpt.com/","utm_source=chatgpt.com",{...free("chatgpt.com","ai_assistant")},{}],
 "TikTok page, bare link":[IOS+" musical_ly_35.1.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/ar Region/SA","","",free("tiktok","referral"),{}],
 "direct":[PHONE,"","",null,{}]};
const WAYS=(process.env.WAYS||"agrees,refuses,silent,blocked").split(","),NUMBER={sa:"0512345678",ae:"0501234567",om:"92123456",eg:"01012345678",iq:"07701234567"};
const CORS={"access-control-allow-origin":"*","access-control-allow-headers":"*, authorization, apikey, content-type"};
/** PostHog's own ways of packing a batch. */
function events(b){
 try{if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);let t=b.toString("utf8");if(t.startsWith("data="))t=decodeURIComponent(t.slice(5));if(!/^[[{]/.test(t))t=Buffer.from(t,"base64").toString("utf8");
  const v=JSON.parse(t);return (Array.isArray(v)?v:v.batch??[v]).filter(e=>e&&e.event);}catch{return [];}
}
(async()=>{
 let exits=0;const visits=new Map(),sink=http.createServer((q,a)=>{const parts=[];q.on("data",d=>parts.push(d));q.on("end",()=>{
  // A page's last requests leave under the browser's own name, so each event says itself whose visit it is: every visit has a host name of its own.
  const left=q.url.startsWith("/batch/")?++exits:0;for(const e of events(Buffer.concat(parts))){e.left=left;const seen=visits.get(/^v(\d+)\./.exec(e.properties?.$host??"")?.[1]);if(seen&&!seen.some(s=>e.uuid&&s.uuid===e.uuid))seen.push(e);}
  a.writeHead(200,{"access-control-allow-origin":q.headers.origin??"*","access-control-allow-credentials":"true","access-control-allow-headers":"content-type","content-type":"application/json"});a.end('{"status":1}');});});
 await new Promise(ok=>sink.listen(8799,"127.0.0.1",ok));
 // The name at the start too: as a page closes, a page's own name is gone and the shop would see a "HeadlessChrome", which it rightly does not count.
 const browser=await chromium.launch({args:["--user-agent="+PHONE]}),bad=[],table=[];let checks=0,n=0;const jobs=[];
 for(const name of Object.keys(VISITS))for(const way of WAYS)jobs.push({name,way,market:STORES[n++%STORES.length]});
 const walk=async({name,way,market})=>{
  const [userAgent,referer,tags,want,clicks]=VISITS[name],ok=(yes,what)=>{checks++;if(!yes)bad.push(`${name}, ${way}, ${market}: ${what}`);};
  const seen=[],id0=String(visits.size+1);visits.set(id0,seen);const SHOP=`http://v${id0}.localhost:${new URL(BASE).port||80}`;
  const ctx=await browser.newContext({viewport:{width:390,height:664},userAgent,isMobile:true,hasTouch:true,locale:"ar",ignoreHTTPSErrors:true});
  // PostHog does not count a browser that says a program drives it.
  await ctx.addInitScript(()=>Object.defineProperty(Navigator.prototype,"webdriver",{get:()=>false}));
  await ctx.addInitScript(()=>{try{Object.defineProperty(Navigator.prototype,"userAgentData",{get:()=>undefined});}catch{/* not there */}});
  if(way==="blocked")await ctx.addInitScript(()=>{for(const k of ["localStorage","sessionStorage"])Object.defineProperty(window,k,{get(){throw new DOMException("blocked","SecurityError");}});});
  const g=await ctx.newPage(),orders=[],other=[];
  g.on("request",r=>{const h=new URL(r.url()).hostname;if(!/^(127\.0\.0\.1|(v\d+\.)?localhost)$/.test(h))other.push(h);});
  await g.route("**/functions/v1/yawmiyati-order",async r=>{if(r.request().method()==="OPTIONS")return r.fulfill({status:200,headers:CORS});const b=r.request().postDataJSON();orders.push(b);
   await r.fulfill({status:200,headers:CORS,contentType:"application/json",body:JSON.stringify({status:"ok",order_number:market.toUpperCase()+"-1000001",event_id:b.event_id,subtotal_minor:b.expected_total_minor,delivery_minor:0,total_minor:b.expected_total_minor,currency:"SAR",slugs:["case-video"],pieces:1,next:"call"})});});
  try{
   await g.goto(`${SHOP}/${market}/p/case-video${tags?"?"+tags:""}`,{waitUntil:"load",...(referer?{referer}:{})});await g.waitForTimeout(700);
   // The answer counts once the page listens; a tap before that is simply tapped again, as she would.
   if(way==="agrees"||way==="refuses")for(let i=0;i<20&&!await g.evaluate(()=>localStorage.getItem("yawmiyati.consent.v1"));i++){await g.locator(way==="agrees"?"[data-consent-accept]":"[data-consent-decline]").first().tap({timeout:2000}).catch(()=>{});await g.waitForTimeout(300);}
   await g.evaluate(()=>window.scrollTo(0,300));
   if(!await g.locator("#cod-phone").count()){
    await g.locator("[data-add-to-cart]:visible").first().click();await g.waitForTimeout(600);
    // By the page's own links, as she does: the ad's address is gone from here on.
    await g.evaluate(m=>{const a=document.querySelector(`a[href="/${m}/cart"]`);a.click();},market);await g.waitForURL(/\/cart/);await g.locator("[data-cart-line]").first().waitFor();
    await g.locator(`main a[href="/${market}/checkout"]:visible`).first().click();await g.waitForURL(/\/checkout/);
   }
   await g.locator("#cod-phone").waitFor();await g.waitForTimeout(900);
   const again=Date.now();await g.reload({waitUntil:"load"});await g.locator("#cod-phone").waitFor();await g.waitForTimeout(500);
   for(const [id,v] of [["name","سارة أحمد"],["phone",NUMBER[market]],["city","الرياض"],["address","شارع الملك فهد، مبنى 12، شقة 3"]])await g.locator("#cod-"+id).fill(v);
   const region=g.locator("[data-order-region]");if(await region.count())await region.selectOption({index:1});
   await g.locator("[data-submit-order]:visible").first().tap();await g.waitForURL(/\/order\//,{timeout:15000});// PostHog sends every three seconds; then a moment more, for a second one that should not come.
   for(let i=0;i<60&&!seen.some(e=>e.event==="order_submitted");i++)await g.waitForTimeout(250);await g.waitForTimeout(3300);
   ok(orders.length===1,"orders sent: "+orders.length);
   const a=orders[0].attribution,last=a.last,got=last&&{source:last.source,medium:last.medium,campaign:last.campaign,content:last.content};
   ok(JSON.stringify(got)===JSON.stringify(want),"the order says "+JSON.stringify(got)+", not "+JSON.stringify(want));
   ok(a.consent===({agrees:"granted",refuses:"denied"}[way]??"unknown"),"consent in the order: "+a.consent);
   // A refusal, and a browser that refuses storage, keep the platform's name and no id. The one-step form is on the ad's own address, so there the id is still in it after the reload.
   const keep=way==="refuses"?{}:clicks,id=way==="blocked"&&!JSON.stringify(a.click_ids).includes("made-up")?{}:keep;
   ok(JSON.stringify(a.click_ids)===JSON.stringify(id),"click ids in the order: "+JSON.stringify(a.click_ids));
   ok(!want||Object.keys(last.click_ids).join()===Object.keys(clicks).join(),"the platform clicked is not named: "+JSON.stringify(last?.click_ids));
   ok(!/\d+\.\d+\.\d+\.\d+/.test(JSON.stringify(orders[0])),"an internet address is in the order");
   ok(!other.length,"something was sent to "+[...new Set(other)]);
   const ours=seen.filter(e=>!/^\$(?!pageview)/.test(e.event)),of=e=>ours.filter(x=>x.event===e),key=e=>{const p=e.properties;return [e.event,p.$pathname,p.slug??"",p.quantity??"",p.order_number??""].join(" ");};
   for(const e of ["product_viewed","checkout_viewed","checkout_started","order_submitted"])ok(of(e).length>=1,"never counted: "+e+" (seen: "+ours.map(x=>x.event)+")");
   ok(of("order_submitted").length===1,"order_submitted counted "+of("order_submitted").length+" times");
   if(market==="om")ok(of("add_to_cart").length===1,"add_to_cart counted "+of("add_to_cart").length+" times");
   // A page loaded again is a new page; inside one page the same thing may be there once only.
   // What a page sent as it was left before PostHog had started (early-exit.ts) came in one message, stamped with the moment of leaving.
   for(const load of new Set(ours.map(e=>e.left||(Date.parse(e.timestamp)<again?"before":"after")))){const part=ours.filter(e=>(e.left||(Date.parse(e.timestamp)<again?"before":"after"))===load);const k=part.filter(e=>!/^products_seen$|^product_scroll$/.test(e.event)).map(key),twice=k.filter((x,i)=>k.indexOf(x)!==i);ok(!twice.length,"counted twice: "+twice);}
   ok(ours.every(e=>(e.properties.ym_last_source??null)===(want?.source??null)),"an event names another source: "+[...new Set(ours.map(e=>e.event+"="+e.properties.ym_last_source))]);
   ok(!/سارة|512345678|الملك فهد/.test(JSON.stringify(seen)),"something she typed is in an event");
   table.push([name,way,market,got?[got.source,got.medium,got.campaign??"-"].join(" / "):"(nothing: direct)",Object.entries(a.click_ids).map(x=>x.join("=")).join()||(last&&Object.keys(last.click_ids).join()+" "+Object.values(last.click_ids).join())||"-",ours.length]);
  }catch(e){ok(false,"stopped at "+g.url()+": "+String(e.message).split("\n")[0].slice(0,200));}
  finally{await ctx.close();}
 };
 await Promise.all(Array.from({length:Number(process.env.PARALLEL||4)},async()=>{for(let j;(j=jobs.shift());)await walk(j);}));
 await browser.close();sink.close();
 console.log("| visit | way | store | in the order | click id | events |\n|---|---|---|---|---|---|");for(const r of table.sort())console.log("| "+r.join(" | ")+" |");
 console.log(`\nVisits: ${table.length}. Checks: ${checks}. Problems: ${bad.length}`);for(const b of bad)console.log("  "+b);
 process.exit(bad.length?1:0);
})();
