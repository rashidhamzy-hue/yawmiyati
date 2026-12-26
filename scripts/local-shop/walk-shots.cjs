/* The shopper's walks in pictures (offers session, 26 Dec 2026): one cheap product; one product above the free-delivery
   amount; two products just under it, then a suggestion; three pieces of a product with a quantity price; a set plus a
   product; a daily offer; Egypt with three delivery areas. All five stores at 360, 390 and 1280 px.
     node scripts/local-shop/walk-shots.cjs <out-folder>     (local shop running with CHECKOUT_ON=1 on the stand-in, README.md)
   STORES=sa,eg and WIDTHS=390 limit the run; SCALE2=1 also writes 2x pictures of sa product, cart and order form at 390 px.
   Every walk prints one line of what the screens said (delivery, total), so a run can be read without the pictures. */
const {chromium}=require("playwright");
const fs=require("node:fs"),path=require("node:path");
const dir=path.join(__dirname,"fixtures"),read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),"utf8"));
const item=(r,q=1)=>({kind:"item",listing_id:r.listing_id,slug:r.slug,title:r.title,image:r.image??null,quantity:q});
(async()=>{
 const out=path.resolve(process.argv[2]||"");if(!process.argv[2]){console.error("usage: walk-shots.cjs <out-folder>");process.exit(2);}
 fs.mkdirSync(out,{recursive:true});
 const base=process.env.BASE||"http://127.0.0.1:4180",stores=(process.env.STORES||"sa,ae,om,eg,iq").split(","),widths=(process.env.WIDTHS||"360,390,1280").split(",").map(Number);
 const browser=await chromium.launch();
 const walk=async(m,width,scale=1)=>{
  const rows=read(`public_catalog.${m}.0.json`).filter(r=>r.image).map(r=>({...r,p:Number(r.price_minor)})),offers=read(`public_store_offers.${m}.json`),daily=read(`public_daily_offers.${m}.json`)?.offers??[];
  const T=offers.free_delivery?.threshold_minor??0,dailyIds=new Set(daily.map(d=>d.listing_id)),plain=rows.filter(r=>!dailyIds.has(r.listing_id)&&!r.sale_price_minor);
  const cheap=[...plain].sort((a,b)=>a.p-b.p)[0],above=[...plain].filter(r=>r.p>=T).sort((a,b)=>a.p-b.p)[0];
  let pair=null;for(const a of plain){for(const b of plain){if(a!==b&&!a.offer&&!b.offer&&a.p+b.p<=T*0.9&&a.p+b.p>=T*0.7&&(!pair||a.p+b.p>pair[0].p+pair[1].p))pair=[a,b];}}
  const many=plain.find(r=>r.offer&&["beauty","cleaning","kitchen"].some(c=>r.approved_category_slugs?.includes(c)))??plain.find(r=>r.offer);
  const SET={sa:"routine-hair-care-2",ae:"routine-hair-care-2",om:"routine-coffee-3",eg:"routine-coffee-2",iq:"routine-relax-2"};
  // A set whose pieces are all in the fixtures (the page says "not available" for any other).
  const set=offers.bundles?.find(b=>b.slug===SET[m])??offers.bundles?.find(b=>b.items.every(i=>rows.some(r=>r.listing_id===i.listing_id))),extra=plain.find(r=>set&&!set.items.some(i=>i.listing_id===r.listing_id)&&r!==cheap);
  const ctx=await browser.newContext({viewport:{width,height:width>=1000?900:780},deviceScaleFactor:scale,locale:"ar",ignoreHTTPSErrors:true}),page=await ctx.newPage();
  await page.route(/supabase\.co|posthog|facebook|\/i\//,r=>r.abort());
  const tag=`${m}-${width}${scale>1?"@2x":""}`,said=[],only=process.env.ONLY;
  const tidy=()=>page.evaluate(()=>document.querySelectorAll("[data-consent],[data-consent-prompt],[data-country-notice]").forEach(e=>e.remove()));
  const shot=async(name,full=true)=>{await tidy();await page.waitForTimeout(500);
   const h=await page.evaluate(()=>document.documentElement.scrollHeight);
   await page.screenshot({path:path.join(out,`${tag}-${name}.jpg`),type:"jpeg",quality:scale>1?72:55,fullPage:full,...(full&&h>3600?{clip:{x:0,y:0,width,height:3600}}:{})});};
  const go=async url=>{await page.goto(`${base}/${m}${url}`,{waitUntil:"networkidle",timeout:90000}).catch(()=>undefined);await page.waitForTimeout(600);};
  const cart=async lines=>{await page.evaluate(([k,v])=>localStorage.setItem(k,v),["yawmiyati.cart.v1."+m,JSON.stringify({lines})]);};
  const text=async sel=>(await page.locator(sel).first().textContent({timeout:1500}).catch(()=>null))?.replace(/\s+/g," ").trim()??"—";
  const sums=async what=>said.push(`${what}: delivery ${await text("[data-cart-delivery]")} · total ${await text("[data-cart-total]")} · bar ${await text("[data-free-delivery]")}`);
  await go("");await cart([]);
  if(!only){
  if(scale===1){await go("");await shot("0-home",false);said.push("strip: "+await text("[data-top-strip]"));}
  // 1. One cheap product.
  await go("/p/"+cheap.slug);await shot("1-cheap-product",false);if(scale===1)await shot("1-cheap-product-full");
  said.push(`cheap product: ${await text("[data-price-delivery]")} · door ${await text("[data-door-total]")}`);
  await cart([item(cheap)]);await go("/cart");await shot("1-cheap-cart");await sums("cheap cart");
  await go("/checkout");await shot("1-cheap-order");await sums("cheap order");
  if(scale>1){await ctx.close();return said;}
  // 2. One product above the free-delivery amount.
  if(above){await cart([]);await go("/p/"+above.slug);await shot("2-above-product",false);said.push(`above product: ${await text("[data-price-delivery]")} · door ${await text("[data-door-total]")}`);
   await cart([item(above)]);await go("/cart");await shot("2-above-cart");await sums("above cart");}
  else said.push("above: no product at or above the amount in the fixtures");
  // 3. Two products just under it, then a suggestion.
  if(pair){await cart(pair.map(r=>item(r)));await go("/cart");await shot("3-under-cart");await sums("under cart");
   const add=page.locator("[data-add-on] button").first();
   if(await add.count()){await add.click();await page.waitForTimeout(900);await shot("3-under-cart-added");await sums("after suggestion");}else said.push("under: no suggestion to press");
   await go("/checkout");await shot("3-under-order");await sums("under order");}
  else said.push("under: no pair found");
  // 4. Three pieces of a product with a quantity price.
  if(many){await cart([]);await go("/p/"+many.slug);const three=page.locator('[data-quantity-option="3"]').first();
   if(await three.count()){await three.click();await page.waitForTimeout(400);}
   await page.locator("[data-buy-box]").first().scrollIntoViewIfNeeded().catch(()=>undefined);await shot("4-three-product",false);
   said.push(`three: door ${await text("[data-door-total]")}`);
   await cart([item(many,3)]);await go("/cart");await shot("4-three-cart");await sums("three cart");}
  }
  // 5. A set plus a product.
  if(set&&extra){await cart([]);await go("/set/"+set.slug);await shot("5-set-page");
   await cart([{kind:"bundle",bundle_id:set.id,slug:set.slug,title:set.title,image:null,quantity:1},item(extra)]);await go("/cart");await shot("5-set-cart");await sums("set cart");
   await go("/checkout");await shot("5-set-order");await sums("set order");}
  if(only){await ctx.close();return said;}
  // 6. A daily offer, and the offers page.
  const day=daily.find(d=>rows.some(r=>r.slug===d.slug))??daily[0];
  if(day){await cart([]);await go("/p/"+day.slug);await shot("6-daily-product",false);said.push(`daily product: ${await text("[data-price-delivery]")}`);}
  await go("/offers");await shot("6-offers");
  // 7. Egypt: each delivery area (one fee for the whole country: the total must not move).
  if(m==="eg"){await cart([item(cheap)]);await go("/checkout");
   for(const [n,region] of [["cairo","القاهرة"],["alexandria","الأسكندرية"],["minya","منيا"]]){await page.locator("[data-order-region]").selectOption(region).catch(()=>undefined);await page.waitForTimeout(400);await shot("7-area-"+n);await sums("area "+n);}}
  await ctx.close();return said;
 };
 const log=[];
 for(const m of stores){const done=await Promise.all(widths.map(w=>walk(m,w)));done.forEach((s,i)=>{log.push(`## ${m} ${widths[i]}`,...s);});
  if(process.env.SCALE2==="1"&&m==="sa"&&!process.env.ONLY)await walk(m,390,2);}
 fs.writeFileSync(path.join(out,"walk.txt"),log.join("\n")+"\n");
 await browser.close();console.log(log.join("\n"));
})();
