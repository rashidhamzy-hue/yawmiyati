import type {MarketCode} from "./markets";
import {fetchPublicCatalog} from "./public-catalog";
import {fetchStoreOffers,NO_OFFERS} from "./store-offers";
import {fetchDailyOffers} from "./daily-offers";
import {ssrPublicRequest,ssrSeedRequest} from "./ssr-public-request";
import {publicBrowserConfig} from "./staging-public-config";
import {workerSafeFetch} from "@/lib/seo/route-head";
import type {PageSeed} from "./page-seed";

const SSR_SEED_TIMEOUT_MS=1500;
/**
 * Route loader for pages that list products: on the server it reads what the page shows (through the Worker's own
 * copy of the public answers, so it costs no database call when warm); in the browser it returns null and the page
 * reads as it always did. A read that fails or is slow leaves that part out: the page then loads it itself.
 */
export async function loadPageSeed(market:MarketCode,parts:{rows?:boolean;offers?:boolean;daily?:boolean}):Promise<PageSeed|null>{
 if(typeof window!=="undefined")return null;
 const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
 if(!origin||!key)return null;
 const request=ssrSeedRequest()??ssrPublicRequest()??workerSafeFetch(SSR_SEED_TIMEOUT_MS);
 const [rows,offers,daily]=await Promise.all([
  parts.rows?fetchPublicCatalog(origin,key,market,request).catch(()=>null):null,
  parts.offers?fetchStoreOffers(market,request).catch(()=>NO_OFFERS):NO_OFFERS,
  parts.daily?fetchDailyOffers(market,request).catch(()=>null):null,
 ]);
 const seed:PageSeed={market};
 if(rows&&rows.length)seed.rows=rows;
 // "Nothing" and "the read failed" look the same here: neither is passed on, and the page asks again itself.
 if(offers!==NO_OFFERS)seed.offers=offers;
 if(daily)seed.daily=daily;
 return seed.rows||seed.offers||seed.daily?seed:null;
}
