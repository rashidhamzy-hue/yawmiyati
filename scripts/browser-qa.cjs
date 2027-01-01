/* Browser-only prelaunch smoke checks. No credentials, real orders or production deploys. */
const {chromium}=require("playwright");
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:4173";
const markets=["sa","ae","om","eg","iq"];
// Labels come from the market dictionary (scripts/qa-labels.ts), never from strings repeated here.
const labels=JSON.parse(require("node:child_process").execFileSync("bun",["scripts/qa-labels.ts"],{encoding:"utf8"}));
const viewports=[320,390,768,1024,1440];
const output=path.join(process.cwd(),"artifacts","browser-qa");
fs.mkdirSync(output,{recursive:true});
async function main(){
 const browser=await chromium.launch({headless:true});
 const failures=[];
 try{
  for(const market of markets){
   for(const width of viewports){
    const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1,ignoreHTTPSErrors:true});
    const label=market+"-"+width;
    page.setDefaultTimeout(7000);
    page.setDefaultNavigationTimeout(15000);
    await page.route(/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com)\//,route=>route.abort());
    // A local run (QA_LOCAL_ONLY=1) asks no outside host: the Worker passes product photos (/media/photo-*, /i/...) on to
    // their own hosts even locally, so those two addresses are answered in the browser with a grey 256 px square.
    if(process.env.QA_LOCAL_ONLY==="1"){const grey={status:200,contentType:"image/png",body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAIAAADTED8xAAAB+0lEQVR42u3TMQ0AAAzDsPLnWC69h2E2hEhJ4bFIgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAATAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMAAYAA4ABwABgADAAGAAMgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAYAAwABgADgAHAAGAAMAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADAAGAAOAAcAAYAAwABgADADXAFkRJtpuhZasAAAAAElFTkSuQmCC","base64")};
     await page.route("**/media/photo-*",route=>route.fulfill(grey));await page.route("**/i/**",route=>route.fulfill(grey));}
    try{
     const response=await page.goto(base+"/"+market,{waitUntil:"domcontentloaded",timeout:30000});
     assert.equal(response?.status(),200,label+": HTTP error");
     await page.locator("h1").first().waitFor({state:"visible",timeout:15000});
     // TanStack Start renders HTML before the client event handlers hydrate.
     await page.waitForLoadState("networkidle",{timeout:12000}).catch(()=>{});
     await page.waitForTimeout(500);
     await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,2500))]));
     const overflow=await page.evaluate(()=>({
       page:document.documentElement.scrollWidth,
       viewport:document.documentElement.clientWidth,
       body:document.body.scrollWidth
     }));
     assert.ok(overflow.page<=overflow.viewport+2,label+": horizontal overflow "+JSON.stringify(overflow));
     assert.equal(await page.getByRole("heading",{level:1}).count(),1,label+": main heading count");
     const schema=await page.locator('script[type="application/ld+json"]').allTextContents();
     assert.ok(schema.some(raw=>JSON.parse(raw)["@graph"]?.some(node=>node["@type"]==="FAQPage")),label+": editorial JSON-LD missing");
     assert.ok((await page.locator('meta[name="robots"]').getAttribute("content"))?.includes("noindex"),label+": noindex missing");
     assert.ok(!schema.some(raw=>/"@type"\s*:\s*"(Product|Offer)"/.test(raw)),label+": commercial schema leaked");
     const hero=page.locator("main > #store-hero:first-child");
     assert.equal(await hero.count(),1,label+": country hero must open the homepage");
     // Today's offers, the sections, the four promises and the first shelf share one column, in this order (owner, 30 Dec 2026:
     // the new look; from 13 Dec the first shelf opened it). What a shopper can tap first, an offer of the day or a section,
     // starts in the first screen.
     assert.equal(await page.locator("#store-hero + div > #discover").count(),1,label+": department discovery must follow hero");
     if(await page.locator("[data-home-first-shelf]").count()){
      assert.equal(await page.locator("#store-hero + div > #discover ~ [data-home-promise] ~ [data-home-first-shelf]").count(),1,label+": the first product shelf must follow the sections and the promises, in the column under the hero");
      assert.ok(await page.locator("#store-hero + div > [data-home-first-shelf] [data-product-tile]").count()>0,label+": the first shelf has no product");
     }
     assert.equal(await page.locator("#store-hero + div > :is(#discover,[data-daily-offers],[data-daily-offers-loading]):first-child").count(),1,label+": the sections, or today's offers above them, open the column");
     {const tap=await page.locator("[data-daily-offer], #discover a").first().boundingBox(),view=page.viewportSize();
      assert.ok(tap&&view&&tap.y<view.height,label+": the first offer or section must start in the first screen (top "+Math.round(tap?.y??-1)+" px)");}
     assert.equal(await page.locator("[data-home-promise]").count(),1,label+": the three promises must appear once");
     // Today's offers sit between the sections and the shelf when the day has approved offers (real from 2 Dec 2026).
     assert.equal(await page.locator("#store-hero + div + #collection").count(),1,label+": product shelf (or today's offers) must follow department discovery");
     if(width===390)await page.screenshot({path:path.join(output,label+"-first-screen.png"),animations:"disabled"});
     const firstDepartment=page.locator("#discover nav a").first();
     assert.ok(await firstDepartment.count(),label+": first department link missing");
     const departmentPhoto=firstDepartment.locator("img");
     assert.ok(await departmentPhoto.count(),label+": department photo missing");
     const firstBox=await firstDepartment.boundingBox();
     // The sections open the column (30 Dec 2026): inside the first screen on a phone, or right under today's offers on a
     // day that has them, and at the top of the second screen on wider ones (where the header also links to them).
     const offersFirst=await page.locator("#store-hero + div > [data-daily-offers]:first-child").count()>0;
     assert.ok(firstBox&&firstBox.y+60<(width<640?(offersFirst?1400:900):1500),label+": department discovery too far down ("+Math.round(firstBox?.y??-1)+" px)");
     const firstShoppingTile=page.locator("[data-home-first-shelf] article a, #collection nav a, #collection article a").first();
     assert.ok(await firstShoppingTile.count(),label+": approved product or editorial browsing tile missing");
     const lovProxyImages=await page.locator('main img[src^="/__l5e/"]').count();
     if(lovProxyImages){
       console.warn("ASSET WARNING "+label+": "+lovProxyImages+" editorial images depend on Lovable asset proxy; see issue #75");
       if(process.env.QA_REQUIRE_PORTABLE_IMAGES==="true")throw Error(label+": non-portable editorial assets");
     }
     const heroSearch=page.getByRole("button",{name:labels[market].heroSearch});
     await heroSearch.click();
     const dialog=page.getByRole("dialog",{name:labels[market].searchDialog});
     await dialog.waitFor({state:"visible"});
     assert.equal(new URL(page.url()).pathname,"/"+market,label+": search navigated away");
     await page.keyboard.press("Escape");
     await dialog.waitFor({state:"hidden"});
     if(width<768){
       const mobileNav=page.getByRole("navigation",{name:labels[market].quickNav});
       assert.ok(await mobileNav.isVisible(),label+": mobile bottom navigation missing");
       // Since 1 Jan 2027 the tab bar has no search tab (its fourth tab is the offers): on a phone search opens from the header's button.
       assert.equal(await mobileNav.locator("[data-tab-offers]").getAttribute("href"),"/"+market+"/offers",label+": the offers tab is missing from the tab bar");
       const headerSearch=page.locator("header [data-header-search]");
       assert.ok(await headerSearch.isVisible(),label+": the header's search button is not shown on a phone");
       assert.equal(await headerSearch.getAttribute("aria-label"),labels[market].openSearch,label+": the header's search button has another name");
       await headerSearch.click();
       await dialog.waitFor({state:"visible"});
       await dialog.getByRole("button",{name:labels[market].searchClose}).click();
       await dialog.waitFor({state:"hidden"});
     }
     if(width===390||width===1440){
       // The sections are pictured by the store's own drawings (30 Dec 2026, /pictures/); a section without one keeps its
       // licensed photograph, served same-origin through the Worker's /media/ route (S1 round 4).
       const editorial=page.locator('main :is(img[src^="/pictures/section-"],img[src^="/media/photo-"])');
       assert.ok(await editorial.count()>=6,label+": incomplete set of section pictures");
       for(const index of [0,1,2]){
         const item=editorial.nth(index);
         await item.evaluate(async(img)=>{
           img.loading="eager";
           await img.decode();
         },{timeout:20000});
         assert.ok(await item.evaluate(img=>img.naturalWidth>0),label+": section picture "+index+" could not decode");
       }
     }
     await page.screenshot({path:path.join(output,label+".png"),fullPage:true,animations:"disabled"});
     if(width===390){
       const policyResponse=await page.goto(base+"/"+market+"/info/shipping-returns",{waitUntil:"domcontentloaded",timeout:30000});
       assert.equal(policyResponse?.status(),200,label+": country policy HTTP error");
       await page.locator("h1").first().waitFor({state:"visible"});
       const text=await page.locator("main").innerText();
       // Owner, 25 Dec 2026: the payment sentence says cash («الدفع نقدًا عند الاستلام»).
       assert.ok(/الدفع (نقدًا )?عند الاستلام/.test(text),label+": local COD guidance missing");
       assert.ok(!text.includes("تاجر"),label+": supplier name leaked into customer policy");
       await page.screenshot({path:path.join(output,label+"-shipping.png"),fullPage:true,animations:"disabled"});
       // Owner, 26 Dec 2026: the brand story is removed. Its old address answers 404 like any unknown address in a store.
       const story=await page.goto(base+"/"+market+"/story",{waitUntil:"domcontentloaded",timeout:30000});
       assert.equal(story?.status(),404,label+": the removed story address must answer 404");

     }
     console.log("PASS "+label+" storefront, overflow, inline search, Escape");
    }catch(e){
     failures.push(label+": "+e.message);
     console.error("FAIL "+label+": "+e.message);
     await page.screenshot({path:path.join(output,label+"-failure.png"),fullPage:true,timeout:10000}).catch(()=>{});
    }finally{await page.close();}
   }
  }
 }finally{await browser.close();}
 if(failures.length)throw Error(failures.length+" browser QA failures:\n"+failures.join("\n"));
 console.log("PASS all "+(markets.length*viewports.length)+" market/viewport combinations");
}
main().catch(e=>{console.error(e);process.exitCode=1;});
