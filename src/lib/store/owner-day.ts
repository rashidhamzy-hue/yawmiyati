// The owner's day as ONE list (session M8): what the stores say needs the owner now, and the Master's tasks by the clock. Before, "Nothing needs
// you right now" could stand above a list with a task in it. One subject is never listed twice, and the headline is counted from the list itself.
import type { Task } from "./owner-simple";
import type { MasterToday } from "./owner-pages-client";

export type DayTask = MasterToday["tasks"][number];
/** Minutes of a task that comes from the stores' own state. */
const MINUTES: Record<Task["kind"], number> = { order: 5, sync: 20, link: 5, missing: 10 };
/** A task of the Master whose subject already stands in the list with a live figure. */
function saidAlready(d: DayTask, live: readonly Task[]): boolean {
  const has = (test: (t: Task) => boolean) => live.some(test), kind = d.ref.split(":")[0];
  return (kind === "held" && has((t) => t.key.startsWith("order:"))) || (kind === "cases" && has((t) => t.key === "cases")) || (kind === "not_sent" && has((t) => t.key === "unsent"))
    || (d.ref === "plan:sync" && has((t) => t.kind === "sync")) || (d.ref === "plan:add_all" && has((t) => t.kind === "missing"));
}
export type Day = { live: Task[]; clock: DayTask[]; open: number; minutes: number };
/** `more`: tasks of the stores that are counted but not shown (buildTasks shows three). */
export function dayOf(live: readonly Task[], more: number, today: MasterToday | null, done: ReadonlySet<string>): Day {
  const clock = (today?.tasks ?? []).filter((d) => !saidAlready(d, live)), left = clock.filter((d) => !done.has(d.ref));
  return { live: [...live], clock, open: live.length + more + left.length, minutes: more * 5 + live.reduce((n, t) => n + MINUTES[t.kind], 0) + left.reduce((n, d) => n + d.minutes, 0) };
}
/** The one sentence above the list. `below`: what waits in a block under the list; `wrong`: problems shown there; `unread`: stores that did not answer. */
export function dayLine(d: Day, x: { below: number; wrong: number; unread: readonly string[] }): string {
  if (d.open) return `${d.open} ${d.open === 1 ? "thing" : "things"} to do, about ${d.minutes} minutes.${x.below ? " More waits under this list." : ""}`;
  if (x.unread.length) return `Nothing to do in the stores that could be read. ${x.unread.join(" and ")} could not be read: press Refresh in a minute.`;
  if (x.below) return "Your list is empty. Only what stands below needs you.";
  if (x.wrong) return `Your list is empty. ${x.wrong === 1 ? "One problem stands" : x.wrong + " problems stand"} below.`;
  return d.clock.length ? "All done for today." : "Nothing needs you today. Enjoy your day.";
}

/** Ticks of tasks the Master does not keep itself (a task by the clock): on this device, for this day only. */
const KEY = "yawmiyati-owner-ticks";
export function readTicks(day: string): Set<string> {
  try { const v = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { day?: string; refs?: unknown } | null; return new Set(v?.day === day && Array.isArray(v.refs) ? v.refs.filter((r): r is string => typeof r === "string") : []); } catch { return new Set(); }
}
export function keepTicks(day: string, refs: ReadonlySet<string>): void { try { window.localStorage.setItem(KEY, JSON.stringify({ day, refs: [...refs] })); } catch { /* private mode: the tick lasts as long as the page */ } }
/** The number of a task on the Master's own list ("task:12"), which the database itself marks as done. */
export const ownTask = (ref: string): number | null => { const m = /^task:(\d+)$/.exec(ref); return m ? Number(m[1]) : null; };
