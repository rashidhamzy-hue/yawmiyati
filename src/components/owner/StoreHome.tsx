// The owner's page for one store (session 6): three steps from top to bottom, each with a clear status.
//   1 Update from Taager   when it was last synced, a red warning before products hide, the upload and the Live link
//   2 Approve              ONE queue for everything that needs the owner; approving a product publishes it
//   3 Results              visitors, orders, delivered, refused, profit, AI spend, what to push in ads
// Builds run on the server: this page only shows their progress, so it can be closed at any time.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, Eye, EyeOff, Loader2, RefreshCw } from "lucide-react";
import { brainClient, PUBLISH_REASONS, usd, type BrainItem, type DailyBrief, type OwnerBuild, type OwnerHome, type RepriceProposal, type StoreSpeed, type TaagerPickList, type TestOrder, type WooStatus } from "@/lib/store/brain-client";
import { offersClient, type OwnerDailyOffers, type OwnerOffer } from "@/lib/store/offers-client";
import { taagerPagesClient, type StoredRule } from "@/lib/store/taager-pages";
import { approvableInBulk, buildQueue, decideCards, dollars, type QueueCard, type QueueClients } from "@/lib/store/owner-queue";
import { TaagerImport } from "@/components/owner/TaagerImport";
import { StoreCheck } from "@/components/owner/StoreCheck";
import type { MarketCode } from "@/lib/store/markets";

type Props = { market: MarketCode; name: string; origin: string; publicKey: string; token: string };
type Status = "done" | "needs" | "waiting";
/** Measured on the real Saudi runs after the session-6 cost cuts (docs/AI-COSTS.md): research share + page. */
export const COST_PER_NEW_PRODUCT_USD = 0.06;

const STAGE_TEXT: Record<string, string> = { ingest: "Reading the Taager catalogue", audit: "Checking the catalogue", prefilter: "Choosing candidates", research: "Checking shop prices", decide: "Setting prices", content: "Writing the pages", merchandise: "Arranging the store", review: "Ready for you" };
const pill: Record<Status, string> = { done: "border-emerald-200 bg-emerald-50 text-emerald-800", needs: "border-amber-300 bg-amber-50 text-amber-900", waiting: "border-border bg-muted text-muted-foreground" };
const pillText: Record<Status, string> = { done: "Done", needs: "Needs you", waiting: "Waiting" };

function Step({ n, title, status, note, children }: { n: number; title: string; status: Status; note: string; children: React.ReactNode }) {
  return <section aria-label={`Step ${n}: ${title}`} className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
    <div className="flex flex-wrap items-center gap-3">
      <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground">{n}</span>
      <h2 className="text-lg font-extrabold">{title}</h2>
      <span className={"ml-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold " + pill[status]}>{status === "done" ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : status === "needs" ? <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> : <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />}{pillText[status]}</span>
    </div>
    <p className="mt-2 text-sm text-muted-foreground">{note}</p>
    <div className="mt-4">{children}</div>
  </section>;
}

export function buildLine(b: OwnerBuild): { text: string; tone: "run" | "stop" | "ok" } {
  const p = b.progress ?? {}, target = b.build?.target;
  const what = target ? `${target} product${target === 1 ? "" : "s"}` : "products";
  if (b.status === "failed") return { tone: "stop", text: `A build of ${what} stopped: ${b.error ?? "unknown reason"}` };
  if (b.status === "paused_budget") return { tone: "stop", text: b.budget_stop === "month" ? `A build of ${what} is paused: the monthly AI budget is used up. Raise it in Results, or it continues next month.` : `A build of ${what} is paused: today's AI limit for this store is used up. It continues by itself tomorrow.` };
  if (b.status === "awaiting_review") return { tone: "ok", text: b.waiting ? `${b.waiting} new page${b.waiting === 1 ? " is" : "s are"} ready in the queue below.` : "The last build is finished." };
  if (b.status !== "running") return { tone: "ok", text: "The last build is finished." };
  const w = p.waiting;
  const detail = w ? `the AI is working on ${w.products} ${w.for === "research" ? "price check" + (w.products === 1 ? "" : "s") : w.for} (usually under an hour)`
    : b.stage === "research" ? `${p.researched ?? 0} checked` : b.stage === "content" ? `${p.content_written ?? 0} written` : b.stage === "ingest" ? `${p.ingested ?? 0} read` : b.stage === "prefilter" ? `${p.prefiltered ?? 0} looked at` : "";
  return { tone: "run", text: `Building ${what} on the server: ${STAGE_TEXT[b.stage] ?? b.stage}${detail ? " — " + detail : ""}. Spent so far ${usd(p.cost_microusd)}. You can close this page.` };
}

export function StoreHome({ market, name, origin, publicKey, token }: Props) {
  const brain = useMemo(() => brainClient(origin, publicKey, token), [origin, publicKey, token]);
  const offers = useMemo(() => offersClient(origin, publicKey, token), [origin, publicKey, token]);
  const pages = useMemo(() => taagerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [home, setHome] = useState<OwnerHome | null>(null);
  const [brief, setBrief] = useState<DailyBrief | null>(null);
  const [lists, setLists] = useState<{ builds: { run: string; items: BrainItem[] }[]; prices: RepriceProposal[]; offers: OwnerOffer[]; daily: OwnerDailyOffers | null; rules: StoredRule[] }>({ builds: [], prices: [], offers: [], daily: null, rules: [] });
  const [error, setError] = useState(""); const [notes, setNotes] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [budgetText, setBudgetText] = useState(""); const [count, setCount] = useState(100);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const load = useCallback(async () => {
    try {
      const h = await brain.home(market);
      // Every list is independent: one that fails leaves its part of the queue empty and says so, never a blank page.
      const failed: string[] = [];
      const safe = async <T,>(what: string, p: Promise<T>, fallback: T): Promise<T> => { try { return await p; } catch { failed.push(what); return fallback; } };
      // The database answers 50 pages at a time: read them all (a 100-product build showed only its first 50).
      const allItems = async (run: string) => { const out: BrainItem[] = []; for (let off = 0; off < 1000; off += 50) { const page = await brain.items(market, run, "selected", off); out.push(...page); if (page.length < 50) break; } return out; };
      const ready = h.builds.filter((b) => b.status === "awaiting_review" && b.waiting > 0).slice(0, 3);
      const [b, prices, off, daily, rules, ...items] = await Promise.all([
        safe("the morning brief", brain.brief(market), null as DailyBrief | null), safe("price changes", brain.repriceList(market).then((x) => x ?? []), [] as RepriceProposal[]),
        safe("offers", offers.list(market), [] as OwnerOffer[]), safe("daily offers", offers.dailyList(market), null as OwnerDailyOffers | null),
        safe("Taager's rules", pages.overview(market).then((x) => x?.facts ?? []), [] as StoredRule[]),
        ...ready.map((r) => safe("new pages", allItems(r.id), [] as BrainItem[])),
      ]);
      if (!alive.current) return;
      setHome(h); setBrief(b); setLists({ builds: ready.map((r, i) => ({ run: r.id, items: items[i] ?? [] })), prices, offers: off, daily, rules });
      setError(failed.length ? `Could not load ${failed.join(", ")}. The rest is shown; press Refresh to try again.` : "");
    } catch { if (alive.current) setError("Could not load this store. Check the connection, or sign in again."); }
  }, [brain, offers, pages, market]);
  useEffect(() => { void load(); }, [load]);
  // A Taager file imported in step 1 changes the sync line, the hidden products and Taager's rules: load again at once.
  useEffect(() => { const again = () => void load(); window.addEventListener("yawmiyati:taager-sync-imported", again); window.addEventListener("yawmiyati:taager-pages-updated", again);
    return () => { window.removeEventListener("yawmiyati:taager-sync-imported", again); window.removeEventListener("yawmiyati:taager-pages-updated", again); }; }, [load]);
  // Progress only: the server moves builds forward; this page looks again every 20 seconds while one is running.
  const running = home?.builds.some((b) => b.status === "running") ?? false;
  useEffect(() => { if (!running) return; const t = setInterval(() => void load(), 20_000); return () => clearInterval(t); }, [running, load]);

  const cards = useMemo(() => buildQueue({ market, builds: lists.builds, proposals: brief?.proposals ?? [], prices: lists.prices, offers: lists.offers,
    daily: lists.daily ? { today: lists.daily.today, offers: lists.daily.offers } : null, rules: lists.rules, costPerProductUsd: COST_PER_NEW_PRODUCT_USD }), [market, lists, brief]);
  const clients: QueueClients = useMemo(() => ({
    approvePublish: (run, items) => brain.approvePublish(market, run, items).then((r) => ({ ...r, skipped: r.skipped.map((s) => ({ title: s.title, reason: PUBLISH_REASONS[s.reason] ?? s.reason })) })),
    rejectProducts: (run, items) => brain.decide(market, run, "rejected", items),
    dailyDecide: (ids, d) => brain.dailyDecide(market, ids, d), buildProducts: (ids) => brain.buildProducts(market, ids),
    repriceDecide: (ids, d) => brain.repriceDecide(market, ids, d), offerDecide: (id, d) => offers.decide(market, id, d),
    dailyOfferDecide: (day, d, ids) => offers.dailyDecide(market, day, d, ids), ruleDecide: (id, d) => pages.decide(market, id, d),
  }), [brain, offers, pages, market]);

  async function decide(which: QueueCard[], decision: "approved" | "rejected", label: string) {
    if (!which.length || busy) return;
    setBusy(label); setNotes([]);
    try {
      const r = await decideCards(clients, which, decision);
      const head = decision === "approved" ? `${r.done} approved${r.published ? `, ${r.published} published on the store` : ""}.` : `${r.done} rejected.`;
      if (alive.current) setNotes([head, ...r.notes]);
    } finally { await load(); if (alive.current) setBusy(null); }
  }
  async function act(label: string, fn: () => Promise<string | void>) {
    if (busy) return; setBusy(label); setNotes([]);
    try { const msg = await fn(); if (msg && alive.current) setNotes([msg]); } catch (e) { if (alive.current) setNotes([String((e as Error).message ?? e).slice(0, 200)]); }
    finally { await load(); if (alive.current) setBusy(null); }
  }

  if (!home) return <div role="status" className="rounded-3xl border bg-card p-8 text-center text-sm text-muted-foreground">{error || <><Loader2 className="mr-2 inline h-4 w-4 animate-spin" aria-hidden="true" />Loading {name}…</>}</div>;

  // Step 1
  const left = home.sync.hours_left, never = home.sync.last_sync_at === null;
  const syncStatus: Status = never || (left !== null && left <= 24) ? "needs" : "done";
  const hidden = left !== null && left <= 0;
  const syncNote = never ? "No Taager catalogue has been imported for this store yet. Run the Taager sync button in your Taager tab, then upload the file here."
    : hidden ? `Last sync ${new Date(home.sync.last_sync_at!).toLocaleString("en-GB")}. It is older than ${home.sync.max_age_hours} hours: every product is hidden from visitors until you sync again.`
    : `Last sync ${new Date(home.sync.last_sync_at!).toLocaleString("en-GB")} · ${home.sync.products.toLocaleString("en-US")} Taager products. Products stay visible for ${Math.max(0, Math.floor(left!))} more hours.`;
  // Step 2
  const bulk = approvableInBulk(cards);
  // A failed build is shown (once, until a newer build finishes) but never hides "Build N products" (30 Nov 2026).
  const lastFailed = home.builds.find((b) => b.status === "failed" && Date.now() - Date.parse(b.updated_at) < 86_400_000 && !home.builds.some((x) => x.status !== "failed" && Date.parse(x.created_at) > Date.parse(b.created_at))) ?? null;
  const build = home.builds.find((b) => b.status === "running" || b.status === "paused_budget") ?? lastFailed;
  const building = !!build && (build.status === "running" || build.status === "paused_budget");
  const line = build ? buildLine(build) : null;
  const approveStatus: Status = cards.length || home.builds.some((x) => (x.approved_waiting ?? 0) > 0) ? "needs" : running ? "waiting" : "done";
  const budget = home.budget, spentUsd = budget.spent_microusd / 1e6, limitUsd = budget.limit_microusd / 1e6;
  // Step 3
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the brief is rendered defensively
  const b = brief?.brief as any;
  const visits = Array.isArray(b?.sources) ? (b.sources as { visits?: number }[]).reduce((s, x) => s + Number(x.visits ?? 0), 0) : null;
  const refused = b?.refusals ? Number(b.refusals.refused ?? 0) + Number(b.refusals.returned ?? 0) + Number(b.refusals.unreachable ?? 0) : null;
  const ads: { title: string; why: string; show_price_usd?: number }[] = Array.isArray(b?.push_in_ads) ? b.push_in_ads.slice(0, 3) : [];
  const stat = (label: string, value: string, hint?: string) => <div className="rounded-2xl bg-background p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-lg font-extrabold">{value}</p>{hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}</div>;
  const health = home.health;
  // Last night in three lines at most: the price audit, the store check, and whether AI was paused.
  const glance: string[] = (Array.isArray(b?.health?.notes) ? (b.health.notes as unknown[]).filter((n): n is string => typeof n === "string") : [])
    .filter((n) => /^(Order site|Price audit|Store check|AI is paused|Taken off the store|Pages rewritten)/.test(n)).slice(0, 4);
  const aiPaused = home.ai_paused === true, site = home.order_site ?? null;
  const siteMissing = site?.missing?.length ?? 0, siteHookBad = !!site && site.hooks?.ok === false;

  return <div className="space-y-5">
    {/* The one switch that decides whether visitors see this store. */}
    <section aria-label="Store visible to visitors" className={"flex flex-wrap items-center gap-4 rounded-3xl border p-5 " + (home.visible ? "border-emerald-200 bg-emerald-50/60" : "bg-card")}>
      <span className={"grid h-11 w-11 shrink-0 place-items-center rounded-full " + (home.visible ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground")}>{home.visible ? <Eye className="h-5 w-5" aria-hidden="true" /> : <EyeOff className="h-5 w-5" aria-hidden="true" />}</span>
      <div className="min-w-0 flex-1 basis-52">
        <h2 className="font-extrabold">Store visible to visitors: {home.visible ? "ON" : "OFF"}</h2>
        <p className="text-sm text-muted-foreground">{home.visible ? `Anyone who opens /${market} sees the ${home.on_store.visible} published product${home.on_store.visible === 1 ? "" : "s"}.` : `Visitors of /${market} see no products. Approved products are kept ready (${home.on_store.products} now) and appear the moment you switch this on.`} Ordering stays off until you switch on checkout separately.</p>
      </div>
      <button type="button" disabled={!!busy} onClick={() => { if (window.confirm(home.visible ? `Hide the ${name} store from visitors?` : `Show the ${name} store to visitors now? They will see ${home.on_store.visible} product(s).`)) void act("visible", async () => { await brain.setRelease(market, !home.visible); }); }}
        className={"min-h-11 rounded-full px-5 text-sm font-bold disabled:opacity-50 " + (home.visible ? "border bg-card" : "bg-primary text-primary-foreground")}>{home.visible ? "Hide the store" : "Show the store"}</button>
    </section>

    {error && <p role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>}
    {health && !health.ok && <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      <p className="font-bold">{health.results.filter((r) => !r.ok).every((r) => r.name === "nightly order_site")
        ? `The order site needs you (last night's check, ${new Date(health.checked_at).toLocaleString("en-GB")}).`
        : health.results.filter((r) => !r.ok).every((r) => r.name.startsWith("nightly "))
        ? `Part of last night's run failed (${new Date(health.checked_at).toLocaleString("en-GB")}). The store keeps working; tell Claude.`
        : `The AI check failed (${new Date(health.checked_at).toLocaleString("en-GB")}). Do not start a build until it passes: tell Claude.`}</p>
      <ul className="mt-1 list-disc pl-5">{health.results.filter((r) => !r.ok).map((r) => <li key={r.name}>{r.name}: {r.detail}</li>)}</ul>
    </div>}
    {/* Three plain lines before anything else (session 9): what is live, what needs the owner, what the brain did last night. */}
    <section aria-label="At a glance" data-at-a-glance="" className="grid gap-3 rounded-3xl border bg-card p-5 sm:grid-cols-3">
      <div><p className="text-xs font-bold text-muted-foreground">What is live</p>
        <p className="mt-1 text-sm font-bold">{home.visible ? `${home.on_store.visible} product${home.on_store.visible === 1 ? "" : "s"} shown to visitors` : "The store is hidden from visitors"}</p>
        <p className="text-xs text-muted-foreground">Ordering is switched {home.checkout ? "ON" : "off"}.</p></div>
      <div><p className="text-xs font-bold text-muted-foreground">What needs you</p>
        <p className="mt-1 text-sm font-bold">{syncStatus === "needs" ? "A Taager sync (step 1)" : siteMissing ? `Taager add all: ${siteMissing} product${siteMissing === 1 ? " is" : "s are"} not on the order site` : siteHookBad ? "Link the store in Taager again" : cards.length ? `${cards.length} product${cards.length === 1 ? "" : "s"} to look at (step 2)` : "Nothing right now"}</p>
        <p className="text-xs text-muted-foreground">{siteMissing ? "They are hidden until the site holds them, then come back by themselves." : siteHookBad ? (site?.hooks?.detail ?? "") : health && !health.ok ? "One check is red (see the note above): tell Claude." : "Prices, offers and daily offers are handled by the rules."}</p></div>
      <div><p className="text-xs font-bold text-muted-foreground">What the brain did last night</p>
        {glance.length ? <ul className="mt-1 space-y-1 text-xs leading-5">{glance.map((n, i) => <li key={i}>{n}</li>)}</ul> : <p className="mt-1 text-sm text-muted-foreground">No report yet today.</p>}</div>
    </section>
    {notes.length > 0 && <ul role="status" className="space-y-1 rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm">{notes.map((n, i) => <li key={i} className={i === 0 ? "font-bold" : ""}>{n}</li>)}</ul>}

    <Step n={1} title="Update from Taager" status={syncStatus} note={syncNote}>
      {!never && left !== null && left <= 24 && <p role="alert" className="mb-3 rounded-xl border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm font-bold text-destructive">{hidden ? "Products are hidden now. Sync to bring them back." : `Sync within ${Math.max(1, Math.floor(left))} hours, or every product hides from visitors.`}</p>}
      <TaagerImport key={"sync-" + market} simple market={market} origin={origin} publicKey={publicKey} token={token} />
    </Step>

    <Step n={2} title="Approve" status={approveStatus} note={cards.length ? `${cards.length} thing${cards.length === 1 ? "" : "s"} wait${cards.length === 1 ? "s" : ""} for you. Approving a product publishes it; approving an offer switches it on. Every price is checked again by the database each time a visitor loads the page.` : running ? "Nothing to approve yet: the brain is working." : "Nothing waits for you."}>
      {line && <p role="status" className={"mb-4 flex items-start gap-2 rounded-xl border px-3 py-2 text-sm " + (line.tone === "stop" ? "border-amber-300 bg-amber-50 text-amber-950" : "bg-background")}>{line.tone === "run" && <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden="true" />}<span>{line.text}</span>
        {build && (build.status === "running" || build.status === "paused_budget") && <button type="button" disabled={!!busy} onClick={() => { if (window.confirm("Stop this build? What is already paid for is kept and reused next time.")) void act("cancel", async () => { await brain.cancel(market, build.id); return "Build stopped."; }); }} className="ml-auto shrink-0 text-xs font-bold underline">Stop</button>}</p>}
      {home.builds.filter((x) => (x.approved_waiting ?? 0) > 0).map((x) => <p key={"aw-" + x.id} className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
        <span className="min-w-0 flex-1 basis-56">{x.approved_waiting} product{x.approved_waiting === 1 ? "" : "s"} you approved {x.approved_waiting === 1 ? "is" : "are"} not on the store yet.</span>
        <button type="button" disabled={!!busy} onClick={() => void act("publish-" + x.id, async () => { await brain.recheck(market, x.id).catch(() => null); const r = await brain.publish(market, x.id); return `${r.published + r.updated} put on the store.` + (r.skipped.length ? " Left out: " + r.skipped.map((k) => `"${k.title}" (${PUBLISH_REASONS[k.reason] ?? k.reason})`).join("; ") + ". The brain will rewrite these pages in its next build." : ""); })}
          className="min-h-10 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy === "publish-" + x.id ? "Publishing…" : "Put them on the store"}</button>
      </p>)}
      {cards.length > 0 && <div className="mb-4 flex flex-wrap items-center gap-3">
        <button type="button" disabled={!!busy || !bulk.length} onClick={() => void decide(bulk, "approved", "all")} className="min-h-11 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy === "all" ? "Approving…" : `Approve all (${bulk.length})`}</button>
        {bulk.length < cards.length && <span className="text-xs text-muted-foreground">{cards.length - bulk.length} need a single decision (paid work, or something to check).</span>}
      </div>}
      <ul className="space-y-3">{cards.map((c) => <li key={c.key} className="rounded-2xl border bg-background p-4">
        <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
          <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-primary">{c.label}</span>
          <h3 className="min-w-0 flex-1 basis-56 text-left font-bold leading-6"><bdi>{c.title}</bdi></h3>
          {(c.priceUsd !== null || c.profitUsd !== null) && <p className="text-sm"><span className="font-extrabold">{dollars(c.priceUsd)}</span>{c.profitUsd !== null && <span className="text-muted-foreground"> · {dollars(c.profitUsd)} {c.profitLabel}</span>}</p>}
        </div>
        {c.lines.map((l, i) => <p key={i} dir="ltr" className="mt-1 text-left text-sm text-muted-foreground">{l}</p>)}
        {c.warning && <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm text-amber-950">{c.warning}</p>}
        {c.preview && <div className="mt-2">
          <button type="button" onClick={() => setOpen(open === c.key ? null : c.key)} aria-expanded={open === c.key} className="text-sm font-bold text-primary underline">{open === c.key ? "Hide the page" : "Read the page"}</button>
          {open === c.key && <article dir="rtl" lang="ar" className="mt-3 space-y-3 rounded-2xl border bg-card p-4 text-right">
            {c.preview.picture && <img src={c.preview.picture} alt="" loading="lazy" className="h-40 w-40 rounded-xl object-cover" />}
            <h4 className="text-lg font-extrabold">{c.preview.title}</h4>
            {c.preview.line && <p className="font-semibold">{c.preview.line}</p>}
            {c.preview.description && <p className="whitespace-pre-line leading-7">{c.preview.description}</p>}
            {c.preview.bullets.length > 0 && <ul className="list-disc space-y-1 pr-5">{c.preview.bullets.map((x, i) => <li key={i}>{x}</li>)}</ul>}
            {c.preview.specs.length > 0 && <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">{c.preview.specs.map((s, i) => <div key={i} className="contents"><dt className="font-bold">{s.label}</dt><dd>{s.value}</dd></div>)}</dl>}
            {c.preview.faq.map((f, i) => <div key={i} className="text-sm"><p className="font-bold">{f.q}</p><p>{f.a}</p></div>)}
          </article>}
        </div>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={!!busy || !c.canApprove} onClick={() => { if (c.costUsd !== null && !window.confirm(`This spends about ${dollars(c.costUsd)} of the AI budget. Go ahead?`)) return; void decide([c], "approved", c.key); }} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy === c.key ? "Working…" : c.approveLabel}</button>
          <button type="button" disabled={!!busy} onClick={() => void decide([c], "rejected", c.key + ":no")} className="min-h-11 rounded-xl border px-4 text-sm font-bold disabled:opacity-50">{c.rejectLabel}</button>
        </div>
      </li>)}</ul>
      {/* The big build: one button, with what it will cost, never past the monthly budget. */}
      {!building && <div className="mt-5 flex flex-wrap items-end gap-3 border-t pt-4">
        <label className="text-sm font-semibold">Add products to this store
          <input type="number" min={1} max={200} value={count} onChange={(e) => setCount(Math.max(1, Math.min(200, Math.round(Number(e.target.value) || 1))))} className="mt-1 block h-11 w-28 rounded-xl border bg-background px-3 text-base" /></label>
        <button type="button" disabled={!!busy || never || budget.reached || aiPaused} onClick={() => { const est = count * COST_PER_NEW_PRODUCT_USD; if (window.confirm(`Build ${count} product page(s) for ${name}? It costs about ${dollars(est)} of the AI budget (${dollars(budget.remaining_microusd / 1e6)} left this month) and runs on the server; the pages come to this queue for approval.`)) void act("build", async () => { await brain.buildStore(market, count); return `The build has started on the server. You can close this page; ${count} page(s) will appear here when ready.`; }); }}
          className="min-h-11 rounded-full border border-primary px-5 text-sm font-bold text-primary disabled:opacity-50">Build {count} product{count === 1 ? "" : "s"} (about {dollars(count * COST_PER_NEW_PRODUCT_USD)})</button>
        {aiPaused && <p className="basis-full text-sm font-bold text-amber-900">AI is paused until you recharge: building is locked. Tell Claude when the credit is back.</p>}
        {budget.reached && <p className="basis-full text-sm font-bold text-amber-900">The monthly AI budget is used up: the brain proposes no paid work until next month, or until you raise it in Results.</p>}
        {never && <p className="basis-full text-sm text-muted-foreground">Import the Taager catalogue first (step 1).</p>}
      </div>}
    </Step>

    <StoreCheck market={market} load={brain.storeCheck} />

    <Step n={3} title="Results" status={b ? "done" : "waiting"} note={b?.headline ?? "No daily report yet. It is written every morning once the store has visitors and orders."}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {stat("Visitors", visits === null ? "—" : visits.toLocaleString("en-US"))}
        {stat("Orders", b?.sold ? String(b.sold.orders_placed) : "—")}
        {stat("Delivered", b?.sold ? String(b.sold.delivered) : "—")}
        {stat("Refused", refused === null ? "—" : String(refused))}
        {stat("Profit", b?.sold ? dollars(Number(b.sold.delivered_profit_usd)) : "—", "from delivered orders")}
      </div>
      <div className="mt-4 rounded-2xl border bg-background p-4">
        <p className="text-sm"><span className="font-extrabold">AI spend</span> · today {dollars(budget.today_microusd / 1e6)} (all stores) · this month <span className="font-extrabold">{dollars(spentUsd)}</span> of {dollars(limitUsd)}{budget.reserved_microusd > 0 ? ` · ${dollars(budget.reserved_microusd / 1e6)} held for work in progress` : ""}</p>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`AI budget used: ${dollars(spentUsd)} of ${dollars(limitUsd)}`}><span className={"block h-full " + (budget.reached ? "bg-destructive" : "bg-primary")} style={{ width: Math.min(100, limitUsd > 0 ? (spentUsd + budget.reserved_microusd / 1e6) / limitUsd * 100 : 100) + "%" }} /></div>
        {budget.reached && <p className="mt-2 text-sm font-bold text-destructive">Budget reached: the brain has stopped all paid work for every store.</p>}
        <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); const v = Number(budgetText); if (!Number.isFinite(v) || v < 0) return; void act("budget", async () => { await brain.setMonthlyBudget(v); setBudgetText(""); return `Monthly AI budget for all five stores set to ${dollars(v)}.`; }); }}>
          <label className="text-xs font-semibold text-muted-foreground">Monthly AI budget for all five stores (US$)
            <input inputMode="decimal" value={budgetText} onChange={(e) => setBudgetText(e.target.value)} placeholder={String(limitUsd)} className="mt-1 block h-10 w-28 rounded-xl border bg-card px-3 text-base text-foreground" /></label>
          <button disabled={!!busy || !budgetText.trim()} className="min-h-10 rounded-xl border px-4 text-sm font-bold disabled:opacity-50">Save</button>
          <button type="button" disabled={!!busy || aiPaused} title={aiPaused ? "AI is paused until you recharge" : undefined} onClick={() => void act("smoke", async () => { const r = await brain.smoke(market); return r.skipped ?? (r.ok ? `The AI answers correctly (test cost ${usd(r.cost_microusd)}).` : "The AI check FAILED: " + (r.error ?? (r.checks ?? []).filter((c) => !c.ok).map((c) => `${c.name}: ${c.detail}`).join("; "))); })} className="ml-auto min-h-10 rounded-xl border px-4 text-sm font-bold disabled:opacity-50">{busy === "smoke" ? "Testing…" : aiPaused ? "AI paused (test locked)" : "Test the AI now (a few cents)"}</button>
        </form>
        {health && <p className="mt-2 text-xs text-muted-foreground">Last health check: {health.ok ? "passed" : "FAILED"} · {new Date(health.checked_at).toLocaleString("en-GB")}</p>}
      </div>
      <div className="mt-4">
        <h3 className="text-sm font-extrabold">What the brain recommends for ads</h3>
        {ads.length ? <ul className="mt-2 space-y-2">{ads.map((a, i) => <li key={i} className="rounded-xl bg-background p-3 text-sm"><p dir="ltr" className="text-left font-bold"><bdi>{a.title}</bdi>{typeof a.show_price_usd === "number" ? <span> · {dollars(a.show_price_usd)}</span> : null}</p><p className="text-muted-foreground">{a.why}</p></li>)}</ul>
          : <p className="mt-1 text-sm text-muted-foreground">Nothing yet: the brain needs real visits and orders before it names products to advertise. It never spends on ads itself.</p>}
      </div>
      <StoreSpeedLine speed={home.store_speed ?? null} />
      <OrderSystem market={market} brain={brain} />
      <TestOrders market={market} orders={home.test_orders ?? []} checkout={home.checkout} visible={home.visible} />
      <button type="button" disabled={!!busy} onClick={() => void load()} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold"><RefreshCw className="h-4 w-4" aria-hidden="true" />Refresh</button>
    </Step>
  </div>;
}

/** Is the store answering shoppers quickly? Green in one line; red with the reason, before a shopper meets it. */
export function StoreSpeedLine({ speed }: { speed: StoreSpeed | null }) {
  if (!speed || speed.visible === false) return null;
  const problems = [
    speed.last_error && speed.last_error_at && Date.now() - Date.parse(speed.last_error_at) < 30 * 60_000 ? `the product list could not be prepared: ${speed.last_error}` : "",
    speed.failed_24h > 0 ? `${speed.failed_24h} shopper page loads got no products in the last 24 hours` : "",
    (speed.build_ms ?? 0) >= 8000 ? `preparing the product list takes ${Math.round((speed.build_ms ?? 0) / 1000)} seconds` : "",
  ].filter(Boolean);
  const saved = speed.last_good_served_24h > 0 ? ` The database was slow ${speed.last_good_served_24h} time${speed.last_good_served_24h === 1 ? "" : "s"} in the last 24 hours; shoppers were shown the last good copy instead of an error.` : "";
  return <div data-store-speed={speed.ok ? "ok" : "problem"} role={speed.ok ? undefined : "alert"} className={"mt-4 rounded-2xl border p-4 text-sm " + (speed.ok ? "bg-background" : "border-destructive/40 bg-destructive/5")}>
    <p><span className="font-extrabold">Store speed</span> · {speed.ok ? <span className="font-bold text-success">good</span> : <span className="font-bold text-destructive">needs attention: tell Claude</span>} · {speed.products} product{speed.products === 1 ? "" : "s"} ready for shoppers{speed.build_ms !== null ? `, prepared in ${speed.build_ms < 1000 ? speed.build_ms + " ms" : (speed.build_ms / 1000).toFixed(1) + " s"}` : ""}{speed.age_seconds !== null ? `, ${speed.age_seconds < 90 ? "just now" : Math.round(speed.age_seconds / 60) + " minutes ago"}` : ""}.</p>
    {problems.length > 0 && <ul className="mt-1 list-disc pl-5 text-destructive">{problems.map((x) => <li key={x}>{x}</li>)}</ul>}
    {saved && <p className="mt-1 text-xs text-muted-foreground">{saved.trim()}</p>}
  </div>;
}
/** The hidden WooCommerce site that passes orders to Taager: linked or not, and a one-click link. */
function OrderSystem({ market, brain }: { market: MarketCode; brain: ReturnType<typeof brainClient> }) {
  const [st, setSt] = useState<WooStatus | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { let live = true; brain.wooStatus(market).then((x) => { if (live) setSt(x); }).catch(() => { if (live) setErr("Could not read the order system's status."); }); return () => { live = false; }; }, [brain, market]);
  const connect = async () => {
    setBusy(true); setErr("");
    try { window.location.assign(await brain.wooConnectUrl(market, window.location.origin + "/admin")); }
    catch { setErr("Could not start the link. Try again in a minute."); setBusy(false); }
  };
  return <div className="mt-4 rounded-2xl border bg-background p-4" data-order-system="">
    <h3 className="text-sm font-extrabold">Order system</h3>
    {st?.connected
      ? <p className="mt-1 text-sm text-muted-foreground"><span className="font-semibold text-emerald-700">Linked.</span> Orders can reach <span dir="ltr">{st.site_url.replace("https://", "")}</span> and, through Taager's plugin there, Taager. Linked {st.connected_at ? new Date(st.connected_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : ""}. Ordering stays off until you switch checkout on.</p>
      : <p className="mt-1 text-sm text-muted-foreground">Not linked yet. One click: WooCommerce on <span dir="ltr">{st?.site_url.replace("https://", "") ?? "the connector site"}</span> asks you to approve, then sends its key straight to our server (nobody copies a key). Sign in to that site first (hPanel → WordPress admin) in this browser.</p>}
    <button type="button" disabled={busy || !st} onClick={() => void connect()} className="mt-3 inline-flex min-h-11 items-center rounded-full border border-primary px-5 text-sm font-bold text-primary disabled:opacity-50" data-connect-woo="">{busy ? "Opening…" : st?.connected ? "Link again" : "Link the order system"}</button>
    {st?.connected && <PickList market={market} brain={brain} />}
    {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
  </div>;
}
/** Copies "ym:<market>:<ids>" for the Taager add bookmarklet: only the store's products not yet on its order site
 *  (9 Dec 2026: the full list of 274 crashed Chrome on Taager's 4,000-card page). The full list if the site cannot be read. */
export function pickListMessage(market: MarketCode, p: TaagerPickList): string {
  const where = `On taager.com (${market.toUpperCase()}), open all products, press the "Taager add all" bookmark and paste.`;
  if (!p.total) return "No product is on the store yet.";
  if (p.site_read && p.missing === 0) return `0 missing: all ${p.total} products are already on the order site. Nothing to do.`;
  if (p.site_read) return `${p.missing} missing (of ${p.total} on the store). Copied their list. ${where}`;
  return `The order site could not be read, so this is the full list: ${p.total} products. Copied. ${where}`;
}
function PickList({ market, brain }: { market: MarketCode; brain: ReturnType<typeof brainClient> }) {
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const copy = async () => {
    setBusy(true); setMsg("Checking which products the order site is missing…");
    try {
      const p = await brain.pickList(market);
      const message = pickListMessage(market, p);
      if (!p.ids.length || (p.site_read && p.missing === 0)) { setMsg(message); return; }
      const text = `ym:${market}:${p.ids.join(",")}`;
      try { await navigator.clipboard.writeText(text); setMsg(message); }
      catch { setMsg(message.replace(" Copied their list.", "").replace(" Copied.", "")); window.prompt("Copy this list, then paste it into the Taager add bookmark:", text); }
    } catch { setMsg("Could not read the store's products. Try again."); }
    finally { setBusy(false); }
  };
  return <div className="mt-3">
    <button type="button" disabled={busy} onClick={() => void copy()} className="inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-bold disabled:opacity-50" data-copy-picks="">{busy ? "Checking…" : "Copy the store's products for Taager"}</button>
    {msg && <p className="mt-2 text-sm text-muted-foreground" data-pick-message="">{msg}</p>}
  </div>;
}
const WOULD: Record<TestOrder["would_do"], string> = {
  allow: "A real order would go to Taager, and Taager would call the customer to confirm.",
  confirm_whatsapp: "A real order would wait for the customer's WhatsApp confirmation first (this phone had one undelivered order).",
  hold: "A real order would be held for you to look at before it goes to Taager.",
  refuse: "A real order would be politely refused (this phone has two undelivered orders).",
};
const HOLD_WHY: Record<string, string> = { invalid_name: "the name looks like a test or is not a name", duplicate_order: "the same basket from the same phone in the last 24 hours", too_many_orders_phone: "three or more orders from this phone in an hour", too_many_orders_browser: "four or more orders from this browser in an hour" };
/** The owner's own test orders: what was ordered, the total, and what a real order would have done next. Kept 7 days. */
export function TestOrders({ market, orders, checkout, visible }: { market: MarketCode; orders: TestOrder[]; checkout: boolean; visible: boolean }) {
  return <div className="mt-4 rounded-2xl border bg-background p-4" data-test-orders="">
    <h3 className="text-sm font-extrabold">Test orders</h3>
    <p className="mt-1 text-sm text-muted-foreground">{visible
      ? <>Try the store as a shopper: open it <span className="font-semibold text-foreground">from this link, in this tab</span>, add a product, and send the order. While you are signed in here your order is a test: it is priced and checked exactly like a real one, it is <span className="font-semibold text-foreground">never sent to Taager</span>, never counted, and it is deleted after 7 days. Nothing personal is kept. {checkout ? "Ordering is on for shoppers." : "Shoppers cannot order yet (your switch); they see a calm note in the cart."}</>
      : "Switch \u201cStore visible to visitors\u201d on first: a hidden store takes no test orders."}</p>
    {visible && <a href={"/" + market} className="mt-3 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground" data-open-store-test="">Open the store to place a test order</a>}
    {orders.length > 0 ? <ul className="mt-3 divide-y text-sm">{orders.map((o) => <li key={o.order_number} className="py-2.5">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-bold" dir="ltr">{o.order_number}</span><span className="text-muted-foreground">{new Date(o.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</span></p>
      <p dir="rtl" lang="ar" className="mt-0.5 text-right">{(o.products ?? []).map((p, i) => <span key={i}>{i > 0 ? "، " : ""}<bdi>{p.title}</bdi>{p.quantity > 1 ? <span dir="ltr"> ×{p.quantity}</span> : null}</span>)}</p>
      <p className="mt-0.5"><span className="font-semibold">{dollars(Number(o.total_usd))}</span> at the door · {WOULD[o.would_do] ?? o.would_do}{o.would_do === "hold" && o.would_reasons.length ? ` Reason: ${o.would_reasons.map((r) => HOLD_WHY[r] ?? r).join("; ")}.` : ""}</p>
      <p className="text-xs text-muted-foreground">Deleted automatically on {new Date(o.deleted_at).toLocaleDateString("en-GB", { dateStyle: "medium" })}.</p>
    </li>)}</ul> : visible ? <p className="mt-3 text-sm text-muted-foreground">No test order in the last 7 days.</p> : null}
  </div>;
}
