import type {MarketCode} from "@/lib/store/markets";
import {formatPrice} from "@/lib/store/public-catalog";
/** An amount taken off («−28 ر.س»): the minus stays in front of the figure on an Arabic line. */
export function AmountOff({minor,market}:{minor:bigint;market:MarketCode}){
 return <bdi><span dir="ltr">−</span>{formatPrice(minor,market)}</bdi>;
}
