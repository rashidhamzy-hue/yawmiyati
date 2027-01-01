import {priceWords} from "@/lib/store/price-copy";
import {useEffect,useRef} from "react";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice} from "@/lib/store/public-catalog";
import {setLineQuantity,useShopCart,lineId,type CartItemLine} from "@/lib/store/shop-cart";
import {useOrderSend,type OrderQuote} from "@/lib/store/use-order-send";
import {shopCopy} from "@/lib/store/shop-copy";
import {CodCheckoutForm} from "./CodCheckoutForm";
import {OrderRegionField} from "./OrderRegionField";
import {Notice} from "./PageParts";

/**
 * The order form on the product page (owner, 28 Dec 2026; the switch is one-step-order.ts). It orders the one product of
 * the page, in the quantity chosen above it, through the very same path as the order page (use-order-send.ts): the same
 * checks, attempt id, robot check and server. Its code is downloaded only where the switch is on and ordering is open.
 */
export default function OneStepOrder({market,line,products,total,ownerTest,offer,isSet,shown,onQuote,onClosed}:{market:MarketCode;line:CartItemLine;
 /** What the chosen pieces cost, and with delivery: the amount at the door. */
 products:bigint;total:bigint;ownerTest:boolean;
 /** The chosen quantity has a real quantity price; the product is a set (both for the purchase event). */
 offer:boolean;isSet:boolean;
 /** The products' price as this store shows it, for the events. */
 shown:string;
 /** The server's own figures once they differ from the page's: the bar shows them too. */
 onQuote:(quote:OrderQuote|null)=>void;onClosed:()=>void}){
 const copy=shopCopy(market),cart=useShopCart(market);
 const id=lineId(line);
 // The cart is for orders of several products and stays as it is. This product alone leaves it: it has just been ordered.
 const order=useOrderSend(market,{active:true,onPlaced:()=>{setLineQuantity(market,id,0);},onClosed,unavailable:copy.oneStepUnavailable});
 const quote=order.quoteFor([line],total);
 // What the notice said was about the pieces chosen then: another choice makes it untrue (a changed total names its amount).
 // Not when the form first appears: a press in that very moment would lose its answer.
 const chosen=useRef(`${id} ${line.quantity}`);
 useEffect(()=>{const now=`${id} ${line.quantity}`;if(chosen.current!==now){chosen.current=now;order.clearNotice();}},[id,line.quantity]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{onQuote(quote);},[quote]); // eslint-disable-line react-hooks/exhaustive-deps
 const pay=quote?BigInt(quote.total_minor):total,free=quote?quote.delivery_minor===0:total===products;
 const event={market,slugs:[line.slug],quantity:line.quantity};
 return <div className="ym-card space-y-4 p-4 sm:p-5" data-one-step-order="">
  {ownerTest&&<Notice tone="owner" data-owner-test="">{copy.ownerTestMode}</Notice>}
  <CodCheckoutForm keep market={market} onValidityChange={order.setFormValid} onChange={order.setForm} onConsent={order.setConsent} serverErrors={order.serverErrors} reveal={order.reveal}
   region={order.regions.length>0?<OrderRegionField market={market} order={order}/>:undefined} basket={{...event,value_minor:String(total)}}
   oneStep={{viewed:{...event,lines:1,value_minor:shown,free_delivery:free,quantity_offer:offer,set:isSet,one_step:true}}}/>
  {cart.lines.some(l=>lineId(l)!==id)&&<p className="text-xs leading-6 text-muted-foreground" data-only-this="">{copy.onlyThisProduct}</p>}
  <dl className="rounded-card bg-muted px-4 py-3 text-sm" data-door-total="">
   <div className="flex items-baseline justify-between gap-3 font-semibold"><dt>{copy.totalAtDoor}</dt><dd className="ym-price text-xl" data-door-sum="">{formatPrice(pay,market)}</dd></div>
  </dl>
  {order.notice&&<Notice alert className="font-medium" data-order-notice="">{order.notice}</Notice>}
  {order.notice===copy.orderRefused&&<a href={"/"+market+"/info/help#message"} className="btn-outline btn-compact" data-order-write="">{copy.orderRefusedWrite}</a>}
  <button type="button" disabled={order.sending} aria-disabled={order.sending} aria-busy={order.sending} data-submit-order="" data-checkout={ownerTest?"owner-test":"on"} data-form-valid={order.formValid}
   onClick={()=>void order.send({lines:[line],total,can:true,ownerTest,quantity_offer:offer,set:isSet})} className="btn-primary w-full disabled:opacity-60">{order.sending?copy.orderSending:quote?priceWords.goOn:copy.sendOrder}</button>
 </div>;
}
