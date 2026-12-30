/**
 * The customer's phone is hashed (SHA-256, Web Crypto) before it leaves for TikTok, after TikTok's rule: the full number
 * with the country code AND the leading "+" ("+966512345678"). Meta and Snapchat hash the same digits without the "+".
 * The phone and only the phone (owner, 26 Dec 2026: "hashed only"). Nothing here logs or stores what it is given.
 */
import type {MarketCode} from "@/lib/store/markets";
import {metaPhone,sha256Hex} from "./meta-hash";

export type TiktokHashedContact={phone?:string[]};
export async function tiktokHashedContact(market:MarketCode,contact:{phone?:unknown}):Promise<TiktokHashedContact>{
 const phone=metaPhone(market,contact.phone);
 return phone?{phone:[await sha256Hex("+"+phone)]}:{};
}
