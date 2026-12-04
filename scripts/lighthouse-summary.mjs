// Prints a compact Lighthouse summary plus the top findings that drive performance.
// Usage: node scripts/lighthouse-summary.mjs lh/*.report.json
import {readFileSync} from "node:fs";
const ids=["render-blocking-insight","render-blocking-resources","unused-javascript","uses-responsive-images","image-delivery-insight","largest-contentful-paint-element","lcp-discovery-insight","bootup-time","mainthread-work-breakdown","font-display-insight","label-content-name-mismatch","color-contrast","heading-order"];
for(const file of process.argv.slice(2)){
  const r=JSON.parse(readFileSync(file,"utf8"));const c=r.categories;const a=r.audits;
  const s=k=>Math.round((c[k]?.score??0)*100);
  console.log(`\n=== ${r.finalDisplayedUrl} | perf ${s("performance")} a11y ${s("accessibility")} bp ${s("best-practices")} seo ${s("seo")} | LCP ${a["largest-contentful-paint"]?.displayValue} TBT ${a["total-blocking-time"]?.displayValue} CLS ${a["cumulative-layout-shift"]?.displayValue} bytes ${Math.round((a["total-byte-weight"]?.numericValue??0)/1024)}KB`);
  // What the page asked for first, in order: when each request started and ended, its priority and size. The largest
  // image's "load delay" is the time it waited behind these.
  const reqs=(a["network-requests"]?.details?.items??[]).filter(x=>x.rendererStartTime!==undefined||x.networkRequestTime!==undefined)
    .sort((x,y)=>(x.networkRequestTime??x.rendererStartTime)-(y.networkRequestTime??y.rendererStartTime)).slice(0,16);
  if(reqs.length){
    console.log("  ## first requests (start→end ms, priority, KB, type)");
    for(const q of reqs){
      const u=String(q.url).replace(/^https?:\/\/[^/]+/,"").slice(0,90);
      console.log(`    ${Math.round(q.networkRequestTime??q.rendererStartTime)}→${Math.round(q.networkEndTime??0)} ${q.priority??""} ${Math.round((q.transferSize??0)/1024)}KB ${q.resourceType??""} ${u}`);
    }
  }
  for(const id of ids){
    const x=a[id]; if(!x||x.score===null||x.score>=0.9) continue;
    console.log(`  ## ${id} ${x.displayValue??""}`);
    const items=x.details?.items??[];
    for(const it of items.slice(0,6)){
      const o={};
      for(const k of ["url","wastedBytes","totalBytes","wastedMs","total","scripting","groupLabel","duration"]) if(it[k]!==undefined) o[k]=typeof it[k]==="number"?Math.round(it[k]):it[k];
      if(it.node?.snippet) o.node=it.node.snippet.slice(0,200);
      if(it.items) o.sub=JSON.stringify(it.items).slice(0,400);
      console.log("    "+JSON.stringify(o).slice(0,500));
    }
  }
}
