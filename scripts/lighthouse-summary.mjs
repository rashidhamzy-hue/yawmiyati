// Prints a compact Lighthouse summary plus the top findings that drive performance.
// Usage: node scripts/lighthouse-summary.mjs lh/*.report.json
import {readFileSync} from "node:fs";
const ids=["render-blocking-insight","render-blocking-resources","unused-javascript","uses-responsive-images","image-delivery-insight","largest-contentful-paint-element","lcp-discovery-insight","bootup-time","mainthread-work-breakdown","font-display-insight","label-content-name-mismatch","color-contrast","heading-order"];
for(const file of process.argv.slice(2)){
  const r=JSON.parse(readFileSync(file,"utf8"));const c=r.categories;const a=r.audits;
  const s=k=>Math.round((c[k]?.score??0)*100);
  console.log(`\n=== ${r.finalDisplayedUrl} | perf ${s("performance")} a11y ${s("accessibility")} bp ${s("best-practices")} seo ${s("seo")} | LCP ${a["largest-contentful-paint"]?.displayValue} TBT ${a["total-blocking-time"]?.displayValue} CLS ${a["cumulative-layout-shift"]?.displayValue} bytes ${Math.round((a["total-byte-weight"]?.numericValue??0)/1024)}KB`);
  // Always: what the LCP element is and where its time goes (TTFB, load delay, load time, render delay), and the
  // other paint timings. Artifacts cannot be downloaded everywhere, so the job log must carry the diagnosis.
  const snip=v=>JSON.stringify(v??null,(k,x)=>k==="boundingRect"||k==="lhId"||k==="path"?undefined:x).slice(0,700);
  console.log(`  FCP ${a["first-contentful-paint"]?.displayValue} SI ${a["speed-index"]?.displayValue} TTFB ${Math.round(a["server-response-time"]?.numericValue??0)} ms`);
  console.log("  LCP element: "+snip(a["largest-contentful-paint-element"]?.details?.items));
  console.log("  LCP breakdown: "+snip(a["lcp-breakdown-insight"]?.details?.items??a["lcp-phases-insight"]?.details?.items));
  console.log("  CLS culprits: "+snip((a["layout-shifts"]?.details?.items??a["cls-culprits-insight"]?.details?.items??[]).slice(0,3)));
  // The first requests in order (when each started and ended, its size and priority): shows what stands before the first paint.
  const net=(a["network-requests"]?.details?.items??[]).slice().sort((x,y)=>(x.networkRequestTime??0)-(y.networkRequestTime??0));
  const t0=net[0]?.networkRequestTime??0;
  for(const n of net.slice(0,22))console.log(`    net ${Math.round((n.networkRequestTime??0)-t0)}-${Math.round((n.networkEndTime??0)-t0)} ms ${n.resourceType} ${n.priority} ${Math.round((n.transferSize??0)/1024)}KB ${String(n.url).replace(/^https:\/\/[^/]+/,"").slice(0,90)}`);
  const m=a["metrics"]?.details?.items?.[0]??{};
  console.log(`  observed: FCP ${m.observedFirstContentfulPaint} LCP ${m.observedLargestContentfulPaint} DCL ${m.observedDomContentLoaded} load ${m.observedLoad} | simulated FCP ${Math.round(m.firstContentfulPaint??0)} LCP ${Math.round(m.largestContentfulPaint??0)}`);
  console.log("  render-blocking: "+snip(a["render-blocking-insight"]?.details?.items??a["render-blocking-resources"]?.details?.items));
  console.log("  main thread: "+snip((a["mainthread-work-breakdown"]?.details?.items??[]).slice(0,5))+" bootup "+snip((a["bootup-time"]?.details?.items??[]).slice(0,4)));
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
