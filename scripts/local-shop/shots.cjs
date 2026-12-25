/* Pictures of local pages at 390 and 1280 px: node scripts/local-shop/shots.cjs <name> <path> [<path>…]
   BASE (default http://127.0.0.1:4180). Output: scripts/local-shop/shots/<name>/<path>-<width>.png (not committed). */
const {chromium}=require("playwright");
const fs=require("node:fs"),path=require("node:path");
(async()=>{
 const [name,...paths]=process.argv.slice(2);
 if(!name||!paths.length){console.error("usage: shots.cjs <name> <path>…");process.exit(2);}
 const base=process.env.BASE||"http://127.0.0.1:4180",out=path.join(__dirname,"shots",name);
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch();
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:width===390?844:900},deviceScaleFactor:2,locale:"ar"});
  const page=await ctx.newPage();
  // Never the real database or analytics from a local run.
  await page.route(/supabase\.co|posthog|facebook|\/i\//,r=>r.abort());
  for(const p of paths){
   const [url,selector]=p.split("@");
   await page.goto(base+url,{waitUntil:"networkidle",timeout:60000}).catch(()=>undefined);
   await page.evaluate(()=>document.querySelectorAll("[data-consent],[data-consent-prompt]").forEach(e=>e.remove()));
   await page.waitForTimeout(600);
   const file=path.join(out,(url.replace(/[^a-z0-9]+/gi,"_").replace(/^_|_$/g,"")||"root")+(selector?"_part":"")+"-"+width+".png");
   if(selector){const el=page.locator(selector).first();if(await el.count()){await el.scrollIntoViewIfNeeded();await el.screenshot({path:file});}else console.log("missing",selector,url,width);}
   else await page.screenshot({path:file,fullPage:process.env.FULL==="1"});
   console.log(file);
  }
  await ctx.close();
 }
 await browser.close();
})();
