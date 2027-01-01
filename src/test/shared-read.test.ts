import {readdirSync,readFileSync} from "node:fs";
import {join} from "node:path";
import {beforeEach,describe,expect,it,vi} from "vitest";
const sentry=vi.hoisted(()=>vi.fn());
vi.mock("@sentry/cloudflare",()=>({captureException:sentry}));
import {sharedRead,type Slots} from "@/lib/shared-read";
import {edgeCatalog,handlePublicRead,planFor,publicReadBroke,readPublic,readPublicQuick,resetEdgeMemory,FRESH_MS,STALE_MS,type EdgeDeps} from "@/lib/store/public-edge.server";
import {forgetHealth,handleHealth} from "@/lib/health.server";
import {resetServerSwitches,serverSwitches} from "@/lib/analytics/tracking-settings.server";

/**
 * A visitor who leaves must never break another visitor's request (30 Dec 2026). On Cloudflare the promise of a request that
 * ended never settles: here the first visitor's reads simply never answer. The same fault in Cloudflare's own runtime:
 * scripts/edge-leave-test.mjs (it runs in the check `verify`).
 */
const gone=()=>new Promise<never>(()=>undefined);
const offers=planFor("offers",new URLSearchParams("store=iq"))!,page=planFor("product",new URLSearchParams("store=iq&slug=glass-jar"))!,catalog=planFor("catalog",new URLSearchParams("store=iq"))!;
const world=(answers:(fn:string)=>Promise<Response>)=>{
 const asked:string[]=[];let clock=1_800_000_000_000;
 const deps=():EdgeDeps=>({request:(async(url:URL|string)=>{const fn=String(url).split("/rpc/")[1]!;asked.push(fn);return answers(fn);}) as typeof fetch,bucket:null,cache:null,waitUntil:()=>undefined,now:()=>clock,origin:"https://x.supabase.co",key:"pk",owner:{}});
 return {asked,deps,tick:(ms:number)=>{clock+=ms;}};
};
const works=async(fn:string)=>new Response(fn==="public_store_version"?"\"v1\"":"[]",{status:200});
beforeEach(()=>{resetEdgeMemory();forgetHealth();resetServerSwitches();sentry.mockClear();vi.spyOn(console,"error").mockImplementation(()=>undefined);});

describe("the first visitor leaves in the middle of a read",()=>{
 it("the next ones read for themselves and are answered: a read, the first page's read, the whole catalogue",async()=>{
  const left=world(gone),w=world(works);
  void readPublic(offers,left.deps());void readPublicQuick(offers,left.deps(),50);
  const all=await Promise.all([readPublic(offers,w.deps()),readPublic(page,w.deps()),readPublicQuick(offers,w.deps(),50)]);
  expect(all.map(r=>r.status)).toEqual([200,200,200]);
  void edgeCatalog("iq",gone as unknown as typeof fetch);
  vi.stubEnv("VITE_YAWMIYATI_SUPABASE_URL","https://x.supabase.co");vi.stubEnv("VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY","sb_publishable_test");
  resetEdgeMemory();void edgeCatalog("iq",gone as unknown as typeof fetch);
  expect(await edgeCatalog("iq",(async()=>new Response("[]",{status:200})) as unknown as typeof fetch)).toEqual([]);
 },15_000);
 it("the health address and the measuring switches answer too",async()=>{
  vi.stubEnv("VITE_YAWMIYATI_SUPABASE_URL","https://x.supabase.co");vi.stubEnv("VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY","sb_publishable_test");
  const never=gone as unknown as typeof fetch,req=()=>new Request("https://yawmiyati.shop/api/health/orders");
  void handleHealth(req(),()=>never,{live:never});void serverSwitches(never);
  const s={tiktok:false,ga4:false,feed_snapchat:false,feed_tiktok:false,feed_google:false};
  const [h,t]=await Promise.all([handleHealth(req(),()=>never,{live:(async()=>new Response(null,{status:204})) as unknown as typeof fetch}),serverSwitches((async()=>new Response(JSON.stringify(s),{status:200})) as unknown as typeof fetch)]);
  expect(h!.status).toBe(200);expect(t).toEqual(s);
 },15_000);
});

describe("one read still serves everybody",()=>{
 it("twenty visitors at once: the version and the catalogue page are asked once",async()=>{
  const w=world(async fn=>{await new Promise(r=>setTimeout(r,30));return works(fn);});
  await Promise.all(Array.from({length:20},()=>readPublicQuick(catalog,w.deps(),500)));
  expect(w.asked.filter(f=>f==="public_store_version")).toHaveLength(1);
  expect(w.asked.filter(f=>f==="public_catalog")).toHaveLength(2); // page 1, and page 2 asked ahead
 });
 it("a failed read is told to those who waited, and the next request tries again",async()=>{
  const slots:Slots<number>=new Map();let n=0;
  const read=async()=>{n++;await new Promise(r=>setTimeout(r,20));if(n===1)throw Error("no");return n;};
  const both=await Promise.allSettled([sharedRead(slots,"a",{waitMs:500,read}),sharedRead(slots,"a",{waitMs:500,read})]);
  expect(both.map(x=>x.status)).toEqual(["rejected","rejected"]);expect(n).toBe(1);
  expect(await sharedRead(slots,"a",{waitMs:500,read})).toBe(2);
 });
});

describe("an unexpected error in a public read",()=>{
 const breaks=(d:EdgeDeps):EdgeDeps=>({...d,cache:{match:()=>{throw Error("boom");}} as unknown as Cache});
 it("is reported to Sentry and answered from the last good copy; no copy, or one too old, says so and is never empty",async()=>{
  const w=world(works);await readPublic(offers,w.deps());w.tick(FRESH_MS+1);
  const r=await readPublic(offers,breaks(w.deps()));
  expect([r.status,r.headers.get("x-yawmiyati-copy"),await r.text()]).toEqual([200,"last-good","[]"]);
  expect(sentry).toHaveBeenCalledTimes(1);expect(sentry.mock.calls[0]![1]).toMatchObject({tags:{boundary:"public_read",read:"public_store_offers"}});
  w.tick(STALE_MS);
  const none=await readPublic(offers,breaks(w.deps()));expect([none.status,await none.text()]).toEqual([503,"{\"error\":\"unavailable\"}"]);
 });
 it("a burst is reported once in 30 seconds; whatever still escapes the route answers with words",async()=>{
  const w=world(works);for(let i=0;i<10;i++)await readPublic(offers,breaks(w.deps()));
  expect(sentry).toHaveBeenCalledTimes(1);w.tick(30_001);await readPublic(offers,breaks(w.deps()));expect(sentry).toHaveBeenCalledTimes(2);
  const r=publicReadBroke(Error("x"));expect([r.status,await r.text()]).toEqual([503,"{\"error\":\"unavailable\"}"]);expect(sentry).toHaveBeenCalledTimes(3);
  expect(readFileSync("src/server.ts","utf8")).toContain("handlePublicRead(request, own.env, own.ctx).catch(publicReadBroke)");
  expect(await handlePublicRead(new Request("https://yawmiyati.shop/sa"),{},null)).toBeNull();
 });
});

it("server code keeps no promise where another visitor can reach it",()=>{
 const files=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)]);
 const kept=files("src").filter(f=>/\.server\.tsx?$/.test(f)||f==="src/server.ts").flatMap(f=>readFileSync(f,"utf8").split("\n")
  // A line that starts at the margin with let/const and holds a promise: it outlives the request that made it.
  .filter(l=>/^(?:export )?(?:let|const|var) (?!.*=>).*Promise</.test(l)).map(l=>f+": "+l.trim()));
 // The page code itself: loading it waits for nothing from outside, so it settles before a visitor can leave.
 expect(kept).toEqual(["src/server.ts: let serverEntryPromise: Promise<ServerEntry> | undefined;"]);
});
