/**
 * One number for the owner's list of problems (docs/handoff/WATCH.md): "in this store a page broke". No text of the error, no address, nothing about the
 * visitor. Sentry keeps the details; this only counts, so that many at once become one message. At most one a page and three a tab.
 */
import {publicBrowserConfig} from "../store/staging-public-config";
import {IGNORE_ERRORS} from "./sentry-config";

const STORE=/^\/(sa|ae|om|eg|iq)(?:\/|$)/;
let told=0;
export const __resetTold=()=>{told=0;};
/** Ours to count: a real error, not the visitor's connection, not a browser's own noise, not an add-on's script. */
export function countsAsBroken(error:unknown,file?:string):boolean{
 if(!(error instanceof Error))return false;
 const text=error.name+": "+error.message;
 if(IGNORE_ERRORS.some(x=>typeof x==="string"?text.includes(x):x.test(error.message))||/AbortError|TimeoutError|NetworkError|Failed to fetch|Load failed|dynamically imported module|Importing a module script failed/i.test(text))return false;
 return file===undefined||(!!file&&typeof window!=="undefined"&&file.startsWith(window.location.origin+"/"));
}
export function noteBrokenPage(error:unknown,file?:string,send:typeof fetch=fetch):boolean{
 if(typeof window==="undefined"||told>=1||!countsAsBroken(error,file))return false;
 const store=STORE.exec(window.location.pathname)?.[1];if(!store)return false;
 told++;
 try{const n=Number(sessionStorage.getItem("ym-broken")??0);if(n>=3)return false;sessionStorage.setItem("ym-broken",String(n+1));}catch{/* storage refused: one a page still holds */}
 const c=publicBrowserConfig(import.meta.env.VITE_YAWMIYATI_SUPABASE_URL,import.meta.env.VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY);
 void send(c.origin+"/rest/v1/rpc/public_error_note",{method:"POST",keepalive:true,headers:{apikey:c.key,"content-type":"application/json"},body:JSON.stringify({p_store:store})}).catch(()=>undefined);
 return true;
}
