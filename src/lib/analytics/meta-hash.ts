/**
 * Customer data is hashed (SHA-256, Web Crypto) before it leaves for Meta, after Meta's normalisation rules:
 * trimmed and lower-cased; a phone as digits only with the country code and no leading zeros or "+" (E.164 digits);
 * a name without punctuation; the country as its two-letter code. Nothing here logs or stores what it is given.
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
/** Lower case, trimmed, no punctuation or digits, one space between words. */
export function metaName(raw:unknown):{first:string;last:string|null}|null{
 if(typeof raw!=="string"||raw.length>120)return null;
 const words=raw.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\s]/gu," ").trim().split(/\s+/).filter(Boolean);
 if(!words.length)return null;
 return {first:words[0]!,last:words.length>1?words[words.length-1]!:null};
}
export type HashedContact={ph?:string[];fn?:string[];ln?:string[];country?:string[]};
/** The hashed `user_data` fields for one customer of one store. Unusable input is left out, never sent raw. */
export async function hashedContact(market:MarketCode,contact:{phone?:unknown;name?:unknown}):Promise<HashedContact>{
 const out:HashedContact={},phone=metaPhone(market,contact.phone),name=metaName(contact.name);
 if(phone)out.ph=[await sha256Hex(phone)];
 if(name){out.fn=[await sha256Hex(name.first)];if(name.last)out.ln=[await sha256Hex(name.last)];}
 if(phone||name)out.country=[await sha256Hex(market)];
 return out;
}
