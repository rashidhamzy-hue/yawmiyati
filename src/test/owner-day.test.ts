import { describe, expect, it } from "vitest";
import { adminWords, answerParts, answerTap, placeOf } from "@/lib/store/master-words";
import { dayLine, dayOf, type DayTask } from "@/lib/store/owner-day";
import { type Task } from "@/lib/store/owner-simple";
import { numbersOf } from "@/components/owner/Numbers";
import { readdirSync, readFileSync } from "node:fs";

const task = (key: string, kind: Task["kind"]): Task => ({ key, kind, market: null, text: key, button: "b" }) as unknown as Task;
const clock = (ref: string, minutes = 5): DayTask => ({ ref, at: "09:00", minutes, goal: ref, steps: [], stores: [], skill: "orders" }) as unknown as DayTask;
const today = (...tasks: DayTask[]) => ({ day: "2027-02-16", tasks, words: "", later: 0 }) as unknown as Parameters<typeof dayOf>[2];
const none = { below: 0, wrong: 0, unread: [] };

describe("the owner's day is one list", () => {
  it("never says that nothing needs the owner while a task stands in it, and never lists one subject twice", () => {
    const d = dayOf([task("order:sa", "order"), task("sync", "sync")], 0, today(clock("held"), clock("plan:sync"), clock("task:4", 8)), new Set());
    expect(d.clock.map((t) => t.ref)).toEqual(["task:4"]); expect(d.open).toBe(3); expect(dayLine(d, none)).toBe("3 things to do, about 33 minutes.");
    expect(dayLine(dayOf([], 0, today(clock("held")), new Set()), none)).toMatch(/^1 thing to do/);
  });
  it("counts what is not shown, mentions what waits below, and says good bye only when everything is done", () => {
    expect(dayOf([task("order:sa", "order")], 2, null, new Set()).open).toBe(3);
    const done = dayOf([], 0, today(clock("plan:x")), new Set(["plan:x"]));
    expect(dayLine(done, none)).toBe("All done for today."); expect(dayLine(done, { ...none, below: 1 })).toContain("below"); expect(dayLine(done, { ...none, wrong: 2 })).toContain("2 problems stand below");
    expect(dayLine(dayOf([], 0, null, new Set()), none)).toBe("Nothing needs you today. Enjoy your day.");
    expect(dayLine(dayOf([], 0, null, new Set()), { ...none, unread: ["Oman"] })).toContain("Oman could not be read");
  });
  it("a number nobody knows is a word, never a zero", () => {
    for (const c of numbersOf(null, "failed" as never)) expect(c.value).toBeNull();
  });
});

describe("the Master's words on these pages", () => {
  it("every old place in its tasks becomes a place of today with an address", () => {
    const sql = readdirSync("supabase/migrations").filter((f) => /_master_/.test(f)).map((f) => readFileSync("supabase/migrations/" + f, "utf8")).join("");
    for (const s of ["/admin → Home → End the pause", "/admin → Ads → Stop", "/admin → Settings → Taager sync → How often", "/admin → Settings → Calendar", "/admin → Orders", "/admin → Products → Show again", ...(sql.match(/\/admin → [A-Z][^'"]{0,60}/g) ?? [])]) { expect(placeOf(s), s).not.toBeNull(); expect(adminWords(s), s).not.toContain("/admin"); }
    expect(placeOf("Chrome → Taager → the bookmark")).toBeNull();
  });
  it("splits the source off, drops what only Telegram understands, and puts the real button under the answer", () => {
    const a = answerParts("2 orders wait.\nType orders: each waiting order has its two buttons.\n\nSource: the waiting orders, 1 Jan 09:00.");
    expect(a.source).toBe("Source: the waiting orders, 1 Jan 09:00."); expect(a.words).not.toContain("Type");
    expect(answerTap("held", "2 orders wait.")).toEqual({ kind: "held" }); expect(answerTap("held", "No order waits for you.")).toBeNull(); expect(answerTap("do_stop", "x")).toEqual({ kind: "stop" }); expect(answerTap(null, "x")).toBeNull();
  });
});
