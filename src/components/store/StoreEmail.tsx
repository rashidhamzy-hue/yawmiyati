import {BRAND} from "@/lib/brand";
import {Mail} from "lucide-react";
import {chromeCopy} from "@/lib/store/chrome-copy";
import type {MarketCode} from "@/lib/store/markets";
/** The address customers write to (brand.ts, `contact`), beside the message form: help, delivery and returns, privacy, About and the footer. Empty: nothing. */
export function StoreEmail({market,className=""}:{market:MarketCode;className?:string}){
 if(!BRAND.contact)return null;
 return <p className={"flex flex-wrap items-center gap-x-2 "+className} data-store-email=""><Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true"/>{chromeCopy(market).emailLabel}: <a href={"mailto:"+BRAND.contact} className="ym-link"><bdi dir="ltr">{BRAND.contact}</bdi></a></p>;
}
