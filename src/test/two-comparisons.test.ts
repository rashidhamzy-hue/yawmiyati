import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MARKETS } from "../../supabase/functions/_shared/brain/markets";
import { isTaagerSeller, marketReference, TAAGER_SELLER_HOSTS, usableEvidence } from "../../supabase/functions/_shared/brain/economics";

// Two kinds of comparison, kept apart (owner, 1 Jan 2027): a real shop gives a PASS or a FAIL, a similar store never does. The code and the database
// answer the same question twice (usableEvidence + marketReference, and real_shop_doors): this test fails when their numbers part.
const sql = readFileSync("supabase/migrations/20270201090000_two_comparisons.sql", "utf8"), NOW = Date.parse("2027-01-31T12:00:00Z"), days = (n: number) => new Date(NOW - n * 86_400_000).toISOString();
const shop = (x: Record<string, unknown> = {}) => ({ retailer: "Shop", url: "https://www.noon.com/p/1", price_minor: 10000, delivery_minor: 0, match: "exact" as const, confidence: 0.9, credible: true, source: "research", seen_at: days(1), ...x });

describe("real shops and similar stores", () => {
  it("the same stores are 'similar' in the code and in the database", () => {
    const list = sql.slice(sql.indexOf("insert into public.similar_stores")).split(";")[0]!;
    expect([...new Set(list.match(/[a-z-]+\.(?:com|store|online|shop|net)\b/g))].sort()).toEqual([...TAAGER_SELLER_HOSTS].sort());
    for (const host of TAAGER_SELLER_HOSTS) expect(isTaagerSeller({ url: "https://www." + host + "/p/1" })).toBe(true);
  });
  it("a similar store is never a shop's comparison, however cheap it is", () => {
    const rows = usableEvidence([shop(), shop({ url: "https://souqwaffar.com/p/1", price_minor: 2000 })], NOW);
    expect(marketReference(rows, 5000, 2800).cheapest_delivered_minor).toBe(10000);
  });
  it("a comparison older than 30 days counts no more, and a look by hand ends what was read before it", () => {
    expect(usableEvidence([shop({ seen_at: days(31) })], NOW)).toEqual([]);
    expect(usableEvidence([shop({ seen_at: days(29) })], NOW)).toHaveLength(1);
    expect(usableEvidence([shop({ seen_at: days(9), price_minor: 1 }), shop({ seen_at: days(2), source: "owner" })], NOW).map((r) => r.price_minor)).toEqual([10000]);
  });
  it("the limits written in both places are the same numbers", () => {
    const body = sql.slice(sql.indexOf("function public.real_shop_doors"), sql.indexOf("$$;", sql.indexOf("function public.real_shop_doors")));
    const code = readFileSync("supabase/functions/_shared/brain/economics.ts", "utf8"), ref = code.slice(code.indexOf("export function marketReference"), code.indexOf("\n}", code.indexOf("export function marketReference")));
    for (const n of ["0.6", "0.4"]) { expect(body).toContain("confidence >= " + n); expect(ref).toContain("confidence >= " + n); }
    expect(body).toContain("mid.m * 0.4 and mid.m * 3"); expect(ref).toContain("mid * 0.4 && r.total <= mid * 3");
  });
  it("the nightly read of the similar stores asks only for columns the table has (1 Jan 2027: a wrong name would have stopped the Saudi prices)", () => {
    const table = sql.slice(sql.indexOf("create table public.similar_store_prices"), sql.indexOf(");", sql.indexOf("create table public.similar_store_prices")));
    const ask = /"similar_store_prices", `([^`]+)`/.exec(readFileSync("supabase/functions/_shared/learn/daily.ts", "utf8"))![1]!, q = new URLSearchParams(ask.replace(/\$\{[^}]+\}/g, "1"));
    const names = [...q.get("select")!.split(","), ...q.get("order")!.split(","), ...[...q.keys()].filter((k) => !["select", "order", "limit", "offset"].includes(k))];
    expect(names.length).toBeGreaterThan(5); for (const n of names) expect(table).toMatch(new RegExp("\\b" + n + " (text|bigint|date)"));
  });
  it("only Saudi Arabia follows similar stores, and no store's own file names a percentage", () => {
    for (const m of Object.values(MARKETS)) expect(m.rules).toBeUndefined();
  });
  it("the attached research and its figures are not in the repository", () => {
    // Read from the folders, not from git: the rename proof runs the tests in a plain copy of the store.
    const files = [".", ...["docs", "scripts", "src", "supabase", "tools", "public"]].flatMap((d) => readdirSync(d, { recursive: d !== "." })).join("\n");
    expect(files).toContain("SESSION-M2.md");
    expect(files).not.toMatch(/market-check-ads-2027|similar-stores-2027|comparisons\.json/);
  });
});
