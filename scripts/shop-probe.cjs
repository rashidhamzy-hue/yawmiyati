/* Shopping probe (session 15, 13 Dec 2026): measures what a shopper meets on a phone and a desktop, on the real store.
   Read-only: it loads public pages, clicks nothing that orders, stores nothing. Prints one JSON report and a short table.
   Usage: PROBE_BASE=<address, else the store's own> node scripts/shop-probe.cjs [sa,ae,om,eg,iq]
   Numbers it reports (before/after of a storefront change):
   - consent prompt: how many in the DOM, its height, how often its text is in the HTML, which fixed controls it covers;
   - home page: where the first product card starts (px and "screens" of an 844 px phone), hero picture and height;
   - section page: sort choices, filters, cards rendered against products held;
   - product cards: title size and lines, price size, add-button size, picture frame ratio, picture fit;
   - unknown paths: status, time to first byte and time to the whole answer, by plain HTTP (no browser);
   - sitemaps and robots: status and what they list. */
const {chromium}=require("playwright");
const base=(process.env.PROBE_BASE||require("./brand-value.cjs").origin).replace(/\/$/,"");
const markets=(process.argv[2]||"sa,ae,om,eg,iq").split(",").map(s=>s.trim()).filter(Boolean);
const PHONE={width:390,height:844},DESK={width:1280,height:800};
const launch=process.env.PROBE_CHROME?{executablePath:process.env.PROBE_CHROME,args:(process.env.PROBE_ARGS||"").split(" ").filter(Boolean)}:{};

async function plain(path){
 const started=Date.now(),ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000);
 try{
  const r=await fetch(base+path,{redirect:"manual",signal:ctl.signal,headers:{"user-agent":"yawmiyati-shop-probe"}});
  const first=Date.now()-started,body=await r.text();
  return {path,status:r.status,location:r.headers.get("location"),type:r.headers.get("content-type"),robots:r.headers.get("x-robots-tag"),first_ms:first,done_ms:Date.now()-started,bytes:body.length,body};
 }catch(e){return {path,status:0,error:String(e&&e.name||e),done_ms:Date.now()-started,body:""};}
 finally{clearTimeout(timer);}
}
const lean=r=>{const {body:_b,...rest}=r;return rest;};

/** Runs in the page: the consent prompt and everything fixed that it lies over. */
const consentProbe=()=>{
 const banners=[...document.querySelectorAll("[data-consent-banner]")].filter(b=>getComputedStyle(b).display!=="none");
 const b=banners[0];
 if(!b)return {count:0};
 const r=b.getBoundingClientRect(),html=document.documentElement.outerHTML;
 const texts=[...b.querySelectorAll("p,span")].map(n=>(n.childElementCount?"":n.textContent||"").trim()).filter(t=>t.length>20);
 const times=t=>html.split(t).length-1;
 const hit=(a,c)=>!(c.right<=a.left||c.left>=a.right||c.bottom<=a.top||c.top>=a.bottom);
 const controls=[...document.querySelectorAll("header a,header button,header summary,[data-mobile-buybar] button,[data-mobile-buybar] a,nav.store-mobile-nav a,nav.store-mobile-nav button,.ym-order-bar button,.ym-order-bar a,#store-hero a,#store-hero button,[data-tile-add]")]
  .filter(n=>{const s=getComputedStyle(n),q=n.getBoundingClientRect();return s.visibility!=="hidden"&&q.width>0&&q.height>0&&q.bottom>0&&q.top<innerHeight;});
 const covered=controls.filter(n=>hit(r,n.getBoundingClientRect())).map(n=>(n.getAttribute("aria-label")||n.textContent||n.tagName).trim().slice(0,40));
 return {count:banners.length,top:Math.round(r.top),height:Math.round(r.height),share_of_screen:+(r.height/innerHeight).toFixed(3),
  buttons:[...b.querySelectorAll("button,a")].map(n=>{const q=n.getBoundingClientRect();return {text:(n.textContent||"").trim(),w:Math.round(q.width),h:Math.round(q.height)};}),
  text_copies_in_html:Object.fromEntries(texts.map(t=>[t.slice(0,24),times(t)])),distinct_texts:new Set(texts).size,covers:covered};
};
const homeProbe=()=>{
 const tiles=[...document.querySelectorAll("[data-product-tile]")].filter(t=>t.getBoundingClientRect().width>0);
 const first=tiles[0]?.getBoundingClientRect(),hero=document.querySelector("#store-hero"),heroImg=hero?.querySelector("img");
 const y=n=>n?Math.round(n.getBoundingClientRect().top+scrollY):null;
 return {first_product_top:first?Math.round(first.top+scrollY):null,first_product_screens:first?+((first.top+scrollY)/innerHeight).toFixed(2):null,
  products_started_in_first_screen:tiles.filter(t=>{const q=t.getBoundingClientRect();return q.top+scrollY<innerHeight;}).length,
  products_started_in_two_screens:tiles.filter(t=>{const q=t.getBoundingClientRect();return q.top+scrollY<2*innerHeight;}).length,
  hero_height:hero?Math.round(hero.getBoundingClientRect().height):null,hero_src:heroImg?(heroImg.currentSrc||heroImg.src).replace(location.origin,""):null,hero_alt:heroImg?.alt??null,
  tops:{hero:y(hero),sections:y(document.querySelector("#discover")),promise:y(document.querySelector("[data-home-promise]")),collection:y(document.querySelector("#collection"))},
  overflow_x:document.documentElement.scrollWidth-innerWidth};
};
const cardProbe=()=>{
 const tiles=[...document.querySelectorAll("[data-product-tile]")].filter(t=>t.getBoundingClientRect().width>0).slice(0,12);
 const rows=tiles.map(t=>{
  const h=t.querySelector("h3"),hs=h&&getComputedStyle(h),img=t.querySelector("img"),frame=img?.parentElement?.getBoundingClientRect(),add=t.querySelector("[data-tile-add]")?.getBoundingClientRect(),price=t.querySelector(".ym-price");
  const lines=h?Math.round(h.getBoundingClientRect().height/parseFloat(hs.lineHeight)):0;
  return {title_px:hs?parseFloat(hs.fontSize):0,title_lines:lines,title_clipped:h?h.scrollHeight>h.clientHeight+1:false,price_px:price?parseFloat(getComputedStyle(price).fontSize):0,
   frame_ratio:frame?+(frame.width/frame.height).toFixed(3):0,frame_bg:img?getComputedStyle(img.parentElement).backgroundColor:"",fit:img?getComputedStyle(img).objectFit:"none",
   add_w:add?Math.round(add.width):0,add_h:add?Math.round(add.height):0,link_h:Math.round(t.querySelector("a")?.getBoundingClientRect().height??0)};
 });
 const uniq=k=>[...new Set(rows.map(r=>r[k]))];
 return {cards:rows.length,title_px:uniq("title_px"),title_lines:uniq("title_lines"),titles_clipped:rows.filter(r=>r.title_clipped).length,price_px:uniq("price_px"),frame_ratio:uniq("frame_ratio"),frame_bg:uniq("frame_bg"),fit:uniq("fit"),
  add_button:uniq("add_w").map((w,i)=>w+"x"+(uniq("add_h")[i]??uniq("add_h")[0])),smallest_link_h:Math.min(...rows.map(r=>r.link_h))};
};
const sectionProbe=()=>{
 const grid=document.querySelector("[data-section-products]");
 const sort=grid?.querySelector("[data-sort]"),shown=n=>!!n&&n.getBoundingClientRect().width>0;
 const count=(grid?.querySelector("h2")?.parentElement?.textContent||"").match(/\d+/g);
 return {cards_rendered:grid?grid.querySelectorAll("[data-product-tile]").length:0,count_text:count?count.join(","):null,
  sort_value:sort?sort.getAttribute("data-sort-value"):null,native_select:!!grid?.querySelector("select"),sub_sections:[...(grid?.querySelectorAll("[data-sub]")??[])].map(n=>n.getAttribute("data-sub")||"all"),
  filter_toggle:shown(grid?.querySelector("[data-filter-toggle]")),price_chip:shown(grid?.querySelector("[data-chip-price]")),offer_filter:!!grid?.querySelector("[data-filter-offer]"),active_filters:[...(grid?.querySelectorAll("[data-active-filter]")??[])].map(n=>n.getAttribute("data-active-filter")),
  more_button:!!grid?.querySelector("[data-load-more],button.btn-outline"),dom_nodes:document.querySelectorAll("*").length};
};
/**
 * The sort and the filters are pickers (ListTools.tsx, 1 Jan 2027), not a native select and a panel: their choices exist
 * only while their dialog is open. Each is opened, read and closed with Escape. `sort`: the choices' values, as before.
 * On a phone one button opens the price, «العروض فقط» and the section in one sheet; from 640 px the price is its own chip.
 */
async function pickerProbe(page){
 const out={sort:[],sort_labels:[],price_filter:false,offer_filter_in_sheet:false};
 const closed=async()=>{await page.keyboard.press("Escape");await page.locator("[data-pop]").first().waitFor({state:"detached",timeout:5000});};
 try{
  const sort=page.locator("[data-section-products] [data-sort-open]").first();
  if(await sort.count()){
   await sort.click();await page.locator("[data-section-products] [data-pop] [data-sort-choice]").first().waitFor({timeout:5000});
   const got=await page.evaluate(()=>[...document.querySelectorAll("[data-section-products] [data-pop] [data-sort-choice]")].map(n=>[n.getAttribute("data-sort-choice"),(n.textContent||"").trim(),n.getAttribute("aria-checked")]));
   out.sort=got.map(x=>x[0]);out.sort_labels=got.map(x=>x[1]);out.sort_chosen=got.find(x=>x[2]==="true")?.[0]??null;
   await closed();
  }
  const narrow=page.locator("[data-section-products] [data-filter-toggle]:visible, [data-section-products] [data-chip-price]:visible").first();
  if(await narrow.count()){
   await narrow.click();
   out.price_filter=await page.locator("[data-section-products] [data-pop] [data-price-range]").first().waitFor({timeout:5000}).then(()=>true,()=>false);
   out.offer_filter_in_sheet=await page.locator("[data-section-products] [data-pop] [data-filter-offer]").count()>0;
   await closed();
  }
 }catch(e){out.picker_error=String(e&&e.message||e).slice(0,160);}
 return out;
}

/** PROBE_DUMP=1: prints the public catalogue answers (what any visitor's browser reads) in base64 chunks, for offline measuring. */
async function dump(){
 const out=(tag,text)=>{const b=Buffer.from(require("node:zlib").gzipSync(text)).toString("base64");for(let i=0,n=0;i<b.length;i+=3000,n++)console.log(`DUMP ${tag} ${n} ${b.slice(i,i+3000)}`);console.log(`DUMPEND ${tag}`);};
 for(const m of markets){
  let rows=[];
  for(let offset=0;offset<1000;offset+=100){const r=await plain(`/api/public/catalog?store=${m}&offset=${offset}`);let page=[];try{page=JSON.parse(r.body);}catch{}rows=rows.concat(page);if(page.length<100)break;}
  out(m+".catalog",JSON.stringify(rows));
  for(const name of ["offers","daily","facts"]){const r=await plain(`/api/public/${name}?store=${m}`);out(m+"."+name,r.body);}
  for(const row of rows.slice(0,3)){for(const name of ["product","detail"]){const r=await plain(`/api/public/${name}?store=${m}&slug=${encodeURIComponent(row.slug)}`);out(`${m}.${name}.${row.slug}`,r.body);}}
 }
}
async function main(){
 if(process.env.PROBE_DUMP){await dump();return;}
 const report={base,at:new Date().toISOString(),markets:{},unknown_paths:[],seo:{}};
 // 1. Unknown paths and SEO files by plain HTTP.
 for(const p of ["/kw","/qa","/bh","/jo","/xx/anything","/sa/nothing-here","/sa/c/not-a-section","/sa/p/not-a-product-000","/ae/p/Not%20A%20Product","/iq/c/fashion","/sa/set/not-a-set","/sa/info/nothing","/definitely-not-a-page","/kw/"]){
  const r=await plain(p);report.unknown_paths.push({...lean(r),has_404_text:/404/.test(r.body),noindex:/noindex/.test(r.body)});
 }
 for(const p of ["/robots.txt","/sitemap.xml",...markets.map(m=>"/sitemaps/"+m+".xml"),"/llms.txt"]){
  const r=await plain(p);report.seo[p]={...lean(r),urls:(r.body.match(/<loc>/g)||[]).length,product_urls:(r.body.match(/<loc>[^<]*\/p\//g)||[]).length,head:r.body.slice(0,160).replace(/\s+/g," ")};
 }
 const browser=await chromium.launch({headless:true,...launch});
 try{
  for(const m of markets){
   const out=report.markets[m]={};
   const catalog=await plain("/api/public/catalog?store="+m);let rows=[];try{rows=JSON.parse(catalog.body);}catch{}
   out.products=rows.length;
   const product=rows[0]?.slug,counts={};for(const r of rows)for(const c of r.approved_category_slugs||[])counts[c]=(counts[c]||0)+1;
   const biggest=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];
   out.biggest_section=biggest?{slug:biggest[0],products:biggest[1]}:null;
   for(const [name,viewport] of [["phone",PHONE],["desktop",DESK]]){
    const ctx=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:name==="phone",hasTouch:name==="phone",locale:"ar"});
    const page=await ctx.newPage(),o=out[name]={};
    const open=async path=>{await page.goto(base+path,{waitUntil:"load",timeout:45000});await page.waitForTimeout(1800);};
    try{
     await open("/"+m);
     o.home={...(await page.evaluate(homeProbe)),consent:await page.evaluate(consentProbe)};
     o.home_cards=await page.evaluate(cardProbe);
     if(biggest){await open("/"+m+"/c/"+biggest[0]);o.section={...(await page.evaluate(sectionProbe)),consent:await page.evaluate(consentProbe),cards:await page.evaluate(cardProbe)};Object.assign(o.section,await pickerProbe(page));}
     if(product){
      await open("/"+m+"/p/"+encodeURIComponent(product));
      o.product={consent:await page.evaluate(consentProbe),json_ld:await page.evaluate(()=>[...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(s=>{try{const j=JSON.parse(s.textContent||"");return (Array.isArray(j)?j:j["@graph"]||[j]).map(x=>x["@type"]);}catch{return ["unparsable"];}})),
       recommendation_shelves:await page.evaluate(()=>[...document.querySelectorAll("[data-rec-shelf],[data-recommendations] section,section[data-shelf]")].map(s=>({name:s.getAttribute("data-rec-shelf")||s.getAttribute("data-shelf")||s.getAttribute("aria-label"),items:s.querySelectorAll("[data-product-tile]").length})))};
     }
    }catch(e){o.error=String(e).slice(0,300);}
    await ctx.close();
   }
  }
 }finally{await browser.close();}
 console.log("PROBE_JSON "+JSON.stringify(report));
 console.log("\n== unknown paths ==");for(const u of report.unknown_paths)console.log(`${u.path.padEnd(28)} ${u.status} first ${u.first_ms??"-"} ms, done ${u.done_ms} ms ${u.error||""} ${u.location||""}`);
 console.log("\n== seo files ==");for(const [p,s] of Object.entries(report.seo))console.log(`${p.padEnd(22)} ${s.status} urls ${s.urls} products ${s.product_urls} robots ${s.robots||"-"}`);
 console.log("\n== phone (390x844) ==");
 for(const [m,o] of Object.entries(report.markets)){const h=o.phone?.home;if(!h)continue;
  console.log(`${m}: first product at ${h.first_product_top}px = ${h.first_product_screens} screens; started in screen 1: ${h.products_started_in_first_screen}, in 2: ${h.products_started_in_two_screens}; hero ${h.hero_height}px ${h.hero_src}; consent ${h.consent.height}px (${h.consent.count} in DOM, texts ${JSON.stringify(h.consent.text_copies_in_html)}) covers [${(h.consent.covers||[]).join(" | ")}]; product page consent covers [${(o.phone.product?.consent.covers||[]).join(" | ")}]`);}
}
main().catch(e=>{console.error(e);process.exit(1);});
