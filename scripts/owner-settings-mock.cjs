/* MADE-UP answers of the settings functions for the owner-page checks (admin-simple-qa.cjs, owner-settings-qa.cjs): nothing connected and
   everything off, or everything on. No real amount, limit, key or address. */
const STORES=["sa","ae","om","eg","iq"];
const none={day:null,month:null},week=(x={})=>({orders:0,held:0,refused:0,robot_ok:0,robot_failed:0,robot_missing:0,robot_down:0,...x});
const TRACKING=["order_source","source_report","ga4","tiktok","feed_google","feed_snapchat","feed_tiktok","reconcile"];
module.exports=(fn,on=false,now=Date.now())=>({
 owner_order_safety:{decide_unanswered:false,remind_hours:1,decide_hours:2,robot_orders:on,robot_messages:on,robot_site_key:on?"made-up-public-key":null,judge_orders:1,refused_share:1,false_share:1,rules:[{key:"a",what:"A made-up limit",value:1,low:1,high:2}],week:week(on?{orders:62,held:2,refused:1,robot_ok:60,robot_failed:1}:{})},
 owner_tracking_settings:Object.fromEntries(TRACKING.map((k,i)=>[k,on&&i<3])),
 owner_channel_status:on?{linked:true,name:"Owner",bot:"ExampleBot",linked_at:new Date(now-864e5).toISOString(),form:true,questions:false,email:false,waiting:0,messages:1,log:[{at:new Date(now-36e5).toISOString(),you:true,via:"telegram",store:"sa",what:"Send to Taager",subject:"SA-1234567"}]}
  :{linked:false,name:null,bot:null,linked_at:null,form:false,questions:false,email:false,waiting:0,messages:0,log:[]},
 "yawmiyati-mail":{receive:on,sending:on,paid:false,limit:100,answers:on?4:0,week:on?{case:9,business:12,spam:30,doubt:2,code:3}:{},ready:true},
 owner_alert_status:{enabled:false,email:null,unsent:0},
 owner_ads_settings:{live:on,winner:false,posting:on,calendar_from:null,telegram:on,platforms:["snapchat","meta","tiktok"].map(channel=>({channel,mode:on&&channel!=="tiktok"?"creatify":"off",money:channel==="snapchat"?"credit":"own",credit_usd:null,credit_ends:null,credit_left:null,credit_over:false,read_at:null,failure:null,visitors:null})),
  limits:{snapchat:on?{day:10,month:100}:none,meta:none,tiktok:none,total:on?{day:10,month:100}:none},used:null,networks:{instagram:"off",facebook:"off",snapchat:"off",tiktok:"off"},gates:[{store:"iq",state:"checking",day:10,needed:3,right:0}]},
 owner_helper_week:!on?{on:false,asked:[],answers:[]}:{on:true,asked:[{store:"sa",kind:"question",words:"كيف الدفع لو انا مو في البيت",times:4},{store:"eg",kind:"question",words:"عندكم موقف سيارات قدام المخزن",times:1},{store:"iq",kind:"product",words:"بيانو كهربائي",times:2}],answers:[{id:"1",store:"sa",words:"فيه احد يستلم عني",answer:"يمكن لشخص آخر أن يستلم الطلب ويدفع عند الاستلام.",at:"2026-12-28T10:00:00Z"}]},
 owner_calendar:[["chinese_new_year","Chinese New Year","2027-02-06","2027-02-12",false],["ramadan","Ramadan","2027-02-08","2027-03-08",true],["eid_al_fitr","Eid al-Fitr","2027-03-09","2027-03-11",true],["eid_al_adha","Eid al-Adha","2027-05-16","2027-05-19",true]].map(([key,name,starts,ends,expected])=>({key,name,starts,ends,expected})),
 owner_rates:[["ae",3.6725],["eg",54],["iq",1515],["om",0.3845],["sa",3.75]].map(([store,per_usd])=>({store,per_usd,price_per_usd:per_usd,as_of:new Date(now-3*864e5).toISOString().slice(0,10)})),
 owner_price_rules:STORES.map((store,i)=>({store,smart:on&&i<2,payout_proven:on&&i===0,payout_per_usd:on&&i===0?1:null,currency:"XXX",real_above_percent:1,similar_above_percent:store==="sa"?1:null,days:30,real:on?3:0,similar:on&&store==="sa"?5:0,newest:on?"2027-01-01":null,pass:on?1:0,never_featured:on?2:0,
  alignment:{waits:on?(i<2?"done":"sync_not_fresh"):"paused",done_at:on&&i<2?new Date(now-864e5).toISOString():null,result:on&&i<2?{up:4,down:2}:null}})),
 owner_comparisons_import:{saved:false,real:3,similar:5,rules:1,left_out:{not_in_the_store:0,not_sure:2,delivery_not_stated:1,typing_error:0,too_old:0}},
 owner_stock_block:STORES.map(store=>({store,on,note:false,taken:"shipped",proven:false,read_at:on?new Date(now-2*36e5).toISOString():null,closed:0,low:0,products:[],unfilled:[]})),
}[fn]);
