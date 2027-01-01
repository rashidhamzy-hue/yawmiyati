// A repeatable speed run against a LOCAL storefront (README.md beside this file). Never point it at the live store.
//
//   node scripts/local-shop/speed.mjs http://127.0.0.1:8706 --plan small            today's fixtures, every page type
//   node scripts/local-shop/speed.mjs http://127.0.0.1:8706 --plan big --fixtures scripts/local-shop/fixtures-big
//   node scripts/local-shop/speed.mjs http://127.0.0.1:8706 --pages '[{"name":"home sa","path":"/sa"}]'
//
//   --runs 3            Lighthouse runs per page; the table shows the MEDIAN of each number
//   --only lighthouse   or --only browser: one half of the run
//   --match text        only the pages whose name contains the text
//   --label name        the name of the JSON written to scripts/local-shop/speed-out/ (git-ignored)
//   --cpu 4             CPU slowdown for the browser half (4 is the usual stand-in for a mid-range phone; 1 = none)
//   --mock https://127.0.0.1:54397   the stand-in's address: the run then also says what each page asked the database
//   --block '*/media/photo-*'   addresses the browser must not ask for (comma-separated patterns). The lifestyle photographs
//                       are fetched by the Worker from a public photo host on every local request: block them to stay fully local
//                       (the page's largest picture is then not measured where it is such a photograph).
//   --calm 0.4          before each Lighthouse run and each browser page, wait (up to 3 minutes) until less than this
//                       share of the machine's CPU is busy; 0 switches the wait off. How busy it was is kept with each run.
//
// Part 1, Lighthouse (phone preset unless the page says desktop): performance, accessibility, best practices, LCP, CLS,
// TBT, DOM nodes, total bytes, bytes of the HTML document, plus the requests and bytes of /api/public/catalog.
// Part 2, a real browser at 390 px: page height, sideways scroll at 320/360/390/430, pictures requested before any
// scroll, catalogue requests, memory in use, and the time of the page's own actions (search, sort, filter, "more").
//
// Needs: Chrome (CHROME_PATH), Playwright (`require("playwright")`), and Lighthouse 12 (`npx -y lighthouse@12`, or
// LIGHTHOUSE_BIN=<path to lighthouse/cli/index.js> to skip npx on every run).
import {spawnSync} from "node:child_process";
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {cpus,loadavg,tmpdir} from "node:os";
import {dirname,isAbsolute,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";

const here=dirname(fileURLToPath(import.meta.url));
const argv=process.argv.slice(2);
const base=(argv[0]??"").replace(/\/+$/,"");
const opt=(name,fallback)=>{const i=argv.indexOf("--"+name);return i>0&&argv[i+1]!==undefined?argv[i+1]:fallback;};
if(!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(base)){console.error("usage: speed.mjs http://127.0.0.1:<port> [--plan small|big] …  (local addresses only)");process.exit(1);}
const CALM=Number(opt("calm",0.4));
const BLOCK=opt("block","").split(",").map(x=>x.trim()).filter(Boolean);
const RUNS=Number(opt("runs",3)),ONLY=opt("only",""),MATCH=opt("match",""),CPU=Number(opt("cpu",4)),MOCK=opt("mock","");
const CHROME=process.env.CHROME_PATH||"/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const fixturesArg=opt("fixtures",join(here,"fixtures"));
const fixtures=isAbsolute(fixturesArg)?fixturesArg:resolve(fixturesArg);
const STORES=["sa","ae","om","eg","iq"];
const q=s=>encodeURIComponent(s);

// ---- The pages of a plan, read from the fixtures folder (the largest section, a product, a product for the cart) ----
function catalogue(store){
 const whole=join(fixtures,`public_catalog.${store}.json`);
 if(existsSync(whole))return JSON.parse(readFileSync(whole,"utf8"));
 const rows=[];
 for(let o=0;existsSync(join(fixtures,`public_catalog.${store}.${o}.json`));o+=100)rows.push(...JSON.parse(readFileSync(join(fixtures,`public_catalog.${store}.${o}.json`),"utf8")));
 return rows;
}
function facts(store){
 const rows=catalogue(store),count={};
 for(const r of rows){const s=r.approved_category_slugs?.[0];if(s)count[s]=(count[s]??0)+1;}
 const sections=Object.entries(count).filter(([,n])=>n>=3).sort((a,b)=>b[1]-a[1]);
 const cartLines=rows.filter(r=>r.kind!=="bundle").slice(0,2).map(r=>({kind:"item",listing_id:r.listing_id,slug:r.slug,title:r.title,image:null,quantity:1}));
 return {rows,sections,largest:sections[0],small:sections.at(-1),cartLines};
}
function plan(name){
 const pages=[];
 if(name==="small"){
  for(const s of STORES){
   const f=facts(s),product=f.rows[0].slug;
   pages.push({name:`home ${s}`,path:`/${s}`,kind:"home"},{name:`section ${s} (${f.largest[0]}, ${f.largest[1]})`,path:`/${s}/c/${f.largest[0]}`,kind:"section"},{name:`product ${s}`,path:`/${s}/p/${product}`,kind:"product"});
   if(s==="sa"||s==="eg")pages.push(
    {name:`section page 2 ${s}`,path:`/${s}/c/${f.largest[0]}?page=2`,kind:"section"},
    {name:`search ${s} «كرسي»`,path:`/${s}/search?q=${q("كرسي")}`,kind:"search",word:"كرسي"},
    {name:`offers ${s}`,path:`/${s}/offers`},{name:`offers today ${s}`,path:`/${s}/offers/today`},
    {name:`cart empty ${s}`,path:`/${s}/cart`},{name:`cart 2 items ${s}`,path:`/${s}/cart`,cart:{store:s,lines:f.cartLines}},
    {name:`info help ${s}`,path:`/${s}/info/help`});
  }
  pages.push({name:"store chooser",path:"/"},{name:"404 in a store",path:"/sa/no-such-page",expect404:true},{name:"404 outside the stores",path:"/no-such-page",expect404:true});
  const f=facts("sa");
  pages.push({name:"desktop home sa",path:"/sa",desktop:true},{name:"desktop section sa",path:`/sa/c/${f.largest[0]}`,desktop:true},{name:"desktop product sa",path:`/sa/p/${f.rows[0].slug}`,desktop:true});
 }else if(name==="big"){
  for(const s of ["sa","eg"]){
   const f=facts(s),[sec,n]=f.largest,last=Math.ceil(n/16);
   const generated=f.rows.find(r=>/-3\d{4}$/.test(r.slug)&&r.approved_category_slugs?.[0]===sec)??f.rows[0];
   pages.push({name:`home ${s}`,path:`/${s}`,kind:"home"},
    {name:`section ${s} (${sec}, ${n})`,path:`/${s}/c/${sec}`,kind:"section"},
    {name:`section page 2 ${s}`,path:`/${s}/c/${sec}?page=2`,kind:"section"},
    {name:`section deep page ${last-1} ${s}`,path:`/${s}/c/${sec}?page=${last-1}`,kind:"section"},
    {name:`small section ${s} (${f.small[0]}, ${f.small[1]})`,path:`/${s}/c/${f.small[0]}`,kind:"section"},
    {name:`product ${s} (generated)`,path:`/${s}/p/${generated.slug}`,kind:"product"},
    // A common word (hundreds of products), a rare one, a misspelt one, and one nothing answers.
    {name:`search ${s} common «مطبخ»`,path:`/${s}/search?q=${q("مطبخ")}`,kind:"search",word:"مطبخ"},
    {name:`search ${s} rare «كاميرا»`,path:`/${s}/search?q=${q("كاميرا")}`,kind:"search",word:"كاميرا"},
    {name:`search ${s} misspelt «كاميرة»`,path:`/${s}/search?q=${q("كاميرة")}`,kind:"search",word:"كاميرة"},
    {name:`search ${s} no match «زرافة»`,path:`/${s}/search?q=${q("زرافة")}`,kind:"search",word:"زرافة"});
  }
 }else{console.error("unknown plan: "+name);process.exit(1);}
 return pages;
}
let pages=opt("pages","")?JSON.parse(opt("pages","")):plan(opt("plan","small"));
if(MATCH)pages=pages.filter(p=>p.name.includes(MATCH));
const label=opt("label",opt("plan","pages"));
const outDir=join(here,"speed-out");mkdirSync(outDir,{recursive:true});
const outFile=join(outDir,label+".json");
const result=existsSync(outFile)&&opt("resume","")==="1"?JSON.parse(readFileSync(outFile,"utf8")):{base,label,runs:RUNS,cpu:CPU,blocked:BLOCK,at:new Date().toISOString(),lighthouse:{},browser:{}};
const save=()=>writeFileSync(outFile,JSON.stringify(result,null,1));
const median=list=>{const v=list.filter(x=>typeof x==="number"&&Number.isFinite(x)).sort((a,b)=>a-b);return v.length?v[(v.length-1)>>1]:null;};
const require=createRequire(import.meta.url);

// What the stand-in was asked since the last call (function → requests and bytes), if --mock was given.
async function mockCounts(reset){
 if(!MOCK)return null;
 process.env.NODE_TLS_REJECT_UNAUTHORIZED="0";
 try{const r=await fetch(MOCK+"/__counts"+(reset?"?reset=1":""));return await r.json();}catch{return null;}
}

// How busy the machine is (0 to 1, all cores, over 1.5 s), and a wait for a calm moment: a score measured while another
// job uses the CPU says nothing about the page (25 Dec 2026: the same page scored 90, 74 and 77 beside a test run).
const cpuTimes=()=>cpus().reduce((n,c)=>({idle:n.idle+c.times.idle,all:n.all+c.times.user+c.times.nice+c.times.sys+c.times.irq+c.times.idle}),{idle:0,all:0});
async function busyNow(){const a=cpuTimes();await new Promise(r=>setTimeout(r,1500));const b=cpuTimes();return b.all>a.all?Math.round((1-(b.idle-a.idle)/(b.all-a.all))*100)/100:0;}
async function calm(){
 let busy=await busyNow();
 for(const started=Date.now();CALM>0&&busy>CALM&&Date.now()-started<180_000;)busy=await busyNow();
 return busy;
}

// ---- Part 1: Lighthouse ----
function lighthouseOnce(page,profile){
 const dir=mkdtempSync(join(tmpdir(),"speed-lh-")),file=join(dir,"r.json");
 const flags=["--headless=new","--no-sandbox","--ignore-certificate-errors",...(profile?["--user-data-dir="+profile]:[])].join(" ");
 const args=[base+page.path,"--quiet","--chrome-flags="+flags,"--only-categories=performance,accessibility,best-practices,seo","--output=json","--output-path="+file,
  ...(page.desktop?["--preset=desktop"]:[]),...(profile?["--disable-storage-reset"]:[]),
  // A page that is meant to answer 404 is still measured (Lighthouse refuses an error status without this).
  ...(page.expect404?["--ignore-status-code"]:[]),...BLOCK.map(b=>"--blocked-url-patterns="+b)];
 const bin=process.env.LIGHTHOUSE_BIN;
 const run=bin?spawnSync(process.execPath,[bin,...args],{env:{...process.env,CHROME_PATH:CHROME},encoding:"utf8"})
  :spawnSync("npx",["-y","lighthouse@12",...args],{env:{...process.env,CHROME_PATH:CHROME},encoding:"utf8"});
 if(!existsSync(file)){rmSync(dir,{recursive:true,force:true});return {error:(run.stderr||"no report").slice(-300)};}
 const r=JSON.parse(readFileSync(file,"utf8"));rmSync(dir,{recursive:true,force:true});
 if(r.runtimeError?.message)return {error:r.runtimeError.message};
 const a=r.audits,items=a["network-requests"]?.details?.items??[];
 const doc=items.find(i=>i.resourceType==="Document");
 const cat=items.filter(i=>/\/api\/public\/catalog/.test(i.url));
 const api=items.filter(i=>/\/api\/public\/|\/rest\/v1\/rpc\//.test(i.url));
 const img=items.filter(i=>i.resourceType==="Image");
 const failing=cat=>Object.values(r.categories[cat]?.auditRefs??{}).filter(x=>x.weight>0&&a[x.id]?.score!==null&&a[x.id]?.score<1).map(x=>x.id);
 return {
  performance:Math.round(r.categories.performance.score*100),accessibility:Math.round(r.categories.accessibility.score*100),bestPractices:Math.round(r.categories["best-practices"].score*100),seo:r.categories.seo?Math.round(r.categories.seo.score*100):null,
  lcp:a["largest-contentful-paint"].numericValue,fcp:a["first-contentful-paint"].numericValue,cls:a["cumulative-layout-shift"].numericValue,tbt:a["total-blocking-time"].numericValue,si:a["speed-index"].numericValue,
  dom:a["dom-size"]?.numericValue??a["dom-size-insight"]?.numericValue??null,
  bytes:a["total-byte-weight"].numericValue,htmlTransfer:doc?.transferSize??null,html:doc?.resourceSize??null,status:doc?.statusCode??null,
  requests:items.length,catalogRequests:cat.length,catalogBytes:cat.reduce((n,i)=>n+(i.resourceSize??0),0),apiRequests:api.length,apiBytes:api.reduce((n,i)=>n+(i.resourceSize??0),0),
  images:img.length,imageBytes:img.reduce((n,i)=>n+(i.transferSize??0),0),
  scriptBytes:items.filter(i=>i.resourceType==="Script").reduce((n,i)=>n+(i.transferSize??0),0),
  mainThread:a["mainthread-work-breakdown"]?.numericValue??null,bootup:a["bootup-time"]?.numericValue??null,
  lcpElement:(a["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node?.snippet??a["lcp-breakdown-insight"]?.details?.items?.find(i=>i.type==="node")?.snippet??"").slice(0,160),
  a11yFailing:failing("accessibility"),bestPracticesFailing:failing("best-practices"),seoFailing:failing("seo")};
}
async function seedProfile(cart){
 // A Chrome profile that already holds the cart (the cart lives in the browser's localStorage, one key per store).
 const {chromium}=require("playwright");
 const profile=mkdtempSync(join(tmpdir(),"speed-profile-"));
 const ctx=await chromium.launchPersistentContext(profile,{executablePath:CHROME,headless:true,args:["--no-sandbox"]});
 const p=await ctx.newPage();
 await p.goto(base+"/"+cart.store+"/info/help",{waitUntil:"domcontentloaded"});
 await p.evaluate(([k,v])=>localStorage.setItem(k,v),["yawmiyati.cart.v1."+cart.store,JSON.stringify({lines:cart.lines})]);
 await ctx.close();
 return profile;
}
const LH_KEYS=["performance","accessibility","bestPractices","seo","lcp","fcp","cls","tbt","si","dom","bytes","html","htmlTransfer","requests","catalogRequests","catalogBytes","apiRequests","apiBytes","images","imageBytes","scriptBytes","mainThread","bootup"];
async function lighthousePart(){
 for(const page of pages){
  if(result.lighthouse[page.name]?.median&&opt("resume","")==="1")continue;
  const profile=page.cart?await seedProfile(page.cart):null;
  const runs=[];
  await mockCounts(true);
  for(let i=0;i<RUNS;i++){const busyBefore=await calm();const r={...lighthouseOnce(page,profile),busyBefore,load:Math.round(loadavg()[0]*10)/10};runs.push(r);process.stderr.write(`[lighthouse] ${page.name} run ${i+1}: ${r.error?"ERROR "+r.error:`${r.performance} / LCP ${Math.round(r.lcp)} ms / TBT ${Math.round(r.tbt)} ms`} (machine ${Math.round(busyBefore*100)}% busy before)\n`);}
  if(profile)rmSync(profile,{recursive:true,force:true});
  const good=runs.filter(r=>!r.error);
  result.lighthouse[page.name]={path:page.path,preset:page.desktop?"desktop":"phone",runs,database:await mockCounts(false),
   busiest:Math.max(...runs.map(r=>r.busyBefore)),
   // The calmest run's own numbers, beside the median: on a shared machine the best run is the nearest to the page itself.
   best:good.length?{performance:Math.max(...good.map(r=>r.performance)),lcp:Math.min(...good.map(r=>r.lcp)),tbt:Math.min(...good.map(r=>r.tbt))}:null,
   median:good.length?{...Object.fromEntries(LH_KEYS.map(k=>[k,median(good.map(r=>r[k]))])),status:good[0].status,lcpElement:good[0].lcpElement,
    a11yFailing:[...new Set(good.flatMap(r=>r.a11yFailing))],seoFailing:[...new Set(good.flatMap(r=>r.seoFailing??[]))],bestPracticesFailing:[...new Set(good.flatMap(r=>r.bestPracticesFailing))]}:null};
  save();
 }
}

// ---- Part 2: a real browser at 390 px ----
const QUIET_MS=500;
/** Runs `act`, then waits until <main> has stopped changing for QUIET_MS. Times are from the action. */
/** Chooses an order in the sort picker under `root`: best, newest, low or high (`data-sort-choice`). */
async function pickSort(p,root,choice){await p.locator(root+" [data-sort-open]").first().click();await p.locator(root+' [data-pop] [data-sort-choice="'+choice+'"]').first().click();}
async function timed(p,act,changed){
 await p.evaluate(()=>{
  const w=window;w.__m={first:null,last:null,long:0,t0:performance.now()};
  w.__mo?.disconnect();w.__po?.disconnect();
  w.__mo=new MutationObserver(()=>{const t=performance.now()-w.__m.t0;if(w.__m.first===null)w.__m.first=t;w.__m.last=t;});
  w.__mo.observe(document.querySelector("main")??document.body,{subtree:true,childList:true,characterData:true,attributes:true});
  try{w.__po=new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.startTime>=w.__m.t0)w.__m.long+=e.duration;});w.__po.observe({entryTypes:["longtask"]});}catch{/* no long-task observer */}
  w.__m.t0=performance.now();
 });
 const before=changed?await p.evaluate(changed):null;
 await act();
 const started=Date.now();let shownAt=null;
 for(;;){
  const m=await p.evaluate(()=>({...window.__m,now:performance.now()-window.__m.t0}));
  if(changed&&shownAt===null&&(await p.evaluate(changed))!==before)shownAt=m.last??m.now;
  if(m.last!==null&&m.now-m.last>QUIET_MS)return {first:Math.round(m.first),shown:shownAt===null?null:Math.round(shownAt),settled:Math.round(m.last),longTasks:Math.round(m.long)};
  if(Date.now()-started>20_000)return {first:m.first===null?null:Math.round(m.first),shown:shownAt===null?null:Math.round(shownAt),settled:null,longTasks:Math.round(m.long),note:m.last===null?"nothing changed":"did not settle in 20 s"};
  await p.waitForTimeout(50);
 }
}
const resultsShown=()=>(document.querySelector('main [role="status"]')?.textContent??"")+"|"+[...document.querySelectorAll('main a[href*="/p/"]')].slice(0,6).map(a=>a.getAttribute("href")).join(",");
const shownOf=()=>(document.querySelector("[data-shown-of]")?.textContent??"")+"|"+(document.querySelector("[data-section-count]")?.textContent??"")+"|"+[...document.querySelectorAll('[data-section-products] a[href*="/p/"]')].slice(0,4).map(a=>a.getAttribute("href")).join(",");
async function browserPage(browser,page){
 const out={path:page.path};
 const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,ignoreHTTPSErrors:true,locale:"ar"});
 if(page.cart)await ctx.addInitScript(([k,v])=>{try{localStorage.setItem(k,v);}catch{/* no storage */}},["yawmiyati.cart.v1."+page.cart.store,JSON.stringify({lines:page.cart.lines})]);
 // Layout shifts as the browser itself reports them, with the elements that moved (the cause of a CLS).
 await ctx.addInitScript(()=>{
  window.__shifts=[];
  const name=n=>!n||n.nodeType!==1?"":n.tagName.toLowerCase()+(n.id?"#"+n.id:"")+[...n.attributes].filter(a=>a.name.startsWith("data-")).slice(0,2).map(a=>"["+a.name+"]").join("")+(typeof n.className==="string"&&n.className?"."+n.className.split(" ")[0]:"");
  try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__shifts.push({value:e.value,at:Math.round(e.startTime),nodes:(e.sources??[]).slice(0,3).map(s=>name(s.node))});}).observe({type:"layout-shift",buffered:true});}catch{/* none */}
 });
 for(const b of BLOCK)await ctx.route(b.startsWith("*")?"*"+b:b,r=>r.abort());
 const p=await ctx.newPage();
 const cdp=await ctx.newCDPSession(p);
 const errors=[];p.on("pageerror",e=>errors.push(String(e).slice(0,200)));p.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,200));});
 await mockCounts(true);
 const t0=Date.now();
 const response=await p.goto(base+page.path,{waitUntil:"networkidle",timeout:60_000}).catch(e=>{out.error=String(e).slice(0,200);return null;});
 out.status=response?.status()??null;out.loadToIdleMs=Date.now()-t0;
 out.database=await mockCounts(false);
 Object.assign(out,await p.evaluate(()=>{
  const res=performance.getEntriesByType("resource"),nav=performance.getEntriesByType("navigation")[0];
  const isImg=r=>r.initiatorType==="img"||/\/media\/p\/|\.(png|jpe?g|webp|avif|svg)(\?|$)/i.test(r.name);
  const img=res.filter(isImg),cat=res.filter(r=>/\/api\/public\/catalog/.test(r.name)),api=res.filter(r=>/\/api\/public\/|\/rest\/v1\/rpc\//.test(r.name));
  const sum=(l,k)=>l.reduce((n,r)=>n+(r[k]||0),0);
  return {height:document.documentElement.scrollHeight,domNodes:document.querySelectorAll("*").length,htmlBytes:nav?.decodedBodySize??null,htmlTransfer:nav?.transferSize??null,
   requests:res.length+1,imagesBeforeScroll:img.length,imageBytesBeforeScroll:sum(img,"transferSize"),
   catalogRequests:cat.length,catalogBytes:sum(cat,"decodedBodySize"),catalogDoneMs:cat.length?Math.round(Math.max(...cat.map(r=>r.responseEnd))):null,
   apiRequests:api.length,apiBytes:sum(api,"decodedBodySize"),
   biggestImages:img.sort((a,b)=>b.transferSize-a.transferSize).slice(0,4).map(r=>new URL(r.name).pathname.slice(-60)+" "+Math.round(r.transferSize/1024)+" KB"),
   imagesInDom:document.images.length,lazyImages:[...document.images].filter(i=>i.loading==="lazy").length};
 }));
 const shifts=await p.evaluate(()=>window.__shifts??[]);
 out.cls=Math.round(shifts.reduce((n,x)=>n+x.value,0)*1000)/1000;
 out.shifts=shifts.sort((a,b)=>b.value-a.value).slice(0,3).map(x=>`${x.value.toFixed(3)} at ${x.at} ms: ${x.nodes.join(", ")}`);
 await cdp.send("HeapProfiler.collectGarbage").catch(()=>undefined);
 await cdp.send("Performance.enable").catch(()=>undefined);
 const heap=(await cdp.send("Performance.getMetrics").catch(()=>null))?.metrics?.find(m=>m.name==="JSHeapUsedSize")?.value;
 out.heapMB=typeof heap==="number"?Math.round(heap/1e5)/10:null;
 out.errors=[...new Set(errors)].slice(0,5);
 // The page's own actions, with the CPU slowed like a mid-range phone.
 if(CPU>1)await cdp.send("Emulation.setCPUThrottlingRate",{rate:CPU});
 if(page.kind==="search"){
  const input=p.locator('main input[type="search"]').first();
  if(await input.count()){
   await input.fill("");await p.waitForTimeout(700);
   out.searchTyped=await timed(p,()=>input.fill(page.word),resultsShown);
   out.searchResults=await p.evaluate(()=>document.querySelector('main [role="status"]')?.textContent??null);
   // Letter by letter, as a thumb types: the long tasks are what the shopper feels as a stuck keyboard.
   await input.fill("");await p.waitForTimeout(700);
   out.searchLetterByLetter=await timed(p,()=>input.pressSequentially(page.word,{delay:120}),resultsShown);
   // The sort is a picker (ListTools.tsx), not a native select: its button opens a dialog, a choice closes it.
   const sort=p.locator("main [data-sort-open]").first();
   if(await sort.count())out.searchSort=await timed(p,()=>pickSort(p,"main","low"),resultsShown);
  }else out.searchTyped={note:"no search field found"};
 }
 if(page.kind==="section"){
  const sort=p.locator("[data-section-products] [data-sort-open]");
  if(await sort.count())out.sort=await timed(p,()=>pickSort(p,"[data-section-products]","low"),shownOf);
  if(await sort.count())await timed(p,()=>pickSort(p,"[data-section-products]","best"),shownOf);
  const chips=p.locator("[data-sub-sections] [data-sub]");
  out.subSectionChips=await chips.count();
  if(out.subSectionChips>1){out.filterChip=await timed(p,()=>chips.nth(1).click(),shownOf);await timed(p,()=>chips.nth(0).click(),shownOf);}
  const more=p.locator("[data-load-more]").first();
  if(await more.count()){out.loadMore=await timed(p,()=>more.click(),shownOf);out.afterMore=await p.evaluate(()=>document.querySelector("[data-shown-of]")?.textContent??null);}
  out.shownOf=await p.evaluate(()=>document.querySelector("[data-shown-of]")?.textContent??null);
 }
 if(page.kind==="home"){
  // The header's search (the overlay): open it, type, and time the answer.
  await p.evaluate(()=>document.dispatchEvent(new CustomEvent("yawmiyati:open-search")));
  const input=p.locator('[role="dialog"] input[type="search"], dialog input[type="search"]').first();
  if(await input.waitFor({state:"visible",timeout:5000}).then(()=>true).catch(()=>false)){
   await p.waitForTimeout(800);
   const overlayShown=()=>[...document.querySelectorAll('[role="dialog"] a[href*="/p/"], dialog a[href*="/p/"]')].slice(0,6).map(a=>a.getAttribute("href")).join(",");
   out.overlaySearch=await timedIn(p,'[role="dialog"], dialog',()=>input.fill("كرسي"),overlayShown);
  }else out.overlaySearch={note:"search overlay did not open"};
 }
 if(CPU>1)await cdp.send("Emulation.setCPUThrottlingRate",{rate:1});
 await ctx.close();
 // Sideways scroll at four phone widths, each a fresh load.
 out.sideways={};
 for(const width of [320,360,390,430]){
  const c=await browser.newContext({viewport:{width,height:800},deviceScaleFactor:2,isMobile:true,hasTouch:true,ignoreHTTPSErrors:true,locale:"ar"});
  if(page.cart)await c.addInitScript(([k,v])=>{try{localStorage.setItem(k,v);}catch{/* no storage */}},["yawmiyati.cart.v1."+page.cart.store,JSON.stringify({lines:page.cart.lines})]);
  for(const b of BLOCK)await c.route(b.startsWith("*")?"*"+b:b,r=>r.abort());
  const w=await c.newPage();
  await w.goto(base+page.path,{waitUntil:"networkidle",timeout:60_000}).catch(()=>null);
  out.sideways[width]=await w.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-document.documentElement.clientWidth));
  await c.close();
 }
 return out;
}
/** As `timed`, watching another root (the search overlay is outside <main>). */
async function timedIn(p,root,act,changed){
 await p.evaluate(sel=>{const m=document.querySelector("main");if(m)m.setAttribute("data-speed-main","");const r=document.querySelector(sel);window.__root=r;},root);
 await p.evaluate(()=>{
  const w=window;w.__m={first:null,last:null,long:0,t0:performance.now()};
  w.__mo?.disconnect();w.__po?.disconnect();
  w.__mo=new MutationObserver(()=>{const t=performance.now()-w.__m.t0;if(w.__m.first===null)w.__m.first=t;w.__m.last=t;});
  w.__mo.observe(w.__root??document.body,{subtree:true,childList:true,characterData:true});
  try{w.__po=new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.startTime>=w.__m.t0)w.__m.long+=e.duration;});w.__po.observe({entryTypes:["longtask"]});}catch{/* none */}
  w.__m.t0=performance.now();
 });
 const before=await p.evaluate(changed);
 await act();
 const started=Date.now();let shownAt=null;
 for(;;){
  const m=await p.evaluate(()=>({...window.__m,now:performance.now()-window.__m.t0}));
  if(shownAt===null&&(await p.evaluate(changed))!==before)shownAt=m.last??m.now;
  if(m.last!==null&&m.now-m.last>QUIET_MS)return {first:Math.round(m.first),shown:shownAt===null?null:Math.round(shownAt),settled:Math.round(m.last),longTasks:Math.round(m.long)};
  if(Date.now()-started>20_000)return {first:m.first===null?null:Math.round(m.first),shown:shownAt===null?null:Math.round(shownAt),settled:null,longTasks:Math.round(m.long),note:m.last===null?"nothing changed":"did not settle in 20 s"};
  await p.waitForTimeout(50);
 }
}
async function browserPart(){
 const {chromium}=require("playwright");
 const browser=await chromium.launch({executablePath:existsSync(CHROME)?CHROME:undefined,args:["--no-sandbox"]});
 for(const page of pages){
  if(page.desktop)continue;
  if(result.browser[page.name]&&opt("resume","")==="1")continue;
  const busyBefore=await calm();
  try{result.browser[page.name]={...await browserPage(browser,page),busyBefore};}catch(e){result.browser[page.name]={path:page.path,error:String(e).slice(0,300)};}
  const b=result.browser[page.name];
  process.stderr.write(`[browser] ${page.name}: ${b.error?"ERROR "+b.error:`${b.height} px, ${b.imagesBeforeScroll} pictures, ${b.catalogRequests} catalogue requests, sideways ${JSON.stringify(b.sideways)}`}\n`);
  save();
 }
 await browser.close();
}

// ---- Tables ----
const kb=v=>v===null||v===undefined?"":(v/1024).toFixed(v<102400?1:0)+" KB";
const ms=v=>v===null||v===undefined?"":v>=1000?(v/1000).toFixed(2)+" s":Math.round(v)+" ms";
const act=a=>!a?"":a.note&&a.settled===null&&a.first===null?a.note:`${ms(a.shown??a.first)} / ${ms(a.settled)}${a.longTasks?` (${a.longTasks} ms long tasks)`:""}`;
function tables(){
 const lines=[];
 const lh=pages.filter(p=>result.lighthouse[p.name]?.median);
 if(lh.length){
  lines.push(`Lighthouse, median of ${RUNS} runs`,"","| Page | Preset | Perf (best) | A11y | Best | SEO | LCP (best) | CLS | TBT (best) | DOM nodes | Total bytes | HTML bytes | Catalogue requests / bytes |","|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  for(const p of lh){const m=result.lighthouse[p.name].median,b=result.lighthouse[p.name].best??{};
   lines.push(`| ${p.name} | ${p.desktop?"desktop":"phone"} | ${m.performance} (${b.performance??""}) | ${m.accessibility} | ${m.bestPractices} | ${m.seo??""} | ${ms(m.lcp)} (${ms(b.lcp)}) | ${m.cls===null?"":m.cls.toFixed(3)} | ${ms(m.tbt)} (${ms(b.tbt)}) | ${m.dom??""} | ${kb(m.bytes)} | ${kb(m.html)} | ${m.catalogRequests} / ${kb(m.catalogBytes)} |`);}
  lines.push("");
 }
 const br=pages.filter(p=>result.browser[p.name]&&!result.browser[p.name].error);
 if(br.length){
  lines.push(`Browser at 390 px (actions with the CPU slowed ${CPU}x; "shown / settled")`,"","| Page | Height | Sideways 320/360/390/430 | CLS | Pictures before scroll | Catalogue requests / bytes / done | Heap | Search typed | Sort | Filter | More |","|---|---|---|---|---|---|---|---|---|---|---|");
  for(const p of br){const b=result.browser[p.name];
   lines.push(`| ${p.name} | ${b.height} px | ${[320,360,390,430].map(w=>b.sideways?.[w]??"").join("/")} | ${b.cls??""} | ${b.imagesBeforeScroll} (${kb(b.imageBytesBeforeScroll)}) | ${b.catalogRequests} / ${kb(b.catalogBytes)} / ${ms(b.catalogDoneMs)} | ${b.heapMB??""} MB | ${act(b.searchTyped??b.overlaySearch)} | ${act(b.sort??b.searchSort)} | ${act(b.filterChip)} | ${act(b.loadMore)} |`);}
  lines.push("");
 }
 return lines.join("\n");
}

if(ONLY!=="browser")await lighthousePart();
if(ONLY!=="lighthouse")await browserPart();
save();
console.log(tables());
console.error("[speed] numbers kept in "+outFile);
