/**
 * The Ramadan look (prepared 30 Dec 2026, OFF): in Ramadan and on the two Eids the home page opens with the souq at
 * night (Ramadan) or the Eid picture, the guide in her Ramadan pose and her greeting of the season. Nothing else changes: no price, no offer, no product order
 * (products of the season are `season.ts`), and no lantern, star or crescent anywhere outside these days.
 *
 * The days are the store's one calendar (`calendar.ts`, corrected by the owner in /admin when the moon is seen), in the
 * store's own time zone: the look starts on the first day of Ramadan and ends with the last day of Eid al-Fitr,
 * and shows again on Eid al-Adha. On both Eids the hero is the Eid picture (31 Dec 2026).
 * The switch is the owner's: it stays `false` until the owner says so.
 */
import {onDay} from "./calendar";
import type {MarketCode} from "./markets";
export const RAMADAN_LOOK=false;
const onEid=(market:MarketCode,now:number)=>onDay("eid_al_fitr",market,now)||onDay("eid_al_adha",market,now);
export function ramadanLook(market:MarketCode,now:number=Date.now(),on:boolean=RAMADAN_LOOK):boolean{
 return on&&(onDay("ramadan",market,now)||onEid(market,now));
}
/** The words differ on Eid: Ramadan is over then. */
export function ramadanWords(market:MarketCode,now:number=Date.now()):"ramadan"|"eid"{return onEid(market,now)?"eid":"ramadan";}
