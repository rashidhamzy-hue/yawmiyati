/**
 * The owner's own test order, walked on a CLOSED store: signed in (a made-up session of this browser tab), product page, cart, order form (and the one-step
 * form where it is on), thank-you page, the look-up by number and phone, in five stores at 390 and 1280 px. And the same pages for a stranger: no form.
 *   BASE=http://127.0.0.1:8703 NODE_PATH=$(npm root -g) node scripts/owner-test-walk.cjs [out folder]
 * BASE is a local shop with ordering OFF (scripts/local-shop, no CHECKOUT_ON). Every order is answered here in the browser: nothing is ever sent.
 * What the server does with such an order is docs/owner-test-orders-test.sql and src/test/owner-test-orders.test.ts.
 */
const {chromium}=require("playwright");
const BASE=process.env.BASE||"http://127.0.0.1:8703",OUT=process.argv[2]||null,STORES=(process.env.STORES||"sa,ae,om,eg,iq").split(",");
const LIVE=process.env.LIVE==="1"; // LIVE=1 BASE=https://souqhana.com: the deployed pages. The session is made up and every call to the order function is answered in the browser.
if(!LIVE&&!/^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(BASE))throw Error("local only, or LIVE=1");
const PHONE={sa:"0512345678",ae:"0501234567",om:"92123456",eg:"01012345678",iq:"07701234567"},TOKEN="made.up.session";
const INTL={sa:"+966512345678",ae:"+971501234567",om:"+96892123456",eg:"+201012345678",iq:"+9647701234567"};
const CORS={"access-control-allow-origin":"*","access-control-allow-headers":"*, authorization, apikey, content-type, x-client-info"};
(async()=>{
 const browser=await chromium.launch(),bad=[],table=[];let steps=0;
 const answer=(r,json)=>r.request().method()==="OPTIONS"?r.fulfill({status:200,headers:CORS}):r.fulfill({status:200,headers:CORS,contentType:"application/json",body:JSON.stringify(json)});
 const walk=async({market,width,way})=>{
  const name=`${market} ${width} ${way}`,ok=(yes,what)=>{steps++;if(!yes){wrong++;bad.push(name+": "+what);}},number=market.toUpperCase()+"-7000001";let wrong=0;
  const ctx=await browser.newContext({viewport:{width,height:width<500?844:800},isMobile:width<500,hasTouch:width<500,locale:"ar",deviceScaleFactor:OUT?2:1,ignoreHTTPSErrors:true}),sent=[];
  const owner=way!=="stranger";if(owner)await ctx.addInitScript(t=>{try{sessionStorage.setItem("yawmiyati-owner-access",JSON.stringify({token:t,exp:Date.now()+3.6e6}));}catch{/* not this page */}},TOKEN);
  const g=await ctx.newPage();g.on("pageerror",e=>ok(false,"page error: "+e.message.slice(0,140)));
  await g.route("**/i/**",r=>r.abort());
  await g.route("**/rest/v1/rpc/order_test_owner",r=>answer(r,{market,owner:r.request().headers().authorization==="Bearer "+TOKEN,store_visible:true,checkout:false}));
  await g.route("**/functions/v1/yawmiyati-order",r=>{if(r.request().method()==="OPTIONS")return answer(r);const b=r.request().postDataJSON();sent.push({b,auth:r.request().headers().authorization});
   return answer(r,b.action==="status"||b.order_number?b.phone===INTL[market]?{status:"ok",order:{order_number:number,status:"placed",steps:[{status:"placed",at:new Date().toISOString()}]}}:{status:"not_found"}
    :{status:"ok",test:true,order_number:number,event_id:b.event_id,subtotal_minor:b.expected_total_minor,delivery_minor:0,total_minor:b.expected_total_minor,currency:"SAR",slugs:["case-video"],pieces:1});});
  // An empty order page sends her back to the cart by itself: that may cut off the next address once.
  const go=async p=>{const to=()=>g.goto(BASE+p,{waitUntil:"load",timeout:45000});await to().catch(async e=>{if(!/ERR_ABORTED/.test(e.message))throw e;await g.waitForTimeout(1500);await to();});await g.waitForTimeout(1200);};
  const side=async w=>ok(await g.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),w+": sideways scroll");
  const shot=async p=>{if(OUT)await g.screenshot({path:`${OUT}/owner-test-${market}-${width}-${way}-${p}.png`,fullPage:p!=="product"});};
  try{
   let product=`/${market}/p/case-video`;
   if(LIVE){await go("/"+market);product=await g.locator('main a[href*="/p/"]').first().getAttribute("href");}
   await go(product);await side("product");
   const refuse=g.getByRole("button",{name:"أرفض"});if(await refuse.count()&&await refuse.first().isVisible())await refuse.first().click();
   if(way==="stranger"){
    ok(await g.locator("#cod-phone").count()===0,"a stranger sees the order form in a closed store");ok(!(await g.locator("main").innerText()).includes("وضع الاختبار"),"a stranger reads about the owner's test");
    await g.locator("[data-add-to-cart]:visible").first().click().catch(()=>{});await g.waitForTimeout(600);await go(`/${market}/checkout`);
    const b=g.locator("[data-submit-order]:visible");ok(!await b.count()||await b.first().isDisabled(),"a stranger could press send in a closed store");ok(!sent.length,"a stranger's order left the page");await go(`/${market}/order/status`);ok(await g.locator("#lookup-number").count()===0,"a stranger is offered a look-up in a closed store");return;
   }
   if(way==="one-step"){await g.locator("#cod-phone").waitFor({timeout:15000}).catch(()=>{});ok(await g.locator("#cod-phone").count()===1,"the one-step form does not open for the owner");if(!await g.locator("#cod-phone").count())return;
    ok(await g.locator("[data-one-step-order] [data-owner-test]").count()===1,"the one-step form does not say that this is a test");}
   else{
    await g.locator("[data-add-to-cart]:visible").first().click();await g.waitForTimeout(600);await go(`/${market}/cart`);await side("cart");
    await g.locator("[data-cart-line]").first().waitFor({timeout:10000}).catch(()=>{});ok(await g.locator("[data-cart-line]").count()>0,"the cart is empty");await shot("cart");
    await go(`/${market}/checkout`);await g.locator("#cod-phone").waitFor({timeout:15000});await g.locator("[data-owner-test]").waitFor({timeout:10000}).catch(()=>{});
    ok(await g.locator("[data-owner-test]").count()===1,"the order page does not say that this is a test");
   }
   for(const [id,v] of [["name","سارة أحمد"],["phone",PHONE[market]],["city","المدينة"],["address","شارع الملك فهد، مبنى 12، شقة 3"]])await g.locator("#cod-"+id).fill(v);
   const region=g.locator("[data-order-region]");if(await region.count())await region.selectOption({index:1});
   await side("form");await shot("form");
   const send=g.locator("[data-submit-order]:visible").first();ok(await send.getAttribute("data-checkout")==="owner-test"||way==="cart","the button is not the owner's test button");
   await send.click();await g.waitForURL(/\/order\//,{timeout:20000}).catch(()=>{});ok(/\/order\//.test(g.url()),"no thank-you page");
   await g.locator("[data-owner-test-order]").waitFor({timeout:10000}).catch(()=>{});ok(await g.locator("[data-owner-test-order]").count()===1,"the thank-you page does not say that it was a test");
   ok((await g.locator("main").innerText()).includes(number),"the thank-you page has no order number");await side("thank-you");await g.waitForTimeout(3000);if(way==="one-step")ok(await g.locator("[data-order-next-steps]").count()===1,"the next steps are missing on the thank-you page");await shot("thanks");
   ok(sent.length===1&&sent[0].auth==="Bearer "+TOKEN,"sent "+sent.length+" times, as "+(sent[0]?.auth??"nobody").slice(0,12));
   await go(`/${market}/order/status`);await g.locator("#lookup-number").waitFor({timeout:10000}).catch(()=>{});ok(await g.locator("#lookup-number").count()===1,"the owner is not offered the look-up in a closed store");
   if(await g.locator("#lookup-number").count()){await g.locator("#lookup-number").fill(number);await g.locator("#lookup-phone").fill(PHONE[market]);await g.locator("[data-lookup-submit]").click();await g.locator("[data-order-lookup=found]").waitFor({timeout:8000}).catch(()=>{});
    ok(await g.locator("[data-order-lookup=found]").count()===1,"the look-up does not show the test order: "+JSON.stringify(sent.at(-1)?.b).replace(/\d{6,}/g,"…"));await side("look-up");await shot("look-up");}
   ok(!sent[0]?.b.consent,"a test order carries a consent");
  }catch(e){ok(false,"stopped: "+String(e.message).split("\n")[0].slice(0,180));}
  finally{table.push([name,!wrong?"right":"WRONG"]);await ctx.close().catch(()=>{});}
 };
 const jobs=STORES.flatMap(market=>[390,1280].flatMap(width=>["cart",...(["sa","ae"].includes(market)?["one-step"]:[]),"stranger"].filter(way=>!process.env.WAY||process.env.WAY===way).map(way=>({market,width,way})))),all=jobs.length;
 await Promise.all(Array.from({length:4},async()=>{for(let j;(j=jobs.shift());)await walk(j);}));
 for(const r of table.sort())console.log(r.join(": "));console.log(`${all} walks, ${steps} checks, ${bad.length} problems`);for(const b of bad)console.log("PROBLEM "+b);
 await browser.close();process.exit(bad.length?1:0);
})();
