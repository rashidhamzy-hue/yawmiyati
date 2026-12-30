/**
 * DESIGN ONLY (25 Dec 2026): not wired to any database, job or route. See docs/handoff/ADS-READINESS.md, section 7.
 *
 * A cash-on-delivery store earns on DELIVERED orders, not on placed ones: a campaign that brings orders people refuse
 * at the door looks good on "Purchase" and loses money. So when an order's status later becomes delivered, refused or
 * returned, the server (never the browser) can tell Meta, naming the SAME order as the Purchase did:
 *   - `custom_data.order_id` is the order number, as in the Purchase;
 *   - the event id is derived from the order number and the status, so a status read twice (the nightly read sees the
 *     same order every night) is counted once;
 *   - `action_source` is "system_generated": the event comes from our order records, not from a page visit, so it
 *     carries no IP address, browser name or cookie. The only match key is the phone, hashed, read from the order at
 *     that moment and never kept by this code.
 * Ads Manager can then optimise for the custom conversion "OrderDelivered" instead of "Purchase", and "OrderRefused" /
 * "OrderReturned" can be excluded audiences or a quality report. Placed, confirmed and shipped send nothing: they are
 * steps, not outcomes.
 */
import {feedId} from "./feed-id";
import {markets,type MarketCode} from "@/lib/store/markets";
import {hashedContact} from "./meta-hash";
import {metaValue,ORDER_NUMBER} from "./meta-events";

export type OrderStatus="placed"|"confirmed"|"shipped"|"delivered"|"refused"|"returned";
export const STATUS_EVENT:Partial<Record<OrderStatus,"OrderDelivered"|"OrderRefused"|"OrderReturned">>={delivered:"OrderDelivered",refused:"OrderRefused",returned:"OrderReturned"};
export const statusEventId=(orderNumber:string,status:OrderStatus)=>status+"."+orderNumber;

export type OrderStatusChange={market:MarketCode;order_number:string;status:OrderStatus;
 /** When the status changed (ms). Meta refuses events older than 7 days. */
 at:number;
 /** What the customer paid or was to pay at the door, in minor units, and what was in the order. Never a cost or a profit. */
 total_minor:number;slugs:readonly string[];pieces:number;
 /** From the order record, for hashing only. `name` is accepted and never used: only the phone is hashed (owner, 26 Dec 2026). */
 phone?:string;name?:string};
export type OrderStatusEvent={event_name:string;event_time:number;event_id:string;action_source:"system_generated";user_data:Record<string,unknown>;custom_data:Record<string,unknown>};

const SLUG=/^[a-z0-9][a-z0-9-]{1,159}$/,WEEK=7*24*3600*1000;
/**
 * The server-only event for one status change, or null when nothing should be sent: a step that is not an outcome,
 * an order of another store, an amount that is not a whole number of minor units, a change older than Meta accepts,
 * or no usable phone (an event nobody can be matched to is noise).
 */
export async function orderStatusEvent(change:OrderStatusChange,now=Date.now()):Promise<OrderStatusEvent|null>{
 const name=STATUS_EVENT[change.status];
 if(!name||!Object.hasOwn(markets,change.market))return null;
 if(!ORDER_NUMBER.test(change.order_number)||!change.order_number.startsWith(change.market.toUpperCase()+"-"))return null;
 if(!Number.isSafeInteger(change.total_minor)||change.total_minor<0)return null;
 if(!Number.isFinite(change.at)||change.at>now+60_000||now-change.at>WEEK)return null;
 const user=await hashedContact(change.market,{phone:change.phone});
 if(!user.ph)return null;
 const ids=change.slugs.filter(s=>SLUG.test(s)).slice(0,20).map(feedId);
 return {event_name:name,event_time:Math.floor(change.at/1000),event_id:statusEventId(change.order_number,change.status),action_source:"system_generated",user_data:{...user},
  custom_data:{order_id:change.order_number,value:metaValue(change.market,change.total_minor),currency:markets[change.market].currency,
   ...(ids.length?{content_ids:ids,content_type:"product"}:{}),...(Number.isInteger(change.pieces)&&change.pieces>0?{num_items:change.pieces}:{})}};
}
