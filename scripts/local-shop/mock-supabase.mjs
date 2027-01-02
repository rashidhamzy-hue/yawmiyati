// A stand-in for the database's public functions, answering from scripts/local-shop/fixtures (README.md beside this file).
// The local storefront is pointed at it, so local screenshots and Lighthouse runs never touch the real database.
//   node scripts/local-shop/mock-supabase.mjs            (port 54399)
//   DAILY_COUNT='{"ae":1,"om":2,"iq":3}'                 trims (or, for a store without offers, borrows and re-prices
//                                                         nothing: it only trims) the day's offers per store
//   NOT_FEATURED='slug-a,slug-b'                         marks those products "not featured" in every answer
//   FIXTURES=fixtures-big                                another folder of answers (a name beside this file, or a path). A folder
//                                                         holding public_catalog.<store>.json (the whole catalogue in one file,
//                                                         made by make-big-fixtures.mjs) is paged by p_limit / p_offset exactly as
//                                                         the real function pages it, and any product of it has a page and a detail.
//   LOCAL_PICTURES=1                                     every product picture is a local placeholder served from here (no request
//                                                         to the supplier's media host or to the real bucket): for speed runs.
//   SLOW_MS=40                                           waits that long before each answer (a stand-in for the database's distance)
import {createServer as createHttp} from "node:http";
import {createServer as createHttps} from "node:https";
import {existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {dirname,isAbsolute,join} from "node:path";
import {deflateSync} from "node:zlib";
import {fileURLToPath} from "node:url";
const here=dirname(fileURLToPath(import.meta.url));
const chosen=process.env.FIXTURES||"fixtures";
const dir=isAbsolute(chosen)?chosen:existsSync(join(here,chosen))?join(here,chosen):join(process.cwd(),chosen);
if(!existsSync(dir)){console.error("[mock] no such fixtures folder: "+dir);process.exit(1);}
const localPictures=process.env.LOCAL_PICTURES==="1";
const slowMs=Number(process.env.SLOW_MS||0);
const port=Number(process.env.PORT||54399);
const dailyCount=JSON.parse(process.env.DAILY_COUNT||"{}");
const notFeatured=new Set((process.env.NOT_FEATURED||"").split(",").map(s=>s.trim()).filter(Boolean));
const read=name=>existsSync(join(dir,name))?JSON.parse(readFileSync(join(dir,name),"utf8")):undefined;
const soon=()=>new Date(Date.now()+6*3_600_000).toISOString();
const flag=row=>notFeatured.has(row.slug)?{...row,not_featured:true}:row;
// LOCAL_PICTURES: a picture id becomes a studio id made from it, and studio pictures are answered below from memory.
const md5=s=>createHash("md5").update(s).digest("hex");
const localId=id=>{const h=md5(String(id));return `studio-${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20,32)}.jpg`;};
const pic=id=>localPictures&&typeof id==="string"&&!id.startsWith("studio-")?localId(id):id;
// The public row's own facts of an offer (2 Jan 2027): from how many pieces and at what price (`from_quantity`, `from_price_minor`), and how many
// pieces a ready set holds. Fixtures read before those fields existed carry only `offer: true`: the row then gets the first step of its
// own page (the page file, else the derived page's figures), so a card and its page always agree here as they do in the database.
// The old fixtures mark most products as offers; OFFER_EVERY=4 (default) keeps every fourth of those without a page file, 1 keeps all.
const offerEvery=Math.max(1,Number(process.env.OFFER_EVERY||4));
const hash=t=>{let h=0;for(const c of String(t))h=(h*31+c.charCodeAt(0))>>>0;return h;};
const derivedSteps=price=>{const step=price>=1e6?500_000:price>=5_000?1000:500,round=v=>Math.max(step,Math.round(v/step)*step);return [{quantity:2,price_minor:round(price*1.8)},{quantity:3,price_minor:round(price*2.5)}];};
function stepsOf(store,r){
 const page=store?read(`public_product_page.${store}.${r.slug}.json`):undefined;
 if(page)return Array.isArray(page.quantity_offers)?page.quantity_offers:[];
 return r.offer&&r.kind!=="bundle"&&hash(r.slug)%offerEvery===0?derivedSteps(Number(r.sale_price_minor??r.price_minor)):[];
}
const facts=(r,store)=>{
 if(r.from_quantity!==undefined||!store)return r;
 const first=stepsOf(store,r)[0],one=Number(r.sale_price_minor??r.price_minor);
 const from=first&&first.price_minor<first.quantity*one?{from_quantity:first.quantity,from_price_minor:first.price_minor}:{};
 return {...r,offer:!!from.from_quantity,...from,...(r.kind==="bundle"&&!r.pieces?{pieces:2+hash(r.slug)%3}:{})};
};
const row=(r,store)=>flag(facts({...r,...(r.sale_ends_at?{sale_ends_at:soon()}:{}),...(r.image?{image:pic(r.image)}:{})},store));
// A whole catalogue in one file (a generated folder): read once, kept in the real function's order (slug, listing id).
const whole=new Map();
function wholeCatalog(store){
 if(!/^[a-z]{2}$/.test(String(store)))return null;
 if(!whole.has(store)){
  const rows=read(`public_catalog.${store}.json`);
  whole.set(store,Array.isArray(rows)?{rows:[...rows].sort((a,b)=>a.slug<b.slug?-1:a.slug>b.slug?1:a.listing_id<b.listing_id?-1:1),bySlug:new Map(rows.map(r=>[r.slug,r]))}:null);
 }
 return whole.get(store);
}
// The real function's own limits: p_limit 1 to 100 (50 when absent), p_offset 0 to 10,000.
const clamp=(v,lo,hi,d)=>Math.min(Math.max(Number.isFinite(Number(v??d))?Math.trunc(Number(v??d)):d,lo),hi);
// A generated product has no page file: its page is one of the store's real pages with this product's own facts
// (id, title, section, price, three placeholder pictures). The text under the title is the real page's.
const templates=new Map();
function template(store,kind){
 const id=store+kind;
 if(!templates.has(id)){
  const name=readdirSync(dir).filter(f=>f.startsWith(`${kind}.${store}.`)).sort()[0];
  templates.set(id,name?JSON.parse(readFileSync(join(dir,name),"utf8")):null);
 }
 return templates.get(id);
}
// The small folder (catalogue in pages): any product of those pages gets a derived page too, with its own picture, so a
// walk can open the cheapest or the dearest product of a store and not only the two that have a page file.
const paged=new Map();
function pagedRow(store,slug){
 if(!/^[a-z]{2}$/.test(String(store)))return undefined;
 if(!paged.has(store))paged.set(store,new Map(readdirSync(dir).filter(f=>new RegExp(`^public_catalog\\.${store}\\.\\d+\\.json$`).test(f)).flatMap(f=>JSON.parse(readFileSync(join(dir,f),"utf8"))).map(r=>[r.slug,r])));
 return paged.get(store).get(slug);
}
// A product of the day's offers that is on none of the catalogue pages: its row is made from the offer itself (today's price as a running lower price).
function dailyRow(store,slug){
 const o=(read(`public_daily_offers.${store}.json`)?.offers??[]).find(x=>x.slug===slug),any=paged.get(store)?.values().next().value;
 return o?{listing_id:o.listing_id,slug:o.slug,title:o.title,image:o.image??null,currency:any?.currency,approved_category_slugs:o.category?[o.category]:[],offer:false,
  price_minor:String(o.was_price_minor??o.price_minor),sale_price_minor:o.was_price_minor?o.price_minor:null,was_price_minor:o.was_price_minor??null}:undefined;
}
const anyRow=(store,slug)=>wholeCatalog(store)?.bySlug.get(slug)??pagedRow(store,slug)??dailyRow(store,slug);
function derivedPage(store,slug){
 const r=anyRow(store,slug),t=template(store,"public_product_page");
 if(!r||!t)return null;
 const price=Number(r.price_minor),step=price>=1e6?500_000:price>=5_000?1000:500;
 const round=v=>Math.max(step,Math.round(v/step)*step);
 return {...t,listing_id:r.listing_id,category:r.approved_category_slugs?.[0]??null,videos:[],colours:null,bundle:[],
  images:!wholeCatalog(store)&&r.image?[{id:r.image,alt:r.title}]:[0,1,2].map(i=>({id:localId(r.slug+":"+i),alt:r.title})),
  sale:r.sale_price_minor?{price_minor:r.sale_price_minor,ends_at:soon(),was_price_minor:r.was_price_minor??null}:null,
  quantity_offers:stepsOf(store,r),
  page:{...t.page,title:r.title,seo:{...t.page.seo,title:r.title.slice(0,60),description:`${r.title}: ${t.page.seo.description}`.slice(0,150)}}};
}
function derivedDetail(store,slug){
 const r=anyRow(store,slug),t=template(store,"public_catalog_detail");
 if(!r)return null;
 return [{listing_id:r.listing_id,slug:r.slug,title:r.title,description:t?.[0]?.description??r.title,price_minor:r.price_minor,currency:r.currency}];
}
const pagePictures=p=>p&&localPictures&&Array.isArray(p.images)?{...p,images:p.images.map(i=>({...i,id:pic(i.id)}))}:p;
const answers={
 public_catalog:b=>{
  const big=wholeCatalog(b.p_store);
  if(big){const offset=clamp(b.p_offset,0,10_000,0);return big.rows.slice(offset,offset+clamp(b.p_limit,1,100,50)).map(r=>row(r,b.p_store));}
  return (read(`public_catalog.${b.p_store}.${b.p_offset??0}.json`)??[]).map(r=>row(r,b.p_store));
 },
 public_store_offers:b=>read(`public_store_offers.${b.p_store}.json`)??null,
 public_market_facts:b=>read(`public_market_facts.${b.p_store}.json`)??null,
 public_daily_offers:b=>{
  const d=read(`public_daily_offers.${b.p_store}.json`);
  if(!d||!Array.isArray(d.offers))return null;
  const now=new Date(),n=dailyCount[b.p_store];
  const offers=(n===undefined?d.offers:d.offers.slice(0,n)).map(flag).map(o=>o.image?{...o,image:pic(o.image)}:o);
  return offers.length?{...d,offers,day:now.toISOString().slice(0,10),weekday:now.getDay(),starts_at:new Date(Date.now()-18*3_600_000).toISOString(),ends_at:soon()}:null;
 },
 public_product_page:b=>pagePictures(read(`public_product_page.${b.p_store}.${b.p_slug}.json`)??derivedPage(b.p_store,b.p_slug)),
 public_catalog_detail:b=>read(`public_catalog_detail.${b.p_store}.${b.p_slug}.json`)??derivedDetail(b.p_store,b.p_slug)??[],
 // Pages that are not on sale (product-status.ts): from a fixture, else what the database says of an address it never had.
 public_product_status:b=>read(`public_product_status.${b.p_store}.${b.p_slug}.json`)??(anyRow(b.p_store,b.p_slug)?{state:"live"}:{state:"unknown"}),
 // The database's own search (migration 20261204090000), in its shape: listing_id, slug, title, price_minor, currency,
 // relevance (100 the title itself, 75 the title starts with it, 55 the title holds it, 25 only the page's text holds it),
 // best first, then slug; p_limit 1 to 60 (24 when absent); a word under 2 or over 120 characters is refused.
 // SEARCH_FAIL=1 makes it fail, to try the storefront's fallback.
 public_catalog_search:b=>{
  const q=String(b.p_query??"").trim().toLowerCase();
  if(process.env.SEARCH_FAIL==="1"||q.length<2||q.length>120)return {__status:400,code:"22023",message:"invalid_public_catalog_search"};
  const rows=wholeCatalog(b.p_store)?.rows??[0,50,100,150,200,250].flatMap(o=>read(`public_catalog.${b.p_store}.${o}.json`)??[]);
  const text=r=>{const d=read(`public_catalog_detail.${b.p_store}.${r.slug}.json`);return String(d?.[0]?.description??"").toLowerCase();};
  const small=rows.length<=400;
  return rows.map(r=>{const t=String(r.title).toLowerCase();return {r,score:t===q?100:t.startsWith(q)?75:t.includes(q)?55:small&&text(r).includes(q)?25:0};})
   .filter(x=>x.score>0).sort((a,b2)=>b2.score-a.score||(a.r.slug<b2.r.slug?-1:a.r.slug>b2.r.slug?1:a.r.listing_id<b2.r.listing_id?-1:1))
   .slice(0,clamp(b.p_limit,1,60,24)).map(({r,score})=>({listing_id:r.listing_id,slug:r.slug,title:r.title,price_minor:r.price_minor,currency:r.currency,relevance:score}));
 },
 // CHECKOUT_ON=1 draws the order form locally (nothing is ever sent: there is no order function here).
 // ORDER_STATUS=delivered shows every order as delivered (the rating is asked then); without it an order has just been placed.
 public_order_status:b=>{
  const path=["placed","confirmed","shipped","delivered"],now=path.includes(process.env.ORDER_STATUS)?process.env.ORDER_STATUS:"placed";
  return {order_number:b.p_order_number,status:now,steps:path.slice(0,path.indexOf(now)+1).map((status,i)=>({status,at:new Date(Date.now()-(4-i)*86_400_000).toISOString()}))};
 },
 public_rate_order:b=>b.p_stars>=1&&b.p_stars<=5?"ok":"no",
 order_checkout_state:b=>process.env.CHECKOUT_ON==="1"?{market:b.p_store,checkout:true}:{market:b.p_store,checkout:false,why:process.env.CHECKOUT_WHY==="sync"?"sync":"off"},
};
// The storefront only accepts an https database address: TLS_KEY and TLS_CERT (a local self-signed pair, see README) turn it on.
const tls=process.env.TLS_KEY&&process.env.TLS_CERT?{key:readFileSync(process.env.TLS_KEY),cert:readFileSync(process.env.TLS_CERT)}:null;
// Studio pictures (our own bucket): each file is read from the real bucket ONCE and kept in scripts/local-shop/.pictures
// (never committed), so repeated local pictures cost no egress. PICTURES=off (CI) reads nothing and answers a grey square.
const pictures=join(dirname(fileURLToPath(import.meta.url)),".pictures"),STUDIO="/storage/v1/object/public/product-media/studio/";
const GREY=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/+z5fwAIPQM3q1dZ3wAAAABJRU5ErkJggg==","base64");
// Local placeholder pictures (LOCAL_PICTURES=1): made here once, eight tints, 360 px and 800 px, with enough grain to
// weigh about what a product photo weighs (roughly 20 KB and 90 KB). They are PNG files; nothing is read from anywhere.
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc=buf=>{let c=0xffffffff;for(const b of buf)c=CRC[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0;};
const chunk=(type,data)=>{const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const body=Buffer.concat([Buffer.from(type),data]);const sum=Buffer.alloc(4);sum.writeUInt32BE(crc(body));return Buffer.concat([len,body,sum]);};
function placeholder(size,tint){
 const hue=[[214,92,74],[66,133,180],[96,160,110],[205,160,70],[150,110,180],[90,170,170],[200,120,150],[120,120,130]][tint%8];
 const raw=Buffer.alloc(size*(size*3+1));let seed=size*31+tint*7+1,at=0;
 const noise=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};
 for(let y=0;y<size;y++){
  raw[at++]=0;
  for(let x=0;x<size;x++){
   const dx=(x-size/2)/(size*0.3),dy=(y-size/2)/(size*0.36),inside=dx*dx+dy*dy<1;
   // A soft object on a near-white ground; the grain inside the object is what gives the file a photo's weight.
   const shade=inside?0.75+0.25*(1-dx*dx-dy*dy):1,grain=inside&&x%4===0&&y%4===0?(noise()-0.5)*24:0;
   for(let c=0;c<3;c++)raw[at++]=Math.max(0,Math.min(255,Math.round(inside?hue[c]*shade+grain:246-(y/size)*6)));
  }
 }
 const head=Buffer.alloc(13);head.writeUInt32BE(size,0);head.writeUInt32BE(size,4);head[8]=8;head[9]=2;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",head),chunk("IDAT",deflateSync(raw,{level:6})),chunk("IEND",Buffer.alloc(0))]);
}
const placeholders=new Map();
function localPicture(name,res){
 const small=name.startsWith("360/"),tint=parseInt(name.slice(small?4:0,small?5:1),16)||0,id=(small?"s":"l")+(tint%8);
 if(!placeholders.has(id))placeholders.set(id,placeholder(small?360:800,tint));
 res.writeHead(200,{"content-type":"image/png","cache-control":"max-age=86400"});res.end(placeholders.get(id));
}
async function picture(path,res){
 const name=path.slice(STUDIO.length);
 if(!/^(360\/)?[0-9a-f-]{36}\.jpg$/.test(name)){res.writeHead(404);res.end();return;}
 if(localPictures){localPicture(name,res);return;}
 const file=join(pictures,name.replace("/","_"));
 if(existsSync(file)){res.writeHead(200,{"content-type":"image/jpeg","cache-control":"max-age=86400"});res.end(readFileSync(file));return;}
 if(process.env.PICTURES==="off"){res.writeHead(200,{"content-type":"image/png"});res.end(GREY);return;}
 try{
  const real=await fetch("https://skhtunkknshvolturqlm.supabase.co"+path);
  if(!real.ok)throw Error(String(real.status));
  const bytes=Buffer.from(await real.arrayBuffer());mkdirSync(pictures,{recursive:true});writeFileSync(file,bytes);
  console.log("[mock] picture kept (read once):",name,bytes.length);
  res.writeHead(200,{"content-type":"image/jpeg","cache-control":"max-age=86400"});res.end(bytes);
 }catch(e){console.log("[mock] picture not read:",name,String(e));res.writeHead(200,{"content-type":"image/png"});res.end(GREY);}
}
// GET /__counts answers how many times each function was asked and the bytes sent since the last GET /__counts?reset=1
// (the speed harness reads it to say what one page costs the database).
const counts={},bytes={},orders=[];
const handler=(req,res)=>{
 const pathname=new URL(req.url,"http://x").pathname;
 if(pathname==="/__counts"){
  res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify({counts,bytes}));
  if(new URL(req.url,"http://x").searchParams.get("reset")==="1"){for(const k of Object.keys(counts))delete counts[k];for(const k of Object.keys(bytes))delete bytes[k];}
  return;
 }
 if(pathname.startsWith(STUDIO)){void picture(pathname,res);return;}
 const cors={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"POST,GET,OPTIONS"};
 if(req.method==="OPTIONS"){res.writeHead(204,cors);res.end();return;}
 let body="";req.on("data",c=>body+=c);req.on("end",()=>{
  // An order (28 Dec 2026): nothing is stored or sent. It answers with the total the page asked for, so a whole order can be walked through.
  // The first order with "9999" in its address is told that the price changed; GET /__orders lists what was sent.
  if(pathname==="/__orders"){res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify(orders));return;}
  if(pathname==="/functions/v1/yawmiyati-order"){
   let o={};try{o=JSON.parse(body);}catch{/* empty */}
   orders.push(o);const total=Number(o.expected_total_minor)||0,dear=/9999/.test(o.form?.address??"")&&orders.filter(x=>/9999/.test(x.form?.address??"")).length===1;
   res.writeHead(200,{...cors,"content-type":"application/json; charset=utf-8"});
   res.end(JSON.stringify(dear?{status:"price_changed",quote:{subtotal_minor:total,delivery_minor:1000,total_minor:total+1000}}
    :{status:"ok",order_number:String(o.market).toUpperCase()+"-"+(1000000+orders.length),event_id:o.event_id,next:"call",subtotal_minor:total,delivery_minor:0,total_minor:total,slugs:[],pieces:1}));
   return;
  }
  const fn=/^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(new URL(req.url,"http://x").pathname)?.[1];
  let args={};try{args=JSON.parse(body||"{}");}catch{/* empty */}
  const make=fn&&answers[fn];
  if(process.env.QUIET!=="1")console.log(make?"[mock]":"[mock] not answered:",fn??req.url,JSON.stringify(args).slice(0,90));
  counts[fn??"other"]=(counts[fn??"other"]??0)+1;
  const send=()=>{
   const answer=make?make(args):null,status=answer&&answer.__status?answer.__status:200;
   const text=JSON.stringify(status===200?answer:{code:answer.code,message:answer.message});
   bytes[fn??"other"]=(bytes[fn??"other"]??0)+Buffer.byteLength(text);
   res.writeHead(status,{...cors,"content-type":"application/json; charset=utf-8"});res.end(text);
  };
  if(slowMs>0)setTimeout(send,slowMs);else send();
 });
};
(tls?createHttps(tls,handler):createHttp(handler)).listen(port,"127.0.0.1",()=>console.log("[mock] public functions on "+(tls?"https":"http")+"://127.0.0.1:"+port+" from "+dir+(localPictures?" (local placeholder pictures)":"")));
