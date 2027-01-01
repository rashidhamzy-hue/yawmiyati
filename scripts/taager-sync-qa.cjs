/* The Taager sync button (tools/taager/sync.js) in a real Chromium against a pretend taager.com: no network, made-up products.
   Run 1: a store with a banner, an offers list, a campaign page, a list that no longer exists, and private pages.
   Run 2: a quick run of the same browser (a sale ended without the listing showing it). Run 3: a store with none of these.
   Run 4: all five countries: the six fixed lists of each, read to the last page (numbered pages, a "more" button, an offset), a country
   without one of the pages, a page that answers "not found", one that shows every product, and an empty one. The price of several pieces
   that a list shows stays apart: the product's own price in the file is the price of one.
   Run: node scripts/taager-sync-qa.cjs */
const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path");
// Runs without the owner page's plan: the old questions.
const own=async p=>{const b=p.getByRole("button",{name:"Choose myself"});await p.waitForFunction(()=>/Choose myself|Getting ready|Reading|Country \d/.test(document.body.innerText),null,{timeout:60000});if(await b.count())await b.click();};
const code=fs.readFileSync(path.join(__dirname,"../tools/taager/sync.bookmarklet.txt"),"utf8").replace(/^javascript:/,"");
const SECRET="Bearer eyJhbGciOiJIUzI1NiJ9.SECRETSECRETSECRETSECRETSECRET.x",bad=[];const ok=(y,w,s)=>{if(!y)bad.push(w+(s===undefined?"":" "+JSON.stringify(s).slice(0,600)));};
const skus=["SASALE1","SABOX01","SAFLAT1"];let saleOn=true,empty=false,many=false;const read=[],visited=new Set(),five={sa:"SAU",ae:"ARE",om:"OMN",eg:"EGY",iq:"IRQ"};
const variants=()=>skus.map((sku,i)=>({sku,productId:101+i,variantId:1,name:"P"+i,type:i===1?"bundle":"product",isPrimary:true,financials:{price:100,originalPrice:70,profit:30}}));
/* Run 4: 70 products a country, P1…P70. */
const code4=(c,i)=>c.toUpperCase()+"P"+i,all4=c=>Array.from({length:70},(_,i)=>({sku:code4(c,i+1),productId:1000+i+1,variantId:1,name:"P"+(i+1),type:"product",isPrimary:true,financials:{price:100,originalPrice:70,profit:30,...(i<5?{tieredPricing:[{quantity:2,price:180,profit:50}]}:{})}}));
const pick4=(c,from,to,more)=>all4(c).slice(from-1,to).map(x=>({...x,...(more?more(x):{})}));
const list4=(c,u)=>{const q=u.searchParams,p=Number(q.get("page")),n=Number(q.get("offset"));switch(q.get("of")){
 case"offers":return p<=4?{data:{items:pick4(c,(p-1)*10+1,p===4?33:p*10,()=>({financials:{price:100,profit:30,discounts:[{type:"sale",price:80,profit:20}]}}))}}:{data:{items:[]}};
 case"quantity":return{results:n<20?pick4(c,n+1,n+8>20?20:n+8,()=>({financials:{price:180,tieredPricing:[{quantity:2,price:180,profit:50}]}})):[]};
 case"arrivals":return pick4(c,(p-1)*12+1,p*12>24?24:p*12);case"best":return[{sku:code4(c,9)},{sku:code4(c,3)}];case"recommended":return pick4(c,40,42);case"every":return pick4(c,1,70);default:return[];}};
const page4=(p)=>{const[,c,,,slug]=p.split("/"),ask={offers:"offers&page=1",featured:"none","best-seller":"best"}[slug];let body="<p>Taager</p>",js="";
 // Recommendations: products, and buttons that must never be pressed ("More" too).
 if(p.endsWith("/recommendations")){body=c==="ae"?"<p>Nothing yet</p>":["Request product","اطلب المنتج","Request to lock stock","Preorder exclusive quantity","Load more"].map(t=>`<button onclick="get('/api/pressed')">${t}</button>`).join("");js=c==="sa"||c==="iq"?'get("/api/lists?of=recommended");':c==="om"?'history.replaceState(null,"","/om/explore/products");':"";}
 else if(slug==="discount-on-quantities")js='get("/api/lists?of=quantity&limit=8&offset=0");';
 else if(slug==="new-arrivals"){body='<header><button onclick="document.title=1">Next</button></header><button id="m" onclick="get(\'/api/arrivals/\'+(++n)+\'?country='+c+'\');if(n>=3)this.remove()">عرض المزيد</button>';js='window.n=1;get("/api/arrivals/1?country='+c+'");';}
 else if(slug==="second-in-placement"){if(c==="om")js='history.replaceState(null,"","/om/explore/products");';else if(c==="iq")body="<h1>404</h1><p>Page not found</p>";else if(c==="eg")js='get("/api/lists?of=every");';else if(c==="ae")body="<p>No products now</p>";else js='get("/api/lists?of=offers&page=1");';}
 else if(ask)js='get("/api/lists?of='+ask+'");';
 return `<!doctype html><meta charset="utf-8"><title>${p}</title><body>${body}<script>const get=u=>{const x=new XMLHttpRequest();x.open("GET","https://merchant.api.taager.com"+u+(u.indexOf("country=")<0?"&c=${c}":""));x.setRequestHeader("Authorization",${JSON.stringify(SECRET)});x.setRequestHeader("taagerid","1");x.send();};
 setInterval(()=>get("/api/ping?c=1"),300);setTimeout(()=>get("/api/categories?c=1"),600);setTimeout(()=>{${js}},900);</script>`;};
const detail4=(country,n)=>({productId:n,country,variants:[{sku:code4(Object.keys(five).find(k=>five[k]===country),n-1000),financials:{price:100,originalPrice:70,profit:30,discounts:n<=1005?[{type:"sale",price:80,profit:20}]:[]}}]});
const detail=n=>({productId:n,country:"SAU",variants:[{sku:skus[n-101],financials:{price:100,originalPrice:70,profit:30,discounts:n===101&&saleOn?[{type:"sale",price:80,profit:20}]:[]},...(n===102?{bundleItems:[{sku:"X",quantity:2}]}:{})}]});
const page=(p,links)=>`<!doctype html><title>${p}</title><body>${links}<script>
if(${JSON.stringify(p)}==="/sa/explore/products/old-deals")history.replaceState(null,"","/sa/explore/products");
const get=u=>{const x=new XMLHttpRequest();x.open("GET","https://merchant.api.taager.com"+u);x.setRequestHeader("Authorization",${JSON.stringify(SECRET)});x.setRequestHeader("taagerid","1");x.send();};
setInterval(()=>get("/api/ping"),300);const once=setInterval(()=>{clearInterval(once);get("/api/list?of="+encodeURIComponent(${JSON.stringify(p)}));get("/api/banners");get("/api/categories");},250);</script>`;
const LINKS=`<a href="/sa/campaigns/white-friday?token=SECRETSECRET#x"><img alt="تخفيضات نهاية العام" src="data:,"></a><a href="/sa/explore/products/weekend-offers">عروض نهاية الأسبوع</a><a href="/sa/explore/products/old-deals">Old deals</a>
<a href="/sa/wallet">Wallet</a><a href="/sa/account/settings">Me</a><a href="/sa/session/eyJhbGciOiJIUzI1NiJ9SECRETSECRETSECRETSECRET">x</a><a href="/sa/products/101">P</a><a href="https://elsewhere.example/sa/deals">Out</a><a href="/sa/info">Info</a>`;
const PART=process.argv[2];
// The parts know nothing of each other: they run side by side.
if(!PART){Promise.all(["store","empty","sa,ae","om,eg","iq"].map(x=>new Promise(d=>require("node:child_process").spawn(process.execPath,[__filename,x],{stdio:"inherit"}).on("exit",d)))).then(c=>process.exit(c.some(Boolean)?1:0));}
else (async()=>{
 const fast=PART==="store"||PART==="empty"?12:25;
 const browser=await chromium.launch(),ctx=await browser.newContext({acceptDownloads:true});
 await ctx.addInitScript(q=>{const o=window.setTimeout;window.setTimeout=(f,t,...a)=>o(f,(t||0)/q,...a);const B=window.Blob;window.Blob=function(p,x){return new B((p||[]).map(s=>typeof s==="string"?s.replace("e.data[1])","e.data[1]/"+q+")"):s),x);};},fast);
 const TREE=[{id:7,name:"All",children:[]}]; // One category that holds everything: the proof of a complete read needs it.
 await ctx.route("**/*",r=>{const u=new URL(r.request().url()),cors={"access-control-allow-origin":"*","access-control-allow-headers":"*"};
  if(r.request().method()==="OPTIONS")return r.fulfill({status:204,headers:cors});
  if(u.pathname==="/api/pressed")bad.push("a button was pressed on the recommendations page");
  if(many&&u.hostname==="merchant.api.taager.com"){const country=r.request().headers()["country"],c=Object.keys(five).find(k=>five[k]===country)||u.searchParams.get("c")||u.searchParams.get("country");let j={};const m=/^\/api\/products\/(\d+)\/merchant-info(\/alternatives)?$/.exec(u.pathname),a=/^\/api\/arrivals\/(\d)$/.exec(u.pathname);
   if(u.pathname==="/api/products/variants"){const p=Number(u.searchParams.get("page"));j=all4(c).slice((p-1)*50,p*50);}else if(m){if(!m[2])read.push(c+m[1]);j=m[2]?[]:detail4(country,Number(m[1]));}else if(a)j=pick4(c,(a[1]-1)*8+1,a[1]*8);else if(u.pathname==="/api/lists")j=list4(c,u);else if(u.pathname==="/api/categories")j=TREE;
   return r.fulfill({json:j,headers:cors});}
  if(many&&u.hostname==="taager.com"){visited.add(u.pathname);return r.fulfill({contentType:"text/html; charset=utf-8",body:page4(u.pathname)});}
  if(u.hostname==="merchant.api.taager.com"){let j={};const m=/^\/api\/products\/(\d+)\/merchant-info(\/alternatives)?$/.exec(u.pathname);
   if(u.pathname==="/api/products/variants")j=u.searchParams.get("page")==="1"?variants():[];else if(m){if(!m[2])read.push(Number(m[1]));j=m[2]?[]:detail(Number(m[1]));}
   else if(u.pathname==="/api/categories")j=TREE;else if(u.pathname==="/api/banners")j=empty?[]:[{title:"Ramadan",ctaUrl:"/campaigns/ramadan?auth=SECRETSECRET"},{title:"Pay",link:"/sa/payments/card"}];
   else if(u.pathname==="/api/list"){const of=u.searchParams.get("of");j=/best-seller$/.test(of)?[{sku:"SASALE1"}]:/featured$/.test(of)?[{sku:"SABOX01"}]:/weekend-offers$/.test(of)?{items:[{sku:"SAFLAT1"},{sku:"SASALE1"}]}:/old-deals$/.test(of)?[{sku:"SABOX01"}]:[];}
   return r.fulfill({json:j,headers:cors});}
  if(u.hostname==="taager.com")return r.fulfill({contentType:"text/html; charset=utf-8",body:page(u.pathname,empty?'<a href="/sa/info">Info</a>':LINKS)});
  return r.abort();});
 const p=await ctx.newPage();let mode="quick";p.on("dialog",d=>d.type()==="confirm"?d.dismiss():d.type()==="alert"?(bad.push("alert: "+d.message()),d.dismiss()):d.accept(/^Which/.test(d.message())?(many?PART:"sa"):/^Mode/.test(d.message())?mode:"0"));
 const run=async()=>{read.length=0;await p.goto("https://taager.com/sa/explore/products");await p.evaluate(c=>{(0,eval)(c);},code);await own(p);await p.getByText(/^.*Finished\./).first().waitFor({timeout:110000});
  const [d]=await Promise.all([p.waitForEvent("download"),p.getByRole("button",{name:"Download file"}).click()]);const text=fs.readFileSync(await d.path(),"utf8");ok(!/SECRET/.test(text),"no part of the login token is in the file");return JSON.parse(text);};
 if(PART==="empty"){empty=true;const c=await run();ok(Object.values(c.sections.sa).every((x)=>/best-seller|featured/.test(x.path)||!x.skus.length)&&!Object.keys(c.sections.sa).some((k)=>/weekend|recomm/.test(k))&&!c.places.sa.some(x=>/offer|deal|campaign/.test(x.path)),"nothing is invented where there is nothing",[Object.keys(c.sections.sa),c.places.sa]);
 }else if(PART==="store"){
 const a=await run(),paths=(a.places.sa||[]).map(x=>x.path).sort();
 ok(a.version===15&&a.countries[0].complete&&a.countries[0].counts.details===3,"run 1 reads everything",a.countries[0].counts);
 ok(JSON.stringify(paths)===JSON.stringify(["/sa/campaigns/ramadan","/sa/campaigns/white-friday","/sa/explore/products/best-seller","/sa/explore/products/old-deals","/sa/explore/products/weekend-offers","/sa/info","/sa/recommendations"].filter(x=>paths.includes(x)||!/best-seller/.test(x)).sort()),"the addresses, and no private one",paths);
 const w=a.places.sa.find(x=>/weekend/.test(x.path));ok(w&&w.kind==="offers"&&w.products===2&&w.name==="عروض نهاية الأسبوع","the offers list with its name",w);ok(a.places.sa.find(x=>/white-friday/.test(x.path)).name==="تخفيضات نهاية العام","a banner's name is its picture's text");
 const s=a.sections.sa;ok(JSON.stringify(s["list:weekend-offers"].skus)===JSON.stringify(["SAFLAT1","SASALE1"])&&!("list:old-deals" in s),"the offers list is read; one that is gone is not",Object.keys(s));ok(s.best_seller.skus[0]==="SASALE1"&&s.featured.skus[0]==="SABOX01","the two known lists still are",s);
 saleOn=false;const b=await run();ok(b.countries[0].mode==="quick"&&read[0]===101,"a quick run looks at the running sale first",read);ok(b.countries[0].details[101].variants[0].financials.discounts.length===0,"and sees that it ended");
 }else{many=true;const d=await run(),fixed=["offers","discount-on-quantities","second-in-placement","new-arrivals","best-seller","featured"];
 for(const k of PART.split(",")){const s4=d.sections[k],at=(n)=>s4["list:"+n],P=(from,to)=>Array.from({length:to-from+1},(_,i)=>code4(k,from+i)).join();
  for(const f of fixed)ok(visited.has(`/${k}/explore/products/${f}`),"the fixed address is opened: "+k+" "+f);
  ok(at("offers").state==="read"&&at("offers").complete&&at("offers").pages>=4&&at("offers").skus.join()===P(1,33),"offers, every numbered page: "+k,{...at("offers"),prices:0});
  ok(at("offers").prices[code4(k,1)].sale===80,"the sale price the list shows is kept for comparing: "+k,at("offers").prices[code4(k,1)]);
  ok(at("discount-on-quantities").complete&&at("discount-on-quantities").skus.join()===P(1,20),"quantity discounts, by offset: "+k,{...at("discount-on-quantities"),prices:0});
  ok(at("new-arrivals").complete&&at("new-arrivals").skus.join()===P(1,24),"new arrivals, by the more button: "+k,{...at("new-arrivals"),prices:0});
  ok(s4.best_seller.skus.join()===[code4(k,9),code4(k,3)].join(),"best sellers in Taager's order: "+k,s4.best_seller);ok(s4.featured.state==="empty"&&!s4.featured.skus.length,"an empty list is empty, not an error: "+k,s4.featured);
  ok(visited.has(`/${k}/recommendations`)&&(k==="sa"||k==="iq"?at("recommendations").skus.join()===P(40,42):!("list:recommendations" in s4)),"recommendations: an extra list with products, nothing when empty: "+k,at("recommendations"));
  const second=at("second-in-placement"),want={sa:"read",ae:"empty",om:"missing",eg:"missing",iq:"missing"}[k];ok(second.state===want&&(want==="read")===(second.skus.length>0),"cross-selling page: "+k,{...second,prices:0});
  const block=d.countries.find((x)=>x.market===k);ok(block.complete&&!block.errors.length&&block.listing.length===70,"a page that is not there is no error of the read: "+k,block.errors);
  // The list showed 180 for two pieces as its price; the product stays at 100 for one.
  ok(at("discount-on-quantities").prices[code4(k,1)].one===180&&block.listing.every((v)=>v.financials.price===100&&v.financials.profit===30),"the price of two is never the price of one: "+k,block.listing[0]);
  for(let i=1;i<=33;i++)if(!block.details[1000+i]){ok(false,"every product in the offers list is looked at: "+k+" "+i);break;}}}
 await browser.close();if(bad.length){console.error("FAILED\n"+bad.join("\n"));process.exit(1);}console.log("PASSED: the sync button, "+(PART==="store"?"2 runs in one store":PART==="empty"?"a store without any list":PART+", six fixed lists each"));
})().catch(e=>{console.error(e,bad);process.exit(1);});
