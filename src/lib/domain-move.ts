/**
 * The move to another domain (docs/handoff/DOMAIN-MOVE.md). One setting: `move` in the brand configuration. While it is "off" nothing here acts:
 * no request is touched and no script is added to a page.
 *
 *   answers  the store opens on both addresses; the old one stays the real one. A browser that holds a cart is noted in a small cookie of ours
 *            ("ym_carry=1", no other content), because a redirect is answered before any page could read the cart.
 *   moved    every page of the old address answers 301 to the same page of the new one, in one step. A browser with that note gets, once, a very
 *            small page instead: it takes the cart along and goes to the same address. Search engines never carry the note, so they always get the 301.
 *
 * Taken along: the five carts and the store chosen on the first page. Each browser keeps the rest to one address and it is NOT taken along: the
 * answer to the consent question (it must be asked again), "viewed before", which needs that answer, and the owner's sign-in.
 */
import {BRAND_MOVE} from "./brand";
import {NOINDEX} from "./seo/indexing";
import {markets} from "./store/markets";

type Move=NonNullable<typeof BRAND_MOVE>;
export const CARRY_COOKIE="ym_carry",CARRY_HASH="#ym-carry=";
const KEYS=[...Object.keys(markets).map(m=>"yawmiyati.cart.v1."+m),"yawmiyati.store"];
/** A cart holds at most 12 lines; anything much longer is not a cart. */
const MAX=24_000;
const js=(v:unknown)=>JSON.stringify(v).replace(/</g,"\\u003c");
/** An hour: long enough to spare requests, short enough that the way back works the same day. */
const REDIRECT_CACHE="public, max-age=3600";

/** Where a request to the old address belongs on the new one; null when it is answered where it is. */
export function movedAddress(url:string,move:Move|null=BRAND_MOVE):string|null{
 if(!move)return null;
 const u=new URL(url);
 if(move.stage==="answers"){
  // Before the move only the new www host is tidied up.
  if(u.hostname!=="www."+move.to)return null;
 }else{
  if(!move.oldHosts.includes(u.hostname))return null;
  // Pages still open on the old address go on asking it for prices, measuring and orders' small questions: another address would be refused.
  if(/^\/(?:api|i)\//.test(u.pathname))return null;
 }
 u.protocol="https:";u.hostname=move.to;u.port="";
 return u.toString();
}
export function handleMove(request:Request,move:Move|null=BRAND_MOVE):Response|null{
 if(request.method!=="GET"&&request.method!=="HEAD")return null;
 const to=movedAddress(request.url,move);
 if(!to)return null;
 const carries=move!.stage==="moved"&&request.method==="GET"&&(request.headers.get("accept")??"").includes("text/html")&&(request.headers.get("cookie")??"").split(/;\s*/).includes(CARRY_COOKIE+"=1");
 if(!carries)return new Response(null,{status:301,headers:{location:to,"cache-control":REDIRECT_CACHE}});
 return new Response(carryPage(to),{status:200,headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","referrer-policy":"no-referrer-when-downgrade",
  "set-cookie":CARRY_COOKIE+"=; Max-Age=0; Path=/; Secure; SameSite=Lax"}});
}
/** Reads the carts, clears the note (the page she leaves may write it once more after the answer's own header) and goes on. It draws nothing: it is gone before a frame. Without scripts the page follows the link by itself. */
export function carryPage(to:string):string{
 const safe=to.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
 return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="robots" content="${NOINDEX}"><link rel="canonical" href="${safe}"><noscript><meta http-equiv="refresh" content="0;url=${safe}"></noscript><title></title>`
  +`<script>(function(){var to=${js(to)},h="";try{var o={},n=0;${js(KEYS)}.forEach(function(k){var v=localStorage.getItem(k);if(v&&v.length<${MAX}){o[k]=v;n++;}});if(n){h=${js(CARRY_HASH)}+encodeURIComponent(JSON.stringify(o));if(h.length>${MAX*2})h="";}}catch(e){h="";}`
  +`document.cookie="${CARRY_COOKIE}=; Max-Age=0; Path=/; Secure; SameSite=Lax";if(h&&location.hash)h+="&at="+encodeURIComponent(location.hash.slice(1));location.replace(to+(h||location.hash));})();</script></head><body></body></html>`;
}
/**
 * The first script of every page. Before the move, on the old address: keeps the note in step with the carts. After it, on the new address: puts
 * what came along where the shop looks for it, never over something that is already there, and takes it out of the address. "" while the move is off.
 */
export function moveScript(move:Move|null=BRAND_MOVE):string{
 if(!move)return "";
 if(move.stage==="answers")return `(function(){function f(){try{var n=${js(KEYS)}.some(function(k){var v=localStorage.getItem(k);return v&&(k==="yawmiyati.store"||/"lines":\\[\\{/.test(v));});document.cookie="${CARRY_COOKIE}="+(n?"1; Max-Age=15552000":"; Max-Age=0")+"; Path=/; Secure; SameSite=Lax";}catch(e){}}`
  +`if(${js(move.oldHosts)}.indexOf(location.hostname)<0)return;f();addEventListener("pagehide",f);addEventListener("yawmiyati:cart",f);})()`;
 return `(function(){var h=location.hash,p=${js(CARRY_HASH)};if(h.indexOf(p)!==0)return;var q=h.slice(p.length).split("&at="),back="";try{back=q[1]?"#"+decodeURIComponent(q[1]):"";var o=JSON.parse(decodeURIComponent(q[0]));`
  +`${js(KEYS)}.forEach(function(k){var v=o[k];if(typeof v!=="string"||v.length>=${MAX}||localStorage.getItem(k))return;if(k==="yawmiyati.store"?/^(sa|ae|om|eg|iq)$/.test(v):Array.isArray(JSON.parse(v).lines))localStorage.setItem(k,v);});}catch(e){}`
  +`history.replaceState(history.state,"",location.pathname+location.search+back);})()`;
}
