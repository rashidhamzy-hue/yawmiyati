import {useEffect,useRef,useState} from "react";
import type {MarketCode} from "./markets";
import type {CodErrors,CodForm} from "./cod-checkout";
import {lineId,type CartLine} from "./shop-cart";
import {attemptKey,rememberPlacedOrder,submitCodOrder} from "./order-client";
import {prepareRobotCheck,robotToken} from "./robot-check";
import {ownerAccessToken} from "./owner-session";
import {orderRegions} from "./delivery-fees";
import {formatPrice} from "./public-catalog";
import {chromeCopy} from "./chrome-copy";
import {shopCopy} from "./shop-copy";
import {customerServiceCopy} from "./customer-service-copy";
import {marketExperience} from "./market-experience";
import {COMMERCE_EVENTS} from "@/lib/analytics/commerce-tracking";
import {holdPurchaseContact,track} from "@/lib/analytics/analytics";

/**
 * Sending an order, in ONE place: the order page (ShopCartPage) and the form on the product page (OneStepOrder) both use
 * it, so there is one order path, one attempt id, one robot check and one set of answers. It was the order page's own
 * code until 28 Dec 2026; nothing in it was changed when it moved here.
 */
const destKey=(m:MarketCode)=>"yawmiyati.destination."+m;
export type OrderQuote={subtotal_minor:number;delivery_minor:number;total_minor:number};
export type SendOrder={lines:readonly CartLine[];
 /** What the page shows as the amount at the door, delivery included: the server refuses to charge another one. */
 total:bigint;can:boolean;ownerTest:boolean;quantity_offer:boolean;set:boolean};
const basketKey=(lines:readonly CartLine[],total:bigint)=>JSON.stringify([lines.map(l=>[lineId(l),l.quantity]),String(total)]);

export function useOrderSend(market:MarketCode,{active,onPlaced,onClosed,unavailable}:{
 /** The form is on screen and an order can be sent: the robot check starts then. */
 active:boolean;
 /** After an accepted order, before the page moves to the order's own page. */
 onPlaced:()=>void;
 /** The store closed ordering meanwhile. */
 onClosed:()=>void;
 /** What to say when a product of the order is no longer on sale. */
 unavailable:string}){
 const copy=shopCopy(market),regions=orderRegions(market);
 const [destination,setDestination]=useState<string>("");
 const [formValid,setFormValid]=useState(false),[form,setFormState]=useState<CodForm|null>(null);
 const [sending,setSending]=useState(false),[notice,setNotice]=useState<string|null>(null),[serverErrors,setServerErrors]=useState<CodErrors>({});
 // One id per order attempt: a double tap or a retry is the same order, and the same id names the analytics event.
 // It stays the same after a lost answer or "try again", and changes with the basket, the phone or the total.
 const attempt=useRef<{id:string;key:string}|null>(null);
 // "Send" is never a dead grey button: pressed with something missing, it names every missing field (25 Dec 2026).
 const [reveal,setReveal]=useState(0);
 // When the server's total differs from the one on screen she is shown the new total and confirms THAT one.
 // Only for the very basket it was worked out for: another quantity, or prices read again, drop it.
 const [requote,setRequote]=useState<{basket:string;quote:OrderQuote}|null>(null);
 useEffect(()=>active?prepareRobotCheck("order"):undefined,[active]);
 useEffect(()=>{if(orderRegions(market).length)try{setDestination(window.sessionStorage.getItem(destKey(market))??"");}catch{/* no session storage */}},[market]);
 const chooseDestination=(v:string)=>{setDestination(v);try{window.sessionStorage.setItem(destKey(market),v);}catch{/* ignore */}};
 const regionChosen=!regions.length||regions.some(r=>r.value===destination);
 // The "complete your details" line goes away by itself once nothing is missing.
 const nothingMissing=formValid&&regionChosen;
 useEffect(()=>{if(nothingMissing)setNotice(n=>n===copy.orderFixFields?null:n);},[nothingMissing]); // eslint-disable-line react-hooks/exhaustive-deps
 /** The server's own figures for this very basket, once it has answered with another total. */
 const quoteFor=(lines:readonly CartLine[],total:bigint):OrderQuote|null=>requote?.basket===basketKey(lines,total)?requote.quote:null;
 const setForm=(f:CodForm)=>{setFormState(f);setServerErrors({});};

 const send=async({lines,total,can,ownerTest,quantity_offer,set}:SendOrder)=>{
  if(!can||sending)return;
  if(!formValid||!form||!regionChosen){
   setReveal(n=>n+1);setNotice(copy.orderFixFields);track("checkout_incomplete",{market,form_valid:formValid,region:regionChosen});
   if(formValid&&!regionChosen)document.querySelector<HTMLSelectElement>("[data-order-region]")?.focus();
   return;
  }
  const expected=quoteFor(lines,total)?.total_minor??Number(total),key=attemptKey(lines,form.phone,expected);
  if(attempt.current?.key!==key)attempt.current={id:crypto.randomUUID(),key};
  const eventId=attempt.current.id;
  setSending(true);setNotice(null);setServerErrors({});
  const robot=await robotToken("order");
  const answer=await submitCodOrder({robot,market,event_id:eventId,lines,form,destination:regions.length?destination||null:null,expected_total_minor:expected,ownerToken:ownerTest?ownerAccessToken():null});
  setSending(false);
  if(answer.status==="ok"){
   // The shared event id: order_submitted here, and its Meta twin "Purchase" (Pixel + server) carry the same one.
   // An owner test order is not a sale: no order_submitted, so no Purchase reaches PostHog, the Pixel or the server event.
   if(!answer.test){holdPurchaseContact({phone:form.phone,name:form.name});track(COMMERCE_EVENTS.orderSubmitted,{market,event_id:answer.event_id,order_number:answer.order_number,value_minor:String(answer.total_minor),slugs:answer.slugs,quantity:answer.pieces,
    free_delivery:answer.delivery_minor===0,quantity_offer,set,next:answer.next});}
   rememberPlacedOrder({market,order_number:answer.order_number,total_minor:answer.total_minor,delivery_minor:answer.delivery_minor,next:answer.next,...(answer.test?{test:true}:{})});
   onPlaced();
   window.location.assign("/"+market+"/order/"+answer.order_number);
   return;
  }
  if(answer.status!=="try_again")attempt.current=null;
  const c=chromeCopy(market);
  if(answer.status==="refused")setNotice(copy.orderRefused);
  else if(answer.status==="price_changed"){track("order_price_changed",{market});setRequote({basket:basketKey(lines,total),quote:answer.quote});setNotice(copy.orderPriceChanged+" "+copy.totalAtDoor+": "+formatPrice(BigInt(answer.quote.total_minor),market));}
  else if(answer.status==="unavailable")setNotice(unavailable);
  else if(answer.status==="short"){track("order_short",{market,slugs:[answer.slug],can:answer.can});
   // A line of the cart, or a product inside a set of it: then the cart's own words, because the shopper never chose that product by name.
   const line=lines.find(l=>l.kind==="item"&&l.slug===answer.slug);setNotice(!line?unavailable:answer.can>0?copy.orderFewer(line.title,answer.can):copy.orderNoneLeft(line.title));}
  else if(answer.status==="checkout_off"){onClosed();setNotice(customerServiceCopy[market].preCheckoutNotice);}
  else if(answer.status==="fix_form"){
   if(answer.field==="name")setServerErrors({name:c.errNameReal});
   else if(answer.field==="destination")setNotice(copy.chooseDestination);
   else if(answer.field==="phone")setServerErrors({phone:answer.other_market?c.errPhoneOtherCountry(marketExperience[market].regionName,marketExperience[answer.other_market].regionName):c.errPhoneRequired});
   else if(answer.field==="city")setServerErrors({city:c.errCity(c.formCity)});
   else setServerErrors({address:c.errAddress});
  }else setNotice(copy.orderTryAgain);
 };
 return {regions,destination,chooseDestination,regionChosen,formValid,setFormValid,setForm,sending,notice,clearNotice:()=>setNotice(null),serverErrors,reveal,quoteFor,send};
}
