(async()=>{
if(window.__ymSync){alert('Yawmiyati sync is already running in this tab.');return;}
window.__ymSync=1;
const VERSION=8;
const ADMIN='https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev/admin#taager-link';
const S=ms=>new Promise(r=>setTimeout(r,ms));
const MK={sa:'SAU',ae:'ARE',om:'OMN',eg:'EGY',iq:'IRQ'};
const here=(location.pathname.split('/')[1]||'').toLowerCase();
if(!MK[here]){alert('Open a Taager page first (for example taager.com/sa/...).');window.__ymSync=0;return;}
const API='https://merchant.api.taager.com';
const LIST='/'+here+'/explore/products';
let H=null;
const grab=h=>{try{h=h||{};const ks=Object.keys(h);const au=ks.find(k=>/^authorization$/i.test(k));const ti=ks.find(k=>/^taagerid$/i.test(k));if(au&&ti&&/^Bearer /.test(h[au])){H=Object.assign({},h,{done:1});}}catch(e){}};
const SKIP=/auth|token|login|logout|otp|password|wallet|payout|withdraw|payment|bank|transaction|kyc|profile|account|user|phone|email|notification|order/i;
const redact=t=>String(t).replace(/eyJ[A-Za-z0-9_.-]{10,}/g,'[code]').replace(/([?&][^=&"\s]*(?:token|auth|session|secret|key|code)[^=&"\s]*=)[^&"\s#]*/gi,'$1[code]').replace(/[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,'[email]').replace(/\+?[0-9][0-9 ]{8,}[0-9]/g,'[number]');
const hookWin=w=>{try{if(!w||w.__ymHooked)return;const P=w.XMLHttpRequest&&w.XMLHttpRequest.prototype;if(!P)return;w.__ymHooked=1;w.__ymApi=w.__ymApi||[];const op=P.open,sr=P.setRequestHeader,sd=P.send;P.open=function(m,u){try{this.__u=String(u||'');}catch(e){}return op.apply(this,arguments);};P.setRequestHeader=function(k,v){try{(this.__hh=this.__hh||{})[k]=v;}catch(e){}return sr.apply(this,arguments);};P.send=function(){grab(this.__hh);try{const x=this;if(w.__ymRec&&/merchant\.api\.taager\.com/.test(x.__u)&&!SKIP.test(x.__u.split('?')[0])){x.addEventListener('load',()=>{try{const t=x.responseText||'';if(t.length<300000&&w.__ymApi.length<40){w.__ymApi.push({url:x.__u.replace(/^https:\/\/merchant\.api\.taager\.com/,''),status:x.status,json:JSON.parse(redact(t))});}}catch(e){}});}}catch(e){}return sd.apply(this,arguments);};}catch(e){}};
const oo=XMLHttpRequest.prototype.setRequestHeader,os=XMLHttpRequest.prototype.send,oop=XMLHttpRequest.prototype.open;
hookWin(window);
let frame=null;
const restore=()=>{XMLHttpRequest.prototype.setRequestHeader=oo;XMLHttpRequest.prototype.send=os;XMLHttpRequest.prototype.open=oop;try{window.__ymHooked=0;}catch(e){}if(frame){frame.remove();frame=null;}};
const loadFrame=async(path,rec,maxMs)=>{if(frame){frame.remove();frame=null;}frame=document.createElement('iframe');frame.setAttribute('aria-hidden','true');frame.style.cssText='position:fixed;left:-4000px;top:0;width:1280px;height:1000px;opacity:0;pointer-events:none;border:0';document.body.appendChild(frame);try{frame.contentWindow.__ymOld=1;}catch(e){}frame.src=path;const t0=Date.now();let w=null,t1=0;while(Date.now()-t0<maxMs){try{const cw=frame.contentWindow;if(cw&&cw.location.protocol==='https:'&&cw.location.origin===location.origin&&(!cw.__ymOld||Date.now()-t0>8000)){if(rec&&!cw.__ymRec){cw.__ymRec=1;cw.__ymApi=cw.__ymApi||[];}hookWin(cw);if(!w){w=cw;t1=Date.now();}}}catch(e){if(w)break;}if(w&&!rec&&H)break;if(w&&rec&&Date.now()-t1>1500)break;await S(15);}return w;};
const box=document.createElement('div');
box.style.cssText='position:fixed;z-index:2147483647;top:12px;left:12px;background:#fff;color:#111;border:3px solid #2e3071;border-radius:12px;padding:12px 14px;font:14px system-ui;box-shadow:0 6px 24px rgba(0,0,0,.25);max-width:400px';
const txt=document.createElement('div');const stop=document.createElement('button');const dl=document.createElement('button');
const btn='margin-top:8px;margin-right:6px;padding:6px 14px;border-radius:8px;border:0;color:#fff;cursor:pointer;';
stop.textContent='Stop';stop.style.cssText=btn+'background:#c0392b';
dl.textContent='Download';dl.style.cssText=btn+'background:#2e3071;display:none';
let stopped=false;stop.onclick=()=>{stopped=true;stop.textContent='Stopping...';};
box.append(txt,stop,dl);document.body.appendChild(box);
let head='';
const show=h=>{txt.innerHTML='<b>Yawmiyati Taager sync v'+VERSION+'</b><br>'+head+h;};
const ansC=prompt('Which countries? Type all, or codes like sa,ae (this page is '+here+').','all');
if(ansC===null){box.remove();restore();window.__ymSync=0;return;}
const list=(/^\s*all\s*$/i.test(ansC)?Object.keys(MK):ansC.toLowerCase().split(/[\s,]+/).filter(c=>MK[c]));
if(!list.length){alert('No valid country codes.');box.remove();restore();window.__ymSync=0;return;}
const ansM=prompt('Mode: type full (read every product in detail, slow) or quick (all prices and stock, details only for new or changed products).','quick');
if(ansM===null){box.remove();restore();window.__ymSync=0;return;}
const quick=!/^\s*full\s*$/i.test(ansM);
const ansA=prompt('Repeat automatically every how many hours while this tab stays open? 0 = run once.','0');
if(ansA===null){box.remove();restore();window.__ymSync=0;return;}
const every=Math.max(0,Math.min(48,parseFloat(ansA)||0));
const ansL=confirm('Send results straight to the Yawmiyati owner page? OK = yes (a window opens; sign in there once and leave it open). Cancel = download a file instead.');
let admin=null;
const openBtn=document.createElement('button');openBtn.textContent='Open owner page';openBtn.style.cssText=btn+'background:#1f6f63;display:none';box.append(openBtn);
openBtn.onclick=()=>{admin=window.open(ADMIN,'ym-admin');if(admin)openBtn.style.display='none';};
if(ansL){admin=window.open(ADMIN,'ym-admin');if(!admin)openBtn.style.display='inline-block';}
let lastAck=null;
window.addEventListener('message',e=>{try{if(admin&&e.source===admin&&e.data&&e.data.type==='ym-taager-ack'){lastAck=e.data;}}catch(x){}});
const onList=location.pathname.indexOf(LIST)===0;
show('Getting ready...'+(onList?'':'<br>Tip: this works best from taager.com'+LIST+' (Taager\u2019s products page).'));
for(let i=0;i<4&&!H;i++){await S(500);}
if(!H){try{const y=window.scrollY;window.scrollTo(0,document.body.scrollHeight);await S(800);window.scrollTo(0,y);window.dispatchEvent(new Event('focus'));}catch(e){}for(let i=0;i<6&&!H;i++){await S(500);}}
if(!H){show('Getting ready (opening Taager\u2019s products page in the background)...');await loadFrame(LIST,false,20000);for(let i=0;i<20&&!H;i++){await S(500);}}
if(!H){show('Getting ready... Taager has not answered yet. Click any product or scroll this page once (this box stays).'+(onList?'':'<br>Or open taager.com'+LIST+' and click Taager Sync again.'));for(let i=0;i<120&&!H;i++){await S(500);}}
if(!H){show('Could not get ready. Open taager.com'+LIST+', reload it, and click Taager Sync again.');restore();window.__ymSync=0;return;}
const hdr=(country,lang)=>{const h={'Accept':'application/json','Accept-Language':lang,'country':country,'platform':'web'};for(const k of Object.keys(H)){if(k==='done')continue;if(/^(authorization|taagerid|version|ui-session-key)$/i.test(k))h[k]=H[k];}return h;};
const get=async(country,path,lang)=>{for(let t=0;t<4;t++){try{const r=await fetch(API+path,{headers:hdr(country,lang||'ar')});if(r.status===429){await S(5000*(t+1));continue;}if(r.status===401){return {__status:401};}if(!r.ok)return {__status:r.status};return await r.json();}catch(e){await S(2000);}}return {__status:'network'};};
const fp=v=>JSON.stringify([v&&v.financials,v&&v.lockInfo,v&&v.isPrimary]);
const cacheKey=mk=>'ym_taager_fp_'+mk;
const readCache=mk=>{try{return JSON.parse(localStorage.getItem(cacheKey(mk))||'{}');}catch(e){return {};}};
const writeCache=(mk,c)=>{try{localStorage.setItem(cacheKey(mk),JSON.stringify(c));}catch(e){}};
/* v8 (27 Dec 2026): what the last detail said about a product and when it was read, in minutes: s = a sale was on, b = a bundle. The listing does not show a sale or the pieces of a bundle, so a quick run looks at these again: running sales every time, bundles every 3 days, and the 120 details read longest ago. */
const lookKey=mk=>'ym_taager_look_'+mk;
const readLook=mk=>{try{const o=JSON.parse(localStorage.getItem(lookKey(mk))||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{};}catch(e){return {};}};
const writeLook=(mk,o)=>{try{localStorage.setItem(lookKey(mk),JSON.stringify(o));}catch(e){try{localStorage.removeItem(lookKey(mk));}catch(x){}}};
const lookOf=d=>{let t='';try{t=JSON.stringify(d);}catch(e){}return [Math.floor(Date.now()/60000),/"type":"sale"/.test(t)?'s':/"bundleItems":\[\{/.test(t)?'b':''];};
const readDetail=async(country,pid,out,look)=>{
const d=await get(country,'/api/products/'+pid+'/merchant-info','ar');
if(d&&d.__status){out.errors.push({productId:pid,status:d.__status});return false;}
out.details[pid]=d;look[pid]=lookOf(d);
const a=await get(country,'/api/products/'+pid+'/merchant-info/alternatives','en');
if(!(a&&a.__status))out.alternatives[pid]=a;
await S(400+Math.random()*400);return true;};
const runCountry=async(mk,idx)=>{
const country=MK[mk];
const prev=readCache(mk),look=readLook(mk);
const firstQuick=quick&&!Object.keys(prev).length;
const out={market:mk,country,mode:quick&&!firstQuick?'quick':'full',started_at:new Date().toISOString(),listing:[],details:{},alternatives:{},errors:[]};
const next={};
let page=1,seen=0,det=0,skipped=0;
head='Country '+(idx+1)+' of '+list.length+': <b>'+country+'</b> ('+out.mode+')<br>';
while(!stopped){
/* v7 (14 Dec 2026): a list page that fails on a network error or a server error is tried 3 more times, waiting 10, 30 then 60 seconds; if it still fails it is recorded and skipped, and the read goes on (the read stays marked partial). */
const lp='/api/products/variants?pageSize=50&page='+page+'&sortBy=introducedAt&sortOrder=descending&query=';
let L=await get(country,lp,'en');
const transient=x=>x&&(x.__status==='network'||(typeof x.__status==='number'&&x.__status>=500));
for(let r=0;r<3&&!stopped&&!Array.isArray(L)&&transient(L);r++){const w=[10,30,60][r];show('Products listed: '+seen+'<br>Page '+page+' did not answer. Trying again in '+w+' seconds (try '+(r+2)+' of 4)...');await S(w*1000);L=await get(country,lp,'en');}
if(!Array.isArray(L)){if(L&&L.__status===400&&page>1)break;out.errors.push({page,status:L&&L.__status});if(transient(L)&&skipped<3){skipped++;page++;continue;}break;}
if(!L.length)break;
for(const v of L){
if(stopped)break;
seen++;out.listing.push(v);
const sku=v.sku;const f=fp(v);if(sku)next[sku]=f;
const need=out.mode==='full'||!sku||prev[sku]!==f;
const pid=v.productId;
if(need&&pid&&!out.details[pid]){
if(await readDetail(country,pid,out,look))det++;
}
}
show('Products listed: '+seen+'<br>Read in detail: '+det+'<br>Page: '+page+(out.errors.length?'<br>Errors: '+out.errors.length:''));
page++;await S(500);
}
if(out.mode==='quick'&&!stopped){
const now=Math.floor(Date.now()/60000),ids=[...new Set(out.listing.map(v=>v&&v.productId).filter(x=>x&&!out.details[x]))],at=x=>Array.isArray(look[x])?look[x][0]||0:0,is=(x,c)=>Array.isArray(look[x])&&look[x][1]===c;
const again=ids.filter(x=>is(x,'s')||(is(x,'b')&&now-at(x)>4320)),rest=ids.filter(x=>again.indexOf(x)<0).sort((x,y)=>at(x)-at(y)).slice(0,120);
let n=0;for(const pid of again.concat(rest)){if(stopped)break;show('Products listed: '+seen+'<br>Looking again at sales and bundles: '+(++n)+' of '+(again.length+rest.length));if(await readDetail(country,pid,out,look))det++;}
const had=new Set(out.listing.map(v=>String(v&&v.productId)));if(!out.errors.some(e=>e.page))for(const k of Object.keys(look))if(!had.has(k))delete look[k];}
writeLook(mk,look);
out.finished_at=new Date().toISOString();
out.complete=!stopped&&!out.errors.some(e=>e.page);
if(out.complete){for(const k of Object.keys(prev))if(!(k in next))delete prev[k];for(const s of Object.keys(next)){const pid=(out.listing.find(x=>x.sku===s)||{}).productId;if(out.mode==='full'||out.details[pid])prev[s]=next[s];}writeCache(mk,prev);}
out.counts={listing:out.listing.length,details:Object.keys(out.details).length};
return out;
};
const INFO=['info','loyalty'];
const INFO_RX=/(info|loyalty|help|faq|polic|shipping|delivery|learn|guide|terms|vip|program|reward|rule|fee|tier)/i;
const readPages=async mk=>{const out=[];const queue=INFO.map(p=>'/'+mk+'/'+p);const done=new Set();
for(let n=0;n<queue.length&&n<10&&!stopped;n++){const path=queue[n];if(done.has(path))continue;done.add(path);
show('Reading Taager information pages: <b>'+path+'</b>');
let w=await loadFrame(path,true,25000);if(!w){show('Retrying <b>'+path+'</b>...');await S(3000);w=await loadFrame(path,true,45000);}if(!w){out.push({path,error:'could not open'});continue;}
let last=-1,same=0,text='';for(let i=0;i<50&&same<6;i++){await S(500);try{text=(w.document.body&&w.document.body.innerText)||'';}catch(e){text='';}if(text.length===last&&text.length>0)same++;else{same=0;last=text.length;}}
let title='',links=[];try{title=w.document.title||'';const as=w.document.querySelectorAll('a[href]');for(const a of as){const u=new URL(a.getAttribute('href'),w.location.href);if(u.origin===location.origin&&u.pathname.indexOf('/'+mk+'/')===0&&INFO_RX.test(u.pathname)&&!SKIP.test(u.pathname)&&!/products/.test(u.pathname))links.push(u.pathname);}}catch(e){}
links=[...new Set(links)];for(const l of links)if(!done.has(l)&&queue.indexOf(l)<0)queue.push(l);
meet(mk,w);let fin='';try{fin=w.location.pathname;}catch(e){}out.push({path,final_path:fin,title,read_at:new Date().toISOString(),text:redact(text).slice(0,60000),links,api:(w.__ymApi||[]).slice(0,40)});}
return out;};
/* v6 (5 Dec 2026): Taager's best-seller and featured lists per country, in order, as a demand signal for choosing products. SKUs come from Taager's own API answers inside the page, or from its product links mapped through the listing.
v8 (27 Dec 2026): every other list, banner, offers or campaign page met on the way is written down by name and address only. An address is cut before its ? and #, and one with a word of SKIP or a long code in it is never kept, so no login token can be. Product lists among them are read like the two known ones; one that no longer exists sends the page elsewhere and is left out. */
const SECTIONS={best_seller:'best-seller',featured:'featured'};
const OFFER_RX=/(offer|deal|sale|discount|campaign|promo|clearance|season|ramadan|eid|friday|flash|coupon|event|collection)/i;
const cleanPath=(raw,mk)=>{try{const u=new URL(String(raw),location.origin);if(!/(^|\.)taager\.com$/.test(u.hostname)||u.protocol!=='https:')return '';const p=decodeURIComponent(u.pathname).replace(/\/+$/,'');if(p.length>200||p.indexOf('/'+mk+'/')!==0||SKIP.test(p)||!/^\/[A-Za-z0-9\u0600-\u06FF\/_.~-]+$/.test(p)||/[A-Za-z0-9_-]{32,}/.test(p)||/\/products?\/[0-9]+/.test(p))return '';return p;}catch(e){return '';}};
const places={};
const note=(mk,raw,name,img)=>{const path=cleanPath(raw,mk);if(!path||path==='/'+mk+'/explore/products')return;const m=places[mk]=places[mk]||{};if(!m[path]&&Object.keys(m).length>=150)return;const list=/\/explore\/products\/[^\/]+$/.test(path);const kind=OFFER_RX.test(path)?'offers':list?'list':img?'banner':'page';const nm=redact(String(name||'').replace(/\s+/g,' ').trim()).slice(0,80);const o=m[path];if(!o)m[path]={path,kind,name:nm};else{if(!o.name)o.name=nm;if(o.kind==='page'&&kind==='banner')o.kind=kind;}};
const meet=(mk,w)=>{try{for(const a of w.document.querySelectorAll('a[href]')){const i=a.querySelector('img');note(mk,a.getAttribute('href'),a.textContent&&a.textContent.trim()||a.getAttribute('aria-label')||(i&&i.getAttribute('alt'))||'',!!i);}}catch(e){}
try{const walk=(o,d)=>{if(!o||typeof o!=='object'||d>8)return;if(Array.isArray(o)){for(const x of o)walk(x,d+1);return;}const nm=[o.title,o.name,o.label].find(x=>typeof x==='string')||'';for(const k in o){const v=o[k];if(typeof v==='string'){if(v.length<400&&/^(https:\/\/([a-z0-9-]+\.)*taager\.com)?\/[A-Za-z]/.test(v)&&/(url|link|href|path|route|target|cta|action)/i.test(k)&&!/\.(jpe?g|png|webp|gif|svg|mp4|pdf|js|css)$/i.test(v.split('?')[0]))note(mk,/^(https:|\/[a-z]{2}\/)/.test(v)?v:'/'+mk+v,nm,true);}else walk(v,d+1);}};for(const a of (w.__ymApi||[]))walk(a.json,0);}catch(e){}};
const readList=async(mk,path,byId,must)=>{
show('Reading Taager list: <b>'+path+'</b>');
let w=await loadFrame(path,true,25000);if(!w&&must){await S(3000);w=await loadFrame(path,true,45000);}if(!w)return {path,error:'could not open',skus:[]};
for(let i=0;i<14&&!stopped;i++){await S(700);try{w.scrollTo(0,w.document.body.scrollHeight);}catch(e){}}
meet(mk,w);
let at=path;try{at=decodeURIComponent(w.location.pathname).replace(/\/+$/,'');}catch(e){}
if(at!==path)return {path,error:'not there',skus:[]};
const skus=[],seen=new Set(),add=x=>{if(typeof x==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x)&&!seen.has(x)){seen.add(x);skus.push(x);}};
const walk=o=>{if(Array.isArray(o))o.forEach(walk);else if(o&&typeof o==='object'){if(o.sku)add(o.sku);for(const k in o)if(k!=='sku'&&typeof o[k]==='object')walk(o[k]);}};
for(const a of (w.__ymApi||[]))if(!/market-closure|analytics|engagement/.test(a.url||''))walk(a.json);
if(!skus.length){try{for(const a of w.document.querySelectorAll('a[href*="/products/"]')){const m=/\/products\/(\d+)/.exec(a.getAttribute('href')||'');if(m&&byId[m[1]])add(byId[m[1]]);}}catch(e){}}
return {path,read_at:new Date().toISOString(),skus:skus.slice(0,1000)};};
const slug=p=>(p.split('/').pop()||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
const readSections=async(mk,block)=>{const out={},byId={},idOf={};for(const v of block.listing||[])if(v&&v.productId&&v.sku){idOf[v.sku]=v.productId;if(!byId[v.productId])byId[v.productId]=v.sku;}
for(const p of ['/'+mk,'/'+mk+'/explore/products']){if(stopped)return out;show('Looking for offers pages and lists on <b>'+p+'</b>');const w=await loadFrame(p,true,20000);if(w){for(let i=0;i<8&&!stopped;i++){await S(700);try{w.scrollTo(0,w.document.body.scrollHeight);}catch(e){}}meet(mk,w);}}
for(const key of Object.keys(SECTIONS)){if(stopped)break;out[key]=await readList(mk,'/'+mk+'/explore/products/'+SECTIONS[key],byId,true);}
const known=new Set(Object.values(SECTIONS).map(x=>'/'+mk+'/explore/products/'+x)),done=new Set();
for(let n=0;n<8&&!stopped;n++){const all=Object.values(places[mk]||{}).filter(x=>!known.has(x.path)&&!done.has(x.path)&&(x.kind==='list'||x.kind==='offers'));const next=all.find(x=>x.kind==='offers')||all[0];if(!next)break;done.add(next.path);
const got=await readList(mk,next.path,byId,false);next.products=got.skus.length;
if(got.skus.length){let k='list:'+(slug(next.path)||'x'+n);if(out[k])k=k.slice(0,60)+'-'+n;out[k]=got;}}
/* A product met in an offers list may have a sale that its listing does not show: its detail is read now. */
const look=readLook(mk),miss=[...new Set(Object.keys(out).filter(k=>k.indexOf('list:')===0&&OFFER_RX.test(k)).flatMap(k=>out[k].skus).map(x=>idOf[x]).filter(x=>x&&!block.details[x]))].slice(0,100);let n=0;
for(const pid of miss){if(stopped)break;show('Looking at products in Taager offers: '+(++n)+' of '+miss.length);await readDetail(block.country,pid,block,look);}
writeLook(mk,look);block.counts.details=Object.keys(block.details).length;
return out;};
let lastPagesAt=0;
const deliver=async file=>{
const name='taager-sync-'+(file.countries.length===1?file.countries[0].market:'all')+'-'+new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')+'.json';
dl.style.display='inline-block';dl.textContent='Download file';
dl.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(file)],{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();a.remove();};
if(ansL&&(!admin||admin.closed)){openBtn.style.display='inline-block';show('Click Open owner page (your browser blocked the window), sign in there, then wait.');for(let i=0;i<240&&(!admin||admin.closed)&&!stopped;i++)await S(500);}
if(!admin||admin.closed)return 'Click Download, then upload the file on the owner page.';
lastAck=null;
for(let i=0;i<20&&!lastAck;i++){try{admin.postMessage({type:'ym-taager-sync',file},'https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev');}catch(e){}for(let j=0;j<30&&!lastAck;j++)await S(500);}
if(!lastAck)return 'The owner page did not answer (is it signed in, with Live link on?). Click Download to keep the data.';
if(!lastAck.ok)return 'The owner page could not import: '+String(lastAck.error||'unknown error').slice(0,200)+'. Click Download to keep the data.';
return 'Imported into Yawmiyati: '+String(lastAck.message||'').slice(0,300);
};
do{
const file={source:'taager-merchant-sync',version:VERSION,created_at:new Date().toISOString(),countries:[]};
for(let i=0;i<list.length&&!stopped;i++){file.countries.push(await runCountry(list[i],i));}
file.sections={};for(const c of file.countries){if(stopped)break;head='Taager lists for <b>'+MK[c.market]+'</b><br>';file.sections[c.market]=await readSections(c.market,c);}try{if(frame)await loadFrame(LIST,false,8000);}catch(e){}
if(!stopped&&Date.now()-lastPagesAt>20*3600000){file.pages={};for(const mk of list){if(stopped)break;head='Information pages for <b>'+MK[mk]+'</b><br>';file.pages[mk]=await readPages(mk);}lastPagesAt=Date.now();try{if(frame)await loadFrame(LIST,false,8000);}catch(e){}}
file.places={};for(const mk of list)file.places[mk]=Object.values(places[mk]||{});
head='';
const msg=await deliver(file);
const tot=file.countries.reduce((s,c)=>s+c.counts.listing,0);
const pg=file.pages?Object.values(file.pages).reduce((s,a)=>s+a.filter(x=>!x.error).length,0):0;
const pgTxt=file.pages?'<br>Information pages read: '+pg+' (shipping, loyalty and others; kept in the file).':'';
const secTxt=file.sections?'<br>Taager lists: '+Object.entries(file.sections).map(([mk,v])=>mk+' best sellers '+((v.best_seller&&v.best_seller.skus.length)||0)+', featured '+((v.featured&&v.featured.skus.length)||0)+', other lists '+Object.keys(v).filter(k=>k.indexOf('list:')===0).length+', pages noted '+((file.places[mk]||[]).length)).join(' · '):'';
if(stopped||!every){show((stopped?'Stopped. ':'Finished. ')+tot+' products listed in '+file.countries.length+' countries.'+pgTxt+secTxt+'<br>'+msg);break;}
const nextAt=Date.now()+every*3600000;
while(!stopped&&Date.now()<nextAt){show('Finished at '+new Date().toLocaleTimeString()+'. '+tot+' products.<br>'+msg+'<br><br>Automatic mode: next run at '+new Date(nextAt).toLocaleTimeString()+'. Keep this tab open.');await S(30000);}
}while(!stopped);
restore();
stop.textContent='Close';stop.style.background='#1f6f63';stop.onclick=()=>box.remove();
window.__ymSync=0;
})();
