// Prints a compact Lighthouse summary plus the top findings that drive performance.
// Usage: node scripts/lighthouse-summary.mjs lh/*.report.json
import {readFileSync} from "node:fs";
const ids=["layout-shifts","cls-culprits-insight","render-blocking-insight","render-blocking-resources","unused-javascript","uses-responsive-images","image-delivery-insight","largest-contentful-paint-element","lcp-discovery-insight","bootup-time","mainthread-work-breakdown","font-display-insight","label-content-name-mismatch","color-contrast","heading-order"];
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
  // Simulated (scored) vs observed timings, and how much the page asked for: under the simulated slow phone every
  // request shares one connection, so the number and size of early requests decide the LCP image's "load delay".
  const m=a["metrics"]?.details?.items?.[0]??{};
  const all=a["network-requests"]?.details?.items??[];
  const kinds={};for(const q of all){const k=q.resourceType??"?";kinds[k]=kinds[k]??{n:0,kb:0};kinds[k].n++;kinds[k].kb+=Math.round((q.transferSize??0)/1024);}
  console.log(`  ## timings FCP ${Math.round(m.firstContentfulPaint??0)} (observed ${Math.round(m.observedFirstContentfulPaint??0)}) LCP ${Math.round(m.largestContentfulPaint??0)} (observed ${Math.round(m.observedLargestContentfulPaint??0)}) SI ${Math.round(m.speedIndex??0)} | requests ${all.length} ${JSON.stringify(kinds)}`);
  // A page that blocks (over 100 ms): which tasks, when, from which file, and where the main thread's time went (30 Dec 2026).
  if((a["total-blocking-time"]?.numericValue??0)>100){
    const tail=u=>String(u??"").replace(/^https?:\/\/[^/]+/,"").slice(-46);
    console.log(`  ## blocking: interactive at ${Math.round(m.interactive??0)} ms, observed load ${Math.round(m.observedLoad??0)} ms`);
    console.log("    long tasks (start+length ms): "+(a["long-tasks"]?.details?.items??[]).slice(0,10).map(t=>Math.round(t.startTime)+"+"+Math.round(t.duration)+" "+tail(t.url)).join(" ; "));
    console.log("    by file (ms): "+(a["bootup-time"]?.details?.items??[]).slice(0,6).map(t=>Math.round(t.total)+" "+tail(t.url)).join(" ; "));
    console.log("    main thread (ms): "+(a["mainthread-work-breakdown"]?.details?.items??[]).map(t=>t.groupLabel+" "+Math.round(t.duration)).join(", "));
  }
  const dep=a["network-dependency-tree-insight"]?.details?.items??[];
  const chain=(nodes,depth=0,out=[])=>{for(const n of Object.values(nodes??{})){out.push("    "+"  ".repeat(depth)+String(n.url??n.request?.url??"").replace(/^https?:\/\/[^/]+/,"").slice(0,80)+" "+Math.round(n.navStartToEndTime??n.endTime??0));if(out.length<14)chain(n.children,depth+1,out);}return out;};
  for(const it of dep){if(it.type==="list-section"||it.value?.chains){const lines=chain(it.value?.chains??{});if(lines.length){console.log("  ## critical chain (end ms)");console.log(lines.slice(0,14).join("\n"));}}}
  const disc=a["lcp-discovery-insight"]?.details?.items?.[0]??a["lcp-discovery-insight"]?.details;
  if(disc)console.log("  ## lcp discovery "+JSON.stringify(disc).slice(0,400));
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
