// Meta Marketing API (https://developers.facebook.com/docs/marketing-api, read 28 Dec 2026). The ad account must be in US dollars
// with the time zone Asia/Riyadh. The token goes in the header, never in an address, so no log can hold it. Budgets are in cents.
import { COUNTRY, need, PlatformError, settled, type AdPlatform, type Ids, type Plan, type Reading } from "./platform.ts";

export type MetaEnv = { token: string; /** Digits only, without "act_". */ account: string; page: string; instagram: string | null; pixel: string };
export const GRAPH = "https://graph.facebook.com/v27.0";
const cents = (usd: number) => Math.round(usd * 100), fail = (code: string, detail = "") => new PlatformError("meta", code, detail);

export function graph(token: string, f: typeof fetch) {
  return async function call<T = Record<string, unknown>>(method: "GET" | "POST" | "DELETE", path: string, body?: Record<string, unknown>): Promise<T> {
    const q = method === "GET" && body ? "?" + new URLSearchParams(Object.entries(body).map(([k, v]) => [k, String(v)])) : "";
    const res = await f(GRAPH + path + q, { method, signal: AbortSignal.timeout(30_000), headers: { authorization: "Bearer " + token, ...(method === "POST" ? { "content-type": "application/json" } : {}) }, ...(method === "POST" ? { body: JSON.stringify(body ?? {}) } : {}) }).catch(() => { throw fail("not_reached"); });
    const a = await res.json().catch(() => null) as (T & { error?: { code?: number; error_user_msg?: string; message?: string } }) | null, e = a?.error;
    if (e || !res.ok || !a) throw fail(e?.code === 190 ? "login_refused" : e?.code !== undefined && ([4, 17, 32, 613].includes(e.code) || e.code >= 80000) ? "slow_down" : e?.code !== undefined && e.code >= 200 && e.code < 300 ? "no_permission" : res.status >= 500 ? "down" : "refused", `${res.status} ${e?.error_user_msg ?? e?.message ?? ""}`);
    return a;
  };
}

export function meta(e: MetaEnv, f: typeof fetch = fetch, now: () => number = Date.now): AdPlatform {
  const call = graph(e.token, f), act = `/act_${e.account}`;
  const find = async (edge: string, name: string): Promise<string | null> => (await call<{ data?: { id: string; name: string }[] }>("GET", `${act}/${edge}`, { fields: "id,name", limit: 100, filtering: JSON.stringify([{ field: "name", operator: "CONTAIN", value: name }]) })).data?.find((x) => x.name === name)?.id ?? null;
  const add = async (edge: string, body: Record<string, unknown>): Promise<string> => { const id = (await call<{ id?: string }>("POST", `${act}/${edge}`, body)).id; if (!id) throw fail("refused", "no id"); return id; };
  const button = (p: Plan, type: string) => ({ type, value: { link: p.link } });
  // Meta's own additions stay off: they would change what the ad says or shows.
  const OPT_OUT = { degrees_of_freedom_spec: { creative_features_spec: { product_extensions: { enroll_status: "OPT_OUT" } } } };
  async function creative(p: Plan, ids: Ids, put: (k: string, v: string) => Promise<void>): Promise<Record<string, unknown>> {
    const [kind, ref] = (p.post_ref ?? "").split(/:(.*)/s);
    // The post itself becomes the ad, with its views and comments; its music must be music we may use in ads.
    if (kind === "instagram" && ref) {
      const post = await call<{ boost_eligibility_info?: { eligible_to_boost?: boolean } }>("GET", `/${ref}`, { fields: "boost_eligibility_info" }); if (post.boost_eligibility_info?.eligible_to_boost === false) throw fail("post_cannot_be_an_ad", "often its music");
      return { name: p.name, object_id: e.page, instagram_user_id: e.instagram, source_instagram_media_id: ref, call_to_action: button(p, "LEARN_MORE"), ...OPT_OUT };
    }
    if (kind === "facebook" && ref) return { name: p.name, object_story_id: ref.includes("_") ? ref : `${e.page}_${ref}`, call_to_action: button(p, "LEARN_MORE"), ...OPT_OUT };
    if (!p.file_url) throw fail("no_file");
    if (typeof ids["video"] !== "string") await put("video", await add("advideos", { name: p.name, file_url: p.file_url }));
    const video = need(ids, "video", "meta"), v = await call<{ status?: { video_status?: string }; picture?: string }>("GET", `/${video}`, { fields: "status,picture" });
    if (v.status?.video_status === "error") throw fail("video_refused"); if (v.status?.video_status !== "ready" || !v.picture) throw fail("video_not_ready");
    return { name: p.name, object_story_spec: { page_id: e.page, ...(e.instagram ? { instagram_user_id: e.instagram } : {}), video_data: { video_id: video, image_url: v.picture, message: p.caption ?? p.hook, title: p.hook.slice(0, 40), call_to_action: button(p, "SHOP_NOW") } }, ...OPT_OUT };
  }
  return {
    channel: "meta",
    async create(p, keep) {
      const ids: Ids = { ...p.ids }, has = (k: string) => typeof ids[k] === "string", put = async (k: string, v: string) => { ids[k] = v; await keep({ [k]: v }); };
      if (!has("campaign")) await put("campaign", await find("campaigns", p.name) ?? await add("campaigns", { name: p.name, objective: "OUTCOME_SALES", status: "PAUSED", special_ad_categories: [], is_adset_budget_sharing_enabled: false, spend_cap: cents(p.cap_usd) }));
      if (!has("set")) await put("set", await find("adsets", p.name) ?? await add("adsets", { name: p.name, campaign_id: need(ids, "campaign", "meta"), status: "ACTIVE", daily_budget: cents(p.budget_usd), billing_event: "IMPRESSIONS", optimization_goal: "OFFSITE_CONVERSIONS", bid_strategy: "LOWEST_COST_WITHOUT_CAP", destination_type: "WEBSITE",
        promoted_object: { pixel_id: e.pixel, custom_event_type: "PURCHASE" }, targeting: { geo_locations: { countries: [COUNTRY[p.store]] }, age_min: 18, targeting_automation: { advantage_audience: 0 }, ...(p.audience ? { custom_audiences: [{ id: p.audience }] } : {}) }, start_time: new Date(now()).toISOString() }));
      if (!has("creative")) await put("creative", await add("adcreatives", await creative(p, ids, put)));
      if (!has("ad")) await put("ad", await find("ads", p.name) ?? await add("ads", { name: p.name, adset_id: need(ids, "set", "meta"), creative: { creative_id: need(ids, "creative", "meta") }, status: "ACTIVE" }));
    },
    start: async (ids) => void await call("POST", `/${need(ids, "campaign", "meta")}`, { status: "ACTIVE" }),
    pause: async (ids) => void await call("POST", `/${need(ids, "campaign", "meta")}`, { status: "PAUSED" }),
    async budget(ids, budget_usd, cap_usd) { await call("POST", `/${need(ids, "campaign", "meta")}`, { spend_cap: cents(cap_usd) }); await call("POST", `/${need(ids, "set", "meta")}`, { daily_budget: cents(budget_usd) }); },
    async read(campaigns, from, to) {
      const rows: Reading[] = [], n = (v: unknown) => Number(v ?? 0) || 0;
      for (const c of campaigns) {
        const id = c.ids["campaign"]; if (typeof id !== "string") continue;
        const status = (await call<{ status?: string }>("GET", `/${id}`, { fields: "status" })).status, ad = typeof c.ids["ad"] === "string" ? (await call<{ effective_status?: string }>("GET", `/${c.ids["ad"]}`, { fields: "effective_status" })).effective_status : null, running = status === "ACTIVE";
        rows.push({ campaign: c.id, running, ...(ad === "DISAPPROVED" ? { stopped: "rejected" as const } : !running ? { stopped: "stopped_there" as const } : {}) });
        const days = (await call<{ data?: Record<string, unknown>[] }>("GET", `/${id}/insights`, { fields: "spend,impressions,inline_link_clicks,video_continuous_2_sec_watched_actions", time_increment: 1, time_range: JSON.stringify({ since: from, until: to }), limit: 100 })).data ?? [];
        for (const d of days) { const day = String(d["date_start"]); rows.push({ campaign: c.id, day, spent: n(d["spend"]), shown: n(d["impressions"]), watched: ((d["video_continuous_2_sec_watched_actions"] ?? []) as { value?: string }[]).reduce((k, x) => k + n(x.value), 0), opened: n(d["inline_link_clicks"]), final: settled(day, to) }); }
      }
      return { rows, credit: null };
    },
  };
}
