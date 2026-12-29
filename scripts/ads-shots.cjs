/* Pictures of every Telegram message of the ads system, from the pretend month's own output (made-up products, no live service):
     bun scripts/ads-month-sim.ts --out <file>   then   SIM=<file> node scripts/ads-shots.cjs [out folder]
   The admin tables and Settings are pictured by scripts/owner-pages-qa.cjs. */
const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path");
const out=path.resolve(process.argv[2]||"artifacts/ads"),shots=JSON.parse(fs.readFileSync(process.env.SIM,"utf8")).shots,esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),problems=[];
const GROUPS=[["1-ask-and-test",["1-","2-","17-","8-","10-"]],["2-stops",["4-","5-","6-","7-","11-","14-","20-"]],["3-mornings-and-lessons",["3-","9-","19-"]],["4-posts-and-deals",["12-","13-"]],["5-iraq-and-by-hand",["16-","15-"]]];
const bubble=s=>`<figure><figcaption>${esc(s.title)}</figcaption>${s.messages.map(m=>`<div class="m">${m.file?'<div class="f">video or picture</div>':""}${m.html.split("\n").map(l=>`<div dir="auto">${l||"&nbsp;"}</div>`).join("")}</div>${m.keys.length?`<div class="r">${m.keys.map(k=>`<span dir="auto">${esc(k)}</span>`).join("")}</div>`:""}`).join("")}</figure>`;
(async()=>{
 fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch(),used=new Set();
 await Promise.all(GROUPS.map(async([name,list])=>{const some=list.flatMap(k=>shots.filter(s=>s.name.startsWith(k)));some.forEach(s=>used.add(s.name));const p=await browser.newPage({viewport:{width:1120,height:100},deviceScaleFactor:2});
  await p.setContent(`<!doctype html><style>body{margin:0}main{padding:20px;background:#8fb3a3;font:15px/1.4 system-ui,"Noto Sans Arabic",sans-serif;columns:${Math.min(3,some.length)};column-gap:20px;color:#111}figure{margin:0 0 22px;break-inside:avoid}figcaption{font-size:12px;font-weight:700;color:#12372a;margin-bottom:5px}.m{background:#fff;border-radius:12px;padding:9px 12px;overflow-wrap:anywhere;margin-bottom:4px}.f{background:#dfe7e3;border-radius:8px;padding:34px 0;text-align:center;color:#456;margin-bottom:8px}.r{display:flex;gap:4px;margin-bottom:8px}.r span{flex:1;background:#5d8674;color:#fff;border-radius:9px;padding:8px 4px;text-align:center;font-weight:600}a{color:#1a66b8}</style><main>${some.map(bubble).join("")}</main>`);
  await p.locator("main").screenshot({path:path.join(out,`telegram-${name}.png`)});await p.close();}));
 for(const s of shots)if(!used.has(s.name)&&s.messages.length)problems.push(s.name+" is in no picture");
 await browser.close();if(problems.length){console.error(problems.join("\n"));process.exit(1);}console.log("ads messages: pictures in "+out);
})().catch(e=>{console.error(e);process.exit(1);});
