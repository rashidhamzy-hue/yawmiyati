// Recall (docs/handoff/RECALL.md): one product that must not be sold any more. The owner picks it on "Products", sees the same product in the other stores,
// says why, and it is off sale everywhere at once. Below the title of the page: what is recalled now, and the orders and phones that have it, by a press only.
import { useCallback, useEffect, useState } from "react";
import { copyText, muted, useAct } from "@/components/owner/owner-parts";
import type { OwnerPages, Recall, RecallChoice, RecallPerson } from "@/lib/store/owner-pages-client";
import { pageProblem } from "@/lib/store/owner-pages-client";
import type { MarketCode } from "@/lib/store/markets";
import { ago, STORE_NAME } from "@/lib/store/owner-simple";
import { isProductMediaId, productMediaPath } from "@/lib/store/product-media";

const key = (c: { store: string; sku: string }) => c.store + ":" + c.sku, orders = (n: number) => `${n} ${n === 1 ? "order has" : "orders have"} it`;
/** Kept on the paper the owner copies: one line for each order, ready to be called. */
export const callList = (people: RecallPerson[]): string => people.map((p) => [STORE_NAME[p.store as MarketCode] ?? p.store, p.order, p.at.slice(0, 10), p.name ?? "", p.phone ?? (p.why === "site" ? "order site did not answer" : "details deleted")].join("\t")).join("\n");

export function OwnerRecalls({ pages, version }: { pages: OwnerPages; version: number }) {
  const [rows, setRows] = useState<Recall[]>([]), [people, setPeople] = useState<{ recall: string; list: RecallPerson[] } | null>(null);
  // Before the database update this block simply is not there.
  const load = useCallback(() => pages.recalls().then((r) => setRows(Array.isArray(r) ? r : [])).catch(() => undefined), [pages]);
  useEffect(() => { void load(); }, [load, version]);
  const { busy, note, act } = useAct(load), now = Date.now(), open = rows.filter((r) => !r.ended_at);
  if (!open.length && !note) return null;
  return <section aria-labelledby="recalls-h" className="rounded-card border border-destructive/40 bg-destructive/5 px-4 py-2.5" data-recalls="">
    <h2 id="recalls-h" className="text-base font-extrabold">Recalled products</h2>
    {note && <p role="status" className="mt-1 text-sm font-semibold">{note}</p>}
    <ul className="divide-y text-sm">{open.map((r) => <li key={r.recall} className="py-2" data-recall={r.recall}>
      <p className="font-semibold"><bdi>{r.items[0]?.title}</bdi></p>
      <p className={muted}>Stopped {ago(r.at, now)} in {[...new Set(r.items.map((i) => STORE_NAME[i.store]))].join(", ")}. Reason: <bdi>{r.reason}</bdi></p>
      <div className="mt-1 flex flex-wrap items-center gap-2"><span className="font-semibold">{r.orders ? orders(r.orders) + "." : "No order has it."}</span>
        {r.orders > 0 && <button type="button" disabled={!!busy} className="btn-primary btn-compact" data-recall-people="" onClick={() => void act("people", null, async () => { const a = await pages.recallPeople(r.recall); setPeople({ recall: r.recall, list: a.people }); return a.people; }, (l) => ((l as RecallPerson[]).some((p) => p.why === "site") ? "One order site did not answer. Press again in a few minutes for the missing phones." : ""))}>{busy === "people" ? "Reading…" : "Show orders and phones"}</button>}
        <button type="button" disabled={!!busy} className="btn-outline btn-compact" onClick={() => void act("end", `Sell this product again?\n\n${r.items.map((i) => STORE_NAME[i.store] + ": " + (i.title ?? i.sku)).join("\n")}\n\nIt comes back within a few minutes where Taager still has it.`, () => pages.recallEnd(r.recall), "The recall is lifted.")}>Sell again</button></div>
      {people?.recall === r.recall && <div className="mt-2" data-recall-list=""><button type="button" className="btn-outline btn-compact" onClick={() => void copyText(callList(people.list))}>Copy the list</button>
        <ul className="mt-1 divide-y">{people.list.map((p) => <li key={p.store + p.order} className="py-1.5"><b>{STORE_NAME[p.store as MarketCode] ?? p.store}, {p.order}</b>, {ago(p.at, now)}, {p.pieces} {p.pieces === 1 ? "piece" : "pieces"}, {p.state.replace(/_/g, " ")}<br />
          {p.phone ? <><bdi>{p.name}</bdi> <a className="underline" dir="ltr" href={"tel:" + p.phone}>{p.phone}</a></> : <span className={muted}>{p.why === "site" ? "The order site did not answer." : "Name and phone are deleted already."}</span>}</li>)}</ul></div>}
    </li>)}</ul>
  </section>;
}

/** In the panel of one product. */
export function RecallThis({ pages, store, sku, after }: { pages: OwnerPages; store: MarketCode; sku: string; after: () => void }) {
  const [found, setFound] = useState<RecallChoice[] | null>(null), [on, setOn] = useState<Record<string, boolean>>({}), [why, setWhy] = useState(""), [error, setError] = useState("");
  const { busy, note, act } = useAct(async () => after());
  const look = () => { setError(""); pages.recallFind(store, sku).then((r) => { setFound(r); setOn(Object.fromEntries(r.map((c) => [key(c), c.itself || c.likely]))); }).catch((e) => setError(pageProblem(e))); };
  const picked = (found ?? []).filter((c) => on[key(c)] && !c.recalled), names = [...new Set(picked.map((c) => STORE_NAME[c.store]))].join(", ");
  if (note) return <p role="status" className="text-sm font-semibold">{note}</p>;
  if (!found) return <div>{error && <p role="alert" className="text-sm">{error}</p>}<button type="button" className="btn-outline btn-compact btn-danger" data-recall-open="" onClick={look}>Recall this product</button></div>;
  return <section aria-label="Recall this product" className="rounded-card border border-destructive/40 px-3 py-2 text-sm" data-recall-form="">
    <h3 className="font-extrabold">Stop selling it everywhere</h3>
    <p className={muted}>Tick every entry that is this product. Taager uses other codes in each country, so look at the pictures. Sets that hold it stop too.</p>
    <ul className="divide-y">{found.map((c) => <li key={key(c)}><label className="flex min-h-11 items-center gap-2 py-1"><input type="checkbox" className="h-5 w-5 shrink-0" checked={!!on[key(c)] || c.recalled} disabled={c.recalled || c.itself} onChange={(e) => setOn({ ...on, [key(c)]: e.target.checked })} />
      {c.image && isProductMediaId(c.image) && <img src={productMediaPath(c.image, 360)} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-control border object-contain" />}
      <span className="min-w-0"><b>{STORE_NAME[c.store]}</b>{c.recalled ? ", stopped already" : ""}<br /><bdi>{c.title}</bdi></span></label></li>)}</ul>
    <label className="mt-1 block font-semibold">Why? (only you see it)<input value={why} onChange={(e) => setWhy(e.target.value)} maxLength={300} className="mt-1 h-11 w-full rounded-control border bg-background px-2 text-base font-normal sm:text-sm" /></label>
    <button type="button" data-recall-now="" disabled={!!busy || !picked.length || why.trim().length < 3} className="btn-outline btn-compact btn-danger mt-2 disabled:opacity-50" onClick={() => void act("recall", `Stop this product now in ${names}?\n\nNobody can order it any more, also from pages that are open. Its page is gone for shoppers and search engines.\n\nOrders already placed go on: call those customers, or cancel in Taager.`, () => pages.recall(picked.map(({ store: s, sku: k }) => ({ store: s, sku: k })), why.trim()), (r) => `Stopped in ${names} (${(r as { stopped: number }).stopped} ${(r as { stopped: number }).stopped === 1 ? "entry" : "entries"}). The orders that have it are at the top of this page.`)}>Stop it everywhere</button>
  </section>;
}
