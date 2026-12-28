/* Screens of "how to order and pay at the door", from the local copy of the store (scripts/local-shop), never the live one.
   Made-up shopper; the order is answered here in the browser and is sent nowhere; the store's name is hidden.
   node scripts/videos/howto-capture.cjs OUTDIR PRODUCT_PHOTO [country] [slug]     BASE defaults to http://127.0.0.1:4180
   DELIVERY_MINOR: the fee of this order in minor units (0, the default, when the product reaches the free-delivery amount). */
const {chromium}=require("playwright"),fs=require("node:fs");
const [out,photo,cc="sa",slug="108-herbs-indian-hair-oil-250ml-16132"]=process.argv.slice(2);
const base=process.env.BASE||"http://127.0.0.1:4180";
if(!/^http:\/\/127\.0\.0\.1/.test(base))throw new Error("local store only");
const WHO={sa:["سارة أحمد","0500000000","الرياض","حي النرجس، شارع 12، منزل 5"],ae:["سارة أحمد","0500000000","دبي","البرشاء 1، شارع 12، فيلا 5"],om:["سارة أحمد","90000000","مسقط","الخوير، سكة 12، منزل 5"],eg:["سارة أحمد","01000000000","القاهرة","مدينة نصر، شارع 12، عمارة 5"],iq:["سارة أحمد","07700000000","بغداد","الكرادة، شارع 12، دار 5"]}[cc];
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch(),c=await b.newContext({viewport:{width:360,height:560},deviceScaleFactor:3,locale:"ar",ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,reducedMotion:"reduce"}),p=await c.newPage();
 const shots=[];let n=0;
 await p.route(/supabase\.co|posthog|facebook|\/i\//,r=>r.abort());
 await p.route(/\/media\//,r=>r.fulfill({path:photo,contentType:"image/webp"}));
 await p.route(/functions\/v1\/yawmiyati-order/,async r=>{
  if(r.request().method()==="OPTIONS")return r.fulfill({status:204,headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*"}});
  const o=JSON.parse(r.request().postData()),total=o.expected_total_minor,delivery=+(process.env.DELIVERY_MINOR??0);
  return r.fulfill({status:200,headers:{"access-control-allow-origin":"*"},contentType:"application/json",body:JSON.stringify({status:"ok",order_number:cc.toUpperCase()+"-1234567",event_id:o.event_id,next:"call",subtotal_minor:total-delivery,delivery_minor:delivery,total_minor:total,slugs:[],pieces:1})});});
 // No name, no helper bubble, no prompt, no notice of the local tools.
 const clean=()=>p.evaluate(()=>{
  document.querySelectorAll("[data-consent],[data-consent-prompt],[data-assistant-bubble],[data-ask-assistant],tsd-devtools,#tanstack-devtools").forEach(e=>e.style.display="none");
  document.querySelectorAll(".text-wordmark,.ym-wordmark,[class*=wordmark]").forEach(e=>e.style.visibility="hidden");
  document.querySelectorAll("header a").forEach(e=>{const h=e.getAttribute("href");if(h==="/"+location.pathname.split("/")[1]||h==="/")e.style.display="none";});
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let t;while(t=w.nextNode())if(/يومياتي|yawmiyati/i.test(t.nodeValue)&&!/SCRIPT|STYLE/.test(t.parentElement.tagName))t.parentElement.style.visibility="hidden";});
 const shot=async(tag,el)=>{await clean();const f=String(n++).padStart(2,"0")+"-"+tag+".png";let tap=null;if(el){const x=await el.boundingBox();if(x)tap=[(x.x+x.width/2)*3,(x.y+x.height/2)*3];}await p.screenshot({path:out+"/"+f});shots.push({f,tag,tap});console.log(f,tap,p.url().slice(base.length));};
 const settle=async()=>{await p.waitForLoadState("networkidle").catch(()=>{});await p.waitForTimeout(900);};
 await p.goto(base+"/"+cc+"/p/"+slug,{waitUntil:"networkidle"}).catch(()=>{});await settle();
 await shot("product");
 const order=p.locator("button:visible",{hasText:"اطلب الآن"}).last();
 await shot("order",order);await order.click();await settle();
 // The "this store delivers inside its own country" notice is for visitors from abroad: this shopper is at home.
 await p.evaluate(()=>{for(const e of document.querySelectorAll("a"))if(e.textContent.trim()==="كل المتاجر"){let x=e;while(x.parentElement&&x.parentElement.offsetHeight<220&&x.parentElement!==document.body)x=x.parentElement;if(!x.closest("nav,footer"))x.style.display="none";break;}});
 await shot("after");
 if(!/checkout/.test(p.url())){const go=p.locator("a[href$='/checkout']:visible").first();await go.scrollIntoViewIfNeeded();await shot("cart",go);await go.click();await settle();}
 const fields=["#cod-name","#cod-phone","#cod-city","#cod-address"];
 await p.locator(fields[0]).evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-150));await p.waitForTimeout(300);await shot("form");
 for(let i=0;i<4;i++){const l=p.locator(fields[i]);if(i===2){const g=p.locator("form select").first();if(await g.count()){const v=await g.locator("option").evaluateAll((o,c)=>(o.find(x=>x.textContent.includes(c))??o[1]).value,WHO[2]);await g.selectOption(v);await p.waitForTimeout(80);await shot("type");}}
  if(i===2)await l.evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-190));
  const parts=[Math.ceil(WHO[i].length/2),WHO[i].length];for(const k of parts){await l.fill(WHO[i].slice(0,k));await p.waitForTimeout(80);await shot("type");}}
 await p.keyboard.press("Tab");await p.waitForTimeout(300);
 const send=p.locator("button:visible",{hasText:/تأكيد الطلب|أرسل الطلب|إرسال الطلب|أكّد الطلب|أكد الطلب/}).last();
 await send.scrollIntoViewIfNeeded();await p.waitForTimeout(300);await shot("send",send);await send.click();await settle();
 if(!/order\//.test(p.url())){await shot("confirm");const s2=p.locator("button:visible",{hasText:/تأكيد الطلب|أرسل الطلب|إرسال الطلب|أكّد الطلب|أكد الطلب/}).last();if(await s2.count()){await s2.click();await settle();}}
 await p.locator("[data-order-placed]").evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-165)).catch(()=>console.log("no order page"));await p.waitForTimeout(300);await shot("done");
 fs.writeFileSync(out+"/shots.json",JSON.stringify(shots,null,1));await b.close();
})();
