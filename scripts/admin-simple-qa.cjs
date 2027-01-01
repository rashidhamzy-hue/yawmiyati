/* The owner's Home, Orders, Money and Settings (/admin…) in a real browser at 1280 px and 390 px, signed in with MADE-UP OWNER DATA ONLY.
   Every request to the database is answered here from invented figures (no supplier cost, no real product, no real
   order); nothing is written anywhere and no live service is contacted: taager.com itself is a stand-in page served by
   this script. It checks and pictures these states: nothing to do, sync due, products missing (also as a failed
   nightly check), a failed load, after launch; then a mocked Taager tab sends a sync for all five countries through the Live link and waits for the
   acknowledgement. Run: bun run dev --host 127.0.0.1 --port 4173, then node scripts/admin-simple-qa.cjs
   Pictures: artifacts/admin-simple/<state>-<width>.png (not committed). */
const {chromium}=require("playwright");
const fs=require("node:fs");
const path=require("node:path");
const settings=require("./owner-settings-mock.cjs");
const base=process.env.QA_BASE_URL||"http://127.0.0.1:4173";
const out=path.join(process.cwd(),"artifacts","admin-simple");
// Whatever database address the local storefront was started with, its calls are answered here and never leave the machine.
const isDatabase=u=>/^\/(rest|auth|functions)\/v1\//.test(u.pathname);
const STORES=["sa","ae","om","eg","iq"],COUNTRY={sa:"SAU",ae:"ARE",om:"OMN",eg:"EGY",iq:"IRQ"};
const now=Date.now(),iso=ms=>new Date(now+ms).toISOString(),H=3600e3;
const shown={sa:412,ae:388,om:274,eg:531,iq:296};
const home=(m,x={})=>({store:m,visible:true,checkout:false,sync:{last_sync_at:iso(-12*H),max_age_hours:72,hours_left:60,products:4000},on_store:{products:shown[m],visible:shown[m]},builds:[],
 budget:{month:"2026-12",limit_microusd:0,spent_microusd:0,brain_microusd:0,assistant_microusd:0,reserved_microusd:0,today_microusd:0,remaining_microusd:0,reached:false},store_today_microusd:0,store_daily_cap_microusd:null,
 health:{checked_at:iso(-3*H),trigger:"nightly",ok:true,results:[]},store_speed:{ok:true,visible:true,serving:"prepared",products:shown[m],build_ms:400,age_seconds:30,last_error:null,last_error_at:null,last_good_served_24h:0,failed_24h:0},
 ai_paused:true,order_site:{checked_at:iso(-14*H),ok:true,missing:[],hidden:0,refused:false,detail:null,hooks:{ok:true,active:1,inactive:0,paused_now:[],detail:"1 active Taager order hook"}},test_orders:[],...x});
const totals=(placed,confirmed,shipped,delivered,refused,returned,profit)=>({placed,confirmed,shipped,delivered,refused,cancelled:0,no_answer:0,returned,open:placed-delivered-refused-returned,confirmation_rate:null,delivery_rate:null,refusal_rate:null,return_rate:null,
 delivered_revenue_usd:null,delivered_profit_usd:profit,delivered_without_cost:0,refused_cost_usd:null});
const report=(m,t)=>({store:m,days:7,min_orders:5,refused_parcel_cost_usd:null,totals:t,products:[],status_names:[],conflicts:[],last_read:iso(-2*H),last_error:null});
// Today, money and cases (owner_desk, 28 Dec 2026): invented words, numbers and contacts.
const GATE_LINES=["taager_file","held_file","stock_control","prices_offers","offers_confirmed","night","order_site","order_search","dry_order","backup","telegram","order_protection","daily_cap","customer_pages","problems","test_order"];
const LAUNCH=["sa","ae","om","eg","iq"].map(m=>({store:m,for:"customers",open:false,window_ends:null,cap:m==="ae"?10:null,today:0,quiet:m==="ae",no_receiver:m==="om",ready:false,red:3,lines:GATE_LINES.map(line=>({line,ok:!["stock_control","daily_cap","test_order"].includes(line),why:line==="stock_control"?"off":"none",when_red:"warns",because:"An old copy hurts nobody today."}))}));
// The owner's own test orders (1 Jan 2027). Invented.
const TEST_ORDERS=[{order_number:"SA-7000001",created_at:iso(-2*H),total_usd:41.87,would_do:"hold",would_reasons:["first_order"],products:[{quantity:2,title:"منتج تجريبي للمطبخ باسم طويل جدًا لاختبار السطر"}]},{order_number:"SA-7000002",created_at:iso(-30*H),total_usd:null,would_do:"allow",would_reasons:[],products:[{quantity:1,title:"منتج تجريبي"}]}];
const deskStore=(m,x={})=>({store:m,ordering:false,orders_today:0,on_way_orders:0,on_way_usd:0,earned_usd:0,received_usd:0,received_30_usd:0,expected_usd:0,last_payout:null,no_cost:0,refunds_open:0,refunds_open_usd:0,last_sync:iso(-12*H),...x});
const desk=(x={},per={})=>({stores:STORES.map(m=>deskStore(m,per[m])),cases_open:0,cases_late:0,cases:[],...x});
const B={call:[["cancelled","Cancelled at Taager"],["solved","Solved, order goes on"],["too_late","Too late, already shipped"],["later","Remind me tomorrow"]],ret:[["taager","Sent to Taager"],["agreed","Refund agreed"],["solved","Solved without money"],["no_refund","No refund is due"],["later","Remind me tomorrow"]],refund:[["paid_all","Paid back all, delivery too"],["paid_products","Paid back the products only"],["no_refund","No refund is due"],["later","Remind me tomorrow"]]};
const kase=(id,m,title,b,x={})=>({case:id,store:m,kind:"damaged",title,todo:"Open the order in Taager and send them the customer's words and photo. Then press Sent to Taager.",source:"customer",state:"open",opened_at:iso(-20*H),due_at:iso(4*H),late:false,told:1,order:m.toUpperCase()+"-1234567",order_known:true,phone_matches:true,order_state:"delivered",delivered_at:iso(-50*H),usd:42.5,items:[{quantity:1,title:"منتج تجريبي للمطبخ"}],lines:1,
 buttons:B[b].map(([key,label])=>({key,label,...(/paid|agreed|cancelled/.test(key)?{ask:"Are you sure?"}:{})})),messages:[{text:"وصلني الجهاز مكسور من الجنب وما يشتغل",contact:"050 000 0000",at:iso(-20*H)}],log:[],...x});
const CASES=[kase("SA-C100001","sa","Money must go back","refund",{state:"refund",late:true,due_at:iso(-5*H)}),kase("EG-C100002","eg","Broken or not working","ret"),kase("AE-C100003","ae","Customer wants to cancel","call",{order_state:"placed",delivered_at:undefined}),kase("OM-C100004","om","Wrong product","ret"),kase("IQ-C100005","iq","Something is missing","ret"),kase("SA-C100006","sa","Customer wants to return","ret")];
// E-mails inside a case (31 Dec 2026, docs/handoff/EMAIL-CASES.md). Invented.
CASES[1].messages=[];CASES[1].mail={mails:1,draft:true,attachments:1};
const MAIL={sending:true,mails:[{id:"m1",at:iso(-20*H),failed:true,attachments:1,can_reply:true,emptied:false,from:"a.very.long.invented.customer.address@mail-of-somebody.example",name:"اسم تجريبي",subject:"المنتج لا يعمل",text:"وصلني الجهاز أمس ولا يعمل، ماذا أفعل؟",cut:false,hidden:false}],replies:[{id:"r1",rev:1,state:"draft",at:iso(-20*H),text:"أهلًا بك،\n\nنعتذر عمّا حدث.\n\nأحتاج إلى رقم الطلب لأعرف حالته."}]};
const MORE={returns:[{store:"sa",title:"منتج تجريبي للمطبخ",reason:"damaged",cases:3,open:1,refunded_usd:42.5},{store:"eg",title:"منتج تجريبي ثانٍ باسم طويل جدًا لاختبار السطر في الشاشة الصغيرة",reason:"wrong",cases:1,open:0,refunded_usd:null}],nearly_out:[{store:"ae",title:"منتج تجريبي ثالث",taager_id:1,pieces:4},{store:"om",title:"منتج تجريبي رابع",taager_id:2,pieces:null}]};
const skus=n=>Array.from({length:n},(_,i)=>"QA"+String(i).padStart(4,"0"));
// One state = what each store's owner_home answers, plus the answers of the other functions the page may ask.
// Stock control (30 Dec 2026, docs/handoff/STOCK-CONTROL.md): off in every store, and a rush day with an order Taager could not fill. Invented.
const stockStore=(store,x={})=>({store,on:false,note:false,taken:"shipped",proven:false,read_at:null,closed:0,low:0,products:[],unfilled:[],...x});
const RUSH=STORES.map(x=>x!=="sa"?stockStore(x):stockStore(x,{on:true,closed:4,low:12,read_at:iso(-2*H),products:[{slug:"a",title:"منظم أدراج تجريبي للمطبخ بثلاث طبقات",step:"low",today:84,fast:true,pieces_left:16,locked:null},{slug:"b",title:"مصباح تجريبي",step:"normal",today:3,fast:false,pieces_left:140,locked:200}],
 unfilled:[{store:"sa",order:"SA-1000042",at:iso(-H),close:true,products:["علبة تخزين تجريبية"],similar:{slug:"box-2",title:"علبة تخزين تجريبية أخرى"}}]}));
// Orders the order site has not confirmed (30 Dec 2026, docs/handoff/ORDER-NEVER-LOST.md). Invented.
const NOT_SENT=[{store:"sa",order:"SA-1000007",at:iso(-146*H),ends_at:iso(22.5*H),next_at:iso(H/2),tries:140,why:"unknown: connector_503",usd:61.2,items:[{title:"علبة تخزين تجريبية كبيرة مع غطاء",quantity:3}],stopping:false},
 {store:"eg",order:"EG-1000031",at:iso(-3*H),ends_at:iso(165*H),next_at:iso(H/3),tries:5,why:"connector_503",usd:18.4,items:[{title:"منتج تجريبي للمطبخ",quantity:1},{title:"منتج تجريبي ثانٍ",quantity:2}],stopping:false}];
// A Taager file that was stopped, and prices that jumped (30 Dec 2026, docs/handoff/HELD-FILES.md). Invented.
const HELD={files:[{store:"eg",batch:"b1",at:iso(-2*H),ends_at:iso(70*H),words:["The prices are about 10 times lower than in the last good sync. It looks like another currency."]}],
 products:[{store:"sa",sku:"QA1",title:"منظم أدراج تجريبي للمطبخ بثلاث طبقات",since:iso(-2*H),was_minor:12000,now_minor:1200},{store:"iq",sku:"QA2",title:"منتج تجريبي ثانٍ",since:iso(-2*H),was_minor:18000000,now_minor:null}]};
const STATES={
 // The owner paused the catalogue work (31 Dec 2026, docs/handoff/CATALOGUE-PAUSE.md): an old sync and a red last night are not said.
 "catalogue-paused":{home:m=>home(m,{catalogue_paused_since:iso(-90*H),sync:{last_sync_at:iso(-100*H),max_age_hours:72,hours_left:null,products:4000},health:{checked_at:iso(-90*H),trigger:"schedule",ok:false,results:[{name:"nightly store_check",ok:false,detail:"failed: old"}]}})},
 "problems":{home:m=>home(m),problems:{open:["sa"],problems:[{kind:"dry_order",store:"sa",detail:{why:"function"},since:iso(-H)},{kind:"limit",store:null,detail:{why:"traffic",percent:62,level:60},since:iso(-H)},{kind:"nightly",store:"om",detail:{},since:iso(-H)}],usage:[{item:"traffic",used:3175,free_limit:5120,unit:"MB",period:"month",how:"estimate",at:iso(-H),note:null},{item:"robot_minutes",used:null,free_limit:2000,unit:"minutes",period:"month",how:"none",at:null,note:null}],looks:[]}},
 "held-file":{home:m=>home(m),held:HELD},
 "orders-not-sent":{home:m=>home(m,{checkout:m==="sa"||m==="eg"}),not_sent:NOT_SENT,orders:{eg:report("eg",totals(9,7,5,3,0,0,8)),sa:report("sa",totals(12,10,8,5,1,0,31))}},
 "stock-rush":{home:m=>home(m),stock:RUSH},
 "nothing-to-do":{home:m=>home(m)},
 "sync-due":{home:m=>home(m,{sync:{last_sync_at:iso(-52*H),max_age_hours:72,hours_left:m==="om"?31:20,products:4000}})},
 "products-missing":{home:m=>home(m,m==="eg"?{order_site:{...home(m).order_site,ok:false,missing:skus(120),hidden:120}}:m==="sa"?{order_site:{...home(m).order_site,ok:false,missing:skus(3),hidden:3}}:{}),
  pick:{eg:Array.from({length:120},(_,i)=>20000+i),sa:[101,102,103]}},
 // The night of 26 Dec 2026: products missing in three stores, so the nightly check failed there; each has its one Taager hook.
 "missing-last-night":{home:m=>{const n={sa:2,om:1,eg:1}[m];if(!n)return home(m);const detail=`${n} product(s) not on the order site, hidden until they are (${skus(n).join(", ")}): run Taager add all`;
  return home(m,{order_site:{...home(m).order_site,ok:false,missing:skus(n),hidden:n,detail},health:{checked_at:iso(-3*H),trigger:"schedule",ok:false,results:[{name:"nightly order_site",ok:false,detail:`failed: ${detail}; 1 active Taager order hook`}]}});}},
 "failed-load":{home:m=>(m==="om"||m==="iq"?null:home(m,m==="ae"?{health:{checked_at:iso(-3*H),trigger:"nightly",ok:false,results:[{name:"nightly price_audit",ok:false,detail:"2 flags"}]}}:{}))},
 "all-failed":{home:()=>null},
 "busy-day":{on:true,home:m=>home(m,{checkout:true}),desk:desk({cases_open:9,cases_late:1,cases:CASES},{sa:{ordering:true,orders_today:12,on_way_orders:20,on_way_usd:131.4,earned_usd:728.25,received_usd:640,expected_usd:88.25,received_30_usd:640,last_payout:"2026-12-22"},eg:{ordering:true,orders_today:9,on_way_orders:14,on_way_usd:52,earned_usd:1544.5,received_usd:310,expected_usd:1234.5,received_30_usd:310,last_payout:"2026-12-18",no_cost:1}}),
  orders:Object.fromEntries(STORES.map(m=>[m,report(m,totals(41,33,27,18,4,1,58.4))]))},
 "after-launch":{rhythm:true,home:m=>home(m,{checkout:m==="eg"||m==="sa",...(m==="ae"?{order_site:{...home(m).order_site,ok:false,hooks:{ok:false,active:0,inactive:1,paused_now:[],detail:"no ACTIVE Taager order hook (1 switched off): link the store in Taager again"}}}:{})}),
  desk:desk({},{eg:{ordering:true,orders_today:7,on_way_orders:9},sa:{ordering:true,orders_today:3,on_way_orders:3}}),
  orders:{eg:report("eg",totals(41,33,27,18,4,1,58.4)),sa:report("sa",totals(12,10,8,5,1,0,31))},
  names:[{raw_status:"taager-made-up",orders:2,status:null,guess:"shipped",basis:null,note:null}],
  quality:{eg:{queue:[{id:"q1",order_ref:"EG-5520147",reasons:["duplicate_order"],summary:{},created_at:iso(-2*H),customer:"c41f",undelivered_90d:0}],blacklist:[],rule:{window_days:90,confirm_at:1,refuse_at:2}},sa:{queue:[],blacklist:[],rule:{window_days:90,confirm_at:1,refuse_at:2}}}},
};
function answer(state,writes){
 return async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.pathname.startsWith("/auth/v1/token"))return route.fulfill({json:{access_token:"qa-access",refresh_token:"qa-refresh-token",expires_in:3600}});
  let body={};try{body=JSON.parse(req.postData()||"{}");}catch{}
  if(url.pathname==="/functions/v1/yawmiyati-brain"){
   const ids=(state.pick||{})[body.store]||[];
   return route.fulfill({json:body.action==="pick_list"?{ids,total:shown[body.store],missing:ids.length,site_read:true}:{}});
  }
  if(url.pathname==="/functions/v1/yawmiyati-mail"){if(body.action==="answer")writes.push("mail_"+body.what);return route.fulfill({json:body.action==="case"?MAIL:body.action==="answer"?{done:true}:{receive:false,sending:false,paid:false,limit:100,answers:0,week:{case:3,spam:1},ready:true}});}
  if(url.pathname==="/functions/v1/yawmiyati-owner")return route.fulfill({json:body.action==="master_ask"?{topic:"now",known:true,text:"09:00 · 2 min · Check that messages reach you\n\nSource: today's list, 1 Jan 09:00."}:{sender:false}});
  if(url.pathname.endsWith("/rpc/owner_master"))return route.fulfill({json:settings("owner_master",!!state.on)[body.p_what]??null});
  const fn=(/\/rest\/v1\/rpc\/([a-z0-9_]+)$/.exec(url.pathname)||[])[1],m=body.p_store;
  if(fn==="owner_launch")return route.fulfill({json:LAUNCH});
  if(fn==="owner_test_orders")return route.fulfill({json:STORES.map(x=>({store:x,visible:true,checkout:false,orders:x==="sa"?TEST_ORDERS:[]}))});
  if(fn==="owner_opening_set"){writes.push("opening:"+m+":"+body.p_what+":"+body.p_on);return route.fulfill({json:{quiet:body.p_on,no_receiver:false}});}
  if(fn==="owner_problems")return route.fulfill({json:state.problems||{open:[],problems:[],usage:[],looks:[]}});
  if(fn==="owner_held_files")return route.fulfill({json:state.held||{files:[],products:[]}});
  if(fn==="owner_orders_waiting")return route.fulfill({json:state.not_sent||[]});
  if(url.pathname.endsWith("/yawmiyati-order-send"))return route.fulfill({json:{people:[{store:"sa",order:"SA-1000007",name:"اسم تجريبي",phone:"+966500000000"},{store:"eg",order:"EG-1000031",name:"اسم تجريبي ثانٍ",phone:"+201000000000"}]}});
  if(fn==="owner_stock_block")return route.fulfill({json:state.stock||settings(fn,!!state.on)});
  if(fn==="owner_sync_state")return route.fulfill({json:state.desk?STORES.map(x=>({store:x,at:iso(-2*H),ok:true,open:true,shown:shown[x],why:{},resting:{}})):null});
  if(fn==="owner_sync_plan")return route.fulfill({json:syncPlan(!!state.rhythm)});
  if(fn==="owner_sync_limits")return route.fulfill({json:{open_hours:48,opening_hours:12,order_minutes:999,full_days:21,calm_hours:24,daily_orders:999,four_orders:999,hourly_orders:999,daily_visits:999,hot_size:40,few_pieces:20}});
  if(fn==="owner_sync_set"){writes.push("sync:"+m+":"+JSON.stringify(body.p_change));return route.fulfill({json:syncPlan(true)});}
  if(fn==="owner_desk")return state.home("sa")?route.fulfill({json:state.desk||desk()}):route.fulfill({status:500,json:{message:"timeout"}});
  if(fn==="owner_desk_more")return route.fulfill({json:MORE});
  if(fn==="owner_refusals")return route.fulfill({json:{store:m,days:60,judge_orders:20,refused_limit:30,false_limit:20,rows:m==="sa"?[{kind:"product",key:"a",title:"منتج تجريبي للمطبخ",placed:9,confirmed:8,delivered:5,refused:3,returned:0,no_answer:0,cancelled:0,false_orders:0,refused_share:null,false_share:null,stopped:false},{kind:"city",key:"b",title:"مدينة تجريبية",placed:9,confirmed:8,delivered:5,refused:2,returned:0,no_answer:0,cancelled:0,false_orders:0,refused_share:null,false_share:null,stopped:false}]:[]}});
  if(fn==="owner_case_step"||fn==="owner_payout_write"){writes.push(fn);return route.fulfill({json:fn==="owner_case_step"?{done:true,why:null}:true});}
  if(!fn)return route.fulfill({json:[]});
  if(/set_|decide|approve|publish|build/.test(fn))writes.push(fn);
  if(fn==="owner_home"){const h=state.home(m);return h?route.fulfill({json:h}):route.fulfill({status:500,json:{message:"canceling statement due to statement timeout"}});}
  if(fn==="brain_order_status_report")return route.fulfill({json:{...((state.orders||{})[m]||report(m,totals(0,0,0,0,0,0,null))),status_names:body.p_days===90&&m==="eg"?state.names||[]:[]}});
  if(fn==="brain_order_quality")return route.fulfill({json:(state.quality||{})[m]||{queue:[],blacklist:[],rule:{window_days:90,confirm_at:1,refuse_at:2}}});
  if(fn==="taager_import_begin")return route.fulfill({json:"batch-"+m});
  if(fn==="taager_import_rows")return route.fulfill({json:(body.p_rows||[]).length});
  if(fn==="taager_import_finish")return route.fulfill({json:{skus:(state.imported||{})[m]||3,with_detail:3,bundles:0,price_changed_7d:0,missing_from_last_full_sync:null,last_sync:null}});
  return route.fulfill({json:settings(fn,!!state.on)??null});
 };
}
// The stand-in for the owner's Taager tab: what tools/taager/sync.js does at the end of a run (same message, same
// wait for the acknowledgement), with an invented three-product catalogue per country.
// How often a sync is asked for (docs/handoff/SYNC-RHYTHM.md): all off, or one of each after the launch.
const NAMED={sa:"Saudi Arabia",ae:"UAE",om:"Oman",eg:"Egypt",iq:"Iraq"};
const syncPlan=on=>({at:iso(0),paused:false,stores:STORES.map(x=>({store:x,name:NAMED[x],rhythm:"off",now:"off",auto_why:null,open:false,what:"none",code:"",why:"The rhythm is off: nothing is asked of you.",last_at:iso(-12*H),whole_at:iso(-12*H),next_at:null,opening_at:null,hot:0,minutes:0,repeat_minutes:null,
 ...(on?{sa:{open:true,rhythm:"auto",now:"daily",auto_why:"Ads are running.",what:"quick",why:"Once a day: the last whole sync is 24 hours old.",minutes:16},eg:{open:true,rhythm:"needed",now:"needed",what:"hot",why:"An order waits and the reading of its products is 9 hours old.",minutes:1},ae:{rhythm:"needed",now:"needed",why:"Nothing is due while the store takes no orders and no opening is planned.",opening_at:iso(90*H)}}[x]:{})}))});
const syncFile=()=>({source:"taager-merchant-sync",version:6,created_at:new Date().toISOString(),countries:STORES.map((m,i)=>({market:m,country:COUNTRY[m],complete:true,started_at:iso(-H),finished_at:iso(0),
 listing:[1,2,3].map(n=>({productId:9000+i*10+n,variantId:90000+i*10+n,sku:"QA"+m.toUpperCase()+n,name:"منتج تجريبي "+n,type:"product",financials:{}})),details:{},errors:[]}))});
const taagerPage=(admin,file)=>`<!doctype html><title>Taager (stand-in)</title><button id="go">sync</button><pre id="log"></pre><script>
let admin=null,lastAck=null;const file=${JSON.stringify(file)};
window.addEventListener('message',e=>{if(admin&&e.source===admin&&e.data&&e.data.type==='ym-taager-ack'){lastAck=e.data;document.getElementById('log').textContent=JSON.stringify(e.data);window.__ack=e.data;window.__ackOrigin=e.origin;}});
document.getElementById('go').onclick=async()=>{admin=window.open(${JSON.stringify(admin)},'ym-admin');
 for(let i=0;i<40&&!lastAck;i++){try{admin.postMessage({type:'ym-taager-sync',file},${JSON.stringify(new URL(admin).origin)});}catch(e){}await new Promise(r=>setTimeout(r,500));}};
</script>`;

(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true});
 const problems=[],facts=[];
 const bad=(w,state,msg)=>problems.push(`${state} @${w}: ${msg}`);
 // QA_WIDTH=1280, 390 or 360 runs one width only, so that both can run side by side.
 for(const [w,h] of [[1280,640],[390,844],[360,740]].filter(([x])=>!process.env.QA_WIDTH||Number(process.env.QA_WIDTH)===x)){
  for(const [name,state] of Object.entries(STATES)){
   const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,permissions:["clipboard-read","clipboard-write"]});
   await ctx.addInitScript(()=>{try{window.sessionStorage.setItem("yawmiyati-owner-refresh","qa-refresh-token");}catch{}});
   const page=await ctx.newPage(),writes=[],errors=[];
   page.on("pageerror",e=>errors.push(String(e).slice(0,160)));
   await page.route(isDatabase,answer(state,writes));
   // The other pages of the menu, with the same answers: nothing scrolls sideways, every target can be tapped.
   const visit=async(to,mark)=>{await page.goto(base+"/admin/"+to,{waitUntil:"networkidle"});await page.locator(mark).waitFor({timeout:20000});await page.getByText("Reading…").first().waitFor({state:"detached",timeout:20000}).catch(()=>bad(w,name,to+" is still reading"));
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,to+" scrolls sideways by "+wide+"px");};
   const cards=async(...want)=>{const got=await page.locator("[data-setting]").evaluateAll(all=>all.map(c=>c.querySelector("[data-state]").dataset.state));if(got.join()!==want.join())bad(w,name,"the settings say "+got.join());
    const many=await page.locator("[data-setting]").evaluateAll(all=>all.filter(c=>c.querySelector("[data-says]").textContent.length>190).map(c=>c.id));if(many.length)bad(w,name,"too many words on: "+many.join());};
   const picture=async to=>{await page.setViewportSize({width:w,height:Math.max(h,await page.evaluate(()=>document.documentElement.scrollHeight))});await page.screenshot({path:path.join(out,`${to?to+"-":""}${name}-${w}.png`)});await page.setViewportSize({width:w,height:h});};
   if(state.stock)await visit("orders","[data-owner-orders]");else{
   await page.goto(base+"/admin",{waitUntil:"networkidle"});
   await page.locator("[data-owner-simple]").waitFor({timeout:20000});
   await page.getByText("Reading…").first().waitFor({state:"detached",timeout:20000}).catch(()=>{});
   await page.getByRole("button",{name:"Refresh"}).or(page.getByRole("button",{name:"Try again"})).first().waitFor({timeout:20000});
   }
   if(state.problems){
    const block=page.locator("[data-problems]"),said=await block.innerText();for(const need of ["Problems now","My test order did not go through","Saudi Arabia","may not be able to order","62% used","To do:"])if(!said.includes(need))bad(w,name,'the block does not say "'+need+'"');
    if(/Last night/.test(said))bad(w,name,"the night's work is said twice");
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,"scrolls sideways by "+wide+"px");
    if(writes.length||errors.length)bad(w,name,"wrote or failed: "+[...writes,...errors].join(", "));
    await block.screenshot({path:path.join(out,`${name}-${w}.png`)});await ctx.close();continue;
   }
   if(state.held){
    const block=page.locator("[data-held]"),said=await block.innerText();for(const need of ["Taager files I stopped","Egypt","10 times lower","Accept","Throw away","Prices that jumped","120 SAR before, 12 SAR now","no price now","The new price is right"])if(!said.includes(need))bad(w,name,'the block does not say "'+need+'"');
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,"scrolls sideways by "+wide+"px");
    const small=await block.locator("button").evaluateAll(b=>b.filter(x=>x.getBoundingClientRect().height<36).length);if(small)bad(w,name,small+" buttons are too small to tap");
    if(await page.locator("[data-nothing-to-do]").count())bad(w,name,"the page says that nothing needs the owner while a file waits");
    if(writes.length||errors.length)bad(w,name,"wrote or failed: "+[...writes,...errors].join(", "));
    await block.screenshot({path:path.join(out,`${name}-${w}.png`)});await ctx.close();continue;
   }
   if(state.not_sent){
    const block=page.locator("[data-not-sent]");if(/\+966|\+20/.test(await block.innerText()))bad(w,name,"a phone is shown before the owner asks");
    await page.locator("[data-show-people]").click();await page.getByText("+966500000000").waitFor({timeout:5000}).catch(()=>bad(w,name,"no phone after the press"));
    const said=await block.innerText();for(const need of ["Orders not sent yet","SA-1000007","Name and phone are deleted in 22 hours. Call now.","Kept for 6 more days.","Try now","Stop this order"])if(!said.includes(need))bad(w,name,'the block does not say "'+need+'"');
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,"scrolls sideways by "+wide+"px");
    const small=await block.locator("button").evaluateAll(b=>b.filter(x=>x.getBoundingClientRect().height<36).length);if(small)bad(w,name,small+" buttons are too small to tap");
    if(await page.locator("[data-nothing-to-do]").count())bad(w,name,"the page says that nothing needs the owner while orders wait");
    if(writes.length||errors.length)bad(w,name,"wrote or failed: "+[...writes,...errors].join(", "));
    await block.screenshot({path:path.join(out,`${name}-${w}.png`)});await ctx.close();continue;
   }
   const text=state.stock?"":await page.locator("[data-owner-simple]").innerText();
   if(state.stock){
    const block=page.locator("[data-stock]"),said=await block.innerText().catch(()=>"");
    for(const need of ["12 running low, 4 closed for now","Taager counted 2 hours ago","Taager cannot fill order SA-1000042","84 orders today","16 left for us","200 promised by Taager"])if(!said.includes(need))bad(w,name,'the stock block does not say "'+need+'"');
    if(await page.locator("[data-stock-store]").count()!==1)bad(w,name,"a store that is off is in the stock block");
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,"scrolls sideways by "+wide+"px");
    if(writes.length||errors.length)bad(w,name,"wrote or failed: "+[...writes,...errors].join(", "));
    await block.screenshot({path:path.join(out,`${name}-${w}.png`)});await ctx.close();continue;
   }
   const menu=await page.getByRole("navigation",{name:"Owner pages"}).getByRole("link").evaluateAll(a=>a.map(x=>{const b=x.getBoundingClientRect();return[x.textContent,b.width>=44&&b.height>=44&&b.left>=0&&b.right<=innerWidth];}));
   if(menu.map(x=>x[0]).join()!=="Home,Orders,Products,Analytics,Money,Settings"||menu.some(x=>!x[1]))bad(w,name,"the menu is "+JSON.stringify(menu));
   const headings=await page.locator("[data-owner-simple] section:not([hidden]) > h2, [data-owner-simple] section:not([hidden]) > div > h2, [data-owner-simple] summary").evaluateAll(all=>all.map(x=>x.textContent));
   if(headings.filter(x=>!/Money must|, (Saudi|UAE|Oman|Egypt|Iraq)/.test(x)).map(x=>x.split("\n")[0].replace(/ ·.*/,"").trim()).join("|")!==["Do this now","Your day by the clock: 1 task, about 2 minutes","Today's orders","Your stores"].join("|"))bad(w,name,"parts are "+headings.join("|"));
   for(const gone of ["Approve","Reject","AI budget","build","Store check","brain","Retire"])if(new RegExp("\\b"+gone+"\\b").test(text))bad(w,name,'the page says "'+gone+'"');
   if(await page.locator("details[open]").count())bad(w,name,"something is open by default");
   if(!(await page.locator("[data-taager-link] input[type=checkbox]").isChecked()))bad(w,name,"the Live link box is not ticked");
   if(await page.locator("[data-taager-link] li[data-state=waiting]").count()!==5)bad(w,name,"the five countries do not all say Waiting");
   const tasks=await page.locator("[data-task]").count();
   if(tasks>3)bad(w,name,tasks+" tasks (at most 3)");
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
   if(overflow>1)bad(w,name,"scrolls sideways by "+overflow+"px");
   const height=await page.evaluate(()=>document.documentElement.scrollHeight);
   facts.push(`${name} @${w}: ${tasks} task(s), page height ${height}px`);
   if(name==="nothing-to-do"){
    await page.locator("[data-master-today] summary").click();await page.getByLabel("Ask the Master").fill("what should I do now?");await page.getByRole("button",{name:"Ask",exact:true}).click();await page.locator("[data-master-said]").waitFor({timeout:8000}).catch(()=>bad(w,name,"the Master did not answer"));await picture("master-today");await page.locator("[data-master-today] summary").click();
    if(!(await page.locator("[data-nothing-to-do]").count()))bad(w,name,'no friendly line that nothing needs the owner');
    if(await page.locator("[data-for-claude]").count())bad(w,name,"a line for Claude although nothing is wrong");
    const end=await page.locator("#your-stores").evaluate(e=>Math.round(e.closest("section").getBoundingClientRect().bottom+scrollY));
    if(w===1280&&end>h)bad(w,name,`what matters does not fit one ${w}x${h} screen: it ends at ${end}px`);
    if(height>(w===1280?800:1500))bad(w,name,`the page is ${height}px long`);
    if(!text.includes("Ordering is off"))bad(w,name,'nothing says "Ordering is off"');
   }
   if(name==="busy-day"){
    if(!/9 open cases, 1 late/.test(text))bad(w,name,"the open cases are not a task");
    if(await page.locator("[data-figure=orders]").innerText().then(x=>!/21\s+34 on the way/.test(x)))bad(w,name,"today's orders are wrong");
    await picture("");
    await visit("money","[data-owner-money]");await picture("money");
    {const said=(await page.locator("[data-owner-money]").innerText()).replace(/\s+/g," ");for(const need of ["$2,273","$950","$1,323","Egypt $1,545 $310 $1,235","All stores 205 165 90 20","1 order is not counted"])if(!said.includes(need))bad(w,name,'Money does not say "'+need+'"');}
    await visit("settings","[data-settings]");await cards("On","On","On","On","On","Off","Needs you","Needs you","On","On","On","On","On");await picture("settings");
    // The Master's card: its research is copied from here, and only an answer whose form was checked can be filed.
    await page.locator("[data-more-of=master]").click();if(!await page.getByRole("button",{name:"File it"}).isDisabled())bad(w,name,"a research can be filed before it was checked");if(!await page.locator("[data-master-model]").getByRole("button",{name:"Switch on"}).isDisabled())bad(w,name,"the paid model can be switched on without an exam");
    {const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,"the Master's card scrolls sideways by "+wide+"px");}await page.locator("#master").scrollIntoViewIfNeeded();await picture("master");await page.locator("[data-more-of=master]").click();
    // The dates of the calendar, opened: four forms, nothing sideways.
    await page.locator("#dates summary,#dates button").first().click();if(await page.locator("#dates form").count()!==4)bad(w,name,"the Dates card shows "+await page.locator("#dates form").count()+" dates");await picture("dates");
    for(const b of await page.locator("[data-more-of]").all())await b.click();for(const s of await page.locator("[data-tool] > summary").all())await s.click();await page.waitForTimeout(300);
    const spill=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(spill>1)bad(w,name,"the opened settings scroll sideways by "+spill+"px");await picture("settings-all-open");
    await visit("orders","[data-owner-orders]");
    if(await page.locator("[data-case]").count()!==5)bad(w,name,"not the five most urgent cases");
    await page.locator("[data-case=SA-C100001] summary").click();
    await page.locator("[data-more-lists] > summary").click();
    await page.getByText(/2 refused, 5 delivered/).waitFor({timeout:5000}).catch(()=>bad(w,name,"no refused deliveries by city"));
    const wide=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(wide>1)bad(w,name,"opened parts scroll sideways by "+wide+"px");
    const small=await page.locator("[data-case=SA-C100001] button").evaluateAll(b=>b.filter(x=>x.getBoundingClientRect().height<36).length);if(small)bad(w,name,small+" case buttons are too small to tap");
    await page.screenshot({path:path.join(out,`busy-day-open-${w}.png`),fullPage:true});
    page.once("dialog",d=>d.dismiss());await page.locator("[data-step=paid_all]").click();if(writes.length)bad(w,name,"Cancel still wrote");
    await page.locator("[data-case=SA-C100001] [data-step=later]").click();await page.getByText(/SA-C100001: noted/).waitFor({timeout:5000}).catch(()=>bad(w,name,"a step is not confirmed"));
    if(writes.join()!=="owner_case_step")bad(w,name,"wrote "+writes.join());writes.length=0;
    // An e-mail inside its case: the draft, my own words, and one question before it leaves.
    await page.locator("[data-case=EG-C100002] summary").click();const box=page.locator("[data-case=EG-C100002]");await box.locator("[data-draft]").waitFor({timeout:5000}).catch(()=>bad(w,name,"no drafted answer in the case"));
    {const said=await box.innerText();for(const need of ["Sender check failed","1 attachment, see Gmail","Drafted answer","نعتذر عمّا حدث."])if(!said.includes(need))bad(w,name,"the e-mail does not say "+need);}
    await box.getByRole("button",{name:"Change"}).click();if(await box.locator("textarea").count()!==1)bad(w,name,"Change opens no box");await page.screenshot({path:path.join(out,`busy-day-mail-${w}.png`),fullPage:true});await box.getByRole("button",{name:"Keep the draft"}).click();
    {const side=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(side>1)bad(w,name,"an e-mail scrolls sideways by "+side+"px");}
    let asked="";page.once("dialog",d=>{asked=d.message();return d.dismiss();});await box.getByRole("button",{name:"Send",exact:true}).click();if(!asked.includes("أحتاج إلى رقم الطلب")||writes.length)bad(w,name,"the question does not show the text, or Cancel still sent");
    page.once("dialog",d=>d.accept());await box.getByRole("button",{name:"Send",exact:true}).click();await page.getByText(/EG-C100002: the answer leaves/).waitFor({timeout:5000}).catch(()=>bad(w,name,"sending is not confirmed"));if(writes.join()!=="mail_send")bad(w,name,"wrote "+writes.join());writes.length=0;
    if(errors.length)bad(w,name,"page errors: "+errors.join(" | "));await ctx.close();continue;
   }
   if(name==="sync-due"){if(tasks!==1||!/Taager sync due: 20 hours left/.test(text))bad(w,name,"no sync task with the hours left");}
   if(name==="products-missing"){
    if(tasks!==2)bad(w,name,"expected 2 tasks, got "+tasks);
    if(await page.locator('[data-task=missing] a[href="https://taager.com/eg"]').count()!==1)bad(w,name,"no link to taager.com/eg");
    await page.locator("[data-copy-block=eg]").click();
    await page.getByText(/Egypt: block 1 of 3 copied/).waitFor({timeout:10000}).catch(()=>bad(w,name,"block 1 of 3 was not copied"));
    const clip=await page.evaluate(()=>navigator.clipboard.readText()).catch(()=>"");
    if(!/^ym:eg:\d+(,\d+){49}$/.test(clip))bad(w,name,"the copied block is not ym:eg: with 50 ids: "+clip.slice(0,60));
    if((await page.locator("[data-copy-block=eg]").innerText())!=="Copy block 2 of 3")bad(w,name,"the button does not offer block 2 of 3");
   }
   if(name==="missing-last-night"){
    if(await page.locator("[data-task=missing]").count()!==3)bad(w,name,"expected 3 tasks, got "+tasks);
    if(await page.locator("[data-for-claude]").count())bad(w,name,"the missing products are shown a second time, as a line for Claude");
    if((text.match(/Hidden from shoppers until added\./g)||[]).length!==3)bad(w,name,'a task does not say "Hidden from shoppers until added."');
   }
   if(name==="failed-load"){
    if((text.match(/not available/g)||[]).length<2)bad(w,name,'unread stores do not say "not available"');
    if(await page.locator("[data-for-claude]").count()!==1)bad(w,name,'no "Claude has something to fix" line');
    if(await page.locator("[data-nothing-to-do]").count())bad(w,name,'says that nothing needs the owner although two stores could not be read');
    await page.getByRole("button",{name:"Copy for Claude"}).click();
    const clip=await page.evaluate(()=>navigator.clipboard.readText()).catch(()=>"");
    if(!/Oman: the store's status could not be read/.test(clip)||!/price_audit/.test(clip))bad(w,name,"Copy for Claude lacks the details: "+clip.slice(0,120));
    if(/price_audit|statement timeout/.test(text))bad(w,name,"a technical error is shown to the owner");
   }
   if(name==="all-failed"){if(!(await page.getByRole("button",{name:"Try again"}).count()))bad(w,name,"no Try again");}
   if(name==="after-launch"){
    if(tasks!==2)bad(w,name,"expected 2 tasks (held order, broken link), got "+tasks);
    if(!/Egypt\s+Open\s+531\s+7/.test(text)||!/Iraq\s+Ordering off\s+296\s+–/.test(text))bad(w,name,"a store's line is wrong");
   }
   const home=await page.screenshot({fullPage:true});
   if(name==="after-launch"){
    await visit("orders","[data-owner-orders]");const said=await page.locator("[data-orders-line=eg]").innerText();
    {const t=page.locator("[data-test-orders]");await t.scrollIntoViewIfNeeded();const words=await t.innerText();
     for(const need of ["Your test orders","Nothing is sent to Taager","SA-7000001","$41.87","A real one would wait for you because","A real one would go to Taager at once."])if(!words.includes(need))bad(w,name,'the test orders do not say "'+need+'"');
     if(await page.locator("[data-test-store]").count()!==5)bad(w,name,"not five stores to order in");await picture("test-orders");
     await visit("settings","[data-settings]");await page.locator("#stores summary,#stores button").first().click();for(const g of ["sa","ae","om"])await page.locator(`[data-gate=${g}] summary`).first().click();
     if(await page.locator("[data-gate=sa] [data-no-receiver],[data-gate=ae] [data-no-receiver]").count())bad(w,name,"Saudi Arabia or the UAE offers the no-receiver switch");
     if(!/Quiet opening is on/.test(await page.locator("[data-opening=ae]").innerText())||!/Quiet opening is off/.test(await page.locator("[data-opening=sa]").innerText()))bad(w,name,"the quiet opening is not shown as it is");
     await page.locator("[data-gate=om] [data-opening=om]").scrollIntoViewIfNeeded();await picture("quiet-opening");const before=writes.length;await page.locator("[data-quiet=sa]").click();await page.waitForTimeout(300);if(!writes.slice(before).includes("opening:sa:quiet:true"))bad(w,name,"quiet opening could not be switched on: "+writes.slice(before));writes.splice(before);
     const over=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(over>1)bad(w,name,"the opened gate scrolls sideways by "+over+"px");await page.locator("[data-more-of=sync]").click();await page.locator("[data-rhythm-of=ae] summary").click();await page.locator("[data-limits=ae]").waitFor({timeout:8000}).catch(()=>bad(w,name,"the limits are not shown"));
     {const t=await page.locator("#sync").innerText();for(const need of ["Due: Saudi Arabia (a quick sync, about 16 min), Egypt (the products that matter now, about 1 min).","Now: Once a day.","Ads are running.","Only when needed"])if(!t.includes(need))bad(w,name,'the sync card does not say "'+need+'"');}
     const side2=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(side2>1)bad(w,name,"the sync rhythm scrolls sideways by "+side2+"px");await page.locator("#sync").scrollIntoViewIfNeeded();await picture("sync-rhythm");
     const n0=writes.length;await page.locator("[data-rhythm-of=om] select").selectOption("auto");await page.getByText("Oman: Automatic.").waitFor({timeout:8000}).catch(()=>bad(w,name,"the new rhythm is not said"));if(writes.slice(n0).join()!=='sync:om:{"rhythm":"auto"}')bad(w,name,"the rhythm was not saved: "+writes.slice(n0));writes.length=n0;
     await visit("orders","[data-owner-orders]");}
    if(said.replace(/\s+/g," ")!=="Egypt 41 18 18 4")bad(w,name,"the week's orders for Egypt are missing: "+said);
    await page.locator("[data-status-name]").waitFor({timeout:8000}).catch(()=>bad(w,name,"Taager's unknown word is not asked"));
    if(await page.locator("[data-held-order]").count()!==1)bad(w,name,"the held order is not listed");
    await picture("orders");
    for(const s of await page.locator("[data-order-tools] summary").all())await s.click();
    const side=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(side>1)bad(w,name,"the opened order tools scroll sideways by "+side+"px");await picture("orders-tools");
   }
   if(errors.length)bad(w,name,"page errors: "+errors.join(" | "));
   if(writes.length)bad(w,name,"the page wrote without being asked: "+writes.join(","));
   fs.writeFileSync(path.join(out,`${name}-${w}.png`),home);
   if(name==="nothing-to-do"){
    await visit("orders","[data-owner-orders]");if(await page.locator("[data-stock]").count())bad(w,name,"the stock block shows although every store is off");if(await page.locator("[data-nothing-waiting]").count()!==1)bad(w,name,"the Orders page does not say that nothing is waiting");await picture("orders");
    await visit("money","[data-owner-money]");if(/\$0|\b0\b/.test(await page.locator("[data-owner-money]").innerText()))bad(w,name,"Money shows a zero although nothing was ever ordered");await picture("money");
    // Settings: it shows the switches; pressing one asks first, and "Cancel" changes nothing.
    await visit("settings","[data-settings]");await cards("Off","Off","Off","On","Off","Off","Off","On","Off","Off","On","On","On");await picture("settings");
    for(const id of ["stores","telegram"])await page.locator(`[data-more-of=${id}]`).click();
    let asked="";page.once("dialog",d=>{asked=d.message();void d.dismiss();});
    await page.locator("[data-show-hide=sa]").click();
    if(!/Hide the Saudi Arabia store\?/.test(asked))bad(w,name,"hiding a store does not ask first: "+asked);
    // Ordering: every store is off, the question names the store and real customers, and "Cancel" changes nothing.
    let order="";page.once("dialog",d=>{order=d.message();void d.dismiss();});
    await page.locator("[data-ordering=eg]").click();
    if(!/START ordering in Egypt\?/.test(order)||!/Real customers/.test(order))bad(w,name,"starting ordering does not ask clearly: "+order);
    await page.getByText("The store has no e-mail sender yet").waitFor({timeout:5000}).catch(()=>bad(w,name,"the order alert does not say it is off"));
    await page.waitForTimeout(300);
    if(writes.length)bad(w,name,"Cancel still wrote: "+writes.join(","));
    await picture("settings-open");
   }
   await ctx.close();
  }
  // The Live link, with a mocked Taager tab on https://taager.com, for all five countries.
  const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:2});
  await ctx.addInitScript(()=>{try{if(location.hostname!=="taager.com")window.sessionStorage.setItem("yawmiyati-owner-refresh","qa-refresh-token");}catch{}});
  const calls=[];
  const state={home:m=>home(m)};
  await ctx.route(isDatabase,async route=>{let b={};try{b=JSON.parse(route.request().postData()||"{}");}catch{}const fn=(/rpc\/([a-z0-9_]+)$/.exec(route.request().url())||[])[1];if(fn&&/^taager_/.test(fn))calls.push(fn+":"+b.p_store);return answer(state,[])(route);});
  await ctx.route("https://taager.com/**",route=>route.fulfill({contentType:"text/html",body:taagerPage(base+"/admin#taager-link",syncFile())}));
  const taager=await ctx.newPage();
  await taager.goto("https://taager.com/sa");
  const [admin]=await Promise.all([ctx.waitForEvent("page"),taager.locator("#go").click()]);
  await taager.waitForFunction(()=>window.__ack,null,{timeout:60000}).catch(()=>problems.push(`live link @${w}: the Taager tab got no acknowledgement`));
  const ack=await taager.evaluate(()=>({ack:window.__ack,origin:window.__ackOrigin}));
  if(!ack.ack||ack.ack.type!=="ym-taager-ack"||ack.ack.ok!==true)problems.push(`live link @${w}: acknowledgement is ${JSON.stringify(ack.ack)}`);
  if(ack.origin!==new URL(base).origin)problems.push(`live link @${w}: acknowledgement came from ${ack.origin}`);
  for(const m of STORES){
   if(!calls.includes("taager_import_begin:"+m)||!calls.includes("taager_import_rows:"+m)||!calls.includes("taager_import_finish:"+m))problems.push(`live link @${w}: ${m} was not imported (${calls.filter(c=>c.endsWith(":"+m)).join(",")})`);
   if(await admin.locator(`[data-taager-link] li[data-country=${m}][data-state=received]`).count()!==1)problems.push(`live link @${w}: ${m} does not say Received`);
  }
  // A page that is not Taager must be ignored: the same message from the owner page's own origin imports nothing.
  const before=calls.length;
  await admin.evaluate(f=>window.postMessage({type:"ym-taager-sync",file:f},"*"),{...syncFile(),created_at:"other"});
  await admin.waitForTimeout(800);
  if(calls.length!==before)problems.push(`live link @${w}: a message from another origin was imported`);
  facts.push(`live link @${w}: 5 countries imported, acknowledgement ${JSON.stringify(ack.ack).slice(0,90)}…`);
  await admin.screenshot({path:path.join(out,`sync-received-${w}.png`),fullPage:true});
  await ctx.close();
 }
 await browser.close();
 console.log(facts.join("\n"));
 if(problems.length){console.error("PROBLEMS\n"+problems.join("\n"));process.exit(1);}
 console.log("owner short page: 0 problems at 1280, 390 and 360 px; pictures in artifacts/admin-simple/");
})().catch(e=>{console.error(e);process.exit(1);});
