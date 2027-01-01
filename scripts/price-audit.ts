// The price audit as a table: one row per live product (Taager cost, minimum, maximum and tiers; our price and whether
// delivery is inside it; door total; profit per delivered order after VAT and the undelivered allowance; margin; the
// cheapest exact seller with its door total and the age of that evidence; every live offer with its profit) and a
// flag for every rule the row breaks. The same code runs every night in the daily loop (functions/_shared/brain/price-audit.ts)
// and its findings are in /admin's store check.
//
//   bun scripts/price-audit.ts --input input.json        input = select public.price_audit_input_core('sa')  (service role)
//   bun scripts/price-audit.ts --result result.json      result = the saved audit (select public.price_audit_latest('sa')->'result')
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… bun scripts/price-audit.ts            reads the input itself
// Options: --market sa|ae|om|eg|iq (default sa)   --flagged (only rows that break a rule)   --json (the result as JSON)
// Exit code 1 when any row is flagged, so it can gate a release. Never prints or stores a secret.
import { readFileSync } from "node:fs";
import { auditPrices, auditTable, type AuditInput, type AuditResult } from "../supabase/functions/_shared/brain/price-audit.ts";
import { isMarket, MARKETS, minorToDecimal, type MarketFacts } from "../supabase/functions/_shared/brain/markets.ts";
import { loadMarketStrict } from "../supabase/functions/_shared/brain/taager-facts.ts";
import { similarDoors } from "../supabase/functions/_shared/learn/daily.ts";

const arg = (name: string) => { const i = process.argv.indexOf("--" + name); return i < 0 ? null : process.argv[i + 1] ?? ""; };
const has = (name: string) => process.argv.includes("--" + name);
const market = arg("market") ?? "sa";
if (!isMarket(market)) { console.error("unknown market"); process.exit(2); }
const m = MARKETS[market];
let facts: MarketFacts = m;
const unwrap = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 && v[0] && typeof v[0] === "object" ? unwrap(Object.values(v[0] as object)[0]) : v);

async function load(): Promise<{ input: AuditInput | null; result: AuditResult }> {
  const resultFile = arg("result"), inputFile = arg("input");
  if (resultFile) { const r = unwrap(JSON.parse(readFileSync(resultFile, "utf8"))) as AuditResult & { result?: AuditResult }; return { input: null, result: r.result ?? r }; }
  let input: AuditInput;
  if (inputFile) input = unwrap(JSON.parse(readFileSync(inputFile, "utf8"))) as AuditInput;
  else {
    const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) { console.error("give --input, --result, or SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY"); process.exit(2); }
    const res = await fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/price_audit_input_core", { method: "POST", headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json" }, body: JSON.stringify({ p_store: market }) });
    if (!res.ok) { console.error("database said " + res.status); process.exit(2); }
    input = await res.json() as AuditInput;
    // The store's rules and, in Saudi Arabia, the cheapest similar stores: the same rows the nightly audit reads.
    const ask = async <T>(path: string, body?: unknown) => { const r = await fetch(url.replace(/\/$/, "") + "/rest/v1/" + path, { ...(body ? { method: "POST", body: JSON.stringify(body) } : {}), headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json" } }); return r.ok ? await r.json() as T : null; };
    const db = { select: async <T>(table: string, query: string) => { const r = await ask<T[]>(`${table}?${query}`); if (!r) throw new Error("could not read " + table); return r; } };
    facts = (await loadMarketStrict(db as never, market)).m;
    input.similar = await similarDoors(db, market, facts, Date.now());
  }
  return { input, result: auditPrices(input, facts, Date.now()) };
}

const { input, result } = await load();
const shown = has("flagged") ? { ...result, rows: result.rows.filter((r) => r.flags.length) } : result;
if (has("json")) console.log(JSON.stringify(shown, null, 1));
else console.log(auditTable(shown, m));
process.exit(result.flagged ? 1 : 0);
