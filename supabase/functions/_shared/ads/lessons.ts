// Once a week: what each video taught us, and the next five videos (owner, 28 Dec 2026). Kept by the video's file name. Pure.
// A result is called by our own orders and deliveries only; views and visits explain it. "Too early" stays until there is enough.
import { STORE_TITLE } from "../owner/analytics.ts";
import type { Market } from "../brain/markets.ts";
import { explain, ENOUGH } from "./decide.ts";
import { keyParts, videoKey } from "./links.ts";

export type LessonVideo = { key: string; test_key: string; opening: string; store_code: Market; title: string; hook: string; version: "reel" | "ad"; topic: string; seconds: number | null; offer: string; price_minor: number | null; taager_id: number | null; state: string; why: string | null; places: string;
  spent: number; orders: number; confirmed: number; answered: number; delivered: number; refused: number; after_usd: number; shown: number | null; watched: number | null; opened: number | null; views: number | null };
export type LessonFacts = { week: string; done: boolean; videos: LessonVideo[]; products: { store: Market; title: string; taager_id: number; sale: boolean }[] };
export type Lesson = { video: string; result: "won" | "lost" | "early" | "running" | "free"; lesson: string; figures: Record<string, unknown> };
export type Idea = { key: string; store: Market; what: string; why: string };
/** Arabic inside an English sentence keeps its place (a pair of invisible direction marks). */
const quote = (s: string) => `"\u2068${s}\u2069"`;
const usd = (n: number) => (n < 0 ? "-$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US"), many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const LOST = ["too_expensive", "loses_money", "lost_test", "refused_orders", "three_bad_days"];

export function resultOf(v: LessonVideo): Lesson["result"] {
  if (v.spent <= 0) return "free";
  if (v.state === "stopped" && v.why === "lost_test") return "lost"; // the other opening did better: one winner in a test
  if (v.delivered >= ENOUGH && v.delivered > v.refused && v.after_usd > 0) return "won";
  if (v.state === "stopped" && LOST.includes(v.why ?? "")) return "lost";
  return v.orders < ENOUGH ? "early" : "running";
}
const SAID = { won: "it won", lost: "it lost", early: "too early to say", running: "still running, no winner yet", free: "a free post" };
export function lesson(v: LessonVideo): Lesson {
  const result = resultOf(v), note = result === "free" ? null : explain(v), offer = v.offer === "none" ? (v.price_minor === null ? "no price" : "the plain price") : v.offer === "daily" ? "a daily offer" : "free delivery";
  const numbers = result === "free" ? `${(v.views ?? 0).toLocaleString("en-US")} views, ${many(v.orders, "order")}` : `${many(v.orders, "order")}, ${v.delivered} delivered, ${v.refused} refused, ${usd(v.after_usd)} after the ads`;
  return { video: v.key, result, lesson: `Opening ${quote(v.hook)}, ${v.seconds ?? "?"} s, ${offer}, ${STORE_TITLE[v.store_code]}: ${SAID[result]}. ${numbers}.${note && result !== "won" ? " " + note : ""}`.slice(0, 400),
    figures: { spent: v.spent, orders: v.orders, delivered: v.delivered, refused: v.refused, after_usd: v.after_usd, shown: v.shown, watched: v.watched, opened: v.opened, views: v.views } };
}

/** Null when it is not Sunday or nothing has run yet. */
export function lessons(f: LessonFacts, day: string): { lessons: Lesson[]; ideas: Idea[]; lines: string[] } | null {
  const ran = f.videos.filter((v) => v.spent > 0 || (v.views ?? 0) > 0 || v.orders > 0); if (day !== f.week || !ran.length) return null;
  const all = ran.map(lesson), byKey = new Map(all.map((l) => [l.video, l])), keys = new Set(f.videos.map((v) => v.key)), ideas: Idea[] = [];
  const add = (key: string, store: Market, what: string, why: string) => { if (ideas.length < 5 && !keys.has(key)) { keys.add(key); ideas.push({ key, store, what, why }); } };
  const ads = ran.filter((v) => v.version === "ad" && v.topic !== "brand"), best = ads.filter((v) => byKey.get(v.key)!.result === "won").sort((a, b) => b.after_usd - a.after_usd)[0];
  // 1. Opening C where a loser left its place. 2. A new version where both openings lost for a reason a video can cure.
  for (const t of new Set(ads.map((v) => v.test_key))) {
    const set = f.videos.filter((v) => v.test_key === t), lost = set.filter((v) => byKey.get(v.key)?.result === "lost"), stays = set.find((v) => v.state === "running"), k = keyParts(set[0]!.key); if (!k || !lost.length) continue;
    const note = lost.map((v) => explain(v)).find(Boolean) ?? null;
    if (stays && set.length < 3) add(videoKey(k.what, k.store, "ad", "c", k.n), k.store, `Opening C for ${stays.title}: new first two seconds, the rest unchanged.`, `Opening ${lost[0]!.opening.toUpperCase()} lost against ${stays.opening.toUpperCase()}.${note ? " " + note : ""}`);
    else if (!stays && !lost.some((v) => v.why === "loses_money" || v.why === "refused_orders") && note?.includes("opening")) add(videoKey(k.what, k.store, "ad", "a", k.n + 1), k.store, `A new version for ${set[0]!.title}, with two new openings.`, note);
  }
  // 3. Taager's sales, then the best products without an ad video, opened the way the best video opens.
  for (const p of [...f.products].sort((a, b) => Number(b.sale) - Number(a.sale))) for (const o of ["a", "b"]) add(videoKey(p.taager_id, p.store, "ad", o, 1), p.store, `Opening ${o.toUpperCase()} for ${p.title}.`, `${p.sale ? "Taager has it on sale." : "It passes the ad rule and has no ad video."}${best && o === "a" ? ` Open it like the best video: ${quote(best.hook)}.` : ""}`);
  // 4. The winner as a useful free reel.
  if (best) { const k = keyParts(best.key); if (k) add(videoKey(k.what, k.store, "reel", "a", 1), k.store, `A useful free reel from the same pictures of ${best.title}.`, "It is our best video in ads; a reel costs nothing."); }
  const order = { won: 0, lost: 1, running: 2, early: 3, free: 4 }, top = [...all].sort((a, b) => order[a.result] - order[b.result] || Number(b.figures["spent"]) - Number(a.figures["spent"])).slice(0, 6);
  return { lessons: all, ideas, lines: [...top.map((l) => `${l.video}: ${l.lesson}`), ...(all.length > top.length ? [`${all.length - top.length} more are in Analytics.`] : []), ...(ideas.length ? ["Next videos:", ...ideas.map((i, n) => `${n + 1}. ${i.key}. ${i.what} ${i.why}`)] : [])] };
}
