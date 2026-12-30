// The owner's Home (/admin, 26 Dec 2026; one of six pages since 30 Dec): what needs me now, today's figures, the stores, the sync. No
// approval queue, no builds, no budgets: the owner never approves products, prices or offers, and a technical problem is one line for
// Claude. Stores are read one after another (useStoreReads.ts), and a figure that could not be read says "not available".
import { useMemo, useState } from "react";
import { brainClient } from "@/lib/store/brain-client";
import type { MarketCode } from "@/lib/store/markets";
import { ownerPagesClient } from "@/lib/store/owner-pages-client";
import { card, copyText, heading, Part, useAct } from "@/components/owner/owner-parts";
import { DeskFigures, useDesk } from "@/components/owner/OwnerDesk";
import { OwnerNotSent } from "@/components/owner/OwnerNotSent";
import { TaagerImport } from "@/components/owner/TaagerImport";
import { useStoreReads } from "@/components/owner/useStoreReads";
import { type SyncCheck, syncWords } from "../../../supabase/functions/_shared/owner/in-sync";
import { addAllBlocks, ago, buildTasks, caseTask, claudeMessage, claudeProblems, NOT_AVAILABLE, storeRow, STORE_NAME, STORE_ORDER, taagerUrl, type StoreRead, type Task } from "@/lib/store/owner-simple";

type Props = { origin: string; publicKey: string; token: string };

export function OwnerSimple({ origin, publicKey, token }: Props) {
  const brain = useMemo(() => brainClient(origin, publicKey, token), [origin, publicKey, token]);
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [desk, readDesk] = useDesk(pages);
  const { reads, checks, loading, now, load } = useStoreReads(brain, pages);
  const { busy, setBusy, note, setNote } = useAct(load);

  const stores = STORE_ORDER.map((m) => reads[m]).filter((r): r is StoreRead => !!r);
  const { tasks, more } = useMemo(() => buildTasks(stores, desk && typeof desk === "object" ? caseTask(desk) : null), [reads, desk]); // eslint-disable-line react-hooks/exhaustive-deps
  const problems = useMemo(() => claudeProblems(stores), [reads]); // eslint-disable-line react-hooks/exhaustive-deps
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
