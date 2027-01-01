import type {MarketCode} from "./markets";
import {calendar} from "./calendar";
import {fetchPublicCatalog,fetchPublicProductPage,type PublicProductPage} from "./public-catalog";
import {fetchStoreOffers,NO_OFFERS} from "./store-offers";
import {readDailyOffers} from "./daily-offers";
import {byRank} from "./store-catalog";
import {ssrCatalogReader,ssrPublicRequest,ssrSeedRequest} from "./ssr-public-request";
import {curatedOf,offersView,searchView} from "./catalog-views";
import {publicBrowserConfig} from "./staging-public-config";
import {workerSafeFetch} from "@/lib/seo/route-head";
import type {FreeFrom,PageSeed} from "./page-seed";
import {notFound,redirect} from "@tanstack/react-router";
import {productsAlone,sectionPagePath,sectionPageSeed} from "./section-browse";
import {SECTION_MIN_PRODUCTS,sectionCounts,sectionPictures} from "./sections";

const SSR_SEED_TIMEOUT_MS=1500;
/** The home page's first grid (HomeShelves shows the first eight). */
export const HOME_PICKS=8;
/**
 * Route loader for pages that list products: on the server it reads what the page shows (through the Worker's own
 * copy of the public answers, so it costs no database call when warm); in the browser it returns null and the page
 * reads as it always did. A read that fails or is slow leaves that part out: the page then loads it itself.
 */
export async function loadPageSeed(market:MarketCode,parts:{
 /** The offers page and a set's page: the products those pages show (never the whole catalogue: 25 Dec 2026, it was 1.3 MB of HTML at 3,200 products). */
 rows?:boolean;counts?:boolean;offers?:boolean;daily?:boolean;/** The page of today's offers: on a day without one it shows pairs, so then their offers and products come along. */pairsWhenEmpty?:boolean;home?:boolean;section?:string;page?:number;set?:string;
 /** The search page: the one page of results for this word (empty: "all products"). */
 search?:{q:string;page:number}}):Promise<PageSeed|null>{
 if(typeof window!=="undefined")return null;
 const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
 if(!origin||!key)return null;
 const request=ssrSeedRequest()??ssrPublicRequest()??workerSafeFetch(SSR_SEED_TIMEOUT_MS);
 const [rows,offers,daily]=await Promise.all([
  parts.rows||parts.counts||parts.home||parts.search?(ssrCatalogReader()?.(market)??fetchPublicCatalog(origin,key,market,request)).catch(()=>null):null,
  parts.offers?fetchStoreOffers(market,request).catch(()=>NO_OFFERS):NO_OFFERS,
  parts.daily?readDailyOffers(market,request).catch(()=>({ok:false,data:null})):{ok:false,data:null},
 ]);
 const seed:PageSeed={market};
 // A section page carries only the products of the page shown and the section's counts (25 Dec 2026; it carried the whole
 // section, and before session 8 the whole catalogue): the rest loads once the page runs.
 if(rows&&rows.length){
  // The home page asks for the counts alone (`counts`): its products still load in the browser, as before.
  seed.sectionCounts=sectionCounts(rows);
  seed.sectionPictures=sectionPictures(rows);
  // The home page also carries its first shelf (the same eight the page picks itself), so its products are in the first HTML.
  if(parts.home)seed.homePicks=curatedOf(rows,market).slice(0,HOME_PICKS);
  if(parts.section){const ranked=byRank(rows),alone=(parts.page??1)===1?productsAlone(ranked,SECTION_MIN_PRODUCTS):[];seed.sectionPage={...sectionPageSeed(ranked,parts.section,parts.page??1),...(alone.length?{alone}:{})};
   // Loaded here only: one small file per store, never part of a page's code. A section without a product has nothing to introduce.
   if((parts.page??1)===1&&seed.sectionPage.total){const {sectionGuide}=await import("./section-guides");seed.guide=await sectionGuide(market,parts.section).catch(()=>null);}}
  // The offers page and a set's page carry the products they show, not the catalogue. The sets' pieces need the store's
  // offers: when that read failed the page gets the ready-made sets and deals, and reads the rest itself.
  else if(parts.rows)seed.rows=offersView(rows,offers.bundles.flatMap(b=>b.items.map(i=>i.listing_id))).rows;
  // The search page carries one page of results (12 products), worked out here with the store's own ranking.
  if(parts.search){
   try{const view=searchView(rows,market,{q:parts.search.q,page:parts.search.page});
    // A page past the last one: the first page's results stand in the HTML instead (the page itself then says so).
    seed.search=view.page>1&&!view.products.length?{q:parts.search.q,page:1,view:searchView(rows,market,{q:parts.search.q,page:1})}:{q:parts.search.q,page:parts.search.page,view};
   }catch{/* a row the browser's own check refuses: the page reads and says so itself */}
  }
 }
 // "Nothing" and "the read failed" look the same here: neither is passed on, and the page asks again itself.
 if(offers!==NO_OFFERS)seed.offers=offers;
 // Daily offers: a read that worked is passed on even when the day has none (null), so the page does not ask again and nothing arrives late.
 if(daily.ok)seed.daily=daily.data;
 // Read only on such a day, so on every other day the page is as light as before (30 Dec 2026: the pairs arrived late and
 // pushed the page down, layout shift 0.23 to 0.45 in four stores).
 if(parts.pairsWhenEmpty&&daily.ok&&!daily.data){const more=await loadPageSeed(market,{rows:true,offers:true});if(more?.rows&&more.offers){seed.rows=more.rows;seed.offers=more.offers;}}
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
 * The root route's loader: the store's free-delivery amount, for the strip above the header and the delivery line under
 * every price (owner, 26 Dec 2026: the same words on every page). Read beside the page's own loader, through the Worker's
 * copy. An address outside the five stores, a browser move or a read that failed: null, and the page asks itself.
 */
export async function loadFreeFrom(pathname:string):Promise<FreeFrom|null>{
 const market=/^\/(sa|ae|om|eg|iq)(?:\/|$)/.exec(pathname)?.[1] as MarketCode|undefined;
 if(!market||typeof window!=="undefined")return null;
 const offers=await fetchStoreOffers(market,ssrSeedRequest()??ssrPublicRequest()??workerSafeFetch(SSR_SEED_TIMEOUT_MS)).catch(()=>NO_OFFERS);
 return offers===NO_OFFERS?null:{market,threshold:offers.free_delivery?.threshold_minor??null,calendar:calendar()};
}
/**
 * A set page's seed, or a real 404 (13 Dec 2026: an unknown set answered 200 with an empty page). Only when the server
 * READ the store's offers and no set on sale has this name; an address no set can have is a 404 at once. A read that
 * failed (no seed, or no offers in it) decides nothing: the page loads the set in the browser, as before.
 */
export function setSeedOr404(slug:string,seed:PageSeed|null):PageSeed|null{
 if(typeof window!=="undefined")return seed;
 if(!/^[a-z0-9][a-z0-9_-]{0,139}$/.test(slug))throw notFound();
 // No set and no product at all is a store whose stock is too old to show (the Taager sync is late), not a set that never was.
 if(seed?.offers&&(seed.offers.bundles.length||seed.sectionCounts)&&!seed.offers.bundles.some(b=>b.slug===slug))throw notFound();
 return seed;
}
/**
 * A section page's seed, or a redirect to the section's own address when `?page=N` is past the section's last page
 * (25 Dec 2026: it answered 200 with the first page's products under another address). A temporary redirect, not a 404:
 * sections shrink and grow every night, so the page may exist again tomorrow, and a visitor with an old link lands on
 * the section's products. Only when the server READ the catalogue; a failed read decides nothing.
 */
export function sectionSeedOrRedirect(market:MarketCode,slug:string,page:number,seed:PageSeed|null):PageSeed|null{
 if(typeof window!=="undefined")return seed;
 const sp=seed?.sectionPage;
 if(page>1&&sp&&sp.slug===slug&&sp.page===page&&!sp.rows.length)throw redirect({href:sectionPagePath(market,slug),statusCode:302});
 return seed;
}
/**
 * The page of today's offers on a day without an offer and without a pair to show: on to the offers page (owner, 31 Dec 2026), by the
 * server itself (1 Jan 2027: the browser did it, so she looked at an empty page until every script had run, and the offers came after 8 to
 * 9 seconds). A temporary redirect: tomorrow the page has its own offers again. Only when the server READ the day and the store's offers; after a
 * failed read the page decides in the browser, as before (StoreOffersPage, ToOffers).
 */
export async function todaySeedOrRedirect(market:MarketCode,seed:PageSeed|null):Promise<PageSeed|null>{
 if(typeof window!=="undefined"||!seed||seed.daily!==null||!seed.rows||!seed.offers)return seed;
 // Read here only: this file is part of every page, and the rules for pairs bring the search words with them.
 const {shelfSets}=await import("./offer-sets");
 if(!shelfSets(market,seed.offers.bundles,seed.rows).length)throw redirect({href:`/${market}/offers`,statusCode:302});
 return seed;
}
