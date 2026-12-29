// Snapchat Marketing API (https://developers.snap.com/api/marketing-api/Ads-API, read 28 Dec 2026). The ad account must be in US
// dollars with the time zone Asia/Riyadh: budgets here are dollars and days are Riyadh days. HTTP 200 may still hold a failed item,
// so every item is checked. Changes are sent as a JSON patch: a PUT would reset every field that is left out.
import { BRAND } from "../brand.ts";
import { COUNTRY, need, PlatformError, settled, type AdPlatform, type Ids, type Reading } from "./platform.ts";

export type SnapEnv = { clientId: string; clientSecret: string; refresh: string; /** The one in the secrets, when the kept one is refused (the owner made a new connection). */ spare?: string; account: string; organization: string; profile: string; /** Without the Pixel the ad set aims at swipes. */ pixel: string | null; keepRefresh?: (token: string) => Promise<unknown> };
const API = "https://adsapi.snapchat.com/v1", micro = (usd: number) => Math.round(usd * 1_000_000), KIND = { campaigns: "campaign", adsquads: "adsquad", ads: "ad", media: "media", creatives: "creative" } as const;
type Kind = keyof typeof KIND; type Item = Record<string, unknown> & { id?: string };
const fail = (code: string, detail = "") => new PlatformError("snapchat", code, detail);

export function snapchat(e: SnapEnv, f: typeof fetch = fetch, now: () => number = Date.now): AdPlatform {
  let token: { value: string; until: number } | null = null;
  async function access(): Promise<string> {
    if (token && now() < token.until) return token.value;
    const res = await f("https://accounts.snapchat.com/login/oauth2/access_token", { method: "POST", signal: AbortSignal.timeout(20_000), headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "refresh_token", client_id: e.clientId, client_secret: e.clientSecret, refresh_token: e.refresh }).toString() }).catch(() => { throw fail("not_reached"); });
    const a = await res.json().catch(() => null) as { access_token?: string; expires_in?: number; refresh_token?: string } | null;
    if (!a?.access_token && res.status >= 400 && res.status < 500 && e.spare && e.spare !== e.refresh) { e.refresh = e.spare; return access(); }
    if (!res.ok || !a?.access_token) throw fail(res.status >= 500 ? "down" : "login_refused", String(res.status));
    if (a.refresh_token && a.refresh_token !== e.refresh) { await e.keepRefresh?.(a.refresh_token); e.refresh = a.refresh_token; }
    token = { value: a.access_token, until: now() + ((a.expires_in ?? 1800) - 120) * 1000 }; return token.value;
  }
  async function call(method: string, path: string, body?: unknown, type = "application/json"): Promise<Record<string, unknown>> {
    const raw = body instanceof FormData, bearer = await access();
    const res = await f(API + path, { method, signal: AbortSignal.timeout(raw ? 60_000 : 20_000), headers: { authorization: "Bearer " + bearer, ...(raw || body === undefined ? {} : { "content-type": type }) }, ...(body === undefined ? {} : { body: raw ? body as FormData : JSON.stringify(body) }) }).catch(() => { throw fail("not_reached"); });
    const a = await res.json().catch(() => null) as Record<string, unknown> | null;
    if (res.status === 401) { token = null; throw fail("login_refused", "401"); }
    if (!res.ok || !a || String(a["request_status"] ?? "SUCCESS").toUpperCase() === "ERROR") throw fail(res.status === 429 ? "slow_down" : res.status >= 500 ? "down" : "refused", `${res.status} ${String(a?.["debug_message"] ?? a?.["display_message"] ?? "")}`);
    return a;
  }
  /** The first item of an answer; an item the platform refused is an error even with HTTP 200. */
  const first = (a: Record<string, unknown>, kind: Kind): Item => {
    const row = (a[kind] as Record<string, unknown>[] | undefined)?.[0]; if (!row || String(row["sub_request_status"] ?? "SUCCESS").toUpperCase() !== "SUCCESS") throw fail("refused", String(row?.["sub_request_error_reason"] ?? "no item"));
    return row[KIND[kind]] as Item;
  };
  const add = async (path: string, kind: Kind, item: Item): Promise<string> => { const made = first(await call("POST", path, { [kind]: [item] }), kind); if (!made.id) throw fail("refused", "no id"); return made.id; };
  /** A first try may have been answered into the void: the same name is never made twice. */
  const find = async (path: string, kind: Kind, name: string): Promise<string | null> => {
    let next: string | null = `${path}?limit=100`;
    for (let i = 0; next && i < 20; i++) {
      const a = await call("GET", next), hit = ((a[kind] as Record<string, Item>[] | undefined) ?? []).map((r) => r[KIND[kind]]!).find((x) => x?.["name"] === name); if (hit?.id) return hit.id;
      const more = String((a["paging"] as { next_link?: string } | undefined)?.next_link ?? ""); next = more.startsWith(API) ? more.slice(API.length) : null;
    }
    return null;
  };
  const patch = async (path: string, kind: Kind, changes: [string, unknown][]) => void first(await call("PATCH", path, changes.map(([k, value]) => ({ op: "replace", path: k, value })), "application/json-patch+json"), kind);
  const acc = `/adaccounts/${e.account}`;

  return {
    channel: "snapchat",
    async create(p, keep) {
      const ids: Ids = { ...p.ids }, has = (k: string) => typeof ids[k] === "string", put = async (k: string, v: string) => { ids[k] = v; await keep({ [k]: v }); };
      if (!p.file_url) throw fail("no_file");
      if (!has("campaign")) await put("campaign", await find(`${acc}/campaigns`, "campaigns", p.name) ?? await add(`${acc}/campaigns`, "campaigns", { name: p.name, ad_account_id: e.account, status: "PAUSED", start_time: new Date(now()).toISOString(), ...(p.ends ? { end_time: p.ends + "T00:00:00.000+06:00" /* three hours before the credit's last midnight in Riyadh */ } : {}), buy_model: "AUCTION", objective_v2_properties: { objective_v2_type: "SALES" }, lifetime_spend_cap_micro: micro(p.cap_usd) }));
      const campaign = need(ids, "campaign", "snapchat");
      if (!has("set")) await put("set", await find(`/campaigns/${campaign}/adsquads`, "adsquads", p.name) ?? await add(`/campaigns/${campaign}/adsquads`, "adsquads", { campaign_id: campaign, name: p.name, type: "SNAP_ADS", status: "ACTIVE", billing_event: "IMPRESSION", optimization_goal: e.pixel ? "PIXEL_PURCHASE" : "SWIPES", ...(e.pixel ? { pixel_id: e.pixel } : {}),
        bid_strategy: "AUTO_BID", delivery_constraint: "DAILY_BUDGET", daily_budget_micro: micro(p.budget_usd), placement_v2: { config: "AUTOMATIC" }, targeting: { geos: [{ country_code: COUNTRY[p.store].toLowerCase() }], demographics: [{ min_age: "18" }], ...(p.audience ? { segments: [{ segment_id: [p.audience], operation: "INCLUDE" }] } : {}) }, start_time: new Date(now()).toISOString() }));
      if (!has("media")) await put("media", await add(`${acc}/media`, "media", { name: p.name, type: "VIDEO", ad_account_id: e.account }));
      const media = need(ids, "media", "snapchat");
      if (!ids["uploaded"]) {
        const file = await f(p.file_url, { signal: AbortSignal.timeout(60_000) }).catch(() => null); if (!file?.ok) throw fail("file_not_reached");
        const bytes = await file.arrayBuffer(); if (bytes.byteLength > 32 * 1024 * 1024) throw fail("file_over_32_mb");
        const form = new FormData(); form.append("file", new Blob([bytes], { type: "video/mp4" }), p.name + ".mp4"); await call("POST", `/media/${media}/upload`, form); ids["uploaded"] = true; await keep({ uploaded: true });
      }
      if (!has("creative")) {
        // Snapchat needs a minute or two to prepare a video: the next try goes on from here.
        if (first(await call("GET", `/media/${media}`), "media")["media_status"] !== "READY") throw fail("video_not_ready");
        await put("creative", await add(`${acc}/creatives`, "creatives", { ad_account_id: e.account, name: p.name, type: "WEB_VIEW", headline: p.hook.slice(0, 34), brand_name: BRAND.nameAr.slice(0, 32), call_to_action: "SHOP_NOW", top_snap_media_id: media, web_view_properties: { url: p.link }, profile_properties: { profile_id: e.profile } }));
      }
      if (!has("ad")) { const set = need(ids, "set", "snapchat"); await put("ad", await find(`/adsquads/${set}/ads`, "ads", p.name) ?? await add(`/adsquads/${set}/ads`, "ads", { ad_squad_id: set, creative_id: need(ids, "creative", "snapchat"), name: p.name, status: "ACTIVE", type: "REMOTE_WEBPAGE" })); }
    },
    // Only the campaign is switched; the set and the ad below it stay on, so one change stops everything.
    start: (ids) => patch(`${acc}/campaigns/${need(ids, "campaign", "snapchat")}`, "campaigns", [["/status", "ACTIVE"]]),
    pause: (ids) => patch(`${acc}/campaigns/${need(ids, "campaign", "snapchat")}`, "campaigns", [["/status", "PAUSED"]]),
    // The cap first: a budget never runs without the cap that belongs to it.
    async budget(ids, budget_usd, cap_usd) { const c = need(ids, "campaign", "snapchat"); await patch(`${acc}/campaigns/${c}`, "campaigns", [["/lifetime_spend_cap_micro", micro(cap_usd)]]); await patch(`/campaigns/${c}/adsquads/${need(ids, "set", "snapchat")}`, "adsquads", [["/daily_budget_micro", micro(budget_usd)]]); },
    async read(campaigns, from, to) {
      const rows: Reading[] = [], day = (iso: string) => new Date(Date.parse(iso) + 3 * 3_600_000).toISOString().slice(0, 10), end = new Date(Date.parse(to + "T00:00:00Z") + 86_400_000).toISOString().slice(0, 10);
      for (const c of campaigns) {
        const id = c.ids["campaign"]; if (typeof id !== "string") continue;
        const shown = first(await call("GET", `/campaigns/${id}`), "campaigns"), ad = typeof c.ids["ad"] === "string" ? first(await call("GET", `/ads/${c.ids["ad"]}`), "ads") : null, running = shown["status"] === "ACTIVE";
        rows.push({ campaign: c.id, running, ...(ad?.["review_status"] === "REJECTED" ? { stopped: "rejected" as const } : !running ? { stopped: "stopped_there" as const } : {}) });
        const a = await call("GET", `/campaigns/${id}/stats?${new URLSearchParams({ granularity: "DAY", start_time: from + "T00:00:00.000+03:00", end_time: end + "T00:00:00.000+03:00", fields: "spend,impressions,swipes,video_views_time_based" })}`);
        const series = ((a["timeseries_stats"] as { timeseries_stat?: { timeseries?: { start_time: string; stats: Record<string, number> }[] } }[] | undefined) ?? []).flatMap((s) => s.timeseries_stat?.timeseries ?? []);
        for (const s of series) { const d = day(s.start_time); rows.push({ campaign: c.id, day: d, spent: Math.round((s.stats["spend"] ?? 0) / 10_000) / 100, shown: s.stats["impressions"] ?? 0, watched: s.stats["video_views_time_based"] ?? 0, opened: s.stats["swipes"] ?? 0, final: settled(d, to) }); }
      }
      const funds = ((await call("GET", `/organizations/${e.organization}/fundingsources`))["fundingsources"] as { fundingsource?: Record<string, unknown> }[] | undefined ?? []).map((x) => x.fundingsource ?? {}).filter((x) => x["type"] === "COUPON");
      const live = funds.filter((x) => x["status"] === "ACTIVE");
      return { rows, credit: funds.length ? { left: live.reduce((n, x) => n + Number(x["available_credit_micro"] ?? 0), 0) / 1_000_000, active: live.length > 0 } : null };
    },
  };
}
