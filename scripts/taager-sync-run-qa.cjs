/* The Taager sync button v11 (tools/taager/sync.js) in a real Chromium against a pretend taager.com with made-up products and no network:
   what broke on the real site on 28 December 2026, and what must hold since.
   login:  the login dies in the main listing, in a category, in a list and on a product page; each time the same request is asked again.
           It is also renewed every 8 minutes.
   signin: three renewals fail, nothing goes on with the dead login, and Continue works after signing in.
   resume: the tab closes in the middle of a full read; the next click continues and reads no product page twice.
   cats:   main and sub-categories, a category known only from a product page, a new one the next day, a product in two categories, a product
           only a sub-category shows, special names, a sale hidden behind "second_placement", a quick run.
   short:  the main listing breaks off: a list larger than it is kept, nothing is called complete; a list that shrank is "not sure".
   broken: categories that only answer with a server error do not stop the run, and the country is not called complete.
   stored: the owner page answers that a part was not stored: the box is red, names the part, and never says "Everything is complete"; the file is
           sent once more at the end, and when everything is stored then, the box is green.
   stock:  the short mode: price and stock of the main list and nothing else, sent as its own kind of file, repeated by itself; a broken page is said.
   plan:   the owner page says what is due and only that is read: nothing, the hot list, prices and stock, a quick sync that must be a full one, a
           repeat that ends when the rhythm changes, an owner page that does not answer, and an answer with nonsense in it.
   test:   one small country completely, the others' categories and first pages, a file only.
   Run: node scripts/taager-sync-run-qa.cjs [part] */
const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path");
// Runs without the owner page's plan: the old questions.
const own=async p=>{const b=p.getByRole("button",{name:"Choose myself"});await p.waitForFunction(()=>/Choose myself|Getting ready|Reading|Country \d/.test(document.body.innerText),null,{timeout:60000});if(await b.count())await b.click();};
const code=fs.readFileSync(path.join(__dirname,"../tools/taager/sync.bookmarklet.txt"),"utf8").replace(/^javascript:/,"");
const PARTS=["login","signin","resume","cats","short","broken","stored","test","stock","plan"],PART=process.argv[2];
if(!PART){Promise.all(PARTS.map(x=>new Promise(d=>require("node:child_process").spawn(process.execPath,[__filename,x],{stdio:"inherit"}).on("exit",d)))).then(c=>process.exit(c.some(Boolean)?1:0));return;}
const bad=[],ok=(y,w,s)=>{if(!y)bad.push(w+(s===undefined?"":" "+JSON.stringify(s).slice(0,700)));};
const C={SAU:"sa",ARE:"ae",OMN:"om",EGY:"eg",IRQ:"iq"},sku=(c,n)=>c.toUpperCase()+"P"+String(n).padStart(3,"0");
/* ---- the pretend shop */
const T={count:120,hiddenFromMain:new Set([115]),sale:new Set([4]),behindSecond:new Set([7]),second:new Set([7,8]),bundle:new Set([11]),
 cats:{1:{name:"Home",kids:[2,3]},2:{name:"Kitchen",of:n=>n<=60},3:{name:"Cleaning",of:n=>n>50&&n<=115},4:{name:"White Friday",of:n=>n<=9},77:{name:"Leisure bundles",secret:true,of:n=>n===11||n===12}},
 own:n=>n===12?77:n<=60?2:3,broken:null,best:25};
let good=1,serial=1,renewOk=true;const token=()=>"Bearer h."+Buffer.from(JSON.stringify({exp:2000000000+serial,n:serial})).toString("base64url")+".SECRETSECRETSECRETSECRET"+serial;
const die=()=>{good=serial+1;};
const log=[],pages=[];
const fin=n=>{const f={price:100,originalPrice:70,profit:30,discountType:null,discountedPrice:null};
 if(T.second.has(n))Object.assign(f,{discountType:"second_placement",discountedPrice:60,discountedProfit:10,discountStartsAt:"2026-12-01T00:00:00Z",discountExpiresAt:"2027-01-30T00:00:00Z"});
 else if(T.sale.has(n))Object.assign(f,{discountType:"sale",discountedPrice:80,discountedProfit:20,discountStartsAt:"2026-12-01T00:00:00Z",discountExpiresAt:"2027-01-30T00:00:00Z"});return f;};
const row=(c,n)=>({sku:sku(c,n),productId:1000+n,variantId:5000+n,name:"Product "+n,type:T.bundle.has(n)?"bundle":"product",isPrimary:true,financials:fin(n),stockAvailability:{stockBucket:"from_20_to_50"}});
const detail=(c,country,n)=>({productId:1000+n,country,name:"Product "+n,categoryId:T.own(n),active:true,variants:[{sku:sku(c,n),variantId:5000+n,newFieldOfTaager:1,financials:{price:100,originalPrice:70,profit:30,discounts:[...(T.second.has(n)?[{type:"second_placement",price:60,profit:10}]:[]),...(T.sale.has(n)||T.behindSecond.has(n)?[{type:"sale",price:80,profit:20,expiresAt:"2027-01-30T00:00:00Z"}]:[])]},...(T.bundle.has(n)?{bundleItems:[{productId:1001,sku:sku(c,1),quantity:2}]}:{})}]});
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i),all=()=>range(1,T.count);
let hook=()=>null;
const api=(u,country)=>{const c=C[country],q=u.searchParams,p=Number(q.get("page")||1);let m;
 const h=hook(u,c);if(h)return h;
 if(u.pathname==="/api/products/variants"){const cat=q.get("categoryId"),size=Number(q.get("pageSize"));let ns=cat?(T.cats[cat]?(T.cats[cat].kids||[cat]).flatMap(k=>T.cats[k].of?all().filter(T.cats[k].of):[]):null):all().filter(n=>!T.hiddenFromMain.has(n));if(!ns)return{status:404,json:{}};ns=[...new Set(ns)];
  if(q.get("query"))ns=ns.filter(n=>sku(c,n)===q.get("query"));return{json:ns.slice((p-1)*size,p*size).map(n=>row(c,n))};}
 if((m=/^\/api\/products\/(\d+)\/merchant-info(\/alternatives)?$/.exec(u.pathname))){if(m[2])return{json:[]};pages.push(c+(m[1]-1000));return{json:detail(c,country,m[1]-1000)};}
 if(u.pathname==="/api/categories")return{json:{data:Object.entries(T.cats).filter(([k,x])=>!x.secret&&!Object.values(T.cats).some(y=>(y.kids||[]).includes(Number(k)))).map(([k,x])=>({id:Number(k),name:{en:x.name},children:(x.kids||[]).map(i=>({id:i,name:{en:T.cats[i].name}}))}))}};
 if(u.pathname==="/api/list"){const of=q.get("of"),from=(p-1)*10;const ns={"best-seller":range(1,T.best),offers:T.offers||[4,7],"discount-on-quantities":range(1,35),"second-in-placement":[7,8],"new-arrivals":all(),featured:all()}[of]||[];return{json:{items:ns.slice(from,from+10).map(n=>row(c,n))}};}
 return{json:{}};};
const html=p=>{const[,c,,,slug,id]=p.split("/"),lists=["best-seller","offers","discount-on-quantities","second-in-placement","new-arrivals","featured"],cat=slug==="category"?T.cats[id]:null;
 return `<!doctype html><meta charset="utf-8"><body><h1>${cat?cat.name:"Taager"}</h1><a href="/${c}/explore/products/category/4">White Friday</a><button onclick="get('/api/pressed')">Add to store</button><script>
 const get=u=>{const x=new XMLHttpRequest();x.open("GET","https://merchant.api.taager.com"+u);x.setRequestHeader("Authorization",${JSON.stringify(token())});x.setRequestHeader("taagerid","1");x.setRequestHeader("country","${Object.keys(C).find(k=>C[k]===c)}");x.send();};
 setInterval(()=>get("/api/ping"),300);setTimeout(()=>{get("/api/categories");${lists.includes(slug)?`get("/api/list?of=${slug}&page=1");`:""}},200);</script>`;};
(async()=>{
 const owner={no:0,plan:null,files:[]},Q=25,browser=await chromium.launch(),ctx=await browser.newContext({acceptDownloads:true});
 await ctx.addInitScript(([q,signin])=>{const o=window.setTimeout;window.setTimeout=(f,t,...a)=>o(f,(t||0)/q,...a);const B=window.Blob;window.Blob=function(p,x){return new B((p||[]).map(s=>typeof s==="string"?s.replace("e.data[1])","e.data[1]/"+q+")"):s),x);};const D=Date.now;const d0=D();Date.now=()=>(signin?d0+(D()-d0)*5:D())+(Number(window.top.__shift)||0);},[Q,PART==="signin"]);
 await ctx.route("**/*",async r=>{const req=r.request(),u=new URL(req.url()),cors={"access-control-allow-origin":"*","access-control-allow-headers":"*"};
  if(req.method()==="OPTIONS")return r.fulfill({status:204,headers:cors});
  if(u.hostname==="yawmiyati-storefront-staging.rashid-hamzy.workers.dev"){if(u.pathname==="/plan")return owner.plan?r.fulfill({json:owner.plan}):r.abort();if(u.pathname==="/file"){owner.files.push(JSON.parse(req.postData()));return r.fulfill({json:{}});}return r.fulfill({contentType:"text/html; charset=utf-8",body:`<!doctype html><script>addEventListener("message",e=>{if(e.data&&e.data.type==="ym-taager-plan")fetch("/plan").then(x=>x.json()).then(p=>e.source.postMessage({type:"ym-taager-plan-ack",...p},"*")).catch(()=>{});if(e.data&&e.data.type==="ym-taager-sync"){fetch("/file",{method:"POST",body:JSON.stringify(e.data.file)});const k=Number(localStorage.sent||0);localStorage.sent=k+1;e.source.postMessage(k<${owner.no}?{type:"ym-taager-ack",ok:false,error:"the products are in, but this part was not stored: Saudi Arabia: quantity discounts (too long)"}:{type:"ym-taager-ack",ok:true,message:"stored"},"*");}});</script>`});}
  if(req.method()!=="GET")bad.push("something was sent to Taager: "+req.method()+" "+u.pathname);
  if(u.hostname==="taager.com"){if(renewOk){if(good>serial)serial=good;}return r.fulfill({contentType:"text/html; charset=utf-8",body:html(u.pathname)});}
  if(u.hostname!=="merchant.api.taager.com")return r.abort();
  if(u.pathname==="/api/pressed")bad.push("a button was pressed");
  const t=req.headers()["authorization"]||"",n=Number((/SECRET(\d+)$/.exec(t)||[])[1]||0),own=!/ping|categories|\/list/.test(u.pathname)||(u.pathname==="/api/list"&&Number(u.searchParams.get("page"))>1);
  if(own)log.push({path:u.pathname+u.search,n,dead:n<good});
  if(n<good)return r.fulfill({status:401,json:{},headers:cors});
  const a=api(u,req.headers()["country"]);return r.fulfill({status:a.status||200,json:a.json||{},headers:cors});});
 let minutes="0",mode="full",which="sa",cont=true,send=false;const asked=[];
 const newTab=async()=>{const p=await ctx.newPage();p.on("dialog",d=>{asked.push(d.message());return d.type()==="confirm"?((/did not finish/.test(d.message())&&cont)||(/^Send results/.test(d.message())&&send)?d.accept():d.dismiss()):d.type()==="alert"?(bad.push("alert: "+d.message()),d.dismiss()):d.accept(/^Which/.test(d.message())?which:/^Mode/.test(d.message())?mode:/minutes/.test(d.message())?minutes:"0");});p.on("pageerror",e=>bad.push("page error: "+e.message));return p;};
 const start=async p=>{await p.goto("https://taager.com/sa/explore/products");await p.evaluate(c=>{(0,eval)(c);},code);await own(p);};
 const end=async(p,ms)=>{await p.locator("#ym-state").waitFor({timeout:ms||100000});const [d]=await Promise.all([p.waitForEvent("download"),p.getByRole("button",{name:"Download file"}).click()]);const text=fs.readFileSync(await d.path(),"utf8");ok(!/SECRET/.test(text),"no part of the login is in the file");return JSON.parse(text);};
 const head=(p,mk)=>p.locator(`#ym-result th[data-mk=${mk}]`),why=p=>p.locator("#ym-result ~ div").allInnerTexts();
 const p=await newTab();
 if(PART==="login"){
  let a=0,b=0,l=0,d=0;hook=(u)=>{const q=u.searchParams,pg=Number(q.get("page"));
   const kill=()=>{die();return{status:401};};
   if(u.pathname==="/api/products/variants"&&!q.get("categoryId")&&pg===2&&!a++)return kill();
   if(q.get("categoryId")==="3"&&pg===2&&!b++)return kill();
   if(u.pathname==="/api/list"&&q.get("of")==="discount-on-quantities"&&pg===3&&!l++)return kill();
   if(u.pathname==="/api/products/1050/merchant-info"&&!d++)return kill();return null;};
  await start(p);const f=await end(p),s=f.countries[0];
  ok(a>1&&b>1&&l>1&&d>1,"the login died in the listing, a category, a list and a product page, and each was asked again",[a,b,l,d]);
  ok(s.complete&&s.counts.details===120&&s.summary.ok&&await head(p,"sa").getAttribute("data-ok")==="1","the country is complete all the same",[s.errors,s.summary]);
  ok(f.sections.sa["list:discount-on-quantities"].skus.length===35,"and the list is whole",f.sections.sa["list:discount-on-quantities"].stop);
  const again=log.filter(x=>x.dead);ok(again.length<=8,"a dead login is not used again and again",again.length);
  // Every 8 minutes, before it dies.
  mode="quick";serial=good=40;let shifted=0;hook=u=>{if(u.pathname==="/api/products/variants"&&u.searchParams.get("page")==="2"&&!shifted++){good=41;serial=41;p.evaluate(()=>{window.__shift=9*60000;});}return null;};
  await start(p);await end(p);ok(await p.getByText("Taager login renewed").count()===1,"the login is renewed after 8 minutes");
 }else if(PART==="signin"){
  let once=0;hook=u=>{if(u.pathname==="/api/products/1030/merchant-info"&&!once++){die();renewOk=false;return{status:401};}return null;};
  await start(p);await p.getByText("Sign in to Taager again").waitFor({timeout:60000});await p.getByRole("button",{name:"Continue"}).waitFor();
  const n=log.length;await p.waitForTimeout(1500);ok(log.length===n,"nothing is asked with a dead login while waiting",log.length-n);ok(!pages.includes("sa30"),"it waits at the same product");
  const readBefore=pages.length;renewOk=true;await p.getByRole("button",{name:"Continue"}).click();const f=await end(p);
  ok(f.countries[0].complete&&f.countries[0].counts.details===120&&pages.length===120&&readBefore<120&&pages.includes("sa30"),"Continue goes on from there, and nothing is read twice",[pages.length,readBefore,f.countries[0].errors]);
 }else if(PART==="resume"){
  await start(p);while(pages.length<40)await p.waitForTimeout(50);await p.close();const n=pages.length;ok(n<115,"closed in the middle",n);
  const p2=await newTab();await start(p2);await p2.getByText("not read again").first().waitFor({timeout:60000}).catch(()=>bad.push("it says how many it does not read again"));await p2.getByText(/Left: \d+, about/).first().waitFor({timeout:60000}).catch(()=>bad.push("it says how many are left and how long"));const f=await end(p2);
  ok(asked.some(x=>/did not finish/.test(x)),"it asks to continue");const twice=pages.filter((x,i)=>pages.indexOf(x)!==i);ok(twice.length<=2,"product pages of the last 24 hours are not read again",twice);
  ok(f.countries[0].mode==="full"&&f.countries[0].complete&&f.countries[0].counts.details===120,"the file holds everything, from before and after",f.countries[0].counts);
  // Stop, then another click.
  cont=true;asked.length=0;await p2.evaluate(()=>indexedDB.databases().then(()=>new Promise(r=>{const q=indexedDB.open("ym_taager",1);q.onsuccess=()=>{const t=q.result.transaction(["seen","body"],"readwrite");t.objectStore("seen").clear();t.objectStore("body").clear();t.oncomplete=()=>{q.result.close();r();};};})));
  pages.length=0;await start(p2);while(pages.length<20)await p2.waitForTimeout(50);await p2.getByRole("button",{name:"Stop"}).click();const g=await end(p2);
  ok(g.countries[0].complete===false&&await head(p2,"sa").getAttribute("data-ok")==="0"&&(await why(p2)).some(x=>/stopped/.test(x)),"a stopped country is red, with the reason",await why(p2));
  await start(p2);const h=await end(p2);ok(h.countries[0].complete&&new Set(pages).size===120&&pages.length<=122,"another click continues",pages.length);
 }else if(PART==="cats"){
  await start(p);const f=await end(p),s=f.countries[0],k=Object.fromEntries(f.categories.sa.list.map(x=>[x.id,x]));
  ok(Object.keys(k).sort().join()==="1,2,3,4,77","main, sub and hidden categories are found by themselves",Object.keys(k));
  ok(k[2].parent===1&&k[3].parent===1&&k[1].parent===null&&k[77].name==="Leisure bundles"&&k[4].name==="White Friday","names and parents",Object.values(k).map(x=>[x.id,x.name,x.parent]));
  ok(k[3].products===65&&k[3].pages===2&&k[1].products===115&&k[2].products===60,"every category to its last page",Object.values(k).map(x=>[x.id,x.products,x.pages]));
  ok(k[2].skus.includes(sku("sa",55))&&k[3].skus.includes(sku("sa",55)),"a product can be in two categories");
  ok(s.summary.listed===119&&s.diff.added.length===1&&s.diff.added[0].sku===sku("sa",115)&&s.listing.length===120&&s.details[1115],"a product only a sub-category shows is added and read in detail",s.diff);
  ok(s.complete&&s.diff.unexplained.length===0,"complete: no unexplained product",s.errors);
  ok(s.summary.sales===2&&s.summary.second===2&&s.summary.bundles===1,"sales (one hidden behind second_placement), second-product prices, bundles",s.summary);
  ok(s.listing.every(v=>v.financials.price===100),"no discount ever becomes the price of one");
  const o=f.sections.sa["list:offers"].prices;ok(o[sku("sa",4)].sale===80&&o[sku("sa",4)].one===100&&o[sku("sa",7)].second===60&&o[sku("sa",7)].sale===null,"the listing's discount fields go to the right place",o);
  ok(f.sections.sa.featured.skus.length===25&&f.sections.sa["list:new-arrivals"].skus.length===100,"25 featured and 100 new arrivals are kept",[f.sections.sa.featured.skus.length,f.sections.sa["list:new-arrivals"].skus.length]);
  ok(Object.values(f.sections.sa).every(x=>x.stop&&x.stop.reason),"every list says why it stopped");ok(f.fields.sa.detail["variants[].newFieldOfTaager"].n>0&&!JSON.stringify(f.fields).includes("SAP0"),"the names of Taager's fields are counted, no value");
  // The next day: a new category, a sale that started behind a second-product price, one price changed.
  await p.evaluate(()=>{window.__shift=25*3600000;});mode="quick";pages.length=0;T.cats[888]={name:"Ramadan",of:n=>n===20};T.behindSecond.add(8);
  await p.goto("https://taager.com/sa/explore/products");await p.evaluate(()=>{window.__shift=25*3600000;});await p.evaluate(c=>{(0,eval)(c);},code);await own(p);const g=await end(p),s2=g.countries[0];
  ok(g.categories.sa.list.some(x=>x.id===888&&x.name==="Ramadan"&&x.products===1),"a new category is found by itself");
  ok(s2.mode==="quick"&&["sa4","sa7","sa8"].every(x=>pages.includes(x))&&s2.details[1008].variants[0].financials.discounts.some(d=>d.type==="sale"),"a quick run opens every product with any discount, and finds the hidden sale",pages.slice(0,12));
  ok(s2.complete&&s2.listing.length===120&&g.categories.sa.list.length===6,"and reads the categories again",s2.errors);
 }else if(PART==="short"){
  hook=u=>u.pathname==="/api/products/variants"&&!u.searchParams.get("categoryId")&&!u.searchParams.get("query")&&Number(u.searchParams.get("page"))>1?{status:418}:null;T.cats[2].of=n=>n<=30;T.cats[3].of=n=>n>30&&n<=52;
  await start(p);const f=await end(p),s=f.countries[0],q=f.sections.sa;
  ok(!s.complete&&s.errors.some(e=>e.page===2&&e.status===418)&&await head(p,"sa").getAttribute("data-ok")==="0","an unfinished listing is never complete, and says the page and the status",s.errors);
  ok(q["list:new-arrivals"].state==="read"&&q["list:new-arrivals"].skus.length===100&&q["list:discount-on-quantities"].state==="read","lists larger than the unfinished listing are kept",q["list:new-arrivals"].stop);
  ok(s.listing.length>50&&s.diff.added.length>40,"what the lists show is still added",s.diff.added.length);
  // The best sellers show one product where there were 25.
  hook=()=>null;T.best=1;mode="full";const v=await start(p).then(()=>end(p));ok(v.sections.sa.best_seller.state==="unsure"&&v.sections.sa.best_seller.again&&v.sections.sa.best_seller.seen===1&&v.sections.sa.best_seller.last_time===25&&!v.sections.sa.best_seller.skus.length,"a list with less than half of last time is read again, then marked not sure",{...v.sections.sa.best_seller,prices:0});
  ok((await why(p)).some(x=>/best seller: not sure, 1 of 25/.test(x)),"and the table says so",await why(p));
  // Two offers an hour ago and none now: read again, then not sure (owner, 28 Dec 2026: "featured" in the Emirates).
  T.best=25;T.offers=[];const z=await start(p).then(()=>end(p)),zo=z.sections.sa["list:offers"];ok(zo.state==="unsure"&&zo.again&&zo.seen===0&&zo.last_time===2&&!zo.complete,"an empty list that had two products is not sure",zo);
  await p.evaluate(()=>new Promise((yes,no)=>{const q=indexedDB.open("ym_taager",1);q.onsuccess=()=>{const s=q.result.transaction("kv","readwrite").objectStore("kv");s.put({n:2,at:Date.now()-8*864e5},"sa:list:list:offers").onsuccess=()=>yes();};q.onerror=no;}));
  const y=(await start(p).then(()=>end(p))).sections.sa["list:offers"];ok(y.state==="empty","after eight days an empty list is an empty list",y);T.offers=null;
  // A list stopped by server errors says so.
  T.best=25;hook=u=>u.pathname==="/api/list"&&u.searchParams.get("of")==="discount-on-quantities"&&u.searchParams.get("page")==="3"?{status:503}:null;const w=await start(p).then(()=>end(p)),x=w.sections.sa["list:discount-on-quantities"];
  ok(!x.complete&&x.stop.status===503&&log.filter(y=>/of=discount-on-quantities&page=3/.test(y.path)).length>=6,"server errors are tried again, then the status code is kept",x.stop);
 }else if(PART==="stock"){
  mode="stock";which="sa,ae";await start(p);const f=await end(p),s=f.countries[0];
  ok(f.source==="taager-stock"&&f.mode==="stock"&&f.countries.map(c=>c.market).join()==="sa,ae"&&!("listing" in s)&&!("sections" in f)&&s.complete===undefined,"its own kind of file, never a sync",Object.keys(f));
  ok(s.stock.length===119&&Object.keys(s.stock[0]).sort().join()==="financials,sku,stock"&&s.stock[0].stock.stockBucket==="from_20_to_50","price and stock of the whole main list",[s.stock.length,s.stock[0]]);
  ok(pages.length===0&&log.every(x=>/^\/api\/products\/variants\?/.test(x.path)&&!/categoryId/.test(x.path)),"no product page, category or list is opened",log.map(x=>x.path).slice(-3));
  ok(log.length<=8&&await p.locator("#ym-stock [data-ok='1']").count()===2,"a few requests a country",log.length);
  // Sent to the owner page, repeated by itself, and a page that fails.
  send=true;minutes="15";which="sa";owner.no=0;log.length=0;await start(p);await p.getByText("Next run at").waitFor({timeout:60000});ok(/Prices and stock are read/.test(await p.locator("#ym-state").innerText()),"sent and said");const first=log.length;
  hook=u=>u.searchParams.get("page")==="2"?{status:418}:null;await p.evaluate(()=>{window.__shift=16*60000;});await p.getByText("Not every list was read").waitFor({timeout:60000});
  ok(log.length>first&&await p.locator("#ym-stock [data-mk=sa]").getAttribute("data-ok")==="0"&&/page 2 was not read \(418\)/.test(await p.locator("#ym-stock").innerText()),"the next run comes by itself, and a page that was not read is said",await p.locator("#ym-stock").innerText());
  ok(asked.some(x=>/how many minutes/.test(x)),"it asks for minutes");
 }else if(PART==="plan"){
  const click=async p=>{await p.goto("https://taager.com/sa/explore/products");await p.evaluate(c=>{(0,eval)(c);},code);},text=p=>p.locator("body").innerText();
  const S1=(store,what,x)=>({store,name:store,what,why:"Why "+store+".",minutes:2,full_minutes:40,repeat_minutes:null,next_at:null,...x}),none=c=>S1(c,"none"),plan=(...s)=>({ok:true,plan:{at:"",paused:false,stores:s}});
  // Nothing due: nothing is asked of Taager.
  owner.plan=plan(none("sa"),none("ae"));await click(p);await p.getByText("Nothing is due.").waitFor({timeout:30000});ok(log.length===0&&/Why sa\./.test(await text(p)),"nothing due, nothing read",log.length);await p.getByRole("button",{name:"Close"}).click();
  // The hot list alone: two requests a product, one page is gone at Taager, and nonsense in the answer is left out.
  hook=u=>/1009\/merchant-info$/.test(u.pathname)?{status:404}:null;
  owner.plan=plan(S1("sa","hot",{list:[{sku:sku("sa",3),product_id:1003},{sku:sku("sa",4),product_id:1004},{sku:sku("sa",9),product_id:1009},{sku:"<b>x",product_id:7},{sku:sku("sa",5),product_id:"1;x"}]}),none("eg"),{store:"zz",what:"full"});
  await click(p);await p.getByText("This is due").waitFor({timeout:30000});ok(/hot list, about 2 min/.test(await text(p)),"what and how long is said first");await p.getByRole("button",{name:"Start now"}).click();await p.locator("#ym-state").waitFor({timeout:60000});
  let f=owner.files.pop(),c=f.countries[0];ok(owner.files.length===0&&f.source==="taager-stock"&&f.version===15&&c.market==="sa"&&c.stock.map(x=>x.sku).join()===[3,4].map(n=>sku("sa",n)).join()&&c.stock.every(x=>x.detail&&x.detail.variants[0].sku===x.sku&&x.financials&&x.stock.stockBucket),"two products with their own page",c);
  ok(c.errors.length===1&&c.errors[0].productId===1009&&c.errors[0].status===404&&/Taager no longer has it/.test(await text(p)),"a page that is gone is told",c.errors);ok(log.length===5&&!log.some(x=>/alternatives/.test(x.path)),"few requests",log.map(x=>x.path));ok(!/Next look/.test(await text(p)),"and it stops");await p.getByRole("button",{name:"Close"}).click();
  // Prices and stock with the hot list, repeated; then the rhythm changes and it ends.
  hook=()=>null;log.length=0;owner.plan=plan(S1("ae","stock",{repeat_minutes:60,list:[{sku:sku("ae",2),product_id:1002}]}));await click(p);await p.locator("#ym-next").waitFor({timeout:90000});
  f=owner.files.pop();c=f.countries[0];ok(c.stock.length===119&&c.stock.filter(x=>x.detail).length===1&&/Done: everything/.test(await text(p)),"the whole main list, one with its page",[c.stock.length,await text(p)]);
  const n1=log.length;owner.plan=plan(S1("ae","none",{rhythm:"needed"}));await p.evaluate(()=>{window.__shift=61*60000;});await p.getByText("no longer asks to repeat").waitFor({timeout:60000});ok(log.length===n1&&!owner.files.length,"the new rhythm counts at once");await p.getByRole("button",{name:"Close"}).click();
  // A quick sync in a browser that never read this store is a full one, and it says so before it starts. The next one is quick.
  T.count=20;T.hiddenFromMain.clear();owner.plan=plan(S1("om","quick"));await p.evaluate(()=>{window.__shift=0;});await click(p);await p.getByText("This is due").waitFor({timeout:30000});ok(/every product page, about 40 min/.test(await text(p))&&/has not read this store yet/.test(await text(p)),"the true time of a first read",await text(p));
  await p.locator("#ym-state").waitFor({timeout:110000});f=owner.files.pop();ok(f.source==="taager-merchant-sync"&&f.countries[0].mode==="full"&&f.countries[0].complete&&/Done: everything/.test(await text(p)),"read and sent",[f.countries[0].mode,await text(p)]);await p.getByRole("button",{name:"Close"}).click();
  owner.plan=plan(S1("om","quick"));await click(p);await p.getByText("This is due").waitFor({timeout:30000});ok(/quick sync, about 2 min/.test(await text(p)),"then it is a quick one",await text(p));await p.getByRole("button",{name:"Stop"}).click();await p.waitForFunction(()=>!window.__ymSync);ok(!owner.files.length,"Stop before it starts reads nothing");
  // The owner page refuses, or does not answer.
  owner.plan={ok:false,error:"Access denied"};await click(p);await p.getByText("could not say what is due: Access denied").waitFor({timeout:30000});ok(await p.getByRole("button",{name:"Choose myself"}).count()===1,"the old way stays open");
 }else if(PART==="broken"){
  // Six categories in a row that only answer with a server error: written down, and the run goes on by itself. (Taager itself is well.)
  for(const i of range(901,906))T.cats[i]={name:"Broken "+i,of:()=>false};T.count=20;T.hiddenFromMain.clear();hook=u=>Number(u.searchParams.get("categoryId"))>900?{status:500}:null;const y=await start(p).then(()=>end(p));
  ok(y.countries[0].errors.filter(e=>e.category>900&&e.status===500).length===6&&!y.countries[0].complete&&(await why(p)).some(x=>/6 categories were not read/.test(x)),"broken categories do not stop the run, and it is not called complete",y.countries[0].errors);
 }else if(PART==="stored"){
  send=true;T.count=20;T.hiddenFromMain.clear();owner.no=9;await start(p);await end(p);const said=await p.locator("#ym-state").innerText(),hd=head(p,"sa");
  ok(/Not everything is complete/.test(said)&&await p.locator("#ym-state").evaluate(e=>e.style.color)==="rgb(192, 57, 43)","a part that was not stored makes the box red",said);
  ok(await hd.getAttribute("data-ok")==="0"&&/Not stored/.test(await hd.innerText())&&(await why(p)).some(x=>/quantity discounts/.test(x)),"the country is red and the part is named",[await hd.innerText(),await why(p)]);
  // Not stored the first time, stored when it is sent again at the end.
  owner.no=1;const o=ctx.pages().find(x=>/workers\.dev/.test(x.url()));await o.evaluate(()=>localStorage.clear());await o.close();const q=await newTab();await start(q);await end(q);
  ok(/Everything is complete/.test(await q.locator("#ym-state").innerText())&&await head(q,"sa").getAttribute("data-ok")==="1","stored at the second try: green",await q.locator("#ym-state").innerText());
 }else if(PART==="test"){
  mode="test";await start(p);const f=await end(p),by=Object.fromEntries(f.countries.map(x=>[x.market,x]));
  ok(f.mode==="test"&&f.countries.length===5&&by.ae.complete&&by.ae.counts.details===120,"one small country completely",by.ae&&by.ae.summary);
  for(const c of["sa","om","eg","iq"])ok(by[c].first_pages&&!by[c].complete&&by[c].listing.length===50&&!Object.keys(by[c].details).length&&f.categories[c].list.length>=4,"first pages and categories: "+c,[by[c].counts,f.categories[c].list.length]);
  ok(!asked.some(x=>/owner page|Which/.test(x))&&new Set(pages.map(x=>x.slice(0,2))).size===1,"nothing is sent, and only one country's product pages are opened",asked);
 }else bad.push("unknown part");
 await browser.close();if(bad.length){console.error("FAILED "+PART+"\n"+bad.join("\n"));process.exit(1);}console.log("PASSED "+PART);
})().catch(e=>{console.error(PART,e,bad);process.exit(1);});
