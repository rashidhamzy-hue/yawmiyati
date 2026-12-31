// @vitest-environment jsdom
import {beforeEach,describe,expect,it} from "vitest";
import {CARRY_COOKIE,handleMove,movedAddress,moveScript} from "../lib/domain-move";
import {BRAND,BRAND_MOVE,brandConnectorOrigin,brandFrom} from "../lib/brand";
/** The move to another domain (owner, 30 and 31 Dec 2026, docs/handoff/DOMAIN-MOVE.md). The whole walk: scripts/domain-move-proof.mjs. */
const on=(stage:"answers"|"moved")=>brandFrom({...BRAND,domain:"first.example",former:[],otherDomains:[],move:{to:"second.example",stage}});
const ask=(url:string,stage:"answers"|"moved",init?:RequestInit)=>handleMove(new Request(url,init),on(stage).BRAND_MOVE);
describe("a move to another domain",()=>{
 it("goes from the first domain to souqhana.com, and the order sites stay",()=>{
  expect(BRAND.move.to).toBe("souqhana.com");expect(["answers","moved"]).toContain(BRAND.move.stage);
  expect(BRAND_MOVE?.oldHosts).toEqual(["yawmiyati.shop","www.yawmiyati.shop"]);expect(brandConnectorOrigin("https://ops-sa.yawmiyati.shop")).toBe(true);
 });
 it("off: no request is touched and no script is added",()=>{
  const off=brandFrom({...BRAND,domain:"first.example",former:[],move:{to:"",stage:"off"}});
  expect(off.BRAND_MOVE).toBeNull();expect(handleMove(new Request("https://first.example/sa"),off.BRAND_MOVE)).toBeNull();
  // Half a setting does nothing either.
  expect(brandFrom({...BRAND,domain:"first.example",move:{to:"second.example",stage:"off"}}).BRAND_ORIGIN).toBe("https://first.example");
  expect(brandFrom({...BRAND,move:{to:"",stage:"moved"}}).BRAND_MOVE).toBeNull();
 });
 it("step 1 keeps the old address as the real one and lets the owner's pages work on both",()=>{
  const b=on("answers");
  expect(b.BRAND_ORIGIN).toBe("https://first.example");expect(b.BRAND_HOSTS).toEqual(["first.example","www.first.example"]);
  for(const o of ["https://first.example","https://second.example","https://www.second.example"])expect(b.BRAND_OWNER_ORIGINS).toContain(o);
  expect(ask("https://first.example/sa","answers")).toBeNull();expect(ask("https://second.example/sa","answers")).toBeNull();
  expect(ask("https://www.second.example/sa?a=1","answers")!.headers.get("location")).toBe("https://second.example/sa?a=1");
 });
 it("step 2 sends every page to the same page, in one step, and changes nothing else",()=>{
  const b=on("moved");
  expect(b.BRAND_ORIGIN).toBe("https://second.example");expect(b.brandText("https://first.example/sa/p/x")).toBe("https://second.example/sa/p/x");
  expect(b.brandHost("first.example")).toBe(true);expect(b.brandConnectorOrigin("https://ops-sa."+BRAND.connectorDomain)).toBe(true);
  for(const p of ["/","/sa/p/x?utm=1&q=%D8%A3","/sa/order/SA-1","/admin","/sitemaps/sa.xml","/media/p/a.jpg"])for(const h of ["first.example","www.first.example"]){
   const r=ask(`https://${h}${p}`,"moved")!;expect([r.status,r.headers.get("location")]).toEqual([301,"https://second.example"+p]);
  }
  for(const p of ["/api/health","/api/public/catalog?store=sa","/i/e/"])expect(ask("https://first.example"+p,"moved")).toBeNull();
  expect(ask("https://first.example/api/x","moved",{method:"POST"})).toBeNull();
  for(const h of ["second.example","yawmiyati-storefront-staging.example.workers.dev","ops-sa.first.example"])expect(movedAddress(`https://${h}/sa`,b.BRAND_MOVE)).toBeNull();
 });
 it("only a browser with the note, asking for a page, gets the page that takes the cart along",async()=>{
  const headers=(accept:string,cookie:string)=>({headers:{accept,cookie}});
  expect(ask("https://first.example/sa","moved",headers("text/html","a=b"))!.status).toBe(301);
  const r=handleMove({method:"GET",url:'https://first.example/sa?q="><script>',headers:new Headers({accept:"text/html",cookie:"a=b; ym_carry=1"})} as Request,on("moved").BRAND_MOVE)!;
  expect(r.status).toBe(200);expect(r.headers.get("set-cookie")).toContain(CARRY_COOKIE+"=; Max-Age=0");expect(r.headers.get("cache-control")).toBe("no-store");
  expect((await r.text()).match(/<script>/g)).toHaveLength(1);
 });
 describe("what the new address accepts",()=>{
  beforeEach(()=>{localStorage.clear();});
  const arrive=(o:unknown,at="")=>{history.replaceState(null,"","/sa/cart?x=1#ym-carry="+(typeof o==="string"?o:encodeURIComponent(JSON.stringify(o)))+at);new Function(moveScript(on("moved").BRAND_MOVE))();};
  const cart=JSON.stringify({lines:[{kind:"item"}]}),K="yawmiyati.cart.v1.sa";
  it("a cart, never over one that is there; nothing but carts and the chosen store; and a clean address",()=>{
   arrive({[K]:cart,"yawmiyati.store":"sa","yawmiyati-owner-refresh":"x","yawmiyati.consent.v1":"granted"},"&at=top");
   expect(localStorage.getItem(K)).toBe(cart);expect(localStorage.getItem("yawmiyati.store")).toBe("sa");expect(localStorage).toHaveLength(2);
   expect(location.pathname+location.search+location.hash).toBe("/sa/cart?x=1#top");
   arrive({[K]:JSON.stringify({lines:[]}),"yawmiyati.store":"ae"});
   expect(localStorage.getItem(K)).toBe(cart);expect(localStorage.getItem("yawmiyati.store")).toBe("sa");
  });
  it("a broken or strange note leaves nothing behind",()=>{
   for(const bad of ["%","%7B","null",{[K]:"not json"},{[K]:"{}"},{"yawmiyati.store":"<b>"},{[K]:5}]){arrive(bad);expect(localStorage).toHaveLength(0);expect(location.hash).toBe("");}
  });
 });
});
