/**
 * How server-rendered pages read the public catalogue (3 Dec 2026).
 *
 * The Worker registers a reader that answers from its own copy of the public answers (public-edge.server.ts: the
 * isolate's memory, the edge cache, the database, then the last good copy for up to 30 minutes). Before this, the
 * product page's server render asked the database directly with a 1.5 s limit; a cold read went over it and the first
 * HTML showed a loading screen or a page without its pictures. This module holds no server code, so the route files
 * (bundled for the browser too) can import it.
 */
let reader:typeof fetch|null=null;
export function setSsrPublicRequest(r:typeof fetch|null){reader=r;}
export function ssrPublicRequest():typeof fetch|null{return typeof window==="undefined"?reader:null;}
/** The same reader for page seeds (lists of products, offers): it never holds the first HTML back for a slow database
 *  read; it answers from the stored copy instead and the page asks again from the browser (public-edge.server.ts). */
let seedReader:typeof fetch|null=null;
export function setSsrSeedRequest(r:typeof fetch|null){seedReader=r;}
export function ssrSeedRequest():typeof fetch|null{return typeof window==="undefined"?seedReader:null;}
/**
 * The whole catalogue for the server render, read and checked once by the Worker and kept for a few seconds
 * (public-edge.server.ts, `edgeCatalog`), instead of once per page render (25 Dec 2026). Null where no Worker registered
 * one (tests, the local Node server): the page seed then reads the catalogue itself, as before.
 */
type CatalogReader=(market:"sa"|"ae"|"om"|"eg"|"iq")=>Promise<import("./public-catalog").PublicListing[]>;
let catalogReader:CatalogReader|null=null;
export function setSsrCatalogReader(r:CatalogReader|null){catalogReader=r;}
export function ssrCatalogReader():CatalogReader|null{return typeof window==="undefined"?catalogReader:null;}
