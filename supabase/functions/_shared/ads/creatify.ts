// The first way to run ads (owner, 28 Dec 2026): Creatify's connection. It works only inside a Claude session and every change needs
// the owner's approval on Creatify's page, so this file only writes the plan: the exact items for composer_propose_action, and what
// must be read back before a step may be reported as done (docs/handoff/ADS-CREATIFY.md). It allows nothing: the database hands out
// only what the owner's Telegram tap and the limits already allowed, and refuses a report without the cap and the budget in it.
import { COUNTRY, type Ids, type Plan } from "./platform.ts";
import type { AdChannel } from "./links.ts";
import type { MoveKind } from "./clicks.ts";
import { BRAND } from "../brand.ts";

/** What a session looks up in the account before it asks: never guessed, never the account of another shop. */
export const LOOK_UP = { account: "<ad account id>", page: "<Facebook Page id>", instagram: "<Instagram account id>", pixel: "<pixel id>", thumbnail: "<public https picture of the video's first frame>" } as const;
export type CreatifyItem = { platform: AdChannel; account_id: string; operation: string; entity_level: string; entity_id?: string; entity_name: string; rationale: string; params: Record<string, unknown> };
export type CreatifyStep = { move: number; kind: MoveKind; campaign: string; name: string; items: CreatifyItem[]; read_back: string[]; report: Record<string, unknown> };
const micro = (usd: number) => Math.round(usd * 1_000_000), cents = (usd: number) => String(Math.round(usd * 100));
const id = (ids: Ids, k: string) => (typeof ids[k] === "string" ? (ids[k] as string) : `<${k} id of this campaign>`);

export function creatifyStep(channel: AdChannel, kind: MoveKind, title: string, p: Plan, move: number, start = new Date()): CreatifyStep {
  // Creatify makes TikTok campaigns already switched on and without a cap, so TikTok is set up by clicks.
  if (channel === "tiktok") throw new Error("tiktok_by_hand");
  const snap = channel === "snapchat", item = (operation: string, entity_level: string, params: Record<string, unknown>, rationale: string, entity_id?: string): CreatifyItem => ({ platform: channel, account_id: LOOK_UP.account, operation, entity_level, ...(entity_id ? { entity_id } : {}), entity_name: p.name, rationale, params });
  const out = (items: CreatifyItem[], read_back: string[], seen: Record<string, unknown>, ids = false): CreatifyStep => ({ move, kind, campaign: p.campaign, name: p.name, items, read_back, report: { action: "done", move, seen, ...(ids ? { ids: { campaign: "", set: "", ad: "" } } : {}) } });
  const set = snap ? "ad_squad" : "adset", budgetKey = snap ? "daily_budget_micro" : "daily_budget", capKey = snap ? "lifetime_spend_cap_micro" : "spend_cap", money = (usd: number) => (snap ? micro(usd) : cents(usd));
  const limits = [`campaign ${capKey} is ${money(p.cap_usd)} ($${p.cap_usd})`, `${set} ${budgetKey} is ${money(p.budget_usd)} ($${p.budget_usd} a day)`];
  if (kind === "pause") return out([item("update_status", "campaign", { before: { status: "ACTIVE" }, after: { status: "PAUSED" } }, `Stop now: ${title}`, id(p.ids, "campaign"))], ["campaign status is PAUSED"], { running: false });
  if (kind === "start") return out([item("update_status", "campaign", { before: { status: "PAUSED" }, after: { status: "ACTIVE" } }, `The owner allowed $${p.budget_usd} a day: ${title}`, id(p.ids, "campaign"))], [...limits, "campaign status is ACTIVE"], { running: true });
  if (kind === "budget") return out([
    item("update_budget", "campaign", { after: { [capKey]: money(p.cap_usd) } }, "The lifetime cap first: a budget never runs without the cap that belongs to it", id(p.ids, "campaign")),
    item("update_budget", set, { after: { [budgetKey]: money(p.budget_usd) } }, `The owner allowed $${p.budget_usd} a day: ${title}`, id(p.ids, "set"))], limits, { cap_usd: p.cap_usd, budget_usd: p.budget_usd });
  const why = `The owner allowed it on Telegram: $${p.budget_usd} a day, at most $${p.cap_usd} in all. It is made paused.`;
  const params: Record<string, unknown> = snap ? {
    campaign: { name: p.name, objective: "SALES", start_time: start.toISOString(), ...(p.ends ? { end_time: p.ends + "T00:00:00.000+06:00" } : {}), lifetime_spend_cap_micro: micro(p.cap_usd), status: "PAUSED" },
    ad_squad: { name: p.name, type: "SNAP_ADS", optimization_goal: "PIXEL_PURCHASE", pixel_id: LOOK_UP.pixel, billing_event: "IMPRESSION", daily_budget_micro: micro(p.budget_usd), targeting: { geos: [{ country_code: COUNTRY[p.store].toLowerCase() }], demographics: [{ min_age: "18" }], ...(p.audience ? { segments: [{ segment_id: [p.audience], operation: "INCLUDE" }] } : {}) }, status: "ACTIVE" },
    creative: { creative_type: "WEB_VIEW", headline: p.hook.slice(0, 34), brand_name: BRAND.nameAr.slice(0, 32), call_to_action: "SHOP_NOW", web_view_url: p.link, video_url: p.file_url }, ad: { name: p.name, status: "ACTIVE" },
  } : {
    campaign: { name: p.name, objective: "OUTCOME_SALES", special_ad_categories: [], is_adset_budget_sharing_enabled: false, spend_cap: cents(p.cap_usd), status: "PAUSED" },
    adset: { name: p.name, daily_budget: cents(p.budget_usd), billing_event: "IMPRESSIONS", optimization_goal: "OFFSITE_CONVERSIONS", promoted_object: { pixel_id: LOOK_UP.pixel, custom_event_type: "PURCHASE" }, attribution_spec: [{ event_type: "CLICK_THROUGH", window_days: 7 }, { event_type: "VIEW_THROUGH", window_days: 1 }],
      targeting: { geo_locations: { countries: [COUNTRY[p.store]] }, age_min: 18, targeting_automation: { advantage_audience: 0 }, ...(p.audience ? { custom_audiences: [{ id: p.audience }] } : {}) }, targeting_summary: `${COUNTRY[p.store]}, 18 and over${p.audience ? ", past visitors only" : ""}`, status: "ACTIVE" },
    creative: p.post_ref ? { page_id: LOOK_UP.page, instagram_user_id: LOOK_UP.instagram, ...(p.post_ref.startsWith("instagram:") ? { source_instagram_media_id: p.post_ref.slice(10) } : { object_story_id: p.post_ref.slice(9) }) }
      : { page_id: LOOK_UP.page, instagram_user_id: LOOK_UP.instagram, video_url: p.file_url, video_data: { message: p.caption ?? p.hook, title: p.hook.slice(0, 40), image_url: LOOK_UP.thumbnail, call_to_action: { type: "SHOP_NOW", value: { link: p.link } } } },
    ad: { name: p.name, status: "ACTIVE" },
  };
  return out([item("launch_campaign", "campaign", params, why)], ["campaign status is PAUSED", ...limits, `the ad opens ${p.link}`], { running: false, cap_usd: p.cap_usd, budget_usd: p.budget_usd }, true);
}
/** What the session must know besides the steps. */
export const CREATIFY_RULES = ["Only the ad account of this shop, in US dollars, with the time zone Asia/Riyadh.", "Send every item with composer_propose_action, exactly as it stands; fill only the values in <...>, read from the account.", "After Creatify's answer read the campaign back. Without the lifetime cap it stays paused: report the error, never the step.",
  "Read the results of the campaigns in `read` and report them, also when there is no step.", "Nothing else is changed in the ad account, and no other project is touched."];
