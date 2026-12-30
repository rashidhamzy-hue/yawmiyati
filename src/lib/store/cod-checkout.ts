/**
 * COD checkout form rules per market: the minimum a courier and Taager's confirmation
 * call need (name, mobile, city, address). Pure and unit-tested; nothing is stored or sent.
 */
import type {MarketCode} from "./markets";
import {chromeCopy} from "./chrome-copy";
import {marketExperience} from "./market-experience";
import {phoneFromOtherMarket} from "./visitor-country";
import {addressProblem,cityProblem,nameProblem,oneDigitPhone} from "../../../supabase/functions/_shared/order/form-text";

export type CodForm={name:string;phone:string;city:string;address:string;notes:string};
export type CodField=keyof CodForm;
export type CodErrors=Partial<Record<CodField,string>>;

export const dialCode:Record<MarketCode,string>={sa:"+966",ae:"+971",om:"+968",eg:"+20",iq:"+964"};
/** National mobile number after removing a leading 0: pattern + example shown to shoppers. The server's own patterns are the same (order-quality.ts). */
const mobile:Record<MarketCode,{re:RegExp;example:string}>={
 sa:{re:/^5\d{8}$/,example:"05xxxxxxxx"},
 ae:{re:/^5\d{8}$/,example:"05xxxxxxxx"},
 om:{re:/^[79]\d{7}$/,example:"9xxxxxxx"},
 eg:{re:/^1[0125]\d{8}$/,example:"01xxxxxxxxx"},
 iq:{re:/^7\d{9}$/,example:"07xxxxxxxxx"},
};
export const phoneExample=(m:MarketCode)=>mobile[m].example;
// The region (emirate, wilayat, governorate…) is chosen from the supplier's list above the form; the city field's label
// is chrome.formCity («المدينة»), and the district is asked once, in the address field's hint.

const arabicDigits="٠١٢٣٤٥٦٧٨٩",persianDigits="۰۱۲۳۴۵۶۷۸۹";
export function toLatinDigits(s:string){return s.replace(/[٠-٩۰-۹]/g,d=>String(Math.max(arabicDigits.indexOf(d),persianDigits.indexOf(d))));}

/** Normalises what shoppers type or paste (spaces, dots, the unseen marks of a contact list, Arabic digits, +code, 00code, leading 0) to E.164, or null. */
export function normalizePhone(market:MarketCode,raw:string):string|null{
 let d=toLatinDigits(raw).replace(/[\s\-().\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,"");
 const code=dialCode[market].slice(1);
 if(d.startsWith("+"))d=d.slice(1);else if(d.startsWith("00"))d=d.slice(2);
 if(d.startsWith(code)&&d.length>code.length+7)d=d.slice(code.length);
 if(d.startsWith("0"))d=d.slice(1);
 if(!/^\d+$/.test(d)||!mobile[market].re.test(d))return null;
 return "+"+code+d;
}

/**
 * A second number (the form on the product page, optional) travels at the end of the address, the one field the courier
 * reads and the store's database never keeps or reads back. Not in the note: the nightly order reader copies the note of
 * a closed order into the database (learn/woo-orders.ts), and a phone number must never land there.
 * The first number again adds nothing and is left out. The server takes 300 characters: a long address gives way, never the number.
 */
export function withSecondPhone(market:MarketCode,f:CodForm,second:string):CodForm{
 const n=normalizePhone(market,second);
 if(!n||n===normalizePhone(market,f.phone)||!f.address.trim())return f;
 const tail="، "+chromeCopy(market).phone2InAddress(n);
 return {...f,address:f.address.trim().slice(0,300-tail.length)+tail};
}
export const secondPhoneBad=(market:MarketCode,second:string):boolean=>{if(!second.trim())return false;const n=normalizePhone(market,second);return !n||oneDigitPhone(n);};

export function validateCod(market:MarketCode,f:CodForm):CodErrors{
 const e:CodErrors={},c=chromeCopy(market);
 const name=f.name.trim();
 if(name.length<3)e.name=c.errName;
 else if(/\d/.test(toLatinDigits(name)))e.name=c.errNameDigits;
 // The server judges with the same rules (form-text.ts): a test word or one repeated letter is put right here.
 else if(nameProblem(name))e.name=c.errNameReal;
 if(!f.phone.trim())e.phone=c.errPhoneRequired;
 else if(!normalizePhone(market,f.phone)){
  // A number from another of our countries gets a clear way out instead of a format error.
  const other=phoneFromOtherMarket(market,f.phone);
  e.phone=other?c.errPhoneOtherCountry(marketExperience[market].regionName,marketExperience[other].regionName):c.errPhone(phoneExample(market));
 }
 else if(oneDigitPhone(normalizePhone(market,f.phone)!))e.phone=c.errPhoneRepeated(phoneExample(market));
 if(cityProblem(f.city))e.city=c.errCity(c.formCity);
 if(addressProblem(f.address))e.address=c.errAddress;
 if(f.notes.length>200)e.notes=c.errNote;
 return e;
}
