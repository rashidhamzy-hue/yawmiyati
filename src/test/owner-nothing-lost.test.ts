// Session M8: the owner's pages were put in a new order. This list proves that nothing was lost on the way: every function the pages can ask for is
// still used on a page the owner can open, and every old address still leads somewhere. A function only the older page has is named here.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

const ROUTES = { today: "admin", orders: "admin_.orders", customers: "admin_.customers", products: "admin_.products", money: "admin_.money", marketing: "admin_.marketing", insights: "admin_.insights", settings: "admin_.settings", details: "admin_.details" };
const src = (x: string) => join(process.cwd(), "src", x);
/** Every source file a page is made of. */
function filesOf(route: string): Map<string, string> {
  const seen = new Map<string, string>(), todo = [src(`routes/${route}.tsx`)];
  while (todo.length) { const f = todo.pop()!; if (seen.has(f) || /owner-pages-client|brain-client/.test(f)) continue; const text = readFileSync(f, "utf8"); seen.set(f, text);
    for (const m of text.matchAll(/from "(@\/|\.{1,2}\/)([^"]+)"/g)) { const at = m[1] === "@/" ? src(m[2]!) : join(dirname(f), m[1]! + m[2]!); const hit = ["", ".ts", ".tsx"].map((e) => at + e).find((p) => /\.tsx?$/.test(p) && existsSync(p)); if (hit && /components\/owner|lib\/store\/(owner|master)/.test(hit)) todo.push(hit); } }
  return seen;
}
const textOf = (pages: string[]) => pages.map((p) => [...filesOf(ROUTES[p as keyof typeof ROUTES]).values()].join("\n")).join("\n");
const methods = (file: string) => [...readFileSync(src("lib/store/" + file), "utf8").matchAll(/^ {2,4}([a-zA-Z]+): (?:async )?(?:<[^>]+>)?\(/gm)].map((m) => m[1]!);
const uses = (text: string, name: string) => new RegExp(`\\.${name}\\b`).test(text);
/** No page used these before session M8 either (checked against the last version before it). */
const NEVER_USED = ["storeTaagerIds", "updateSettings", "start", "autopilotLog"];
const EIGHT = ["today", "orders", "customers", "products", "money", "marketing", "insights", "settings"];

describe("nothing was lost when the pages moved", () => {
  it("every function of the owner's pages is on one of the eight pages", () => {
    const text = textOf(EIGHT), all = methods("owner-pages-client.ts"); expect(all.length).toBeGreaterThan(80);
    expect(all.filter((m) => !uses(text, m))).toEqual([]);
  });
  it("every function of the older page is on a page the owner can open, and Settings leads to it", () => {
    const all = methods("brain-client.ts"), text = textOf([...EIGHT, "details"]); expect(all.length).toBeGreaterThan(30);
    expect(all.filter((m) => !uses(text, m) && !NEVER_USED.includes(m))).toEqual([]); expect(textOf(["settings"])).toContain('href="/admin/details"');
  });
  it("every old address still works", () => {
    for (const r of [...Object.values(ROUTES), "admin_.analytics"]) expect(existsSync(src(`routes/${r}.tsx`)), r).toBe(true);
    // The cards that moved to another page: the old page sends the visitor on.
    expect(textOf(["orders"])).toContain('"/admin/customers#cases"'); expect(textOf(["settings"])).toContain('window.location.replace("/admin/marketing#ads")');
    for (const id of ["stores", "prices", "stock", "protection", "telegram", "mail", "helper-learns", "master", "tracking", "rates", "dates", "sync"]) expect(textOf(["settings"]), id).toMatch(new RegExp(`id="${id}"`));
  });
});
