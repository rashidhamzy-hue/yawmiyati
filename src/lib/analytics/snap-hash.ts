/**
 * Customer data is hashed (SHA-256, Web Crypto) before it leaves for Snapchat, after Snap's normalisation rules
 * (Conversions API → Parameters): a phone as digits only, with the country code, without a leading "00" or "+" and
 * without the number's own leading 0; an e-mail trimmed and lower-cased. The phone rule is the one `meta-hash.ts` already
 * applies, so the same function is used. Nothing here logs or stores what it is given.
 */
import type {MarketCode} from "@/lib/store/markets";
import {metaPhone,sha256Hex} from "./meta-hash";

/** " Person@Example.com " → "person@example.com"; null when it is not an e-mail address. */
export function snapEmail(raw:unknown):string|null{
 if(typeof raw!=="string"||raw.length>254)return null;
 const email=raw.trim().toLowerCase();
 return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:null;
}
export type SnapHashedContact={ph?:string[];em?:string[]};
/**
 * The hashed `user_data` fields for one customer of one store. Unusable input is left out, never sent raw.
 * Only the phone and the e-mail are sent: Snap's examples show both as lists of hashes. A hashed name or country is
 * left out on purpose (their exact shape is not shown in Snap's examples, and the phone is the match key that counts).
 */
export async function snapHashedContact(market:MarketCode,contact:{phone?:unknown;email?:unknown}):Promise<SnapHashedContact>{
 const out:SnapHashedContact={},phone=metaPhone(market,contact.phone),email=snapEmail(contact.email);
 if(phone)out.ph=[await sha256Hex(phone)];
 if(email)out.em=[await sha256Hex(email)];
 return out;
}
