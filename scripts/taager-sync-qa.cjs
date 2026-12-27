/* The Taager sync button (tools/taager/sync.js) in a real Chromium against a pretend taager.com: no network, made-up products.
   Run 1: a store with a banner, an offers list, a campaign page, a list that no longer exists, and private pages.
   Run 2: a quick run of the same browser (a sale ended without the listing showing it). Run 3: a store with none of these.
   Run: node scripts/taager-sync-qa.cjs */
const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path");
const code=fs.readFileSync(path.join(__dirname,"../tools/taager/sync.bookmarklet.txt"),"utf8").replace(/^javascript:/,"");
const SECRET="Bearer eyJhbGciOiJIUzI1NiJ9.SECRETSECRETSECRETSECRETSECRET.x",bad=[];const ok=(y,w,s)=>{if(!y)bad.push(w+(s===undefined?"":" "+JSON.stringify(s).slice(0,600)));};
const skus=["SASALE1","SABOX01","SAFLAT1"];let saleOn=true,empty=false;const read=[];
const variants=()=>skus.map((sku,i)=>({sku,productId:101+i,variantId:1,name:"P"+i,type:i===1?"bundle":"product",isPrimary:true,financials:{price:100,originalPrice:70,profit:30}}));
const detail=n=>({productId:n,country:"SAU",variants:[{sku:skus[n-101],financials:{price:100,originalPrice:70,profit:30,discounts:n===101&&saleOn?[{type:"sale",price:80,profit:20}]:[]},...(n===102?{bundleItems:[{sku:"X",quantity:2}]}:{})}]});
const page=(p,links)=>`<!doctype html><title>${p}</title><body>${links}<script>
if(${JSON.stringify(p)}==="/sa/explore/products/old-deals")history.replaceState(null,"","/sa/explore/products");
const get=u=>{const x=new XMLHttpRequest();x.open("GET","https://merchant.api.taager.com"+u);x.setRequestHeader("Authorization",${JSON.stringify(SECRET)});x.setRequestHeader("taagerid","1");x.send();};
setInterval(()=>get("/api/ping"),300);const once=setInterval(()=>{clearInterval(once);get("/api/list?of="+encodeURIComponent(${JSON.stringify(p)}));get("/api/banners");},250);</script>`;
const LINKS=`<a href="/sa/campaigns/white-friday?token=SECRETSECRET#x"><img alt="تخفيضات نهاية العام" src="data:,"></a><a href="/sa/explore/products/weekend-offers">عروض نهاية الأسبوع</a><a href="/sa/explore/products/old-deals">Old deals</a>
<a href="/sa/wallet">Wallet</a><a href="/sa/account/settings">Me</a><a href="/sa/session/eyJhbGciOiJIUzI1NiJ9SECRETSECRETSECRETSECRET">x</a><a href="/sa/products/101">P</a><a href="https://elsewhere.example/sa/deals">Out</a><a href="/sa/info">Info</a>`;
(async()=>{
 const browser=await chromium.launch(),ctx=await browser.newContext({acceptDownloads:true});
 await ctx.addInitScript(()=>{const o=window.setTimeout;window.setTimeout=(f,t,...a)=>o(f,(t||0)/8,...a);});
 await ctx.route("**/*",r=>{const u=new URL(r.request().url()),cors={"access-control-allow-origin":"*","access-control-allow-headers":"*"};
  if(r.request().method()==="OPTIONS")return r.fulfill({status:204,headers:cors});
  if(u.hostname==="merchant.api.taager.com"){let j={};const m=/^\/api\/products\/(\d+)\/merchant-info(\/alternatives)?$/.exec(u.pathname);
   if(u.pathname==="/api/products/variants")j=u.searchParams.get("page")==="1"?variants():[];else if(m){if(!m[2])read.push(Number(m[1]));j=m[2]?[]:detail(Number(m[1]));}
   else if(u.pathname==="/api/banners")j=empty?[]:[{title:"Ramadan",ctaUrl:"/campaigns/ramadan?auth=SECRETSECRET"},{title:"Pay",link:"/sa/payments/card"}];
   else if(u.pathname==="/api/list"){const of=u.searchParams.get("of");j=/best-seller$/.test(of)?[{sku:"SASALE1"}]:/featured$/.test(of)?[{sku:"SABOX01"}]:/weekend-offers$/.test(of)?{items:[{sku:"SAFLAT1"},{sku:"SASALE1"}]}:/old-deals$/.test(of)?[{sku:"SABOX01"}]:[];}
   return r.fulfill({json:j,headers:cors});}
  if(u.hostname==="taager.com")return r.fulfill({contentType:"text/html; charset=utf-8",body:page(u.pathname,empty?'<a href="/sa/info">Info</a>':LINKS)});
  return r.abort();});
 const p=await ctx.newPage();let mode="quick";p.on("dialog",d=>d.type()==="confirm"?d.dismiss():d.type()==="alert"?(bad.push("alert: "+d.message()),d.dismiss()):d.accept(/^Which/.test(d.message())?"sa":/^Mode/.test(d.message())?mode:"0"));
 const run=async()=>{read.length=0;await p.goto("https://taager.com/sa/explore/products");await p.evaluate(c=>{(0,eval)(c);},code);await p.getByText(/^.*Finished\./).first().waitFor({timeout:75000});
  const [d]=await Promise.all([p.waitForEvent("download"),p.getByRole("button",{name:"Download file"}).click()]);const text=fs.readFileSync(await d.path(),"utf8");ok(!/SECRET/.test(text),"no part of the login token is in the file");return JSON.parse(text);};
 const a=await run(),paths=(a.places.sa||[]).map(x=>x.path).sort();
 ok(a.version===8&&a.countries[0].complete&&a.countries[0].counts.details===3,"run 1 reads everything",a.countries[0].counts);
 ok(JSON.stringify(paths)===JSON.stringify(["/sa/campaigns/ramadan","/sa/campaigns/white-friday","/sa/explore/products/best-seller","/sa/explore/products/old-deals","/sa/explore/products/weekend-offers","/sa/info"].filter(x=>paths.includes(x)||!/best-seller/.test(x)).sort()),"the addresses, and no private one",paths);
 const w=a.places.sa.find(x=>/weekend/.test(x.path));ok(w&&w.kind==="offers"&&w.products===2&&w.name==="عروض نهاية الأسبوع","the offers list with its name",w);ok(a.places.sa.find(x=>/white-friday/.test(x.path)).name==="تخفيضات نهاية العام","a banner's name is its picture's text");
 const s=a.sections.sa;ok(JSON.stringify(s["list:weekend-offers"].skus)===JSON.stringify(["SAFLAT1","SASALE1"])&&!("list:old-deals" in s),"the offers list is read; one that is gone is not",Object.keys(s));ok(s.best_seller.skus[0]==="SASALE1"&&s.featured.skus[0]==="SABOX01","the two known lists still are",s);
 saleOn=false;const b=await run();ok(b.countries[0].mode==="quick"&&read[0]===101,"a quick run looks at the running sale first",read);ok(b.countries[0].details[101].variants[0].financials.discounts.length===0,"and sees that it ended");
 empty=true;const c=await run();ok(Object.keys(c.sections.sa).join()==="best_seller,featured"&&!c.places.sa.some(x=>/offer|deal|campaign/.test(x.path)),"nothing is invented where there is nothing",[Object.keys(c.sections.sa),c.places.sa]);
 await browser.close();if(bad.length){console.error("FAILED\n"+bad.join("\n"));process.exit(1);}console.log("PASSED: the sync button, 3 runs");
})().catch(e=>{console.error(e,bad);process.exit(1);});
