/* The offer system in pictures: product, set, cart with two different products, and the top strip, in all five stores,
   at 390 and 1280 px:  node scripts/local-shop/offers-shots.cjs <name>      (the local shop must be running, README.md)
   Output: scripts/local-shop/shots/<name>/<store>-<page>-<width>.png (not committed). STORES=sa,eg limits the stores. */
const {chromium}=require("playwright");
const fs=require("node:fs"),path=require("node:path");
const dir=process.env.FIXTURES?path.resolve(__dirname,process.env.FIXTURES):path.join(__dirname,"fixtures");
const read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),"utf8"));
/** One product with its own page (with a quantity ladder where the store has one) and one set per store. */
const PRODUCT={sa:"108-herbs-indian-hair-oil-250ml-16132",ae:"108-herbs-indian-hair-oil-250ml-21709",om:"3-in-1-vegetable-grater-slicer-11380",eg:"3-in-1-flashlight-desk-lamp-power-bank-11608",iq:"3d-crystal-ball-video-player-17806"};
const SET={sa:"routine-hair-care-2",ae:"routine-hair-care-2",om:"routine-coffee-3",eg:"routine-coffee-2",iq:"routine-relax-2"};
const line=r=>({kind:"item",listing_id:r.listing_id,slug:r.slug,title:r.title,image:r.image??null,quantity:1});
(async()=>{
 const name=process.argv[2];if(!name){console.error("usage: offers-shots.cjs <name>");process.exit(2);}
 const base=process.env.BASE||"http://127.0.0.1:4180",out=path.join(__dirname,"shots",name);fs.mkdirSync(out,{recursive:true});
 const stores=(process.env.STORES||"sa,ae,om,eg,iq").split(","),browser=await chromium.launch();
 const one=async(m,width)=>{
  const rows=read(`public_catalog.${m}.0.json`),set=read(`public_store_offers.${m}.json`).bundles.find(b=>b.slug===SET[m]);
  const first=rows.find(r=>r.slug===PRODUCT[m])??{...read(`public_catalog_detail.${m}.${PRODUCT[m]}.json`)[0]};
  const second=rows.find(r=>r.slug!==first.slug&&!r.sale_price_minor&&!set.items.some(i=>i.listing_id===r.listing_id)&&r.image);
  const ctx=await browser.newContext({viewport:{width,height:width===390?844:900},deviceScaleFactor:2,locale:"ar"}),page=await ctx.newPage();
  // Never the real database or analytics from a local run.
  await page.route(/supabase\.co|posthog|facebook|\/i\//,r=>r.abort());
  await page.addInitScript(([k,v])=>localStorage.setItem(k,v),["yawmiyati.cart.v1."+m,JSON.stringify({lines:[line(first),line(second)]})]);
  for(const [what,url] of [["product","/p/"+PRODUCT[m]],["set","/set/"+SET[m]],["cart","/cart"]]){
   await page.goto(`${base}/${m}${url}`,{waitUntil:"networkidle",timeout:90000}).catch(()=>undefined);
   await page.evaluate(()=>document.querySelectorAll("[data-consent],[data-consent-prompt]").forEach(e=>e.remove()));
   // The country notice (this machine is in none of the five), and bars fixed to the screen's foot, which a full-page picture would draw across its middle.
   await page.evaluate(long=>{document.querySelectorAll("[data-country-notice]").forEach(e=>e.remove());if(long)document.querySelectorAll("nav,div").forEach(e=>{const s=getComputedStyle(e);if(s.position==="fixed"&&parseFloat(s.bottom)<2&&e.offsetHeight<200)e.style.display="none";});},what!=="product"&&width===390);
   await page.waitForTimeout(700);
   await page.screenshot({path:path.join(out,`${m}-${what}-${width}.png`),fullPage:process.env.FULL==="1"||what!=="product"&&width===390});
   if(what==="product"){const strip=page.locator("[data-top-strip]").first();if(await strip.count())await strip.screenshot({path:path.join(out,`${m}-strip-${width}.png`)});else console.log("no strip",m,width);}
  }
  await ctx.close();
 };
 for(const m of stores)await Promise.all([one(m,390),one(m,1280)]);
 await browser.close();console.log("done",out);
})();
