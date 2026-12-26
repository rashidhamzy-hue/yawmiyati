/**
 * The customer's phone is hashed (SHA-256, Web Crypto) before it leaves for Meta, after Meta's normalisation rule:
 * digits only with the country code and no leading zeros or "+" (E.164 digits). Nothing else about a person is hashed
 * or sent. Nothing here logs or stores what it is given.
 */
import {normalizePhone} from "@/lib/store/cod-checkout";
import type {MarketCode} from "@/lib/store/markets";

export async function sha256Hex(text:string):Promise<string>{
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
 return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
/** "05 1234 5678" in the Saudi store → "966512345678"; null when it is not a mobile number of that country. */
export function metaPhone(market:MarketCode,raw:unknown):string|null{
 if(typeof raw!=="string"||raw.length>40)return null;
 const e164=normalizePhone(market,raw);
 return e164?e164.slice(1):null;
}
export type HashedContact={ph?:string[]};
/**
 * The hashed `user_data` field for one customer of one store: the phone, and only the phone (owner, 26 Dec 2026:
 * "hashed only"). No name, address, e-mail or country is sent in any form. Unusable input is left out, never sent raw.
 */
export async function hashedContact(market:MarketCode,contact:{phone?:unknown}):Promise<HashedContact>{
 const phone=metaPhone(market,contact.phone);
 return phone?{ph:[await sha256Hex(phone)]}:{};
}
