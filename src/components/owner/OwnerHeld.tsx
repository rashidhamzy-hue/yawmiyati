// A Taager file that was stopped, and single products whose price jumped (docs/handoff/HELD-FILES.md). There only while something waits for the owner.
import { useCallback, useEffect, useState } from "react";
import { markets } from "@/lib/store/markets";
import { pageProblem, type HeldFile, type HeldPrice, type OwnerPages } from "@/lib/store/owner-pages-client";
import { ago, STORE_NAME } from "@/lib/store/owner-simple";

const amount = (h: HeldPrice, minor: number | null) => { const m = markets[h.store]; return minor === null ? "no price" : `${(minor / 10 ** m.minorDigits).toLocaleString("en-US")} ${m.currency}`; };
const SAID: Record<string, string> = { accepted: "is accepted. Its prices are in within a few minutes.", thrown_away: "is thrown away. The store keeps its last good prices.", replaced: "is no longer needed: a newer good one is in.", expired: "was too old and is thrown away.", passed: "is already in." };

/** `onRows` tells the page how much waits, so that it never says "nothing needs you" above this block. */
export function OwnerHeld({ pages, onRows }: { pages: OwnerPages; onRows?: (waiting: number) => void }) {
  const [files, setFiles] = useState<HeldFile[]>([]), [products, setProducts] = useState<HeldPrice[]>([]), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [now, setNow] = useState(() => Date.now());
  // Before the database update this block simply is not there.
  const load = useCallback(() => pages.held().then((r) => { setFiles(Array.isArray(r?.files) ? r.files : []); setProducts(Array.isArray(r?.products) ? r.products : []); setNow(Date.now()); }).catch(() => undefined), [pages]);
  useEffect(() => { void load(); const again = () => { if (!document.hidden) void load(); }, t = setInterval(again, 60_000); window.addEventListener("yawmiyati:taager-sync-imported", again); return () => { clearInterval(t); window.removeEventListener("yawmiyati:taager-sync-imported", again); }; }, [load]);
  const waiting = files.length + products.length;
  useEffect(() => { onRows?.(waiting); }, [waiting, onRows]);
  if (!waiting && !note) return null;
  async function run(fn: () => Promise<string>) { if (busy) return; setBusy(true); setNote(""); try { setNote(await fn()); await load(); } catch (e) { setNote(pageProblem(e)); } finally { setBusy(false); } }
  const decide = (f: HeldFile, accept: boolean) => {
    if (accept && !window.confirm(`Accept this file for ${STORE_NAME[f.store]}?\n\nIts prices and stock go into the store, and our own prices follow. Accept only if you know that Taager really changed them.`)) return;
    void run(async () => `The file for ${STORE_NAME[f.store]} ${SAID[(await pages.heldFile(f.store, f.batch, accept)).result] ?? "is no longer waiting."}`);
  };
  const confirm = (h: HeldPrice) => {
    if (!window.confirm(`Is the new Taager price right?\n\n${h.title}\n${amount(h, h.was_minor)} before, ${amount(h, h.now_minor)} now.\n\nThe product is priced again from the new price and comes back if it still earns enough.`)) return;
    void run(async () => (await pages.heldPrice(h.store, h.sku), "The new price is in. The product is priced again in a few minutes."));
  };
  return <section aria-labelledby="held-h" className="rounded-card border border-gold/60 bg-gold-soft px-4 py-2.5" data-held="">
    <h2 id="held-h" className="text-base font-extrabold">{files.length || !products.length ? "Taager files I stopped" : "Prices that jumped"}</h2>
    {note && <p role="status" className="mt-1 text-sm font-semibold">{note}</p>}
    {files.length > 0 && <><p className="mt-1 text-sm">Nothing of {files.length === 1 ? "it" : "them"} is used. The store keeps its last good prices and stock. Not sure? Throw it away and sync again.</p>
      <ul className="mt-1 divide-y divide-gold/40 text-sm">{files.map((f) => <li key={f.batch} data-held-file={f.store} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
        <div className="min-w-0 flex-1 basis-60"><p><b>{STORE_NAME[f.store]}</b>, {ago(f.at, now)}</p>{f.words.map((w) => <p key={w}>{w}</p>)}</div>
        <button type="button" disabled={busy} className="btn-primary btn-compact" onClick={() => decide(f, false)}>Throw away</button><button type="button" disabled={busy} className="btn-outline btn-compact" onClick={() => decide(f, true)}>Accept</button>
      </li>)}</ul></>}
    {products.length > 0 && <>{files.length > 0 && <h3 className="mt-2 text-sm font-extrabold">Prices that jumped</h3>}
      <p className="mt-1 text-sm">Taager's price of {products.length === 1 ? "this product" : `these ${products.length} products`} changed far more than usual, so {products.length === 1 ? "it is" : "they are"} off sale. A later sync with a normal price brings {products.length === 1 ? "it" : "them"} back.</p>
      <ul className="mt-1 divide-y divide-gold/40 text-sm">{products.slice(0, 20).map((h) => <li key={h.store + h.sku} data-held-price={h.sku} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
        <div className="min-w-0 flex-1 basis-60"><p><b><bdi>{h.title}</bdi></b>, {STORE_NAME[h.store]}</p><p className="text-muted-foreground">Taager's lowest price: {amount(h, h.was_minor)} before, {amount(h, h.now_minor)} now</p></div>
        <button type="button" disabled={busy} className="btn-outline btn-compact" onClick={() => confirm(h)}>The new price is right</button>
      </li>)}</ul>{products.length > 20 && <p className="text-xs text-gold-foreground">{products.length - 20} more after these.</p>}</>}
  </section>;
}
