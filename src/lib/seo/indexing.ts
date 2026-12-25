/**
 * Every indexing decision of the storefront, read from the one switch (`indexing-switch.ts`).
 *
 *  - `pageRobots(path)`: a page's robots tag. Routes, `shareMeta` and the page metadata call it; none writes its own.
 *  - `robotsDisallowPaths()` / `pathIsPrivate(path)`: the pages that stay out of search engines even after launch
 *    (cart, checkout, order, search, the owner's dashboard, the analytics path). robots.txt and the tags share it.
 *  - `robotsHeaderFor(host, path)`: the X-Robots-Tag header the Worker adds.
 *
 * With the switch off everything answers noindex. With it on, public pages on the production hosts may be indexed;
 * private pages and every other host (staging, previews) never are.
 */
import {markets} from "@/lib/store/markets";
import {INDEXING_LIVE} from "./indexing-switch";
import {BRAND_HOSTS} from "@/lib/brand";

/** The real store's hosts: the brand's domain and its www (src/lib/brand.ts). */
export const PRODUCTION_HOSTS:readonly string[]=BRAND_HOSTS;
/** The tag of a page that must not be indexed, and the default of any page that does not say otherwise (__root.tsx). */
export const NOINDEX="noindex,nofollow";
export const INDEX="index,follow";
const HEADER_NOINDEX="noindex, nofollow";

/** Store pages that are personal or endless (a cart, an order, a search answer): never indexed. */
const PRIVATE_STORE_PAGES:readonly string[]=["cart","checkout","order","search"];
/** Addresses outside the stores that are never indexed: the owner's dashboard and the first-party analytics path. */
const PRIVATE_ROOTS:readonly string[]=["admin","i"];
const STORES=Object.keys(markets);

export function indexingLive():boolean{return INDEXING_LIVE;}

/** Hosts that may ever be indexed (production + the switch). */
export function hostMayBeIndexed(host:string):boolean{
 return INDEXING_LIVE&&PRODUCTION_HOSTS.includes(host.toLowerCase());
}

/** True for an address that stays out of search engines whatever the switch says. */
export function pathIsPrivate(path:string):boolean{
 const [first,second]=path.split(/[?#]/)[0]!.split("/").filter(Boolean);
 if(first!==undefined&&PRIVATE_ROOTS.includes(first))return true;
 return first!==undefined&&second!==undefined&&STORES.includes(first)&&PRIVATE_STORE_PAGES.includes(second);
}

/** The Disallow lines of robots.txt once indexing is on: the same private pages, as path prefixes. */
export function robotsDisallowPaths():string[]{
 return ["/admin","/i/",...STORES.flatMap(m=>["/"+m+"/cart","/"+m+"/checkout","/"+m+"/order/","/"+m+"/search"])];
}

/** Robots tag of a public page that exists (a page that found nothing to show passes NOINDEX itself). */
export function publicRobots():string{return INDEXING_LIVE?INDEX:NOINDEX;}

/** Robots tag for the page at `path` ("/sa", "/eg/p/slug", "/admin"). */
export function pageRobots(path:string):string{
 return INDEXING_LIVE&&!pathIsPrivate(path)?INDEX:NOINDEX;
}

/** X-Robots-Tag for a response, or null when the page may be indexed. Staging and preview hosts always get it. */
export function robotsHeaderFor(host:string,path="/"):string|null{
 return hostMayBeIndexed(host)&&!pathIsPrivate(path)?null:HEADER_NOINDEX;
}
