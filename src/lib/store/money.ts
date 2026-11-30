import {markets,type MarketCode} from "./markets";
import {marketIdentity} from "./market-identity";

/**
 * Every price a shopper reads is written here: Western digits, then the market's currency abbreviation from the
 * dictionary (market-identity.ts: «ر.س», «د.إ», «ر.ع», «ج.م», «د.ع»).
 *
 * Never the browser's own currency formatting: since 2025 newer phones write the Saudi riyal with its new sign (U+20C1),
 * which many phone fonts do not have, so shoppers saw an empty box where the currency should be (owner's phone test,
 * 30 Nov 2026), while desktops still wrote «ر.س». The abbreviation is the same on every device.
 */
export const CURRENCY_SIGNS=/[₠-⃏$£¥﷼]/u;
const group=(whole:bigint)=>whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g,",");
export function formatMoney(amountMinor:bigint,market:MarketCode,style:"exact"|"compact"="compact"):string{
 if(amountMinor<0n)throw Error("Invalid amount");
 const digits=markets[market].minorDigits,unit=10n**BigInt(digits),whole=amountMinor/unit,minor=amountMinor%unit;
 const fraction=digits>0&&(style==="exact"||minor!==0n)?"."+minor.toString().padStart(digits,"0"):"";
 // A no-break space keeps the amount and its currency on one line.
 return group(whole)+fraction+" "+marketIdentity[market].currencyLabel;
}
