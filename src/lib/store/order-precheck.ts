import {PLACED_ORDER} from "./order-client";
/**
 * A head script for the order page (1 Jan 2027). The order just placed is known only to this tab, so the server's page holds both the thank-you
 * (without its number) and the look-up; where this tab placed the order in the address, <html data-order-placed> shows the thank-you before the
 * page's code runs. Without it the look-up was painted first and then replaced. OrderPage.tsx takes the mark away.
 */
export const ORDER_PLACED_PRECHECK=`try{var k=${JSON.stringify(PLACED_ORDER)},v=null;try{v=sessionStorage.getItem(k)}catch(e){}if(!v){var n=JSON.parse(window.name||"null");v=n&&n[k]}var o=JSON.parse(v||"null"),a=location.pathname.split("/").filter(Boolean);if(o&&o.market===a[0]&&o.order_number===decodeURIComponent(a[a.length-1]))document.documentElement.setAttribute("data-order-placed",o.next==="review"?"review":"")}catch(e){}`;
