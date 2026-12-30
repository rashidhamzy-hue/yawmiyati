import {chromeCopy} from "./store/chrome-copy";
import {BRAND} from "./brand";

/**
 * Old phones (30 Dec 2026, docs/handoff/OLD-PHONES.md). The line: iPhone iOS 14.5, Android browser 88 (January 2021), and everything newer.
 *
 * 1. `OLD_PHONE_SCRIPT` runs first in every page, in the language every browser reads (ES5). A browser below the line goes to a page of its own that says so
 *    politely; it never sees a button that does nothing. One above the line but without a newer function gets that function here, before any other code.
 * 2. The storefront's stylesheet is written in "layers", which browsers before iOS 15.4 and Android 99 skip as a whole. Those, and only those, ask for the
 *    same rules written the old way (`oldStylesheet`, served at OLD_CSS_PATH). A newer phone never asks for it.
 * A newer function used anywhere in the store must be on the list in scripts/check-old-phones.mjs, which reads the built files on every pull request.
 */
export const OLD_PAGE_PATH="/old-phone",OLD_CSS_PATH="/old-phone.css";
/** Below the line: no `WeakRef` (iOS 14.5, Android 84), or no `:is()` / `inset-inline` in its styles (iOS 14 / 14.5, Android 88 / 87). */
const BELOW=`function below(){try{return !(w.WeakRef&&Promise.any&&w.CSS&&CSS.supports&&CSS.supports("selector(:is(a))")&&CSS.supports("inset-inline","0"))}catch(e){return true}}`;
export const oldPhoneScript=(cssVersion:string)=>`(function(w){${BELOW}
if(below()){var m=/^\\/(sa|ae|om|eg|iq)(\\/|$)/.exec(location.pathname);location.replace("${OLD_PAGE_PATH}"+(m?"?s="+m[1]:""));return}
function put(o,n,f){try{if(o&&!o[n])Object.defineProperty(o,n,{value:f,configurable:true,writable:true})}catch(e){}}
var c=w.crypto;
put(c,"randomUUID",function(){var b=new Uint8Array(16),s="",i;c.getRandomValues(b);b[6]=b[6]&15|64;b[8]=b[8]&63|128;for(i=0;i<16;i++)s+=(i==4||i==6||i==8||i==10?"-":"")+(b[i]+256).toString(16).slice(1);return s});
put(w.AbortSignal,"timeout",function(ms){var a=new AbortController();setTimeout(function(){a.abort()},ms);return a.signal});
put(Object,"hasOwn",function(o,k){return Object.prototype.hasOwnProperty.call(o,k)});
function at(n){n=Math.trunc(n)||0;return this[n<0?this.length+n:n]}
put(Array.prototype,"at",at);put(String.prototype,"at",at);
if(!w.CSSLayerBlockRule){var l=document.createElement("link");l.rel="stylesheet";l.href="${OLD_CSS_PATH}?v=${cssVersion}";document.head.appendChild(l)}
})(window);`;

/** oklch → rgb, for browsers before iOS 15.4 and Android 111. The colour that is nearest inside the ordinary screen's range. */
function rgb(l:number,c:number,h:number,a:string|undefined):string{
 const x=c*Math.cos(h*Math.PI/180),y=c*Math.sin(h*Math.PI/180);
 const L=(l+.3963377774*x+.2158037573*y)**3,M=(l-.1055613458*x-.0638541728*y)**3,S=(l-.0894841775*x-1.291485548*y)**3;
 const ch=[4.0767416621*L-3.3077115913*M+.2309699292*S,-1.2684380046*L+2.6097574011*M-.3413193965*S,-.0041960863*L-.7034186147*M+1.707614701*S]
  .map(v=>Math.round(255*Math.min(1,Math.max(0,v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055))));
 return a===undefined?`rgb(${ch.join(",")})`:`rgba(${ch.join(",")},${a})`;
}
const num=(v:string)=>v.endsWith("%")?parseFloat(v)/100:parseFloat(v);
/** The end of the block that opens at `open` (its "{"), strings and escapes respected. */
function blockEnd(css:string,open:number):number{
 let depth=0;
 for(let i=open;i<css.length;i++){
  const c=css[i];
  if(c==="\\"){i++;continue;}
  if(c==='"'||c==="'"){const q=c;for(i++;i<css.length&&css[i]!==q;i++)if(css[i]==="\\")i++;continue;}
  if(c==="{")depth++;else if(c==="}"&&--depth===0)return i;
 }
 return css.length;
}
/** Takes away the wrapper and keeps what is inside, in place: the layers already stand in their order of strength. */
function unwrap(css:string,rule:RegExp):string{
 for(let m;(m=rule.exec(css));){const open=m.index+m[0].length-1,end=blockEnd(css,open);css=css.slice(0,m.index)+css.slice(open+1,end)+css.slice(end+1);}
 return css;
}
/** The storefront's stylesheet for a browser that knows no layers: the same rules, no layer, plain colours, older words for width and movement. */
export function oldStylesheet(css:string):string{
 // The first values of Tailwind's own variables stand behind a question that is meant for browsers without @property; an old Android browser says no to it.
 let out=css.replace(/@layer properties\{\s*@supports [^{]*\{/,"@layer properties{@media all{").replace(/@layer [\w\s,.-]+;/g,"");
 out=unwrap(out,/@layer [\w\s,.-]+\{/);
 // A see-through colour is "mixed" from one of the store's own colours: worked out here, because an old phone would draw the full colour (a black box over a photo).
 out=unwrap(out,/@supports \(color:\s*color-mix\([^{]*\{/);
 const own=new Map<string,string>();for(const m of out.matchAll(/(--[\w-]+):\s*(oklch\([^)]*\)|var\(--[\w-]+\)|#[0-9a-f]{3,8})/g))if(!own.has(m[1]!))own.set(m[1]!,m[2]!);
 const colour=(name:string,deep=6):string|undefined=>{const v=own.get(name);return v?.startsWith("var(")&&deep?colour(v.slice(4,-1),deep-1):v;};
 out=out.replace(/color-mix\(in \w+,\s*(var\((--[\w-]+)\)|oklch\([^)]*\))\s+([\d.]+)%,\s*transparent\)/g,(all,first:string,name:string|undefined,part:string)=>{
  const c=/^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)\s*\)$/.exec((name?colour(name):first)??"");return c?rgb(num(c[1]!),num(c[2]!),num(c[3]!),String(Math.round(Number(part)*10)/1000)):all;});
 return out
  .replace(/(gradient\([^,;{}]*?) in oklab/g,"$1").replace(/(--tw-gradient-position:[^;{}]*?) in oklab/g,"$1")
  .replace(/oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?\s*(?:\/\s*([\d.]+%?)\s*)?\)/g,(_m,l:string,c:string,h:string,a?:string)=>rgb(num(l),num(c),num(h),a===undefined?undefined:String(num(a))))
  .replace(/\((width|height)>=([^()]+)\)/g,"(min-$1:$2)").replace(/\((width|height)<=([^()]+)\)/g,"(max-$1:$2)")
  .replace(/([;{])translate:([^\s;}]+)\s+([^\s;}]+)/g,"$1transform:translate($2,$3)").replace(/([;{])(?:scale):var\(--tw-scale-x\) var\(--tw-scale-y\)/g,"$1transform:scale(var(--tw-scale-x),var(--tw-scale-y))")
  .replace(/([;{])scale:([\d.]+)/g,"$1transform:scale($2)").replace(/([;{])rotate:(-?[\d.]+deg)/g,"$1transform:rotate($2)");
}
/** A short mark of the stylesheet's text, so that a phone never keeps an older one. */
export function cssMark(css:string):string{let h=5381;for(let i=0;i<css.length;i++)h=(h*33^css.charCodeAt(i))>>>0;return h.toString(36);}

const escapeHtml=(t:string)=>t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
/** The page a phone below the line gets: words only, no script, nothing newer than any phone can draw. Never indexed. */
export function oldPhonePage(url:URL):string{
 const s=url.searchParams.get("s"),copy=chromeCopy(s==="ae"||s==="om"||s==="eg"||s==="iq"?s:"sa");
 return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${escapeHtml(copy.oldPhoneTitle)}</title><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width, initial-scale=1">`
  +`<style>body{margin:0;padding:48px 24px;font:18px/1.9 Tahoma,sans-serif;text-align:center;background:${BRAND.colours.background.hex};color:${BRAND.colours.foreground.hex}}b{display:block;font-size:26px;color:${BRAND.colours.primary.hex}}h1{font-size:21px;line-height:1.6}p{max-width:480px;margin:0 auto 14px}</style></head>`
  +`<body data-old-phone><b>${escapeHtml(copy.brand)}</b><h1>${escapeHtml(copy.oldPhoneTitle)}</h1><p>${escapeHtml(copy.oldPhoneBody)}</p><p>${escapeHtml(copy.oldPhoneOther)}</p></body></html>`;
}
let made:{from:string;css:string}|null=null;
/** The two addresses above; null for every other one. */
export function handleOldPhone(request:Request,css:string):Response|null{
 const url=new URL(request.url);
 if(request.method!=="GET"&&request.method!=="HEAD")return null;
 if(url.pathname===OLD_PAGE_PATH)return new Response(oldPhonePage(url),{headers:{"content-type":"text/html; charset=utf-8","cache-control":"public, max-age=3600","x-robots-tag":"noindex, nofollow"}});
 if(url.pathname!==OLD_CSS_PATH)return null;
 if(made?.from!==css)made={from:css,css:oldStylesheet(css)};
 return new Response(made.css,{headers:{"content-type":"text/css; charset=utf-8","cache-control":"public, max-age=31536000, immutable","x-robots-tag":"noindex"}});
}
