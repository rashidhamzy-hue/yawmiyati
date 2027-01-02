// Made-up answers of the whole owner database, for the browser checks of the owner's pages (admin-simple-qa.cjs and owner-day-walk.cjs). Invented figures
// only: no supplier cost, no real product, no real order, no real person. Nothing is written anywhere; a write is only noted in `writes`.
const settings=require("./owner-settings-mock.cjs");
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
// How often a sync is asked for (docs/handoff/SYNC-RHYTHM.md): all off, or one of each after the launch.
const NAMED={sa:"Saudi Arabia",ae:"UAE",om:"Oman",eg:"Egypt",iq:"Iraq"};
const syncPlan=on=>({at:iso(0),paused:false,stores:STORES.map(x=>({store:x,name:NAMED[x],rhythm:"off",now:"off",auto_why:null,open:false,what:"none",code:"",why:"The rhythm is off: nothing is asked of you.",last_at:iso(-12*H),whole_at:iso(-12*H),next_at:null,opening_at:null,hot:0,minutes:0,repeat_minutes:null,
 ...(on?{sa:{open:true,rhythm:"auto",now:"daily",auto_why:"Ads are running.",what:"quick",why:"Once a day: the last whole sync is 24 hours old.",minutes:16},eg:{open:true,rhythm:"needed",now:"needed",what:"hot",why:"An order waits and the reading of its products is 9 hours old.",minutes:1},ae:{rhythm:"needed",now:"needed",why:"Nothing is due while the store takes no orders and no opening is planned.",opening_at:iso(90*H)}}[x]:{})}))});
const STATES={
 // The owner paused the catalogue work (31 Dec 2026, docs/handoff/CATALOGUE-PAUSE.md): an old sync and a red last night are not said.
 "catalogue-paused":{home:m=>home(m,{catalogue_paused_since:iso(-90*H),sync:{last_sync_at:iso(-100*H),max_age_hours:72,hours_left:null,products:4000},health:{checked_at:iso(-90*H),trigger:"schedule",ok:false,results:[{name:"nightly store_check",ok:false,detail:"failed: old"}]}})},
 "problems":{home:m=>home(m),problems:{open:["sa"],problems:[{kind:"dry_order",store:"sa",detail:{why:"function"},since:iso(-H)},{kind:"limit",store:null,detail:{why:"traffic",percent:62,level:60},since:iso(-H)},{kind:"nightly",store:"om",detail:{},since:iso(-H)}],usage:[{item:"traffic",used:3175,free_limit:5120,unit:"MB",period:"month",how:"estimate",at:iso(-H),note:null},{item:"robot_minutes",used:null,free_limit:2000,unit:"minutes",period:"month",how:"none",at:null,note:null}],looks:[]}},
 "held-file":{home:m=>home(m),held:HELD},
 "orders-not-sent":{home:m=>home(m,{checkout:m==="sa"||m==="eg"}),not_sent:NOT_SENT,orders:{eg:report("eg",totals(9,7,5,3,0,0,8)),sa:report("sa",totals(12,10,8,5,1,0,31))}},
 "stock-rush":{home:m=>home(m),stock:RUSH},
 "nothing-to-do":{home:m=>home(m),today:{day:"2027-02-16",stage:"building",words:"We are still building. No customer can order yet.",tasks:[],later:0,minutes:0,paused:true,yesterday:null,week:null,made_at:iso(0)}},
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
// Five days of the owner (scripts/owner-day-walk.cjs, session M8). Every figure, name and order is invented.
const fact=(v,source="the store's own records")=>({v,source,at:iso(-H/4)});
const storeFacts=(m,x={})=>({ordering:fact({open:false,shown:true,test_window:null,quiet:m==="ae"}),orders_today:fact(0),orders_30d:fact({}),held:fact({n:0,oldest:null}),not_sent:fact(0),visits_yesterday:fact(0),on_sale:fact(shown[m]),
 ads:fact({live:false,running:0,spent_yesterday_usd:0}),problems:fact([]),gate:fact([{line:"daily_cap",why:"none"}]),messages:fact(0),cases:fact({open:0,late:0}),...x});
const masterState=(per={})=>({looked_at:iso(-H/4),made_at:iso(-H/4),all:{pause:fact(null),ai:fact({paused:true,month_usd:0,today_usd:0}),limits:fact([]),questions_open:fact(0)},stores:Object.fromEntries(STORES.map(m=>[m,storeFacts(m,per[m])]))});
const clock=(x={})=>({day:"2027-02-16",stage:"building",words:"We are still building. No customer can order yet.",tasks:[],later:0,minutes:0,paused:false,yesterday:null,week:null,made_at:iso(-H),...x});
const todo=(ref,at,minutes,goal,steps,stores=[])=>({ref,at,minutes,goal,steps,stores,skill:"watch"});
const DECISIONS=[{id:"master:12",at:iso(-9*24*H),by_whom:"master",skill:"products",kind:"night_offer",store:"sa",what:"Showed a storage box first in Home",why:"Most opened product of its section",n:61,facts:{},undo:"The old order comes back tonight.",undone_at:null,outcome:{"7":"Opened 38 times instead of 21."}},
 {id:"master:14",at:iso(-3*24*H),by_whom:"master",skill:"offers",kind:"night_offer",store:"eg",what:"Shows a second product with the lunch box",why:"Bought together before",n:2,facts:{},undo:"The pair is not shown any more.",undone_at:null,outcome:{}},
 {id:"night:88",at:iso(-22*H),by_whom:"night",skill:"prices",kind:"night_price",store:"ae",what:"Lowered 3 prices",why:"A similar shop is cheaper",n:3,facts:{},undo:null,undone_at:null,outcome:{}},
 {id:"owner:9",at:iso(-30*H),by_whom:"owner",skill:"orders",kind:"release",store:"sa",what:"Sent an order on to Taager",why:"You pressed the button",n:null,facts:{},undo:null,undone_at:null,outcome:{}}];
const LEARNED=[{id:3,skill:"ads",store:"sa",says:"A video that shows the use in the first two seconds is watched longer.",cases:7,sure:"likely",source:"7 videos",seen_on:"2027-02-10",holds_until:"2027-05-10",lesson:false,key:"a",code:null},
 {id:4,skill:"products",store:null,says:"Kitchen products are opened more often in the evening.",cases:3,sure:"too_early",source:"3 evenings",seen_on:"2027-02-12",holds_until:"2027-05-12",lesson:false,key:"b",code:null}];
const SKILL_ROWS=[["research","Product research","Finds new products.","works"],["orders","Orders","Watches orders.","waits_orders"],["ads","Ads","Watches ads.","waits_ads"],["prices","Prices","Watches prices and comparisons.","works"]].map(([skill,name,does,state])=>({skill,name,does,state,reads:["The store's records"],test:"One invented case a week.",walled:false,alone:["Writes a task on your list"],tap:["Every change in a store"],never:["Spends money"]}));
const heldOrder=(m,ref)=>({[m]:{queue:[{id:"h-"+ref,order_ref:ref,reasons:["duplicate_order"],summary:{},created_at:iso(-2*H),customer:"c41f",undelivered_90d:0}],blacklist:[],rule:{window_days:90,confirm_at:1,refuse_at:2}}});
const openDesk=(f,x={})=>desk(x,{sa:{ordering:true,...f(1)},ae:{ordering:true,...f(.6)}});
const openFacts=(f,ads)=>Object.fromEntries([["sa",1],["ae",.6]].map(([m,k])=>[m,{ordering:fact({open:true,shown:true,test_window:null,quiet:false}),orders_today:fact(Math.round(f.today*k)),orders_30d:fact({placed:Math.round(f.month*k),delivered:Math.round(f.month*k*.62),shipped:Math.round(f.month*k*.2),refused:Math.round(f.month*k*.08)}),visits_yesterday:fact(Math.round(f.visits*k)),ads:fact(ads?{live:true,running:4,spent_yesterday_usd:Math.round(46*k)}:{live:false,running:0,spent_yesterday_usd:0})}]));
const learned={decisions:DECISIONS,knowledge:LEARNED,skills:SKILL_ROWS};
const open2=m=>m==="sa"||m==="ae";
const DAYS={
 "building":{home:m=>home(m,{catalogue_paused_since:iso(-90*H)}),says:/^2 things to do, about 12 minutes\.$/,master:{state:masterState(),...learned},
  today:clock({paused:true,minutes:12,tasks:[todo("plan:telegram","09:00",2,"Check that messages reach you",["/admin → Settings → Stores and ordering → Check now","A test message must arrive in Telegram"]),todo("task:7","10:30",10,"Read the three ad texts",["Open the document Claude sent you","Answer: good, or what to change"],["sa"])]})},
 "open-no-ads":{launched:true,home:m=>home(m,{checkout:open2(m)}),desk:openDesk(k=>({orders_today:Math.round(6*k),on_way_orders:Math.round(11*k),on_way_usd:88*k,earned_usd:210*k,received_usd:120*k,received_30_usd:120*k,expected_usd:90*k,last_payout:"2027-02-08"})),
  orders:Object.fromEntries(["sa","ae"].map(m=>[m,report(m,totals(31,26,20,14,2,1,44))])),quality:heldOrder("sa","SA-5520147"),held:{files:[],products:[]},says:/^2 things to do/,held_order:true,answers:"held",
  master:{state:masterState(openFacts({today:6,month:52,visits:140},false)),...learned},today:clock({stage:"open",words:"The first stores are open. No ads yet.",minutes:5,tasks:[todo("held","09:00",5,"Decide the waiting order",["/admin → Orders"],["sa"]),todo("plan:sync","10:00",20,"Run the Taager sync",["Chrome → Taager → the bookmark","/admin → Settings → Taager sync"])]})},
 "busy-ads":{on:true,launched:true,ads:true,home:m=>home(m,{checkout:open2(m)}),desk:openDesk(k=>({orders_today:Math.round(50*k),on_way_orders:Math.round(160*k),on_way_usd:1290*k,earned_usd:3100*k,received_usd:2050*k,received_30_usd:2050*k,expected_usd:1050*k,last_payout:"2027-02-12"}),{cases_open:9,cases_late:1,cases:CASES}),
  orders:Object.fromEntries(["sa","ae"].map(m=>[m,report(m,totals(341,290,231,160,22,6,820))])),quality:heldOrder("sa","SA-5520147"),stock:RUSH,held_order:true,answers:"held",
  problems:{open:["sa","ae"],problems:[{kind:"limit",store:null,detail:{why:"traffic",percent:72,level:70},since:iso(-H)}],usage:[{item:"traffic",used:3700,free_limit:5120,unit:"MB",period:"month",how:"estimate",at:iso(-H),note:null}],looks:[]},
  master:{state:masterState(openFacts({today:50,month:900,visits:2600},true)),...learned},today:clock({stage:"ads",words:"Ads are running in Saudi Arabia.",later:2,minutes:13,tasks:[todo("held","09:00",5,"Decide the waiting order",["/admin → Orders"],["sa"]),todo("cases","09:10",8,"Answer the open cases",["/admin → Orders"]),todo("task:31","13:00",8,"Look at yesterday's four ads",["/admin → Ads","Stop the one with a red word"],["sa"])]})},
 "store-down":{launched:true,home:m=>m==="ae"?null:home(m,{checkout:m==="sa",...(m==="sa"?{order_site:{...home(m).order_site,ok:false,hooks:{ok:false,active:0,inactive:1,paused_now:[],detail:"no ACTIVE Taager order hook (1 switched off)"}}}:{})}),desk:openDesk(k=>({orders_today:Math.round(3*k),on_way_orders:Math.round(9*k),expected_usd:60*k})),not_sent:NOT_SENT,
  problems:{open:["sa","ae"],problems:[{kind:"dry_order",store:"sa",detail:{why:"function"},since:iso(-H)}],usage:[],looks:[]},master:{state:masterState(openFacts({today:3,month:40,visits:90},false)),...learned},today:clock({stage:"open",words:"The first stores are open. No ads yet."})},
 "nothing":{home:m=>home(m),products:0,says:/^Nothing needs you today\. Enjoy your day\.$/,master:{state:masterState(),decisions:[],knowledge:[],skills:SKILL_ROWS},today:clock({words:"Nothing is planned for today."})},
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
  if(url.pathname==="/functions/v1/yawmiyati-owner")return route.fulfill({json:body.action==="master_ask"&&/order/.test(body.q)&&state.answers==="held"?{topic:"held",known:true,text:"1 order waits for you, in Saudi Arabia. The oldest since 2 hours.\nType orders: each waiting order has its two buttons.\n\nSource: the waiting orders, 16 Feb 09:00."}:body.action==="master_ask"?{topic:"now",known:true,text:"09:00 · 2 min · Check that messages reach you\n\nSource: today's list, 1 Jan 09:00."}:{sender:false}});
  if(url.pathname.endsWith("/rpc/owner_master")){if(body.p_what==="today"&&state.today!==undefined)return route.fulfill({json:state.today});return route.fulfill({json:(state.master||{})[body.p_what]??settings("owner_master",!!state.on)[body.p_what]??null});}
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
module.exports={isDatabase,STORES,COUNTRY,now,iso,H,shown,home,totals,report,GATE_LINES,LAUNCH,TEST_ORDERS,deskStore,desk,B,kase,CASES,MAIL,MORE,skus,stockStore,RUSH,NOT_SENT,HELD,STATES,DAYS,answer};
