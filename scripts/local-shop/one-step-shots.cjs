/**
 * Pictures and a walk through the one-step order (docs/handoff/ONE-STEP-ORDER.md) on the local shop, in a build made with the
 * switch on: the first screen, the form, the whole page, the thank-you page and, with ORDER_STATUS=delivered in the mock, the rating.
 *   BASE=http://127.0.0.1:8702 node scripts/local-shop/one-step-shots.cjs <out-folder>
 * It types a made-up name and number, sends the order to the stand-in database (nothing real is reached) and fails when a step does not.
 */
const {chromium}=require("playwright"),{mkdirSync}=require("node:fs"),{join}=require("node:path");
const base=process.env.BASE||"http://127.0.0.1:8702",out=process.argv[2]||"one-step-shots",stores=(process.env.STORES||"sa,ae,om,eg,iq").split(",");
const PHONE={sa:["0521345678","0529876543"],ae:["0521345678","0529876543"],om:["92134567","98765432"],eg:["01021345678","01129876543"],iq:["07721345678","07829876543"]};
const slug=process.env.SLUG||"case-quantity";
mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch(),faults=[];
 const one=async(store,width)=>{
  const phone=width<700,ctx=await browser.newContext({viewport:{width,height:phone?844:900},deviceScaleFactor:2,isMobile:phone,hasTouch:phone,locale:"ar",ignoreHTTPSErrors:true}),page=await ctx.newPage();
  const name=s=>join(out,`${store}-${width}-${s}.png`),bad=t=>faults.push(`${store} ${width}: ${t}`);
  page.on("pageerror",e=>bad("script error "+e));
  try{
   await page.goto(`${base}/${store}/p/${slug}`,{waitUntil:"load"});
   await page.waitForSelector("[data-one-step-order] form",{timeout:20000});
   // The consent bar is answered once, as a returning visitor's page looks.
   const no=page.getByRole("button",{name:"أرفض"});if(await no.count())await no.first().click();
   await page.waitForTimeout(400);await page.screenshot({path:name("1-first-screen")});
   const wide=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);if(wide>0)bad(`the page is ${wide} px too wide`);
   if(phone){
    const seen=await page.evaluate(()=>["h1","[data-price]","[data-first-screen-cod]","[data-buy-bar] button"].filter(s=>{const e=document.querySelector(s);if(!e)return true;const r=e.getBoundingClientRect(),bar=document.querySelector("[data-buy-bar]").getBoundingClientRect();return r.height===0||r.top<0||(s.startsWith("[data-buy")?r.bottom>innerHeight:r.bottom>bar.top);}));
    if(seen.length)bad("not on the first screen: "+seen.join(", "));
    await page.locator("[data-buy-bar] button").click();
   }else await page.locator("[data-order-form]").scrollIntoViewIfNeeded();
   await page.waitForTimeout(900);await page.screenshot({path:name("2-form")});
   if(phone&&await page.evaluate(()=>{const r=document.querySelector("[data-buy-bar]").getBoundingClientRect();return r.top<innerHeight-4&&getComputedStyle(document.querySelector("[data-buy-bar]")).visibility!=="hidden";}))bad("the bar covers the form");
   const small=await page.evaluate(()=>[...document.querySelectorAll("[data-one-step-order] :is(input,select,button)")].filter(e=>e.getBoundingClientRect().height<44).length);if(small)bad(small+" targets under 44 px");
   await page.locator("[data-submit-order]").click();await page.waitForTimeout(300);await page.screenshot({path:name("3-missing-fields")});
   await page.fill("#cod-name","سارة أحمد");await page.fill("#cod-phone",PHONE[store][0]);await page.fill("#cod-phone2",PHONE[store][1]);await page.fill("#cod-city","المدينة");await page.fill("#cod-address","حي النخيل، شارع 12، بيت 5");
   const region=page.locator("[data-order-region]");if(await region.count())await region.selectOption({index:1});
   const sum=(await page.locator("[data-door-sum]").innerText()).trim();
   await page.locator("[data-submit-order]").scrollIntoViewIfNeeded();await page.waitForTimeout(300);await page.screenshot({path:name("4-filled")});
   await page.locator("[data-submit-order]").click();await page.waitForURL(/\/order\//,{timeout:20000});
   await page.waitForSelector("[data-order-next-steps]",{timeout:20000});await page.waitForTimeout(900);
   if(!(await page.locator("[data-order-placed]").innerText()).includes(sum))bad("the thank-you page says another amount than "+sum);
   const rating=page.locator("[data-order-rating]");
   if(process.env.RATING==="1"){await rating.waitFor({timeout:10000});await rating.scrollIntoViewIfNeeded();await page.locator("[data-order-rating] label").nth(3).click();await page.waitForTimeout(200);await page.screenshot({path:name("6-rating")});}
   else await page.screenshot({path:name("5-thank-you"),fullPage:true});
  }catch(e){bad(String(e).split("\n")[0]);await page.screenshot({path:name("failed")}).catch(()=>{});}
  await ctx.close();
 };
 const jobs=stores.flatMap(s=>[[s,390],[s,1280]]);
 await Promise.all([0,1,2].map(async()=>{for(let j;(j=jobs.shift());)await one(...j);}));
 await browser.close();
 console.log(faults.length?faults.join("\n"):`${stores.length} stores at 390 and 1280 px: every step worked`);process.exit(faults.length?1:0);
})();
