// How fast is the main picture of each page type on the live store? Lighthouse's slow phone, every page several times, the
// MIDDLE value counts: one unlucky run never warns, a page type that really got slower does (1 Jan 2027, SESSION-L.md).
//
//   LH=/path/to/lighthouse node scripts/main-picture.mjs --store sa [--runs 5] [--part 1/2] [--limit 2.5] [--out dir] [--base https://…]
//   … --pages "product heavy=eg/p/some-slug,home=eg"      your own list instead of the page types
//   … --no-warn                                           print only, never fail (for a before/after measurement)
//   node scripts/main-picture.mjs --selftest              the judgement alone, no network
//
// Read-only: it opens public pages. Every run starts with an empty browser, as a first visit does. The pages are taken in rounds
// (all pages once, then all pages again), so one bad minute on the network cannot hit all runs of one page.
import {execFile} from "node:child_process";
import {mkdirSync,readFileSync} from "node:fs";
import {createRequire} from "node:module";
const arg=(name,otherwise)=>{const i=process.argv.indexOf("--"+name);return i<0?otherwise:process.argv[i+1]??"";};
const has=name=>process.argv.includes("--"+name);

export const middle=xs=>{const v=[...xs].sort((a,b)=>a-b);return v.length?v.length%2?v[(v.length-1)/2]:(v[v.length/2-1]+v[v.length/2])/2:NaN;};
/** Slow only when the middle of at least three good runs is over the limit; too few good runs is said, and is not "fast". */
export const judge=(times,limitMs)=>times.length<3?"unknown":middle(times)>limitMs?"slow":"ok";

/** The apps' own browsers, where an ad's visitor lands: their name, a shorter window, and the address an ad gives. */
const APPS={
 snapchat:{height:660,query:"ScCid=test&utm_source=snapchat&utm_medium=paid",ua:"Mozilla/5.0 (Linux; Android 13; SM-A346E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36Snapchat/12.92.0.41 (SM-A346E; Android 13#A346EXXU5#33; gzip; )"},
 tiktok:{height:640,query:"ttclid=test&utm_source=tiktok&utm_medium=paid",ua:"Mozilla/5.0 (Linux; Android 13; SM-A346E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 trill_350003 BytedanceWebview/d8a21c6"},
 instagram:{height:690,query:"fbclid=test&utm_source=instagram&utm_medium=paid",ua:"Mozilla/5.0 (Linux; Android 13; SM-A346E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 340.0.0.22.109 Android"},
};

/** One address per page type. The product pages: the first with a picture cleaned by our studio and the first with Taager's own. */
export async function pageTypes(base,store){
 const read=async path=>{const r=await fetch(base+path);if(!r.ok)throw Error(path+" answered "+r.status);return r.json();};
 const rows=await read("/api/public/catalog?store="+store),sets=(await read("/api/public/offers?store="+store)).bundles??[];
 const own=rows.find(r=>String(r.image).startsWith("studio-")),taager=rows.find(r=>r.image&&!String(r.image).startsWith("studio-"));
 const p=r=>store+"/p/"+encodeURIComponent(r.slug),pages=[["home",store],["section",store+"/c/kitchen"],["search",store+"/search?q="+encodeURIComponent("مطبخ")]];
 if(own)pages.push(["product, cleaned picture",p(own)]);
 if(taager)pages.push(["product, Taager picture",p(taager)]);
 if(sets[0])pages.push(["set",store+"/set/"+encodeURIComponent(sets[0].slug)]);
 pages.push(["offers",store+"/offers"],["offers today",store+"/offers/today"],["cart, empty",store+"/cart"],["delivery and returns",store+"/info/shipping-returns"],["help",store+"/info/help"]);
 for(const app of Object.keys(APPS))pages.push([app+" ad, product",p(own??taager),app]);
 return pages.map(([name,path,app])=>({name,path,app}));
}

function once(url,app,file){
 const a=app?APPS[app]:null;
 const flags=[url,"--quiet","--chrome-flags=--headless=new --no-sandbox","--only-categories=performance","--output=json","--output-path="+file];
 if(a)flags.push("--emulated-user-agent="+a.ua,"--screenEmulation.mobile","--screenEmulation.width=412","--screenEmulation.height="+a.height,"--screenEmulation.deviceScaleFactor=1.75");
 return new Promise(done=>execFile(process.env.LH||"lighthouse",flags,{timeout:120000,maxBuffer:1<<26},error=>{
  if(error)return done(null);
  try{
   const r=JSON.parse(readFileSync(file,"utf8")),x=r.audits,item=x["largest-contentful-paint-element"]?.details?.items??[],m=x.metrics?.details?.items?.[0]??{};
   const reqs=x["network-requests"]?.details?.items??[],n=k=>x[k]?.numericValue;
   if(!(n("largest-contentful-paint")>0))return done(null);
   const before=reqs.filter(q=>q.networkRequestTime<(m.observedLargestContentfulPaint??0));
   done({lcp:n("largest-contentful-paint"),fcp:n("first-contentful-paint"),cls:n("cumulative-layout-shift")??0,tbt:n("total-blocking-time")??0,kb:(n("total-byte-weight")??0)/1024,perf:Math.round((r.categories.performance?.score??0)*100),
    answer:(reqs[0]?.networkEndTime??0)-(reqs[0]?.networkRequestTime??0),seen:m.observedLargestContentfulPaint??0,
    early:before.length,earlyKb:before.reduce((s,q)=>s+(q.transferSize??0)/1024,0),
    phases:(item[1]?.items??[]).map(p=>Math.round(p.timing)).join("/"),what:String(item[0]?.items?.[0]?.node?.snippet??"").replace(/\s+/g," ").slice(0,110)});
  }catch{done(null);}
 }));
}

async function main(){
 const root=createRequire(import.meta.url)("./brand-value.cjs").origin;
 const base=(arg("base",root)||root).replace(/\/$/,""),store=arg("store","sa"),runs=Number(arg("runs","5")),limit=Number(arg("limit","2.5"))*1000,out=arg("out","lh");
 const own=arg("pages","");
 let pages=own?own.split(",").map(s=>{const [name,...rest]=s.trim().split("="),app=Object.hasOwn(APPS,rest.at(-1))&&rest.length>1?rest.pop():undefined,path=rest.join("=");return {name,path,app};}).filter(p=>p.path.split(/[/?]/)[0]===store):await pageTypes(base,store);
 const [part,of]=arg("part","1/1").split("/").map(Number);pages=pages.filter((_,i)=>i%of===part-1);
 mkdirSync(out,{recursive:true});
 const got=pages.map(()=>[]);
 for(let run=1;run<=runs;run++)for(const [i,p] of pages.entries()){
  const url=base+"/"+p.path+(p.app?"?"+APPS[p.app].query:""),r=await once(url,p.app,`${out}/${store}-${part}-${i}-${run}.json`);
  if(r)got[i].push(r);else console.log("no result: "+p.path+" run "+run);
 }
 let slow=0,unknown=0;
 console.log("store | page type | main picture, middle (all runs), s | first paint s | jump, worst | KB | server answer ms | asked for before it | verdict");
 for(const [i,p] of pages.entries()){
  const g=got[i],verdict=judge(g.map(r=>r.lcp),limit),s=ms=>(ms/1000).toFixed(2),mid=k=>middle(g.map(r=>r[k]));
  if(verdict==="slow")slow++;if(verdict==="unknown")unknown++;
  if(!g.length){console.log(`ROW ${store} | ${p.name} | no run worked | ${p.path}`);continue;}
  console.log(`ROW ${store} | ${p.name} | ${s(mid("lcp"))} (${g.map(r=>s(r.lcp)).join(" ")}) | ${s(mid("fcp"))} | ${Math.max(...g.map(r=>r.cls)).toFixed(3)} | ${Math.round(mid("kb"))} | ${Math.round(mid("answer"))} | ${Math.round(mid("early"))} files ${Math.round(mid("earlyKb"))} KB | ${verdict}`);
  console.log(`    ${p.path} · perf ${mid("perf")} · seen at ${g.map(r=>Math.round(r.seen)).join(" ")} ms · waiting/delay/load/draw ${g.map(r=>r.phases).join(" ")} · ${g[0].what}`);
  if(verdict==="slow")console.log(`::warning title=Main picture slow::${store}, ${p.name}: ${s(mid("lcp"))} s is the middle of ${g.length} runs (limit ${s(limit)} s), ${p.path}`);
 }
 console.log(slow||unknown?`${slow} page types over ${limit/1000} s, ${unknown} not measured`:`every page type under ${limit/1000} s`);
 if((slow||unknown)&&!has("no-warn"))process.exitCode=1;
}
function selftest(){
 const is=(a,b,what)=>{if(a!==b)throw Error(`${what}: ${a}, expected ${b}`);};
 is(judge([2000,2100,4900,2050,2080],2500),"ok","one unlucky run");is(judge([2600,2700,2100,2650,2000],2500),"slow","three of five slow");
 is(judge([2400,2400],2500),"unknown","too few runs");is(judge([],2500),"unknown","no run");is(middle([4,1,3,2]),2.5,"even number of runs");
 console.log("main-picture: judgement correct");
}
if(process.argv[1]?.endsWith("main-picture.mjs")){if(has("selftest"))selftest();else await main();}
