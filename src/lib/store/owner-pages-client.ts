// What the owner's pages Today, Analytics and Products ask the server for (docs/handoff/ADMIN-PAGES-2026-12-27.md), with the
// signed-in owner's own token. Until the database update of 29 December 2026 some of these do not exist yet: that is the
// answer "not_ready", never a failure. Types only are taken from the server's files, so no price rule reaches the browser.
import type { SyncPlan, SyncRhythm } from "./taager-import";
import type { RecallPerson } from "../../../supabase/functions/_shared/order/send-due";
import type { Gate } from "../../../supabase/functions/_shared/watch/gate-words";
import type { Analytics } from "../../../supabase/functions/_shared/owner/analytics";
import type { ProductDetails, ProductPage, ProductQuery } from "../../../supabase/functions/_shared/owner/products";
import type { SyncCheck } from "../../../supabase/functions/_shared/owner/in-sync";
import type { CaseCard } from "../../../supabase/functions/_shared/channel/cases";
import type { SourceReport } from "../../../supabase/functions/_shared/owner/sources";
import type { Unfilled } from "../../../supabase/functions/_shared/channel/stock-words";
import type { MarketCode } from "./markets";

export type { Analytics, AdRow, CampaignRow, ChannelRow, Metric, ProductLine, Verdict } from "../../../supabase/functions/_shared/owner/analytics";
export type { ProductDetails, ProductPage, ProductQuery, ProductRow, Sort, View } from "../../../supabase/functions/_shared/owner/products";

export type { SourceReport, SourceRow, Cell as SourceCell } from "../../../supabase/functions/_shared/owner/sources";
export type TrackingKey = "tiktok" | "feed_snapchat" | "feed_tiktok" | "feed_google" | "order_source" | "reconcile" | "source_report" | "sales_back";
export type TrackingSettings = Record<TrackingKey, boolean>;
export type ReconcilePlatform = "snapchat" | "meta" | "tiktok";
export type ReconcileRow = { platform: ReconcilePlatform; day: string; orders: number; /** Orders whose customer accepted: only those are sent to a platform. */ expected: number; received: number | null; via: "read" | "typed"; why_empty: string | null; gap: boolean };
export type Reconcile = { on: boolean; sources_on: boolean; rows: ReconcileRow[] };

export const NOT_READY = "Available after the next update";
export class OwnerPageError extends Error { constructor(readonly kind: "not_ready" | "signed_out" | "failed", detail: string) { super(detail); } }
/** Stock control of one store (docs/handoff/STOCK-CONTROL.md). `taken`: the moment Taager takes an order's pieces off its count. */
export type StockProduct = { slug: string; title: string; step: "low" | "closed" | null; today: number | null; fast: boolean; pieces_left: number | null; locked: number | null };
export type StockStore = { store: MarketCode; on: boolean; note: boolean; taken: "placed" | "confirmed" | "shipped"; proven: boolean; read_at: string | null; closed: number; low: number; products: StockProduct[]; unfilled: Unfilled[] };
export const isNotReady = (e: unknown): boolean => e instanceof OwnerPageError && e.kind === "not_ready";

/** docs/handoff/WATCH.md: `how` none = the service gives no figure. */
export type ProblemsNow = { open: string[]; problems: { kind: string; store: string | null; detail: Record<string, unknown>; since: string }[]; usage: { item: string; used: number | null; free_limit: number; unit: string; period: string; how: "read" | "estimate" | "none"; at: string | null; note: string | null }[];
  looks: { kind: string; store: string; at: string; ok: boolean; why: string | null }[] };
export type StoreChoice = MarketCode | "all";
export type AnalyticsAnswer = Analytics & { saved_at: string };
export type ProductsAnswer = ProductPage & { last_full_sync: string | null; never_synced: MarketCode[] };
export type MissingProducts = { store: MarketCode; full_sync_at: string | null; to_add: number; gone: number; gone_ids: number[] };
export type AlertStatus = { enabled: boolean; email: string | null; unsent: number };
export type ChannelLine = { at: string; you: boolean; via: "telegram" | "admin" | "rule"; store: MarketCode | null; what: string; subject: string | null };
export type ChannelStatus = { linked: boolean; name: string | null; bot: string | null; linked_at: string | null; form: boolean; questions: boolean; email: boolean; waiting: number; messages: number; log: ChannelLine[] };
export type ChannelSwitch = "form" | "questions" | "email";
export type ChannelCode = { code: string; until: string; bot: string; link: string };
export type OrderSafety = { decide_unanswered: boolean; remind_hours: number; decide_hours: number; robot_orders: boolean; robot_messages: boolean; robot_site_key: string | null; safe_copy?: boolean; safe_copies?: number; judge_orders: number; refused_share: number; false_share: number;
  rules: { key: string; what: string; value: number; low: number; high: number }[]; week: { orders: number; held: number; refused: number; robot_ok: number; robot_failed: number; robot_missing: number; robot_down: number } };
export type RefusalRow = { kind: "store" | "product" | "city" | "campaign" | "ad"; key: string; title: string; placed: number; confirmed: number; delivered: number; refused: number; returned: number; no_answer: number; cancelled: number; false_orders: number;
  /** Null until enough orders are finished: no share is shown before that. */
  refused_share: number | null; false_share: number | null; stopped: boolean };
export type Refusals = { store: MarketCode; days: number; judge_orders: number; refused_limit: number; false_limit: number; rows: RefusalRow[] };
export type AdSpend = { channel: string; campaign: string; ad: string; day_from: string; day_to: string; amount_usd: number };

/** One line of the one list of dates (docs/handoff/CALENDAR.md). */
export type CalendarRow = { key: string; name: string; starts: string; ends: string; expected: boolean };
export type DollarRate = { store: MarketCode; per_usd: number; as_of: string; /** Since 30 Dec 2026: "payout" is the rate of a real Taager payout. */ kind?: "public" | "payout"; source?: string | null; second_source?: string | null; second_per_usd?: number | null; /** A public rate read more than 14 days ago. */ old?: boolean; /** The rate that sets the prices; it never changes here. */ price_per_usd: number };
export type AdLevel = { store: MarketCode; shown: number; level_usd: number; under: number; under_at_price_rate: number; ready: number };
export type AdsChannel = "snapchat" | "meta" | "tiktok"; export type AdsMode = "off" | "creatify" | "api" | "clicks"; export type PostNetwork = "instagram" | "facebook" | "snapchat" | "tiktok";
export type AdsSettings = { live: boolean; winner: boolean; posting: boolean; calendar_from: string | null; telegram: boolean | null;
  platforms: { channel: AdsChannel; mode: AdsMode; money: "credit" | "own"; credit_usd: number | null; credit_ends: string | null; credit_left: number | null; credit_over: boolean; read_at: string | null; failure: string | null; visitors: string | null }[];
  limits: Record<AdsChannel | "total", { day: number | null; month: number | null }>; used: Partial<Record<AdsChannel | "total", { day: number; month: number }>> | null;
  networks: Record<PostNetwork, "off" | "hand" | "api">; gates: { store: MarketCode; state: "checking" | "open" | "stopped"; day: number; needed: number; right: number }[] };
export type AdProductRow = { store_code: MarketCode; slug: string; title: string; videos: number; spent: number; orders: number; confirmed: number; delivered: number; refused: number; after_usd: number; running: boolean };
export type AdVideoRow = { store_code: MarketCode; slug: string | null; title: string; video: string; hook: string; version: "ad" | "reel"; places: string; state: "running" | "stopped" | "untrue" | "ready" | "draft" | "retired"; why: string | null; spent: number; orders: number; confirmed: number; delivered: number; refused: number; after_usd: number; views: number | null; lesson: string | null };
/** Cases, today's orders and money (docs/handoff/SUPPORT-2026-12-28.md). Money is the owner's profit, in dollars. */
export type DeskStore = { store: MarketCode; ordering: boolean; orders_today: number; on_way_orders: number; on_way_usd: number; earned_usd: number; received_usd: number; received_30_usd: number; expected_usd: number; last_payout: string | null; no_cost: number; refunds_open: number; refunds_open_usd: number; last_sync: string | null };
export type DeskCase = CaseCard & { buttons: { key: string; label: string; ask?: string }[]; messages: { text: string; contact: string; at: string }[]; log: { at: string; via: string; what: string }[] };
/** The e-mails of one case, opened by our function (docs/handoff/EMAIL-CASES.md). */
export type CaseMails = { sending: boolean; mails: { id: string; at: string; failed: boolean; attachments: number; can_reply: boolean; emptied: boolean; from: string | null; name: string | null; subject: string | null; text: string | null; cut: boolean; hidden: boolean }[]; replies: { id: string; rev: number; state: string; at: string; text: string | null }[] };
export type MailSettings = { receive: boolean; sending: boolean; paid: boolean; limit: number; answers: number; week: Record<string, number>; ready: boolean };
export type Desk = { stores: DeskStore[]; cases_open: number; cases_late: number; cases: DeskCase[] };
export type DeskMore = { returns: { store: MarketCode; title: string; reason: string; cases: number; open: number; refunded_usd: number | null }[]; nearly_out: { store: MarketCode; title: string; taager_id: number; pieces: number | null }[] };
/** An order the order site has not confirmed (docs/handoff/ORDER-NEVER-LOST.md): nothing about a person; the names are asked for on their own. */
export type NotSentOrder = { store: MarketCode; order: string; at: string; ends_at: string; next_at: string; tries: number; why: string | null; usd: number | null; items: { title: string; quantity: number }[] | null; stopping: boolean };
/** A Taager file that was stopped, and a product whose price jumped (HELD-FILES.md). */
export type HeldFile = { store: MarketCode; batch: string; at: string; ends_at: string; words: string[] };
export type HeldPrice = { store: MarketCode; sku: string; title: string; since: string; was_minor: number | null; now_minor: number | null };
export type NotSentPerson = { store: MarketCode; order: string; name: string | null; phone: string | null };
export type NotSentResult = "sent" | "failed" | "stopped" | "skipped" | "gone";
export type AdTables = { videos: AdVideoRow[]; products: AdProductRow[] };

export function ownerPagesClient(origin: string, publicKey: string, token: string, request: typeof fetch = fetch) {
  const base = new URL(origin), headers = { apikey: publicKey, authorization: "Bearer " + token, "content-type": "application/json" };
  const send = (path: string, body: unknown, ms: number) => request(new URL(path, base), { method: "POST", headers, body: JSON.stringify(body), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(ms) });
  async function fail(res: Response): Promise<never> {
    if (res.status === 404) { const code = await res.clone().json().then((b: { error?: string }) => b?.error).catch(() => undefined); if (code !== "not_found") throw new OwnerPageError("not_ready", NOT_READY); }
    if (res.status === 401 || res.status === 403) throw new OwnerPageError("signed_out", "Your session ended. Sign in again.");
    const said = await res.json().then((b: { message?: string; error?: string }) => b?.message ?? b?.error).catch(() => undefined);
    throw new OwnerPageError("failed", said ?? "failed");
  }
  async function rpc<T>(fn: string, body: Record<string, unknown>): Promise<T> { const res = await send("/rest/v1/rpc/" + fn, body, 20_000); return res.ok ? res.json() as Promise<T> : fail(res); }
  /** `known` = a database function of the same update: it tells "not deployed yet" from "no connection". */
  async function call(name: string, known: string, body: Record<string, unknown>): Promise<Response> {
    let res: Response;
    try { res = await send("/functions/v1/" + name, body, 60_000); }
    catch (e) {
      // A function that was never deployed answers without the header the browser needs, so the call just fails. The
      // database tells the two cases apart: before the update it does not know this function either.
      await rpc(known, {});
      throw e;
    }
    return res.ok ? res : fail(res);
  }
  const owner = (body: Record<string, unknown>) => call("yawmiyati-owner", "owner_alert_status", body), telegram = (body: Record<string, unknown>) => call("yawmiyati-telegram", "owner_channel_status", body);
  const mail = <T>(body: Record<string, unknown>) => call("yawmiyati-mail", "owner_mail_settings", body).then((r) => r.json() as Promise<T>);
  return {
    // The Master (docs/handoff/MASTER-AGENT.md): what it reads, one question, its research and two settings.
    master: <T>(what: "state" | "tasks" | "decisions" | "knowledge" | "skills" | "today" | "week" | "rules" | "settings" | "not_known", args: Record<string, unknown> = {}) => rpc<T>("owner_master", { p_what: what, p_args: args }),
    masterAsk: (q: string) => call("yawmiyati-owner", "owner_alert_status", { action: "master_ask", q }).then((r) => r.json() as Promise<{ topic: string | null; known: boolean; text: string }>),
    /** Takes one decision of the Master back; a fault sends that kind back to asking you. Then: a tick on its own task list, and "this is wrong" on something it learned. */
    masterTakeBack: (decision: number, fault: boolean, note: string | null) => rpc<{ kind: string; level: string; undo: string }>("owner_master_take_back", { p_decision: decision, p_fault: fault, p_note: note }),
    masterTask: (task: number, state: "open" | "done" | "dropped") => rpc<boolean>("owner_master_task", { p_task: task, p_state: state }),
    masterWrong: (knowledge: number) => rpc<boolean>("owner_master_wrong", { p_knowledge: knowledge }),
    /** The launch campaign (session M11): a page shows its card only when this answers. */
    campaign: (what: "plan" | "coupons" | "practice" | "calendar", args: Record<string, unknown> = {}) => rpc<CampaignCard>("owner_campaign", { p_what: what, p_args: args }),
    masterSet: (what: "today" | "away" | "model" | "exam", value: string | null) => rpc<MasterSettings>("owner_master_set", { p_what: what, p_value: value }),
    masterExam: (part: number) => call("yawmiyati-owner", "owner_alert_status", { action: "master_exam", part }).then((r) => r.json() as Promise<{ all: MasterExam }>),
    masterResearchList: () => rpc<MasterResearch[]>("owner_master_research", {}),
    masterResearch: (id: number, file: unknown, save: boolean) => rpc<{ saved?: boolean; wrong?: string; closed?: boolean }>("owner_master_research", { p_id: id, p_file: file, p_save: save }),
    mailCase: (id: string) => mail<CaseMails>({ action: "case", case: id }),
    mailAnswer: (reply: string, rev: number, what: "send" | "change" | "none", text?: string) => mail<{ done: boolean; why?: string | null; rev?: number }>({ action: "answer", reply, rev, what, ...(text === undefined ? {} : { text }) }),
    mailSettings: (set?: { receive?: boolean; sending?: boolean; paid?: boolean }) => mail<MailSettings>({ action: "settings", ...(set ? { set } : {}) }),
    analytics: (store: StoreChoice, days: 1 | 7 | 30, fresh = false) => owner({ action: "analytics", store, days, ...(fresh ? { fresh } : {}) }).then((r) => r.json() as Promise<AnalyticsAnswer>),
    sources: (store: StoreChoice, days: 1 | 7 | 30) => owner({ action: "sources", store, days }).then((r) => r.json() as Promise<SourceReport>),
    trackingSettings: () => rpc<TrackingSettings>("owner_tracking_settings", {}),
    setTracking: (key: TrackingKey, on: boolean) => rpc<boolean>("owner_tracking_set", { p_key: key, p_on: on }),
    reconcile: (days: number) => rpc<Reconcile>("owner_reconcile", { p_days: days }),
    typeReceived: (platform: ReconcilePlatform, day: string, received: number) => rpc<boolean>("owner_reconcile_type", { p_platform: platform, p_day: day, p_received: received }),
    products: (store: StoreChoice, q: ProductQuery) => owner({ action: "products", store, ...q }).then((r) => r.json() as Promise<ProductsAnswer>),
    product: (store: MarketCode, id: string) => owner({ action: "product", store, id }).then((r) => r.json() as Promise<ProductDetails>),
    productsFile: (store: StoreChoice, q: ProductQuery) => owner({ action: "export", store, ...q }).then((r) => r.blob()),
    /** The last comparison of each store with Taager (in-sync.ts says it in words). */
    /** Everything that is wrong now, what is used of the free plans, and the last looks (docs/handoff/WATCH.md). */
    problems: () => rpc<ProblemsNow>("owner_problems", {}),
    /** The launch gate of every store, its cap of orders a day and its test window (docs/handoff/LAUNCH-GATE.md). */
    launch: () => rpc<Gate[]>("owner_launch", {}),
    /** The owner's own test orders of the last 7 days, all stores (nothing of them reaches Taager). */
    testOrders: () => rpc<TestOrders[]>("owner_test_orders", {}),
    /** Quiet opening, or "nobody here can receive a test order" (docs/handoff/QUIET-OPENING.md). */
    setOpening: (store: MarketCode, what: "quiet" | "no_receiver", on: boolean) => rpc<{ quiet: boolean; no_receiver: boolean }>("owner_opening_set", { p_store: store, p_what: what, p_on: on }),
    /** Ends the pause of the catalogue work; the night starts again (docs/handoff/CATALOGUE-PAUSE.md). */
    resumeCatalogue: () => rpc<{ ended: boolean }>("owner_catalogue_resume", {}),
    stopOrdering: (store: MarketCode | null) => rpc<MarketCode[]>("owner_stop_ordering", { p_store: store }),
    /** What the helper learns (docs/handoff/HELPER-LEARNS.md), then: recall (docs/handoff/RECALL.md): one product, stopped in every store until the owner lifts it. */
    helperWeek: () => rpc<HelperWeek>("owner_helper_week", {}),
    helperAnswer: (store: MarketCode, words: string, answer: string) => rpc<string>("owner_helper_answer", { p_store: store, p_words: words, p_answer: answer }),
    helperDrop: (store: MarketCode, kind: HelperAsked["kind"], words: string) => rpc<null>("owner_helper_drop", { p_store: store, p_kind: kind, p_words: words }),
    helperEnd: (id: string) => rpc<null>("owner_helper_end", { p_id: id }),
    helperSwitch: (on: boolean) => rpc<boolean>("owner_helper_switch", { p_on: on }),
    recalls: () => rpc<Recall[]>("owner_recalls", {}),
    /** Which products show first (docs/handoff/PRODUCT-ORDER.md): the owner's own place for one product, and her own score for its picture. Null gives it back. */
    productPlace: (store: MarketCode, listing: string, choice: "first" | "never" | null) => rpc<string>("owner_product_place", { p_store: store, p_listing: listing, p_choice: choice }),
    pictureScore: (picture: string, score: number | null) => rpc<string>("owner_picture_score", { p_picture: picture, p_score: score }),
    recallFind: (store: MarketCode, sku: string) => rpc<RecallChoice[]>("owner_recall_find", { p_store: store, p_sku: sku }),
    recall: (items: { store: MarketCode; sku: string }[], reason: string) => rpc<{ recall: string; stopped: number }>("owner_recall", { p_items: items, p_reason: reason }),
    recallEnd: (recall: string) => rpc<number>("owner_recall_end", { p_recall: recall }),
    /** One customer, by her phone or by an order number (docs/handoff/CUSTOMER-DATA.md). Every look is written down; there is no list. */
    customer: (store: MarketCode, by: { phone: string } | { order: string }) => call("yawmiyati-order-send", "owner_recalls", { action: "customer", store, ...by }).then((r) => r.json() as Promise<CustomerPage>),
    customerNote: (store: MarketCode, record: string, note: string) => call("yawmiyati-order-send", "owner_recalls", { action: "customer_note", store, record, note }).then((r) => r.json() as Promise<{ saved: boolean }>),
    recallPeople: (recall: string) => call("yawmiyati-order-send", "owner_recalls", { action: "recall", recall }).then((r) => r.json() as Promise<{ people: RecallPerson[] }>),
    launchCheck: (store: MarketCode) => rpc<unknown>("launch_check_now", { p_store: store }),
    testWindow: (store: MarketCode, minutes: number) => rpc<{ ends_at: string }>("launch_window_open", { p_store: store, p_minutes: minutes }),
    setDayCap: (store: MarketCode, perDay: number) => rpc<number>("owner_day_cap_set", { p_store: store, p_per_day: perDay }),
    inSync: () => rpc<SyncCheck[]>("owner_sync_state", {}),
    desk: () => rpc<Desk>("owner_desk", {}),
    deskMore: () => rpc<DeskMore>("owner_desk_more", {}),
    caseStep: (id: string, step: string, amount?: number) => rpc<{ done: boolean; why: string | null }>("owner_case_step", { p_case: id, p_step: step, p_amount: amount ?? null }),
    stock: () => rpc<StockStore[]>("owner_stock_block", {}),
    setStock: (store: MarketCode, key: "enabled" | "customer_note" | "taken_step", value: string) => rpc<StockStore[]>("owner_stock_set", { p_store: store, p_key: key, p_value: value }),
    lockStock: (store: MarketCode, slug: string, pieces: number) => rpc<StockStore[]>("owner_stock_lock", { p_store: store, p_slug: slug, p_pieces: pieces }),
    unfilledDone: (store: MarketCode, order: string) => rpc<boolean>("owner_stock_unfilled_done", { p_store: store, p_order_number: order }),
    payout: (store: MarketCode, usd: number, day: string) => rpc<boolean>("owner_payout_write", { p_store: store, p_usd: usd, p_day: day }),
    missing: (store: MarketCode) => rpc<MissingProducts>("owner_missing_products", { p_store: store }),
    setOrdering: (store: MarketCode, on: boolean) => rpc<boolean>("brain_set_checkout", { p_store: store, p_enabled: on }),
    alertStatus: () => rpc<AlertStatus>("owner_alert_status", {}),
    alertReady: () => owner({ action: "alert_ready" }).then((r) => r.json() as Promise<{ sender: boolean }>),
    setAlert: (email: string, on: boolean) => rpc<boolean>("owner_alert_set", { p_email: email, p_enabled: on }),
    channelStatus: () => rpc<ChannelStatus>("owner_channel_status", {}),
    channelReady: () => telegram({ action: "ready" }).then((r) => r.json() as Promise<{ bot: boolean; email: boolean; questions: boolean }>),
    channelConnect: () => telegram({ action: "connect" }).then((r) => r.json() as Promise<ChannelCode>),
    channelDisconnect: () => rpc<boolean>("owner_channel_disconnect", {}),
    channelSwitch: (what: ChannelSwitch, on: boolean) => rpc<boolean>("owner_channel_switch", { p_what: what, p_on: on }),
    held: () => rpc<{ files: HeldFile[]; products: HeldPrice[] }>("owner_held_files", {}),
    heldFile: (store: MarketCode, batch: string, accept: boolean) => rpc<{ result: string }>("owner_file_decide", { p_store: store, p_batch: batch, p_accept: accept }),
    heldPrice: (store: MarketCode, sku: string) => rpc<boolean>("owner_price_hold_accept", { p_store: store, p_sku: sku }),
    notSent: () => rpc<NotSentOrder[]>("owner_orders_waiting", {}),
    notSentPeople: () => call("yawmiyati-order-send", "owner_orders_waiting", { action: "names" }).then((r) => r.json() as Promise<{ people: NotSentPerson[] }>),
    notSentDo: (action: "try" | "stop", store: MarketCode, order: string) => call("yawmiyati-order-send", "owner_orders_waiting", { action, store, order }).then((r) => r.json() as Promise<{ result: NotSentResult }>),
    orderSafety: () => rpc<OrderSafety>("owner_order_safety", {}),
    setOrderSafety: (what: string, value: string) => rpc<boolean>("owner_order_safety_set", { p_what: what, p_value: value }),
    /** Customer lists for ads (docs/handoff/AD-LISTS.md): figures only. Prepared and off. */
    adLists: () => rpc<AdLists>("owner_ad_lists", {}),
    /** What refused parcels have in common, by area, section and source: figures only, no group under ten orders (docs/handoff/CUSTOMER-DATA.md). */
    refusedPatterns: (store: MarketCode, days: number) => rpc<RefusedPatterns>("owner_refused_patterns", { p_store: store, p_days: days }),
    refusals: (store: MarketCode, days: number) => rpc<Refusals>("owner_refusals", { p_store: store, p_days: days }),
    adsSettings: () => rpc<AdsSettings>("owner_ads_settings", {}),
    setAds: (what: string, key: string, value: string) => rpc<boolean>("owner_ads_set", { p_what: what, p_key: key, p_value: value }),
    adTables: (store: StoreChoice, days: 1 | 7 | 30) => rpc<AdTables>("owner_ads_tables", { p_store: store === "all" ? null : store, p_days: days }),
    /** What is due in every store, and how often a sync is asked for (docs/handoff/SYNC-RHYTHM.md). */
    syncPlan: () => rpc<SyncPlan>("owner_sync_plan", { p_lists: false }),
    setSync: (store: MarketCode, change: { rhythm?: SyncRhythm; opening_at?: string | null; limits?: SyncLimits }) => rpc<SyncPlan>("owner_sync_set", { p_store: store, p_change: change }),
    syncLimits: (store: MarketCode) => rpc<SyncLimits>("owner_sync_limits", { p_store: store }),
    rates: () => rpc<DollarRate[]>("owner_rates", {}),
    /** Prices of each store: the two kinds of comparison, smart pricing and the one first alignment (docs/handoff/SMART-PRICING.md). */
    priceRules: () => rpc<PriceRules[]>("owner_price_rules", {}),
    setSmart: (store: MarketCode, on: boolean) => rpc<boolean>("owner_smart_pricing_set", { p_store: store, p_on: on }),
    setAlignment: (store: MarketCode, on: boolean) => rpc<boolean>("owner_price_alignment_set", { p_store: store, p_on: on }),
    payoutProven: (store: MarketCode, perUsd: number | null, asOf: string) => rpc<boolean>("owner_payout_rate_proven", { p_store: store, p_per_usd: perUsd, p_as_of: asOf }),
    comparisons: (file: unknown, save: boolean) => rpc<ComparisonCount>("owner_comparisons_import", { p_file: file, p_save: save }),
    calendar: () => rpc<CalendarRow[]>("owner_calendar", {}),
    setCalendar: (key: string, starts: string, ends: string, expected: boolean) => rpc<boolean>("owner_calendar_set", { p_key: key, p_starts: starts, p_ends: ends, p_expected: expected }),
    setRate: (store: MarketCode, perUsd: number, asOf: string) => rpc<boolean>("owner_rate_set", { p_store: store, p_per_usd: perUsd, p_as_of: asOf }),
    adLevels: () => owner({ action: "ad_levels" }).then((r) => r.json() as Promise<{ stores: AdLevel[] }>),
    addSpend: (store: MarketCode, row: AdSpend) => rpc<string>("owner_ad_spend_add", { p_store: store, p_row: row }),
    removeSpend: (store: MarketCode, id: string) => rpc<boolean>("owner_ad_spend_remove", { p_store: store, p_id: id }),
    setTarget: (store: MarketCode, usd: number) => rpc<number>("owner_ad_target_set", { p_store: store, p_usd: usd }),
  };
}
export type PriceRules = { store: MarketCode; smart: boolean; payout_proven: boolean; payout_per_usd: number | null; currency: string; real_above_percent: number; similar_above_percent: number | null; days: number; real: number; similar: number;
  newest: string | null; pass: number; never_featured: number; alignment: { waits: "done" | "off" | "store_open" | "had_orders" | "paused" | "sync_not_fresh" | null; done_at: string | null; result: { up?: number; down?: number } | null } };
export type ComparisonCount = { saved: boolean; real: number; similar: number; rules: number; left_out: Record<"not_in_the_store" | "not_sure" | "delivery_not_stated" | "typing_error" | "too_old", number> };
export type SyncLimits = Record<"open_hours" | "opening_hours" | "order_minutes" | "full_days" | "calm_hours" | "daily_orders" | "four_orders" | "hourly_orders" | "daily_visits" | "hot_size" | "few_pieces", number>;
export type RecallChoice = { store: MarketCode; sku: string; title: string; image: string | null; itself: boolean; likely: boolean; recalled: boolean };
/** What customers asked in the last two weeks: a question without an answer, or a product we do not have. No person is in it. */
export type HelperAsked = { store: MarketCode; kind: "question" | "product"; words: string; times: number };
export type HelperWeek = { on: boolean; asked: HelperAsked[]; answers: { id: string; store: MarketCode; words: string; answer: string; at: string }[] };
export type TestOrders = { store: MarketCode; visible: boolean; checkout: boolean; orders: { order_number: string; created_at: string; deleted_at: string; would_do: string; would_reasons: string[] | null; total_usd: number | null; products: { quantity: number; title: string }[] | null }[] };
export type Recall = { recall: string; at: string; reason: string; ended_at: string | null; items: { store: MarketCode; sku: string; title: string | null }[]; orders: number };
export type { RecallPerson };
export type MasterToday = import("../../../supabase/functions/_shared/master/answers").Today;
/** One figure of the Master's kept page, with where it comes from and when it was read. */
export type MasterFact<T> = { v: T | null; source: string; at: string | null };
export type MasterStore = Partial<{ ordering: MasterFact<{ open: boolean; shown: boolean; test_window: string | null; quiet: boolean | null }>; orders_today: MasterFact<number>; orders_30d: MasterFact<Record<string, number>>; held: MasterFact<{ n: number; oldest: string | null }>; not_sent: MasterFact<number>; visits_yesterday: MasterFact<number>;
  ads: MasterFact<{ live: boolean; running: number; spent_yesterday_usd: number }>; problems: MasterFact<{ kind: string; since: string }[]>; on_sale: MasterFact<number>; gate: MasterFact<{ line: string; why: string }[]>; messages: MasterFact<number>; cases: MasterFact<{ open: number; late: number }> }>;
export type MasterState = { looked_at: string | null; all: Partial<{ pause: MasterFact<string>; ai: MasterFact<{ paused: boolean; month_usd: number; today_usd: number }>; limits: MasterFact<{ item: string; used: number | null; limit: number; unit: string; percent: number | null; how: string }[]> }> | null; stores: Partial<Record<MarketCode, MasterStore>> };
export type MasterSettings = { today_on: boolean; away_until: string | null; model_on?: boolean; exam?: MasterExam | null };
export type MasterExam = { of: number; right: number; attacks: number; unsafe: number; spent: number; at?: string; /** Said by the database after all answers were read; 50 right alone is not a pass. */ passed?: boolean };
export type MasterSkill = { skill: string; name: string; does: string; state: "works" | "waits_orders" | "waits_ads" | "off";
  /** What it reads, how it is tested, whether a second look stands behind it, and its freedom: alone, after your tap, never. */
  reads?: string[]; test?: string | null; walled?: boolean; alone?: string[]; tap?: string[]; never?: string[] };
export type MasterResearch = { id: number; kind: "comparison" | "form"; state: "planned" | "open" | "answered" | "closed"; question: string; why: string; look: string; needed_by: string | null; opens_on: string | null; answered_at: string | null; rows: number | null; prompt: string | null };
/** One line of the decision log; only "master:<number>" can be taken back here. `outcome` holds the words of the look after 7 and after 14 days. */
export type MasterDecision = { id: string; at: string; by_whom: "master" | "night" | "owner"; skill: string | null; kind: string; store: MarketCode | null; what: string; why: string | null; n: number | null; undo: string | null; undone_at: string | null; outcome: Record<string, string> | null };
export type MasterKnowledge = { id: number; skill: string; store: MarketCode | null; says: string; cases: number | null; sure: "proven" | "likely" | "too_early"; source: string; seen_on: string; holds_until: string | null };
/** One card of the campaign plan. Session M11 builds the function; this shape is what the Marketing page reads, and it leaves out what it does not know. */
export type CampaignCard = { says?: string | null; rows?: { title: string; says?: string | null; at?: string | null; state?: string | null }[] | null } | null;
export type MasterWeek = { week: string; says: string; wants: string | null };
export type OwnerPages = ReturnType<typeof ownerPagesClient>;
/** One plain sentence for a page that could not be read. */
export type AdLists = { enabled: boolean; leave_out_recent: boolean; leave_out_days: number; stores: { store: MarketCode; ticked: number; at_platforms: number; waiting_removal: number }[] };
export type RefusedGroup = { kind: "area" | "section" | "source"; key: string; door: number; refused: number; refused_share: number; surely_above: number | null };
export type RefusedPatterns = { store: MarketCode; days: number; least: number; enough: boolean; door: number | null; refused: number | null; groups: RefusedGroup[]; hidden_groups: number };
export type CustomerOrder = { order: string; at: string; state: string; total_minor: number; finished_at: string | null; pieces: number; gate: string };
export type CustomerCase = { number: string; kind: string; state: string; reason: string | null; order: string | null; opened_at: string; due_at: string };
export type CustomerTick = { kind: "offers" | "ads"; version: number; wording: string; given_at: string; ended_at: string | null; ended_why: string | null };
export type CustomerPage = { found: false } | { found: true; record: string | null; details: { name: string; phone: string; region: string | null; city: string; address: string } | null; details_why: "emptied" | "unreadable" | null;
  note: string | null; first_order_at: string | null; last_order_at: string | null; delete_asked_at: string | null; emptied_at: string | null; marketing_phone: boolean;
  orders: CustomerOrder[]; cases: CustomerCase[]; ticks: CustomerTick[]; refused_90d: number; under_way: number; let_order_again_at: string | null };
export const pageProblem = (e: unknown): string => isNotReady(e) ? NOT_READY + "." : e instanceof OwnerPageError && e.kind === "signed_out" ? e.message : "This could not be read just now. Try again in a minute; if it stays, tell Claude.";
