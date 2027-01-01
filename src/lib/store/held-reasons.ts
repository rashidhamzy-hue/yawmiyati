import type {OrderAsk} from "./brain-client";
import type {MarketCode} from "./markets";

/** Why an order is held or refused, in the owner's words. No limit is named: the exact figures live in the database only. */
const WHY:Record<string,string>={
 invalid_name:"the name does not look real",unreal_name:"the name is a joke or an insult",unreal_phone:"the phone number looks made up",duplicate_order:"the same phone just ordered the same basket",
 too_many_orders_phone:"too many orders from this phone in an hour",too_many_pieces_phone:"too many pieces for one phone number at the same time",too_many_orders_browser:"many orders from the same kind of phone on one connection",many_orders_connection:"many orders from one internet connection",
 connection_flood:"a flood of orders from one internet connection",trouble_connection:"most orders from this connection ended badly this week",refused_before:"this phone refused a parcel, and none was delivered since",
 refused_twice:"this phone refused two parcels",false_and_refused:"this phone refused a parcel, and you cancelled a false order from it",first_order:"it is the first order of this customer in this store (quiet opening)",day_cap:"the store has reached its orders for today; the order itself looks fine",no_answer_before:"Taager reached nobody for the last two orders of this phone",cancelled_before:"you cancelled a held order from this phone before",large_order:"an unusually big order",
 very_large_order:"the amount is very high",robot:"the robot check says it was a program",robot_unproved:"the robot check got no proof of a person",
};
export const heldWhy=(reasons:readonly string[])=>reasons.map(r=>WHY[r]??r.replace(/_/g," ")).join("; ");

type Decide=(m:MarketCode,id:string,decision:"released"|"released_old"|"cancelled",anyway?:boolean)=>Promise<Partial<OrderAsk>|null>;
/**
 * Send a waiting order on to Taager. Three things are looked at only now, and each is one question with its figures: are Taager's figures of its products
 * too old (then the small sync first, docs/handoff/SYNC-RHYTHM.md), did Taager's price rise so far that the order earns too little, and are enough pieces
 * left (a waiting order keeps none from other customers, docs/handoff/ORDER-NEVER-LOST.md, section 7). `false`: it keeps waiting.
 */
export async function releaseOrder(decide:Decide,m:MarketCode,id:string,ask:(question:string)=>boolean=q=>window.confirm(q)):Promise<boolean>{
 let r=await decide(m,id,"released");
 if(r?.old){
  if(!ask(`Taager's price and stock for order ${r.order_ref} were last read ${r.old.hours} hours ago.\n\nBetter first: press Cancel here, open Taager and press the bookmark "Taager sync" (about ${r.old.minutes} min), then send the order.\n\nPress OK only to send it with the old figures.`))return false;
  r=await decide(m,id,"released_old");
 }
 if(r?.price){if(!ask(`Taager's price rose since order ${r.order_ref} was placed: ${r.price.title}.\n\nThe order now ${r.price.loses?"loses":"earns only"} about $${r.price.usd}.${r.short?` And only ${r.short.can} of ${r.short.asked} pieces are left: ${r.short.title}.`:""} Send it anyway?`))return false;}
 else if(r?.short){if(!ask(`Only ${r.short.can} of ${r.short.asked} pieces are left for order ${r.order_ref}: ${r.short.title}.\n\nTaager may not be able to send it all. Send it anyway?`))return false;}
 else return true;
 await decide(m,id,"released",true);return true;
}
