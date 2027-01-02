// The owner's Today (/admin, 26 Dec 2026; new in session M8): a question to the Master, ONE list of what to do today, four numbers, what is wrong, one line
// per store and the big stop. The list joins what the stores say with the Master's tasks by the clock (owner-day.ts), so the two never contradict. No approval queue, no builds, no budgets: the owner never approves products, prices or offers, and a technical problem is one line for
// Claude. Stores are read one after another (useStoreReads.ts), and a figure that could not be read says "not available".
import { useCallback, useEffect, useMemo, useState } from "react";
import { brainClient } from "@/lib/store/brain-client";
import type { MarketCode } from "@/lib/store/markets";
import { ownerPagesClient, type MasterState, type MasterToday, type StockStore } from "@/lib/store/owner-pages-client";
import { card, copyText, heading, muted, Part, useAct } from "@/components/owner/owner-parts";
import { useDesk } from "@/components/owner/OwnerDesk";
import { OwnerHeld } from "@/components/owner/OwnerHeld";
import { OwnerOldRate } from "@/components/owner/OwnerOldRate";
import { OwnerPause } from "@/components/owner/OwnerPause";
import { ChatStart } from "@/components/owner/OwnerChat";
import { DayClock } from "@/components/owner/DayClock";
import { Numbers } from "@/components/owner/Numbers";
import { dayLine, dayOf, keepTicks, ownTask, readTicks } from "@/lib/store/owner-day";
import { OwnerStop } from "@/components/owner/OwnerStop";
import { OwnerProblems } from "@/components/owner/OwnerProblems";
import { TaagerImport } from "@/components/owner/TaagerImport";
import { PageLink } from "@/components/owner/page-link";
import { useStoreReads } from "@/components/owner/useStoreReads";
import { addAllBlocks, buildTasks, caseTask, cataloguePaused, claudeMessage, claudeProblems, homeLine, NOT_AVAILABLE, STORE_NAME, STORE_ORDER, taagerUrl, type StoreRead, type Task } from "@/lib/store/owner-simple";

type Props = { origin: string; publicKey: string; token: string };

export function OwnerSimple({ origin, publicKey, token }: Props) {
  const brain = useMemo(() => brainClient(origin, publicKey, token), [origin, publicKey, token]);
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [desk, readDesk] = useDesk(pages);
  const { reads, checks, loading, now, load } = useStoreReads(brain, pages);
  const { busy, setBusy, note, setNote } = useAct(load);

  const stores = STORE_ORDER.map((m) => reads[m]).filter((r): r is StoreRead => !!r);
  const ready = desk !== null && typeof desk === "object" ? desk : null;
  // Orders Taager cannot fill and what sells too fast: one read for all stores, after the stores themselves.
  const [stock, setStock] = useState<StockStore[] | null>(null);
  useEffect(() => { if (loading) return; let alive = true; pages.stock().then((s) => { if (alive) setStock(Array.isArray(s) ? s : null); }).catch(() => { if (alive) setStock(null); }); return () => { alive = false; }; }, [pages, loading]);
  // Orders that did not reach the order site: how many; their block is on the Orders page.
  const [unsent, setUnsent] = useState(0);
  useEffect(() => { let alive = true; const look = () => pages.notSent().then((r) => { if (alive) setUnsent(Array.isArray(r) ? r.length : 0); }).catch(() => undefined);
    void look(); const t = setInterval(() => { if (!document.hidden) void look(); }, 60_000); return () => { alive = false; clearInterval(t); }; }, [pages]);
  const [held, setHeld] = useState(0); // Taager files and prices that wait for a yes or no; their block is under this one too
  const [wrong, setWrong] = useState(0); // problems of the watcher; their block is under this one too
  // The Master's kept page and its list of the day: both are ready answers, so they stand there long before the five stores have been read.
  const [state, setState] = useState<MasterState | null>(null), [plan, setPlan] = useState<MasterToday | null>(null), [done, setDone] = useState<ReadonlySet<string>>(new Set()), [planRead, setPlanRead] = useState(false);
  const readMaster = useCallback(async () => {
    const [s, t] = await Promise.all([pages.master<MasterState>("state").catch(() => null), pages.master<MasterToday>("today").catch(() => null)]);
    setState(s && typeof s === "object" && s.stores ? s : null); const list = t && Array.isArray(t.tasks) ? t : null; setPlan(list); setPlanRead(true); if (list) setDone(readTicks(list.day));
  }, [pages]);
  useEffect(() => { void readMaster(); }, [readMaster]);
  const refresh = () => { void load(); void readDesk(); void readMaster(); };
  // A tick: on the Master's own list the database keeps it; a task by the clock is ticked on this device for today.
  async function tick(ref: string) {
    const on = !done.has(ref), own = ownTask(ref), next = new Set(done); if (on) next.add(ref); else next.delete(ref);
    setDone(next); setNote("");
    if (own !== null) try { await pages.masterTask(own, on ? "done" : "open"); } catch { setDone(done); setNote("The tick was not saved. Try again in a minute."); return; }
    if (plan) keepTicks(plan.day, next);
  }
  const { tasks, more } = useMemo(() => buildTasks(stores, ready ? caseTask(ready) : null, { stock, checks, unsent }), [reads, desk, stock, checks, unsent]); // eslint-disable-line react-hooks/exhaustive-deps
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
    : t.kind === "order" ? <PageLink href={t.href ?? "/admin/orders"} className="btn-primary btn-compact shrink-0">{t.button}</PageLink>
    : <a href={t.href ?? "#"} target="_blank" rel="noreferrer" className="btn-primary btn-compact shrink-0">{t.button}</a>;

  const day = dayOf(tasks, more, plan, done), reading = !planRead || (loading && !tasks.length), urgent = tasks.length > 0 || nothingRead;
  const date = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", weekday: "long", day: "numeric", month: "long" }).format(new Date(now));
  return <div className="grid gap-3 md:grid-cols-2" data-owner-simple="">
    <div className="flex items-center justify-between gap-3 md:col-span-2"><h1 className="text-xl font-extrabold">Today <span className={"text-sm font-normal " + muted}>{date}</span></h1>
      <button type="button" onClick={refresh} disabled={loading} className="min-h-11 px-2 text-sm font-semibold text-primary underline disabled:opacity-50">{loading ? "Reading…" : "Refresh"}</button></div>
    <div className="md:col-span-2 xl:hidden"><ChatStart /></div>

    <Part><section aria-labelledby="do-now" className={card + " md:col-span-2" + (urgent ? " border-gold/60 bg-gold-soft" : "")} data-day="" data-open={day.open}>
      <h2 id="do-now" className={heading}>Your day</h2>
      {nothingRead ? <div role="alert" className="mt-1 flex flex-wrap items-center gap-3 text-sm"><p className="min-w-0 flex-1 basis-60">Your stores could not be read. Check your internet connection, then try again. The Taager sync still works.</p>
          <button type="button" onClick={refresh} className="btn-primary btn-compact shrink-0">Try again</button></div>
        : reading && !day.open ? <p role="status" className="mt-1 text-sm text-muted-foreground">Checking your five stores…</p>
        : <p className="mt-1 text-sm font-semibold" data-day-line="" {...(day.open || unread.length ? {} : held + wrong ? { "data-only-below": "" } : { "data-nothing-to-do": "" })}>{dayLine(day, { below: held, wrong, unread })}</p>}
      {plan && !nothingRead && <p className={"text-sm " + muted}>{plan.words}</p>}
      {tasks.length > 0 && <ol className="mt-1 divide-y divide-gold/40">{tasks.map((t) => <li key={t.key} data-task={t.kind} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 text-sm">
            <p className="min-w-0 flex-1 basis-60"><b>Now.</b> {t.text}{t.kind === "missing" && t.market ? <> <a href={taagerUrl(t.market)} target="_blank" rel="noreferrer" className="font-semibold underline">taager.com/{t.market}</a>.</> : null}{t.next ? " " + t.next : null}</p>
            {taskButton(t)}
          </li>)}</ol>}
      {more > 0 && <p className="text-xs text-gold-foreground">{more} more after these.</p>}
      {day.clock.length > 0 && <DayClock tasks={day.clock} done={done} tick={(ref) => void tick(ref)} now={now} />}
      {plan && plan.later > 0 && <p className={"text-xs " + muted}>{plan.later} more can wait until tomorrow.</p>}
      {problems.length > 0 && <p className="mt-2 flex flex-wrap items-center gap-3 border-t border-border pt-2 text-sm" data-for-claude="">
        <span className="min-w-0 flex-1 basis-60">Claude has something to fix. You only copy it into your chat with Claude.</span>
        <button type="button" onClick={() => void copyText(claudeMessage(problems, Date.now())).then((ok) => setNote(ok ? "Copied. Paste it into your chat with Claude." : ""))} className="btn-outline btn-compact shrink-0">Copy for Claude</button>
      </p>}
      {note && <p role="status" className="mt-1 text-sm font-semibold">{note}</p>}
    </section></Part>

    <Part><Numbers state={state} desk={desk} looked={planRead} /></Part>
    <div className="space-y-3 empty:hidden md:col-span-2">
      <Part><OwnerProblems pages={pages} onRows={setWrong} /></Part>
      <Part><OwnerHeld pages={pages} onRows={setHeld} /></Part>
      <Part><OwnerPause pages={pages} paused={cataloguePaused(stores)} after={load} /></Part>
      <Part><OwnerOldRate pages={pages} /></Part>
    </div>

    <Part><section aria-labelledby="your-stores" className={card + " md:col-span-2"}>
      <h2 id="your-stores" className={heading}>Your stores</h2>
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
  return <Part><section id="taager-link" aria-labelledby="taager-sync" hidden={!seen} className={card + " md:col-span-2"}>
    <h2 id="taager-sync" className={heading}>Taager sync</h2>
    <TaagerImport variant="link" market="sa" {...signIn} />
  </section></Part>;
}
