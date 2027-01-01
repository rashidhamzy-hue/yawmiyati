import {priceWords} from "./price-copy";
import {useEffect,useState} from "react";
import type {MarketCode} from "./markets";
import {phoneExample,type CodErrors,type CodForm} from "./cod-checkout";
import {lineId,type CartLine} from "./shop-cart";
import {rememberPlacedOrder,submitCodOrder} from "./order-client";
import {rememberOrdered} from "./picks";
import type {ClosedLine,ConsentSent,OrderAnswer} from "./order-client";
import {endOrderAttempt,orderAttempt} from "./order-attempt";
import {forgetTyped} from "./typed-form";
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
/** Longer than the robot check (4 s) and the order request (45 s) together: whatever hangs on her phone, the button is hers again after this. */
export const SEND_CEILING_MS=60_000;
const inTime=<T,>(work:Promise<T>,late:T):Promise<T>=>new Promise((done,fail)=>{const t=setTimeout(()=>done(late),SEND_CEILING_MS);work.then(v=>{clearTimeout(t);done(v);},e=>{clearTimeout(t);fail(e);});});
const destKey=(m:MarketCode)=>"yawmiyati.destination."+m;
export type OrderQuote={subtotal_minor:number;delivery_minor:number;total_minor:number};
export type SendOrder={lines:readonly CartLine[];
 /** What the page shows as the amount at the door, delivery included: the server refuses to charge another one. */
 total:bigint;can:boolean;ownerTest:boolean;quantity_offer:boolean;set:boolean};
/** Measuring and tidying up after an accepted order: whatever fails there, she still reaches her order's page. */
const quietly=(f:()=>void)=>{try{f();}catch{/* the order is placed: nothing here may stand in its way */}};
const basketKey=(lines:readonly CartLine[],total:bigint)=>JSON.stringify([lines.map(l=>[lineId(l),l.quantity]),String(total)]);

export function useOrderSend(market:MarketCode,{active,onPlaced,onClosed,unavailable,named}:{
 /** The form is on screen and an order can be sent: the robot check starts then. */
 active:boolean;
 /** After an accepted order, before the page moves to the order's own page. */
 onPlaced:()=>void;
 /** The store closed ordering meanwhile. */
 onClosed:()=>void;
 /** What to say when a product of the order is no longer on sale. */
 unavailable:string;
 /** The page can go on without a closed product: it gets the closed lines, and the notice names them. */
 named?:(closed:readonly ClosedLine[])=>readonly string[]}){
 const copy=shopCopy(market),regions=orderRegions(market);
 const [destination,setDestination]=useState<string>("");
 const [formValid,setFormValid]=useState(false),[form,setFormState]=useState<CodForm|null>(null);
 const [sending,setSending]=useState(false),[notice,setNotice]=useState<string|null>(null),[serverErrors,setServerErrors]=useState<CodErrors>({});
 // "Send" is never a dead grey button: pressed with something missing, it names every missing field (25 Dec 2026).
 const [reveal,setReveal]=useState(0);
 const [closed,setClosed]=useState<readonly ClosedLine[]>([]);
 // The two consent boxes: empty until she ticks one, and never kept between two visits of the page.
 const [consent,setConsent]=useState<ConsentSent|null>(null);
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
  const expected=quoteFor(lines,total)?.total_minor??Number(total);
  setSending(true);setNotice(null);setClosed([]);setServerErrors({});
  // One id per order attempt (order-attempt.ts): a double tap, a retry or a page read again is the same order, and the same id names the
  // analytics event. It changes with the basket or the phone, and ends with an accepted or a refused order.
  // Whatever fails on her phone on the way, the button comes back with "try again" (30 Dec 2026: an old phone stayed on "sending" for ever).
  let answer:OrderAnswer={status:"try_again"};
  try{
  answer=await inTime((async():Promise<OrderAnswer>=>{
  const eventId=await orderAttempt(market,lines,form.phone,ownerTest);
  const robot=await robotToken("order").catch(()=>null);
  return submitCodOrder({robot,market,event_id:eventId,lines,form,destination:regions.length?destination||null:null,expected_total_minor:expected,consent:ownerTest?null:consent,ownerToken:ownerTest?ownerAccessToken():null});
  })(),{status:"try_again"});
  }catch{answer={status:"try_again"};}finally{setSending(false);}
  if(answer.status==="ok"||answer.status==="refused"||answer.status==="new_attempt")endOrderAttempt(market);
  if(answer.status==="ok"){
   const placed=answer;
   quietly(()=>forgetTyped(market));
   rememberPlacedOrder({market,order_number:placed.order_number,total_minor:placed.total_minor,delivery_minor:placed.delivery_minor,next:placed.next,...(placed.test?{test:true}:{})});
   // The shared event id: order_submitted here, and its Meta twin "Purchase" (Pixel + server) carry the same one.
   // An owner test order is not a sale: no order_submitted, so no Purchase reaches PostHog, the Pixel or the server event.
   quietly(()=>{if(!placed.test){holdPurchaseContact({phone:form.phone,name:form.name});track(COMMERCE_EVENTS.orderSubmitted,{market,event_id:placed.event_id,order_number:placed.order_number,value_minor:String(placed.total_minor),slugs:placed.slugs,quantity:placed.pieces,
    free_delivery:placed.delivery_minor===0,quantity_offer,set,next:placed.next});}});
   // "Picked for you" leaves out what she ordered: kept in this browser only, after her yes, never for an owner test (picks.ts).
   quietly(()=>{if(!placed.test)rememberOrdered(market,placed.slugs,lines);});
   quietly(onPlaced);
   window.location.assign("/"+market+"/order/"+placed.order_number);
   return;
  }
  const c=chromeCopy(market);
  const gone=(list:readonly ClosedLine[])=>{const names=named?.(list)??[];if(names.length)setClosed(list);return names.length?copy.orderClosed(names):null;};
  if(answer.status==="refused")setNotice(copy.orderRefused);
  else if(answer.status==="price_changed"){track("order_price_changed",{market});setRequote({basket:basketKey(lines,total),quote:answer.quote});setNotice(priceWords.changed(formatPrice(BigInt(answer.quote.total_minor),market)));}
  else if(answer.status==="unavailable"){track("order_closed_product",{market,lines:answer.closed.length});setNotice(gone(answer.closed)??unavailable);}
  else if(answer.status==="short"){track("order_short",{market,slugs:[answer.slug],can:answer.can});
   // A line of the cart, or a product inside a set of it: then the cart's own words, because the shopper never chose that product by name.
   const line=lines.find(l=>l.kind==="item"&&l.slug===answer.slug);setNotice(gone(answer.closed)??(!line?unavailable:answer.can>0?copy.orderFewer(line.title,answer.can):copy.orderNoneLeft(line.title)));}
  else if(answer.status==="checkout_off"){onClosed();setNotice(answer.why==="sync"?copy.orderingPaused:customerServiceCopy[market].preCheckoutNotice);}
  else if(answer.status==="fix_form"){
   if(answer.field==="name")setServerErrors({name:c.errNameReal});
   else if(answer.field==="destination")setNotice(copy.chooseDestination);
   else if(answer.field==="phone")setServerErrors({phone:answer.other_market?c.errPhoneOtherCountry(marketExperience[market].regionName,marketExperience[answer.other_market].regionName):answer.reason==="repeated_digit"?c.errPhoneRepeated(phoneExample(market)):c.errPhoneRequired});
   else if(answer.field==="city")setServerErrors({city:c.errCity(c.formCity)});
   else setServerErrors({address:c.errAddress});
  }else setNotice(copy.orderTryAgain);
 };
 return {regions,destination,chooseDestination,regionChosen,formValid,setFormValid,setForm,sending,notice,closed,say:(text:string|null)=>{setNotice(text);setClosed([]);},clearNotice:()=>{setNotice(null);setClosed([]);},serverErrors,reveal,quoteFor,send,setConsent};
}
