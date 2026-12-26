import {deliveredOn} from "../../../supabase/functions/_shared/pricing/switch";
import {publicRead} from "./public-read";
import type {MarketCode} from "./markets";
import {markets} from "./markets";
import {marketIdentity} from "./market-identity";
import {customerServiceCopy} from "./customer-service-copy";
import {commerceFacts} from "@/lib/seo/commerce-facts";
import {marketLocal} from "./market-local";
import {counted,NOUNS} from "../../../supabase/functions/_shared/arabic";
/**
 * The customer-facing part of the facts read from the supplier's own information pages (public_market_facts):
 * delivery fee, delivery days, return window. Only facts that agree with our figures or that the owner confirmed
 * arrive here. Where a confirmed fact differs from the sentence we wrote by hand (customer-service-copy.ts), a
 * sentence in the store's one standard Arabic is built from the confirmed number. Never names the supplier.
 */
export type PolicyFacts={deliveryFeeMinor:number|null;deliveryZones:{places:string[];feeMinor:number}[]|null;deliveryDays:{min:number;max:number}|null;returnDays:number|null;returnDefectOnly:boolean};
const int=(v:unknown,max:number)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0&&v<=max?v:null;
export function parsePolicyFacts(data:unknown):PolicyFacts|null{
 if(!data||typeof data!=="object")return null;
 const d=data as Record<string,any>;
 const zones=Array.isArray(d.delivery_fee?.zones)?d.delivery_fee.zones.map((z:any)=>({places:Array.isArray(z?.places)?z.places.filter((p:unknown)=>typeof p==="string").slice(0,40):[],feeMinor:int(z?.fee_minor,1e12)})).filter((z:{feeMinor:number|null})=>z.feeMinor!==null):null;
 const min=int(d.delivery_days?.min,60),max=int(d.delivery_days?.max,60);
 return {deliveryFeeMinor:int(d.delivery_fee?.flat_minor,1e12),deliveryZones:zones&&zones.length?zones:null,deliveryDays:min&&max&&min<=max?{min,max}:null,
  returnDays:int(d.returns?.days,90),returnDefectOnly:d.returns?.defect_only===true};
}
/** "يوم واحد", "يومين", "يوم إلى يومين", "2 إلى 5 أيام", "7 أيام", "14 يومًا": the form that follows «خلال». Western digits. */
export function daysPhrase(_market:MarketCode,min:number,max:number):string{
 if(min===max)return counted(max,NOUNS.day,true);
 if(max===2)return "يوم إلى يومين";
 return min+" إلى "+counted(max,NOUNS.day,true);
}
/** Sentences built from a confirmed number. One text for all five markets; the country name is the only local word. Part of the market dictionary (dictionary.ts). */
const templates=(market:MarketCode)=>({
 shippingFlat:(fee:string)=>"رسوم التوصيل داخل "+marketLocal[market].name+" "+fee+" للطلب كله.",
 deliveryWithin:(d:string)=>"بعد تأكيد الطلب، يصل عادةً خلال "+d+".",
 returnsWithin:(d:string)=>"يمكنك طلب الاسترجاع خلال "+d+". احتفظ برقم الطلب.",
 returnsDefectWithin:(d:string)=>"إذا وصلك منتج معيب أو مختلف عن الوصف، يمكنك طلب استرجاعه خلال "+d+".",
});
export const policyTemplates:Record<MarketCode,ReturnType<typeof templates>>={sa:templates("sa"),ae:templates("ae"),om:templates("om"),eg:templates("eg"),iq:templates("iq")};
const amount=(market:MarketCode,minor:number)=>{const digits=markets[market].minorDigits,v=minor/10**digits;return (Number.isInteger(v)?v.toLocaleString("en-US"):v.toFixed(digits))+" "+marketIdentity[market].currencyLabel;};
/**
 * The three policy sentences for a market: our hand-written one while the confirmed facts say the same (or say nothing),
 * the template sentence when a confirmed fact differs. Egypt's zone list stays hand-written; only a flat fee is templated.
 */
export function policySentences(market:MarketCode,facts:PolicyFacts|null):{shipping:string;delivery:string;returns:string;changed:("shipping"|"delivery"|"returns")[]}{
 const copy=customerServiceCopy[market],known=commerceFacts[market],t=policyTemplates[market],out={shipping:copy.shipping,delivery:copy.delivery,returns:copy.returns,changed:[] as ("shipping"|"delivery"|"returns")[]};
 if(!facts)return out;
 const digits=markets[market].minorDigits;
 // A store whose prices include delivery states no fee of its own; a dearer confirmed fee is put into the prices first (PRICING-V2.md).
 if(!deliveredOn(market)&&facts.deliveryFeeMinor!==null&&!facts.deliveryZones&&known.flatShipping!==null&&facts.deliveryFeeMinor!==Math.round(Number(known.flatShipping)*10**digits)){out.shipping=t.shippingFlat(amount(market,facts.deliveryFeeMinor));out.changed.push("shipping");}
 if(facts.deliveryDays&&(!known.deliveryDays||known.deliveryDays.min!==facts.deliveryDays.min||known.deliveryDays.max!==facts.deliveryDays.max)){out.delivery=t.deliveryWithin(daysPhrase(market,facts.deliveryDays.min,facts.deliveryDays.max));out.changed.push("delivery");}
 const knownReturn=known.returnDays??known.defectiveOnlyReturnDays;
 if(facts.returnDays!==null&&facts.returnDays!==knownReturn){out.returns=(facts.returnDefectOnly?t.returnsDefectWithin:t.returnsWithin)(daysPhrase(market,facts.returnDays,facts.returnDays));out.changed.push("returns");}
 return out;
}
// Read through the public RPC; kept for five minutes per Worker instance (policy facts change a few times a year).
const cache=new Map<string,{at:number;facts:PolicyFacts|null}>();
export async function fetchPolicyFacts(origin:string,key:string,market:MarketCode,request:typeof fetch=fetch,now:number=Date.now()):Promise<PolicyFacts|null>{
 const id=origin+"|"+market,hit=cache.get(id);
 if(hit&&now-hit.at<300_000&&request===fetch)return hit.facts;
 let facts:PolicyFacts|null=null;
 try{
  const url=new URL(origin);
  if(url.protocol!=="https:"||url.pathname!=="/"||!key)return null;
  const response=await publicRead(request,url,key,"facts",{p_store:market},4000);
  if(response.ok)facts=parsePolicyFacts(await response.json());
 }catch{facts=null;}
 if(request===fetch)cache.set(id,{at:now,facts});
 return facts;
}
