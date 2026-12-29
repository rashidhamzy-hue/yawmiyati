/* Pictures and measurements of the shopper's pages (product page session, 27 Dec 2026), on the local shop only.
     node scripts/local-shop/page-shots.cjs <out-folder>
   The stand-in must answer from fixtures-cases (make-case-fixtures.mjs). BASE, STORES=sa,eg, WIDTHS=360,390,1280, ONLY=case-set,cart, NOSHOT=1.
   For every page: a picture of the first screen and one of the whole page, and one line in measures.json: where the price and the
   order button start, the page's height, the longest empty gap, sentences and links said more than once, small tap targets. */
const {chromium}=require("playwright");
const fs=require("node:fs"),path=require("node:path");
const CASES=["one-picture","video","set","colours","quantity","long-title","no-specs","above-free","knee-massager","out-of-stock"].map(c=>["case-"+c,"/p/case-"+c]);
/* Runs in the page. Said twice = the same sentence (or one inside another) in two places a shopper can read, open or folded. */
const measure=()=>{
 const main=document.querySelector("main")||document.body,shown=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=="hidden"&&!e.closest("[inert],[aria-hidden=true]");};
 const top=s=>{const e=document.querySelector(s);return e?Math.round(e.getBoundingClientRect().top+scrollY):null;};
 const norm=t=>t.replace(/[\u064B-\u0652\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/[^\p{L}\p{N}]+/gu," ").trim();
 const said=[];const w=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);
 const seen=new Set();
 while(w.nextNode()){const el=w.currentNode.parentElement;if(!el||el.closest("script,style,[aria-hidden=true],[inert],nav,[data-recommendations],[data-matching-products],[data-buy-bar],[data-add-on],option"))continue;
  const block=el.closest("p,li,dd,dt,h1,h2,h3,summary,a,button,span")||el;if(seen.has(block))continue;seen.add(block);
  for(const part of block.textContent.split(/[.؟!\n]+/)){const n=norm(part);if(n.split(" ").length>=3)said.push([n,block]);}}
 const twice=[];
 for(let i=0;i<said.length;i++)for(let j=i+1;j<said.length;j++){const [a,x]=said[i],[b,y]=said[j];if(x===y||x.contains(y)||y.contains(x))continue;if(a===b||(a.split(" ").length>=4&&b.includes(a))||(b.split(" ").length>=4&&a.includes(b)))twice.push(a.length<b.length?a:b);}
 const links={};main.querySelectorAll("a[href]").forEach(a=>{if(a.closest("nav,[data-recommendations],[data-matching-products],[data-add-on]"))return;const k=a.getAttribute("href");links[k]=(links[k]||0)+1;});
 const small=[...main.querySelectorAll("a[href],button,summary,select,input:not([type=hidden])")].filter(e=>shown(e)&&!e.closest("p,label")&&!e.classList.contains("tap-area")).filter(e=>e.getBoundingClientRect().height<43.5).map(e=>(e.textContent||e.ariaLabel||"").trim().slice(0,30)+" "+Math.round(e.getBoundingClientRect().height));
 return {h1:top("h1"),price:top("[data-price]"),button:top("[data-order-now]"),height:document.documentElement.scrollHeight,over:document.documentElement.scrollWidth-innerWidth,twice:[...new Set(twice)],links:Object.entries(links).filter(([,n])=>n>1).map(([k,n])=>k+" ×"+n),small};
};
(async()=>{
 const out=path.resolve(process.argv[2]||"");if(!process.argv[2]){console.error("usage: page-shots.cjs <out-folder>");process.exit(2);}
 fs.mkdirSync(out,{recursive:true});
 const base=process.env.BASE||"http://127.0.0.1:4180",stores=(process.env.STORES||"sa,ae,om,eg,iq").split(","),widths=(process.env.WIDTHS||"360,390,1280").split(",").map(Number),only=process.env.ONLY?.split(",");
 if(!/^http:\/\/(127\.0\.0\.1|localhost)/.test(base)){console.error("local addresses only");process.exit(2);}
 const cases=process.env.FIXTURES_DIR||path.join(__dirname,"fixtures-cases"),browser=await chromium.launch(),result={};
 const run=async(m,width)=>{
  const ctx=await browser.newContext({viewport:{width,height:width>=1000?900:780},isMobile:width<1000,hasTouch:width<1000,locale:"ar",extraHTTPHeaders:{"cf-ipcountry":m.toUpperCase()},ignoreHTTPSErrors:true}),page=await ctx.newPage();
  await page.route(/supabase\.co|posthog|facebook|\/i\/|photo-/,r=>r.abort());
  const errors=[];page.on("pageerror",e=>errors.push(String(e).slice(0,160)));
  const rows=JSON.parse(fs.readFileSync(path.join(cases,`public_catalog.${m}.0.json`),"utf8")),offers=JSON.parse(fs.readFileSync(path.join(cases,`public_store_offers.${m}.json`),"utf8"));
  const line=r=>({kind:"item",listing_id:r.listing_id,slug:r.slug,title:r.title,image:r.image,quantity:1});
  const cart=[line(rows.find(r=>r.slug==="case-video")),line(rows.find(r=>r.slug==="case-one-picture"))],bundle=(offers.bundles||[]).find(b=>b.items.every(i=>rows.some(r=>r.listing_id===i.listing_id)));
  const pages=[...CASES,["cart","/cart"],["order","/checkout"],["section","/c/kitchen"],["search","/search?q="+encodeURIComponent("مطبخ")],["offers","/offers"],["policy","/info/shipping-returns"],["help","/info/help"],...(bundle?[["ready-set","/set/"+bundle.slug]]:[])].filter(([n])=>!only||only.includes(n));
  for(const [name,url] of pages){
   if(name==="cart"||name==="order")await page.evaluate(([k,v])=>localStorage.setItem(k,v),["yawmiyati.cart.v1."+m,JSON.stringify({lines:cart})]).catch(()=>undefined);
   const answer=await page.goto(`${base}/${m}${url}`,{waitUntil:"load",timeout:60000}).catch(e=>{errors.push(String(e));return null;});
   await page.waitForLoadState("networkidle",{timeout:6000}).catch(()=>undefined);
   await page.waitForTimeout(name==="cart"||name==="order"?700:350);
   const consent=await page.evaluate(()=>{const e=document.querySelector("[data-consent-banner]");if(!e)return null;const r=e.getBoundingClientRect(),b=document.querySelector("[data-buy-bar]:not([inert])")?.getBoundingClientRect(),o=document.querySelector("[data-order-now]")?.getBoundingClientRect(),hit=x=>!!x&&x.height>0&&r.top<x.bottom&&r.bottom>x.top;return {top:Math.round(r.top),height:Math.round(r.height),covers_buy:hit(b)||hit(o)};});
   if(process.env.CONSENT!=="1")await page.evaluate(()=>document.querySelectorAll("[data-consent-banner],[data-country-notice]").forEach(e=>e.remove()));
   const tag=`${m}-${width}-${name}`;
   if(process.env.NOSHOT!=="1"){
    await page.screenshot({path:path.join(out,tag+".jpg"),type:"jpeg",quality:60});
    const h=await page.evaluate(()=>document.documentElement.scrollHeight);
    // Lazy pictures load as the shopper scrolls: walk down once, then take the whole page.
    await page.evaluate(async()=>{for(let y=0;y<Math.min(document.documentElement.scrollHeight,5000);y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,60));}scrollTo(0,0);});
    await page.waitForTimeout(250);
    await page.screenshot({path:path.join(out,tag+"-full.jpg"),type:"jpeg",quality:55,fullPage:true,clip:{x:0,y:0,width,height:Math.min(h,4200)}});
   }
   result[tag]={status:answer?.status()??0,consent,...await page.evaluate(measure).catch(e=>({error:String(e)})),errors:errors.splice(0)};
  }
  await ctx.close();
 };
 const jobs=stores.flatMap(m=>widths.map(w=>[m,w]));
 await Promise.all(Array.from({length:Number(process.env.PARALLEL||5)},async()=>{for(let j;(j=jobs.shift());)await run(...j);}));
 await browser.close();
 fs.writeFileSync(path.join(out,"measures.json"),JSON.stringify(result,null,1));
 for(const [k,v] of Object.entries(result))console.log(k,v.status,"price",v.price,"button",v.button,"h",v.height,v.over>0?"OVERFLOW "+v.over:"","twice",v.twice?.length,"links",v.links?.join(" "),"small",v.small?.length,v.errors.length?"ERR "+v.errors[0]:"");
})();
