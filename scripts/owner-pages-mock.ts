// The owner function's stand-in for scripts/owner-pages-qa.cjs: the REAL server code (supabase/functions/_shared/owner) on
// made-up data (src/test/helpers/owner-pages-data.ts). No database, no PostHog, no network. POST /<products>/<before|launched>
import { analytics, exportCsv, OwnerError, product, products, sources, type OwnerDeps } from "../supabase/functions/_shared/owner/handler.ts";
import { adLevels, adSettings, adTables, dollarRates } from "../src/test/helpers/owner-ads-data.ts";
import { fakePosthog, fakeRpc, NOW, reconcileRows, trackingSettings } from "../src/test/helpers/owner-pages-data.ts";

const states = new Map<string, OwnerDeps>();
const server = Bun.serve({ port: 0, hostname: "127.0.0.1", async fetch(req) {
  const path = new URL(req.url).pathname;
  // The database's own answers of the ads parts: /rpc/<function>/<before|launched>
  if (path.startsWith("/rpc/")) { const [, , fn, w] = path.split("/"), on = w === "launched"; return Response.json(fn === "owner_ads_settings" ? adSettings(on) : fn === "owner_tracking_settings" ? trackingSettings(on) : fn === "owner_reconcile" ? reconcileRows(on) : fn === "owner_rates" ? dollarRates : fn === "owner_ads_tables" ? (on ? adTables : { videos: [], products: [] }) : null); }
  const [, count = "0", when = "before"] = path.split("/");
  let d = states.get(path);
  if (!d) states.set(path, d = { rpc: fakeRpc(Number(count), when === "launched"), userKey: path, now: () => NOW, posthog: { host: "https://us.posthog.com", projectId: "1", apiKey: "made-up" }, fetchImpl: fakePosthog(when === "launched") });
  const b = await req.json() as Record<string, unknown>;
  try {
    if (b["action"] === "analytics") return Response.json(await analytics(d, b));
    if (b["action"] === "sources") return Response.json(await sources(d, b));
    if (b["action"] === "products") return Response.json(await products(d, b));
    if (b["action"] === "product") return Response.json(await product(d, b));
    if (b["action"] === "ad_levels") return Response.json({ stores: adLevels });
    if (b["action"] === "export") return new Response(await exportCsv(d, b), { headers: { "content-type": "text/csv" } });
    return Response.json({ error: "unknown_action" }, { status: 400 });
  } catch (e) { return Response.json({ error: e instanceof OwnerError ? e.code : String(e) }, { status: e instanceof OwnerError ? e.status : 500 }); }
} });
console.log("ready " + server.port);
