(async()=>{
if(window.__ymSync){alert('Yawmiyati sync is already running in this tab.');return;}
window.__ymSync=1;
/* v11 (28 Dec 2026, after the first real run of v9). What changed: the login is renewed by itself, everything read is kept in this browser so a stopped run continues, every category of every country is read and compared with the main listing, and a list says why it stopped. Only reads Taager: it never presses a request, order or add button. */
/* v14 (30 Dec 2026): the short mode "stock" (docs/handoff/STOCK-CONTROL.md): price and stock from the main list only, all countries in a few minutes, repeated by itself. It is never a sync: nothing is added, removed or called missing. */
/* v15 (1 Jan 2027): one click. The owner page says what is due (docs/handoff/SYNC-RHYTHM.md) and only that is read; "Choose myself" gives the old questions. The hot list: the products that matter now, each by its own page, for the exact number of pieces. */
const VERSION=15;
const ADMIN='https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev/admin#taager-link',HOME=ADMIN.split('/admin')[0];
/* A tab in the background gets slow timers; a worker's do not. Where Taager's page forbids one, the ordinary timer is used. */
let clock=null;const waits={};let waitN=0;
const slow=ms=>new Promise(r=>setTimeout(r,ms));
const S=ms=>clock&&ms>=20?new Promise(r=>{const n=++waitN;waits[n]=r;clock.postMessage([n,ms]);}):slow(ms);
try{const wk=new Worker(URL.createObjectURL(new Blob(['onmessage=e=>setTimeout(()=>postMessage(e.data[0]),e.data[1])'],{type:'text/javascript'})));let up=false;wk.onerror=()=>{clock=null;for(const k of Object.keys(waits)){waits[k]();delete waits[k];}};wk.onmessage=e=>{up=true;const f=waits[e.data];delete waits[e.data];if(f)f();};wk.postMessage([0,1]);for(let i=0;i<20&&!up;i++)await slow(25);if(up)clock=wk;}catch(e){clock=null;}
const MK={sa:'SAU',ae:'ARE',om:'OMN',eg:'EGY',iq:'IRQ'};
const NAME={sa:'Saudi Arabia',ae:'UAE',om:'Oman',eg:'Egypt',iq:'Iraq'};
const SMALL='ae';
const DAY=86400000;
const here=(location.pathname.split('/')[1]||'').toLowerCase();
if(!MK[here]){alert('Open a Taager page first (for example taager.com/sa/...).');window.__ymSync=0;return;}
const API='https://merchant.api.taager.com';
const LIST='/'+here+'/explore/products';
/* ---- the login: taken from Taager's own requests, held in memory only */
let H=null,heard=0;const dead=new Set();
const tokOf=h=>{for(const k of Object.keys(h||{}))if(/^authorization$/i.test(k))return String(h[k]);return '';};
const expOf=t=>{try{return JSON.parse(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).exp||0;}catch(e){return 0;}};
const grab=h=>{try{h=h||{};const t=tokOf(h);if(!/^Bearer /.test(t)||dead.has(t)||!Object.keys(h).some(k=>/^taagerid$/i.test(k)))return;heard++;if(H&&expOf(t)&&expOf(t)<expOf(tokOf(H)))return;H=Object.assign({},h);}catch(e){}};
const SKIP=/auth|token|login|logout|otp|password|wallet|payout|withdraw|payment|bank|transaction|kyc|profile|account|user|phone|email|notification|order/i;
const redact=t=>String(t).replace(/eyJ[A-Za-z0-9_.-]{10,}/g,'[code]').replace(/([?&][^=&"\s]*(?:token|auth|session|secret|key|code)[^=&"\s]*=)[^&"\s#]*/gi,'$1[code]').replace(/[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,'[email]').replace(/\+?[0-9][0-9 ]{8,}[0-9]/g,'[number]');
const keepAnswer=(w,m,u,status,t)=>{try{if(w.__ymRec&&/merchant\.api\.taager\.com/.test(u)&&!SKIP.test(u.split('?')[0])&&t.length<(w.__ymCap?6000000:300000)&&w.__ymApi.length<(w.__ymCap||40))w.__ymApi.push({method:m,url:u.replace(/^https:\/\/merchant\.api\.taager\.com/,''),status,json:JSON.parse(redact(t))});}catch(e){}};
const hookWin=w=>{try{if(!w||w.__ymHooked)return;const P=w.XMLHttpRequest&&w.XMLHttpRequest.prototype;if(!P)return;w.__ymHooked=1;w.__ymApi=w.__ymApi||[];const op=P.open,sr=P.setRequestHeader,sd=P.send,of=w.fetch;P.open=function(m,u){try{this.__u=String(u||'');this.__m=String(m||'GET').toUpperCase();this.__hh={};}catch(e){}return op.apply(this,arguments);};P.setRequestHeader=function(k,v){try{(this.__hh=this.__hh||{})[k]=v;}catch(e){}return sr.apply(this,arguments);};P.send=function(){grab(this.__hh);try{const x=this;x.addEventListener('load',()=>{try{keepAnswer(w,x.__m,x.__u,x.status,x.responseText||'');}catch(e){}});}catch(e){}return sd.apply(this,arguments);};
if(w!==window&&of)w.fetch=function(i,o){let u='',m='GET';try{u=typeof i==='string'?i:String((i&&i.url)||i||'');m=String((o&&o.method)||(i&&i.method)||'GET').toUpperCase();const hs=(o&&o.headers)||(i&&i.headers),h={};if(hs&&typeof hs.forEach==='function'&&!Array.isArray(hs))hs.forEach((v,k)=>{h[k]=v;});else if(Array.isArray(hs))for(const x of hs)h[x[0]]=x[1];else Object.assign(h,hs||{});if(/merchant\.api\.taager\.com/.test(u))grab(h);}catch(e){}const r=of.apply(this,arguments);try{r.then(a=>{if(w.__ymRec&&/merchant\.api\.taager\.com/.test(u))a.clone().text().then(t=>keepAnswer(w,m,u,a.status,t)).catch(()=>{});}).catch(()=>{});}catch(e){}return r;};}catch(e){}};
const X0=XMLHttpRequest.prototype,oo=X0.setRequestHeader,os=X0.send,oop=X0.open;
hookWin(window);
/* Two hidden pages: one for the pages being read, one only for renewing the login, so a renewal never takes away the page being read. */
const frames={read:null,login:null};
const closeFrame=k=>{if(frames[k]){frames[k].remove();frames[k]=null;}};
const restore=()=>{X0.setRequestHeader=oo;X0.send=os;X0.open=oop;try{window.__ymHooked=0;}catch(e){}closeFrame('read');closeFrame('login');};
const loadFrame=async(path,rec,maxMs,slot,until)=>{slot=slot||'read';closeFrame(slot);const f=frames[slot]=document.createElement('iframe');f.setAttribute('aria-hidden','true');f.style.cssText='position:fixed;left:-4000px;top:0;width:1280px;height:1000px;opacity:0;pointer-events:none;border:0';document.body.appendChild(f);try{f.contentWindow.__ymOld=1;}catch(e){}f.src=path;const t0=Date.now();let w=null,t1=0;while(Date.now()-t0<maxMs){try{const cw=f.contentWindow;if(cw&&cw.location.protocol==='https:'&&cw.location.origin===location.origin&&(!cw.__ymOld||Date.now()-t0>8000)){if(rec&&!cw.__ymRec){cw.__ymRec=1;if(rec===2)cw.__ymCap=300;cw.__ymApi=cw.__ymApi||[];}hookWin(cw);if(!w){w=cw;t1=Date.now();}}}catch(e){if(w)break;}if(w&&!rec&&(until?until():H))break;if(w&&rec&&Date.now()-t1>1500)break;await slow(15);}return w;};
/* ---- the box */
const box=document.createElement('div');
box.style.cssText='position:fixed;z-index:2147483647;top:12px;left:12px;background:#fff;color:#111;border:3px solid #2e3071;border-radius:12px;padding:12px 14px;font:14px system-ui;box-shadow:0 6px 24px rgba(0,0,0,.25);max-width:420px;max-height:92vh;overflow:auto;direction:ltr;text-align:left';
const mkBtn=(t,c,hide)=>{const b=document.createElement('button');b.textContent=t;b.style.cssText='margin-top:8px;margin-right:6px;padding:6px 14px;border-radius:8px;border:0;color:#fff;cursor:pointer;background:'+c+(hide?';display:none':'');return b;};
const txt=document.createElement('div'),stop=mkBtn('Stop','#c0392b'),go=mkBtn('Continue','#1f6f63',1),dl=mkBtn('Download file','#2e3071',1),openBtn=mkBtn('Open owner page','#1f6f63',1);
let stopped=false,quit=false;stop.onclick=()=>{if(stopped)quit=true;stopped=true;stop.textContent='Stopping...';};
box.append(txt,stop,go,dl,openBtn);document.body.appendChild(box);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let head='';
const show=h=>{txt.innerHTML='<b>Yawmiyati Taager sync v'+VERSION+'</b><br>'+head+h;};
const dur=ms=>{const m=Math.round(ms/60000);return m<1?'under a minute':m<60?m+' min':Math.floor(m/60)+' h '+(m-Math.floor(m/60)*60)+' min';};
const end=()=>{box.remove();restore();window.__ymSync=0;};
/* Waits for the owner: nothing is asked of Taager meanwhile. */
const gate=async msg=>{if(stopped)return;const was=txt.innerHTML;let on=false;go.style.display='inline-block';go.onclick=()=>{on=true;};show('<b style="color:#c0392b">'+msg+'</b><br>Then press Continue. Everything read so far is kept.');while(!on&&!stopped)await S(250);go.style.display='none';txt.innerHTML=was;};
/* ---- what this browser remembers (Taager's site only): product pages, categories, counts. A closed tab loses nothing. */
const MEM={seen:new Map(),body:new Map(),cat:new Map(),kv:new Map()};
const idb=await new Promise(r=>{try{const q=indexedDB.open('ym_taager',1);q.onupgradeneeded=()=>{for(const s of Object.keys(MEM))q.result.createObjectStore(s);};q.onsuccess=()=>r(q.result);q.onerror=()=>r(null);q.onblocked=()=>r(null);}catch(e){r(null);}});
const tx=(stores,mode,run)=>new Promise(r=>{try{const t=idb.transaction(stores,mode);let out;run(t,v=>{out=v;});t.oncomplete=()=>r(out);t.onerror=t.onabort=()=>r(undefined);}catch(e){r(undefined);}});
const put=async(rows)=>{for(const [s,k,v] of rows)if(!idb||s!=='body')MEM[s].set(k,v);if(idb)await tx([...new Set(rows.map(x=>x[0]))],'readwrite',t=>{for(const [s,k,v] of rows)t.objectStore(s).put(v,k);});};
const read=async(s,k)=>MEM[s].has(k)?MEM[s].get(k):idb?await tx([s],'readonly',(t,done)=>{const q=t.objectStore(s).get(k);q.onsuccess=()=>done(q.result);}):undefined;
const drop=async(s,ks)=>{for(const k of ks)MEM[s].delete(k);if(idb&&ks.length)await tx([s],'readwrite',t=>{for(const k of ks)t.objectStore(s).delete(k);});};
const load=async(s,mk)=>{if(idb)await tx([s],'readonly',t=>{const q=t.objectStore(s).openCursor(IDBKeyRange.bound(mk+':',mk+':\uffff'));q.onsuccess=()=>{const c=q.result;if(c){MEM[s].set(c.key,c.value);c.continue();}};});const o={};for(const [k,v] of MEM[s])if(k.indexOf(mk+':')===0)o[k.slice(mk.length+1)]=v;return o;};
const JOB='ym_taager_job';
const readJob=()=>{try{const j=JSON.parse(localStorage.getItem(JOB)||'null');return j&&j.list&&Date.now()-j.at<DAY?j:null;}catch(e){return null;}};
const saveJob=j=>{try{if(j)localStorage.setItem(JOB,JSON.stringify(j));else localStorage.removeItem(JOB);}catch(e){}};
/* ---- the owner page: opened at once (the click allows it), it answers what is due and takes what was read */
let admin=null,lastAck=null,planAck=null;
openBtn.onclick=()=>{admin=window.open(ADMIN,'ym-admin');if(admin)openBtn.style.display='none';};
const openAdmin=()=>{admin=window.open(ADMIN,'ym-admin');openBtn.style.display=admin?'none':'inline-block';};
window.addEventListener('message',e=>{try{if(!admin||e.source!==admin||!e.data)return;if(e.data.type==='ym-taager-ack')lastAck=e.data;if(e.data.type==='ym-taager-plan-ack')planAck=e.data;}catch(x){}});
const DO={none:'nothing',hot:'hot list',stock:'prices and stock',quick:'quick sync',full:'every product page'};
/* Only known words, codes and numbers are taken from the answer. */
const askPlan=async until=>{planAck=null;for(let i=0;i<360&&!planAck&&!until();i++){if(!(i&1))try{if(admin&&!admin.closed)admin.postMessage({type:'ym-taager-plan',version:VERSION},HOME);}catch(e){}if(i===16)show('Asking the owner page what is due...<br>Sign in there once if it asks, and keep it open.');await S(500);}
const a=planAck;if(!a)return null;if(!a.ok||!a.plan||!Array.isArray(a.plan.stores))return {error:String(a.error||'no answer').slice(0,200),stores:[]};
return {paused:!!a.plan.paused,stores:a.plan.stores.filter(x=>x&&MK[x.store]).map(x=>({mk:x.store,what:DO[x.what]?x.what:'none',why:String(x.why||'').slice(0,300),next:Date.parse(x.next_at)||0,minutes:Math.max(0,Math.min(600,Number(x.minutes)||0)),full:Math.max(10,Math.min(600,Number(x.full_minutes)||60)),repeat:Math.max(0,Math.min(1440,Number(x.repeat_minutes)||0)),
hot:(Array.isArray(x.list)?x.list:[]).filter(y=>y&&/^[A-Za-z0-9_-]{4,64}$/.test(y.sku)&&Number.isSafeInteger(y.product_id)&&y.product_id>0).slice(0,100)}))};};
const RANK=['hot','stock','quick','full'];
const dueOf=async plan=>{const due=plan.stores.filter(x=>x.what!=='none');for(const x of due)if(x.what==='quick'&&!Object.keys(await load('seen',x.mk)).length){x.what='full';x.first=true;x.minutes=x.full;}return due.sort((x,y)=>RANK.indexOf(x.what)-RANK.indexOf(y.what));};
const planLines=plan=>'<div id="ym-plan">'+plan.stores.map(x=>'<div data-mk="'+x.mk+'" data-what="'+x.what+'" style="margin-top:4px"><b>'+NAME[x.mk]+':</b> '+(x.what==='none'?'':'<b style="color:#1f6f63">'+DO[x.what]+', about '+x.minutes+' min.</b> ')+esc(x.why)+(x.first?' This browser has not read this store yet, so every page is read.':'')+'</div>').join('')+'</div>';
/* ---- the questions */
let job=readJob(),list=null,mode='',every=0,plan=null,due=[],ansL=false;
if(job){const left=job.list.filter(c=>!(job.done&&job.done[c]));if(!left.length||!confirm('The last full read did not finish. Left: '+left.map(c=>NAME[c]).join(', ')+'. OK = continue where it stopped. Cancel = start something else.')){job=null;}else{list=job.list;mode='full';}}
if(!job){openAdmin();let own=false,now=false;const me=mkBtn('Choose myself','#555'),start=mkBtn('Start now','#1f6f63',1);me.onclick=()=>{own=true;};start.onclick=()=>{now=true;};box.append(start,me);
show('Asking the owner page what is due...');plan=await askPlan(()=>own||stopped);
if(plan&&!own&&!stopped){if(plan.error){show('<b id="ym-state" style="color:#c0392b">The owner page could not say what is due: '+esc(plan.error)+'</b><br>Try again in a minute, or press Choose myself.');while(!own&&!stopped)await S(250);}
else{due=await dueOf(plan);const total=due.reduce((t,x)=>t+x.minutes,0);
if(!due.length){show('<b id="ym-state" style="color:#1f6f63">Nothing is due.</b>'+planLines(plan)+(plan.paused?'<div style="margin-top:6px">The catalogue work is paused on the owner page.</div>':''));stop.textContent='Close';while(!own&&!stopped)await S(250);stop.textContent='Stop';}
else{start.style.display='inline-block';for(let n=10;n>0&&!own&&!now&&!stopped;n--){show('<b>This is due, about '+dur(total*60000)+' together:</b>'+planLines(plan)+'<div style="margin-top:6px">Starts by itself in '+n+' seconds.</div>');for(let j=0;j<4&&!own&&!now&&!stopped;j++)await S(250);}}}}
else if(!own&&!stopped){show('<b id="ym-state" style="color:#c0392b">The owner page did not answer.</b> Sign in there and click Taager Sync again, or press Choose myself.');while(!own&&!stopped)await S(250);}
me.remove();start.remove();if(stopped){end();return;}if(own){plan=null;due=[];}else ansL=true;}
if(!job&&!plan){
const ansM=prompt('Mode: type stock (only prices and stock, a few minutes, can repeat by itself), quick (all prices, stock and categories; product pages of what is new, changed or on offer), full (every product page, about 3 hours, continues after a stop), or test ('+NAME[SMALL]+' completely, first pages of the others, saved as a file only).','quick');
if(ansM===null){end();return;}
mode=/^\s*full\s*$/i.test(ansM)?'full':/^\s*stock\s*$/i.test(ansM)?'stock':/^\s*test\s*$/i.test(ansM)?'test':'quick';
if(mode==='test')list=[SMALL].concat(Object.keys(MK).filter(c=>c!==SMALL));else{
const ansC=prompt('Which countries? Type all, or codes like sa,ae (this page is '+here+').','all');
if(ansC===null){end();return;}
list=/^\s*all\s*$/i.test(ansC)?Object.keys(MK):[...new Set(ansC.toLowerCase().split(/[\s,]+/).filter(c=>MK[c]))];
if(!list.length){alert('No valid country codes.');end();return;}
const ansA=mode==='stock'?prompt('Repeat automatically every how many minutes while this tab stays open? 0 = run once. Normal day: 240. During a rush: 15.','0'):prompt('Repeat automatically every how many hours while this tab stays open? 0 = run once.','0');
if(ansA===null){end();return;}
every=Math.max(0,Math.min(48,parseFloat(ansA)||0));
if(mode==='stock'){every=Math.max(0,Math.min(1440,parseFloat(ansA)||0));every=every?Math.max(10,every)/60:0;}}
if(mode==='full'){job={list,at:Date.now(),done:{}};saveJob(job);}}
if(!plan)ansL=mode!=='test'&&confirm('Send results straight to the Yawmiyati owner page? OK = yes (a window opens; sign in there once and leave it open). Cancel = download a file instead.');
if(ansL&&(!admin||admin.closed))openAdmin();if(!ansL)openBtn.style.display='none';
const onList=location.pathname.indexOf(LIST)===0;
show('Getting ready...'+(onList?'':'<br>Tip: this works best from taager.com'+LIST+' (Taager\u2019s products page).'));
for(let i=0;i<4&&!H;i++){await S(500);}
if(!H){show('Getting ready (opening Taager\u2019s products page in the background)...');await loadFrame(LIST,false,20000,'login');for(let i=0;i<20&&!H;i++){await S(500);}}
if(!H){show('Getting ready... Taager has not answered yet. Click any product or scroll this page once (this box stays).'+(onList?'':'<br>Or open taager.com'+LIST+' and click Taager Sync again.'));for(let i=0;i<120&&!H&&!stopped;i++){await S(500);}}
if(!H){show('Could not get ready. Sign in to Taager, open taager.com'+LIST+', reload it, and click Taager Sync again.');stop.textContent='Close';stop.onclick=end;restore();window.__ymSync=0;return;}
/* ---- asking Taager. A login that ended is renewed and the same request is asked again; three renewals without success stop here until the owner signed in. */
let renewedAt=Date.now(),renewing=null,failed=0,down=0,renewals=0;
const newLogin=async used=>{const before=tokOf(H),h0=heard,t0=Date.now();if(used)dead.add(used);/* Ahead of time Taager may well answer with the same login, still good: then a few seconds are enough. */const w=await loadFrame(LIST,false,25000,'login',()=>tokOf(H)!==before||(!used&&heard>h0+1&&Date.now()-t0>4000));renewedAt=Date.now();const ok=!!w&&tokOf(H)!==before;if(ok)renewals++;closeFrame('login');return ok;};
const login=used=>{if(tokOf(H)!==used)return Promise.resolve();if(!renewing)renewing=(async()=>{failed++;if(failed>3){await gate('Sign in to Taager again (in another tab of this browser).');failed=1;dead.clear();if(stopped)return;}const was=txt.innerHTML;txt.insertAdjacentHTML('beforeend','<br>Renewing the Taager login (try '+failed+' of 3)...');await newLogin(used);txt.innerHTML=was;})().finally(()=>{renewing=null;});return renewing;};
const hdr=(country,lang)=>{const h={'Accept':'application/json','Accept-Language':lang,'country':country,'platform':'web'};for(const k of Object.keys(H||{}))if(/^(authorization|taagerid|version|ui-session-key)$/i.test(k))h[k]=H[k];return h;};
const LONG=[2,5,10,30,60],SHORT=[2,5,10];
const ask=async(country,path,lang,waitsS)=>{const w=waitsS||LONG;let bad=0,busy=0;for(;;){
if(stopped)return {__status:'stopped'};
if(renewing)await renewing;
if(Date.now()-renewedAt>8*60000){if(!renewing)renewing=newLogin('').finally(()=>{renewing=null;});await renewing;}
const used=tokOf(H);let st='network';
try{const c=new AbortController(),t=setTimeout(()=>c.abort(),60000);let r;try{r=await fetch(API+path,{headers:hdr(country,lang||'ar'),signal:c.signal});st=r.status;if(r.ok){const j=await r.json();failed=0;down=0;return j;}}finally{clearTimeout(t);}}catch(e){st='network';}
if(st===401){await login(used);continue;}
if(st===429){if(busy>=6)return {__status:429};await S([5,10,20,40,60,60][busy++]*1000);continue;}
if(st!=='network'&&st<500){down=0;return {__status:st};}
if(bad<w.length){await S(w[bad++]*1000);continue;}
if(++down>=5){/* Is it Taager, or only these addresses? The main listing tells. */let up=false;try{const r=await fetch(API+'/api/products/variants?pageSize=50&page=1&sortBy=introducedAt&sortOrder=descending&query=',{headers:hdr(country,'en')});up=r.ok||r.status===401;}catch(e){}if(up){down=0;return {__status:st};}await gate('Taager does not answer (checked many times). Look at your internet and at taager.com.');down=0;bad=0;continue;}
return {__status:st};}};
const hash=s=>{let a=5381,b=52711;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=(a*33^c)|0;b=(b*33^c)|0;}return (a>>>0).toString(36)+(b>>>0).toString(36);};
const sig=v=>[v&&v.sku,v&&v.financials,v&&v.lockInfo,v&&v.isPrimary];
const onOffer=v=>{const f=(v&&v.financials)||{};return !!f.discountType||typeof f.discountedPrice==='number';};
const lookOf=d=>{let t='';try{t=JSON.stringify(d);}catch(e){}return (/"type":"sale"/.test(t)?'s':'')+(/"type":"second_placement"/.test(t)?'2':'')+(/"type":"second_confirmation"/.test(t)?'c':'')+(/"bundleItems":\[\{/.test(t)?'b':'');};
/* ---- the names of Taager's fields, how often they are filled, never a value: shows what we do not use yet */
const census=(into,o,p,d)=>{if(d>9||!into)return;if(Array.isArray(o)){for(const x of o.slice(0,20))census(into,x,p+'[]',d+1);return;}if(!o||typeof o!=='object')return;for(const k of Object.keys(o).slice(0,150)){const v=o[k],q=(p?p+'.':'')+(/^[A-Za-z_][A-Za-z0-9_]{0,40}$/.test(k)?k:'#');let e=into[q];if(!e){if(Object.keys(into).length>=600)continue;e=into[q]={n:0,filled:0,type:''};}e.n++;const t=v===null?'null':Array.isArray(v)?'array':typeof v;if(t!=='null'&&e.type.indexOf(t)<0)e.type+=(e.type?'|':'')+t;if(!(v===null||v===''||v===0||v===false||(Array.isArray(v)&&!v.length)))e.filled++;if(v&&typeof v==='object')census(into,v,q,d+1);}};
/* ---- places: every other list, banner, offers or campaign page met on the way, by name and address only. An address is cut before its ? and #, and one with a word of SKIP or a long code in it is never kept, so no login token can be. */
const OFFER_RX=/(offer|deal|sale|discount|campaign|promo|clearance|season|ramadan|eid|friday|flash|coupon|event|collection)/i;
const cleanPath=(raw,mk)=>{try{const u=new URL(String(raw),location.origin);if(!/(^|\.)taager\.com$/.test(u.hostname)||u.protocol!=='https:')return '';const p=decodeURIComponent(u.pathname).replace(/\/+$/,'');if(p.length>200||p.indexOf('/'+mk+'/')!==0||SKIP.test(p)||!/^\/[A-Za-z0-9\u0600-\u06FF\/_.~-]+$/.test(p)||/[A-Za-z0-9_-]{32,}/.test(p)||/\/products?\/[0-9]+/.test(p))return '';return p;}catch(e){return '';}};
const CAT_RX=/\/explore\/products\/category\/([0-9]{1,9})(?![0-9])/;
const places={};
const note=(mk,raw,name,img)=>{const path=cleanPath(raw,mk);if(!path||path==='/'+mk+'/explore/products'||CAT_RX.test(path))return;const m=places[mk]=places[mk]||{};if(!m[path]&&Object.keys(m).length>=150)return;const isList=/\/explore\/products\/[^\/]+$/.test(path);const kind=OFFER_RX.test(path)?'offers':isList?'list':img?'banner':'page';const nm=redact(String(name||'').replace(/\s+/g,' ').trim()).slice(0,80);const o=m[path];if(!o)m[path]={path,kind,name:nm};else{if(!o.name)o.name=nm;if(o.kind==='page'&&kind==='banner')o.kind=kind;}};
/* ---- the category tree: from Taager's own answers (any answer that speaks of categories), its menus and links, and the category numbers in the products. No number is written in this button. */
const cats={};let treeFrom={};
const clean=s=>redact(String(s||'').replace(/\s+/g,' ').trim()).slice(0,120);
const nameOf=o=>{for(const k of ['name','title','label','nameEn','nameAr','name_en','name_ar','displayName','categoryName']){const v=o[k];if(typeof v==='string'&&v.trim())return clean(v);if(v&&typeof v==='object'){const x=[v.ar,v.en].filter(y=>typeof y==='string'&&y.trim());if(x.length)return clean(x.join(' / '));}}return '';};
const idOf=v=>{const n=typeof v==='number'?v:typeof v==='string'&&/^[0-9]{1,9}$/.test(v)?Number(v):0;return Number.isSafeInteger(n)&&n>0&&n<1e9?n:0;};
const addCat=(mk,id,name,parent,from)=>{id=idOf(id);if(!id)return 0;const m=cats[mk]=cats[mk]||{},c=m[id]=m[id]||{id,name:'',parent:null,from};if(name&&!c.name)c.name=clean(name);parent=idOf(parent);if(parent&&parent!==id&&!c.parent){let up=parent,n=0;while(up&&up!==id&&n++<20)up=(m[up]||{}).parent;if(up!==id)c.parent=parent;}return id;};
const isProduct=o=>'sku' in o||'productId' in o||'financials' in o;
const walkCats=(mk,o,inside,parent,d)=>{if(!o||typeof o!=='object'||d>12)return;if(Array.isArray(o)){for(const x of o)walkCats(mk,x,inside,parent,d+1);return;}
let me=0;if(!isProduct(o)){const own=idOf(o.id)||idOf(o.categoryId)||idOf(o._id);const nm=nameOf(o);if(inside&&own&&nm){me=addCat(mk,own,nm,o.parentId||o.parentCategoryId||o.parent_id||(o.parent&&typeof o.parent==='object'?o.parent.id:o.parent)||parent,'answer');treeFrom[mk]=1;}
for(const k in o){const v=o[k];if(typeof v==='string'&&v.length<400){const m=CAT_RX.exec(v);if(m)addCat(mk,m[1],nameOf(o),0,'link');}}}
for(const k in o){const v=o[k];if(/^(sub_?)?category_?id$/i.test(k)&&idOf(v)){if(isProduct(o)||!me)addCat(mk,v,'',0,'product');}
else if(v&&typeof v==='object')walkCats(mk,v,isProduct(o)?/categor/i.test(k):inside||/categor/i.test(k),me||(isProduct(o)?0:parent),d+1);}};
const meet=(mk,w,at)=>{try{for(const a of w.document.querySelectorAll('a[href]')){const i=a.querySelector('img'),h=a.getAttribute('href'),nm=a.textContent&&a.textContent.trim()||a.getAttribute('aria-label')||(i&&i.getAttribute('alt'))||'';const m=CAT_RX.exec(h);if(m&&new URL(h,w.location.href).pathname.indexOf('/'+mk+'/')===0){const known=(cats[mk]||{})[m[1]];addCat(mk,m[1],nm.length<=60?nm:'',at&&!known&&Number(m[1])!==at?at:0,'menu');}else note(mk,h,nm,!!i);}}catch(e){}
try{const html=w.document.documentElement.innerHTML,rx=new RegExp('/'+mk+CAT_RX.source,'g');let m;while((m=rx.exec(html)))addCat(mk,m[1],'',0,'menu');}catch(e){}
try{const n=w.document.getElementById('__NEXT_DATA__');if(n)walkCats(mk,JSON.parse(n.textContent),false,0,0);}catch(e){}
try{const walk=(o,d)=>{if(!o||typeof o!=='object'||d>8)return;if(Array.isArray(o)){for(const x of o)walk(x,d+1);return;}const nm=[o.title,o.name,o.label].find(x=>typeof x==='string')||'';for(const k in o){const v=o[k];if(typeof v==='string'){if(v.length<400&&/^(https:\/\/([a-z0-9-]+\.)*taager\.com)?\/[A-Za-z]/.test(v)&&/(url|link|href|path|route|target|cta|action)/i.test(k)&&!/\.(jpe?g|png|webp|gif|svg|mp4|pdf|js|css)$/i.test(v.split('?')[0]))note(mk,/^(https:|\/[a-z]{2}\/)/.test(v)?v:'/'+mk+v,nm,true);}else walk(v,d+1);}};for(const a of (w.__ymApi||[])){walk(a.json,0);walkCats(mk,a.json,/categor/i.test(a.url.split('?')[0]),0,0);}}catch(e){}};
const settle=async(w,max)=>{let n=-1,q=0;for(let i=0;i<max&&q<4&&!stopped;i++){await S(450);try{w.scrollTo(0,w.document.body.scrollHeight);}catch(e){}const k=(w.__ymApi||[]).length;if(k===n)q++;else{q=0;n=k;}}};
const LOGIN_RX=/\/(log-?in|sign-?in|auth)(\/|$)/i;
const openPage=async(path,rec)=>{for(let t=0;t<3&&!stopped;t++){let w=await loadFrame(path,rec,25000);if(!w){await S(3000);w=await loadFrame(path,rec,45000);}let at='';try{at=w.location.pathname;}catch(e){}if(w&&LOGIN_RX.test(at)){await gate('Sign in to Taager again (in another tab of this browser).');continue;}return w;}return null;};
/* A category answer that comes in pages is followed to its end. */
const followTree=async(mk,w)=>{for(const a of (w.__ymApi||[]).filter(a=>a.method==='GET'&&a.status===200&&/categor/i.test(a.url.split('?')[0])&&PAGE_RX.test(a.url)&&!/categoryId=/i.test(a.url)).slice(0,3)){let p=Number(PAGE_RX.exec(a.url)[2]);for(let i=0;i<60&&!stopped;i++){p++;const n=Object.keys(cats[mk]||{}).length,j=await ask(MK[mk],a.url.replace(PAGE_RX,(m,x)=>x+p),'ar',SHORT);if(!j||j.__status)break;walkCats(mk,j,true,0,0);if(Object.keys(cats[mk]||{}).length===n)break;await S(250);}}};
const readTree=async mk=>{for(const p of ['/'+mk+'/explore/products','/'+mk]){if(stopped)return;show('Looking for the categories, offers pages and lists on <b>'+p+'</b>');const w=await openPage(p,2);if(w){await settle(w,24);meet(mk,w);await followTree(mk,w);}}
for(const x of Object.values(places[mk]||{}).filter(x=>/categor/i.test(x.path)).slice(0,5)){if(stopped)return;const w=await openPage(x.path,2);if(w){await settle(w,16);meet(mk,w);await followTree(mk,w);}}};
const VARIANTS='/api/products/variants?pageSize=50&page=',SORT='&sortBy=introducedAt&sortOrder=descending&query=';
/* One category to its last page: an empty page ends it, a short one does not. */
const readCat=async(mk,c,ctx,firstOnly)=>{const got={id:c.id,state:'failed',pages:0,items:[],rows:{},at:Date.now(),stop:null},seen=new Set();let same='',same3=true;
for(let p=1;p<=400;p++){const L=await ask(MK[mk],VARIANTS+p+SORT+'&categoryId='+c.id,'en');
if(!Array.isArray(L)){const st=L&&L.__status;if(st==='stopped')return null;if((st===400||st===404)&&p>1){got.state='read';got.stop={reason:'last page',status:st};}else if(st===400||st===404||st===410){got.state='missing';got.stop={reason:'no such category',status:st};}else got.stop={reason:st?'Taager answered with an error':'not a list of products',status:st||null,page:p};return got;}
if(!L.length){got.state='read';got.stop={reason:'empty page',status:200};return got;}
const key=L.map(v=>v&&v.sku).join();if(p<=3&&key!==ctx.first[p-1])same3=false;if(p===3&&same3&&L.length>=50){got.state='everything';got.stop={reason:'shows every product',status:200};return got;}
if(key===same){got.state='read';got.stop={reason:'the last page repeats',status:200};return got;}same=key;got.pages=p;
for(const v of L)if(v&&v.sku&&!seen.has(v.sku)){seen.add(v.sku);got.items.push([v.sku,v.productId]);if(!ctx.main.has(v.sku))got.rows[v.sku]=v;walkCats(mk,v,false,0,0);}
if(firstOnly){got.state='read';got.stop={reason:'first page only',status:200};return got;}
await S(200+Math.random()*150);}
got.stop={reason:'more than 400 pages',status:null};return got;};
/* ---- the lists. The six with a fixed address, any other the button meets, and the recommendations. */
const SECTIONS={best_seller:'best-seller',featured:'featured','list:offers':'offers','list:discount-on-quantities':'discount-on-quantities','list:second-in-placement':'second-in-placement','list:new-arrivals':'new-arrivals'};
/* New arrivals and featured hold nearly the whole catalogue: only their beginning says something. */
const CAP={featured:25,'list:new-arrivals':100};
const LOST_RX=/(^|[^0-9])404([^0-9]|$)|page not found|not found|\u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F|\u0627\u0644\u0635\u0641\u062D\u0629 \u063A\u064A\u0631/i;
const MORE_RX=/^(load more|show more|see more|view more|more|next|next page|\u0627\u0644\u0645\u0632\u064A\u062F|\u0639\u0631\u0636 \u0627\u0644\u0645\u0632\u064A\u062F|\u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u0632\u064A\u062F|\u0627\u0644\u062A\u0627\u0644\u064A|\u0627\u0644\u0635\u0641\u062D\u0629 \u0627\u0644\u062A\u0627\u0644\u064A\u0629|\u203A|\u00BB|>)$/i;
const PAGE_RX=/([?&](?:page|pageNumber|pageNo|pageIndex|currentPage)=)([0-9]+)/i,SKIP_RX=/([?&](?:offset|skip)=)([0-9]+)/i,SIZE_RX=/[?&](?:pageSize|limit|size|perPage|take)=([0-9]+)/i;
const num=x=>typeof x==='number'&&isFinite(x)?x:null;
/* The figures a list shows, kept only to compare them with what we hold. They never become a price: the price of one piece comes from the main listing, a category or the product's own page. */
const figures=o=>{const v=o.financials&&typeof o.financials==='object'?o.financials:(o.variant&&o.variant.financials)||{};const of=t=>{const d=(Array.isArray(v.discounts)?v.discounts:[]).find(x=>x&&x.type===t);return d?num(d.price):v.discountType===t?num(v.discountedPrice):null;};
const r={one:num(v.price),sale:of('sale'),second:of('second_placement'),tiers:(Array.isArray(v.tieredPricing)?v.tieredPricing:[]).filter(t=>t&&num(t.quantity)!==null&&num(t.price)!==null).slice(0,10).map(t=>[t.quantity,t.price])};if(v.discountType){r.type=String(v.discountType).slice(0,40);if(v.discountStartsAt)r.from=String(v.discountStartsAt).slice(0,40);if(v.discountExpiresAt)r.to=String(v.discountExpiresAt).slice(0,40);}
return r.one===null&&r.sale===null&&r.second===null&&!r.tiers.length?null:r;};
const readOnce=async(mk,path,ctx,o)=>{const must=o.must,cap=o.cap||0;
show('Reading Taager list: <b>'+path+'</b>');
const w=await openPage(path,2);if(!w)return {path,state:'failed',skus:[],complete:false,stop:{reason:'could not open the page',status:null}};
const where=()=>{try{return decodeURIComponent(w.location.pathname).replace(/\/+$/,'');}catch(e){return path;}};
const skus=[],seen=new Set(),fig={},pids={},add=x=>{if(typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x)&&!seen.has(x)){seen.add(x);skus.push(x);return 1;}return 0;};
const walk=x=>{let n=0;if(Array.isArray(x)){for(const y of x)n+=walk(y);}else if(x&&typeof x==='object'){if(x.sku){n+=add(x.sku);if(x.productId)pids[x.sku]=x.productId;if(!fig[x.sku]){const f=figures(x);if(f)fig[x.sku]=f;}}for(const k in x)if(k!=='sku'&&k!=='bundleItems'&&k!=='alternatives'&&typeof x[k]==='object')n+=walk(x[k]);}return n;};
const count=x=>{if(Array.isArray(x))return x.reduce((s,y)=>s+count(y),0);if(x&&typeof x==='object')return (x.sku?1:0)+Object.keys(x).reduce((s,k)=>s+(k!=='bundleItems'&&k!=='alternatives'&&typeof x[k]==='object'?count(x[k]):0),0);return 0;};
const sizes=new Map(),has=a=>{if(!sizes.has(a))sizes.set(a,count(a.json));return sizes.get(a);};
const all=()=>(w.__ymApi||[]).filter(a=>a.status===200&&!/market-closure|analytics|engagement/.test(a.url||'')),paged=a=>a.method==='GET'&&(PAGE_RX.test(a.url)||SKIP_RX.test(a.url)),stem=u=>u.replace(PAGE_RX,'$1#').replace(SKIP_RX,'$1#');
/* Wait until products have come and nothing new comes any more; scroll, and press a "more" or "next" button. Two products or fewer is not yet a list: wait longer. */
let quiet=0,n0=-1,rounds=0;const top=must?90:16,calm=must?6:14;
while(rounds<top&&!stopped){const got=all(),most=got.reduce((m,a)=>Math.max(m,has(a)),0);if(quiet>=calm&&(most>2||rounds>=(must?24:14)))break;if(must&&quiet>=3&&got.some(a=>paged(a)&&has(a)>2))break;if(cap&&got.reduce((s,a)=>s+has(a),0)>=cap*2&&quiet>=2)break;
rounds++;await S(700);let pressed=false;try{w.scrollTo(0,w.document.body.scrollHeight);if(must&&quiet>=2)for(const b of w.document.querySelectorAll('button,[role=button]')){const t=String(b.getAttribute('aria-label')||b.textContent||'').replace(/\s+/g,' ').trim();if(MORE_RX.test(t)&&!b.disabled&&!b.closest('a[href]')&&!b.closest('header,nav[aria-label=main],[role=dialog]')){b.click();pressed=true;break;}}}catch(e){}
const n=all().filter(a=>has(a)).length;if(n===n0)quiet++;else{quiet=0;n0=n;}if(pressed)await S(700);if(where()!==path)break;}
meet(mk,w);
if(where()!==path)return {path,state:'missing',skus:[],complete:false,stop:{reason:'Taager opened another page',status:null}};
let how='page',pages=1,complete=quiet>=3,stopWhy={reason:complete?'nothing more came':'the page kept loading',status:200},text='';try{text=(w.document.body.innerText||'').slice(0,4000);}catch(e){}
const links=[];try{for(const a of w.document.querySelectorAll('a[href*="/products/"]')){const m=/\/products\/(\d+)/.exec(a.getAttribute('href')||'');if(m)links.push(m[1]);}}catch(e){}
/* The page's own request for this list, taken page after page until an empty one. */
const groups={};for(const a of all())if(paged(a)&&has(a)){const k=stem(a.url);(groups[k]=groups[k]||[]).push(a);}
const word=new RegExp(path.split('/').pop().split('-')[0],'i'),big=k=>Math.max(...groups[k].map(has)),keys=Object.keys(groups).sort((x,y)=>(word.test(y)?1:0)-(word.test(x)?1:0)||big(y)-big(x));
if(must&&keys.length){how='api';const g=groups[keys[0]],rx=PAGE_RX.test(g[0].url)?PAGE_RX:SKIP_RX,at=a=>Number(rx.exec(a.url)[2]);g.sort((x,y)=>at(x)-at(y));const got=new Set();let per=0;for(const a of g){if(got.has(at(a)))continue;got.add(at(a));walk(a.json);per=Math.max(per,has(a));}
const size=rx===SKIP_RX?Number((SIZE_RX.exec(g[0].url)||[])[1])||per:1;let p=Math.min(...got),dry=0;pages=got.size;complete=false;stopWhy={reason:'more than 400 pages',status:null};
for(let n=0;n<400;n++){if(cap&&skus.length>=cap){complete=true;stopWhy={reason:'the first '+cap+' are enough',status:200};break;}if(o.firstOnly){stopWhy={reason:'first page only',status:200};break;}
p+=size;if(got.has(p))continue;show('Reading Taager list: <b>'+path+'</b><br>Page '+(pages+1)+', products: '+skus.length);const d=await ask(MK[mk],g[0].url.replace(rx,(m,x)=>x+p),'en');
if(d&&d.__status){const last=d.__status===400||d.__status===404;complete=last;stopWhy={reason:d.__status==='stopped'?'stopped by you':last?'last page':'Taager answered with an error',status:d.__status,page:pages+1};break;}
const here2=count(d);if(!here2){complete=true;stopWhy={reason:'empty page',status:200,page:pages+1};break;}pages++;if(walk(d))dry=0;else if(++dry>=3){complete=true;stopWhy={reason:'three pages with nothing new',status:200,page:pages};break;}await S(300+Math.random()*250);}
}else for(const a of all())walk(a.json);
if(!skus.length)for(const l of links)if(ctx.byId[l])add(ctx.byId[l]);
if(!skus.length)return LOST_RX.test(text)?{path,state:'missing',skus:[],complete:false,stop:{reason:'page not found',status:404}}:{path,state:text.trim()?'empty':'failed',read_at:new Date().toISOString(),pages,complete,skus:[],stop:stopWhy};
/* An address Taager does not know can show every product instead: that is not a list. Said only against a main listing that was read to its end. */
if(must&&!cap&&ctx.whole>=60&&skus.length>=ctx.whole*0.9)return {path,state:'missing',skus:[],complete:false,stop:{reason:'shows every product',status:200}};
const kept=skus.slice(0,cap||5000),prices={},ids={};for(const x of kept){if(fig[x])prices[x]=fig[x];if(pids[x])ids[x]=pids[x];}
return {path,state:'read',how,read_at:new Date().toISOString(),pages,complete:complete&&!stopped&&skus.length<=5000,skus:kept,ids,prices,stop:stopWhy};};
/* Less than half of last time, or nothing where it had products in the last 7 days, is read again; still short, the old list stays and this one is marked "not sure". */
const readList=async(mk,key,path,ctx,o)=>{let r=await readOnce(mk,path,ctx,o);if(stopped||o.firstOnly)return r;const k=mk+':list:'+key,old=await read('kv',k)||0,was=typeof old==='number'?old:Date.now()-old.at<7*864e5?old.n:0,short=x=>(was>=4||(was>0&&!x.skus.length))&&x.state!=='missing'&&x.skus.length*2<was;
if(short(r)||((r.state==='failed'||r.state==='empty')&&o.must)){await S(5000);const b=await readOnce(mk,path,ctx,o);if(b.skus.length>=r.skus.length)r=b;r.again=true;}
if(short(r)&&!stopped)return Object.assign(r,{state:'unsure',complete:false,seen:r.skus.length,last_time:was,skus:[],prices:{}});
if(r.state==='read'&&r.complete)await put([['kv',k,{n:r.skus.length,at:Date.now()}]]);return r;};
const slug=p=>(p.split('/').pop()||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
const readSections=async(mk,ctx,firstOnly)=>{const out={};
for(const key of Object.keys(SECTIONS)){if(stopped)break;out[key]=await readList(mk,key,'/'+mk+'/explore/products/'+SECTIONS[key],ctx,{must:true,cap:CAP[key],firstOnly});}
const known=new Set(Object.values(SECTIONS).map(x=>'/'+mk+'/explore/products/'+x)),done=new Set();
for(let n=0;n<8&&!stopped&&!firstOnly;n++){const rest=Object.values(places[mk]||{}).filter(x=>!known.has(x.path)&&!done.has(x.path)&&(x.kind==='list'||x.kind==='offers'));const next=rest.find(x=>x.kind==='offers')||rest[0];if(!next)break;done.add(next.path);
let k='list:'+(slug(next.path)||'x'+n);if(out[k])k=k.slice(0,60)+'-'+n;const got=await readList(mk,k,next.path,ctx,{});next.products=got.skus.length;if(got.skus.length||got.state==='unsure')out[k]=got;}
/* Recommendations: an extra list when it shows products; empty is normal. Nothing on it is pressed. */
if(!stopped&&!firstOnly){const rec='/'+mk+'/recommendations',got=await readList(mk,'list:recommendations',rec,ctx,{});if(got.skus.length){note(mk,rec,'Recommendations');const o=(places[mk]||{})[rec];if(o)o.products=got.skus.length;out['list:recommendations']=got;}}
return out;};
/* ---- Taager's information pages (shipping, loyalty, rules) */
const INFO_RX=/(info|loyalty|help|faq|polic|shipping|delivery|learn|guide|terms|vip|program|reward|rule|fee|tier)/i;
const readPages=async mk=>{const out=[];const queue=['info','loyalty'].map(p=>'/'+mk+'/'+p);const done=new Set();
for(let n=0;n<queue.length&&n<10&&!stopped;n++){const path=queue[n];if(done.has(path))continue;done.add(path);
show('Reading Taager information pages: <b>'+path+'</b>');
const w=await openPage(path,true);if(!w){out.push({path,error:'could not open'});continue;}
let last=-1,same=0,text='';for(let i=0;i<50&&same<6;i++){await S(500);try{text=(w.document.body&&w.document.body.innerText)||'';}catch(e){text='';}if(text.length===last&&text.length>0)same++;else{same=0;last=text.length;}}
let title='',links=[];try{title=w.document.title||'';const as=w.document.querySelectorAll('a[href]');for(const a of as){const u=new URL(a.getAttribute('href'),w.location.href);if(u.origin===location.origin&&u.pathname.indexOf('/'+mk+'/')===0&&INFO_RX.test(u.pathname)&&!SKIP.test(u.pathname)&&!/products/.test(u.pathname))links.push(u.pathname);}}catch(e){}
links=[...new Set(links)];for(const l of links)if(!done.has(l)&&queue.indexOf(l)<0)queue.push(l);
meet(mk,w);let fin='';try{fin=w.location.pathname;}catch(e){}out.push({path,final_path:fin,title,read_at:new Date().toISOString(),text:redact(text).slice(0,60000),links,api:(w.__ymApi||[]).slice(0,40)});}
return out;};
/* ---- one country from beginning to end */
const runCountry=async(mk,idx,wanted,firstOnly)=>{const country=MK[mk],seenRec=await load('seen',mk),catRec=await load('cat',mk);
const kind=firstOnly?'first pages':wanted==='quick'&&Object.keys(seenRec).length?'quick':'full';
const b={market:mk,country,mode:kind==='quick'?'quick':'full',started_at:new Date().toISOString(),listing:[],details:{},alternatives:{},detail_at:{},errors:[]};if(firstOnly)b.first_pages=true;
const why=[],T0=Date.now();const top='Country '+(idx+1)+' of '+list.length+': <b>'+NAME[mk]+'</b> ('+kind+')<br>';head=top;
/* 1. the main listing, to its last page */
const main=new Map(),firstKeys=[];let ended=false,skips=0;
for(let page=1;page<=1000&&!stopped;page++){const L=await ask(country,VARIANTS+page+SORT,'en');
if(!Array.isArray(L)){const st=L&&L.__status;if(st==='stopped')break;if(st===400&&page>1){ended=true;break;}b.errors.push({page,status:st||'not a list'});if((st==='network'||st>=500)&&skips<3){skips++;continue;}break;}
if(!L.length){ended=true;break;}if(page<=3)firstKeys.push(L.map(v=>v&&v.sku).join());
for(const v of L)if(v&&v.sku&&!main.has(v.sku)){main.set(v.sku,v);b.listing.push(v);walkCats(mk,v,false,0,0);}
show('Reading the main list of products: '+main.size+' (page '+page+')');if(firstOnly)break;await S(300);}
const listed=main.size,whole=ended&&!b.errors.length,lastN=await read('kv',mk+':listed')||0;
if(!firstOnly&&!stopped){if(!whole)why.push('the main listing is not complete');else if(listed<lastN*0.9){why.push('the main listing is much shorter than last time ('+listed+' of '+lastN+')');b.errors.push({short_listing:listed,last_time:lastN});}}
const ctx={main,first:firstKeys,whole:whole?listed:0,byId:{}};for(const v of b.listing)if(!ctx.byId[v.productId])ctx.byId[v.productId]=v.sku;
/* 2. the category tree, then every category */
if(!stopped)await readTree(mk);
const catOut={},opened=new Set(),extra=new Map();let catN=0;
const oneRound=async()=>{for(;;){if(stopped)return;const m=cats[mk]||{},c=Object.values(m).find(x=>!catOut[x.id]);if(!c)break;
head=top+'Categories: '+(Object.keys(catOut).length+1)+' of '+Object.keys(m).length+'<br>';show(esc(c.name||'category '+c.id));
/* A category without a name, or a main one whose parts Taager's answers did not give, is opened once: its page names it and links to its parts. */
const old=catRec[c.id],fresh=old&&old.state!=='failed'&&Date.now()-old.at<20*3600000&&old.items.every(x=>main.has(x[0])||extra.has(x[0]));
if(fresh){if(!c.name)c.name=old.name||'';if(!c.parent&&old.parent)addCat(mk,c.id,'',old.parent,'');for(const k of old.kids||[])addCat(mk,k,'',0,'menu');}
const kids=Object.values(m).some(x=>x.parent===c.id);
if((!fresh||!c.name)&&(!c.name||(!c.parent&&!kids&&(!treeFrom[mk]||opened.size<60)))&&!opened.has(c.id)&&!(firstOnly&&c.name)){opened.add(c.id);const w=await openPage('/'+mk+'/explore/products/category/'+c.id,2);if(w){await settle(w,10);const before=new Set(Object.keys(cats[mk]||{}));meet(mk,w,c.id);c.kids=Object.keys(cats[mk]).filter(k=>!before.has(k)).map(Number);if(!c.name){let t='';try{const h=w.document.querySelector('h1');t=(h&&h.textContent)||'';}catch(e){}c.name=clean(t);}}}
if(stopped)return;
const r=fresh?Object.assign({},old,{rows:{}}):await readCat(mk,c,ctx,firstOnly);if(!r)return;catOut[c.id]=r;for(const k of Object.keys(r.rows||{}))if(!extra.has(k))extra.set(k,{row:r.rows[k],from:'category '+c.id});
if(!fresh&&!firstOnly&&r.state!=='failed')await put([['cat',mk+':'+c.id,{id:c.id,name:c.name,parent:c.parent,kids:c.kids||[],state:r.state,pages:r.pages,items:r.items,at:r.at,stop:r.stop}]]);catN++;}
head=top;};
await oneRound();
/* 3. the lists */
let sections={};if(!stopped)sections=await readSections(mk,ctx,firstOnly);
for(const k of Object.keys(sections))for(const s of sections[k].skus)if(!main.has(s)&&!extra.has(s))extra.set(s,{pid:(sections[k].ids||{})[s]||0,from:k.replace('list:','list ')});
/* 4. the product pages: read ones are kept in this browser at once */
const errs={},gone=new Set(),took=[],fresh24=r=>r&&Date.now()-r.at<DAY;let readN=0;
const readDetail=async(pid,f)=>{const t=Date.now(),both=await Promise.all([ask(country,'/api/products/'+pid+'/merchant-info','ar',SHORT),ask(country,'/api/products/'+pid+'/merchant-info/alternatives','en',SHORT)]),d=both[0],a=both[1];
if(!d||d.__status){const st=d&&d.__status;if(st==='stopped')return null;if(st===404||st===410)gone.add(String(pid));errs[pid]=st||'empty';return null;}
delete errs[pid];const c=[];const ids=o=>{if(!o||typeof o!=='object')return;for(const k of Object.keys(o)){if(/^(sub_?)?category_?id$/i.test(k)&&idOf(o[k]))c.push(idOf(o[k]));else if(/categor/i.test(k)&&o[k]&&typeof o[k]==='object')for(const y of [].concat(o[k]))if(y&&typeof y==='object'&&idOf(y.id))c.push(idOf(y.id));else if(idOf(y))c.push(idOf(y));}};ids(d);for(const v of (Array.isArray(d.variants)?d.variants:[]))ids(v);walkCats(mk,d,false,0,0);for(const x of c)addCat(mk,x,'',0,'product');
const rec={at:Date.now(),fp:f,look:lookOf(d),cats:[...new Set(c)],sent:0};seenRec[pid]=rec;await put([['seen',mk+':'+pid,rec],['body',mk+':'+pid,{d,a:a&&a.__status?null:a}]]);b.detail_at[pid]=new Date(rec.at).toISOString();readN++;took.push(Date.now()-t+450);if(took.length>40)took.shift();await S(300+Math.random()*300);return d;};
const prints={};const printAll=()=>{const by={};for(const v of b.listing)if(v.productId)(by[v.productId]=by[v.productId]||[]).push(v);for(const pid of Object.keys(by))prints[pid]=hash(JSON.stringify(by[pid].map(sig).sort((x,y)=>String(x[0]).localeCompare(String(y[0])))));return by;};
const nowRead=new Set(),pagesFor=async(pids,label)=>{let n=0;for(const pid of pids){if(stopped)return;const left=pids.length-n,avg=took.length?took.reduce((x,y)=>x+y,0)/took.length:1700;show(label+': '+n+' of '+pids.length+'<br>Left: '+left+', about '+dur(left*avg)+(Object.keys(errs).length?'<br>Not read yet: '+Object.keys(errs).length:''));n++;nowRead.add(String(pid));await readDetail(pid,prints[pid]||'');}};
/* A product that a category or list shows and the main listing does not: looked up and read in detail, then added. A list's own figures are never taken as its price. */
const added=[],goneNew=[],odd=[],tried=new Set();
const takeExtra=async()=>{for(const [sku,x] of extra){if(stopped)return;if(tried.has(sku))continue;tried.add(sku);show('A product missing from the main listing: '+esc(sku)+' ('+esc(x.from)+')');
let row=x.row||null,pid=row?row.productId:x.pid;
if(!pid){const L=await ask(country,VARIANTS+'1'+SORT+encodeURIComponent(sku),'en',SHORT);if(L&&L.__status==='stopped')return;const v=Array.isArray(L)&&L.find(y=>y&&y.sku===sku);if(v){row=v;pid=v.productId;}}
if(!pid){odd.push({sku,from:x.from,why:'Taager gives no product number for it'});continue;}
const d=await readDetail(pid,'');if(stopped)return;
if(!d){if(gone.has(String(pid))){goneNew.push(sku);delete errs[pid];}else odd.push({sku,from:x.from,why:'its product page answered '+errs[pid]});continue;}
const v=(Array.isArray(d.variants)?d.variants:[]).find(y=>y&&y.sku===sku);if(!v&&!row){odd.push({sku,from:x.from,why:'its product page does not name it'});continue;}
if(!row)row={productId:pid,variantId:v.variantId||v.id,sku,name:v.name||d.name,type:d.type,thumbnail:v.thumbnail,isPrimary:v.isPrimary,financials:v.financials,stockAvailability:v.stockAvailability,createdAt:d.createdAt||v.createdAt};
main.set(sku,row);b.listing.push(row);nowRead.add(String(pid));added.push({sku,product_id:pid,from:x.from});}};
if(!stopped&&!firstOnly)await takeExtra();
if(!stopped&&!firstOnly){const by=printAll(),pids=Object.keys(by),flag=pid=>by[pid].some(onOffer);
const inLists=new Set();for(const k of Object.keys(sections))if(k==='list:offers'||k==='list:second-in-placement'||(!SECTIONS[k]&&OFFER_RX.test(k)))for(const s of sections[k].skus)if(main.has(s))inLists.add(String(main.get(s).productId));
let need;if(kind==='full')need=pids.filter(p=>!nowRead.has(p)&&(!fresh24(seenRec[p])||(seenRec[p].fp&&seenRec[p].fp!==prints[p])));
else{const must=pids.filter(p=>{const r=seenRec[p];return !nowRead.has(p)&&(!r||r.fp!==prints[p]||flag(p)||inLists.has(p)||/s/.test(r.look)||(!r.sent&&!fresh24(r))||(/b/.test(r.look)&&Date.now()-r.at>3*DAY));}),ms=new Set(must);need=must.concat(pids.filter(p=>!ms.has(p)&&!nowRead.has(p)).sort((x,y)=>seenRec[x].at-seenRec[y].at).slice(0,120));}
const had=pids.length-need.length-nowRead.size;if(kind==='full'&&had>0)head=top+'Read in the last 24 hours, not read again: '+had+'<br>';
await pagesFor(need,'Reading product pages');head=top;
/* 5. categories named only on product pages, and what they hold, until nothing new comes */
for(let r=0;r<6&&!stopped;r++){for(const p of pids)for(const c of (seenRec[p]&&seenRec[p].cats)||[])addCat(mk,c,'',0,'product');const n=Object.keys(catOut).length;await oneRound();await takeExtra();if(Object.keys(catOut).length===n&&![...extra.keys()].some(k=>!tried.has(k)))break;}
/* Pages that failed get one more try at the end. */
const again=Object.keys(errs).filter(p=>!gone.has(p));if(again.length&&!stopped)await pagesFor(again,'Trying again');printAll();
const fix=[];for(const p of Object.keys(prints))if(seenRec[p]&&!seenRec[p].fp){seenRec[p].fp=prints[p];fix.push(['seen',mk+':'+p,seenRec[p]]);}if(fix.length)await put(fix);}
/* 6. the proof: everything any category or list shows is in the listing, and every listed product has a page */
const inCat=new Set();for(const r of Object.values(catOut))for(const x of r.items)inCat.add(x[0]);
const noCat=b.listing.filter(v=>!inCat.has(v.sku)),loose=firstOnly||stopped?[]:noCat.filter(v=>!seenRec[v.productId]&&!gone.has(String(v.productId)));for(const v of loose)odd.push({sku:v.sku,from:'main listing',why:'in no category, and its product page could not be read'});
const cl=Object.values(catOut),catBad=cl.filter(r=>r.state==='failed'),found=Object.keys(cats[mk]||{}).length;
for(const r of catBad)b.errors.push({category:r.id,status:r.stop&&r.stop.status});
if(odd.length)b.errors.push({unexplained:odd.length});
if(!found&&!firstOnly&&!stopped)b.errors.push({categories:'none found'});
b.errors=b.errors.concat(Object.keys(errs).map(p=>({productId:Number(p),status:errs[p]})));
if(stopped)why.unshift('stopped before the end');
if(!found&&!stopped)why.push('no category was found');if(catBad.length)why.push(catBad.length+' categories were not read to their end');if(odd.length)why.push(odd.length+' unexplained products');
b.complete=!firstOnly&&!stopped&&whole&&!why.length;
const pageErr=Object.keys(errs).filter(p=>!gone.has(p)).length;if(pageErr)why.push(pageErr+' product pages were not read');
for(const k of Object.keys(sections)){const s=sections[k];if(s.state==='failed'||s.state==='unsure'||(s.state==='read'&&!s.complete&&SECTIONS[k]&&!firstOnly))why.push('list '+k.replace('list:','').replace('_',' ')+': '+(s.state==='unsure'?'not sure, '+s.seen+' of '+s.last_time+' last time; the old one is kept':(s.stop&&s.stop.reason)||'not read')+(s.stop&&s.stop.status&&s.stop.status!==200?' ('+s.stop.status+')':''));}
/* 7. what goes into the file: every page of a full read, in a quick one what was read now or never sent */
const fields={listing:{},detail:{}};for(const v of b.listing)census(fields.listing,v,'',0);const pidsAll=[...new Set(b.listing.map(v=>String(v.productId)))];
for(const p of pidsAll){const r=seenRec[p];if(!r||!(kind==='full'||nowRead.has(p)||(!r.sent&&fresh24(r))))continue;if(firstOnly)continue;const x=await read('body',mk+':'+p);if(!x||!x.d)continue;b.details[p]=x.d;if(x.a)b.alternatives[p]=x.a;b.detail_at[p]=new Date(r.at).toISOString();census(fields.detail,x.d,'',0);}
b.finished_at=new Date().toISOString();b.counts={listing:b.listing.length,details:Object.keys(b.details).length,main:listed};
b.diff={main_listing:listed,with_categories_and_lists:b.listing.length,added,gone:goneNew,unexplained:odd.slice(0,200),in_no_category:noCat.length};
if(b.complete){await put([['kv',mk+':listed',listed]]);const here3=new Set(pidsAll),out=Object.keys(seenRec).filter(p=>!here3.has(p));await drop('seen',out.map(p=>mk+':'+p));await drop('body',out.map(p=>mk+':'+p));}
const cOut=cl.map(r=>{const c=(cats[mk]||{})[r.id]||r;return {id:r.id,name:c.name||'',parent:c.parent||null,state:r.state,complete:(r.state==='read'&&!firstOnly)||r.state==='missing',pages:r.pages,products:r.items.length,stop:r.stop,read_at:new Date(r.at).toISOString(),skus:r.items.map(x=>x[0])};});
const flags=x=>pidsAll.filter(p=>seenRec[p]&&seenRec[p].look.indexOf(x)>=0).length;
for(const k of Object.keys(sections))delete sections[k].ids;
const row={mk,kind,complete:b.complete,ok:!why.length&&!firstOnly,why,listed,added:added.length,all:b.listing.length,details:pidsAll.filter(p=>seenRec[p]).length,products:pidsAll.length,read_now:readN,cats:found,cats_read:cl.length-catBad.length,sales:flags('s'),second:flags('2'),confirm:flags('c'),bundles:b.listing.filter(v=>v.type==='bundle').length,
lists:Object.fromEntries(Object.keys(sections).map(k=>{const s=sections[k];return [k,s.state==='read'?s.skus.length+(s.complete?'':' (not all)'):s.state==='missing'?'no page':s.state==='unsure'?'not sure':s.state==='empty'?'empty':'not read'];})),odd:odd.length,errors:b.errors.length,ms:Date.now()-T0,at:Date.now()};
b.summary=row;head='';
return {block:b,sections,categories:{found,tree:treeFrom[mk]?'answers':'menus',complete:!!found&&!catBad.length&&!stopped&&!firstOnly,list:cOut},fields,row,sentIds:Object.keys(b.details)};};
/* ---- the result */
const good=r=>r.ok&&!/^not /.test(r.sent||'');
const table=rows=>{const L=[['best_seller','Best sellers'],['featured','Featured'],['list:offers','Offers'],['list:discount-on-quantities','Quantity'],['list:second-in-placement','Second product'],['list:new-arrivals','New arrivals']],cell=(x,c)=>'<td style="border:1px solid #ccc;padding:3px 6px;'+(c||'')+'">'+x+'</td>';
const line=(n,f)=>'<tr><th style="border:1px solid #ccc;padding:3px 6px;text-align:left;font-weight:600">'+n+'</th>'+rows.map(r=>cell(esc(f(r)))).join('')+'</tr>';
return '<table id="ym-result" style="border-collapse:collapse;margin-top:8px;font-size:12px"><tr><th></th>'+rows.map(r=>'<th data-mk="'+r.mk+'" data-ok="'+(good(r)?1:0)+'" style="border:1px solid #ccc;padding:4px 6px;color:#fff;background:'+(good(r)?'#1f6f63':r.kind==='first pages'?'#777':'#c0392b')+'">'+NAME[r.mk]+'<br>'+(good(r)?'Complete':r.ok?'Not stored':r.kind==='first pages'?'First pages only':'Not complete')+'</th>').join('')+'</tr>'
+line('Listed',r=>r.listed)+line('Added from categories and lists',r=>r.added)+line('Product pages',r=>r.details+' of '+r.products+(r.read_now?' ('+r.read_now+' now)':''))+line('Categories',r=>r.cats_read+' read of '+r.cats+' found')+line('Sales',r=>r.sales)+line('Second-product prices',r=>r.second)+line('Call prices',r=>r.confirm)+line('Bundles',r=>r.bundles)
+L.map(x=>line(x[1],r=>r.lists[x[0]]===undefined?'not read':r.lists[x[0]])).join('')+line('Other lists',r=>Object.keys(r.lists).filter(k=>!L.some(x=>x[0]===k)).length)+line('Unexplained products',r=>r.odd)+line('Errors',r=>r.errors)+line('Time',r=>dur(r.ms))+line('Sent',r=>r.sent||'')+'</table>'
+rows.filter(r=>r.why.length&&r.kind!=='first pages').map(r=>'<div style="color:#c0392b;margin-top:4px"><b>'+NAME[r.mk]+':</b> '+r.why.map(esc).join('; ')+'.</div>').join('')
+rows.filter(r=>/^not /.test(r.sent||'')).map(r=>'<div style="color:#c0392b;margin-top:4px"><b>'+NAME[r.mk]+':</b> '+esc(r.sent)+'</div>').join('');};
let master=null;const stamp=()=>new Date().toISOString().slice(0,16).replace(/[:T]/g,'-');
const offerFile=()=>{const name='taager-sync-'+(mode==='test'?'test':master.countries.length===1?master.countries[0].market:'all')+'-'+stamp()+'.json';dl.style.display='inline-block';dl.onclick=async()=>{const parts=['{'+Object.keys(master).filter(k=>k!=='countries').map(k=>JSON.stringify(k)+':'+JSON.stringify(master[k])).join(',')+',"countries":['];master.countries.forEach((c,i)=>parts.push((i?',':'')+JSON.stringify(c)));parts.push(']}');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(parts,{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();a.remove();if(mode!=='test')for(const c of master.countries)await markSent(c.market,Object.keys(c.details));};};
const markSent=async(mk,pids)=>{const rows=[];for(const p of pids){const r=await read('seen',mk+':'+p);if(r&&!r.sent)rows.push(['seen',mk+':'+p,Object.assign({},r,{sent:1})]);}if(rows.length)await put(rows);};
const deliver=async file=>{
if(!admin||admin.closed){openBtn.style.display='inline-block';show('Click Open owner page (your browser blocked or closed the window), sign in there, then wait.');for(let i=0;i<240&&(!admin||admin.closed)&&!stopped;i++)await S(500);}
if(!admin||admin.closed)return {ok:false,text:'not sent: the owner page is closed'};
lastAck=null;
for(let i=0;i<30&&!lastAck&&!quit;i++){show('Sending to the owner page. Keep it open and signed in, with Live link on.');try{admin.postMessage({type:'ym-taager-sync',file},HOME);}catch(e){}for(let j=0;j<60&&!lastAck&&!quit;j++)await S(500);}
if(!lastAck)return {ok:false,text:'not sent: the owner page did not answer (signed in? Live link on?)'};
return lastAck.ok?{ok:true,text:'yes',said:String(lastAck.message||'').slice(0,300)}:{ok:false,text:'not stored: '+String(lastAck.error||'unknown error').slice(0,600)};};
/* ---- the short mode: the main list to its last page, nothing else. What it did not reach keeps its older count. */
/* The hot list: each product's own page, and its row of the main list when that was not just read. A page Taager no longer has is written down. */
const readHot=async(mk,hot,b)=>{const by=new Map(b.stock.map(x=>[x.sku,x])),lost=[];let n=0;
for(const h of hot){if(stopped)break;show('Hot list: '+(++n)+' of '+hot.length);
const d=await ask(MK[mk],'/api/products/'+h.product_id+'/merchant-info','ar',SHORT);
if(!d||d.__status){const st=d&&d.__status;if(st==='stopped')break;b.errors.push({productId:h.product_id,status:st||'empty'});lost.push(h.sku+(st===404||st===410?' (Taager no longer has it)':' ('+(st||'empty')+')'));await S(300);continue;}
let row=by.get(h.sku);if(!row){const L=await ask(MK[mk],VARIANTS+'1'+SORT+encodeURIComponent(h.sku),'en',SHORT),v=(Array.isArray(L)&&L.find(y=>y&&y.sku===h.sku&&y.financials))||(Array.isArray(d.variants)?d.variants:[]).find(y=>y&&y.sku===h.sku&&y.financials);if(v){row={sku:h.sku,stock:v.stockAvailability||null,financials:v.financials};by.set(h.sku,row);b.stock.push(row);}}
if(row){row.detail=d;row.pages=1;}else lost.push(h.sku+' (not in its list)');await S(300+Math.random()*300);}
return lost;};
const runStock=async(mk,idx)=>{const country=MK[mk],T0=Date.now(),b={market:mk,country,started_at:new Date().toISOString(),stock:[],errors:[]},got=new Set();let ended=false,skips=0;
const job2=due.find(x=>x.mk===mk),hot=(job2&&job2.hot)||[],only=!!job2&&job2.what==='hot';
head=(only?'Hot list ':'Prices and stock ')+(idx+1)+' of '+list.length+': <b>'+NAME[mk]+'</b><br>';if(only)ended=true;
for(let page=1;page<=1000&&!stopped&&!only;page++){const L=await ask(country,VARIANTS+page+SORT,'en');
if(!Array.isArray(L)){const st=L&&L.__status;if(st==='stopped')break;if(st===400&&page>1){ended=true;break;}b.errors.push({page,status:st||'not a list'});if((st==='network'||st>=500)&&skips<3){skips++;continue;}break;}
if(!L.length){ended=true;break;}
for(const v of L)if(v&&v.sku&&v.financials&&!got.has(v.sku)){got.add(v.sku);b.stock.push({sku:v.sku,stock:v.stockAvailability||null,financials:v.financials});}
show(got.size+' products (page '+page+')');await S(300);}
const broken=b.errors.length,lost=hot.length&&!stopped?await readHot(mk,hot,b):[];
head='';b.finished_at=new Date().toISOString();
return {b,row:{mk,n:b.stock.length,hot:hot.length-lost.length,only,ok:ended&&!broken&&!lost.length,why:stopped?'stopped':lost.length?'not read: '+lost.slice(0,5).join(', '):broken?'page '+b.errors[0].page+' was not read ('+b.errors[0].status+')':'',ms:Date.now()-T0,sent:''}};};
const stockRound=async()=>{
const out=[],files=[],began=Date.now();
for(let i=0;i<list.length&&!stopped;i++){const r=await runStock(list[i],i);out.push(r.row);if(!r.b.stock.length)continue;
const file={source:'taager-stock',version:VERSION,created_at:new Date().toISOString(),mode:'stock',countries:[r.b]};files.push(r.b);
if(ansL){const d=await deliver(file);r.row.sent=d.ok?(d.said||'yes'):d.text;if(!d.ok)r.row.ok=false;}else r.row.sent='in the file';}
if(!ansL&&files.length){const all=JSON.stringify({source:'taager-stock',version:VERSION,created_at:new Date().toISOString(),mode:'stock',countries:files});dl.style.display='inline-block';dl.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([all],{type:'application/json'}));a.download='taager-stock-'+new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')+'.json';document.body.appendChild(a);a.click();a.remove();};}
const good2=!stopped&&out.length===list.length&&out.every(r=>r.ok);
show('<b id="ym-state" style="color:'+(good2?'#1f6f63':'#c0392b')+'">'+(stopped?'Stopped. ':'Finished in '+dur(Date.now()-began)+'. ')+(good2?'Prices and stock are read.':'Not every list was read to its end; what was read counts.')+'</b><div id="ym-stock">'+out.map(r=>'<div data-mk="'+r.mk+'" data-ok="'+(r.ok?1:0)+'" style="margin-top:4px;color:'+(r.ok?'#111':'#c0392b')+'"><b>'+NAME[r.mk]+':</b> '+r.n+' products'+(r.hot?', '+(r.only?'':r.hot+' of them ')+'with the exact number of pieces':'')+(r.why?', '+esc(r.why):'')+'. '+esc(r.sent)+'</div>').join('')+'</div>'+(ansL?'':'<div style="margin-top:6px">Press Download file, then upload it on the owner page.</div>')+''+(plan?'':'<div style="margin-top:6px;font-size:12px">This is not a full sync: run quick or full once a day as before.</div>'));
return good2;};
while(mode==='stock'){
const began=Date.now();await stockRound();
if(stopped||!every)break;
const nextAt=began+every*3600000;txt.insertAdjacentHTML('beforeend','<br>Next run at '+new Date(Math.max(nextAt,Date.now()+60000)).toLocaleTimeString()+'. Keep this tab open.');
do{await S(15000);}while(!stopped&&Date.now()<nextAt);
if(stopped)break;}
let rows=[];
const wholeRound=async()=>{
master={source:'taager-merchant-sync',version:VERSION,created_at:new Date().toISOString(),mode,countries:[],sections:{},categories:{},places:{},pages:{},fields:{}};rows=[];const said=[],unsent=[];
for(let i=0;i<list.length&&!stopped;i++){const mk=list[i],was=job&&job.done&&job.done[mk];
if(was&&ansL){rows.push(Object.assign({},was,{sent:'yes, '+new Date(was.at).toLocaleTimeString()}));continue;}
const r=await runCountry(mk,i,mode==='quick'?'quick':'full',mode==='test'&&i>0);rows.push(r.row);
const file={source:master.source,version:VERSION,created_at:new Date().toISOString(),mode,countries:[r.block],sections:{[mk]:r.sections},categories:{[mk]:r.categories},places:{[mk]:Object.values(places[mk]||{})},fields:{[mk]:r.fields}};
const pk=mk+':pages',lastP=await read('kv',pk)||0;if(!stopped&&mode!=='test'&&Date.now()-lastP>20*3600000){head='Information pages for <b>'+NAME[mk]+'</b><br>';const pg=await readPages(mk);head='';if(!stopped&&pg.some(x=>!x.error)){file.pages={[mk]:pg};await put([['kv',pk,Date.now()]]);}}
file.places={[mk]:Object.values(places[mk]||{})};
master.countries.push(r.block);for(const k of ['sections','categories','places','pages','fields'])if(file[k])Object.assign(master[k],file[k]);
offerFile();
if(ansL&&r.block.listing.length){const d=await deliver(file);r.row.sent=d.ok?'yes':d.text;if(d.ok){await markSent(mk,r.sentIds);said.push(d.said);}else unsent.push([r,file]);}else r.row.sent=mode==='test'?'file only':'in the file';
if(job&&!stopped&&(r.row.sent==='yes'||!ansL)){job.done[mk]=r.row;job.at=Date.now();saveJob(job);}}
for(const [r,file] of unsent){if(quit||(stopped&&(!admin||admin.closed)))break;const d=await deliver(file);r.row.sent=d.ok?'yes':d.text;if(d.ok){await markSent(r.row.mk,r.sentIds);said.push(d.said);if(job&&!stopped){job.done[r.row.mk]=r.row;saveJob(job);}}}
if(job&&!stopped&&list.every(c=>job.done[c])){saveJob(null);job=null;}
master.result=rows;head='';closeFrame('read');box.style.maxWidth='96vw';
const all=!stopped&&rows.length===list.length&&rows.every(good);
show('<b id="ym-state" style="color:'+(all||mode==='test'?'#1f6f63':'#c0392b')+'">'+(stopped?'Stopped. ':'Finished. ')+(mode==='test'?'Test: press Download file and send it to Claude.':all?'Everything is complete.':'Not everything is complete: see the red columns.')+'</b>'+(stopped&&mode==='full'?' Click Taager Sync again: it continues where it stopped.':'')+(renewals?'<br>Taager login renewed '+renewals+' times.':'')+table(rows)+(said.length?'<div style="margin-top:6px;font-size:12px">Stored by the owner page: '+said.map(esc).join(' | ')+'</div>':ansL?'':'<div style="margin-top:6px">Press Download file'+(mode==='test'?'.':', then upload it on the owner page.')+'</div>'));
return all;};
if(mode&&mode!=='stock')do{
stopped=false;await wholeRound();
if(stopped||!every)break;
const nextAt=Date.now()+every*3600000,tbl=txt.innerHTML;txt.insertAdjacentHTML('beforeend','<br>Automatic mode: next run at '+new Date(nextAt).toLocaleTimeString()+'. Keep this tab open.');
while(!stopped&&Date.now()<nextAt)await S(30000);
}while(!stopped);
/* ---- what the owner page asked for: the quickest first. Repeated only while the rhythm says so, and asked again every time: a rhythm changed meanwhile counts at once. */
const askedAt=()=>new Date().toLocaleTimeString();
while(plan&&!stopped){const began=Date.now(),parts=[];let fine=true;
for(const kind of ['stock','quick','full']){const part=due.filter(x=>kind==='stock'?x.what==='hot'||x.what==='stock':x.what===kind);if(!part.length||stopped)continue;
list=part.map(x=>x.mk);mode=kind;job=null;if(kind==='full'){job={list,at:Date.now(),done:{}};saveJob(job);}
const ok=await(kind==='stock'?stockRound():wholeRound());fine=fine&&ok;const d=document.createElement('div');d.innerHTML=txt.innerHTML;d.querySelectorAll('#ym-state').forEach(x=>x.removeAttribute('id'));parts.push(d.innerHTML.slice(d.innerHTML.indexOf('<br>')+4));}
const said='<b id="ym-state" style="color:'+(fine&&!stopped?'#1f6f63':'#c0392b')+'">'+(stopped?'Stopped.':fine?'Done: everything that was due is read.':'Done, but not everything was read: see below.')+'</b><div style="margin-top:6px">'+parts.join('<hr>')+'</div>';show(said);
const rep=plan.stores.map(x=>x.repeat).filter(Boolean);if(stopped||!rep.length)break;
let nextAt=began+Math.min(...rep)*60000;
for(;;){show(said+'<div id="ym-next" style="margin-top:6px">Next look at '+new Date(nextAt).toLocaleTimeString()+'. Keep this tab and the owner page open.</div>');
do{await S(15000);}while(!stopped&&Date.now()<nextAt);if(stopped)break;
const p2=await askPlan(()=>stopped);if(stopped)break;
if(!p2||p2.error){nextAt=Date.now()+5*60000;continue;}
plan=p2;due=await dueOf(plan);if(due.length)break;
if(!plan.stores.some(x=>x.repeat)){show(said+'<div id="ym-next" style="margin-top:6px">The rhythm no longer asks to repeat. Looked at '+askedAt()+'.</div>');plan=null;break;}
nextAt=Math.max(Date.now()+60000,Math.min(Date.now()+60*60000,...plan.stores.filter(x=>x.next).map(x=>x.next)));}}
restore();
stop.textContent='Close';stop.style.background='#1f6f63';stop.onclick=()=>box.remove();
window.__ymSync=0;
})();