/**
 * The owner's session, as far as the storefront is concerned (owner test orders, session 7).
 *
 * /admin keeps the signed-in owner's short-lived access token for this browser tab (sessionStorage; about an hour).
 * The storefront only READS it: it never signs in, never renews and never stores anything itself. With a token it asks
 * the database "is this session an owner of this store?" and shows the order form in test mode if so. That answer only
 * decides what the page shows. Whether an order is accepted as a test order is decided again on the server, from the
 * same token (yawmiyati-order → order_test_owner): nothing in the browser can make an order a test order.
 */
import type {MarketCode} from "./markets";
import {catalogConfig} from "./store-catalog";

export const OWNER_ACCESS_KEY="yawmiyati-owner-access";
/** /admin calls this whenever its session is renewed, and with null on sign-out. */
export function keepOwnerAccess(session:{access:string;expiresIn:number}|null,now:number=Date.now()){
 try{
  if(!session)window.sessionStorage.removeItem(OWNER_ACCESS_KEY);
  else window.sessionStorage.setItem(OWNER_ACCESS_KEY,JSON.stringify({token:session.access,exp:now+Math.max(0,session.expiresIn)*1000}));
 }catch{/* private mode: no test mode on the storefront, nothing else changes */}
}
/** The tab's owner token while it is still valid for at least a minute; otherwise null. */
export function ownerAccessToken(now:number=Date.now()):string|null{
 try{
  const v:unknown=JSON.parse(window.sessionStorage.getItem(OWNER_ACCESS_KEY)??"null");
  if(!v||typeof v!=="object")return null;
  const {token,exp}=v as {token?:unknown;exp?:unknown};
  return typeof token==="string"&&token.split(".").length===3&&token.length<4096&&typeof exp==="number"&&exp-now>60_000?token:null;
 }catch{return null;}
}
const answers=new Map<MarketCode,{at:number;token:string;owner:boolean}>();
/** Is this tab signed in as an owner of this market's store (and is the store visible)? False on any doubt. */
export async function fetchOwnerTestMode(market:MarketCode,request:typeof fetch=fetch,now:number=Date.now()):Promise<boolean>{
 const {origin,key}=catalogConfig,token=typeof window==="undefined"?null:ownerAccessToken(now);
 if(!origin||!key||!token)return false;
 const hit=answers.get(market);
 if(request===fetch&&hit&&hit.token===token&&now-hit.at<60_000)return hit.owner;
 try{
  const response=await request(new URL("/rest/v1/rpc/order_test_owner",origin),{method:"POST",headers:{apikey:key,authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({p_store:market}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  const data:unknown=response.ok?await response.json():null;
  const owner=!!data&&typeof data==="object"&&(data as Record<string,unknown>)["market"]===market&&(data as Record<string,unknown>)["owner"]===true&&(data as Record<string,unknown>)["store_visible"]===true;
  if(request===fetch)answers.set(market,{at:now,token,owner});
  return owner;
 }catch{return false;}
}
