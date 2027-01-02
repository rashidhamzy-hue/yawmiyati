// Free posts: which ones go out today, and their words (docs/handoff/ADS-SOCIAL-2026-12-28.md). Since 2 January 2027 the week has places
// (the database's `social_week`): four Reels, two picture posts, one story a day. Mostly useful posts and never more than one selling
// post in three, counted over the last 30 days with every story in it. A price stands only in a story, with its date. Customer words follow docs/ARABIC-STYLE.md; src/test/ads-social.test.ts checks them with the language rules.
import { BRAND_ORIGIN } from "../brand.ts";
import { MARKETS, minorToDecimal, type Market } from "../brain/markets.ts";
import { postLink, type Network } from "./links.ts";
import type { VideoFact } from "./decide.ts";
import { postPicture, saysPrice } from "./social-week.ts";

export type Offer = { id: string; slug: string; title: string; image: string | null; price: number; was?: number | null; sale?: boolean };
export type Draft = Post & { day: string };
export type SocialFacts = { day: string; /** The places of the next seven days and the drafts kept for them; absent: every day has a place for a Reel. */ week?: { day: string; kind: Post["kind"]; store: Market; goes_at: string; theme: "ramadan" | "everyday" }[]; drafts?: Draft[]; networks: Record<Network, "off" | "hand" | "api">; stores: { store: Market; live: boolean; daily: Offer[]; deals: Offer[] }[]; recent: { day: string; topic: string; video: string | null; listing?: string | null; kind: string; state: string }[];
  sends: { id: number; network: Network; ref: string | null; views: number | null; at: string; video: string | null; kind: string }[] };
export type Post = { store: Market; kind: "reel" | "story" | "picture"; topic: "useful" | "fun" | "selling"; source: "calendar" | "daily_offer" | "deal" | "guide" | "product"; dedupe: string; video: string | null; listing: string | null; price: number | null; was: number | null; file: string | null; text: string; path: string };

const COUNTRY_AR: Record<Market, string> = { sa: "السعودية", ae: "الإمارات", om: "عُمان", eg: "مصر", iq: "العراق" };
const MONEY_AR: Record<Market, string> = { sa: "ر.س", ae: "د.إ", om: "ر.ع", eg: "ج.م", iq: "د.ع" };
export const priceAr = (minor: number, m: Market): string => `${minorToDecimal(minor, MARKETS[m].minorDigits).replace(/\.0+$/, "").replace(/\B(?=(\d{3})+(?!\d)(?=\.|$))/g, ",")} ${MONEY_AR[m]}`;
const MONTH_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const dayAr = (day: string) => `${Number(day.slice(8, 10))} ${MONTH_AR[Number(day.slice(5, 7)) - 1]}`;
/** The date stands with the price: a story is still seen for some hours after its day. No old price in Saudi Arabia, as in the store. */
export const offerText = (o: Offer, m: Market, today: boolean, day?: string): string => [o.title, `${today ? "سعر اليوم" : "السعر الآن"}${day ? ` ${dayAr(day)}` : ""} في ${COUNTRY_AR[m]}: ${priceAr(o.price, m)}${m !== "sa" && o.was && o.was > o.price ? ` بدلًا من ${priceAr(o.was, m)}` : ""}.`, "الدفع عند الاستلام."].join("\n");
/** What is sent to one network: the text, then its own link, so an order from it names the network and the video. */
export const withLink = (text: string, path: string, network: Network, day: string, key: string): string => `${text}\n\n${postLink(path, network, day, key)}`;

/** May one more selling post go out? `ahead` keeps room for one more, so that a deal of tomorrow still fits. */
export const sellingFits = (sold: number, all: number, ahead = false): boolean => (ahead ? 3 * (sold + 2) <= all + 3 : 3 * (sold + 1) <= all + 1);

export function planDay(f: SocialFacts, videos: VideoFact[]): { posts: Post[]; lines: string[]; deals: Post[] } {
  const live = f.stores.filter((s) => s.live), posts: Post[] = [], lines: string[] = [], deals: Post[] = [];
  if (!live.length) return { posts, lines, deals };
  const counted = f.recent.filter((r) => r.state === "asked" || r.state === "approved"); let all = counted.length, sold = counted.filter((r) => r.topic === "selling").length;
  const places = (f.week ?? []).filter((w) => w.day === f.day), drafts = (f.drafts ?? []).filter((x) => x.day === f.day && live.some((s) => s.store === x.store));
  const n = Math.floor(Date.parse(f.day) / 86_400_000), turn = live.map((_, i) => live[(n + i) % live.length]!), planned = f.recent.some((r) => r.day === f.day && r.kind === "reel"), asked = new Set(f.recent.filter((r) => r.day === f.day).map((r) => r.kind));
  if (!planned && (!f.week || places.some((w) => w.kind === "reel"))) {
    // Useful first, a light one every third day; a reel comes back only after 30 days.
    const used = new Set(f.recent.map((r) => r.video)), want = n % 3 === 2 ? ["fun", "useful", "selling"] : ["useful", "fun", "selling"];
    const ready = videos.filter((v) => v.version === "reel" && v.state === "ready" && v.file_url && v.price_minor === null && !saysPrice(v.caption ?? v.hook) && !used.has(v.id) && live.some((s) => s.store === v.store_code) && (v.topic !== "selling" || sellingFits(sold, all)))
      .sort((a, b) => want.indexOf(a.topic) - want.indexOf(b.topic) || turn.findIndex((s) => s.store === a.store_code) - turn.findIndex((s) => s.store === b.store_code) || a.created_at.localeCompare(b.created_at) || a.key.localeCompare(b.key));
    const v = ready[0];
    if (v) { all++; if (v.topic === "selling") sold++; posts.push({ store: v.store_code, kind: "reel", topic: v.topic as Post["topic"], source: "calendar", dedupe: `reel:${f.day}`, video: v.id, listing: v.listing_id, price: null, was: null, file: v.file_url, text: v.caption ?? v.hook, path: v.slug ? `/${v.store_code}/p/${encodeURIComponent(v.slug)}` : `/${v.store_code}` }); lines.push(`Reel: ${v.idea}`); }
    else lines.push("No finished reel is left for today. Tell Claude to prepare new ones.");
  }
  const draft = (kind: Post["kind"]) => { const x = asked.has(kind) ? undefined : drafts.find((d) => d.kind === kind && (d.topic !== "selling" || sellingFits(sold, all))); if (!x) return; const { day: _, ...post } = x; all++; if (x.topic === "selling") sold++; posts.push(post); lines.push(`${kind === "picture" ? "Picture post" : "Story"}: ${x.text.split("\n")[0]}`); };
  if (places.some((w) => w.kind === "picture")) draft("picture");
  // A new Taager sale or a new deal, the same day, one a day; it takes the place of the daily offer's story.
  const offer = (s: Market, o: Offer, source: Post["source"]): Post => ({ store: s, kind: "story", topic: "selling", source, dedupe: `${source}:${f.day}:${s}:${o.id}`, video: null, listing: o.id, price: o.price, was: source === "daily_offer" ? o.was ?? null : null, file: BRAND_ORIGIN + postPicture(o.image!), text: offerText(o, s, source === "daily_offer", f.day), path: `/${s}/p/${encodeURIComponent(o.slug)}` });
  if (counted.every((r) => r.day !== f.day || r.topic !== "selling") && sellingFits(sold, all)) {
    const shown = new Set(f.recent.map((r) => r.listing)), found = turn.flatMap((s) => s.deals.filter((o) => o.image && !shown.has(o.id)).map((o) => ({ s: s.store, o }))).sort((a, b) => Number(b.o.sale ?? false) - Number(a.o.sale ?? false))[0];
    if (found) { deals.push(offer(found.s, found.o, "deal")); }
    else if (!planned && sellingFits(sold, all, true)) { const day = turn.flatMap((s) => s.daily.filter((o) => o.image).map((o) => ({ s: s.store, o })))[0]; if (day) { posts.push(offer(day.s, day.o, "daily_offer")); lines.push(`Story: ${day.o.title}, ${priceAr(day.o.price, day.s)}`); } }
  }
  // One story a day: when no offer took it, the day's draft does.
  if (!deals.length && !posts.some((p) => p.kind === "story")) draft("story");
  return { posts, lines, deals };
}
