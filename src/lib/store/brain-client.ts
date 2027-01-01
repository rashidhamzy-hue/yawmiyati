/* eslint-disable @typescript-eslint/no-explicit-any -- brain JSON payloads are rendered defensively */
/** Owner-dashboard client for the Yawmiyati Brain (RPCs + the yawmiyati-brain edge function). */
import {BRAND,brandConnectorOrigin} from "../brand";
import { markets, type MarketCode } from "./markets";

export type BrainRun = {
  id: string; stage: string; status: "running" | "paused_budget" | "awaiting_review" | "done" | "failed" | "cancelled";
  progress: { ingested?: number; woo_total_products?: number | null; researched?: number; content_written?: number; target?: number; cost_microusd?: number; research_from_cache?: number; content_reused?: number };
  summary: { capability?: any; prefilter?: any; decision?: any; cost?: any; merchandising?: any }; error: string | null; created_at: string; finished_at: string | null;
};
export type BrainSettings = { autopilot_enabled: boolean; daily_budget_microusd: number; research_model: string; content_model: string; shortlist_size: number; selection_size: number; field_mapping: Record<string, unknown> };
export type BrainOverview = {
  settings: BrainSettings; spent_today_microusd: number; runs: BrainRun[]; latest_run_id: string | null;
  capability: any | null; cost: { total_microusd: number; web_searches: number; by_step: Record<string, number> } | null; counts: Record<string, number>;
};
export type BrainItem = {
  product_id: number; variation_id: number; title: string; family_key: string | null; offer_kind: string; category: string | null; stage: string;
  prefilter_score: number | null; score: number | null; economics: any; research: any | null; decision: any | null;
  content: any | null; merchandising: any | null; reasons: string[]; flags: string[]; cost_microusd: number;
  owner_decision: "approved" | "rejected" | null;
};

export type PublishResult = { published: number; updated: number; skipped: { product_id: number; variation_id: number; title: string; reason: string }[] };
export type PublicationStatus = {
  release_enabled: boolean; stock_max_age_hours: number; last_sync_at: string | null; listings: number; ready: number;
  hidden: Record<string, number>;
  sample: { listing_id: string; slug: string; title: string; price_minor: number; image: string | null; hidden_reason: string | null }[];
};
export type AiBudget = { month: string; limit_microusd: number; spent_microusd: number; brain_microusd: number; assistant_microusd: number; reserved_microusd: number; today_microusd: number; remaining_microusd: number; reached: boolean };
export type AiHealth = { checked_at: string; trigger: "deploy" | "schedule" | "owner"; ok: boolean; results: { name: string; ok: boolean; detail: string; cost_microusd: number; ms: number }[] };
export type OwnerBuild = { id: string; stage: string; status: BrainRun["status"]; progress: BrainRun["progress"] & { waiting?: { for: string; products: number; since: string }; prefiltered?: number; taager_catalog_products?: number };
  error: string | null; created_at: string; updated_at: string; finished_at: string | null; budget_stop: "day" | "month" | null; build: { target?: number; product_ids?: number[] } | null; waiting: number; /** Approved but not on the store from this build. */ approved_waiting?: number };
export type OrderSiteCheck = { checked_at: string; ok: boolean; missing: string[]; hidden: number; refused: boolean; detail: string | null;
  hooks: { ok?: boolean; active?: number; inactive?: number; paused_now?: number[]; detail?: string } };
/** What owner_home returns for one store. */
export type OwnerHome = {
  store: MarketCode; visible: boolean; checkout: boolean;
  sync: { last_sync_at: string | null; max_age_hours: number; hours_left: number | null; products: number };
  /** Since when the owner's pause of the catalogue work runs; null or absent when there is none. */
  catalogue_paused_since?: string | null;
  on_store: { products: number; visible: number };
  builds: OwnerBuild[]; budget: AiBudget; store_today_microusd: number; store_daily_cap_microusd: number | null; health: AiHealth | null;
  /** Session 7: how the storefront's own reads are doing (null until its migration is applied). */
  store_speed?: StoreSpeed | null;
  /** 7 Dec 2026: AI spend paused by the owner (paid buttons are locked while true). */
  ai_paused?: boolean;
  /** 7 Dec 2026: the last nightly check of the store's order site (WooCommerce SKUs and Taager order hook). */
  order_site?: OrderSiteCheck | null;
  /** Session 7: the owner's test orders of the last 7 days. */
  test_orders?: TestOrder[] | null;
};
export type StoreSpeed = { ok: boolean; /** A real share of the last three hours' reads failed. */ reads_bad?: boolean; failed_3h?: number; reads_3h?: number; visible?: boolean; serving: "prepared" | "held" | "live"; products: number; build_ms: number | null; age_seconds: number | null; last_error: string | null; last_error_at: string | null; last_good_served_24h: number; failed_24h: number };
export type TestOrder = { order_number: string; created_at: string; deleted_at: string; would_do: "allow" | "hold" | "refuse"; would_reasons: string[]; total_minor: number; total_usd: number; products: { quantity: number; title: string }[] | null };
/** Plain-English reasons for the owner: why an approved product was not published, or why a published one is hidden. */
/** A price change (or a pause) the brain proposes after a Taager sync or new shop prices. Money in minor units; per_usd for dollar display. */
export type RepriceProposal = { id: string; listing_id: string; title: string | null; slug: string | null; action: "change" | "pause"; old_price_minor: number; new_price_minor: number | null;
  reason: string; created_at: string; hidden_now: boolean; profit_now_minor: number | null; profit_new_minor: number | null; per_usd: number; pricing: Record<string, unknown> };
/** Orders waiting for the owner and numbers under the blacklist rule. `customer` is a short code of the phone's one-way hash: never the number. */
export type AssistantStatus = { enabled: boolean; daily_budget_usd: number; daily_request_cap: number; minute_request_cap: number; model: string | null;
  days: { day: string; calls: number; discarded: number; cost_usd: number; input_tokens: number; output_tokens: number }[] };
export type OrderQuality = { queue: { id: string; order_ref: string; reasons: string[]; summary: Record<string, unknown>; created_at: string; customer: string; undelivered_90d: number }[];
  blacklist: { customer: string; key: string; undelivered_90d: number; last_at: string; delivered_all_time: number; standing?: { standing: string; reason?: string; until?: string } }[]; rule: { window_days: number; refuse_at: number } };
/** What brain_order_report returns: every product with an order in the window, as Taager reports each step. */
export type OrderReport = { days: number; orders: number; unknown_status: string[]; last_read: string | null; last_error: string | null;
  products: { sku: string; title: string; orders: number; confirmed: number; shipped: number; delivered: number; returned: number; refused: number; not_confirmed: number; profit_per_delivered_usd: number | null }[] };
/** One line of brain_order_status_report: counts per step, the rates between them (0-1, null when nothing to divide by) and money in USD. */
export type OrderStatusCounts = { placed: number; confirmed: number; shipped: number; delivered: number; refused: number; cancelled: number; no_answer: number; returned: number; open: number;
  confirmation_rate: number | null; delivery_rate: number | null; refusal_rate: number | null; return_rate: number | null;
  delivered_revenue_usd: number | null; delivered_profit_usd: number | null; delivered_without_cost: number; refused_cost_usd: number | null };
export const ORDER_STATUSES = ["placed", "confirmed", "shipped", "delivered", "refused", "returned", "unreachable", "cancelled"] as const;
export type OrderStatusName = typeof ORDER_STATUSES[number];
/** What brain_order_status_report returns (owner only: it holds profit). */
export type OrderStatusReport = { store: string; days: number; min_orders: number; refused_parcel_cost_usd: number | null; totals: OrderStatusCounts;
  products: (OrderStatusCounts & { sku: string; title: string; enough: boolean })[];
  status_names: { raw_status: string; orders: number; status: OrderStatusName | null; guess: string | null; basis: string | null; note: string | null }[];
  conflicts: { order: string; stands: string; reported: string; raw_status: string; at: string }[];
  last_read: string | null; last_error: string | null };
/** What brain_brief returns: the latest morning brief and everything waiting for a decision. */
export type DailyBrief = { day: string | null; brief: any | null; created_at: string | null; days: string[];
  proposals: { id: string; kind: "add_product" | "retire_product"; ref: string; title: string; why: string; data: Record<string, any>; status: string; day: string }[];
  price_changes_waiting: number; offers_waiting: number; paused: { listing_id: string; title: string; reason: string; by: string; at: string }[]; autopilot_enabled: boolean; daily_loop_enabled: boolean };
export const PUBLISH_REASONS: Record<string, string> = {
  paused: "paused (by the brain for refusals, or by you); resume it in the morning brief",
  margin_below_floor: "earns under the floor per delivered order (Saudi $5, elsewhere $2) at Taager's current cost (paused automatically)",
  under_supplier_minimum: "priced under Taager's new minimum; a new price is worked out after the sync", over_supplier_maximum: "priced over Taager's new maximum; a new price is worked out after the sync",
  margin_below_share: "keeps under 12.5% of its price at Taager's current cost", bundle_contents_changed: "Taager changed what the bundle holds; the page must be corrected first",
  not_in_taager_catalogue: "not in the latest Taager sync", missing_from_catalogue: "gone from the Taager sync",
  no_price: "the brain could not price it", no_page_content: "no Arabic page written", page_content_needs_fix: "the Arabic page has wording to fix",
  no_supplier_cost: "Taager shows no cost", below_supplier_cost: "our price is at or under Taager's cost (would be a loss)",
  build_before_current_rules: "from a build older than the current language and money rules (29 Nov); not published",
  newer_page_on_store: "already on the store from a newer page; the older page is not used",
  no_pictures: "no usable pictures", picture_not_approved: "its first picture was never approved", out_of_stock: "out of stock at Taager", stale_sync: "missing from the last Taager syncs", recalled: "recalled by you", set_part_unknown: "a set with a part Taager's last full file does not hold", few_left_old_sync: "nearly out, and the Taager sync is late", stock_closed: "sold out for now (stock control)", price_to_confirm: "Taager's price jumped: waiting for your yes on Home", unpublished: "taken off the store by you", price_mismatch: "price changed outside the brain",
  in_family: "a Taager pack of a product on the store: shown on that product's card as \"N for X\", not as its own product",
};

export type StoreCheck = {
  store: string; checked_at: string; products_on_store: number; visible: number; counts: Record<string, number>;
  sections: { category: string; visible: number; thin: boolean }[];
  products: { listing_id: string; slug: string; title: string; sku: string; problems: string[]; price_usd: number | null; profit_usd: number | null; margin_pct: number | null }[];
};
/** The store check's rules in plain words (owner page and morning brief). */
export const STORE_CHECK_RULES: Record<string, string> = {
  weak_main_picture: "no photo shows the whole product sharply: needs a better first picture",
  set_not_described: "a set whose pieces are not all named in Arabic, each with one line saying what it is",
  shopper_review: "the daily AI shopper review found a problem on the page (unclear piece, translation, photo, claim or offer)",
  supplier_code_on_page: "the page shows the supplier's product code",
  under_taager_minimum: "priced under Taager's minimum selling price",
  margin_above_band: "profit above the margin band: the price may be too high to sell",
  margin_below_band: "profit under the margin band or the floor (Saudi $5, elsewhere $2)",
  no_quantity_deal: "a shopper would buy several (beauty, grooming, home, cleaning, organizing, up to $60) and Taager sells 2+ cheaper, but no quantity deal is on",
  no_category: "not in any store section",
  duplicate_on_store: "the same product is on the store twice (a Taager pack of it that cannot fold into its card, or the same SKU listed twice)",
  same_product_twice: "another product on the store has the same Taager name (the same product under another Taager SKU): keep one card",
  set_dearer_than_its_pieces: "a set that costs as much as or more than buying its pieces, which are all on the store",
  // The daily price audit (functions/_shared/brain/price-audit.ts).
  price_margin_below_band: "price audit: margin under 15%", price_margin_above_band: "price audit: margin above 50% with no approved reason",
  price_profit_under_floor: "price audit: earns under the floor per delivered order (Saudi: $5)",
  price_dearer_than_cheapest: "price audit: dearer at the door than the cheapest exact seller, and a lower allowed price exists",
  price_rule_wants_another_price: "price audit: the pricing rule now gives a different price (a re-price is due)",
  price_under_taager_minimum: "price audit: under Taager's minimum", price_above_taager_maximum: "price audit: above Taager's maximum",
  price_delivery_flag_mismatch: "price audit: priced with delivery inside, but the shopper is charged delivery (or the reverse)",
  price_deal_not_cheaper: "price audit: a multi-piece deal that does not beat singles and smaller deals",
  price_deal_under_taager_price: "price audit: a multi-piece deal under Taager's price for that many pieces",
  price_deal_earns_less_than_single: "price audit: a multi-piece deal that earns less than one single sale",
  price_offer_problem: "price audit: a live offer the database itself now refuses",
  price_was_price_not_real: "price audit: a crossed-out price the product was not really sold at",
  price_under_free_delivery: "price audit: just under the free-delivery amount, although another price is allowed", price_no_supplier_cost: "price audit: Taager states no cost",
  // Supplier data that cannot be right (supplier_data_issues).
  supplier_minimum_under_cost: "Taager's minimum price is under its own cost", 
  supplier_tier_dearer_than_singles: "Taager's price for several pieces costs more per piece than singles (deals count the dearer figure)",
  supplier_cost_far_from_similar: "Taager's cost is far above similar products (supplier data likely wrong)",
  hidden_under_supplier_minimum: "hidden: under Taager's new minimum price", hidden_over_supplier_maximum: "hidden: over Taager's new maximum price",
  hidden_margin_below_share: "hidden: keeps under 12.5% of its price", hidden_bundle_contents_changed: "hidden: Taager changed what the bundle holds; correct the page, then confirm it",
  hidden_picture_not_approved: "hidden: its first picture was never approved", hidden_out_of_stock: "hidden: out of stock at Taager", hidden_missing_from_catalogue: "hidden: Taager no longer lists it (retire it)",
  hidden_stale_sync: "hidden: missing from the last Taager syncs", hidden_recalled: "hidden: recalled by you", hidden_set_part_unknown: "hidden: a set with a part Taager's last full file does not hold", hidden_few_left_old_sync: "hidden: nearly out, and the Taager sync is late", hidden_stock_closed: "hidden: sold out for now (stock control)", hidden_price_to_confirm: "hidden: Taager's price jumped, waiting for your yes on Home", hidden_paused: "hidden: paused", hidden_price_mismatch: "hidden: price changed outside the brain",
  hidden_no_supplier_cost: "hidden: Taager shows no cost", hidden_below_supplier_cost: "hidden: price at or under Taager's cost", hidden_margin_below_floor: "hidden: earns under the floor (Saudi $5, elsewhere $3)",
};
/** Findings that clear by themselves (nothing to do). Same list as the daily loop (supabase/functions/_shared/learn/daily.ts SELF_HEALING). */
export const STORE_CHECK_SELF_HEALING: ReadonlySet<string> = new Set(["hidden_out_of_stock"]);
export const SECTION_NAMES: Record<string, string> = { kids: "Mother & kids", home: "Home", kitchen: "Kitchen & coffee", beauty: "Beauty", wellness: "Comfort & relaxation", organize: "Smart organising", cleaning: "Cleaning & laundry", appliances: "Home appliances", grooming: "Men's grooming", tools: "Home tools", car: "Car accessories" };

export type TaagerPickList = { ids: number[]; total: number; missing: number; site_read: boolean; site_skus?: number; on_site?: number[]; error?: string };
export type WooStatus = { connected: boolean; site_url: string; connected_at?: string; permissions?: string };
/** WooCommerce's standard app-authorisation address (the same screen Taager uses). */
export function wooAuthorizeUrl(site: string, token: string, returnUrl: string, callbackUrl: string) {
  const u = new URL("/wc-auth/v1/authorize", site);
  if (u.protocol !== "https:" || !brandConnectorOrigin(new URL(site).origin)) throw Error("Invalid connector site");
  u.search = new URLSearchParams({ app_name: BRAND.nameLatin, scope: "read_write", user_id: token, return_url: returnUrl, callback_url: callbackUrl }).toString();
  return u.toString();
}
/** Too few pieces for a waiting order: of `asked` pieces of one product only `can` fit now. */
/** Why a waiting order was not sent yet: its Taager figures are old, Taager's price rose since, or too few pieces are left. */
export type OrderAsk = { order_ref: string; status: string; short?: OrderShort; old?: { hours: number; products: number; minutes: number }; price?: { loses: boolean; usd: number; title: string } };
export type OrderShort = { slug: string; title: string; can: number; asked: number };
export function brainClient(origin: string, publicKey: string, token: string, request: typeof fetch = fetch) {
  const base = new URL(origin);
  if (base.protocol !== "https:" || base.pathname !== "/" || !publicKey || !token) throw Error("Brain configuration unavailable");
  const headers = { apikey: publicKey, authorization: "Bearer " + token, "content-type": "application/json" };
  const assertMarket = (m: MarketCode) => { if (!Object.hasOwn(markets, m)) throw Error("Invalid market"); };
  async function rpc<T>(fn: string, body: Record<string, unknown>): Promise<T> {
    const res = await request(new URL("/rest/v1/rpc/" + fn, base), { method: "POST", headers, body: JSON.stringify(body), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw Error(res.status === 401 || res.status === 403 ? "Access denied" : "Brain request failed");
    return res.json() as Promise<T>;
  }
  async function action<T>(market: MarketCode, act: string, extra: Record<string, unknown> = {}): Promise<T> {
    assertMarket(market);
    const res = await request(new URL("/functions/v1/yawmiyati-brain", base), { method: "POST", headers, body: JSON.stringify({ store: market, action: act, ...extra }), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(170000) });
    const data = await res.json().catch(() => ({ error: "Invalid brain response" }));
    if (!res.ok) throw Error(typeof data?.error === "string" ? data.error : "Brain request failed");
    return data as T;
  }
  async function daily<T>(market: MarketCode, act = "run", extra: Record<string, unknown> = {}): Promise<T> {
    assertMarket(market);
    const res = await request(new URL("/functions/v1/yawmiyati-daily", base), { method: "POST", headers, body: JSON.stringify({ store: market, action: act, ...extra }), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(170000) });
    const data = await res.json().catch(() => ({ error: "Invalid brain response" }));
    if (!res.ok) throw Error(typeof data?.error === "string" ? data.error : "Brain request failed");
    return data as T;
  }
  return {
    overview: (m: MarketCode) => { assertMarket(m); return rpc<BrainOverview>("brain_dashboard", { p_store: m }); },
    /** Taager product ids of everything on the store (for the "Taager add" pick list). */
    storeTaagerIds: (m: MarketCode) => { assertMarket(m); return rpc<number[] | null>("owner_store_taager_ids", { p_store: m }).then((x) => x ?? []); },
    /** The market's hidden WooCommerce site: linked to our backend or not. */
    wooStatus: (m: MarketCode) => { assertMarket(m); return rpc<WooStatus>("woo_connection_status", { p_store: m }); },
    /** One-time link (30 minutes) to WooCommerce's own approval screen; the key goes straight to our server. */
    wooConnectUrl: async (m: MarketCode, returnTo: string) => {
      assertMarket(m);
      const s = await rpc<{ token: string; site_url: string }>("woo_connect_start", { p_store: m });
      return wooAuthorizeUrl(s.site_url, s.token, returnTo, new URL("/functions/v1/yawmiyati-woo-connect?store=" + m, base).toString());
    },
    items: (m: MarketCode, run: string, stage: string | null, offset = 0) => { assertMarket(m); return rpc<BrainItem[] | null>("brain_analysis_page", { p_store: m, p_run: run, p_stage: stage, p_offset: offset }).then((x) => x ?? []); },
    decide: (m: MarketCode, run: string, decision: "approved" | "rejected", items: { product_id: number; variation_id: number }[] | null) => { assertMarket(m); return rpc<number>("brain_decide", { p_store: m, p_run: run, p_decision: decision, p_items: items }); },
    updateSettings: (m: MarketCode, patch: Partial<Pick<BrainSettings, "daily_budget_microusd" | "shortlist_size" | "selection_size">>) => { assertMarket(m); return rpc<BrainSettings>("brain_update_settings", { p_store: m, p_patch: patch }); },
    publish: (m: MarketCode, run: string) => { assertMarket(m); return rpc<PublishResult>("brain_publish_approved", { p_store: m, p_run: run }); },
    unpublish: (m: MarketCode, listings: string[] | null) => { assertMarket(m); return rpc<number>("brain_unpublish", { p_store: m, p_listings: listings }); },
    publicationStatus: (m: MarketCode) => { assertMarket(m); return rpc<PublicationStatus>("brain_publication_status", { p_store: m }); },
    repriceList: (m: MarketCode) => { assertMarket(m); return rpc<RepriceProposal[] | null>("brain_reprice_list", { p_store: m }); },
    repriceDecide: (m: MarketCode, ids: string[] | null, decision: "approved" | "rejected") => { assertMarket(m); return rpc<{ decided: number; skipped_unsafe: number }>("brain_reprice_decide", { p_store: m, p_ids: ids, p_decision: decision }); },
    setRelease: (m: MarketCode, enabled: boolean) => { assertMarket(m); return rpc<boolean>("brain_set_release", { p_store: m, p_enabled: enabled }); },
    /** "Taager add all" pick list: only the products not yet on the order site (the full list when the site cannot be read). */
    pickList: (m: MarketCode) => action<TaagerPickList>(m, "pick_list"),
    testWoo: (m: MarketCode) => action<{ ok: boolean; error?: string; products_total?: number | null; currency?: string | null; expected_currency?: string }>(m, "test_woo"),
    testAi: (m: MarketCode) => action<{ ok: boolean; error?: string; cost_microusd?: number }>(m, "test_ai"),
    start: (m: MarketCode) => action<{ run: BrainRun; note?: string }>(m, "start"),
    /** Build store: pick, research, price and write `count` products (1-200) in one resumable run. */
    buildStore: (m: MarketCode, count: number) => { if (!Number.isInteger(count) || count < 1 || count > 200) throw Error("Choose 1 to 200 products"); return action<{ run: BrainRun; note?: string }>(m, "build_store", { count }); },
    /** Build only the given Taager products (the day's approved additions): research, price, page, then the owner's review. */
    buildProducts: (m: MarketCode, productIds: number[]) => { const ids = productIds.filter((x) => Number.isSafeInteger(x) && x > 0).slice(0, 50); if (!ids.length) throw Error("No products to build"); return action<{ run: BrainRun; note?: string }>(m, "build_store", { count: ids.length, product_ids: ids }); },
    assistantStatus: (m: MarketCode) => { assertMarket(m); return rpc<AssistantStatus>("assistant_owner_status", { p_store: m }); },
    assistantSet: (m: MarketCode, enabled: boolean, dailyBudgetUsd: number) => { assertMarket(m); if (!Number.isFinite(dailyBudgetUsd) || dailyBudgetUsd < 0 || dailyBudgetUsd > 20) throw Error("The daily cap must be between $0 and $20");
      if (enabled && dailyBudgetUsd <= 0) throw Error("Set a daily cap above $0 before switching the assistant on"); return rpc<AssistantStatus>("assistant_owner_set", { p_store: m, p_enabled: enabled, p_daily_budget_usd: Math.round(dailyBudgetUsd * 100) / 100 }); },
    orderQuality: (m: MarketCode) => { assertMarket(m); return rpc<OrderQuality>("brain_order_quality", { p_store: m }); },
    orderReport: (m: MarketCode, days = 30) => { assertMarket(m); return rpc<OrderReport>("brain_order_report", { p_store: m, p_days: days }); },
    orderStatusReport: (m: MarketCode, days = 30, minOrders = 5) => { assertMarket(m); return rpc<OrderStatusReport>("brain_order_status_report", { p_store: m, p_days: days, p_min_orders: minOrders }); },
    /** Correct one order's status by hand. `order` is our order number, the order site's number or its id; a reason is required. */
    orderStatusCorrect: (m: MarketCode, order: string, status: OrderStatusName, reason: string) => { assertMarket(m); if (!order.trim()) throw Error("Enter the order number");
      if (reason.trim().length < 5) throw Error("Say why, in a few words"); return rpc<{ order: string; from: string; status: string; changed: boolean }>("brain_order_status_correct", { p_store: m, p_order: order.trim(), p_status: status, p_reason: reason.trim() }); },
    /** Say what a status name of the order site means (after the G1 test order). */
    orderStatusMapSet: (raw: string, status: OrderStatusName, note: string | null = null) => rpc<{ raw_status: string; status: string; orders_changed: number }>("brain_order_status_map_set", { p_raw_status: raw, p_status: status, p_note: note }),
    customerUnblock: (m: MarketCode, key: string, note: string | null = null) => { assertMarket(m); if (!/^[0-9a-f]{64}$/.test(key)) throw Error("Invalid customer"); return rpc<boolean>("brain_customer_unblock", { p_store: m, p_phone_hash: key, p_note: note }); },
    orderQueueDecide: (m: MarketCode, id: string, decision: "released" | "released_old" | "cancelled", anyway = false) => { assertMarket(m); return rpc<OrderAsk>("brain_order_queue_decide", { p_store: m, p_id: id, p_decision: decision, ...(anyway ? { p_anyway: true } : {}) }); },
    brief: (m: MarketCode, day: string | null = null) => { assertMarket(m); return rpc<DailyBrief>("brain_brief", { p_store: m, p_day: day }); },
    /** The store check: every product on the store against the rules (pictures, sets, margin band, quantity deals, sections). */
    storeCheck: (m: MarketCode) => { assertMarket(m); return rpc<StoreCheck>("store_check", { p_store: m }); },
    dailyDecide: (m: MarketCode, ids: string[] | null, decision: "approved" | "rejected") => { assertMarket(m); return rpc<{ decided: number; retired: number; add_product_ids: number[] }>("brain_daily_decide", { p_store: m, p_ids: ids, p_decision: decision }); },
    setPaused: (m: MarketCode, listing: string, paused: boolean, reason: string | null = null) => { assertMarket(m); return rpc<boolean>("brain_set_paused", { p_store: m, p_listing: listing, p_paused: paused, p_reason: reason }); },
    setDailyLoop: (m: MarketCode, enabled: boolean) => { assertMarket(m); return rpc<boolean>("brain_set_daily_loop", { p_store: m, p_enabled: enabled }); },
    /** The one autopilot switch (owner only). On: the daily loop approves safe price changes, proposed retirements and safe offers by itself. */
    setAutopilot: (m: MarketCode, on: boolean) => { assertMarket(m); return rpc<boolean>("brain_set_autopilot", { p_store: m, p_on: on }); },
    autopilotLog: (m: MarketCode, days = 7) => { assertMarket(m); return rpc<{ day: string; kind: string; ref: string; title: string; detail: Record<string, unknown>; at: string }[]>("brain_autopilot_log_list", { p_store: m, p_days: days }); },
    runDailyNow: (m: MarketCode) => { assertMarket(m); return daily<{ day: string; proposals: number; steps: Record<string, string>; headline: string }>(m); },
    /** The owner page's three steps in one call (sync age, what waits, builds, AI budget, AI health). */
    home: (m: MarketCode) => { assertMarket(m); return rpc<OwnerHome>("owner_home", { p_store: m }); },
    /** Approving a product publishes it: one decision. Items the publish checks leave out come back with their reason. */
    approvePublish: (m: MarketCode, run: string, items: { product_id: number; variation_id: number }[] | null) => { assertMarket(m); return rpc<PublishResult & { approved: number }>("brain_approve_publish", { p_store: m, p_run: run, p_items: items }); },
    /** One hard monthly AI budget for all five stores together, in US dollars. */
    setMonthlyBudget: (usdAmount: number) => { if (!Number.isFinite(usdAmount) || usdAmount < 0 || usdAmount > 1000) throw Error("The monthly AI budget must be between $0 and $1,000"); return rpc<AiBudget>("brain_set_monthly_budget", { p_usd: Math.round(usdAmount * 100) / 100 }); },
    /** Live smoke test: one cheap real AI call per kind of answer (a few cents at most). */
    smoke: (m: MarketCode) => daily<{ ok: boolean; skipped?: string; error?: string; checks?: AiHealth["results"]; cost_microusd?: number }>(m, "smoke"),
    /** Free: read a build's pages again with today's checker, so a flag that no longer applies stops blocking them. */
    recheck: (m: MarketCode, run: string) => action<{ checked: number; cleared: number; still_flagged: number }>(m, "recheck", { run_id: run }),
    step: (m: MarketCode, run: string) => action<{ run: BrainRun; spent_today_microusd: number }>(m, "step", { run_id: run }),
    resume: (m: MarketCode, run: string) => action<{ run: BrainRun | null }>(m, "resume", { run_id: run }),
    cancel: (m: MarketCode, run: string) => action<{ run: BrainRun | null }>(m, "cancel", { run_id: run }),
  };
}

export const BRAIN_STAGES = [
  ["ingest", "Read Taager catalogue"], ["audit", "Capability audit"], ["prefilter", "Shortlist"], ["research", "Market research"],
  ["decide", "Price & pick"], ["content", "Write pages"], ["merchandise", "Merchandise"], ["review", "Your review"],
] as const;

export const usd = (micro: number | null | undefined) => "$" + ((micro ?? 0) / 1e6).toFixed((micro ?? 0) < 100000 ? 3 : 2);
export function money(minor: number | null | undefined, market: MarketCode) {
  if (minor === null || minor === undefined) return "—";
  const d = markets[market].minorDigits;
  const v = minor / 10 ** d;
  return v.toLocaleString("en-US", { maximumFractionDigits: d === 3 && markets[market].currency === "IQD" ? 0 : 2 }) + " " + markets[market].currency;
}
