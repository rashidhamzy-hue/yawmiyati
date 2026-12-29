(async()=>{
if(window.__ymAdd){alert('Taager Add All is already running in this tab.');return;}
window.__ymAdd=1;
/* v9 (28 Dec 2026): works through a list product by product on each product's own page, in a hidden frame. What was done is kept in this browser, so a crash or a closed tab loses nothing. The only button it ever presses is Taager's own "add to store" for WooCommerce. */
const VERSION=9,BATCH=50,DAY=86400000;
const ADMIN='https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev/admin#taager-link',HOME='https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev';
const S=ms=>new Promise(r=>setTimeout(r,ms));
const rnd=(a,b)=>a+Math.random()*(b-a);
const mk=(location.pathname.split('/')[1]||'xx').toLowerCase();
const NAME={sa:'Saudi Arabia',ae:'UAE',om:'Oman',eg:'Egypt',iq:'Iraq'};
if(!NAME[mk]){alert('Open a Taager page first (for example taager.com/sa/...).');window.__ymAdd=0;return;}
const KEY='ym_add_job_'+mk,PRESS='ym_add_pressed_'+mk;
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')||d;}catch(e){return d;}};
const put=(k,v)=>{try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}};
/* Final states. "failed" and "pressed" are looked at again, the rest never. */
const OK={added:1,already:1};
const left=j=>j.ids.filter(x=>!j.res[x]||j.res[x].s==='pressed');
let job=get(KEY,null);
if(job&&!(Array.isArray(job.ids)&&job.res&&Date.now()-job.at<7*DAY))job=null;
if(job&&left(job).length&&!confirm('The last list for '+NAME[mk]+' did not finish: '+left(job).length+' of '+job.ids.length+' products left. OK = continue. Cancel = start another list.'))job=null;
else if(job&&!left(job).length)job=null;
if(!job){
const ans=prompt('Paste the list copied from the owner page (starts with ym:). Or type how many new products of this page to add (at most '+BATCH+').','');
if(ans===null||!ans.trim()){window.__ymAdd=0;return;}
const pm=String(ans).trim().match(/^ym:([a-z]{2}):([0-9,]+)$/);
if(pm&&pm[1]!==mk){alert('This list is for '+(NAME[pm[1]]||pm[1])+'. Open the Taager page of that country first.');window.__ymAdd=0;return;}
const n=pm?0:Math.min(BATCH,parseInt(ans,10)||0);
if(!pm&&n<1){alert('That is not a list and not a number.');window.__ymAdd=0;return;}
job={at:Date.now(),ids:pm?[...new Set(pm[2].split(',').filter(x=>/^[1-9][0-9]{0,11}$/.test(x)))]:[],res:{},want:n};
}
/* ---- the box */
const box=document.createElement('div');
box.style.cssText='position:fixed;z-index:2147483647;top:12px;left:12px;background:#fff;color:#111;border:3px solid #1f6f63;border-radius:12px;padding:12px 14px;font:14px system-ui;box-shadow:0 6px 24px rgba(0,0,0,.25);max-width:440px;max-height:92vh;overflow:auto;direction:ltr;text-align:left';
const mkBtn=(t,c,hide)=>{const b=document.createElement('button');b.textContent=t;b.style.cssText='margin-top:8px;margin-right:6px;padding:6px 14px;border-radius:8px;border:0;color:#fff;cursor:pointer;background:'+c+(hide?';display:none':'');return b;};
const txt=document.createElement('div'),stop=mkBtn('Stop','#c0392b'),go=mkBtn('Continue','#1f6f63',1),cmp=mkBtn('Compare with the order site','#1f6f63',1),dl=mkBtn('Download report','#2e3071',1);
let stopped=false;stop.onclick=()=>{stopped=true;stop.textContent='Stopping...';};
box.append(txt,stop,go,cmp,dl);document.body.appendChild(box);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const count=s=>job.ids.filter(x=>job.res[x]&&job.res[x].s===s).length;
const show=s=>{txt.innerHTML='<b>Yawmiyati add-all v'+VERSION+'</b> ('+NAME[mk]+')<br>Added: '+count('added')+'<br>Already there: '+count('already')+'<br>Failed: '+count('failed')+'<br>Left: '+left(job).length+' of '+job.ids.length+(s?'<br><i>'+s+'</i>':'');};
const save=()=>{job.at=Date.now();if(!put(KEY,job)){stopped=true;alert('This browser cannot keep the list. Free some space or use another Chrome profile. Nothing more is added.');}};
const mark=(id,s,why,more)=>{job.res[id]=Object.assign({s,why:why||'',at:Date.now()},more||{});save();show();};
const gate=async msg=>{let on=false;go.style.display='inline-block';go.onclick=()=>{on=true;};txt.innerHTML='<b style="color:#c0392b">'+msg+'</b><br>Then press Continue. What was done is kept.';while(!on&&!stopped)await S(250);go.style.display='none';show();};
/* ---- the product's own page in a hidden frame; its own answers are listened to for the variants and for what the store button answered */
let fr=null;const close=()=>{if(fr){fr.remove();fr=null;}};
const listen=w=>{try{if(!w||w.__ymL)return;const P=w.XMLHttpRequest&&w.XMLHttpRequest.prototype;if(!P)return;w.__ymL=[];const op=P.open;P.open=function(m,u){const x=this,rec={m:String(m||'GET').toUpperCase(),u:String(u||'').split('?')[0]};try{x.addEventListener('loadend',()=>{rec.st=x.status;if(/\/api\/products\/[0-9]+\/merchant-info$/.test(rec.u)&&x.status===200)try{rec.j=JSON.parse(x.responseText);}catch(e){}w.__ymL.push(rec);});}catch(e){}return op.apply(this,arguments);};
const of=w.fetch;if(of)w.fetch=function(i,o){const rec={m:String((o&&o.method)||(i&&i.method)||'GET').toUpperCase(),u:String(typeof i==='string'?i:(i&&i.url)||i||'').split('?')[0]},r=of.apply(this,arguments);try{r.then(a=>{rec.st=a.status;w.__ymL.push(rec);if(/\/api\/products\/[0-9]+\/merchant-info$/.test(rec.u)&&a.ok)a.clone().json().then(j=>{rec.j=j;}).catch(()=>{});}).catch(()=>{rec.st=0;w.__ymL.push(rec);});}catch(e){}return r;};}catch(e){}};
const LOGIN=/\/(log-?in|sign-?in|auth)(\/|$)/i,TAAGER=/merchant\.api\.taager\.com/;
const said=(w,f)=>((w&&w.__ymL)||[]).filter(f);
const open=async pid=>{close();fr=document.createElement('iframe');fr.setAttribute('aria-hidden','true');fr.style.cssText='position:fixed;left:-4000px;top:0;width:1280px;height:1000px;opacity:0;pointer-events:none;border:0';document.body.appendChild(fr);
try{fr.contentWindow.__ymOld=1;}catch(e){}fr.src='/'+mk+'/products/'+pid;let b=null,w=null,d=null,at='';
for(let i=0;i<450&&!b&&!stopped;i++){await S(100);try{const cw=fr.contentWindow;if(cw&&!cw.__ymOld&&cw.location.origin===location.origin){w=cw;listen(w);d=w.document;at=w.location.pathname;if(d&&d.readyState!=='loading'){if(LOGIN.test(at))return {w,d,why:'login'};b=d.querySelector('button#store-actions-button');}}}catch(e){}
if(!b&&i>40&&said(w,r=>TAAGER.test(r.u)&&r.st===401).length>=2)return {w,d,why:'login'};
if(!b&&i>40&&said(w,r=>r.u.indexOf('/api/products/'+pid+'/merchant-info')>0&&(r.st===404||r.st===410)).length)return {w,d,why:'gone'};
if(!b&&i>40&&said(w,r=>TAAGER.test(r.u)&&(r.st===429||r.st>=500)).length>=2)return {w,d,why:'busy'};}
if(!b)return {w,d,why:w?'no store button on its page':'its page did not open'};
/* Taager may name the product and its variants a little later. */
let j=null;for(let i=0;i<20&&!j;i++){const r=said(w,r=>r.u.indexOf('/api/products/'+pid+'/merchant-info')>0&&r.j)[0];if(r)j=r.j;else await S(150);}
return {w,d,j};};
const WB=el=>{if(!el)return null;const a=[...el.querySelectorAll('[id^="add-to-store"]')].find(x=>/woo/i.test(x.id));if(a)return a;return [...el.querySelectorAll('button')].find(x=>{const im=x.querySelector('img');return /woo-commerce|woocommerce/i.test(im?(im.src||'')+(im.alt||''):'')||/ووكوميرس|woocommerce/i.test(x.textContent||'');})||null;};
const isDone=y=>!!y&&(y.disabled||y.getAttribute('aria-disabled')==='true');
const icon=d=>d.querySelector('button#store-actions-button');
/* The little window behind the store icon, open; the icon is pressed only while it is closed. */
const popover=async(d,anew)=>{if(anew){const b=icon(d);if(b&&b.getAttribute('data-state')==='open'){d.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await S(300);if(b.getAttribute('data-state')==='open'){b.click();await S(300);}}}for(let t=0;t<3;t++){const b=icon(d);if(!b)return null;const cur=()=>{const id=b.getAttribute('aria-controls');return WB(id&&d.getElementById(id));};if(cur())return cur();try{b.scrollIntoView({block:'center'});}catch(e){}b.click();for(let i=0;i<25;i++){await S(200);if(cur())return cur();}}return null;};
const DONE_RX=/تمت?\s*(ال)?إضافة|أضيف المنتج|added (successfully|to (your )?store)/i;
/* ---- one variant: already there, or pressed exactly once and then confirmed by Taager's own button */
const press=async(pid,sku,v)=>{const k=pid+(sku?':'+sku:''),memo=get(PRESS,{});
const ab=await popover(v.d,!!sku);if(!ab)return {s:'failed',why:'Taager shows no WooCommerce button for it (is the store linked?)'};
if(isDone(ab))return {s:memo[k]&&memo[k]>job.started?'added':'already'};
/* Pressed a moment ago and not confirmed: Taager gets ten minutes before this product may be pressed again. */
if(memo[k]&&Date.now()-memo[k]<600000)return {s:'wait'};
const n=(v.w.__ymL||[]).length,before=((v.d.body&&v.d.body.innerText)||'').match(DONE_RX);
memo[k]=Date.now();for(const x of Object.keys(memo))if(Date.now()-memo[x]>7*DAY)delete memo[x];
if(!put(PRESS,memo))return {s:'failed',why:'this browser cannot remember what was pressed, so it was not pressed'};
ab.click();
const t0=Date.now();while(Date.now()-t0<20000){await S(200);const id=(icon(v.d)||{getAttribute:()=>''}).getAttribute('aria-controls'),y=WB(id&&v.d.getElementById(id));if(isDone(y))return {s:'added'};
if(!before&&DONE_RX.test((v.d.body&&v.d.body.innerText)||''))return {s:'added'};
const r=(v.w.__ymL||[]).slice(n).filter(r=>r.m!=='GET'&&TAAGER.test(r.u)&&/store|product|integration|woo/i.test(r.u)).pop();
if(r&&r.st>=400){/* Refused: Taager did not take it, so it may be pressed again. */if(r.st<500){const m=get(PRESS,{});delete m[k];put(PRESS,m);}return r.st===401?{s:'login'}:r.st===429?{s:'busy'}:r.st===409?{s:'already'}:r.st>=500?{s:'wait',st:r.st}:{s:'failed',why:'Taager refused it ('+r.st+')'};}}
return {s:'wait'};};
/* ---- the variants of a product: each is its own product in the order site, so each is chosen on the page and added */
const value=v=>{const a=Array.isArray(v.attributes)?v.attributes:[];return a.map(x=>x&&(typeof x==='string'?x:x.value&&typeof x.value==='object'?x.value.name||x.value.ar||x.value.en:x.value||x.name)).filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim());};
const choose=async(d,v)=>{const vals=value(v);if(!vals.length)return false;const norm=s=>String(s||'').replace(/\s+/g,' ').trim().toLowerCase();
for(const val of vals){const el=[...d.querySelectorAll('button,[role=radio],[role=option],label,input[type=radio]')].find(x=>!x.closest('a[href],header,nav,footer,form')&&!/^(add-to-store|store-actions)/.test(x.id)&&[x.textContent,x.getAttribute('aria-label'),x.getAttribute('title'),x.value,(x.querySelector('img')||{}).alt].some(t=>norm(t)===norm(val)));if(!el)return false;el.click();await S(700);}return true;};
const one=async pid=>{const prev=job.res[pid]||{},part=prev.part||{};let slow=0,logins=0,looks=0;
for(;;){if(stopped)return;show('Product '+pid);const v=await open(pid);if(stopped)return;
if(v.why==='login'){if(++logins>3){await gate('Sign in to Taager again (in another tab of this browser).');logins=0;}else{show('Renewing the Taager login (try '+logins+' of 3)');await S(3000);}continue;}
if(v.why==='gone')return mark(pid,'failed','Taager no longer has it (404)');
if(v.why){if(slow++<3){show('Taager is slow. Trying product '+pid+' again');await S([10,30,60][slow-1]*1000);continue;}return mark(pid,'failed',v.why==='busy'?'Taager answered with errors four times':v.why);}
const vs=v.j&&Array.isArray(v.j.variants)?v.j.variants.filter(x=>x&&x.sku):[],bundle=!!v.j&&(v.j.type==='bundle'||vs.some(x=>Array.isArray(x.bundleItems)&&x.bundleItems.length));
const todo=vs.length>1?vs:[vs[0]||null];let again='';
for(let i=0;i<todo.length&&!again;i++){const x=todo[i],key=x?x.sku:'';if(part[key]&&OK[part[key].s])continue;
if(vs.length>1&&!await choose(v.d,x)){part[key]={s:'failed',why:'choice not found on the page: '+value(x).join(', ')};continue;}
const r=await press(pid,vs.length>1?key:'',v);if(r.s==='login'||r.s==='busy'||r.s==='wait'){again=r.s;job.res[pid]={s:'pressed',why:'',at:Date.now(),part};save();}else part[key]=r;}
if(again==='login'){if(++logins>3){await gate('Sign in to Taager again (in another tab of this browser).');logins=0;}continue;}
if(again==='busy'){if(slow++<5){show('Taager asks to wait');await S([10,30,60,60,60][slow-1]*1000);continue;}return mark(pid,'failed','Taager kept asking to wait (429)');}
/* Not confirmed: its page is opened afresh and Taager's own button says whether it arrived. It is not pressed again now. */
if(again==='wait'){if(looks++<3){show('Product '+pid+': waiting for Taager to confirm');await S([5,15,40][looks-1]*1000);continue;}return mark(pid,'failed','pressed once, Taager did not confirm it',{part,bundle});}
const st=Object.values(part),no=Object.keys(part).filter(k=>!OK[part[k].s]);
if(no.length)return mark(pid,'failed',no.map(k=>(vs.length>1?k+': ':'')+part[k].why).join('; ')+(bundle?' (a Taager bundle)':''),{part,bundle});
return mark(pid,st.some(x=>x.s==='added')?'added':'already','',{part,bundle,variants:vs.length});}};
/* ---- a number instead of a list: the products of this page, risky titles left out */
const BAD=/تخسيس|حبوب طبي|مكمل غذائي|دواء|علاج|مبيد|حشرات|صاعق|سلاح|جنسي|تكبير|منشط|سيجار|شيشة|فيب|vape|weapon|pesticide|supplement/i;
if(!job.started)job.started=Date.now();
const cards=new Set(job.ids);
const collect=async()=>{for(let idle=0;idle<3&&!stopped;){let n=0;for(const a of document.querySelectorAll('a[id$="-title-link"]')){const m=/\/products\/(\d+)/.exec(a.href);if(!m||cards.has(m[1]))continue;cards.add(m[1]);if(BAD.test(a.textContent||''))continue;job.ids.push(m[1]);n++;}if(n)return true;if(cards.size>=800)return false;idle++;window.scrollBy(0,20000);await S(2500);}return false;};
show('Starting');save();
let done=0;
while(!stopped){
if(job.want&&count('added')>=job.want){job.ids=job.ids.filter(x=>job.res[x]);break;}
let next=left(job)[0];
if(!next){if(!job.want||!await collect())break;next=left(job)[0];}
if(!job.want&&done>=BATCH)break;
await one(next);done++;
if(!stopped){await S(rnd(1200,2400));}}
close();save();
/* ---- what really is on the order site, asked from the owner page (which is signed in there) */
let admin=null,ans=null;window.addEventListener('message',e=>{if(admin&&e.source===admin&&e.origin===HOME&&e.data&&e.data.type==='ym-taager-check-ack')ans=e.data;});
const rows=()=>job.ids.filter(x=>job.res[x]);
let site=null;
/* What failed, unless the order site has it after all. */
const listOf=()=>rows().filter(x=>job.res[x].s==='failed'&&!(site&&site.on_site&&site.on_site.includes(Number(x))));
const result=async note=>{const again=listOf(),rest=left(job),ym=again.length?'ym:'+mk+':'+again.join(','):'';
const li=(t,xs,f)=>xs.length?'<div style="margin-top:6px"><b>'+t+': '+xs.length+'</b>'+(f?xs.slice(0,60).map(x=>'<br>'+f(x)).join(''):'')+'</div>':'';
const is=s=>rows().filter(x=>job.res[x].s===s),miss=site?site.missing.map(String):[],other=site&&site.on_site?rows().filter(x=>!site.on_site.includes(Number(x))&&!miss.includes(x)):[];
const good=!rest.length&&!again.length&&!!site&&!miss.length;
txt.innerHTML='<b>Yawmiyati add-all v'+VERSION+'</b> ('+NAME[mk]+')<br><b id="ym-add-state" style="color:'+(good?'#1f6f63':'#c0392b')+'">'+(stopped?'Stopped. Click Taager Add All again: it continues.':rest.length?rest.length+' products left. Reload this page and click Taager Add All again: it continues (at most '+BATCH+' a run, so Chrome keeps its memory).':good?'Finished. Everything is on the order site.':'Finished.')+'</b>'
+li('Added',is('added'))+li('Already there',is('already'))+li('Failed',rows().filter(x=>!OK[job.res[x].s]),x=>x+': '+esc(job.res[x].why||'not confirmed'))
+(site?li('On the order site',rows().filter(x=>site.on_site&&site.on_site.includes(Number(x))))+li('Missing on the order site',miss,x=>x+(job.res[x]&&OK[job.res[x].s]?': Taager says it is in the store':''))+li('Not on sale in our store, so not compared',other):'<div style="margin-top:6px">'+(note||'Not yet compared with the order site.')+'</div>')
+(ym?'<div style="margin-top:6px">New list with the failed ones (copied):<br><textarea id="ym-add-list" readonly style="width:380px;height:48px;font:12px monospace">'+ym+'</textarea></div>':'');
if(ym)try{await navigator.clipboard.writeText(ym);}catch(e){}
dl.style.display='inline-block';dl.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({source:'taager-add-all',version:VERSION,market:mk,at:new Date().toISOString(),ids:job.ids,results:job.res,order_site:site})],{type:'application/json'}));a.download='taager-add-all-'+mk+'-'+new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')+'.json';document.body.appendChild(a);a.click();a.remove();};};
let busy=false;
const compare=async()=>{if(busy)return;busy=true;cmp.disabled=true;try{admin=window.open(ADMIN,'ym-admin');if(!admin){await result('Your browser blocked the owner page. Press Compare with the order site.');return;}
/* Taager creates the product on the order site a little later: looked at up to four times. */
for(const wait of [0,60,120,240]){for(let s=wait;s>0&&box.isConnected;s-=5){cmp.textContent='Looking again in '+s+' s';await S(5000);}if(!box.isConnected)return;cmp.textContent='Comparing...';ans=null;
for(let i=0;i<40&&!ans&&box.isConnected;i++){try{admin.postMessage({type:'ym-taager-check',market:mk,ids:rows().map(Number)},HOME);}catch(e){}for(let j=0;j<12&&!ans;j++)await S(500);if(admin.closed)break;}
if(!ans){await result('The owner page did not answer. Sign in there, then press Compare with the order site.');return;}
if(!ans.ok||!ans.site_read){await result('The order site could not be read just now'+(ans.error?' ('+esc(ans.error)+')':'')+'. Press Compare with the order site in a few minutes.');return;}
site={missing:(ans.missing||[]).filter(Number.isSafeInteger),on_site:Array.isArray(ans.on_site)?ans.on_site:null};await result();
if(!site.missing.some(x=>job.res[x]&&OK[job.res[x].s]))return;}
}finally{busy=false;cmp.disabled=false;cmp.textContent=site?'Compare again':'Compare with the order site';}};
await result();
cmp.style.display='inline-block';cmp.onclick=compare;
stop.textContent='Close';stop.style.background='#1f6f63';stop.onclick=()=>box.remove();
window.__ymAdd=0;
if(!stopped&&rows().length&&!left(job).length)await compare();
})();
