import {CALENDAR,parseCalendar,type CalendarDay,type CalendarKey} from "../../../supabase/functions/_shared/calendar";
import type {MarketCode} from "./markets";
import {marketLocal} from "./market-local";
export {calendarDay,parseCalendar,type CalendarDay} from "../../../supabase/functions/_shared/calendar";

/** The owner's list, once a page has read it with the store's offers (public_store_offers → `calendar`); until then the list on file. The same for all stores. */
let days:readonly CalendarDay[]=CALENDAR;
export function keepCalendar(v:unknown):void{const read=parseCalendar(v);if(read)days=read;}
export const calendar=():readonly CalendarDay[]=>days;
/** For tests. */
export function resetCalendar(){days=CALENDAR;}

const formats=new Map<MarketCode,Intl.DateTimeFormat>();
/** The store's own date, "2027-02-08". */
export function localDay(market:MarketCode,now:number=Date.now()):string{
 let f=formats.get(market);if(!f){f=new Intl.DateTimeFormat("en-CA",{timeZone:marketLocal[market].timeZone,year:"numeric",month:"2-digit",day:"2-digit"});formats.set(market,f);}
 return f.format(now);
}
/** True on the days themselves and, with `before`, on that many days before the first one. */
export function onDay(key:CalendarKey,market:MarketCode,now:number=Date.now(),list:readonly CalendarDay[]=days,before=0):boolean{
 const today=localDay(market,now);return list.some(d=>d.key===key&&new Date(Date.parse(d.starts)-before*86_400_000).toISOString().slice(0,10)<=today&&today<=d.ends);
}
/** Days since `from` on which couriers rest: an order is not late because of them. */
export function closedDays(market:MarketCode,from:number,now:number=Date.now(),list:readonly CalendarDay[]=days):number{
 const first=localDay(market,from),today=localDay(market,now),DAY=86_400_000;let n=0;
 for(const d of list)if(d.closed)for(let t=Date.parse(d.starts);t<=Date.parse(d.ends);t+=DAY){const at=new Date(t).toISOString().slice(0,10);if(at>first&&at<=today)n++;}
 return n;
}
/**
 * What the delivery facts add on these days, and on no other: that it MAY take longer. No new time and no promise, because Taager publishes none for these days.
 * The words are the same in every country (docs/ARABIC-STYLE.md).
 */
export const HOLIDAY_DELIVERY:Partial<Record<CalendarKey,string>>={
 ramadan:"في شهر رمضان قد يستغرق التوصيل وقتًا أطول من المعتاد.",
 eid_al_fitr:"في أيام عيد الفطر قد يستغرق تأكيد الطلب وتوصيله وقتًا أطول من المعتاد.",
 eid_al_adha:"في أيام عيد الأضحى قد يستغرق تأكيد الطلب وتوصيله وقتًا أطول من المعتاد.",
};
export function holidayDelivery(market:MarketCode,now:number=Date.now()):string|null{
 const d=days.find(x=>x.says&&HOLIDAY_DELIVERY[x.key]&&onDay(x.key,market,now));return d?HOLIDAY_DELIVERY[d.key]!:null;
}
