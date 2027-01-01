import type {OrderShort} from "./brain-client";
import type {MarketCode} from "./markets";

/** Why an order is held or refused, in the owner's words. No limit is named: the exact figures live in the database only. */
const WHY:Record<string,string>={
 invalid_name:"the name does not look real",unreal_name:"the name is a joke or an insult",unreal_phone:"the phone number looks made up",duplicate_order:"the same phone just ordered the same basket",
 too_many_orders_phone:"too many orders from this phone in an hour",too_many_pieces_phone:"too many pieces for one phone number at the same time",too_many_orders_browser:"many orders from the same kind of phone on one connection",many_orders_connection:"many orders from one internet connection",
 connection_flood:"a flood of orders from one internet connection",trouble_connection:"most orders from this connection ended badly this week",refused_before:"this phone refused a parcel in the last 90 days",
 refused_twice:"this phone refused two parcels",first_order:"it is the first order of this customer in this store (quiet opening)",day_cap:"the store has reached its orders for today; the order itself looks fine",no_answer_before:"this phone did not answer Taager's calls before",cancelled_before:"you cancelled a held order from this phone before",large_order:"an unusually big order",
 very_large_order:"the amount is very high",robot:"the robot check says it was a program",robot_unproved:"the robot check got no proof of a person",
};
export const heldWhy=(reasons:readonly string[])=>reasons.map(r=>WHY[r]??r.replace(/_/g," ")).join("; ");

type Decide=(m:MarketCode,id:string,decision:"released"|"cancelled",anyway?:boolean)=>Promise<{order_ref:string;short?:OrderShort}|null>;
/**
 * Send a waiting order on to Taager. A waiting order keeps no pieces from other customers, so they are looked for only now; when too few are left the
 * owner is asked once more, with the figures (docs/handoff/ORDER-NEVER-LOST.md, section 7). `false`: it keeps waiting.
 */
export async function releaseOrder(decide:Decide,m:MarketCode,id:string,ask:(question:string)=>boolean=q=>window.confirm(q)):Promise<boolean>{
 const r=await decide(m,id,"released"),s=r?.short;
 if(!s)return true;
 if(!ask(`Only ${s.can} of ${s.asked} pieces are left for order ${r!.order_ref}: ${s.title}.\n\nTaager may not be able to send it all. Send it anyway?`))return false;
 await decide(m,id,"released",true);return true;
}
