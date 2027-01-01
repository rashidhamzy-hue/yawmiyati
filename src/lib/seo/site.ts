/**
 * S5 — search-engine and AI-search foundations for the store's domain.
 *
 * Indexing is OFF. The one switch is `indexing-switch.ts`; every rule that reads it is in `indexing.ts`
 * (page robots tags, robots.txt, the X-Robots-Tag header). Turning it on needs the owner's explicit approval.
 *
 * Canonical, hreflang, sitemaps, llms.txt and the product feed always use the
 * production origin, so staging copies point search engines at the real store.
 */
import {markets,type MarketCode} from "@/lib/store/markets";
import {BRAND_ORIGIN} from "@/lib/brand";
import {storesWith} from "./section-stores";

/** The production origin, from the brand configuration (src/lib/brand.ts: `domain`). */
export const SITE_ORIGIN=BRAND_ORIGIN;
/** The switch and its rules live in indexing-switch.ts and indexing.ts; re-exported for the modules that read them here. */
export {INDEXING_LIVE} from "./indexing-switch";
export {PRODUCTION_HOSTS,hostMayBeIndexed} from "./indexing";

export const MARKET_CODES=Object.keys(markets) as MarketCode[];
/** Default market for visitors whose country has no dedicated store. */
export const DEFAULT_MARKET:MarketCode="sa";

/** Absolute URL for a market path suffix ("" for the market home). */
export function marketUrl(market:MarketCode,suffix=""):string{
 if(suffix&&!suffix.startsWith("/"))throw Error("suffix_must_start_with_slash");
 return SITE_ORIGIN+"/"+market+suffix;
}

/** Path suffixes that exist identically in all five stores. */
export const SHARED_INFO_TOPICS=["about","help","privacy","terms","shipping-returns"] as const;

type HeadLink={rel:string;href:string;hrefLang?:string};

/**
 * Canonical + hreflang alternates for a page that exists in every market.
 * All five stores are Arabic; the region subtag tells Google which country
 * each one serves. x-default: the store chooser for home pages, the default market otherwise.
 */
export function sharedPageLinks(market:MarketCode,suffix=""):HeadLink[]{
 // Only the stores that have this page; a page no other store has, or one its own store does not list, names none.
 const stores=storesWith(suffix);
 if(!stores.includes(market))return canonicalLink(market,suffix);
 return [
  {rel:"canonical",href:marketUrl(market,suffix)},
  ...stores.map(m=>({rel:"alternate",hrefLang:markets[m].locale,href:marketUrl(m,suffix)})),
  // The store chooser at "/" is the page for every other country; deeper shared pages fall back to the default market.
  {rel:"alternate",hrefLang:"x-default",href:suffix?marketUrl(DEFAULT_MARKET,suffix):SITE_ORIGIN+"/"},
 ];
}

/** Canonical only — for pages whose content differs per market (products). */
export function canonicalLink(market:MarketCode,suffix=""):HeadLink[]{
 return [{rel:"canonical",href:marketUrl(market,suffix)}];
}

const SLUG=/^[a-z0-9][a-z0-9_-]{0,139}$/;
/** Product URL suffix, or null for slugs that must never be published. */
export function productSuffix(slug:string):string|null{
 if(!SLUG.test(slug)||slug.startsWith("sim-")||slug.includes("demo"))return null;
 return "/p/"+slug;
}

/** Exact decimal string from a minor-unit integer string (no float rounding). */
export function minorToDecimal(priceMinor:string,digits:number):string{
 if(!/^\d+$/.test(priceMinor))throw Error("invalid_minor_amount");
 const padded=priceMinor.padStart(digits+1,"0");
 const whole=padded.slice(0,padded.length-digits).replace(/^0+(?=\d)/,"");
 const fraction=digits?padded.slice(-digits).replace(/0+$/,""):"";
 return fraction?whole+"."+fraction:whole;
}

export function xmlEscape(value:string):string{
 return value.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}
