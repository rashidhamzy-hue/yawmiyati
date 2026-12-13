import type {MarketCode} from "./markets";
import {fetchPublicCatalog,fetchPublicProductPage,type PublicProductPage} from "./public-catalog";
import {fetchStoreOffers,NO_OFFERS} from "./store-offers";
import {readDailyOffers} from "./daily-offers";
import {byRank} from "./store-catalog";
import {curateCatalog} from "./curated-merchandising";
import {marketExperience} from "./market-experience";
import {ssrPublicRequest,ssrSeedRequest} from "./ssr-public-request";
import {publicBrowserConfig} from "./staging-public-config";
import {workerSafeFetch} from "@/lib/seo/route-head";
import type {PageSeed} from "./page-seed";
import {notFound} from "@tanstack/react-router";
import {sectionCounts,sectionPictures} from "./sections";

const SSR_SEED_TIMEOUT_MS=1500;
/** The home page's first grid (HomeShelves shows the first eight). */
export const HOME_PICKS=8;
/**
 * Route loader for pages that list products: on the server it reads what the page shows (through the Worker's own
 * copy of the public answers, so it costs no database call when warm); in the browser it returns null and the page
 * reads as it always did. A read that fails or is slow leaves that part out: the page then loads it itself.
 */
export async function loadPageSeed(market:MarketCode,parts:{rows?:boolean;counts?:boolean;offers?:boolean;daily?:boolean;home?:boolean;section?:string;set?:string}):Promise<PageSeed|null>{
 if(typeof window!=="undefined")return null;
 const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
 if(!origin||!key)return null;
 const request=ssrSeedRequest()??ssrPublicRequest()??workerSafeFetch(SSR_SEED_TIMEOUT_MS);
 const [rows,offers,daily]=await Promise.all([
  parts.rows||parts.counts||parts.home?fetchPublicCatalog(origin,key,market,request).catch(()=>null):null,
  parts.offers?fetchStoreOffers(market,request).catch(()=>NO_OFFERS):NO_OFFERS,
  parts.daily?readDailyOffers(market,request).catch(()=>({ok:false,data:null})):{ok:false,data:null},
 ]);
 const seed:PageSeed={market};
 // A section page carries its own products only: the whole catalogue in the HTML made its first paint 0.2 s later
 // in the lab for no gain (the largest thing on that page is the banner, and the rest loads once the page runs).
 if(rows&&rows.length){
  // The home page asks for the counts alone (`counts`): its products still load in the browser, as before.
  seed.sectionCounts=sectionCounts(rows);
  seed.sectionPictures=sectionPictures(rows);
  // The home page also carries its first shelf (the same eight the page picks itself), so its products are in the first HTML.
  if(parts.home)seed.homePicks=curateCatalog(byRank(rows),marketExperience[market].categoryOrder).slice(0,HOME_PICKS);
  if(parts.section)seed.sectionRows=rows.filter(r=>r.approved_category_slugs?.some(s=>s===parts.section));else if(parts.rows)seed.rows=rows;
 }
 // "Nothing" and "the read failed" look the same here: neither is passed on, and the page asks again itself.
 if(offers!==NO_OFFERS)seed.offers=offers;
 // Daily offers: a read that worked is passed on even when the day has none (null), so the page does not ask again and nothing arrives late.
 if(daily.ok)seed.daily=daily.data;
 // A set page also carries each piece's own page (what it is, its photos, its points): read in parallel, each read bounded.
 const bundle=parts.set&&rows&&offers!==NO_OFFERS?offers.bundles.find(b=>b.slug===parts.set):undefined;
 if(bundle&&rows){
  const got=await Promise.all(bundle.items.map(i=>{const row=rows.find(r=>r.listing_id===i.listing_id);
   return row?fetchPublicProductPage(origin,key,market,row.slug,row.listing_id,request).catch(()=>null):Promise.resolve(null);}));
  const pieces:Record<string,PublicProductPage>={};
  got.forEach(p=>{if(p)pieces[p.listing_id]=p;});
  if(Object.keys(pieces).length)seed.pieces=pieces;
 }
 return seed.rows||seed.sectionCounts||seed.offers||seed.daily!==undefined?seed:null;
}
/**
 * A set page's seed, or a real 404 (13 Dec 2026: an unknown set answered 200 with an empty page). Only when the server
 * READ the store's offers and no set on sale has this name; an address no set can have is a 404 at once. A read that
 * failed (no seed, or no offers in it) decides nothing: the page loads the set in the browser, as before.
 */
export function setSeedOr404(slug:string,seed:PageSeed|null):PageSeed|null{
 if(typeof window!=="undefined")return seed;
 if(!/^[a-z0-9][a-z0-9_-]{0,139}$/.test(slug))throw notFound();
 if(seed?.offers&&!seed.offers.bundles.some(b=>b.slug===slug))throw notFound();
 return seed;
}
