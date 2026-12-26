/**
 * The customer's phone is hashed (SHA-256, Web Crypto) before it leaves for Snapchat, after Snap's normalisation rule
 * (Conversions API → Parameters): digits only, with the country code, without a leading "00" or "+" and without the
 * number's own leading 0. It is the rule `meta-hash.ts` already applies, so the same function is used. Nothing here
 * logs or stores what it is given.
 */
import type {MarketCode} from "@/lib/store/markets";
import {metaPhone,sha256Hex} from "./meta-hash";

export type SnapHashedContact={ph?:string[]};
/**
 * The hashed `user_data` field for one customer of one store: the phone, and only the phone (owner, 26 Dec 2026:
 * "hashed only"). No name, address or e-mail is sent in any form. Unusable input is left out, never sent raw.
 */
export async function snapHashedContact(market:MarketCode,contact:{phone?:unknown}):Promise<SnapHashedContact>{
 const phone=metaPhone(market,contact.phone);
 return phone?{ph:[await sha256Hex(phone)]}:{};
}
