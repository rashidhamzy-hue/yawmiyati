/* "Taager add all" v9 (tools/taager/add-all.js) in a real Chromium against a pretend taager.com and a pretend owner page: no network, made-up products.
   list:   normal, already there, bundle, variants, gone, slow, a dead login, a refusal, an answer lost on the way; then the comparison with the order site.
   resume: the tab closes right after a press and before the answer; the next click continues, and nothing is pressed twice.
   signin: the login cannot be renewed: it stops at the same product, and Continue works.
   batch:  a list of 60: 50, then the other 10 at the next click.
   Run: node scripts/taager-add-all-qa.cjs [part] */
const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path");
const code=fs.readFileSync(path.join(__dirname,"../tools/taager/add-all.bookmarklet.txt"),"utf8").replace(/^javascript:/,"");
const PARTS=["list","resume","signin","batch"],PART=process.argv[2];
if(!PART){Promise.all(PARTS.map(x=>new Promise(d=>require("node:child_process").spawn(process.execPath,[__filename,x],{stdio:"inherit"}).on("exit",d)))).then(c=>process.exit(c.some(Boolean)?1:0));return;}
const bad=[],ok=(y,w,s)=>{if(!y)bad.push(w+(s===undefined?"":" "+JSON.stringify(s).slice(0,700)));};
/* ---- the pretend shop: which SKUs are in the store, and what happens at a press */
const store=new Set(["SAP2","SAP5-RED"]),presses={},opened={},wrong=[];let loginDead=false,slow3=2,hold=null;
const skusOf=n=>n===5?[["SAP5-RED","أحمر"],["SAP5-BLUE","Blue"],["SAP5-GOLD","Gold"]]:[["SAP"+n,null]];
const product=n=>({productId:n,country:"SAU",name:"P"+n,type:n===4?"bundle":"product",variants:skusOf(n).map(([sku,c])=>({sku,attributes:c?[{name:"Colour",value:c}]:[],...(n===4?{bundleItems:[{productId:1,sku:"SAP1",quantity:2}]}:{})}))});
const html=n=>{const vs=skusOf(n);return `<!doctype html><meta charset="utf-8"><body><h1>P${n}</h1><main>${n===5?'<button class="c">أحمر</button><button class="c" aria-label="Blue"></button>':""}<button onclick="hit('order')">Order now</button><button onclick="hit('lock')">Request to lock stock</button><button id="store-actions-button" data-state="closed">store</button></main><script>
 const inStore=${JSON.stringify(vs.map(([s])=>[s,store.has(s)]))};let cur=0;const vs=${JSON.stringify(vs.map(x=>x[1]))};
 const call=(m,u,f)=>{const x=new XMLHttpRequest();x.open(m,"https://merchant.api.taager.com"+u);x.setRequestHeader("Authorization","Bearer t");x.onloadend=()=>f(x.status);x.send(m==="GET"?null:"{}");};const hit=w=>call("POST","/api/wrong/"+w,()=>{});
 document.querySelectorAll(".c").forEach((b,i)=>b.onclick=()=>{cur=i;draw();});
 const icon=document.getElementById("store-actions-button");let pop=null;
 const draw=()=>{if(!pop)return;pop.innerHTML='<button id="add-to-store-stores.shopify-btn">Shopify</button><button id="add-to-store-stores.wooCommerce-btn"'+(inStore[cur][1]?" disabled":"")+'>woo</button>';pop.children[0].onclick=()=>hit("shopify");pop.children[1].onclick=()=>{const c=cur;call("POST","/api/stores/products/"+inStore[c][0],s=>{if(s===200){inStore[c][1]=true;draw();}});};};
 icon.onclick=()=>{if(pop){pop.remove();pop=null;icon.removeAttribute("aria-controls");icon.dataset.state="closed";return;}pop=document.createElement("div");pop.id="radix-1";document.body.append(pop);icon.setAttribute("aria-controls","radix-1");icon.dataset.state="open";draw();};
 setTimeout(()=>call("GET","/api/products/${n}/merchant-info",()=>{}),60);</script>`;};
const LOGIN='<!doctype html><script>history.replaceState(null,"","/sa/login")</script>login';
(async()=>{
 const Q=25,browser=await chromium.launch(),ctx=await browser.newContext({acceptDownloads:true});let onSite=null,site={read:true,late:0},checks=0;
 await ctx.addInitScript(q=>{const o=window.setTimeout;window.setTimeout=(f,t,...a)=>o(f,(t||0)/q,...a);},Q);
 await ctx.route("**/*",async r=>{const req=r.request(),u=new URL(req.url()),cors={"access-control-allow-origin":"*","access-control-allow-headers":"*"};let m;
  if(req.method()==="OPTIONS")return r.fulfill({status:204,headers:cors});
  if(u.hostname==="taager.com"){if((m=/^\/sa\/products\/(\d+)$/.exec(u.pathname))){const n=Number(m[1]);opened[n]=(opened[n]||0)+1;if(loginDead||(n===7&&opened[7]===1))return r.fulfill({contentType:"text/html",body:LOGIN});if(n===6)return r.fulfill({contentType:"text/html",body:'<script>setInterval(()=>{const x=new XMLHttpRequest();x.open("GET","https://merchant.api.taager.com/api/products/6/merchant-info");x.send();},100)</script>'});if(n===3&&slow3-->0)return r.fulfill({contentType:"text/html",body:"<p>loading</p>"});return r.fulfill({contentType:"text/html; charset=utf-8",body:html(n)});}
   return r.fulfill({contentType:"text/html",body:'<a id="product-aaaaaaaaaaaaaaaaaaaaaaaa-title-link" href="/sa/products/1"><p>One</p></a>'});}
  if(u.hostname==="merchant.api.taager.com"){
   if((m=/^\/api\/products\/(\d+)\/merchant-info$/.exec(u.pathname)))return Number(m[1])===6?r.fulfill({status:404,json:{},headers:cors}):r.fulfill({json:product(Number(m[1])),headers:cors});
   if((m=/^\/api\/stores\/products\/(.+)$/.exec(u.pathname))){const s=m[1];presses[s]=(presses[s]||0)+1;
    if(s==="SAP8")return r.fulfill({status:422,json:{},headers:cors});if(s==="SAP9"){store.add(s);return r.fulfill({status:502,json:{},headers:cors});}if(s==="SAP10")return r.fulfill({status:500,json:{},headers:cors});
    store.add(s);if(hold===s){hold="held";return;}return r.fulfill({json:{},headers:cors});}
   wrong.push(req.method()+" "+u.pathname);return r.fulfill({json:{},headers:cors});}
  if(u.hostname==="yawmiyati-storefront-staging.rashid-hamzy.workers.dev")return r.fulfill({contentType:"text/html",body:`<script>onmessage=async e=>{if(e.origin!=="https://taager.com"||e.data.type!=="ym-taager-check")return;const a=await (await fetch("/pretend",{method:"POST",body:JSON.stringify(e.data)})).json();e.source.postMessage({type:"ym-taager-check-ack",...a},e.origin);};</script>`});
  return r.abort();});
 await ctx.route("**/pretend",r=>{checks++;const d=JSON.parse(r.request().postData()),there=d.ids.filter(n=>n!==11&&n!==12&&(n!==1||checks>site.late)&&skusOf(n).every(([s])=>store.has(s)));return r.fulfill({json:site.read?{ok:true,site_read:true,on_site:there,missing:d.ids.filter(n=>!there.includes(n)&&n!==12)}:{ok:true,site_read:false,missing:[]}});});
 let answer="",cont=true;const asked=[];
 const tab=async()=>{const p=await ctx.newPage();p.on("dialog",d=>{asked.push(d.message());return d.type()==="confirm"?(cont?d.accept():d.dismiss()):d.type()==="alert"?(bad.push("alert: "+d.message()),d.dismiss()):d.accept(answer);});p.on("pageerror",e=>bad.push("page error: "+e.message));return p;};
 const start=async p=>{await p.goto("https://taager.com/sa/explore/products");await p.evaluate(c=>{(0,eval)(c);},code);};
 const text=async(p,rx)=>{await p.locator("#ym-add-state").waitFor({timeout:60000});await p.getByText(rx).first().waitFor({timeout:60000}).catch(()=>bad.push("never said "+rx));return p.evaluate(()=>[...document.querySelectorAll("div")].filter(d=>/Yawmiyati add-all/.test(d.textContent)).pop().innerText);};
 const p=await tab();
 if(PART==="list"){
  site.late=1;answer="ym:sa:1,2,3,4,5,6,7,8,9,10,11,12,1";store.add("SAP11");store.add("SAP12");await start(p);const t=await text(p,/On the order site/);await p.getByRole("button",{name:"Compare again"}).waitFor({timeout:30000});const end=await text(p,/On the order site: 6/);
  ok(/Added: 5/.test(t)&&/Already there: 3/.test(t),"added and already there",t);
  ok(/6: Taager no longer has it \(404\)/.test(t)&&/5: SAP5-GOLD: choice not found on the page: Gold/.test(t)&&/8: Taager refused it \(422\)/.test(t)&&/10: pressed once, Taager did not confirm it/.test(t),"every failure with its reason",t);
  ok(presses["SAP5-BLUE"]===1&&!presses["SAP5-RED"]&&!presses["SAP2"]&&!presses["SAP11"],"each variant is chosen and added once; what is there is not pressed",presses);
  ok(presses.SAP4===1&&presses.SAP7===1&&presses.SAP3===1,"a bundle, a product behind a dead login, a slow one",presses);
  ok(Object.values(presses).every(n=>n===1)&&presses.SAP9===1&&presses.SAP10===1,"nothing is ever pressed twice, not even after a server error",presses);
  ok(/11: Taager says it is in the store/.test(end)&&/Not on sale in our store, so not compared: 1/.test(end)&&checks>=2,"missing on the order site is said; a product that arrives late is found at a later look",end);
  ok(await p.locator("#ym-add-list").inputValue()==="ym:sa:5,6,8,10","the failed ones are a new list",await p.locator("#ym-add-list").inputValue());
  const [d]=await Promise.all([p.waitForEvent("download"),p.getByRole("button",{name:"Download report"}).click()]);ok(JSON.parse(fs.readFileSync(await d.path(),"utf8")).results["4"].bundle===true,"the report knows a bundle");
 }else if(PART==="resume"){
  answer="ym:sa:1,2,20,21,22";hold="SAP20";await start(p);while(hold!=="held")await p.waitForTimeout(20);await p.close();const n=opened[1];
  const p2=await tab();await start(p2);const t=await text(p2,/On the order site: 5/);
  ok(asked.some(x=>/did not finish: 3 of 5/.test(x)),"it offers to continue with what is left",asked);ok(opened[1]===n&&presses.SAP20===1&&presses.SAP21===1,"it continues at the same product, and presses nothing twice",presses);
  ok(/Added: 4/.test(t)&&/Already there: 1/.test(t)&&/Everything is on the order site/.test(t),"and finishes",t);
  // The owner page cannot read the order site: said, never green.
  site.read=false;answer="ym:sa:30";await start(p2);const u=await text(p2,/could not be read just now/);ok(!/Everything is on/.test(u),"no comparison, no green",u);
 }else if(PART==="signin"){
  answer="ym:sa:1,31";loginDead=true;await start(p);await p.getByText("Sign in to Taager again").waitFor({timeout:40000});const n=opened[1];await p.waitForTimeout(1200);ok(opened[1]===n&&n===4,"three renewals, then nothing more is asked",n);
  loginDead=false;await p.getByRole("button",{name:"Continue"}).click();const t=await text(p,/On the order site: 2/);ok(/Added: 2/.test(t),"Continue goes on at the same product",t);
 }else if(PART==="batch"){
  answer="ym:sa:"+Array.from({length:60},(_,i)=>100+i).join(",");await start(p);const t=await text(p,/10 products left/);ok(/Added: 50/.test(t)&&!checks,"50 a run",t);await start(p);const u=await text(p,/On the order site: 60/);ok(/Added: 60/.test(u)&&Object.values(presses).every(n=>n===1),"the next click does the rest",u);
  cont=true;answer="1";await start(p);const v=await text(p,/On the order site: 1/);ok(/Added: 1/.test(v)&&presses.SAP1===1,"a number takes the products of the page",v);
 }
 ok(!wrong.length,"no other button is pressed",wrong);
 await browser.close();if(bad.length){console.error("FAILED "+PART+"\n"+bad.join("\n"));process.exit(1);}console.log("PASSED "+PART);
})().catch(e=>{console.error(PART,e,bad);process.exit(1);});
