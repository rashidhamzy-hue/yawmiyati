// The first night after the catalogue pause (docs/handoff/SESSION-K.md, attack 3): the real nightly loop (_shared/learn/daily.ts) with the real database
// functions, on a throw-away practice copy as large as the real stores, whole and with one step failing at a time. What may never happen: a step fails and the
// night is called good, a store opens, or the second try does not come. No network.      bun scripts/first-night-sim.ts [part 1|2|3]
// A part takes a third of the steps (about 40 seconds); the three can run side by side.
import { openSim, type Row } from "./local-db/sim-db.ts";
import { runDaily, runDailyChecks } from "../supabase/functions/_shared/learn/daily.ts";
import type { Db } from "../supabase/functions/_shared/brain/db.ts";

const PART = Number(process.argv[2] ?? 0), S = "ae", DB = "first_night_sim_" + PART, base = `postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/`, t0 = performance.now(), problems: string[] = [];
let checks = 0;
const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) problems.push(what + (seen === undefined ? "" : "  →  " + JSON.stringify(seen).slice(0, 600))); };
const sim = await openSim(DB, 6, true), { sql } = sim, owner = await sim.owner(S);
await Bun.$`psql -q -v ON_ERROR_STOP=1 -d ${base + DB} -f scripts/local-db/load-real-size.sql`.quiet();
await sql("update public.stores set catalog_release_enabled = true, checkout_enabled = false where true");
await sql("update public.stock_rules set enabled = true where store_code = 'ae'");
await sql("update public.brain_settings set daily_loop_enabled = true where true");
await sql("select public.catalogue_pause_start(now() - interval '12 days')");
ok((await sql("select public.brain_daily_kick() v"))[0]!["v"] === 0, "paused: the night does not start");
await sim.call("owner_catalogue_resume", {}, owner);
await sql("analyze");

// ---- the function's small database client, over the practice copy
const ident = (x: string): string => { const path = /^([a-z_]+)(->>?)([a-z_]+)$/.exec(x); if (path) return `${path[1]}${path[2]}'${path[3]}'`; if (!/^[a-z_]+$/.test(x)) throw Error("name " + x); return x; };
const types = new Map((await sql("select c.relname || '.' || a.attname as k, format_type(a.atttypid, null) as t from pg_attribute a join pg_class c on c.oid = a.attrelid where c.relnamespace = 'public'::regnamespace and a.attnum > 0")).map((r) => [r["k"], r["t"]]));
const SIGN: Record<string, string> = { eq: "=", neq: "<>", gte: ">=", lte: "<=", gt: ">", lt: "<" };
function where(table: string, query: string) {
  const w: string[] = [], v: unknown[] = [];
  let cols = "*", order = "", tail = "";
  const one = (c: string, x: string): string => {
    const not = x.startsWith("not."), rest = not ? x.slice(4) : x, op = rest.slice(0, rest.indexOf(".")), val = rest.slice(rest.indexOf(".") + 1), no = not ? "not " : "";
    if (op === "is") return `${ident(c)} is ${no}${val === "null" ? "null" : val === "true" ? "true" : "false"}`;
    if (op === "in") { v.push(JSON.stringify(val.slice(1, -1).split(",").map((s) => s.replace(/^"|"$/g, "")))); return `${ident(c)}::text ${no}in (select jsonb_array_elements_text($${v.length}::text::jsonb))`; }
    if (!SIGN[op]) throw Error("filter " + c + "=" + x);
    v.push(val); return `${no}${ident(c)} ${SIGN[op]} $${v.length}::text::${c.includes("->>") ? "text" : types.get(table + "." + c)}`;
  };
  for (const [k, x] of new URLSearchParams(query)) {
    if (k === "select") cols = x.replace(/([a-z_]+):([a-z_]+)->([a-z_]+)/g, "$2->'$3' as $1");
    else if (k === "order") order = " order by " + x.split(",").map((o) => { const [c, ...d] = o.split("."); return ident(c!) + (d.includes("desc") ? " desc" : "") + (d.includes("nullslast") ? " nulls last" : ""); }).join(", ");
    else if (k === "limit" || k === "offset") tail += ` ${k} ${Number(x)}`;
    else if (k === "or") w.push("(" + x.slice(1, -1).split(/,(?![^(]*\))/).map((p) => one(p.slice(0, p.indexOf(".")), p.slice(p.indexOf(".") + 1))).join(" or ") + ")");
    else w.push(one(k, x));
  }
  return { w, v, cols, order, tail };
}
const json = async (q: string, v: unknown[]) => JSON.parse((await sql(q, v))[0]!["v"] ?? "[]");
let breaks: string | null = null, called = new Set<string>();
const gate = (n: string) => { called.add(n); if (breaks === n) throw Error("db_POST_rpc/" + n + "_500: canceling statement due to statement timeout"); };
const db = {
  select: async (t: string, query: string) => {
    gate("select " + t); const q = where(t, query);
    return json(`select coalesce(jsonb_agg(to_jsonb(x)), '[]')::text as v from (select ${q.cols} from public.${ident(t)}${q.w.length ? " where " + q.w.join(" and ") : ""}${q.order}${q.tail}) x`, q.v);
  },
  insert: async (t: string, rows: unknown) => {
    const l = Array.isArray(rows) ? rows : [rows], c = Object.keys(l[0] as Row).map(ident).join(", ");
    return sql(`insert into public.${ident(t)}(${c}) select ${c} from jsonb_populate_recordset(null::public.${t}, $1::text::jsonb)`, [JSON.stringify(l)]);
  },
  upsert: async () => { throw Error("upsert"); },
  patch: async (t: string, query: string, body: Row) => {
    const q = where(t, query), c = Object.keys(body).map(ident); q.v.push(JSON.stringify(body));
    return json(`with u as (update public.${ident(t)} set ${c.map((k) => `${k} = (select r.${k} from jsonb_populate_record(null::public.${t}, $${q.v.length}::text::jsonb) r)`).join(", ")} where ${q.w.join(" and ")} returning *) select coalesce(jsonb_agg(to_jsonb(u)), '[]')::text as v from u`, q.v);
  },
  rpc: async (fn: string, a: Row) => { gate(fn); return sim.call(fn, a ?? {}); },
} as unknown as Db;
const net = (async () => new Response("", { status: 200, headers: { "content-type": "image/jpeg" } })) as unknown as typeof fetch;

/** One night of the store: both halves, as the scheduler and the function run them. */
async function night(broken: string | null, checksComeBack = true) {
  breaks = broken; called = new Set();
  // The nights before it are days ago.
  await sql("update public.brain_health set checked_at = checked_at - interval '3 days' where true");
  await sql("update public.price_audit_runs set audited_at = audited_at - interval '3 days' where true");
  let stopped = ""; const from = performance.now();
  try {
    const r = await runDaily({ db, market: S, fetchImpl: net, woo: null, posthog: null, phoneHashKey: "k".repeat(32), dialingCode: "+971", checksLater: true });
    if (checksComeBack) await runDailyChecks({ db, market: S, fetchImpl: net, pause: async () => {} }, r.day);
  } catch (e) { stopped = String(e).slice(0, 120); }
  breaks = null;
  const h = (await sql("select ok, results from public.brain_health where store_code = $1 and checked_at > now() - interval '1 day' order by checked_at desc limit 1", [S]))[0], results = (h?.["results"] ?? []) as Row[];
  return { stopped, ok: (h?.["ok"] ?? null) as boolean | null, red: results.filter((x) => !x["ok"]).map((x) => x["name"] + ": " + x["detail"]), names: results.map((x) => x["name"] as string), took: Math.round(performance.now() - from), called };
}
const gateSays = async (): Promise<Row> => Object.fromEntries((await sql("select line, why from public.launch_lines_now($1) where not ok and line in ('night', 'prices_offers')", [S])).map((r) => [r["line"], r["why"]]));
/** Would the scheduler come back? The first try was ten minutes ago, the other stores are done. */
const secondTry = async () => {
  await sql("insert into public.brain_daily_kicks(store_code, day, tried_at, tries) select store_code, (now() at time zone 'utc')::date, now() - interval '10 minutes', case when store_code = $1 then 1 else 2 end from public.brain_settings on conflict (store_code, day) do update set tried_at = excluded.tried_at, tries = excluded.tries", [S]);
  return (await sql("select public.brain_daily_next_store() v"))[0]!["v"] === S;
};

const good = await night(null);
console.log(`a whole night: ${good.ok ? "green" : "red"} in ${good.took} ms, ${good.names.length} lines ${JSON.stringify(good.red)} ${good.stopped}`);
ok(good.ok === true && !good.stopped, "the first night after the pause is good", good.red.concat(good.stopped));
ok((await sql("select done_at is not null as v from public.price_alignment where store_code = $1", [S]))[0]!["v"] === true, "and the store's prices were aligned in it, once (1 Jan 2027)");
ok(Number((await sql("select count(*)::int n from public.product_rank r where r.store_code = $1 and r.place is not null and r.rebuilt_at > now() - interval '10 minutes'", [S]))[0]!["n"]) > 0, "and the order of the products was made in it (session M5)");
ok(!(await gateSays())["night"], "and the gate's line about the night is green", await gateSays());
ok(!await secondTry(), "a good night is not run again");
const lost = await night(null, false);
ok(lost.ok === false && lost.red.some((x) => /checks/.test(x)), "the second half never comes back: the night is red", lost.red);
ok(await secondTry(), "and is tried again");
const rows: string[] = [];
// Until 1 Jan 2027 nine of these stayed green when they alone failed; each has its own red line now (session M1).
for (const step of [...good.called].filter((_, i) => !PART || i % 3 === PART - 1)) {
  const r = await night(step), bad = r.ok !== true, missing = good.names.filter((n) => !r.names.includes(n));
  rows.push(`${step.padEnd(34)} ${r.stopped ? "stopped: " + r.stopped : r.ok ? "GREEN" : "red  " + r.red.map((x) => x.split(":")[0]!.replace("nightly ", "")).join(", ")}${missing.length && !r.stopped ? "   lines missing: " + missing.join(", ") : ""}`);
  // Work that is done in the first night is not asked for again in the next.
  if (!r.called.has(step)) { rows[rows.length - 1] += "   (not needed this time)"; continue; }
  ok(bad, `${step} fails: the night is not called good`);
  if (bad) { ok((await gateSays())["night"], `${step} fails: the gate sees it`); ok(await secondTry(), `${step} fails: it is tried again`); }
}
console.log(rows.join("\n"));
ok((await sql("select count(*)::int n from public.stores where checkout_enabled"))[0]!["n"] === 0, "no store opened");
console.log(`\n${checks - problems.length} of ${checks} checks right, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
for (const p of problems) console.log("WRONG  " + p);
await sim.close();
process.exit(problems.length ? 1 : 0);
