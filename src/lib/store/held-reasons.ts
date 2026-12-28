/** Why an order is held or refused, in the owner's words. No limit is named: the exact figures live in the database only. */
const WHY:Record<string,string>={
 invalid_name:"the name does not look real",unreal_name:"the name is a joke or an insult",unreal_phone:"the phone number looks made up",duplicate_order:"the same phone just ordered the same basket",
 too_many_orders_phone:"too many orders from this phone in an hour",too_many_orders_browser:"many orders from the same kind of phone on one connection",many_orders_connection:"many orders from one internet connection",
 connection_flood:"a flood of orders from one internet connection",trouble_connection:"most orders from this connection ended badly this week",refused_before:"this phone refused a parcel in the last 90 days",
 refused_twice:"this phone refused two parcels",no_answer_before:"this phone did not answer Taager's calls before",cancelled_before:"you cancelled a held order from this phone before",large_order:"an unusually big order",
 very_large_order:"the amount is very high",robot:"the robot check says it was a program",robot_unproved:"the robot check got no proof of a person",
};
export const heldWhy=(reasons:readonly string[])=>reasons.map(r=>WHY[r]??r.replace(/_/g," ")).join("; ");
