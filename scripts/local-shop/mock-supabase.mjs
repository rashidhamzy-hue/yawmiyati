// A stand-in for the database's public functions, answering from scripts/local-shop/fixtures (README.md beside this file).
// The local storefront is pointed at it, so local screenshots and Lighthouse runs never touch the real database.
//   node scripts/local-shop/mock-supabase.mjs            (port 54399)
//   DAILY_COUNT='{"ae":1,"om":2,"iq":3}'                 trims (or, for a store without offers, borrows and re-prices
//                                                         nothing: it only trims) the day's offers per store
//   NOT_FEATURED='slug-a,slug-b'                         marks those products "not featured" in every answer
import {createServer as createHttp} from "node:http";
import {createServer as createHttps} from "node:https";
import {existsSync,readFileSync} from "node:fs";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
const dir=join(dirname(fileURLToPath(import.meta.url)),"fixtures");
const port=Number(process.env.PORT||54399);
const dailyCount=JSON.parse(process.env.DAILY_COUNT||"{}");
const notFeatured=new Set((process.env.NOT_FEATURED||"").split(",").map(s=>s.trim()).filter(Boolean));
const read=name=>existsSync(join(dir,name))?JSON.parse(readFileSync(join(dir,name),"utf8")):undefined;
const soon=()=>new Date(Date.now()+6*3_600_000).toISOString();
const flag=row=>notFeatured.has(row.slug)?{...row,not_featured:true}:row;
const answers={
 public_catalog:b=>(read(`public_catalog.${b.p_store}.${b.p_offset??0}.json`)??[]).map(r=>flag(r.sale_ends_at?{...r,sale_ends_at:soon()}:r)),
 public_store_offers:b=>read(`public_store_offers.${b.p_store}.json`)??null,
 public_market_facts:b=>read(`public_market_facts.${b.p_store}.json`)??null,
 public_daily_offers:b=>{
  const d=read(`public_daily_offers.${b.p_store}.json`);
  if(!d||!Array.isArray(d.offers))return null;
  const now=new Date(),n=dailyCount[b.p_store];
  const offers=(n===undefined?d.offers:d.offers.slice(0,n)).map(flag);
  return offers.length?{...d,offers,day:now.toISOString().slice(0,10),weekday:now.getDay(),starts_at:new Date(Date.now()-18*3_600_000).toISOString(),ends_at:soon()}:null;
 },
 public_product_page:b=>read(`public_product_page.${b.p_store}.${b.p_slug}.json`)??null,
 public_catalog_detail:b=>read(`public_catalog_detail.${b.p_store}.${b.p_slug}.json`)??null,
 // CHECKOUT_ON=1 draws the order form locally (nothing is ever sent: there is no order function here).
 order_checkout_state:b=>process.env.CHECKOUT_ON==="1"?{market:b.p_store,checkout:true}:{market:b.p_store,checkout:false},
};
// The storefront only accepts an https database address: TLS_KEY and TLS_CERT (a local self-signed pair, see README) turn it on.
const tls=process.env.TLS_KEY&&process.env.TLS_CERT?{key:readFileSync(process.env.TLS_KEY),cert:readFileSync(process.env.TLS_CERT)}:null;
const handler=(req,res)=>{
 const cors={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"POST,GET,OPTIONS"};
 if(req.method==="OPTIONS"){res.writeHead(204,cors);res.end();return;}
 let body="";req.on("data",c=>body+=c);req.on("end",()=>{
  const fn=/^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(new URL(req.url,"http://x").pathname)?.[1];
  let args={};try{args=JSON.parse(body||"{}");}catch{/* empty */}
  const make=fn&&answers[fn];
  console.log(make?"[mock]":"[mock] not answered:",fn??req.url,JSON.stringify(args).slice(0,90));
  res.writeHead(200,{...cors,"content-type":"application/json; charset=utf-8"});
  res.end(JSON.stringify(make?make(args):null));
 });
};
(tls?createHttps(tls,handler):createHttp(handler)).listen(port,"127.0.0.1",()=>console.log("[mock] public functions on "+(tls?"https":"http")+"://127.0.0.1:"+port));
