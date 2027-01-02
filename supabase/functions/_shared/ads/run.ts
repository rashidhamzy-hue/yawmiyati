// One turn of the ads and posts clock, every ten minutes (ads_tick in the database starts it). In this order: what must stop, what
// the owner allowed, what the platforms report, the once-a-day decision, the posts. The database has already paused whatever
// lost its reason to run; this file carries it out. Every step is safe to repeat, and one that fails does not stop the next.
import type { Market } from "../brain/markets.ts";
import { STORE_TITLE } from "../owner/analytics.ts";
import { productRow, type StoreFacts } from "../owner/products.ts";
import { clicks, type MoveKind } from "./clicks.ts";
import { CREATIFY_RULES, creatifyStep } from "./creatify.ts";
import { decide, goodReels, stockFor, FIRST_BUDGET_USD, PLATFORM, type AdsFacts, type CampaignFact } from "./decide.ts";
import { lessons, type LessonFacts } from "./lessons.ts";
import { adLink, campaignName, postLink, type AdChannel, type Network } from "./links.ts";
import { PlatformError, settled, type AdPlatform, type Ids, type Plan } from "./platform.ts";
import type { Poster } from "./posting.ts";
import { planDay, withLink, type SocialFacts } from "./social.ts";
import { openPlaces, planWeek, type Material } from "./social-week.ts";

export type Rpc = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;
export type AdsDeps = { rpc: Rpc; now: () => number; platforms: Partial<Record<AdChannel, AdPlatform>>; poster: Poster | null; /** Opened order forms by campaign and day, as our own pages counted them; null = nobody can read them, and the stop "no order form" waits. */ forms?: ((campaigns: string[], from: string) => Promise<{ campaign: string; day: string; forms: number }[]>) | null };
type Taken = { id: number; kind: MoveKind; tries: number; mode: "off" | "clicks" | "api" | "creatify"; told: boolean; credit_ends: string | null; visitors?: string | null; title: string;
  campaign: { id: string; store_code: Market; channel: AdChannel; slug: string | null; name: string; budget_usd: number; cap_usd: number; post_ref: string | null; ids: Ids; money: string; have: "none" | "paused" | "running" }; video: { key: string; hook: string; caption: string | null; file_url: string | null } };
const STORES: Market[] = ["sa", "ae", "om", "eg", "iq"], RIYADH = 3 * 3_600_000;
const why = (e: unknown) => (e instanceof Error ? e.message : "error").slice(0, 200), dayOf = (ms: number) => new Date(ms + RIYADH).toISOString().slice(0, 10);

const plan = (t: Taken): Plan => ({ campaign: t.campaign.id, name: t.campaign.name, store: t.campaign.store_code, link: adLink(t.campaign.store_code, t.campaign.slug, t.campaign.channel, t.campaign.name, t.video.key), budget_usd: Number(t.campaign.budget_usd), cap_usd: Number(t.campaign.cap_usd), file_url: t.video.file_url, hook: t.video.hook, caption: t.video.caption, post_ref: t.campaign.post_ref, ends: t.campaign.money === "credit" ? t.credit_ends : null, audience: t.campaign.slug ? null : t.visitors ?? null, ids: t.campaign.ids });

export async function runMoves(d: AdsDeps): Promise<number> {
  let n = 0;
  // Three rounds: a campaign is created, given its budget and switched on in one turn when the platform is quick.
  for (let round = 0; round < 3; round++) {
    const moves = (await d.rpc<Taken[]>("ads_moves_take", { p_now: new Date(d.now()).toISOString() })) ?? []; if (!moves.length) break;
    for (const t of moves) {
      n++; const done = (error: string | null, ids: Ids | null = null) => d.rpc("ads_move_done", { p_id: t.id, p_error: error, p_ids: ids, p_now: new Date(d.now()).toISOString() }), p = plan(t), api = d.platforms[t.campaign.channel];
      // Never made on the platform, or made there only as a paused draft: there is nothing to stop.
      if (t.kind === "pause" && t.campaign.have === "none" && !t.campaign.ids["campaign"]) { await done(null); continue; }
      // A stop never waits for an approval: without the platform's own connection it becomes clicks at once, also when Creatify is the way in.
      if (t.mode === "clicks" || (t.mode !== "api" && !api)) {
        if (t.told) continue;
        // The first list already switches the ad on.
        if (t.kind === "start" && t.campaign.ids["by_hand"] === true) { await done(null, { by_hand: false }); continue; }
        const c = clicks(t.campaign.channel, t.kind, t.title, p); await d.rpc("ads_clicks", { p_move: t.id, p_subject: c.subject, p_lines: c.lines, p_now: new Date(d.now()).toISOString() }); continue;
      }
      try {
        if (!api) throw new PlatformError(t.campaign.channel, "not_connected");
        if (t.kind === "create") await api.create(p, async (ids) => void await d.rpc("ads_ids", { p_campaign: t.campaign.id, p_ids: ids }));
        else if (t.kind === "budget") await api.budget(p.ids, p.budget_usd, p.cap_usd); else if (t.kind === "start") await api.start(p.ids); else await api.pause(p.ids);
        await done(null);
      } catch (e) { await done(why(e)); }
    }
  }
  return n;
}

export async function readPlatforms(d: AdsDeps, f: AdsFacts): Promise<Record<string, string>> {
  const said: Record<string, string> = {}, now = d.now(), to = dayOf(now), from = dayOf(now - 4 * 86_400_000);
  for (const p of f.platforms) {
    const api = d.platforms[p.channel]; if (p.mode !== "api" && !(p.mode === "creatify" && api)) continue;
    const ours = f.campaigns.filter((c) => c.channel === p.channel).map((c) => ({ id: c.id, ids: (c as CampaignFact & { ids?: Ids }).ids ?? {} })), save = (rows: unknown, credit: unknown, error: string | null) => d.rpc("ads_read_save", { p_channel: p.channel, p_rows: rows, p_credit: credit, p_error: error, p_now: new Date(d.now()).toISOString() });
    try { if (!api) throw new PlatformError(p.channel, "not_connected"); const r = await api.read(ours, from, to); await save(r.rows, r.credit, null); said[p.channel] = `${ours.length} read`; }
    catch (e) {
      await save(null, null, why(e)); said[p.channel] = why(e);
      const since = p.failing_since ? now - Date.parse(p.failing_since) : 0;
      if (since >= 3_600_000 && f.campaigns.some((c) => c.channel === p.channel && c.state === "on")) await d.rpc("ads_note", { p_now: new Date(now).toISOString(), p_store: null, p_dedupe: `down:${p.channel}:${to}`, p_title: `${PLATFORM[p.channel]} does not answer me`, p_lines: ["Its ads keep running inside their own spending cap; I start nothing new there.", /login|permission|connected/.test(why(e)) ? "The connection needs renewing. Tell Claude." : "I keep trying. Nothing to do now."], p_urgent: false });
    }
  }
  return said;
}

/** Who opened an order form, twice an hour while an ad runs: an ad that used its fixed sum without one stops by itself (ads_sum_fault). */
export async function readForms(d: AdsDeps, f: AdsFacts): Promise<string> {
  const names = f.campaigns.filter((c) => c.state === "on").map((c) => c.name); if (!names.length) return "no ad runs"; if (!d.forms) return "not_connected";
  const rows = await d.forms(names, dayOf(d.now() - 3 * 86_400_000)); await d.rpc("ads_forms_save", { p_rows: rows, p_now: new Date(d.now()).toISOString() });
  return `${rows.reduce((n, r) => n + r.forms, 0)} forms`;
}

/** Today's answer of the ad rule for every shown product, saved for the database's own check at the tap. */
export async function saveVerdicts(d: AdsDeps): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const s of STORES) {
    const f = await d.rpc<StoreFacts>("product_facts", { p_store: s });
    const rows = f.rows.map((x) => ({ x, r: productRow(s, x, f.free_from, { per_usd: f.per_usd, now: d.now(), ad_stop: f.ad_stop, ad_target: f.ad_target }) })).filter(({ r }) => r.shown);
    // The deal list's rank, weighted with how often Taager really delivers the product; unknown counts as the middle.
    await d.rpc("ads_verdicts_save", { p_store: s, p_rows: rows.map(({ x, r }) => ({ id: x.id, ok: r.ad_ok, reasons: r.ad_reasons, score: Math.round((x.deal_score ?? 0) * (x.delivery_rate ?? 0.5) * 1000) / 1000, profit: r.ad_profit, pieces: x.pieces ?? null })), p_now: new Date(d.now()).toISOString() });
    out[s] = rows.filter(({ r }) => r.ad_ok).length;
  }
  return out;
}

export async function decideToday(d: AdsDeps): Promise<string> {
  const at = () => new Date(d.now()).toISOString(); await saveVerdicts(d);
  const f = await d.rpc<AdsFacts>("ads_facts", { p_now: at() }), x = decide(f);
  for (const s of x.stops) await d.rpc("ads_pause", { p_campaign: s.campaign, p_why: s.why, p_now: at() });
  for (const a of x.asks) {
    if (a.kind === "start") await d.rpc("ads_propose", { p_store: a.store, p_channel: a.channel, p_videos: a.videos, p_names: a.names, p_budget: a.budget, p_lines: a.lines, p_post: a.post ?? null, p_now: at() });
    else await d.rpc("ads_propose_budget", { p_campaign: a.campaign, p_budget: a.budget, p_lines: a.lines, p_now: at() });
  }
  if (f.settings.live && f.settings.posting) await askGoodReel(d, f, x.room_meta, x.asks.some((a) => a.kind === "start" && a.channel === "meta"));
  await d.rpc("ads_tell_stops", { p_now: at() });
  const l = await d.rpc<LessonFacts>("ads_lesson_facts", { p_now: at() }), learned = l.done ? null : lessons(l, f.day);
  if (learned) await d.rpc("ads_lessons_save", { p_week: l.week, p_lessons: learned.lessons, p_ideas: learned.ideas, p_lines: learned.lines, p_now: at() });
  await d.rpc("ads_decided", { p_day: f.day, p_advice: x.advice });
  return x.advice;
}
/** One free reel that did well becomes one extra test on Meta, with the post itself. Never the Boost button. */
async function askGoodReel(d: AdsDeps, f: AdsFacts, room: number, taken: boolean): Promise<void> {
  const p = f.platforms.find((x) => x.channel === "meta"); if (!p || p.mode === "off" || p.failing_since || taken) return;
  const s = await d.rpc<SocialFacts>("social_facts", { p_now: new Date(d.now()).toISOString() }), budget = Math.min(FIRST_BUDGET_USD, room); if (budget < p.budget_min) return;
  for (const g of goodReels(s.sends)) {
    const v = f.videos.find((x) => x.id === g.video); if (!v?.listing_id || v.said_no?.includes("meta") || !v.verdict?.ok || v.state !== "ready" || v.music === "app" || f.campaigns.some((c) => c.channel === "meta" && c.listing_id === v.listing_id) || !stockFor(f, v.store_code, v.listing_id, budget)) continue;
    await d.rpc("ads_propose", { p_store: v.store_code, p_channel: "meta", p_videos: [v.id], p_names: [campaignName(v.key, "meta", f.day)], p_budget: budget, p_post: `${g.network}:${g.ref}`, p_now: new Date(d.now()).toISOString(),
      p_lines: [`A free reel did well: ${g.views.toLocaleString("en-US")} views, the others have about ${g.usual.toLocaleString("en-US")}.`, `One extra test with that same post: $${budget} a day of your own money.`, `Video: ${v.hook}`] });
    return;
  }
}

/** In the first hour of the owner's morning: drafts for the empty places of the coming seven days. The day's own ones are then asked for like every other post. */
export async function draftWeek(d: AdsDeps, f: SocialFacts): Promise<SocialFacts> {
  const open = openPlaces(f); if (!open.length) return f;
  const material: Partial<Record<Market, Material[]>> = {}; for (const m of new Set(open.map((w) => w.store))) material[m] = (await d.rpc<Material[]>("social_material", { p_store: m, p_now: new Date(d.now()).toISOString() })) ?? [];
  const drafts = planWeek(f, material); if (!drafts.length) return f;
  await d.rpc("social_draft", { p_posts: drafts, p_now: new Date(d.now()).toISOString() });
  return await d.rpc<SocialFacts>("social_facts", { p_now: new Date(d.now()).toISOString() });
}
export async function runSocial(d: AdsDeps, calendar_from: string | null): Promise<string> {
  const at = () => new Date(d.now()).toISOString(), f = await d.rpc<SocialFacts>("social_facts", { p_now: at() }), hour = new Date(d.now()).getUTCHours(); let asked = 0;
  // Asked in the owner's morning; a sale that starts later the same day still gets its own question until the evening.
  if (hour >= 5 && hour < 18) {
    if (!calendar_from || calendar_from <= f.day) {
      // The list of videos is only needed for the day's reel, once.
      const reel = f.recent.some((r) => r.day === f.day && r.kind === "reel"), made = hour === 5 ? await draftWeek(d, f) : f, p = planDay(made, reel ? [] : (await d.rpc<AdsFacts>("ads_facts", { p_now: at() })).videos);
      if (p.posts.length || p.lines.length) asked += Number(await d.rpc("social_plan", { p_type: "social_day", p_subject: "Today's posts", p_lines: p.lines, p_posts: p.posts, p_dedupe: "day:" + f.day, p_now: at() })) || 0;
      for (const o of p.deals) {
        // The same offer as an ad, the same day: asked at once when its video is ready, else named so that it can be made.
        const x = await d.rpc<AdsFacts>("ads_facts", { p_now: at() }), ready = x.videos.some((v) => v.listing_id === o.listing && v.version === "ad" && v.state === "ready"), runs = x.campaigns.some((c) => c.listing_id === o.listing && c.state !== "stopped");
        const planned = Number(await d.rpc("social_plan", { p_type: "social_deal", p_subject: "Post this offer today?", p_lines: [STORE_TITLE[o.store], ...o.text.split("\n"), ...(ready || runs ? [] : ["As an ad it needs a video first: tell Claude \"make the ad for this offer\"."])], p_posts: [o], p_dedupe: o.dedupe, p_now: at() })) || 0; asked += planned;
        if (planned && ready && !runs && x.settings.live) {
          await saveVerdicts(d); const now = await d.rpc<AdsFacts>("ads_facts", { p_now: at() });
          for (const a of decide({ ...now, videos: now.videos.filter((v) => v.listing_id === o.listing) }).asks) if (a.kind === "start" && a.videos.every((id) => now.videos.some((v) => v.id === id && v.listing_id === o.listing))) await d.rpc("ads_propose", { p_store: a.store, p_channel: a.channel, p_videos: a.videos, p_names: a.names, p_budget: a.budget, p_lines: ["This offer is new today.", ...a.lines], p_post: null, p_now: at() });
        }
      }
    }
  }
  type Sent = { id: number; network: Network; state: "waiting" | "remove"; ref: string | null; mode: "hand" | "api" | "off"; tries: number; key: string; post: { id: string; day: string; kind: "reel" | "story" | "picture"; text: string; path: string; file_url: string | null } };
  const sends = (await d.rpc<Sent[]>("social_take", { p_now: at() })) ?? [], hand = new Map<string, Sent[]>();
  const done = (s: Sent, state: string, ref: string | null, error: string | null) => d.rpc("social_done", { p_id: s.id, p_state: state, p_ref: ref, p_error: error, p_now: at() });
  for (const s of sends) {
    if (s.state === "remove") { try { if (!d.poster || !s.ref) throw Error("not_connected"); await d.poster.remove(s.ref); await done(s, "removed", null, null); } catch (e) { await done(s, "remove", null, why(e)); if (s.tries >= 5) await d.rpc("ads_note", { p_now: at(), p_store: null, p_dedupe: "remove:" + s.id, p_title: "Delete this Facebook post", p_lines: ["The offer in it ended and Facebook did not let me delete it:", s.post.text.split("\n")[0]!], p_urgent: false }); } continue; }
    // Four tries at the platform, then the owner gets the file, so a post is never lost.
    // A story sent by interface is a bare picture, without its words, date or link: the owner gets the pack and adds them in the app.
    if (s.mode !== "api" || s.post.kind === "story" || !s.post.file_url || s.tries >= 5) { hand.set(s.post.id, [...(hand.get(s.post.id) ?? []), s]); continue; }
    try {
      if (!d.poster) throw Error("not_connected");
      const ref = await d.poster.send({ network: s.network as "instagram" | "facebook", kind: s.post.kind, file: s.post.file_url, text: withLink(s.post.text, s.post.path, s.network, s.post.day, s.key), ref: s.ref }, (r) => done(s, "waiting", r, "started"));
      await done(s, "posted", ref, null);
    } catch (e) { await done(s, "waiting", null, why(e)); }
  }
  for (const g of hand.values()) {
    const p = g[0]!.post; await d.rpc("social_hand", { p_sends: g.map((s) => s.id), p_text: p.text, p_file: p.file_url, p_links: Object.fromEntries(g.map((s) => [s.network, postLink(p.path, s.network, p.day, s.key)])), p_now: at() });
    for (const s of g) await done(s, "handed", null, null);
  }
  if (d.poster && new Date(d.now()).getUTCMinutes() < 10) {
    const rows = []; for (const s of f.sends.filter((x) => x.ref && x.kind === "reel" && d.now() - Date.parse(x.at) < 14 * 86_400_000).slice(0, 40)) { const v = await d.poster.views({ network: s.network, ref: s.ref! }); if (v !== null) rows.push({ id: s.id, views: v }); }
    if (rows.length) await d.rpc("social_views_save", { p_rows: rows, p_now: at() });
  }
  return `${asked} planned, ${sends.length} handled`;
}

/** For a Claude session with the Creatify connection: what to set up, and which campaigns to read. */
export async function creatifyPlan(d: AdsDeps): Promise<Record<string, unknown>> {
  const at = new Date(d.now()).toISOString(), moves = (await d.rpc<Taken[]>("ads_creatify_take", { p_now: at })) ?? [], f = await d.rpc<AdsFacts>("ads_facts", { p_now: at }), theirs = new Set(f.platforms.filter((p) => p.mode === "creatify" || (p.channel === "tiktok" && p.mode === "clicks")).map((p) => p.channel));
  return { day: f.day, rules: CREATIFY_RULES, steps: moves.map((t) => creatifyStep(t.campaign.channel, t.kind, t.title, plan(t), t.id, new Date(d.now()))),
    read: { from: dayOf(d.now() - 4 * 86_400_000), to: f.day, campaigns: f.campaigns.filter((c) => theirs.has(c.channel) && c.state !== "proposed").map((c) => ({ campaign: c.id, channel: c.channel, name: c.name, ids: (c as CampaignFact & { ids?: Ids }).ids ?? {} })) } };
}
/** What a session reports. It can finish a step that was handed out and bring numbers; it cannot allow, raise or start anything by itself. */
export async function creatifyReport(d: AdsDeps, b: Record<string, unknown>): Promise<Record<string, unknown>> {
  const at = new Date(d.now()).toISOString(), obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
  if (b["action"] === "done") return { state: await d.rpc("ads_creatify_done", { p_id: Number(b["move"]), p_error: typeof b["error"] === "string" ? b["error"].slice(0, 200) : null, p_ids: obj(b["ids"]), p_seen: obj(b["seen"]) ?? {}, p_now: at }) };
  const channel = b["channel"]; if (channel !== "snapchat" && channel !== "meta" && channel !== "tiktok") return { state: "unknown_channel" };
  const f = await d.rpc<AdsFacts>("ads_facts", { p_now: at }); const mode = f.platforms.find((p) => p.channel === channel)?.mode; if (mode !== "creatify" && !(channel === "tiktok" && mode === "clicks")) return { state: "not_creatify" };
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null), ours = new Set(f.campaigns.filter((c) => c.channel === channel).map((c) => c.id)), rows: Record<string, unknown>[] = [];
  for (const x of (Array.isArray(b["rows"]) ? b["rows"] : []).slice(0, 2000) as Record<string, unknown>[]) {
    if (!ours.has(String(x["campaign"]))) continue; const day = /^\d{4}-\d{2}-\d{2}$/.test(String(x["day"] ?? "")) && String(x["day"]) <= f.day ? String(x["day"]) : null, spent = n(x["spent"]);
    if (day && spent !== null) rows.push({ campaign: x["campaign"], day, spent, shown: n(x["shown"]), watched: n(x["watched"]), opened: n(x["opened"]), final: settled(day, f.day) });
    if (typeof x["running"] === "boolean") rows.push({ campaign: x["campaign"], running: x["running"], ...(x["running"] ? {} : { stopped: x["rejected"] === true ? "rejected" : "stopped_there" }) });
  }
  const c = obj(b["credit"]) as { left?: unknown; active?: unknown } | null, left = n(c?.left);
  if (!rows.length && ours.size) return { state: "no_rows" };
  await d.rpc("ads_read_save", { p_channel: channel, p_rows: rows, p_credit: left === null ? null : { left, active: c!.active !== false }, p_error: null, p_now: at });
  return { state: "ok", rows: rows.length };
}

export async function onTick(d: AdsDeps): Promise<Record<string, unknown>> {
  const said: Record<string, unknown> = {}, run = async (name: string, f: () => Promise<unknown>) => { try { said[name] = await f(); } catch (e) { said[name] = "failed"; console.error("ads_" + name, why(e)); } };
  await run("moves", () => runMoves(d));
  let f: AdsFacts | null = null; await run("facts", async () => { f = await d.rpc<AdsFacts>("ads_facts", { p_now: new Date(d.now()).toISOString() }); return "ok"; });
  if (f) {
    const facts = f as AdsFacts; await run("read", () => readPlatforms(d, facts)); if (new Date(d.now()).getUTCMinutes() % 30 < 10) await run("forms", () => readForms(d, facts));
    // What was just read may already ask for a stop (a limit, a fixed sum, a platform above its own rules): at once, not at the next turn.
    if (facts.campaigns.some((c) => c.state === "on")) await run("stops", async () => { const n = await d.rpc<number>("ads_stops", { p_now: new Date(d.now()).toISOString(), p_products: false }); if (n) await runMoves(d); return n; });
    // Once a day, after the night's prices and stock, before the morning message.
    if (facts.settings.live && facts.settings.decided_on !== facts.day && new Date(d.now() + RIYADH).getUTCHours() >= 7) { await run("decide", () => decideToday(d)); await run("moves_after", () => runMoves(d)); }
    if (facts.settings.posting) await run("social", () => runSocial(d, facts.settings.calendar_from));
  }
  return said;
}
