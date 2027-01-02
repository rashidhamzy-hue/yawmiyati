// One customer, a part of the owner's Customers page (31 Dec 2026, docs/handoff/CUSTOMER-DATA.md): one customer at a time, found by their phone or by an order number.
// The details are opened for this one answer and kept nowhere in the browser. Every look is written down. There is no list and no download.
import { useMemo, useState, type FormEvent } from "react";
import { card, heading, muted } from "@/components/owner/owner-parts";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";
import { isNotReady, NOT_READY, OwnerPageError, ownerPagesClient, type CustomerPage, type OwnerPages } from "@/lib/store/owner-pages-client";
import { markets, type MarketCode } from "@/lib/store/markets";
import { STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";

type Found = Extract<CustomerPage, { found: true }>;
const day = (iso: string | null) => (iso ? iso.slice(0, 10) : "");
const input = "block h-12 w-full rounded-card border bg-background px-4 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
export const NOTE_MAX = 500;
/** What the page says when a look fails. The function's own short words, in plain English. */
export function customerProblem(e: unknown): string {
  if (isNotReady(e)) return NOT_READY + ".";
  const said = e instanceof OwnerPageError ? e.message : "";
  if (e instanceof OwnerPageError && e.kind === "signed_out") return e.message;
  if (said === "bad_phone") return "This is not a mobile number of that store's country.";
  if (said === "bad_order") return "This is not an order number of that store. Example: SA-1234567.";
  if (said === "too_many_looks") return "That is 60 looks in one hour, the most this page allows. Try again later.";
  if (said === "no_key") return "The key of the customer record is not set yet. Tell Claude: \"the customer page says the key is not set\".";
  return "This could not be read just now. Try again in a minute.";
}
export const money = (store: MarketCode, minor: number) => (minor / 10 ** markets[store].minorDigits).toFixed(markets[store].minorDigits) + " " + markets[store].currency;
const WHY: Record<string, string> = { withdrawn: "taken back by the customer", deleted: "the customer asked for deletion", too_old: "24 months after the last order", renewed: "replaced by a newer sentence", stop_link: "the customer used the stop link" };

export function OwnerCustomer({ origin, publicKey, token, pages: given }: OwnerPageProps & { pages?: Pick<OwnerPages, "customer" | "customerNote"> }) {
  const made = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]), pages = given ?? made;
  const [store, setStore] = useState<MarketCode>("sa"), [by, setBy] = useState<"phone" | "order">("phone"), [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [found, setFound] = useState<{ store: MarketCode; page: CustomerPage } | null>(null);
  const [note, setNote] = useState(""), [noteSaid, setNoteSaid] = useState("");
  async function find(e: FormEvent) {
    e.preventDefault();
    if (busy || !typed.trim()) return;
    setBusy(true); setError(""); setFound(null); setNoteSaid("");
    try { const page = await pages.customer(store, by === "phone" ? { phone: typed.trim() } : { order: typed.trim() }); setFound({ store, page }); setNote(page.found ? page.note ?? "" : ""); setTyped(""); }
    catch (err) { setError(customerProblem(err)); }
    finally { setBusy(false); }
  }
  async function saveNote(c: Found, at: MarketCode) {
    if (busy || !c.record) return;
    setBusy(true); setNoteSaid("");
    try { setNoteSaid((await pages.customerNote(at, c.record, note)).saved ? "Saved." : "Not saved: this customer's record is gone."); }
    catch (err) { setNoteSaid(customerProblem(err)); }
    finally { setBusy(false); }
  }
  const c = found?.page.found ? found.page : null, at = found?.store ?? store;
  return <div className="space-y-3" data-owner-customer="">
    <section className={card} aria-labelledby="customer-h">
      <h2 id="customer-h" className={heading}>Find a customer</h2>
      <p className={"mt-1 text-sm " + muted}>One customer at a time, by mobile number or by order number. Every look is written down. There is no list of customers and no download.</p>
      <form onSubmit={find} className="mt-3 grid gap-3 md:grid-cols-[10rem_11rem_1fr_auto] md:items-end" data-private>
        <label className="block space-y-1 text-sm font-semibold"><span>Store</span>
          <select className={input} value={store} onChange={(e) => setStore(e.target.value as MarketCode)} data-customer-store="">{STORE_ORDER.map((m) => <option key={m} value={m}>{STORE_NAME[m]}</option>)}</select></label>
        <label className="block space-y-1 text-sm font-semibold"><span>Find by</span>
          <select className={input} value={by} onChange={(e) => { setBy(e.target.value as "phone" | "order"); setTyped(""); }} data-customer-by=""><option value="phone">Mobile number</option><option value="order">Order number</option></select></label>
        <label className="block space-y-1 text-sm font-semibold"><span>{by === "phone" ? "Mobile number" : "Order number"}</span>
          <input className={input} dir="ltr" autoComplete="off" spellCheck={false} maxLength={40} inputMode={by === "phone" ? "tel" : "text"} placeholder={by === "phone" ? "05xxxxxxxx" : store.toUpperCase() + "-1234567"} value={typed} onChange={(e) => setTyped(e.target.value)} data-customer-typed="" /></label>
        <button disabled={busy || !typed.trim()} className="btn-primary btn-compact h-12" data-customer-find="">{busy ? "Looking…" : "Find"}</button>
      </form>
      {error && <p role="alert" className="mt-3 rounded-card border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" data-customer-error="">{error}</p>}
      {found && !found.page.found && <p role="status" className="mt-3 text-sm font-semibold" data-customer-none="">No customer with this {by === "phone" ? "number" : "order number"} in {STORE_NAME[found.store]}.</p>}
    </section>
    {c && <>
      <section className={card} aria-labelledby="customer-who" data-customer-details={c.details ? "open" : c.details_why ?? "none"}>
        <h2 id="customer-who" className={heading}>The customer, {STORE_NAME[at]}</h2>
        {c.details ? <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm md:grid-cols-[8rem_1fr]">
            <dt className={muted}>Name</dt><dd><bdi>{c.details.name}</bdi></dd>
            <dt className={muted}>Phone</dt><dd><a className="underline" dir="ltr" href={"tel:+" + c.details.phone.replace(/^\+/, "")}>+{c.details.phone.replace(/^\+/, "")}</a></dd>
            <dt className={muted}>Region, city</dt><dd><bdi>{[c.details.region, c.details.city].filter(Boolean).join(", ")}</bdi></dd>
            <dt className={muted}>Address</dt><dd><bdi>{c.details.address}</bdi></dd>
          </dl>
          : <p className="mt-2 text-sm">{c.details_why === "unreadable" ? "The details are kept but could not be opened with today's key. Tell Claude." : c.emptied_at ? `Name, phone and address were emptied on ${day(c.emptied_at)}${c.delete_asked_at ? " (the customer asked for deletion)" : ""}. The figures of the orders stay.` : "No details are kept for this customer. The figures of the orders stay."}</p>}
        <p className={"mt-2 text-sm " + muted}>{[c.first_order_at && "First order " + day(c.first_order_at), c.last_order_at && "last order " + day(c.last_order_at), c.under_way ? c.under_way + " on the way now" : null,
          c.delete_asked_at && c.details ? "asked for deletion on " + day(c.delete_asked_at) + ": the details go when the order under way is finished" : null].filter(Boolean).join(" · ")}</p>
      </section>
      <section className={card + (c.refused_90d >= 2 ? " border-destructive/40 bg-destructive/5" : "")} aria-labelledby="customer-refused" data-customer-refused={c.refused_90d}>
        <h2 id="customer-refused" className={heading}>Refused parcels</h2>
        <p className="mt-1 text-sm">{c.refused_90d === 0 ? "None in the last 90 days." : `${c.refused_90d} in the last 90 days.`}{c.refused_90d >= 2 ? " Two in 90 days: the next order does not go through by itself. \"Unblock\" is on this page, under \"On watch or blocked\"." : ""}
          {c.let_order_again_at ? ` You let this customer order again on ${day(c.let_order_again_at)}; parcels refused before that day are not counted.` : ""}</p>
      </section>
      <section className={card} aria-labelledby="customer-orders"><h2 id="customer-orders" className={heading}>Orders ({c.orders.length})</h2>
        {c.orders.length === 0 ? <p className={"mt-1 text-sm " + muted}>None on record.</p> : <ul className="mt-1 divide-y text-sm">{c.orders.map((o) => <li key={o.order} className="flex flex-wrap gap-x-3 py-1.5" data-customer-order={o.order}>
          <b>{o.order}</b><span>{day(o.at)}</span><span>{o.state.replace(/_/g, " ")}</span><span>{o.pieces} {o.pieces === 1 ? "piece" : "pieces"}</span><span>{money(at, o.total_minor)}</span></li>)}</ul>}
      </section>
      <section className={card} aria-labelledby="customer-cases"><h2 id="customer-cases" className={heading}>Open cases ({c.cases.length})</h2>
        {c.cases.length === 0 ? <p className={"mt-1 text-sm " + muted}>None.</p> : <ul className="mt-1 divide-y text-sm">{c.cases.map((k) => <li key={k.number} className="flex flex-wrap gap-x-3 py-1.5" data-customer-case={k.number}>
          <b>{k.number}</b><span>{k.kind.replace(/_/g, " ")}</span><span>{k.state}</span>{k.order && <span>order {k.order}</span>}<span>answer due {day(k.due_at)}</span></li>)}</ul>}
      </section>
      <section className={card} aria-labelledby="customer-ticks"><h2 id="customer-ticks" className={heading}>What this customer agreed to</h2>
        {c.ticks.length === 0 ? <p className={"mt-1 text-sm " + muted}>Neither box was ticked: no message and no ad list for this customer.</p> : <ul className="mt-1 divide-y text-sm">{c.ticks.map((t) => <li key={t.kind + t.given_at} className="py-1.5" data-customer-tick={t.kind} data-tick-state={t.ended_at ? "ended" : "stands"}>
          <b>{t.kind === "offers" ? "Offers by message" : "Ads through a hashed list"}</b>, ticked {day(t.given_at)}, sentence version {t.version}: {t.ended_at ? `ended ${day(t.ended_at)} (${WHY[t.ended_why ?? ""] ?? "ended"})` : "stands"}
          <p className={muted} dir="rtl" lang="ar"><bdi>{t.wording}</bdi></p></li>)}</ul>}
      </section>
      {c.record && c.details && <section className={card} aria-labelledby="customer-note"><h2 id="customer-note" className={heading}>Your note</h2>
        <p className={"mt-1 text-sm " + muted}>One note, for you only. It is kept sealed, and it goes when the details are emptied.</p>
        <textarea className="mt-2 block min-h-24 w-full rounded-control border bg-background p-3 text-base" maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} aria-labelledby="customer-note" data-customer-note="" />
        <div className="mt-2 flex flex-wrap items-center gap-3"><button type="button" disabled={busy} className="btn-outline btn-compact" onClick={() => void saveNote(c, at)} data-customer-note-save="">Save the note</button>
          {noteSaid && <span role="status" className="text-sm font-semibold">{noteSaid}</span>}</div>
      </section>}
    </>}
  </div>;
}
