// What needs the owner (28 Dec 2026, docs/handoff/SUPPORT-2026-12-28.md): the figures of today and the money, the open
// cases with the same buttons as in Telegram, and three folded lists. One database read for all five stores; before the
// database update the parts say so. A customer's own words and contact are shown only inside a case.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { isNotReady, NOT_READY, type Desk, type DeskCase, type DeskMore, type OwnerPages, type RefusalRow } from "@/lib/store/owner-pages-client";
import type { MarketCode } from "@/lib/store/markets";
import { ago, deskTotals, dollars, STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { caseAfter, caseFacts, caseHead, caseNo, reasonWord } from "../../../supabase/functions/_shared/channel/cases";

export type DeskRead = Desk | "not_ready" | "failed" | null;
const card = "rounded-card border bg-card px-4 py-2.5", heading = "text-base font-extrabold", muted = "text-muted-foreground";
const when = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(",", "");
const n = (x: number, one: string, more = one + "s") => `${x.toLocaleString("en-US")} ${x === 1 ? one : more}`;

/** One read, shared by the parts below; read again after every step. */
export function useDesk(pages: OwnerPages): [DeskRead, () => Promise<void>] {
  const [desk, setDesk] = useState<DeskRead>(null);
  const read = useCallback(() => pages.desk().then((d) => setDesk(Array.isArray(d?.stores) ? d : "not_ready")).catch((e) => setDesk(isNotReady(e) ? "not_ready" : "failed")), [pages]);
  useEffect(() => { void read(); }, [read]);
  return [desk, read];
}

export function DeskFigures({ desk }: { desk: DeskRead }) {
  if (desk === null || typeof desk === "string") return <p className={"mt-1 text-sm " + muted} data-desk-off="">{desk === null ? "Reading…" : desk === "not_ready" ? NOT_READY + "." : "Orders and money could not be read. Press Refresh in a minute."}</p>;
  const t = deskTotals(desk), box = (key: string, name: string, value: string, says: string, warn = false) => <div key={key} data-figure={key} className="min-w-0 rounded-card border px-3 py-1.5">
    <dt className={"text-xs " + muted}>{name}</dt><dd className={"text-lg font-extrabold leading-6 " + (warn ? "text-destructive" : "")}>{value}</dd><dd className={"text-xs " + muted}>{says}</dd></div>;
  return <dl className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
    {box("orders", "Orders today", String(t.orders), t.taking ? `${n(t.onWay, "order")} on the way` : "Ordering is off")}
    {box("expected", "Money expected", dollars(t.expected), `your profit from delivered orders${t.onWayUsd ? `; ${dollars(t.onWayUsd)} more on the way` : ""}`)}
    {box("received", "Money received", dollars(t.received), "from Taager, last 30 days")}
    {box("problems", "Problems", String(desk.cases_open), desk.cases_open ? (desk.cases_late ? `${desk.cases_late} late` : "none late") : "no open cases", desk.cases_late > 0)}
  </dl>;
}

export function DeskCases({ desk, pages, reload }: { desk: DeskRead; pages: OwnerPages; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const [all, setAll] = useState(false);
  if (desk === null || typeof desk === "string" || (!desk.cases.length && !note)) return null;
  async function step(c: DeskCase, key: string, ask?: string, amount?: number) {
    if (busy || (ask && !window.confirm(ask))) return;
    setBusy(true); setNote("");
    try { const a = await pages.caseStep(c.case, key, amount); setNote(a.done ? `${c.case}: noted. ${caseAfter(key)}` : `${c.case}: ${caseNo(a.why)}`); await reload(); }
    catch { setNote(`${c.case}: that did not work. Nothing was changed. Try again.`); } finally { setBusy(false); }
  }
  const shown = all ? desk.cases : desk.cases.slice(0, 5), rest = desk.cases_open - shown.length;
  return <section id="cases" aria-labelledby="cases-h" className={card + " scroll-mt-4"} data-cases="">
    <h2 id="cases-h" className={heading}>Open cases <span className={"text-sm font-normal " + muted}>· most urgent first</span></h2>
    {note && <p role="status" className="mt-1 text-sm font-semibold">{note}</p>}
    <ul className="divide-y">{shown.map((c) => <li key={c.case} data-case={c.case}><details className="py-2 text-sm">
      <summary className="cursor-pointer"><b>{caseHead(c)}</b>, {STORE_NAME[c.store as MarketCode] ?? c.store}{c.order ? ", " + c.order : ""} <span className={c.late ? "font-semibold text-destructive" : muted}>· {c.late ? "late since" : "by"} {when(c.due_at)}</span></summary>
      <div className="mt-2 space-y-2">
        <p className={"text-xs " + muted}>Case {c.case}{typeof c.usd === "number" ? ` · order ${dollars(c.usd)}` : ""} · opened {when(c.opened_at)}</p>
        {c.messages.map((m, i) => <blockquote key={i} className="rounded-card border px-3 py-2"><p dir="auto" className="whitespace-pre-wrap break-words">{m.text}</p><p className={"mt-1 text-xs " + muted}>Answer: <bdi className="select-all font-semibold">{m.contact}</bdi></p></blockquote>)}
        {caseFacts(c).map((f) => <p key={f} dir="ltr">{f}</p>)}
        <p><b>To do:</b> {c.state === "refund" ? "Make sure the customer gets the money, then press what was paid back." : c.todo}</p>
        <div className="flex flex-wrap gap-2">{c.buttons.map((b, i) => <button key={b.key} type="button" disabled={busy} data-step={b.key} onClick={() => void step(c, b.key, b.ask)} className={(i ? "btn-outline" : "btn-primary") + " btn-compact"}>{b.label}</button>)}</div>
        {c.state === "refund" && <form className="flex flex-wrap items-end gap-2" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const v = Number(new FormData(e.currentTarget).get("amount")); if (v > 0) void step(c, "paid_amount", "Does the customer have the money in hand?", v); }}>
          <label className="text-xs font-semibold">Another amount, in the store's own money<input name="amount" type="number" inputMode="decimal" min="0" step="any" required className="mt-1 block h-11 w-40 rounded-control border bg-background px-3 text-base" /></label>
          <button type="submit" disabled={busy} className="btn-outline btn-compact">Paid back this amount</button></form>}
        {c.log.length > 1 && <p className={"text-xs " + muted}>{c.log.map((l) => `${when(l.at)} ${l.what}`).join(" · ")}</p>}
      </div></details></li>)}</ul>
    {rest > 0 && <p className={"mt-1 text-sm " + muted}>{!all && desk.cases.length > shown.length ? <button type="button" className="font-semibold text-primary underline" onClick={() => setAll(true)}>Show {desk.cases.length - shown.length} more</button> : `${rest} more after these.`}</p>}
  </section>;
}

/** Money per store, and what Taager has paid: the owner writes each payment down here. */
export function DeskMoney({ desk, pages, reload }: { desk: DeskRead; pages: OwnerPages; reload: () => Promise<void> }) {
  const [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  if (desk === null || typeof desk === "string") return null;
  async function paid(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget, f = new FormData(form), store = String(f.get("store")) as MarketCode, usd = Number(f.get("usd")), day = String(f.get("day"));
    if (!usd || !window.confirm(`Write down ${dollars(usd)} received from Taager for ${STORE_NAME[store]}?`)) return;
    setBusy(true); setNote("");
    try { await pages.payout(store, usd, day); setNote(`${dollars(usd)} written down for ${STORE_NAME[store]}.`); form.reset(); await reload(); } catch { setNote("Not saved. Check the amount and the day, then try again."); } finally { setBusy(false); }
  }
  const field = "mt-1 block h-11 rounded-control border bg-background px-3 text-base";
  return <section className={card + " text-sm"} data-more="money" aria-labelledby="money-stores"><h2 id="money-stores" className={heading}>Money by store</h2>
    <ul className="divide-y">{desk.stores.map((s) => <li key={s.store} className="py-1"><b>{STORE_NAME[s.store]}</b>: expected {dollars(s.expected_usd)}, on its way {dollars(s.on_way_usd)}, received in 30 days {dollars(s.received_30_usd)}{s.refunds_open ? `, ${n(s.refunds_open, "refund")} open` : ""}{s.no_cost ? `. ${n(s.no_cost, "order")} without a known profit not counted` : ""} <span className={muted}>· last sync {ago(s.last_sync, Date.now())}</span></li>)}</ul>
    <form onSubmit={(e) => void paid(e)} className="mt-2 flex flex-wrap items-end gap-2" data-payout="">
      <label className="text-xs font-semibold">Taager paid for<select name="store" className={field}>{STORE_ORDER.map((m) => <option key={m} value={m}>{STORE_NAME[m]}</option>)}</select></label>
      <label className="text-xs font-semibold">Dollars<input name="usd" type="number" inputMode="decimal" step="0.01" required className={field + " w-28"} /></label>
      <label className="text-xs font-semibold">Day<input name="day" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className={field} /></label>
      <button type="submit" disabled={busy} className="btn-outline btn-compact">Write it down</button></form>
    {note && <p role="status" className="mt-1 font-semibold">{note}</p>}</section>;
}

/** Returns, refused parcels and what is nearly out: read only when opened. */
export function DeskMoreLists({ pages }: { pages: OwnerPages }) {
  const [open, setOpen] = useState(false), [more, setMore] = useState<DeskMore | "not_ready" | "failed" | null>(null), [refused, setRefused] = useState<(RefusalRow & { store: MarketCode })[] | null>(null), [unread, setUnread] = useState<string[]>([]);
  useEffect(() => {
    if (!open) return; let alive = true;
    void (async () => {
      const m = await pages.deskMore().catch((e) => (isNotReady(e) ? "not_ready" as const : "failed" as const)); if (!alive) return; setMore(m && typeof m === "object" && !Array.isArray(m.returns) ? "not_ready" : m ?? "not_ready");
      // One store after another, as everywhere on this page.
      const rows: (RefusalRow & { store: MarketCode })[] = [], missed: string[] = [];
      for (const s of STORE_ORDER) { const r = await pages.refusals(s, 60).catch(() => null); if (!alive) return; if (!r) missed.push(STORE_NAME[s]); for (const x of r?.rows ?? []) if ((x.kind === "product" || x.kind === "city") && x.refused > 0) rows.push({ ...x, store: s }); }
      setUnread(missed); setRefused(rows.sort((a, b) => b.refused - a.refused));
    })();
    return () => { alive = false; };
  }, [open, pages]);
  const list = (key: string, title: string, rows: [string, string, string][] | null, none: string) => <div className="border-t pt-2" data-more={key}><h3 className="font-extrabold">{title}</h3>{rows === null ? <p className={muted}>Reading…</p> : rows.length ? <ul className="divide-y">{rows.map((r, i) => <li key={i} className="break-words py-1">{r[0]}<bdi>{r[1]}</bdi>{r[2]}</li>)}</ul> : <p className={muted}>{none}</p>}</div>;
  const ready = more && typeof more === "object" ? more : null;
  // A store that could not be read is named: "None." would be an invented answer.
  const none = unread.length ? `Not available for ${unread.join(", ")}. Nothing refused in the other stores.` : "None.";
  const refusedOf = (kind: "product" | "city") => refused && refused.filter((r) => r.kind === kind).slice(0, 10).map((r): [string, string, string] => ["", r.title, `, ${STORE_NAME[r.store]}: ${r.refused} refused, ${r.delivered} delivered`]);
  return <details className={card} data-more-lists="" onToggle={(e) => { if (e.currentTarget === e.target && e.currentTarget.open) setOpen(true); }}>
    <summary className="cursor-pointer text-base font-extrabold">Returns, refused parcels, nearly out</summary>
    {open && <div className="mt-2 space-y-3 text-sm">
      {typeof more === "string" ? <p className={muted}>{more === "not_ready" ? NOT_READY + "." : "The lists could not be read. Close this part and open it again."}</p> : <>
        {list("returns", "Returns with their reasons, 60 days", ready && ready.returns.map((r) => [`${r.cases} × `, r.title, `, ${STORE_NAME[r.store]}: ${reasonWord(r.reason)}${r.open ? `, ${r.open} open` : ""}${r.refunded_usd ? `, ${dollars(r.refunded_usd)} paid back` : ""}`]), "None.")}
        {list("refused-product", "Refused at the door by product, 60 days", refusedOf("product"), none)}
        {list("refused-city", "Refused at the door by city, 60 days", refusedOf("city"), none)}
        {list("nearly", "Nearly out at Taager", ready && ready.nearly_out.map((r) => ["", r.title, `, ${STORE_NAME[r.store]}: ${r.pieces === null ? "few left" : n(r.pieces, "piece") + " left"}`]), "No product on sale is nearly out.")}
      </>}
    </div>}
  </details>;
}
