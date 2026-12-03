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
