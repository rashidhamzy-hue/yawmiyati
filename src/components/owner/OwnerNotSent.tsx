// Orders the order site has not confirmed yet (30 Dec 2026, docs/handoff/ORDER-NEVER-LOST.md). They are sent again by themselves, so this block is
// there only while one waits. Names and phones are asked for by a press, kept in this page only, and each look is written into the log.
import { useCallback, useEffect, useState } from "react";
import { pageProblem, type NotSentOrder, type NotSentPerson, type NotSentResult, type OwnerPages } from "@/lib/store/owner-pages-client";
import { ago, STORE_NAME } from "@/lib/store/owner-simple";

const DAY = 86_400_000;
/** Why it is not there, in plain words. The codes come from the order site's client (woo-order.ts) and the safe copy (sealed.ts). */
export function notSentWhy(why: string | null): string {
  const w = why ?? "";
  if (/sealed/.test(w)) return "The saved details cannot be opened: tell Claude now.";
  if (/connector_(400|404|422)/.test(w)) return "The order site answers but does not accept this order: tell Claude.";
  if (/connector_(401|403|missing)/.test(w)) return "The order site does not let us in: tell Claude.";
  return w.startsWith("unknown") ? "The order site gave no clear answer. I look there first, so it is never sent twice." : w ? "The order site does not answer." : "It is on its way.";
}
export function notSentEnd(ends: string, now: number): { text: string; soon: boolean } {
  const left = Date.parse(ends) - now, days = Math.floor(left / DAY);
  return left <= 0 ? { text: "The details are being deleted.", soon: true } : days < 1 ? { text: `Name and phone are deleted in ${Math.max(1, Math.floor(left / 3_600_000))} hours. Call now.`, soon: true } : { text: `Kept for ${days} more ${days === 1 ? "day" : "days"}.`, soon: false };
}
const SAID: Record<NotSentResult, string> = { sent: "is at the order site now.", failed: "could not be sent. I keep trying every hour.", stopped: "is stopped. It was never sent, and its details are deleted.", skipped: "is being sent right now. Refresh in a minute.", gone: "is no longer waiting." };

/** `onRows` tells the page how many wait, so that it never says "nothing needs you" above this block. */
export function OwnerNotSent({ pages, onRows }: { pages: OwnerPages; onRows?: (waiting: number) => void }) {
  const [rows, setRows] = useState<NotSentOrder[]>([]), [people, setPeople] = useState<NotSentPerson[] | null>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [now, setNow] = useState(() => Date.now());
  // Before the database update this block simply is not there; Telegram and the store's own lines do not depend on it.
  const load = useCallback(() => pages.notSent().then((r) => { setRows(Array.isArray(r) ? r : []); setNow(Date.now()); }).catch(() => undefined), [pages]);
  useEffect(() => { void load(); const t = setInterval(() => { if (!document.hidden) void load(); }, 60_000); return () => clearInterval(t); }, [load]);
  useEffect(() => { onRows?.(rows.length); }, [rows.length, onRows]);
  if (!rows.length && !note) return null;
  async function run(fn: () => Promise<string>) { if (busy) return; setBusy(true); setNote(""); try { setNote(await fn()); } catch (e) { setNote(pageProblem(e)); } finally { setBusy(false); } }
  const act = (what: "try" | "stop", o: NotSentOrder) => {
    if (what === "stop" && !window.confirm(`Stop order ${o.order}?\n\nIt will not be sent to Taager and the customer gets nothing. Call the customer first.`)) return;
    void run(async () => {
      const { result } = await pages.notSentDo(what, o.store, o.order); await load();
      return what === "stop" && result === "sent" ? `Order ${o.order} is already at the order site. Cancel it in Taager.` : what === "stop" && result === "failed" ? `Order ${o.order}: the order site does not answer. It is stopped as soon as the site says that it does not have it.` : `Order ${o.order} ${SAID[result] ?? SAID.skipped}`;
    });
  };
  return <section id="not-sent" aria-labelledby="not-sent-h" className="scroll-mt-4 rounded-card border border-gold/60 bg-gold-soft px-4 py-2.5" data-not-sent="">
    <h2 id="not-sent-h" className="text-base font-extrabold">Orders not sent yet</h2>
    {note && <p role="status" className="mt-1 text-sm font-semibold">{note}</p>}
    {rows.length > 0 && <>
      <p className="mt-1 text-sm">The {rows.length === 1 ? "customer has an order number" : "customers have their order numbers"}, but the order site has not confirmed {rows.length === 1 ? "this order" : `these ${rows.length} orders`}. I try again every hour by myself.</p>
      {!people && <button type="button" disabled={busy} data-show-people="" className="btn-primary btn-compact mt-2" onClick={() => void run(async () => { const a = await pages.notSentPeople(); setPeople(a.people); return ""; })}>{busy ? "Opening…" : "Show names and phones"}</button>}
      <ul className="mt-1 divide-y divide-gold/40 text-sm">{rows.map((o) => { const who = people?.find((p) => p.store === o.store && p.order === o.order), end = notSentEnd(o.ends_at, now);
        return <li key={o.store + o.order} data-not-sent-order={o.order} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
          <div className="min-w-0 flex-1 basis-60">
            <p><b>{STORE_NAME[o.store]}, {o.order}</b>, placed {ago(o.at, now)}{o.usd ? `, $${o.usd.toFixed(2)}` : ""}</p>
            {who && (who.phone ? <p className="font-semibold"><bdi>{who.name}</bdi>, <a className="underline" href={"tel:" + who.phone} dir="ltr">{who.phone}</a></p> : <p className="font-semibold text-destructive">The saved details cannot be opened: tell Claude now.</p>)}
            {o.items && o.items.length > 0 && <p className="text-muted-foreground">{o.items.map((i, n) => <span key={i.title + n} className="block">{i.quantity} × <bdi>{i.title}</bdi></span>)}</p>}
            <p className="text-muted-foreground">{o.stopping ? "You stopped it. I first look whether the order site has it." : notSentWhy(o.why)} <span className={end.soon ? "font-semibold text-destructive" : ""}>{end.text}</span></p>
          </div>
          {!o.stopping && <><button type="button" disabled={busy} className="btn-outline btn-compact" onClick={() => act("try", o)}>Try now</button><button type="button" disabled={busy} className="btn-outline btn-compact btn-danger" onClick={() => act("stop", o)}>Stop this order</button></>}
        </li>; })}</ul></>}
  </section>;
}
