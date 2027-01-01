import "./lib/error-capture";

import { AsyncLocalStorage } from "node:async_hooks";

import * as Sentry from "@sentry/cloudflare";
import { consumeLastCapturedError } from "./lib/error-capture";
import { SENTRY_DSN, IGNORE_ERRORS, scrubEvent, sentryEnvironment } from "./lib/monitoring/sentry-config";
import { renderErrorPage } from "./lib/error-page";
import { BRAND, BRAND_WWW_HOST } from "./lib/brand";
import { handleMove } from "./lib/domain-move";
import { posthogProxyTarget, proxyPosthog } from "./lib/analytics/posthog-proxy";
import { handleSeoRequest } from "./lib/seo/endpoints";
import { robotsHeaderFor } from "./lib/seo/indexing";
import { capiSettings, handleMetaEvents } from "./lib/analytics/meta-capi.server";
import { handleSnapEvents, snapCapiSettings } from "./lib/analytics/snap-capi.server";
import { handleTiktokEvents, tiktokSettings } from "./lib/analytics/tiktok-capi.server";
import { handleTrackingSettings, serverSwitches } from "./lib/analytics/tracking-settings.server";
import { handleEditorialMedia } from "./lib/store/editorial-media";
import { handleProductMedia } from "./lib/store/product-media";
import { missingProduct } from "./lib/seo/route-head";
import { countrySlotCss, handleVisitorCountry, rootRedirect } from "./lib/store/visitor-country";
import { deferHydration } from "./lib/defer-hydration";
import { mediaBucket, workerParts, type MediaContext } from "./lib/store/media-store";
import { withRoom } from "./lib/store/media-room.server";
import { inlineStylesheet } from "./lib/inline-css";
import { noteVisit } from "./lib/store/visit-note.server";
import { cssMark, handleOldPhone, oldPhoneScript } from "./lib/old-phones";
import { edgeCatalog, edgeKept, edgePublicRequest, handlePublicRead, publicReadBroke } from "./lib/store/public-edge.server";
import { publicBrowserConfig } from "./lib/store/staging-public-config";
import { handleHealth } from "./lib/health.server";
import type { MarketCode } from "./lib/store/markets";
import { setSsrCatalogReader, setSsrPublicRequest, setSsrSeedRequest } from "./lib/store/ssr-public-request";
// The built stylesheet as text, for the server only (it never reaches the browser bundle).
import storefrontCss from "./styles.css?inline";

/** Runs first in every page, right after the stylesheet: old phones (old-phones.ts). */
const OLD_PHONES = `<script data-ym-old="">${oldPhoneScript(cssMark(storefrontCss))}</script>`;

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
/** Counted in the owner's list of problems (docs/handoff/WATCH.md): the store only, nothing of the request. */
function noteServerError(request: Request, ctx: unknown) {
  const url = new URL(request.url), store = /^\/(sa|ae|om|eg|iq)(?:\/|$)/.exec(url.pathname)?.[1];
  if (!store || sentryEnvironment(url.hostname) === "local") return;
  const c = publicBrowserConfig(import.meta.env.VITE_YAWMIYATI_SUPABASE_URL, import.meta.env.VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY);
  const told = fetch(c.origin + "/rest/v1/rpc/public_error_note", { method: "POST", headers: { apikey: c.key, "content-type": "application/json" }, body: JSON.stringify({ p_store: store }), signal: AbortSignal.timeout(5000) }).then(() => undefined, () => undefined);
  (ctx as { waitUntil?: (p: Promise<unknown>) => void } | undefined)?.waitUntil?.(told);
}

async function normalizeCatastrophicSsrResponse(response: Response, request: Request, ctx: unknown): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  const swallowed = consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`);
  console.error(swallowed);
  noteServerError(request, ctx);
  Sentry.captureException(swallowed, { tags: { boundary: "ssr_h3" } });
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Staging and preview hosts must never be indexed, even after launch; nor a private page on any host (indexing.ts).
function withRobotsHeader(response: Response, value: string | null): Response {
  if (!value) return response;
  const headers = new Headers(response.headers);
  headers.set("x-robots-tag", value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/** The readers of the request in hand. Without one (nothing should ask then) the database is read, as a page outside the Worker would. */
type Readers = { plain: typeof fetch; seed: typeof fetch; catalog: (market: MarketCode) => ReturnType<typeof edgeCatalog> };
const mine = new AsyncLocalStorage<Readers>();
function registerReaders() {
  setSsrPublicRequest((input, init) => (mine.getStore()?.plain ?? edgePublicRequest(undefined))(input, init));
  setSsrSeedRequest((input, init) => (mine.getStore()?.seed ?? edgePublicRequest(undefined, { quickMs: 200 }))(input, init));
  setSsrCatalogReader((market) => mine.getStore()?.catalog(market) ?? edgeCatalog(market, edgePublicRequest(undefined)));
}

/**
 * Cloudflare's edge cache in front of the media routes: pictures are immutable, so a cached copy is served without
 * touching R2 or the source. Keyed by URL plus the negotiated format; range requests (video) are never cached here.
 */
async function edgeCached(request: Request, ctx: MediaContext, load: () => Promise<Response>): Promise<Response> {
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  if (!cache || request.method !== "GET" || request.headers.has("range")) return load();
  const accept = request.headers.get("accept") ?? "";
  const format = accept.includes("image/avif") ? "avif" : accept.includes("image/webp") ? "webp" : "base";
  const url = new URL(request.url);
  url.searchParams.set("__f", format);
  const key = new Request(url.toString(), { method: "GET" });
  const hit = await cache.match(key).catch(() => undefined);
  if (hit) return hit;
  const response = await load();
  if (response.status === 200 && response.body) {
    const copy = response.clone();
    const save = cache.put(key, copy).catch(() => undefined);
    if (ctx?.waitUntil) ctx.waitUntil(save);
  }
  return response;
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
/** 301 from the www host to the same path on the bare domain (src/lib/brand.ts); null for every other host. */
export function wwwRedirect(url: string): Response | null {
  const u = new URL(url);
  if (u.hostname !== BRAND_WWW_HOST) return null;
  u.hostname = BRAND.domain;
  return new Response(null, { status: 301, headers: { location: u.toString(), "cache-control": "public, max-age=86400" } });
}
/**
 * A product taken off sale for good, with no close product to move to, answers 410 "gone" instead of 404 (27 Dec 2026).
 * The page is the one of an unknown address, with products to choose instead. The answer was read by the page's own loader a moment ago, so this one comes
 * from the Worker's memory.
 */
async function goneForGood(request: Request, response: Response): Promise<Response> {
  if (response.status !== 404) return response;
  const product = /^\/(sa|ae|om|eg|iq)\/p\/([a-z0-9][a-z0-9_-]{0,139})\/?$/.exec(new URL(request.url).pathname);
  if (!product) return response;
  const status = await missingProduct(product[1] as "sa", product[2]!).catch(() => null);
  return status?.state === "gone" ? new Response(response.body, { status: 410, statusText: "Gone", headers: response.headers }) : response;
}
const handler = {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    // Everything below uses these: the build tool hands `env` and `ctx` over empty (docs/handoff/SESSION-K.md, SESSION-M3.md).
    const own = workerParts(request, env, ctx);
    // One address: the www host sends visitors (and their path) to the bare domain.
    const www = wwwRedirect(request.url);
    if (www) return www;
    // A move to another domain (off: DOMAIN-MOVE.md): the old address sends every page to the same page on the new one.
    const moved = handleMove(request);
    if (moved) return moved;
    // The uptime monitor's address: before every other rule, no robot check (health.server.ts).
    const health = await handleHealth(request, () => edgePublicRequest(own.env, { ctx: own.ctx }), undefined, own.ctx);
    if (health) return health;
    const old = handleOldPhone(request, storefrontCss);
    if (old) return old;
    const proxyTarget = posthogProxyTarget(new URL(request.url));
    if (proxyTarget) {
      try { return await proxyPosthog(request, proxyTarget); }
      catch { return new Response(null, { status: 502 }); }
    }
    if (new URL(request.url).pathname.startsWith("/media/")) {
      // Our own copies live in R2 (binding MEDIA); the edge cache sits in front so repeat views cost nothing.
      // Every picture is kept since 1 Jan 2027, up to 2 GB in all (media-room.server.ts). Videos are not: up to 64 MB each.
      const videos = new URL(request.url).pathname.startsWith("/media/v/");
      const store = { bucket: videos ? null : withRoom(mediaBucket(own.env), own.ctx), ctx: own.ctx, toJpeg: async (webp: ArrayBuffer) => (await import("./lib/store/feed-picture.server")).webpToJpeg(webp),
        toWebp: async (jpeg: ArrayBuffer, width: number) => (await import("./lib/store/light-picture.server")).jpegToWebp(jpeg, width) };
      const product = /^\/media\/[pvjw]\//.test(new URL(request.url).pathname);
      try {
        return await edgeCached(request, own.ctx, async () =>
          (product ? await handleProductMedia(request, fetch, store) : await handleEditorialMedia(request, fetch, store))!);
      } catch { return new Response(null, { status: 502 }); }
    }
    // The public catalogue answers, with the last good copy kept for 30 minutes (see public-edge.server.ts).
    const publicRead = await handlePublicRead(request, own.env, own.ctx).catch(publicReadBroke);
    if (publicRead) return publicRead;
    const robotsHeader = robotsHeaderFor(new URL(request.url).hostname, new URL(request.url).pathname);
    // Country handling from Cloudflare's header only (nothing stored): the root sends visitors from our five
    // countries to their store; store pages are never redirected.
    const geo = handleVisitorCountry(request) ?? rootRedirect(request);
    if (geo) return withRobotsHeader(geo, robotsHeader);
    try {
      // Server halves of the ad events (same event id as the browser Pixels). Off with the ads switch (ads-switch.ts);
      // on, a channel still sends nothing without the store's Pixel ID and its secret (SNAP_CAPI_TOKEN,
      // META_CAPI_TOKEN, TIKTOK_EVENTS_TOKEN). TikTok also needs the owner's own switch in Settings.
      const snap = await handleSnapEvents(request, snapCapiSettings(own.env));
      if (snap) return snap;
      const meta = await handleMetaEvents(request, capiSettings(own.env));
      if (meta) return meta;
      const tiktok = await handleTiktokEvents(request, tiktokSettings(own.env), async () => (await serverSwitches())?.tiktok ?? null);
      if (tiktok) return tiktok;
      const tracking = await handleTrackingSettings(request);
      if (tracking) return tracking;
      // Server-rendered pages and the crawler files (sitemaps, llms.txt, feeds) read the public catalogue through this
      // Worker's own copy (see ssr-public-request.ts). Registered BEFORE the crawler files are answered: until
      // 13 Dec 2026 they were answered first, with a fetch the runtime refuses, and listed no product.
      // Each request reads with its own handle: `ctx` of one visitor must never serve another (shared-read.ts). The readers
      // registered with the pages look up the request they are called from.
      const plain = edgePublicRequest(own.env, { ctx: own.ctx });
      // Lists of products for the first HTML wait at most 200 ms for the database, then use the stored copy.
      const seed = edgePublicRequest(own.env, { ctx: own.ctx, quickMs: 200 });
      // The catalogue behind those lists is read and checked once and kept for a few seconds, not once per page.
      const catalog = (market: MarketCode) => edgeCatalog(market, seed, Date.now, own.ctx, edgeKept(own.env, own.ctx));
      const readers = { plain, seed, catalog };
      registerReaders();
      const seo = await mine.run(readers, () => handleSeoRequest(request, undefined, undefined, undefined, () => serverSwitches()));
      if (seo) return withRobotsHeader(seo, robotsHeader);
      const handler = await getServerEntry();
      const response = await mine.run(readers, async () => handler.fetch(request, env, ctx));
      // Page code starts after the first paint (defer-hydration.ts); the stylesheet is written in after that step.
      noteVisit(request, response.status, publicBrowserConfig(import.meta.env.VITE_YAWMIYATI_SUPABASE_URL, import.meta.env.VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY), own.ctx);
      const page = await mine.run(readers, async () => goneForGood(request, await normalizeCatastrophicSsrResponse(response, request, own.ctx)));
      return withRobotsHeader(inlineStylesheet(import.meta.env.DEV ? page : deferHydration(page), import.meta.env.DEV ? "" : storefrontCss + countrySlotCss(request), OLD_PHONES), robotsHeader);
    } catch (error) {
      console.error(error);
      noteServerError(request, own.ctx);
      Sentry.captureException(error, { tags: { boundary: "worker_fetch" } });
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};

// Server-side error tracking (errors only, no tracing, no PII). Local runs never report.
export default Sentry.withSentry(
  () => ({
    dsn: SENTRY_DSN,
    dataCollection:{ userInfo:false,cookies:false,httpHeaders:{allow:["user-agent","accept-language","cf-ipcountry"]},httpBodies:[],urlQueryParams:false},
    tracesSampleRate: 0,
    ignoreErrors: IGNORE_ERRORS,
    beforeSend(event) {
      let host = "";
      try { host = new URL(event.request?.url ?? "").hostname; } catch { /* no request */ }
      const environment = host ? sentryEnvironment(host) : "staging";
      if (environment === "local") return null;
      event.environment = environment;
      return scrubEvent(event);
    },
  }),
  handler as unknown as Parameters<typeof Sentry.withSentry>[1],
);
