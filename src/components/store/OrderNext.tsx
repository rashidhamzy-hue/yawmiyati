import {Clock,Smartphone} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {shopCopy} from "@/lib/store/shop-copy";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {FACT_ICON} from "./PageParts";

/**
 * What happens after an order, on the thank-you page (one-step-order.ts): who calls, what to do about it, the hours only
 * where they are a confirmed fact (today nowhere), and the store's published delivery sentence. Every line is the
 * dictionary's own. An order that waits for a look first is not promised a confirmation call: `review` says what is true.
 */
export default function OrderNext({market,review}:{market:MarketCode;review:boolean}){
 const shop=shopCopy(market),service=customerServiceCopy[market];
 const rows=[
  {id:"call",Icon:FACT_ICON.call,text:review?shop.orderUnderReview:shop.orderUnknownCaller},
  {id:"near",Icon:Smartphone,text:shop.orderPhoneNear},
  ...(service.callHours?[{id:"hours",Icon:Clock,text:shop.orderCallHours(service.callHours)}]:[]),
  {id:"delivery",Icon:FACT_ICON.delivery,text:service.delivery},
 ];
 return <ul className="mt-3 space-y-2.5 border-t border-border pt-3 text-sm leading-7" data-order-next-steps="">{rows.map(({id,Icon,text})=><li key={id} className="flex items-start gap-3" data-next={id}><Icon className="mt-1 h-5 w-5 shrink-0 text-primary" strokeWidth={1.6} aria-hidden="true"/><span className="min-w-0">{text}</span></li>)}</ul>;
}
