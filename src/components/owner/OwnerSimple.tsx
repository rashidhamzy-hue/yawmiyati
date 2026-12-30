// The owner's short page (/admin, 26 Dec 2026; today, cases and money added 28 Dec). In this order: is it in sync, what
// needs me now, orders and money, open cases, the stores, orders of the week, the sync; lists and Settings are folded. No approval queue, no builds, no budgets, no reports: the owner never approves products, prices or
// offers, and a technical problem is one line for Claude. Stores are read one after another (never five at once), and a
// figure that could not be read says "not available".
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { brainClient, type OrderQuality } from "@/lib/store/brain-client";
import type { MarketCode } from "@/lib/store/markets";
import { ownerPagesClient } from "@/lib/store/owner-pages-client";
import { OwnerAlert, orderingQuestion, orderingRefused } from "@/components/owner/OwnerSwitches";
import { DeskCases, DeskFigures, DeskMoreLists, useDesk } from "@/components/owner/OwnerDesk";
import { OwnerStock, OwnerStockSettings } from "./OwnerStock";
import { OwnerTelegram } from "@/components/owner/OwnerTelegram";
import { OwnerAds, OwnerRates } from "@/components/owner/OwnerAds";
import { OwnerTracking } from "@/components/owner/OwnerTracking";
import { OwnerNotSent } from "./OwnerNotSent";
import { OwnerOrderSafety } from "@/components/owner/OwnerOrderSafety";
import { heldWhy } from "@/lib/store/held-reasons";
import { TaagerImport } from "@/components/owner/TaagerImport";
import { type SyncCheck, syncWords } from "../../../supabase/functions/_shared/owner/in-sync";
import { addAllBlocks, ago, buildTasks, caseTask, claudeMessage, claudeProblems, missingCount, NOT_AVAILABLE, ordersSummary, storeRow, STORE_NAME, STORE_ORDER, taagerUrl, type StoreRead, type Task } from "@/lib/store/owner-simple";

type Props = { origin: string; publicKey: string; token: string };
type Reads = Partial<Record<MarketCode, StoreRead>>;
const card = "rounded-card border bg-card px-4 py-2.5";
const heading = "text-base font-extrabold";

/** One part failing to draw never blanks the page, and never unmounts the Live link beside it. */
class Part extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() { return this.state.failed ? <p role="alert" className={card + " text-sm text-destructive"}>This part could not be shown. Reload the page; if it stays, tell Claude.</p> : this.props.children; }
}

async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; }
  catch { window.prompt("Copy this text:", text); return false; }
}

export function OwnerSimple({ origin, publicKey, token }: Props) {
  const brain = useMemo(() => brainClient(origin, publicKey, token), [origin, publicKey, token]);
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [desk, readDesk] = useDesk(pages);
  const [reads, setReads] = useState<Reads>({});
  const [queues, setQueues] = useState<Partial<Record<MarketCode, OrderQuality["queue"]>>>({});
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [checks, setChecks] = useState<SyncCheck[] | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const alive = useRef(true), run = useRef(0);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const load = useCallback(async () => {
    const mine = ++run.current;
    setLoading(true);
    // One store at a time: five together once timed the database out.
    for (const market of STORE_ORDER) {
      const read: StoreRead = { market, home: null, orders: null, held: null, failed: [] };
      let queue: OrderQuality["queue"] | undefined;
      try { read.home = await brain.home(market); } catch (e) { read.failed.push("the store's status could not be read (" + String((e as Error).message ?? e).slice(0, 120) + ")"); }
      // Only products Taager still has can be added; before the update of 29 December this is not known and nothing changes.
      if (missingCount(read.home) > 0) read.missing = await pages.missing(market).then((m) => ({ to_add: m.to_add, gone_ids: m.gone_ids ?? [] })).catch(() => null);
      if (read.home?.checkout) {
        await Promise.all([
          brain.orderStatusReport(market, 7).then((r) => { read.orders = r; }).catch((e) => { read.failed.push("the week's orders could not be read (" + String((e as Error).message ?? e).slice(0, 120) + ")"); }),
          brain.orderQuality(market).then((q) => { queue = q.queue ?? []; read.held = queue.length; }).catch((e) => { read.failed.push("held orders could not be read (" + String((e as Error).message ?? e).slice(0, 120) + ")"); }),
        ]);
      }
      if (!alive.current || mine !== run.current) return;
      setReads((r) => ({ ...r, [market]: read }));
      setQueues((q) => ({ ...q, [market]: queue }));
    }
    const compared = await pages.inSync().then((c) => (Array.isArray(c) ? c : null)).catch(() => null);
    if (alive.current && mine === run.current) { setChecks(compared); setLoading(false); setNow(Date.now()); }
  }, [brain, pages]);
  useEffect(() => { void load(); }, [load]);
  // A finished sync changes "last sync" and what is hidden: read again at once.
  useEffect(() => { const again = () => void load(); window.addEventListener("yawmiyati:taager-sync-imported", again); return () => window.removeEventListener("yawmiyati:taager-sync-imported", again); }, [load]);

  const stores = STORE_ORDER.map((m) => reads[m]).filter((r): r is StoreRead => !!r);
  const { tasks, more } = useMemo(() => buildTasks(stores, desk && typeof desk === "object" ? caseTask(desk) : null), [reads, desk]); // eslint-disable-line react-hooks/exhaustive-deps
  const problems = useMemo(() => claudeProblems(stores), [reads]); // eslint-disable-line react-hooks/exhaustive-deps
  const nothingRead = !loading && stores.length === STORE_ORDER.length && stores.every((s) => !s.home);
  const orders = ordersSummary(stores);
  const unread = loading ? [] : stores.filter((s) => !s.home).map((s) => STORE_NAME[s.market]);

  // "Copy block": the ids are read when the owner asks (the order site is looked at then), in blocks of at most 50.
  const [blocks, setBlocks] = useState<Partial<Record<MarketCode, { list: string[]; next: number }>>>({});
  async function copyBlock(market: MarketCode) {
    if (busy) return;
    setBusy("copy:" + market); setNote("");
    try {
      let b = blocks[market];
      if (!b || b.next >= b.list.length) {
        const p = await brain.pickList(market);
        if (!p.site_read) { setNote(`${STORE_NAME[market]}: the order site could not be read just now. Try again in a few minutes.`); return; }
        const gone = new Set(reads[market]?.missing?.gone_ids ?? []), list = addAllBlocks(market, p.ids.filter((id) => !gone.has(id)));
        if (!list.length) { setNote(`${STORE_NAME[market]}: every product is on the order site now. Nothing to copy.`); void load(); return; }
        b = { list, next: 0 };
      }
      const n = b.next + 1, total = b.list.length;
      const copied = await copyText(b.list[b.next]!);
      setBlocks((x) => ({ ...x, [market]: { list: b!.list, next: n } }));
      setNote(`${STORE_NAME[market]}: block ${n} of ${total} ${copied ? "copied" : "shown"}. Open taager.com/${market}, press "Taager add all" and paste.${n < total ? ` Then come back for block ${n + 1}.` : " That was the last block."}`);
    } catch { setNote(`${STORE_NAME[market]}: the list could not be read. Try again in a few minutes.`); }
    finally { if (alive.current) setBusy(""); }
  }
  const blockLabel = (m: MarketCode) => { const b = blocks[m]; return b && b.next < b.list.length ? `Copy block ${b.next + 1} of ${b.list.length}` : "Copy block"; };

  async function act(key: string, question: string, fn: () => Promise<unknown>, done: string) {
    if (busy || !window.confirm(question)) return;
    setBusy(key); setNote("");
    try { await fn(); if (alive.current) setNote(done); await load(); }
    catch (e) { if (alive.current) setNote(orderingRefused(e) ?? "That did not work. Nothing was changed. Try again, or tell Claude."); }
    finally { if (alive.current) setBusy(""); }
  }

  const taskButton = (t: Task) => t.kind === "missing" && t.market
    ? <button type="button" data-copy-block={t.market} disabled={!!busy} onClick={() => void copyBlock(t.market!)} className="btn-primary btn-compact shrink-0">{busy === "copy:" + t.market ? "Checking…" : blockLabel(t.market)}</button>
    : t.kind === "order" ? <a href={t.href ?? "#orders"} className="btn-primary btn-compact shrink-0">{t.button}</a>
    : <a href={t.href ?? "#"} target="_blank" rel="noreferrer" className="btn-primary btn-compact shrink-0">{t.button}</a>;

  return <div className="space-y-2.5" data-owner-simple="">
    <Part><section aria-labelledby="do-now" className={card + (tasks.length || nothingRead ? " border-gold/60 bg-gold-soft" : "")}>
      <h2 id="do-now" className={heading}>Do this now</h2>
      {nothingRead ? <div role="alert" className="mt-1 flex flex-wrap items-center gap-3 text-sm"><p className="min-w-0 flex-1 basis-60">Your stores could not be read. Check your internet connection, then try again. The Taager sync below still works.</p>
          <button type="button" onClick={() => { void load(); void readDesk(); }} className="btn-primary btn-compact shrink-0">Try again</button></div>
        : loading && !tasks.length ? <p role="status" className="mt-1 text-sm text-muted-foreground">Checking your five stores…</p>
        : tasks.length === 0 ? (unread.length ? <p className="mt-1 text-sm" data-unread="">Nothing to do in the stores that could be read. {unread.join(" and ")} could not be read: press Refresh in a minute.</p> : <p className="mt-1 text-sm" data-nothing-to-do="">Nothing to do today.</p>)
        : <ol className="mt-1 divide-y divide-gold/40">{tasks.map((t, i) => <li key={t.key} data-task={t.kind} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 text-sm">
            <p className="min-w-0 flex-1 basis-60"><span className="mr-2 font-extrabold">{i + 1}.</span>{t.text}{t.kind === "missing" && t.market ? <> <a href={taagerUrl(t.market)} target="_blank" rel="noreferrer" className="font-semibold underline">taager.com/{t.market}</a>.</> : null}{t.next ? " " + t.next : null}</p>
            {taskButton(t)}
          </li>)}</ol>}
      {more > 0 && <p className="text-xs text-gold-foreground">{more} more after these.</p>}
      {problems.length > 0 && <p className="mt-2 flex flex-wrap items-center gap-3 border-t border-border pt-2 text-sm" data-for-claude="">
        <span className="min-w-0 flex-1 basis-60">Claude has something to fix. You do not need to do anything else.</span>
        <button type="button" onClick={() => void copyText(claudeMessage(problems, Date.now())).then((ok) => setNote(ok ? "Copied. Paste it into your chat with Claude." : ""))} className="btn-outline btn-compact shrink-0">Copy for Claude</button>
      </p>}
      {note && <p role="status" className="mt-1 text-sm font-semibold">{note}</p>}
    </section></Part>

    <Part><OwnerNotSent pages={pages} /></Part>

    <Part><section aria-labelledby="today-h" className={card} data-today="">
      <h2 id="today-h" className={heading}>Today</h2>
      {checks && checks.length > 0 && <InSync checks={checks} now={now} />}
      <DeskFigures desk={desk} />
    </section></Part>
    <Part><DeskCases desk={desk} pages={pages} reload={readDesk} /></Part>
    <Part><OwnerStock pages={pages} /></Part>

    <Part><section aria-labelledby="your-stores" className={card}>
      <div className="flex items-center justify-between gap-3"><h2 id="your-stores" className={heading}>Your stores</h2>
        <button type="button" onClick={() => { void load(); void readDesk(); }} disabled={loading} className="text-sm font-semibold text-primary underline disabled:opacity-50">{loading ? "Reading…" : "Refresh"}</button></div>
      <table className="mt-1 hidden w-full text-left text-sm sm:table">
        <thead className="text-xs text-muted-foreground"><tr><th className="py-1 font-semibold">Store</th><th className="font-semibold">Products shown</th><th className="font-semibold">Last sync</th><th className="font-semibold">Orders, 7 days</th><th className="font-semibold">Delivered</th><th className="font-semibold">Profit</th></tr></thead>
        <tbody>{STORE_ORDER.map((m) => { const s = reads[m]; if (!s) return <tr key={m} className="border-t"><td className="py-0.5 font-bold">{STORE_NAME[m]}</td><td colSpan={5} className="text-muted-foreground">Reading…</td></tr>;
          const r = storeRow(s, now);
          return <tr key={m} data-store-row={m} className="border-t">
            <td className="py-0.5 font-bold">{r.name}</td>
            <td className={r.hidden ? "font-semibold text-gold-foreground" : ""}>{r.products}</td>
            <td className={r.syncWarn ? "font-semibold text-destructive" : ""}>{r.lastSync}</td>
            {r.ordering === false ? <td colSpan={3} className="text-muted-foreground">Ordering is off</td> : <><td>{r.orders}</td><td>{r.delivered}</td><td>{r.profit}</td></>}
          </tr>; })}</tbody>
      </table>
      <ul className="mt-1 divide-y text-sm sm:hidden">{STORE_ORDER.map((m) => { const s = reads[m]; if (!s) return <li key={m} className="py-1.5"><b>{STORE_NAME[m]}</b> <span className="text-muted-foreground">Reading…</span></li>;
        const r = storeRow(s, now);
        return <li key={m} data-store-card={m} className="py-1.5">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3"><b>{r.name}</b><span className={r.hidden ? "font-semibold text-gold-foreground" : ""}>{r.products === NOT_AVAILABLE ? "Products " + NOT_AVAILABLE : r.hidden ? "Hidden" : r.products + " products shown"}</span></p>
          {!s.home ? <p className="text-xs text-muted-foreground">Last sync, orders and profit: {NOT_AVAILABLE}</p> : <p className="text-xs text-muted-foreground"><span className={r.syncWarn ? "font-semibold text-destructive" : ""}>Last sync {r.lastSync}</span> · {r.ordering === false ? "Ordering is off" : `Orders ${r.orders} · Delivered ${r.delivered} · Profit ${r.profit}`}</p>}
        </li>; })}</ul>
    </section></Part>

    <Part><section aria-labelledby="taager-sync" className={card}>
      <h2 id="taager-sync" className={heading}>Taager sync</h2>
      <TaagerImport variant="link" market="sa" origin={origin} publicKey={publicKey} token={token} />
    </section></Part>

    {orders.launched && <Part><section id="orders" aria-labelledby="orders-h" className={card + " scroll-mt-4"}>
      <div className="flex flex-wrap items-baseline gap-x-4"><h2 id="orders-h" className={heading}>Orders <span className="text-sm font-normal text-muted-foreground">· last 7 days</span></h2>
</div>
      <>
        <ul className="mt-1 space-y-1 text-sm">{orders.lines.map((l) => <li key={l.market} data-orders-line={l.market}><b>{l.name}:</b> {l.text}</li>)}</ul>
        {orders.off.length > 0 && <p className="mt-1 text-xs text-muted-foreground">Ordering is off in {orders.off.join(", ")}.</p>}
        {STORE_ORDER.map((m) => (queues[m] ?? []).map((q) => <div key={q.id} data-held-order="" className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-gold/60 bg-gold-soft px-3 py-2 text-sm">
          <p className="min-w-0 flex-1 basis-60"><b>{STORE_NAME[m]}, order {q.order_ref}</b> is held because {heldWhy(q.reasons)}.</p>
          <button type="button" disabled={!!busy} onClick={() => void act("order:" + q.id, `Send order ${q.order_ref} to Taager? Taager will call the customer and ship it.`, () => brain.orderQueueDecide(m, q.id, "released"), `Order ${q.order_ref} was sent on to Taager.`)} className="btn-primary btn-compact">Send to Taager</button>
          <button type="button" disabled={!!busy} onClick={() => void act("order:" + q.id, `Cancel order ${q.order_ref}? It will not be sent to Taager.`, () => brain.orderQueueDecide(m, q.id, "cancelled"), `Order ${q.order_ref} was cancelled.`)} className="btn-outline btn-compact">Cancel order</button>
        </div>))}
      </>
    </section></Part>}

    <Part><DeskMoreLists desk={desk} pages={pages} reload={readDesk} /></Part>

    <Part><details className={card} data-settings="" onToggle={(e) => { if (e.currentTarget.open) setSettingsOpen(true); }}>
      <summary className="cursor-pointer text-base font-extrabold">Settings</summary>
      <ul className="mt-2 divide-y text-sm">{STORE_ORDER.map((m) => { const h = reads[m]?.home;
        return <li key={m} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
          <b className="w-28">{STORE_NAME[m]}</b>
          {!h ? <span className="text-muted-foreground">{NOT_AVAILABLE}</span> : <>
            <span className="min-w-0 flex-1 basis-40">Shown to visitors: <b>{h.visible ? "yes" : "no"}</b> · Ordering: <b>{h.checkout ? "on" : "off"}</b></span>
            <button type="button" data-show-hide={m} disabled={!!busy} onClick={() => void act("show:" + m,
              h.visible ? `Hide the ${STORE_NAME[m]} store?\n\nVisitors will see no products there until you show it again.` : `Show the ${STORE_NAME[m]} store to visitors now?\n\nThey will see its published products. Ordering does not change.`,
              () => brain.setRelease(m, !h.visible), h.visible ? `${STORE_NAME[m]} is hidden from visitors.` : `${STORE_NAME[m]} is shown to visitors.`)} className="btn-outline btn-compact">{h.visible ? "Hide store" : "Show store"}</button>
            <button type="button" data-ordering={m} disabled={!!busy} onClick={() => void act("ordering:" + m, orderingQuestion(STORE_NAME[m], h.checkout), () => pages.setOrdering(m, !h.checkout),
              `Ordering is ${h.checkout ? "off" : "on"} in ${STORE_NAME[m]}.`)} className={"btn-outline btn-compact" + (h.checkout ? " btn-danger" : "")}>{h.checkout ? "Stop ordering" : "Start ordering"}</button>
          </>}
        </li>; })}</ul>
      {settingsOpen && <OwnerTelegram pages={pages} />}
      {settingsOpen && <OwnerAlert pages={pages} />}
      {settingsOpen && <OwnerStockSettings pages={pages} />}
      {settingsOpen && <OwnerOrderSafety pages={pages} />}
      {settingsOpen && <OwnerAds pages={pages} />}
      {settingsOpen && <OwnerTracking pages={pages} />}
      {settingsOpen && <OwnerRates pages={pages} />}
    </details></Part>
  </div>;
}

/** Do the five stores show what Taager has? The last comparison, with the reason where they do not. */
function InSync({ checks, now }: { checks: SyncCheck[]; now: number }) {
  const said = syncWords(checks), oldest = checks.map((c) => c.at).sort()[0];
  return <div data-in-sync={said.ok ? "yes" : "no"} className="mt-1 text-sm">
    <p className={said.ok ? "" : "font-semibold text-destructive"}>{said.head} <span className="text-xs font-normal text-muted-foreground">· checked {ago(oldest, now)}</span></p>
    {said.lines.length > 0 && <ul className="mt-1 space-y-1">{said.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
    {said.claude && <p className="mt-1 text-xs text-muted-foreground">Tell Claude.</p>}
  </div>;
}
