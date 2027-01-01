/**
 * The one list of events: a name, its one meaning, and when a second one is the SAME thing and must not be counted again.
 * `track()` (analytics.ts) takes only names of this list and applies the rule, so a page that reports twice is still counted once.
 *   page    once while she stays on that page (coming back to the page later is a new visit to it)
 *   thing   once per page for the same thing: the named properties say which (the same product, the same search words)
 *   words   once for the same search words until the page is loaded anew: the search window and the results page speak of one search
 *   order   once for an order number, for as long as the tab lives, also after a reload
 *   each    every time: each one is an act of its own
 * The names are read by the owner's reports (supabase/functions/_shared/owner/traffic.ts, _shared/learn/posthog.ts) and by the ad
 * channels (ads-event.ts): never rename one here alone.
 */
import {tabGet,tabSet} from "@/lib/store/tab-store";

type Rule={once:"each"|"page"|"words"|"order"}|{once:"thing";by:readonly string[]};
const each={once:"each"} as const,page={once:"page"} as const,thing=(...by:string[])=>({once:"thing" as const,by});
export const EVENTS={
 // The nine that matter.
 $pageview:page, // A page was opened.
 product_viewed:thing("slug"), // A product's own page was opened.
 search_typed:{once:"words"}, // She searched for these words; `results` says how many products were found (the search window asks for ten at most).
 search_no_results:{once:"words"}, // Those words found nothing. Always beside one search_typed with results 0.
 add_to_cart:each, // A product, a pair or a set went into the cart; `source` says from where.
 offer_selected:thing("slug","quantity"), // She chose a quantity price on a product's page. A pair or a set she takes is an add_to_cart with its source.
 checkout_viewed:page, // The order form was opened with products in it: the order page, or the first touch of the form on a product's page.
 order_submitted:{once:"order"}, // An order was accepted and has a number. Never one of the owner's test orders.
 assistant_answer:each, // The helper was asked a question and answered; `intent` is its kind, never the words.
 // Around them.
 checkout_started:page, // She began to fill in the order form.
 cart_viewed:page, // The cart was opened with products in it.
 products_seen:each, // Product cards were on the screen. Each card once a page (commerce-tracking.ts).
 product_clicked:each, // A tap on a product card.
 product_scroll:thing("slug","depth"), // A product's page was read down to a quarter, half, three quarters or its end.
 set_viewed:thing("slug"), // A set's own page was opened.
 free_delivery_reached:page, // The cart reached free delivery.
 assistant_opened:each, // The helper's window was opened.
 consent_decided:each, // She answered the consent question.
 store_chosen:each, // She chose a country on the first page.
 country_notice_shown:page, // She was told that this store delivers in another country than the one she is in.
 country_notice_closed:each, // She closed that notice.
 country_notice_click:each, // She went to the other store from that notice.
 // What stopped an order.
 checkout_field_error:thing("field"), // A field of the order form was not right; `field` names it, never what she wrote.
 checkout_incomplete:each, // She pressed send before the form was complete.
 order_price_changed:each, // The total had changed; she was shown the new one.
 order_closed_product:each, // A product in the order was no longer on sale.
 order_short:each, // Fewer pieces were left than she ordered.
 closed_products_removed:each, // She took products no longer on sale out of the cart.
 // The owner's offer preview only, never a shopper's page.
 pack_changed:each, // Preview: another pack was chosen.
 cart_line_updated:each, // Preview: a cart line changed.
 remove_from_cart:each, // Preview: a cart line was removed.
 delivery_zone_selected:each, // Preview: a delivery zone was chosen.
} as const satisfies Record<string,Rule>;
export type EventName=keyof typeof EVENTS;

const ORDERS="yawmiyati.counted.v1";
let path="",done=new Set<string>();
const words=new Set<string>();
const orders=():string[]=>{try{const v:unknown=JSON.parse(tabGet(ORDERS)??"[]");return Array.isArray(v)?v.filter((x):x is string=>typeof x==="string"):[];}catch{return [];}};
/** May this event be counted? Asking marks it as counted. */
export function firstTime(event:EventName,props:Record<string,unknown>,pathname:string):boolean{
 const rule:Rule=EVENTS[event];
 if(pathname!==path){path=pathname;done=new Set();}
 if(!rule||rule.once==="each")return true;
 if(rule.once==="order"){
  const n=props["order_number"];if(typeof n!=="string")return true;
  const had=orders(),key="order|"+n;
  // Kept on this page too, for a browser that refuses every storage.
  if(had.includes(n)||done.has(key))return false;
  done.add(key);tabSet(ORDERS,JSON.stringify([...had,n].slice(-20)));return true;
 }
 if(rule.once==="words"){const w=event+"|"+String(props["market"]??"")+"|"+String(props["query"]??"").trim().toLowerCase();if(words.has(w))return false;words.add(w);return true;}
 const key=event+(rule.once==="thing"?"|"+rule.by.map(k=>String(props[k]??"")).join("|"):"");
 if(done.has(key))return false;
 done.add(key);return true;
}
