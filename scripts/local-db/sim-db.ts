// What the made-up Taager tests share (taager-deals-sim.ts, one-change-sim.ts): a throw-away copy of the local test database
// (scripts/local-db/run.sh up), called as the service role, as a visitor or as the signed-in owner. No network, no secret.
import { SQL, plugin } from "bun";
import { apiSql } from "./api-connection.ts";
import type { Db } from "../../supabase/functions/_shared/brain/db.ts";
import type { Market } from "../../supabase/functions/_shared/brain/markets.ts";

// A picture is only its path here. Left to itself Bun 1.3.14 sometimes (about one start in three) reads a .jpg that a storefront file imports as
// program text and stops: "Expected ; but found" in src/assets/p1.jpg. Set before a test loads the storefront's code.
plugin({ name: "pictures-are-paths", setup: (b) => { b.onLoad({ filter: /\.(?:jpe?g|png|webp|avif|gif)$/ }, (x) => ({ loader: "js", contents: `export default ${JSON.stringify(x.path)};` })); } });

export type Row = Record<string, any>;
export const STORES = ["sa", "ae", "om", "eg", "iq"] as const, COUNTRY = { sa: "SAU", ae: "ARE", om: "OMN", eg: "EGY", iq: "IRQ" } as const;
export const DIGITS = { sa: 2, ae: 2, om: 3, eg: 2, iq: 3 } as const, USD = { sa: 3.75, ae: 3.6725, om: 0.3845, eg: 48, iq: 1310 } as const;
/** A made-up dollar amount as the store's own round price. */
export const money = (s: Market, usd: number) => { const step = s === "iq" ? 250 : s === "om" ? 0.1 : 1; return Math.round((usd * USD[s]) / step) * step; };
export const minor = (s: Market, usd: number) => Math.round(money(s, usd) * 10 ** DIGITS[s]);

const base = `postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/`;
/** `gate`: keep the launch gate locked (docs/handoff/LAUNCH-GATE.md). The other tests are about something else and open their stores by hand. */
export async function openSim(DB: string, max = 4, gate = false) {
  const admin = new SQL(base + "postgres", { max: 1 });
  await admin.unsafe(`drop database if exists ${DB} with (force)`);
  // Two copies of one template cannot start at the same moment: the second waits its turn.
  for (let i = 0; ; i++) try { await admin.unsafe(`create database ${DB} template yawmiyati`); break; } catch (e) { if (i > 80) throw e; await Bun.sleep(400); }
  // Compiling plans costs more than running them on a few made-up rows.
  await admin.unsafe(`alter database ${DB} set jit = off`);
  // On a connection that closes again: a big pool opens all of its own at the first question, and the test may still need one for psql.
  if (!gate) { const once = new SQL(base + DB, { max: 1 }); await once.unsafe("alter table public.stores disable trigger zz_launch_gate_guard"); await once.end(); }
  // Transactions have connections of their own. On shared ones Bun now and then puts a single statement on a connection whose
  // transaction has just begun, and both wait for ever (29 Dec 2026: "idle in transaction", 3 of 12 runs on GitHub).
  const db = new SQL(base + DB, { max }), whole = await apiSql(base + DB, max), sql = (q: string, v: unknown[] = []) => db.unsafe(q, v) as Promise<Row[]>;
  // Each function's argument types are asked once: a test calls the same few hundreds of times.
  const known = new Map<string, Promise<{ of: Map<string, string>; set: boolean }>>();
  const shape = (fn: string) => {
    let k = known.get(fn);
    if (!k) known.set(fn, k = (async () => {
      const r = await sql("select unnest(proargnames[1:pronargs]) as n, unnest(proargtypes::oid[])::regtype::text as t from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace", [fn]);
      const s = await sql("select proretset from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace limit 1", [fn]);
      return { of: new Map(r.map((x) => [x["n"] as string, x["t"] as string])), set: !!s[0]?.["proretset"] };
    })());
    return k;
  };
  const call = async <T>(fn: string, args: Record<string, unknown>, who?: string | { role: "anon" }): Promise<T> => {
    const { of, set } = await shape(fn);
    return whole.begin(async (tx) => {
      if (typeof who === "string") await tx.unsafe("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [who, JSON.stringify({ sub: who, role: "authenticated" })]);
      else if (who) await tx.unsafe("set local role anon");
      const keys = Object.keys(args), v = keys.map((k) => (args[k] !== null && typeof args[k] === "object" ? JSON.stringify(args[k]) : args[k]));
      const cast = (k: string, i: number) => { const t = of.get(k) ?? "text"; return t.endsWith("[]") ? `(select coalesce(array_agg(x), '{}') from jsonb_array_elements_text($${i + 1}::text::jsonb) x)::${t}` : `$${i + 1}::text::${t}`; };
      const from = `public.${fn}(${keys.map((k, i) => `${k} => ${cast(k, i)}`).join(", ")})`;
      const r = await tx.unsafe(set ? `select coalesce(jsonb_agg(to_jsonb(x)), '[]')::text as v from ${from} x` : `select to_jsonb(${from})::text as v`, v.map((x) => (x === null || x === undefined ? null : String(x)))) as { v: string | null }[];
      return (r[0]?.v ? JSON.parse(r[0].v) : null) as T;
    }) as Promise<T>;
  };
  const select = async <T>(table: string, query: string): Promise<T[]> => {
    const p = new URLSearchParams(query), where: string[] = [], v: unknown[] = []; let order = "", limit = "", offset = "", cols = "*";
    for (const [k, x] of p) {
      if (k === "select") cols = x; else if (k === "limit") limit = ` limit ${Number(x)}`; else if (k === "offset") offset = ` offset ${Number(x)}`; else if (k === "order") order = " order by " + x.split(",").map((o) => o.split(".").join(" ")).join(", ");
      else {
        const col = k.includes("->>") ? k.replace(/->>(\w+)/, "->>'$1'") : k, eq = /^eq\.(.*)$/s.exec(x), inn = /^in\.\((.*)\)$/s.exec(x);
        if (eq) { v.push(eq[1]); where.push(`(${col})::text = $${v.length}`); }
        else if (inn) { v.push(JSON.stringify(inn[1]!.split(",").map((s) => s.replace(/^"|"$/g, "")))); where.push(`(${col})::text in (select jsonb_array_elements_text($${v.length}::text::jsonb))`); }
        else if (/^(gt|gte|lt|lte)\./.test(x)) { const [, op, than] = /^(gt|gte|lt|lte)\.(.*)$/s.exec(x)!; v.push(than); where.push(`${col} ${({ gt: ">", gte: ">=", lt: "<", lte: "<=" } as Record<string, string>)[op!]} $${v.length}`); }
        else throw Error("filter not understood: " + k + "=" + x);
      }
    }
    const r = await sql(`select coalesce(jsonb_agg(to_jsonb(x)), '[]')::text as v from (select ${cols} from public.${table}${where.length ? " where " + where.join(" and ") : ""}${order}${limit}${offset}) x`, v);
    return JSON.parse(r[0]!["v"]);
  };
  return {
    sql, call, select, service: { select, rpc: <T>(fn: string, args: Record<string, unknown>) => call<T>(fn, args ?? {}) } as unknown as Db,
    owner: async (s: string) => (await sql("select user_id::text as u from public.dashboard_members where store_code = $1 limit 1", [s]))[0]!["u"] as string,
    /** The database's web address, as the owner's page reaches it. */
    asOwner: (u: string) => (async (url: string | URL | Request, init?: RequestInit) => {
      try { return Response.json(await call(String(url).split("/").pop()!, JSON.parse(String(init?.body)), u)); }
      catch (e) { return Response.json({ message: String((e as Error).message).replace(/^.*ERROR:\s*/, "") }, { status: 400 }); }
    }) as unknown as typeof fetch,
    /** Leaves nothing behind: the copy this test made itself. */
    close: async () => { await db.end(); await whole.end(); await admin.unsafe(`drop database if exists ${DB} with (force)`); await admin.end(); },
  };
}
