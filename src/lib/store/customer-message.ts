import {useEffect,useState} from "react";
import type {MarketCode} from "./markets";
import {catalogConfig} from "./store-catalog";
import {offerFixturesRequested,previewCatalogActive} from "./offer-source";
import {normalizePhone,toLatinDigits} from "./cod-checkout";
import {unrealPhone} from "../../../supabase/functions/_shared/order/form-text";
import {typedOrderNumber} from "./order-lookup";
import {robotToken} from "./robot-check";

/**
 * The customer's message to the store (docs/handoff/OWNER-CHANNEL-2026-12-27.md, part B). The form is shown only while
 * the owner has it switched on (`public_customer_form`, off until then): a form nobody reads is never shown. The server
 * function `yawmiyati-message` checks everything again, limits spam and keeps the message for 90 days.
 */
export const MESSAGE_TOPICS=["complaint","damaged","return","cancel","person","other","change","call_again","late","lost_parcel","wrong","missing_item","refund","warranty"] as const;
export type MessageTopic=typeof MESSAGE_TOPICS[number];
export type MessageDraft={message:string;contact:string;order:string;website:string};
export type MessageField="message"|"contact"|"order";
/** `case`: the number of the case this message opened or joined («SA-C123456»). */
export type MessageAnswer={state:"saved";case?:string}|{state:"limited"}|{state:"failed"}|{state:"invalid";field:MessageField};
export const MESSAGE_MIN=5,MESSAGE_MAX=1500;

const EMAIL=/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"'.]{2,}$/;
/** A mobile number of this store's country, by the order form's own rule, that is not plainly made up; or an e-mail address. The server judges the same (customer-form.ts). */
export function contactFits(market:MarketCode,raw:string):boolean{
 // Marks a phone's contact list adds around a number are not part of it.
 const t=toLatinDigits(raw.normalize("NFKC")).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,"").trim();
 if(t.includes("@"))return EMAIL.test(t);
 const phone=/^\+?[\d\s().-]+$/.test(t)?normalizePhone(market,t.replace(/\./g,"")):null;
 return !!phone&&!unrealPhone(phone);
}
/** The first thing wrong with each field, before anything is sent. */
export function wrongFields(market:MarketCode,d:MessageDraft):MessageField[]{
 const out:MessageField[]=[],text=d.message.trim().length;
 if(text<MESSAGE_MIN||text>MESSAGE_MAX)out.push("message");
 if(!contactFits(market,d.contact))out.push("contact");
 if(d.order.trim()&&!typedOrderNumber(market,d.order))out.push("order");
 return out;
}
const live=()=>!offerFixturesRequested&&!previewCatalogActive()&&!!catalogConfig.origin&&!!catalogConfig.key;
const headers=()=>({apikey:catalogConfig.key!,authorization:"Bearer "+catalogConfig.key,"Content-Type":"application/json"});

/** Never throws. `id` is the draft's own: sending it twice keeps one message. */
export async function sendMessage(market:MarketCode,id:string,topic:MessageTopic,d:MessageDraft,request:typeof fetch=fetch):Promise<MessageAnswer>{
 if(request===fetch&&!live())return {state:"failed"};
 try{
  const robot=await robotToken("message");
  const res=await request(new URL("/functions/v1/yawmiyati-message",catalogConfig.origin??"https://preview.invalid"),{method:"POST",headers:headers(),body:JSON.stringify({market,id,topic,...d,...(robot?{robot}:{})}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
  const data=await res.json().catch(()=>null) as {status?:unknown;field?:unknown;case?:unknown}|null;
  if(res.status===200&&data?.status==="saved")return {state:"saved",...(typeof data.case==="string"&&/^[A-Z]{2}-C\d{6}$/.test(data.case)?{case:data.case}:{})};
  if(res.status===429)return {state:"limited"};
  if(data?.status==="invalid"&&(data.field==="message"||data.field==="contact"||data.field==="order"))return {state:"invalid",field:data.field};
 }catch{/* below */}
 return {state:"failed"};
}
let asked:Promise<boolean>|null=null;
/** Whether the owner's form is on. Asked once per visit; no answer, or an older database, is "off". */
export async function formIsOn(request:typeof fetch=fetch):Promise<boolean>{
 if(request===fetch&&!live())return false;
 try{const res=await request(new URL("/rest/v1/rpc/public_customer_form",catalogConfig.origin??"https://preview.invalid"),{method:"POST",headers:headers(),body:"{}",redirect:"error",signal:AbortSignal.timeout(8000)});return res.ok&&await res.json()===true;}
 catch{return false;}
}
/** Whether the form is on, asked once per visit and only when a page or an answer would show it. */
export const customerFormOn=():Promise<boolean>=>asked??=formIsOn();
/** For the help and returns pages. */
export function useCustomerForm(active:boolean):boolean{
 const [on,setOn]=useState(false);
 useEffect(()=>{if(!active)return;let alive=true;void customerFormOn().then(v=>{if(alive)setOn(v);});return()=>{alive=false;};},[active]);
 return on;
}
