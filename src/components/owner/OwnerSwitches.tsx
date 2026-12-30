// The two switches the owner's Settings got on 27 Dec 2026: ordering per store, and the e-mail when an order needs
// attention. Both work only after the database update of 29 December; until then they say so. Nothing here is on by itself.
import { useEffect, useState } from "react";
import type { OwnerHome } from "@/lib/store/brain-client";
import { linkBroken } from "@/lib/store/owner-simple";
import { gateRefusal } from "../../../supabase/functions/_shared/watch/gate-words";
import { isNotReady, NOT_READY, OwnerPageError, type AlertStatus, type OwnerPages } from "@/lib/store/owner-pages-client";

export const orderingQuestion = (store: string, on: boolean): string => on
  ? `STOP ordering in ${store}?\n\nNobody can order there until you start it again. Orders already placed go on as normal.`
  : `START ordering in ${store}?\n\nReal customers will be able to order. Every order goes to Taager, who calls the customer, ships and collects the cash.\n\nPress OK only if you are ready for real orders today.`;
const REFUSED: Record<string, string> = {
  store_hidden: "Ordering was not started: the store is hidden. Show the store first.",
  order_site_not_connected: "Ordering was not started: this store's order site is not connected. Tell Claude.",
  taager_not_listening: "Ordering was not started: Taager is not linked to this store's order site, so orders would not reach it. Tell Claude.",
  stock_control_off: "Ordering was not started: stock control is off in this store. Switch it on under Stock control first, then start ordering.",
  ordering_open: "Stock control stays on: this store takes orders. Stop ordering first.",
  test_window_open: "Ordering was not started: a test window is open. End it first.",
  already_open: "The store is open already.",
  taager_offers_not_confirmed: "Ordering was not started: Taager's offers in this store are not confirmed by a test order yet. Tell Claude.",
};
/** What the page already knows would stop the start, as short steps. The database decides, with its own locks and more of them; this only says it before the press. */
export function orderingLocks(home: OwnerHome, stockOn: boolean | undefined): string[] {
  return [...(home.visible ? [] : ["show the store"]), ...(linkBroken(home) ? ["link the store in Taager again"] : []), ...(stockOn === false ? ["switch on stock control"] : [])];
}
/** Why ordering was not switched, in plain words; null when the failure is another one. */
export const orderingRefused = (e: unknown): string | null => isNotReady(e) ? `Nothing was changed. ${NOT_READY}.` : e instanceof OwnerPageError ? gateRefusal(e.message) ?? REFUSED[e.message.split(":")[0]!] ?? null : null;

/** E-mail me when an order is held or does not reach Taager. Off until the owner types an address and switches it on. */
export function OwnerAlert({ pages }: { pages: OwnerPages }) {
  const [status, setStatus] = useState<AlertStatus | "not_ready" | "failed" | null>(null);
  const [sender, setSender] = useState(false);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const s = await pages.alertStatus(), ready = await pages.alertReady().then((r) => r.sender).catch(() => false);
        if (alive) { setSender(ready); setEmail(s.email ?? ""); setStatus(s); }
      } catch (e) { if (alive) setStatus(isNotReady(e) ? "not_ready" : "failed"); }
    })();
    return () => { alive = false; };
  }, [pages]);
  async function save(on: boolean) {
    setBusy(true); setNote("");
    try { await pages.setAlert(email.trim(), on); setStatus(await pages.alertStatus()); setNote(on ? `On. You get an e-mail at ${email.trim()}.` : "Off. No e-mail is sent."); }
    catch { setNote(on ? "Not switched on. Check the address." : "That did not work. Try again, or tell Claude."); }
    finally { setBusy(false); }
  }
  const s = typeof status === "object" ? status : null;
  return <div className="border-t pt-2 text-sm" data-order-alert="">
    <p><b>E-mail me when an order is held or does not reach Taager</b>{s ? <>: <b>{s.enabled ? "on" : "off"}</b></> : null}</p>
    {status === null ? <p className="text-muted-foreground">Reading…</p> : status === "not_ready" ? <p className="text-muted-foreground">{NOT_READY}.</p> : status === "failed" ? <p className="text-muted-foreground">not available</p>
      : !sender && !s!.enabled ? <p className="text-muted-foreground">Off. The store has no e-mail sender yet: ask Claude to connect one first.</p>
      : <form className="mt-1 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void save(!s!.enabled); }}>
          <input type="email" required aria-label="Your e-mail address" placeholder="Your e-mail address" value={email} onChange={(e) => setEmail(e.target.value)} disabled={s!.enabled} className="h-11 min-w-0 flex-1 basis-60 rounded-control border bg-background px-3 text-base" />
          <button disabled={busy} className="btn-outline btn-compact">{s!.enabled ? "Switch off" : "Switch on"}</button>
        </form>}
    {s?.enabled && s.unsent > 0 && <p className="mt-1 text-destructive">{s.unsent} {s.unsent === 1 ? "alert" : "alerts"} could not be sent yet. Tell Claude.</p>}
    {note && <p role="status" className="mt-1 font-semibold">{note}</p>}
  </div>;
}
