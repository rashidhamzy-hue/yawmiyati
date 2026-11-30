// A fake of the brain's PostgREST client that behaves like Postgres where it has cost a real run (29–30 Nov 2026):
//  - an upsert is an INSERT first: every NOT NULL column without a default must be present, even when the row exists (#230);
//  - an explicit null in a NOT NULL column is refused (23502), an unknown column is refused (PGRST204);
//  - a duplicate primary key on a plain insert is refused (23505);
//  - a read can be made to hit the statement timeout (57014) or a 503 a given number of times (#225).
// The table shapes come from the real migrations: scripts/local-db/dump-test-schema.sh writes brain-schema.json.
import schemaJson from "./brain-schema.json";
import type { Db } from "../../../supabase/functions/_shared/brain/db.ts";

type Row = Record<string, unknown>;
type TableShape = { columns: string[]; required: string[]; not_null: string[]; pk: string[] };
const SCHEMA = schemaJson as Record<string, TableShape>;
export type Trouble = { table: string; op: "select" | "upsert" | "patch" | "insert"; times: number; kind: "timeout" | "503" };

const val = (v: string): unknown => (v === "null" ? null : v === "true" ? true : v === "false" ? false : /^-?\d+$/.test(v) ? Number(v) : v);
const read = (r: Row, k: string): unknown => {
  const j = /^(\w+)->>(\w+)$/.exec(k);
  if (j) { const o = r[j[1]] as Row | null | undefined; const x = o?.[j[2]]; return x === undefined || x === null ? null : typeof x === "object" ? JSON.stringify(x) : String(x); }
  return r[k];
};

export function fakePostgrest(opts: { rpc?: Record<string, (args: Row, t: Record<string, Row[]>) => unknown>; trouble?: Trouble[] } = {}) {
  const t: Record<string, Row[]> = Object.fromEntries(Object.keys(SCHEMA).map((k) => [k, [] as Row[]]));
  const trouble = [...(opts.trouble ?? [])];
  const log: { op: string; table: string; q?: string }[] = [];
  const table = (name: string) => { if (!t[name]) throw Error(`db_GET_${name}_404: {"code":"42P01","message":"relation \\"public.${name}\\" does not exist"}`); return t[name]; };
  const hit = (op: Trouble["op"], name: string) => {
    const x = trouble.find((f) => f.table === name && f.op === op && f.times > 0);
    if (!x) return;
    x.times--;
    throw Error(x.kind === "timeout" ? `db_${op === "select" ? "GET" : "POST"}_${name}_500: {"code":"57014","details":null,"hint":null,"message":"canceling statement due to statement timeout"}` : `db_GET_${name}_503: upstream connect error`);
  };
  function filter(rows: Row[], q: string): Row[] {
    const p = new URLSearchParams(q); let out = rows;
    for (const [k, v] of p) {
      if (["select", "order", "limit", "offset", "on_conflict"].includes(k)) continue;
      if (k === "or") { // only the run lock uses it: (locked_until.is.null,locked_until.lt.<time>)
        const m = /locked_until\.lt\.([^)]+)\)/.exec(v);
        if (m) out = out.filter((r) => r.locked_until == null || String(r.locked_until) < m[1]);
        continue;
      }
      const [op, ...rest] = v.split("."); const arg = rest.join(".");
      if (op === "eq") out = out.filter((r) => String(read(r, k)) === String(val(arg)));
      else if (op === "neq") out = out.filter((r) => String(read(r, k)) !== String(val(arg)));
      else if (op === "is") out = out.filter((r) => read(r, k) === null || read(r, k) === undefined);
      else if (op === "gt") out = out.filter((r) => String(read(r, k)) > decodeURIComponent(arg));
      else if (op === "gte") out = out.filter((r) => String(read(r, k)) >= decodeURIComponent(arg));
      else if (op === "lt") out = out.filter((r) => String(read(r, k)) < decodeURIComponent(arg));
      else if (op === "in") { const set = arg.replace(/[()"]/g, "").split(","); out = out.filter((r) => set.includes(String(read(r, k)))); }
      else throw Error(`fake-postgrest: filter "${op}" on ${k} is not implemented`);
    }
    const order = p.get("order");
    if (order) {
      const keys = order.split(",").map((o) => o.split("."));
      out = [...out].sort((a, b) => {
        for (const [col, dir] of keys) {
          const x = a[col], y = b[col];
          const c = typeof x === "number" && typeof y === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? ""));
          if (c) return dir === "desc" ? -c : c;
        }
        return 0;
      });
    }
    const off = Number(p.get("offset") ?? 0), lim = Number(p.get("limit") ?? 1e9);
    return out.slice(off, off + lim);
  }
  function checkColumns(name: string, r: Row, method: string) {
    const shape = SCHEMA[name];
    for (const k of Object.keys(r)) if (!shape.columns.includes(k)) throw Error(`db_${method}_${name}_400: {"code":"PGRST204","message":"Could not find the '${k}' column of '${name}' in the schema cache"}`);
    for (const k of shape.not_null) if (k in r && r[k] === null) throw Error(`db_${method}_${name}_400: {"code":"23502","message":"null value in column \\"${k}\\" of relation \\"${name}\\" violates not-null constraint"}`);
  }
  function checkInsertable(name: string, r: Row) {
    checkColumns(name, r, "POST");
    for (const k of SCHEMA[name].required) if (r[k] === undefined || r[k] === null) throw Error(`db_POST_${name}_400: {"code":"23502","details":"Failing row contains (…)","message":"null value in column \\"${k}\\" of relation \\"${name}\\" violates not-null constraint"}`);
  }
  const same = (name: string, a: Row, b: Row) => SCHEMA[name].pk.every((k) => String(a[k] ?? (k === "provider" ? "taager_woo" : k === "variation_id" ? 0 : "")) === String(b[k] ?? (k === "provider" ? "taager_woo" : k === "variation_id" ? 0 : "")));
  const db = {
    select: async (name: string, q: string) => { log.push({ op: "select", table: name, q }); hit("select", name); return structuredClone(filter(table(name), q)); },
    insert: async (name: string, rows: unknown) => {
      log.push({ op: "insert", table: name }); hit("insert", name);
      const list = (Array.isArray(rows) ? rows : [rows]) as Row[];
      const made: Row[] = [];
      for (const r of list) {
        checkInsertable(name, r);
        const full = { ...(SCHEMA[name].pk.length === 1 && SCHEMA[name].pk[0] === "id" && r.id === undefined ? { id: crypto.randomUUID() } : {}), created_at: new Date().toISOString(), ...r };
        if (SCHEMA[name].pk.length && !(SCHEMA[name].pk.length === 1 && SCHEMA[name].pk[0] === "id") && table(name).some((x) => same(name, x, full))) throw Error(`db_POST_${name}_409: {"code":"23505","message":"duplicate key value violates unique constraint"}`);
        table(name).push(full); made.push(full);
      }
      return structuredClone(made);
    },
    upsert: async (name: string, rows: unknown) => {
      log.push({ op: "upsert", table: name }); hit("upsert", name);
      const list = (Array.isArray(rows) ? rows : [rows]) as Row[];
      for (const r of list) checkInsertable(name, r); // the whole statement fails before any row is written
      for (const r of list) { const i = table(name).findIndex((x) => same(name, x, r)); if (i >= 0) Object.assign(table(name)[i], r); else table(name).push({ ...r }); }
      return null;
    },
    patch: async (name: string, q: string, body: unknown) => {
      log.push({ op: "patch", table: name, q }); hit("patch", name);
      checkColumns(name, body as Row, "PATCH");
      const rows = filter(table(name), q);
      for (const r of rows) Object.assign(r, body as Row);
      return structuredClone(rows);
    },
    rpc: async (fn: string, args: unknown) => {
      if (fn === "brain_spent_today") return table("brain_cost_ledger").filter((r) => r.store_code === (args as Row).p_store).reduce((s, r) => s + Number(r.cost_microusd), 0);
      const h = opts.rpc?.[fn];
      if (!h) throw Error(`db_POST_rpc/${fn}_404: {"code":"PGRST202","message":"Could not find the function public.${fn}"}`);
      return h(args as Row, t);
    },
  } as unknown as Db;
  return { db, t, log, trouble };
}
