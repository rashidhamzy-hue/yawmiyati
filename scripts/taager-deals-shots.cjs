/* Pictures of the messages after a Taager sync, made-up data only:
   bun scripts/taager-deals-sim.ts --out <file>; SIM=<file> node scripts/taager-deals-shots.cjs [out folder] */
const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path");
const out=path.resolve(process.argv[2]||"artifacts/taager-deals"),esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;");
(async()=>{fs.mkdirSync(out,{recursive:true});const b=await chromium.launch(),p=await b.newPage({viewport:{width:430,height:200},deviceScaleFactor:2});
 for(const [i,m] of JSON.parse(fs.readFileSync(process.env.SIM,"utf8")).entries()){
  await p.setContent(`<!doctype html><style>body{margin:0}main{padding:18px;background:#8fb3a3;font:15px/1.42 system-ui,"Noto Sans Arabic",sans-serif;color:#111}h1{font-size:13px;margin:0 0 8px;color:#12382c}.m{background:#fff;border-radius:14px 14px 14px 4px;padding:10px 13px}</style><main><h1>${esc(m.title)}</h1><div class="m">${m.html.split("\n").map(l=>`<div dir="ltr">${l||"&nbsp;"}</div>`).join("")}</div></main>`);
  await p.locator("main").screenshot({path:path.join(out,`${i+1}-${m.title.toLowerCase().replace(/[^a-z]+/g,"-")}.png`)});}
 await b.close();console.log("pictures in "+out);})();
