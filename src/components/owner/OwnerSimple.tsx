// The owner's Home (/admin, 26 Dec 2026; one of six pages since 30 Dec): what needs me now, today's orders, one line per store. No
// approval queue, no builds, no budgets: the owner never approves products, prices or offers, and a technical problem is one line for
// Claude. Stores are read one after another (useStoreReads.ts), and a figure that could not be read says "not available".
import { useEffect, useMemo, useState } from "react";
import { brainClient } from "@/lib/store/brain-client";
import type { MarketCode } from "@/lib/store/markets";
import { NOT_READY, ownerPagesClient, type StockStore } from "@/lib/store/owner-pages-client";
import { card, copyText, heading, muted, Part, useAct } from "@/components/owner/owner-parts";
import { useDesk } from "@/components/owner/OwnerDesk";
import { OwnerHeld } from "@/components/owner/OwnerHeld";
import { OwnerOldRate } from "@/components/owner/OwnerOldRate";
import { OwnerPause } from "@/components/owner/OwnerPause";
import { OwnerToday } from "@/components/owner/OwnerMaster";
import { OwnerStop } from "@/components/owner/OwnerStop";
import { OwnerProblems } from "@/components/owner/OwnerProblems";
import { OwnerNotSent } from "@/components/owner/OwnerNotSent";
import { TaagerImport } from "@/components/owner/TaagerImport";
import { useStoreReads } from "@/components/owner/useStoreReads";
import { addAllBlocks, buildTasks, caseTask, cataloguePaused, claudeMessage, claudeProblems, deskTotals, homeLine, NOT_AVAILABLE, STORE_NAME, STORE_ORDER, taagerUrl, type StoreRead, type Task } from "@/lib/store/owner-simple";

type Props = { origin: string; publicKey: string; token: string };

export function OwnerSimple({ origin, publicKey, token }: Props) {
  const brain = useMemo(() => brainClient(origin, publicKey, token), [origin, publicKey, token]);
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [desk, readDesk] = useDesk(pages);
  const { reads, checks, loading, now, load } = useStoreReads(brain, pages);
  const { busy, setBusy, note, setNote } = useAct(load);

  const stores = STORE_ORDER.map((m) => reads[m]).filter((r): r is StoreRead => !!r);
  const ready = desk !== null && typeof desk === "object" ? desk : null, today = ready ? deskTotals(ready) : null;
  // Orders Taager cannot fill and what sells too fast: one read for all stores, after the stores themselves.
  const [stock, setStock] = useState<StockStore[] | null>(null);
  useEffect(() => { if (loading) return; let alive = true; pages.stock().then((s) => { if (alive) setStock(Array.isArray(s) ? s : null); }).catch(() => { if (alive) setStock(null); }); return () => { alive = false; }; }, [pages, loading]);
  const [notSent, setNotSent] = useState(0); // orders that did not reach the order site; their block is under this one
  const [held, setHeld] = useState(0); // Taager files and prices that wait for a yes or no; their block is under this one too
  const refresh = () => { void load(); void readDesk(); };
  const { tasks, more } = useMemo(() => buildTasks(stores, ready ? caseTask(ready) : null, { stock, checks }), [reads, desk, stock, checks]); // eslint-disable-line react-hooks/exhaustive-deps
  const problems = useMemo(() => claudeProblems(stores, checks), [reads, checks]); // eslint-disable-line react-hooks/exhaustive-deps
  const nothingRead = !loading && stores.length === STORE_ORDER.length && stores.every((s) => !s.home);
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
    finally { setBusy(""); }
  }
  const blockLabel = (m: MarketCode) => { const b = blocks[m]; return b && b.next < b.list.length ? `Copy block ${b.next + 1} of ${b.list.length}` : "Copy block"; };

  const taskButton = (t: Task) => t.kind === "missing" && t.market
    ? <button type="button" data-copy-block={t.market} disabled={!!busy} onClick={() => void copyBlock(t.market!)} className="btn-primary btn-compact shrink-0">{busy === "copy:" + t.market ? "Checking…" : blockLabel(t.market)}</button>
    : t.kind === "order" ? <a href={t.href ?? "/admin/orders"} className="btn-primary btn-compact shrink-0">{t.button}</a>
    : <a href={t.href ?? "#"} target="_blank" rel="noreferrer" className="btn-primary btn-compact shrink-0">{t.button}</a>;

  return <div className="space-y-2.5" data-owner-simple="">
    <Part><section aria-labelledby="do-now" className={card + (tasks.length || nothingRead ? " border-gold/60 bg-gold-soft" : "")}>
      <h2 id="do-now" className={tasks.length || nothingRead ? heading : "sr-only"}>Do this now</h2>
      {nothingRead ? <div role="alert" className="mt-1 flex flex-wrap items-center gap-3 text-sm"><p className="min-w-0 flex-1 basis-60">Your stores could not be read. Check your internet connection, then try again. The Taager sync still works.</p>
          <button type="button" onClick={refresh} className="btn-primary btn-compact shrink-0">Try again</button></div>
        : loading && !tasks.length ? <p role="status" className="mt-1 text-sm text-muted-foreground">Checking your five stores…</p>
        : tasks.length === 0 ? (unread.length ? <p className="mt-1 text-sm" data-unread="">Nothing needs you in the stores that could be read. {unread.join(" and ")} could not be read: press Refresh in a minute.</p> : notSent + held > 0 ? <p className="mt-1 text-sm" data-only-below="">Only what stands below needs you.</p> : <p className="mt-1 text-sm" data-nothing-to-do=""><b>Nothing needs you right now.</b> Enjoy your day.</p>)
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

    <Part><OwnerToday pages={pages} /></Part>
    <Part><OwnerPause pages={pages} paused={cataloguePaused(stores)} after={load} /></Part>
    <Part><OwnerProblems pages={pages} /></Part>
    <Part><OwnerNotSent pages={pages} onRows={setNotSent} /></Part>
    <Part><OwnerHeld pages={pages} onRows={setHeld} /></Part>
    <Part><OwnerOldRate pages={pages} /></Part>

    <Part><section aria-labelledby="today-h" className={card} data-today="">
      <h2 id="today-h" className={heading}>Today's orders</h2>
      {!today ? <p className={"mt-1 text-sm " + muted} data-desk-off="">{desk === null ? "Reading…" : desk === "not_ready" ? NOT_READY + "." : "Today's orders could not be read. Press Refresh in a minute."}</p>
        : !today.taking && !today.orders && !today.onWay ? <p className="mt-1 text-sm" data-figure="orders">Ordering is off in every store.</p>
        : <p className="mt-1 flex items-baseline gap-3" data-figure="orders"><span className="text-3xl font-extrabold leading-10 text-primary">{today.orders.toLocaleString("en-US")}</span><span className={"text-sm " + muted}>{today.onWay.toLocaleString("en-US")} on the way to customers</span></p>}
    </section></Part>

    <Part><section aria-labelledby="your-stores" className={card}>
      <div className="flex items-center justify-between gap-3"><h2 id="your-stores" className={heading}>Your stores</h2>
        <button type="button" onClick={refresh} disabled={loading} className="min-h-11 px-2 text-sm font-semibold text-primary underline disabled:opacity-50">{loading ? "Reading…" : "Refresh"}</button></div>
      <table className="w-full table-fixed text-left text-sm tabular-nums">
        <thead className={"text-xs " + muted}><tr><th className="w-[34%] py-1 font-semibold">Store</th><th className="w-[30%] font-semibold">Now</th><th className="text-right font-semibold">Products</th><th className="text-right font-semibold">Today</th></tr></thead>
        <tbody>{STORE_ORDER.map((m) => { const s = reads[m], line = s ? homeLine(s, ready?.stores.find((x) => x.store === m)?.orders_today ?? null) : null;
          return <tr key={m} data-store-row={m} className="border-t"><th scope="row" className="py-2.5 font-bold">{STORE_NAME[m]}</th>
            {!line ? <td colSpan={3} className={muted}>Reading…</td> : <><td className={line.state === "Open" ? "font-semibold text-success" : line.state === "Hidden" || line.state === NOT_AVAILABLE ? "font-semibold text-destructive" : muted}>{line.state}</td><td className="text-right">{line.products}</td><td className="text-right">{line.today}</td></>}</tr>; })}</tbody>
      </table>
      {!loading && <OwnerStop pages={pages} after={load} state={Object.fromEntries(STORE_ORDER.map((m) => [m, reads[m]?.home ? !!reads[m]!.home!.checkout : null])) as Record<MarketCode, boolean | null>} />}
    </section></Part>

    <LiveLink origin={origin} publicKey={publicKey} token={token} />
  </div>;
}

/** The sync bookmark opens /admin#taager-link and sends here. The link listens from the start; it is seen only when a sync is coming. */
function LiveLink(signIn: Props) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const look = () => { if (window.location.hash === "#taager-link") setSeen(true); };
    const heard = (e: MessageEvent) => { if (/^https:\/\/(www\.)?taager\.com$/.test(e.origin)) setSeen(true); };
    look(); window.addEventListener("hashchange", look); window.addEventListener("message", heard);
    return () => { window.removeEventListener("hashchange", look); window.removeEventListener("message", heard); };
  }, []);
  return <Part><section id="taager-link" aria-labelledby="taager-sync" hidden={!seen} className={card}>
    <h2 id="taager-sync" className={heading}>Taager sync</h2>
    <TaagerImport variant="link" market="sa" {...signIn} />
  </section></Part>;
}
