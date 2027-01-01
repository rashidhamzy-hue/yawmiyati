/* Exercise the preview-only catalog in Chromium, without contacting live services.
   Controls are found by structure (data hooks, ids), not by their label: labels differ by market dialect. */
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const base="http://preview-catalog.test:4173";
const markets=["sa","ae","om","eg","iq"];
async function main(){
 const browser=await chromium.launch({headless:true,args:["--host-resolver-rules=MAP preview-catalog.test 127.0.0.1","--no-proxy-server"]});
 try{
 for(const market of markets){
  const page=await browser.newPage({viewport:{width:390,height:900}});
  const forbidden=[];
  page.on("request",r=>{if(/supabase\.co/.test(r.url()))forbidden.push(r.url())});
  await page.route(/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|media\.taager\.com)\//,r=>r.abort());
  await page.goto(base+"/"+market,{waitUntil:"domcontentloaded"});
  await page.locator("[data-offer-fixture-notice]").first().waitFor({timeout:20000});
  const cards=page.locator("#collection article");
  assert.equal(await cards.count(),16);
  await page.locator("#collection [data-load-more]").click();
  assert.equal(await cards.count(),32);
  const first=cards.first().locator("a");
  const title=(await cards.first().locator("h3").innerText()).trim();
  assert.ok(title);
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent("yawmiyati:open-search")));
  const search=page.locator('[role="dialog"]');
  await search.getByRole("searchbox").fill(title.split(" ").slice(0,2).join(" "));
  await search.locator('a[href*="/p/preview-"]').first().waitFor();
  await search.locator("button").first().click();
  await first.click();
  await page.locator("[data-offer-version]").waitFor();
  if(market==="eg")await page.getByRole("radio",{name:/القاهرة والجيزة والإسكندرية/}).check();
  await page.locator("[data-mobile-buybar]").waitFor({state:"visible"});
  const before=await page.locator("[data-door-total]").innerText();
  await page.getByRole("button",{name:"زيادة الكمية"}).click();
  const door=await page.locator("[data-door-total]").innerText();
  assert.notEqual(door,before);
  await page.locator("[data-mobile-buybar]").getByRole("button",{name:"اطلب الآن"}).click();
  await page.locator("[data-cart-door-total]").waitFor();
  assert.equal(await page.locator("[data-cart-door-total]").innerText(),door);
  assert.ok(await page.getByRole("button",{name:/^(تأكيد الطلب|إرسال الطلب)$/}).isDisabled());
  assert.equal(await page.locator("form[action]").count(),0);
  assert.ok(await page.getByRole("button",{name:"إتمام طلب تجريبي"}).isDisabled());
  const sample={sa:"0501234567",ae:"0501234567",om:"91234567",eg:"01012345678",iq:"07701234567"}[market];
  await page.locator("#cod-name").fill("عميلة تجريبية");
  await page.locator('input[name="tel"]').fill(sample);
  await page.locator('input[name="city"]').fill("مدينة اختبار");
  await page.locator("#cod-address").fill("حي الاختبار، شارع ١، مبنى ٢");
  await page.getByRole("button",{name:"إتمام طلب تجريبي"}).click();
  await page.getByText("تمت محاكاة الطلب بنجاح. لم يُرسل طلب حقيقي.").waitFor();
  await page.goto(base+"/"+market+"/c/home",{waitUntil:"domcontentloaded"});
  const categoryGrid=page.locator("[data-section-products]");
  await categoryGrid.locator('article a[href*="/p/preview-"]').first().waitFor({timeout:20000});
  const switches=page.locator("[data-section-switch]");
  for(const slug of ["kitchen","beauty","wellness","organize","home"]){
   await switches.locator('a[href$="/c/'+slug+'"]').click();
   await page.waitForURL(new RegExp("/"+market+"/c/"+slug+"$"));
   // Preview products only appear once the page is running in the browser (the first HTML may already carry products
   // the server read), so this also waits until the controls below respond.
   await page.locator("[data-section-products]").locator('article a[href*="/p/preview-"]').first().waitFor({timeout:20000});
   // 30 Dec 2026: the other sections stand as tiles at the page's end; the section she is in is not among them.
   await page.waitForFunction(s=>!document.querySelector('[data-section-switch] a[href$="/c/'+s+'"]'),slug,{timeout:10000});
   assert.equal(await switches.locator('a[href$="/c/'+slug+'"]').count(),0,market+": the section's own tile stands among the other sections");
  }
  // The sort is a picker (ListTools.tsx, 1 Jan 2027): its button opens a dialog of four choices, and a choice closes it.
  await categoryGrid.locator("[data-sort-open]").click();
  await categoryGrid.locator('[data-pop] [data-sort-choice="low"]').click();
  await page.waitForFunction(()=>document.querySelector("[data-section-products] [data-sort]")?.getAttribute("data-sort-value")==="low"&&!document.querySelector("[data-pop]"));
  assert.equal(await categoryGrid.locator("select").count(),0,market+": a native select is back on the section page");
  // On a phone one button opens the price and «العروض فقط» in one sheet. A lowest price no product reaches empties the list; "clear all" brings it back.
  await categoryGrid.locator("[data-filter-toggle]").click();
  const sheet=categoryGrid.locator("[data-pop]");
  await sheet.locator("[data-price-range] [data-price-min]").fill("999999");
  await page.waitForFunction(()=>document.querySelectorAll("[data-section-products] article").length===0);
  assert.equal(await categoryGrid.locator('[data-active-filter="price"]').count(),1,market+": the chosen price is not shown as a chip");
  await sheet.locator("[data-clear-filters]").click();
  await categoryGrid.locator("article a").first().waitFor();
  await sheet.locator("[data-pop-done]").click();
  await sheet.waitFor({state:"detached"});
  assert.equal(await categoryGrid.locator("[data-active-filter]").count(),0);
  assert.equal(forbidden.length,0);
  console.log("PASS preview catalog "+market+" search, pagination, product, checkout and category");
  await page.close();
 }
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exit(1);});
