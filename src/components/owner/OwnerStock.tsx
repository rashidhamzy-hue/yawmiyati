// The stock block of the owner's page (30 Dec 2026, docs/handoff/STOCK-CONTROL.md): what is running low, closed or selling fast, how old Taager's
// last count is, and orders Taager could not fill. It shows only stores where stock control is on; the switches are in Settings, all off.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { isNotReady, NOT_READY, type OwnerPages, type StockProduct, type StockStore } from "@/lib/store/owner-pages-client";
import type { MarketCode } from "@/lib/store/markets";
import { orderingRefused } from "./OwnerSwitches";
import { SettingCard, type SettingState } from "@/components/owner/SettingCard";
import { ago, STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { similarLink, unfilledMessage, type Unfilled } from "../../../supabase/functions/_shared/channel/stock-words";

const card = "rounded-card border bg-card px-4 py-2.5", muted = "text-muted-foreground";
type Read = StockStore[] | "not_ready" | "failed" | null;
const order = (a: StockStore[]) => [...a].sort((x, y) => STORE_ORDER.indexOf(x.store) - STORE_ORDER.indexOf(y.store));
function useStock(pages: OwnerPages): [Read, () => Promise<void>, (r: StockStore[]) => void] {
  const [read, setRead] = useState<Read>(null);
  const load = useCallback(() => pages.stock().then((r) => setRead(Array.isArray(r) ? order(r) : "not_ready")).catch((e) => setRead(isNotReady(e) ? "not_ready" : "failed")), [pages]);
  useEffect(() => {
    void load();
    const again = () => void load(); window.addEventListener("yawmiyati:taager-sync-imported", again);
    return () => window.removeEventListener("yawmiyati:taager-sync-imported", again);
  }, [load]);
  // An answer for one store takes that store's place.
  const put = useCallback((r: StockStore[]) => setRead((old) => (Array.isArray(old) ? old.map((s) => r.find((x) => x.store === s.store) ?? s) : old)), []);
  return [read, load, put];
}
const state = (p: StockProduct) => [p.fast ? "selling fast" : "", p.step === "closed" ? "closed for now" : p.step === "low" ? "running low" : "", p.today ? `${p.today} ${p.today === 1 ? "order" : "orders"} today` : "",
  p.pieces_left === null ? "" : `${Math.max(0, p.pieces_left)} left for us`, p.locked ? `${p.locked} promised by Taager` : ""].filter(Boolean).join(" · ");

export function OwnerStock({ pages }: { pages: OwnerPages }) {
  const [read, load, put] = useStock(pages), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const on = Array.isArray(read) ? read.filter((s) => s.on || s.unfilled.length) : [];
  if (!on.length) return null;
  async function run(fn: () => Promise<StockStore[] | boolean>, done: string) {
    if (busy) return; setBusy(true); setNote("");
    try { const r = await fn(); if (Array.isArray(r)) put(r); else await load(); setNote(done); } catch { setNote("That did not work. Nothing was changed. Try again."); } finally { setBusy(false); }
  }
  const copy = (u: Unfilled) => void navigator.clipboard?.writeText(unfilledMessage(u)).then(() => setNote("Copied. Nothing was sent: you send it to the customer yourself."), () => setNote("Select the message and copy it."));
  return <section id="stock" aria-labelledby="stock-h" className={card + " scroll-mt-4"} data-stock="">
    <h2 id="stock-h" className="text-base font-extrabold">Stock</h2>
    {note && <p role="status" className="mt-1 text-sm font-semibold">{note}</p>}
    <ul className="divide-y text-sm">{on.map((s) => <li key={s.store} data-stock-store={s.store} className="py-1.5">
      <p><b>{STORE_NAME[s.store]}</b>: {s.low} running low, {s.closed} closed for now <span className={muted}>· Taager counted {s.read_at ? ago(s.read_at, Date.now()) : "never"}</span></p>
      {s.unfilled.map((u) => <div key={u.order} data-unfilled={u.order} className="mt-1 rounded-card border border-gold/60 bg-gold-soft px-3 py-2">
        <p><b>Taager cannot fill order {u.order}.</b> The product is closed. {u.similar ? <>In stock and {u.close ? "close to it" : "from the same section"}: <a className="underline" href={similarLink(u)!} target="_blank" rel="noreferrer" dir="auto">{u.similar.title}</a>.</> : "No similar product is in stock."}</p>
        <details className="mt-1"><summary className="cursor-pointer font-semibold">Message for the customer</summary><p dir="auto" className="mt-1 whitespace-pre-wrap select-all">{unfilledMessage(u)}</p></details>
        <div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => copy(u)} className="btn-primary btn-compact">Copy message</button>
          <button type="button" disabled={busy} onClick={() => void run(() => pages.unfilledDone(s.store, u.order), `${u.order}: done.`)} className="btn-outline btn-compact">Done</button></div>
      </div>)}
      {s.products.length > 0 && <details open={s.products.some((p) => p.fast)}><summary className={"cursor-pointer " + muted}>Products our orders touch: {s.products.length}</summary>
        <ul className="mt-1 divide-y">{s.products.map((p) => <li key={p.slug} data-stock-product={p.slug} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5">
          <p className="min-w-0 flex-1 basis-60"><span dir="auto">{p.title}</span> <span className={p.fast || p.step === "closed" ? "block font-semibold text-destructive" : "block " + muted}>{state(p)}</span></p>
          <form className="flex items-center gap-2" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const n = Number(new FormData(e.currentTarget).get("pieces"));
            if (Number.isInteger(n) && n >= 0 && n <= 5000 && window.confirm(n ? `Did Taager confirm ${n} pieces for you alone?\n\nFrom now on the store sells up to ${n}, whatever the count says.` : "Take the promise back and follow Taager's count again?"))
              void run(() => pages.lockStock(s.store, p.slug, n), n ? `${n} pieces noted. New orders count against them.` : "The store follows Taager's count again."); }}>
            <input name="pieces" type="number" inputMode="numeric" min="0" max="5000" step="1" required defaultValue={p.locked ?? ""} aria-label={"Pieces Taager locked for you: " + p.title} placeholder="Locked" className="h-11 w-24 rounded-control border bg-background px-3 text-base" />
            <button disabled={busy} className="btn-outline btn-compact">Save</button></form>
        </li>)}</ul></details>}
    </li>)}</ul>
  </section>;
}

const TAKEN = { placed: "when the order arrives", confirmed: "when it confirms the order", shipped: "when it ships" } as const;
/** Settings: stock control per store, the customer's note, and the moment Taager takes the pieces (from the test order). */
export function OwnerStockSettings({ pages }: { pages: OwnerPages }) {
  const [read, , put] = useStock(pages), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  async function set(store: MarketCode, key: "enabled" | "customer_note" | "taken_step", value: string, ask: string) {
    if (busy || !window.confirm(ask)) return; setBusy(true); setNote("");
    try { put(await pages.setStock(store, key, value)); setNote(`${STORE_NAME[store]}: saved.`); window.dispatchEvent(new CustomEvent("yawmiyati:taager-sync-imported")); } catch (e) { setNote(orderingRefused(e) ?? "That did not work. Nothing was changed. Try again."); } finally { setBusy(false); }
  }
  const on = Array.isArray(read) ? read.filter((s) => s.on).map((s) => STORE_NAME[s.store]) : [];
  return <SettingCard id="stock" title="Stock control" note={note} open="Choose a store" state={!Array.isArray(read) ? (read === null ? "Reading" : "Not available") : on.length ? "On" : "Off"}
    says={read === "not_ready" ? NOT_READY + "." : on.length ? `Never sells more than Taager has. On in ${on.join(", ")}.` : "Never sells more than Taager has. Ordering can open only where it is on."}>
    {Array.isArray(read) && <div data-stock-settings=""><ul className="divide-y">{read.map((s) => { const name = STORE_NAME[s.store]; return <li key={s.store} className="py-2">
      <div className="flex flex-wrap items-center justify-between gap-2"><span><b>{name}</b>: <b>{s.on ? "on" : "off"}</b></span>
        <button type="button" data-stock-switch={s.store} disabled={busy} className="btn-outline btn-compact" onClick={() => void set(s.store, "enabled", String(!s.on), s.on ? `Switch stock control off in ${name}?\n\nOrders are no longer compared with Taager's pieces, and ordering cannot be started here while it is off.` : `Switch stock control on in ${name}?\n\nProducts Taager has too few of close for now and come back by themselves after a sync.`)}>{s.on ? "Switch off" : "Switch on"}</button></div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-muted-foreground">
        <label className="text-xs">Taager takes the pieces <select value={s.proven ? s.taken : ""} disabled={busy} aria-label={`${name}: when Taager takes the pieces`} className="ml-1 h-11 rounded-control border bg-background px-2 text-base"
        onChange={(e) => { const v = e.target.value as keyof typeof TAKEN; if (v) void set(s.store, "taken_step", v, `${name}: did the test order show that Taager takes the pieces ${TAKEN[v]}?\n\nA wrong answer can sell too many.`); }}>
        <option value="">not tested yet</option>{Object.entries(TAKEN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <span className="flex flex-wrap items-center gap-2 text-xs">Note to a customer whose order Taager cannot fill: <b>{s.note ? "on" : "off"}</b>
        <button type="button" data-stock-note={s.store} disabled={busy} className="min-h-11 px-2 text-sm font-semibold text-primary underline" onClick={() => void set(s.store, "customer_note", String(!s.note), s.note ? `Stop showing the note in ${name}?` : `Show the note in ${name}?\n\nA customer whose order Taager cannot fill sees it on the order page, with a similar product. No message is sent.`)}>{s.note ? "Hide note" : "Show note"}</button></span></div>
    </li>; })}</ul></div>}
  </SettingCard>;
}
