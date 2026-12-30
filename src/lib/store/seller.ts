import type {MarketCode} from "./markets";
import {pageCopy} from "./page-copy";
import {BRAND} from "../brand";

/**
 * WHO SELLS, and two sentences about order details. Prepared on 30 Dec 2026, all OFF and all EMPTY: nothing below is
 * drawn anywhere. This is the one place for them; the footer, the terms page and the privacy page read it.
 *
 * To switch on (the owner's words, after the lawyer's answer; no one else writes them):
 *   1. SELLER: `line` is the seller line exactly as approved, the contact address is `contact` of the
 *      brand configuration (supabase/functions/_shared/brand.ts; an e-mail address becomes a link, anything else is text). Then `on: true`.
 *   2. ORDER_DETAILS: `days` only with the number the clean-up really uses (docs/handoff/CUSTOMER-DATA.md: the switch
 *      `customer_data_rule` must be on first), `countries` the countries where the order site and the database really
 *      keep the details. Then `on: true`. A missing one leaves its sentence out.
 * An empty value is never shown, even with the switch on. Who pays for a return is not here: the owner has not confirmed it.
 */
export type Seller={on:boolean;line:string;contact:string};
export const SELLER:Seller={on:false,line:"",contact:BRAND.contact};
export type OrderDetails={on:boolean;days:number|null;countries:readonly string[]};
export const ORDER_DETAILS:OrderDetails={on:false,days:null,countries:[]};

/** What the pages draw, or null: nothing. */
export function sellerShown(seller:Seller=SELLER):{line:string;contact:string;href:string|null}|null{
 const line=seller.line.trim(),contact=seller.contact.trim();
 if(!seller.on||!line)return null;
 return {line,contact,href:/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)?"mailto:"+contact:null};
}
/** The privacy page's section on order details, or null. */
export function orderDetailsSection(market:MarketCode,details:OrderDetails=ORDER_DETAILS):readonly [string,string]|null{
 if(!details.on)return null;
 const copy=pageCopy(market),said=[...(details.days&&details.days>0?[copy.privacyKeptDays(details.days)]:[]),...(details.countries.length?[copy.privacyKeptIn(details.countries.join("، "))]:[])];
 return said.length?[copy.privacyKeptTitle,said.join(" ")]:null;
}
