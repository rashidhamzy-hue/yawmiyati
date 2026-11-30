import {describe,expect,it} from "vitest";
import {CURRENCY_SIGNS,formatMoney} from "@/lib/store/money";
import {formatListingPrice,formatPrice} from "@/lib/store/public-catalog";
import {marketIdentity} from "@/lib/store/market-identity";
import {markets,type MarketCode} from "@/lib/store/markets";

// Prices use the currency abbreviation on every device, never a currency sign: the new riyal sign (U+20C1) showed as an
// empty box on phones whose fonts do not have it (owner's phone test, 30 Nov 2026).
const all=Object.keys(markets) as MarketCode[];
describe("prices",()=>{
 it("write Western digits, then the market's abbreviation from the dictionary",()=>{
  expect(formatPrice("22500","sa")).toBe("225\u00a0ر.س");
  expect(formatPrice("22550","sa")).toBe("225.50\u00a0ر.س");
  expect(formatPrice("1999900","ae")).toBe("19,999\u00a0د.إ");
  expect(formatPrice("12500","om")).toBe("12.500\u00a0ر.ع");
  expect(formatPrice("12000","om")).toBe("12\u00a0ر.ع");
  expect(formatPrice("45000","eg")).toBe("450\u00a0ج.م");
  expect(formatPrice("25000000","iq")).toBe("25,000\u00a0د.ع");
  expect(formatListingPrice({listing_id:"-",slug:"-",title:"-",price_minor:"22500",currency:"SAR"},"sa")).toBe("225.00\u00a0ر.س");
 });
 it("never contain a currency sign, the new riyal sign, an Arabic-Indic digit or a currency code, in any market",()=>{
  for(const m of all)for(const minor of [1n,99n,100n,12345n,999999999n])for(const style of ["exact","compact"] as const){
   const text=formatMoney(minor,m,style);
   expect(text,m).not.toMatch(CURRENCY_SIGNS);
   expect(text).not.toContain("\u20c1");
   expect(text).not.toMatch(/[\u0660-\u0669\u06f0-\u06f9]|SAR|AED|OMR|EGP|IQD|SR|\$/);
   expect(text.endsWith("\u00a0"+marketIdentity[m].currencyLabel)).toBe(true);
   expect(text).toMatch(/^[0-9][0-9,]*(\.[0-9]+)?\u00a0/);
  }
 });
 it("is the same text whatever the device's locale data says",()=>{
  const original=Intl.NumberFormat;
  // A device whose currency formatting uses the new sign.
  (Intl as {NumberFormat:unknown}).NumberFormat=function(){return {format:()=>"\u20c1 225",formatToParts:()=>[{type:"currency",value:"\u20c1"}]};} as never;
  try{expect(formatPrice("22500","sa")).toBe("225\u00a0ر.س");}finally{(Intl as {NumberFormat:unknown}).NumberFormat=original;}
 });
 it("refuses a negative amount",()=>{expect(()=>formatMoney(-1n,"sa")).toThrow();});
});
