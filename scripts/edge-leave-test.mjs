/**
 * Visitors who leave must never break another visitor's read (30 Dec 2026, docs/handoff/SESSION-27.md, section 4).
 * Runs the real public-read code in Cloudflare's own runtime (workerd) against a pretend database, all five stores at once,
 * a third of the requests cut off after 0.1 s, and counts what the database is asked. Unit tests cannot show this fault:
 * Node lets requests share promises, Cloudflare does not.
 *   npm install --prefix <dir> workerd esbuild ; EDGE_TOOLS=<dir> node scripts/edge-leave-test.mjs [--src <another checkout>] [--stay]
 * --stay: nobody leaves; only to compare what the database is asked with another checkout.
 * The version is kept 0.4 s instead of 60 s and copies 1.5 s instead of 30 minutes, so that minutes of traffic fit in one.
 */
import http from "node:http";
import net from "node:net";
import {spawn} from "node:child_process";
import {createRequire} from "node:module";
import {mkdtempSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";

const arg=(n,d)=>{const i=process.argv.indexOf(n);return i<0?d:process.argv[i+1];};
const root=resolve(arg("--src",fileURLToPath(new URL("..",import.meta.url)))),PER_STORE=Number(arg("--requests","600")),STAY=process.argv.includes("--stay");
const tools=createRequire(join(resolve(process.env.EDGE_TOOLS??"."),"package.json"));
const {build}=tools("esbuild"),workerd=tools.resolve("workerd/bin/workerd");
const dir=mkdtempSync(join(tmpdir(),"edge-leave-")),STORES=["sa","ae","om","eg","iq"];
const free=()=>new Promise(ok=>{const s=net.createServer().listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>ok(p));});});
const [db,port]=[await free(),await free()];

writeFileSync(join(dir,"entry.ts"),`import {handlePublicRead} from ${JSON.stringify(join(root,"src/lib/store/public-edge.server.ts"))};
const net0=globalThis.fetch;globalThis.fetch=((a,b)=>net0(a,b));
export default {async fetch(r,env,ctx){try{return (await handlePublicRead(r,env,ctx))??new Response("none",{status:404});}catch(e){return new Response("THROWN "+e,{status:599});}}};`);
const out=join(dir,"out.js");
await build({entryPoints:[join(dir,"entry.ts")],bundle:true,format:"esm",outfile:out,platform:"neutral",mainFields:["module","main"],conditions:["workerd","import"],external:["node:*","cloudflare:*"],
 alias:{"@":join(root,"src")},nodePaths:[join(root,"node_modules"),fileURLToPath(new URL("../node_modules",import.meta.url))],logLevel:"error",
 loader:{".jpg":"text",".png":"text",".webp":"text",".avif":"text",".svg":"text",".css":"empty",".woff2":"text"},
 define:{"import.meta.env":JSON.stringify({VITE_YAWMIYATI_SUPABASE_URL:"http://db.local",VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_x"})}});
let code=readFileSync(out,"utf8");
for(const [name,ms] of [["VERSION_MS",400],["VERSION_IDLE_MS",600],["FRESH_MS",1500]]){
 const at=new RegExp("((?:var|let|const) "+name+" = )[^;]+;");if(!at.test(code))throw Error(name+" not found");code=code.replace(at,"$1"+ms+";");
}
writeFileSync(out,code);
writeFileSync(join(dir,"c.capnp"),`using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (services=[(name="main",worker = .w),(name="db",external=(address="127.0.0.1:${db}",http=()))],sockets=[(name="http",address="127.0.0.1:${port}",http=(),service="main")]);
const w :Workerd.Worker = (modules=[(name="out.js",esModule=embed "out.js")],compatibilityDate="2026-11-26",compatibilityFlags=["nodejs_compat"],globalOutbound="db");`);

const asked={version:0,data:0};
const base=http.createServer((q,s)=>{q.resume();q.on("end",()=>{const v=q.url.includes("version");asked[v?"version":"data"]++;
 setTimeout(()=>{s.setHeader("content-type","application/json");s.end(v?'"v1"':'{"free_delivery":null,"bundles":[]}');},150);});}).listen(db,"127.0.0.1");
const run=spawn(workerd,["serve","--experimental",join(dir,"c.capnp")],{stdio:["ignore","ignore","pipe"]});let log="";run.stderr.on("data",x=>{log+=x;});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/** One visitor. `leave`: the connection is cut hard after that many ms, as a closed tab does. */
const visit=(store,name,leave)=>new Promise(ok=>{
 const c=net.connect(port,"127.0.0.1");let text="",over=false;const end=v=>{if(over)return;over=true;clearTimeout(t);ok(v);};
 const t=setTimeout(()=>{end(leave?"left":"hung");c.resetAndDestroy();},leave??8000);
 c.on("connect",()=>c.write(`GET /api/public/${name}?store=${store} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`));
 c.on("data",x=>{text+=x;});c.on("error",()=>end("refused"));
 c.on("close",()=>{const status=text.slice(9,12),body=text.split("\r\n\r\n").slice(1).join("");end(status==="200"?"200":status+(body.trim()?" "+body.replace(/\s+/g," ").slice(0,110):" empty"));});
});
let up=false;run.on("error",e=>{log+=e;});
for(let i=0;i<80&&!up;i++){await sleep(100);up=await new Promise(ok=>{const c=net.connect(port,"127.0.0.1",()=>{c.destroy();ok(true);});c.on("error",()=>ok(false));});}
if(!up){console.error("FAILED: the runtime did not start\n"+log);process.exit(1);}

const seen=Object.fromEntries(STORES.map(s=>[s,{}])),t0=Date.now();
await Promise.all(STORES.flatMap(store=>Array.from({length:12},async(_,w)=>{
 for(let i=0;i<PER_STORE/12;i++){const r=await visit(store,["offers","daily","facts"][(w+i)%3],!STAY&&w%3===0?100:undefined);seen[store][r]=(seen[store][r]??0)+1;await sleep(80+(w*37+i*53)%160);}
})));
const total=STORES.length*Math.ceil(PER_STORE/12)*12,bad=STORES.flatMap(s=>Object.entries(seen[s]).filter(([k])=>k!=="200"&&k!=="left"));
for(const s of STORES)console.log(s,JSON.stringify(seen[s]));
console.log(`database asked per 100 requests: version ${(asked.version/total*100).toFixed(1)}, data ${(asked.data/total*100).toFixed(1)} (${total} requests in ${((Date.now()-t0)/1000).toFixed(0)} s)`);
run.kill();base.close();base.closeAllConnections();
const left=STORES.reduce((n,s)=>n+(seen[s].left??0),0);
if(!left&&!STAY){console.error("FAILED: nobody left early, so nothing was tested");process.exit(1);}
if(bad.length){console.error("FAILED: "+bad.reduce((n,[,x])=>n+x,0)+" answers were not 200");process.exit(1);}
console.log("OK: "+left+" visitors left early and nobody else noticed");process.exit(0);
