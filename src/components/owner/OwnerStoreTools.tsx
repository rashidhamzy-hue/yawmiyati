// Settings, the tools a guide needs per store (30 Dec 2026; before that only on /admin/details): link the order system, say that Taager's lower
// prices are proven, and settle Taager's rules. Read only when the owner chooses a store.
import { useEffect, useMemo, useState } from "react";
import type { brainClient, WooStatus } from "@/lib/store/brain-client";
import { offersClient } from "@/lib/store/offers-client";
import type { MarketCode } from "@/lib/store/markets";
import { NOT_AVAILABLE, STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { muted, useAct } from "@/components/owner/owner-parts";
import { TaagerRules } from "@/components/owner/TaagerRules";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";

type Brain = ReturnType<typeof brainClient>;
const field = "mt-1 block h-11 w-full max-w-xs rounded-control border bg-background px-3 text-base", fold = "cursor-pointer py-2 text-base font-extrabold leading-7";
const Choose = ({ store, set }: { store: MarketCode | ""; set: (m: MarketCode) => void }) => <label className="block font-semibold">Store<select className={field} value={store} onChange={(e) => set(e.target.value as MarketCode)}><option value="" disabled>Choose a store</option>{STORE_ORDER.map((m) => <option key={m} value={m}>{STORE_NAME[m]}</option>)}</select></label>;

/** In "Stores and ordering": is the store's order site linked, and link it (again). */
export function OrderSiteLink({ brain }: { brain: Brain }) {
  const [store, setStore] = useState<MarketCode | "">(""), [state, setState] = useState<WooStatus | "failed" | null>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { if (!store) return; let alive = true; setState(null); setNote(""); brain.wooStatus(store).then((x) => { if (alive) setState(x && typeof x.connected === "boolean" ? x : "failed"); }).catch(() => { if (alive) setState("failed"); }); return () => { alive = false; }; }, [brain, store]);
  const st = state && typeof state === "object" ? state : null, site = st?.site_url.replace("https://", "");
  async function link() {
    if (!store || !st || !window.confirm(`Link the order system of ${STORE_NAME[store]}${st.connected ? " again" : ""}?\n\nSign in to ${site} in this browser first. It then asks you to approve; you copy nothing. Ordering does not change.`)) return;
    setBusy(true); setNote("");
    try { window.location.assign(await brain.wooConnectUrl(store, window.location.origin + "/admin")); } catch { setNote("Could not start the link. Try again in a minute."); setBusy(false); }
  }
  return <details data-tool="order-link" className="mt-3 border-t"><summary className={fold}>Link the order system</summary>
    <p className={"mb-2 " + muted}>The link carries each order to the store's order site, and from there to Taager. Link again only when it is broken.</p>
    <Choose store={store} set={setStore} />
    {store && <p className="mt-2" data-order-link={store}>{state === null ? "Reading…" : !st ? `The link is ${NOT_AVAILABLE}. Choose the store again in a minute.` : st.connected ? <><b className="text-success">Linked</b> to {site}.</> : <><b className="text-destructive">Not linked</b> to {site}.</>}</p>}
    {st && <button type="button" disabled={busy} data-connect-woo="" className="btn-outline btn-compact mt-2" onClick={() => void link()}>{busy ? "Opening…" : st.connected ? "Link again" : "Link the order system"}</button>}
    {note && <p role="status" className="mt-2 font-semibold">{note}</p>}
  </details>;
}

/** In "Taager sync": may a store count on Taager's lower prices, and what Taager's own pages say. */
export function TaagerTerms({ origin, publicKey, token }: OwnerPageProps) {
  const offers = useMemo(() => offersClient(origin, publicKey, token), [origin, publicKey, token]);
  const [store, setStore] = useState<MarketCode | "">(""), [rules, setRules] = useState<MarketCode | "">(""), [proven, setProven] = useState<boolean | "unknown" | null>(null);
  // The switch travels with each offer; a store without an offer does not say, and then the page does not guess.
  const read = async (m: MarketCode) => { const rows = await offers.list(m).catch(() => []), one = rows.find((o) => typeof o.taager_discounts_proven === "boolean"); return one ? one.taager_discounts_proven === true : "unknown" as const; };
  useEffect(() => { if (!store) return; let alive = true; setProven(null); void read(store).then((x) => { if (alive) setProven(x); }); return () => { alive = false; }; }, [store, offers]); // eslint-disable-line react-hooks/exhaustive-deps
  const { busy, note, act } = useAct(async () => { if (store) setProven(await read(store)); });
  const set = (on: boolean) => store && void act("proven", on ? `Say that Taager's lower prices are PROVEN in ${STORE_NAME[store]}?\n\nOnly after a test order there was charged Taager's quantity and second-product prices. A wrong yes can lose money on an order.`
    : `Take "proven" back in ${STORE_NAME[store]}?\n\nPrices then count the full cost of every piece again.`, () => offers.setDiscountsProven(store, on), `${STORE_NAME[store]}: Taager's lower prices are ${on ? "proven" : "not proven"}.`);
  return <div className="mt-3 border-t">
    <details data-tool="proven"><summary className={fold}>Taager discounts proven</summary>
      <p className={"mb-2 " + muted}>Say yes only after a test order was charged Taager's lower prices. Until then every piece counts at its full cost.</p>
      <Choose store={store} set={setStore} />
      {store && <p className="mt-2" data-proven={store}>{proven === null ? "Reading…" : proven === "unknown" ? `Now: ${NOT_AVAILABLE}.` : <>Now: <b>{proven ? "proven" : "not proven"}</b>.</>}</p>}
      {store && proven !== null && <div className="mt-2 flex flex-wrap gap-2">{proven !== true && <button type="button" disabled={!!busy} className="btn-outline btn-compact" onClick={() => set(true)}>Yes, proven</button>}{proven !== false && <button type="button" disabled={!!busy} className="btn-outline btn-compact" onClick={() => set(false)}>Not proven</button>}</div>}
      {note && <p role="status" className="mt-2 font-semibold">{note}</p>}
    </details>
    <details data-tool="rules" className="border-t"><summary className={fold}>Taager's rules</summary>
      <p className={"mb-2 " + muted}>What Taager's own pages say about delivery, returns and fees, where it differs from what we use.</p>
      <Choose store={rules} set={setRules} />
      {rules && <div className="mt-3"><TaagerRules market={rules} origin={origin} publicKey={publicKey} token={token} /></div>}
    </details>
  </div>;
}
