(async()=>{
if(window.__ymAdd){alert('Already running');return;}
window.__ymAdd=1;
const S=ms=>new Promise(r=>setTimeout(r,ms));
const rnd=(a,b)=>a+Math.random()*(b-a);
const ans=prompt('Yawmiyati: how many NEW products to add from this page (at most 50 a run)?\nType 0 to only record product facts without adding.\nOr paste the pick list copied from the owner page (starts with ym:).','50');
if(ans===null){window.__ymAdd=0;return;}
const mk=(location.pathname.split('/')[1]||'xx').toLowerCase();
const pm=String(ans).trim().match(/^ym:([a-z]{2}):([0-9,]+)$/);
const BATCH=50;const allPicks=pm?[...new Set(pm[2].split(',').filter(Boolean))]:[];const later=allPicks.slice(BATCH);const picks=pm?new Set(allPicks.slice(0,BATCH)):null;
if(pm&&pm[1]!==mk){alert('This pick list is for '+pm[1]+'. Open the Taager page for that country first.');window.__ymAdd=0;return;}
const max=picks?picks.size:Math.min(BATCH,Math.max(0,parseInt(ans,10)||0));const recordOnly=!picks&&max===0;
const found=new Set();
const CAP=800;let capped=false;
const LS='ym_taager_facts_'+mk;
let facts={};try{facts=JSON.parse(localStorage.getItem(LS)||'{}');}catch(e){facts={};}
const saveFacts=()=>{try{localStorage.setItem(LS,JSON.stringify(facts));}catch(e){}};
const BAD=/تخسيس|حبوب طبي|مكمل غذائي|دواء|علاج|مبيد|حشرات|صاعق|سلاح|جنسي|تكبير|منشط|سيجار|شيشة|فيب|vape|weapon|pesticide|supplement/i;
const box=document.createElement('div');
box.style.cssText='position:fixed;z-index:2147483647;top:12px;left:12px;background:#fff;color:#111;border:3px solid #1f6f63;border-radius:12px;padding:12px 14px;font:14px system-ui;box-shadow:0 6px 24px rgba(0,0,0,.25);min-width:270px';
const txt=document.createElement('div');const stop=document.createElement('button');const dl=document.createElement('button');
stop.textContent='Stop';stop.style.cssText='margin-top:8px;margin-right:6px;padding:6px 14px;border-radius:8px;border:0;background:#c0392b;color:#fff;cursor:pointer';
dl.style.cssText='margin-top:8px;padding:6px 14px;border-radius:8px;border:0;background:#2e3071;color:#fff;cursor:pointer';
let stopped=false;stop.onclick=()=>{stopped=true;stop.textContent='Stopping...';};
dl.onclick=()=>{const data={source:'taager-card-facts',version:2,market:mk,exported_at:new Date().toISOString(),products:Object.values(facts)};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='taager-facts-'+mk+'-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();};
box.append(txt,stop,dl);document.body.appendChild(box);
const WB=el=>{if(!el)return null;const a=[...el.querySelectorAll('[id^="add-to-store"]')].find(x=>/woo/i.test(x.id));if(a)return a;return [...el.querySelectorAll('button')].find(x=>{const im=x.querySelector('img');return /woo-commerce|woocommerce/i.test(im?(im.src||'')+(im.alt||''):'')||/ووكوميرس|woocommerce/i.test(x.textContent||'');})||null;};
const isDone=y=>!!y&&(y.disabled||y.getAttribute('aria-disabled')==='true');
const conf=async(doc,b)=>{for(let i=0;i<75;i++){await S(200);const x=doc.getElementById(b.getAttribute('aria-controls')||'');if(!x){const t0=(doc.body&&doc.body.innerText)||'';if(/تمت?\s*(ال)?إضافة|أضيف المنتج|added (successfully|to (your )?store)/i.test(t0))return true;if(i===10||i===40){b.click();}continue;}const y=WB(x);if(isDone(y))return true;const t=(doc.body&&doc.body.innerText)||'';if(/تمت?\s*(ال)?إضافة|أضيف المنتج|added (successfully|to (your )?store)/i.test(t))return true;}return false;};
let nafter=0;
let napi=0;const wrapF=w=>{try{if(!w||w.__ymWrapped)return;w.__ymWrapped=1;const of=w.fetch;w.fetch=async function(i,o){const r=await of.apply(this,arguments);try{const m=((o&&o.method)||(i&&i.method)||'GET').toUpperCase();const u=typeof i==='string'?i:(i&&i.url)||'';if(m!=='GET'&&napi<12&&/taager/i.test(u)&&!/auth|login|token|wallet|payout|payment/i.test(u)){napi++;let b=o&&typeof o.body==='string'?o.body:'';b=b.replace(/"(phone|email|token|password)"\s*:\s*"[^"]*"/gi,'"$1":"[x]"').slice(0,600);facts['api:'+napi]={api:m+' '+u,status:r.status,body:b,at:new Date().toISOString()};}}catch(e){}return r;};const X=w.XMLHttpRequest&&w.XMLHttpRequest.prototype;if(X&&!X.__ymW){X.__ymW=1;const oo=X.open,os=X.send;X.open=function(m,u){this.__ym=[String(m).toUpperCase(),String(u)];return oo.apply(this,arguments);};X.send=function(body){const me=this;try{me.addEventListener('loadend',()=>{try{const[m,u]=me.__ym||[];if(m&&m!=='GET'&&napi<12&&/taager/i.test(u)&&!/auth|login|token|wallet|payout|payment/i.test(u)){napi++;facts['api:'+napi]={api:m+' '+u,status:me.status,body:typeof body==='string'?body.replace(/"(phone|email|token|password)"\s*:\s*"[^"]*"/gi,'"$1":"[x]"').slice(0,600):'',reply:String(me.responseText||'').slice(0,400),at:new Date().toISOString()};}}catch(e){}});}catch(e){}return os.apply(this,arguments);};}}catch(e){}};wrapF(window);
let ndiag=0;const diag=(pid,stage,doc,pop,b)=>{if(ndiag>=6)return;ndiag++;const h=x=>x?x.outerHTML.replace(/radix-[^"]+/g,'R').replace(/ d="([^"]{0,30})[^"]*"/g,' d="$1~"').slice(0,4000):'';facts['diag:'+pid]={diag:stage,product_id:pid,frame_url:doc&&doc.location?doc.location.href:'',store_buttons:doc?doc.querySelectorAll('button#store-actions-button').length:-1,add_ids:doc?[...doc.querySelectorAll('[id^="add-to-store"]')].map(x=>x.id+(x.disabled?'(disabled)':'')).slice(0,10):[],popover:h(pop),button:h(b),open_dialogs:doc?[...doc.querySelectorAll('[role=dialog][data-state=open],[data-radix-popper-content-wrapper]')].map(x=>h(x).slice(0,1500)).slice(0,2):[],at:new Date().toISOString()};};
let added=0,already=0,skipped=0,failed=0,seen=0;const done=new Set();
const show=s=>{dl.textContent='Download facts ('+Object.keys(facts).length+')';txt.innerHTML='<b>Yawmiyati add-all v8</b>'+(recordOnly?' (record only)':picks?' (pick list: '+found.size+' of '+picks.size+' found)':'')+'<br>Cards read: '+seen+'<br>Added: '+added+(recordOnly?'':' / '+max)+'<br>Already in store: '+already+'<br>Skipped (risky title): '+skipped+'<br>Not confirmed: '+failed+(s?'<br><i>'+s+'</i>':'');};
const closeP=async b=>{document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await S(250);if(b.getAttribute('data-state')==='open'){b.click();await S(250);}};
const keyOf=b=>{const c=b.closest('div.flex.size-full')||b.parentElement;const a=c&&c.querySelector('a[id^="product-"]');return [a?a.id.replace(/-(image|title)-link$/,'').replace(/^product-/,''):null,c];};
const record=(k,c,state)=>{const tl=c.querySelector('a[id$="-title-link"]');const im=c.querySelector('img');const href=tl?tl.href:'';const m=href.match(/\/products\/(\d+)/);const prev=facts[k]||{};facts[k]={taager_key:k,product_id:m?m[1]:null,url:href,title:(c.querySelector('a[id$="-title-link"] p')||{}).textContent||'',image:im?im.src:'',card_text:(c.innerText||'').replace(/\s+\n/g,'\n').slice(0,1500),page:location.pathname,seen_at:new Date().toISOString(),store_state:state||prev.store_state||null};};
let idle=0;show('working...');
while(!picks&&!stopped&&!capped&&(recordOnly||(picks?found.size<picks.size:added<max))&&idle<(picks?8:3)){
const btns=[...document.querySelectorAll('button#store-actions-button')].filter(b=>{const k=keyOf(b)[0];return k&&!done.has(k);});
if(!btns.length){const all=document.querySelectorAll('button#store-actions-button');if(all.length>=CAP){capped=true;show('stopped scrolling at '+all.length+' cards so this tab does not run out of memory');break;}idle++;if(all.length)all[all.length-1].scrollIntoView({block:'end'});window.scrollBy(0,2000);show('loading more products...');await S(2500);continue;}
idle=0;
for(const b of btns){
if(stopped||(!recordOnly&&!picks&&added>=max)||(picks&&found.size>=picks.size))break;
const [k,card]=keyOf(b);done.add(k);seen++;
const tl=card&&card.querySelector('a[id$="-title-link"] p');const title=tl?tl.textContent.trim():'';
if(recordOnly){record(k,card,null);show();continue;}
if(picks){const ln=card&&card.querySelector('a[id$="-title-link"]');const mm=ln&&ln.href.match(/\/products\/(\d+)/);if(!mm||!picks.has(mm[1])){show();continue;}found.add(mm[1]);}
else if(BAD.test(title)){skipped++;record(k,card,'skipped_risky');show();continue;}
b.scrollIntoView({block:'center'});await S(350);
b.click();
let p=null;for(let i=0;i<30&&!p;i++){await S(150);const id=b.getAttribute('aria-controls');const el=id&&document.getElementById(id);if(WB(el))p=el;}
const ab=WB(p);
if(!ab){failed++;record(k,card,null);diag(k,'no_woo_button_on_card',document,document.getElementById(b.getAttribute('aria-controls')||''),b);await closeP(b);show();continue;}
if(isDone(ab)){already++;record(k,card,'in_store');await closeP(b);show();continue;}
ab.click();
const ok=await conf(document,b);if(nafter<2){nafter++;diag(k+':after',ok?'after_click_ok':'after_click',document,document.getElementById(b.getAttribute('aria-controls')||''),b);}
if(ok)added++;else{failed++;diag(k,'card_not_confirmed',document,document.getElementById(b.getAttribute('aria-controls')||''),b);}
record(k,card,ok?'in_store':null);
await closeP(b);show(title.slice(0,40));
await S(rnd(1200,2600));
}
saveFacts();}
saveFacts();
if(picks&&!stopped&&found.size<picks.size){
const rest=[...picks].filter(x=>!found.has(x));let fr=null;const miss=[];
for(const pid of rest){if(stopped)break;
if(fr){fr.remove();fr=null;}
fr=document.createElement('iframe');fr.setAttribute('aria-hidden','true');fr.style.cssText='position:fixed;left:-4000px;top:0;width:1280px;height:1000px;opacity:0;pointer-events:none;border:0';document.body.appendChild(fr);
fr.src='/'+mk+'/products/'+pid;show('opening product '+pid+' ('+(found.size+1)+' of '+picks.size+')');
let d=null,b=null;for(let i=0;i<60&&!b;i++){await S(500);try{d=fr.contentDocument;b=d&&d.querySelector('button#store-actions-button');}catch(e){d=null;}}
found.add(pid);
if(b)wrapF(fr.contentWindow);
if(!b){failed++;miss.push(pid);diag(pid,'no_store_button_in_product_page',d,null,null);show();continue;}
b.scrollIntoView({block:'center'});await S(400);b.click();
let p=null;for(let i=0;i<30&&!p;i++){await S(200);const id=b.getAttribute('aria-controls');const el=id&&d.getElementById(id);if(WB(el))p=el;}
const ab=WB(p);
if(!ab){failed++;miss.push(pid);diag(pid,'no_woo_button_in_product_page',d,d.getElementById(b.getAttribute('aria-controls')||''),b);show();continue;}
if(isDone(ab)){already++;facts['id:'+pid]={product_id:pid,url:location.origin+'/'+mk+'/products/'+pid,store_state:'in_store',seen_at:new Date().toISOString(),page:'product'};show();continue;}
ab.click();
const ok=await conf(d,b);if(nafter<2){nafter++;diag(pid+':after',ok?'after_click_ok':'after_click',d,d.getElementById(b.getAttribute('aria-controls')||''),b);}
if(ok)added++;else{failed++;miss.push(pid);diag(pid,'product_page_not_confirmed',d,d.getElementById(b.getAttribute('aria-controls')||''),b);}
facts['id:'+pid]={product_id:pid,url:location.origin+'/'+mk+'/products/'+pid,store_state:ok?'in_store':null,seen_at:new Date().toISOString(),page:'product'};
show();await S(rnd(1200,2400));}
if(fr)fr.remove();saveFacts();
const again=[...miss,...later];if(again.length){try{await navigator.clipboard.writeText('ym:'+mk+':'+again.join(','));}catch(e){}}
show(stopped?'Stopped.':(later.length?'Finished '+picks.size+' of '+allPicks.length+' (at most '+BATCH+' a run, so Chrome keeps its memory). '+(miss.length?miss.length+' could not be confirmed. ':'')+'The other '+again.length+' are copied: reload this page, run again and paste.':'Finished the pick list. '+(miss.length?miss.length+' could not be confirmed; their list is copied: reload this page, run again and paste it.':'Every pick is in your store.')));
}else show(stopped?'Stopped.':capped?'Stopped at 800 cards so this tab does not run out of memory. Reload the page and run again for more.':picks&&found.size<picks.size?'Finished this page. '+(picks.size-found.size)+' picks were not on it: open the all-products page or their category and run again.':(!recordOnly&&added>=max?'Added '+added+' (at most '+BATCH+' a run, so Chrome keeps its memory): reload this page and run again for more.':'Finished. Click Download facts, then attach the file in Claude.'));
stop.textContent='Close';stop.style.background='#1f6f63';stop.onclick=()=>box.remove();
window.__ymAdd=0;
})();
