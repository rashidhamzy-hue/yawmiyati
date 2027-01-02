// The owner's page "Products" (27 Dec 2026). Fifty products at a time from the server; eight columns, everything else in
// the panel of one product. Nothing here is approved, changed or saved, except a recall (OwnerRecall.tsx) and the place of a
// product: "Show first", "Never first" and the score of its picture (OwnerPlace.tsx).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { OwnerRecalls, RecallThis } from "@/components/owner/OwnerRecall";
import { PlaceOfProduct } from "@/components/owner/OwnerPlace";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";
import { SECTION_NAMES } from "@/lib/store/brain-client";
import type { MarketCode } from "@/lib/store/markets";
import { ownerPagesClient, pageProblem, type OwnerPages, type ProductDetails, type ProductQuery, type ProductRow, type ProductsAnswer, type Sort, type StockStore, type StoreChoice, type View } from "@/lib/store/owner-pages-client";
import { STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { isProductMediaId, productMediaPath } from "@/lib/store/product-media";
import { OFFER_WORDS, type OfferType } from "../../../supabase/functions/_shared/owner/labels";

const VIEW_NAMES: [View, string][] = [["all", "All"], ["ads", "Ready for ads"], ["dearer", "Dearer than shops"], ["low_profit", "Lowest profit"], ["out_of_stock", "Out of stock"], ["gone", "No longer at Taager"], ["no_shop", "No shop price"], ["hidden", "Hidden and why"]];
const VIEW_IDS = VIEW_NAMES.map(([v]) => v);
const SORT_NAMES: [Sort, string][] = [["place", "Place in the store"], ["picture", "Picture score"], ["orders", "Orders, 30 days"], ["views", "Views, 30 days"], ["profit", "Profit in dollars"], ["profit_pct", "Profit in percent"], ["price", "Our price"], ["gap_pct", "Against the shops"], ["shop", "Cheapest shop price"], ["stock", "Stock"], ["cost", "Taager cost"], ["minimum", "Taager minimum"], ["delivery", "Delivery"], ["offers", "Offers"], ["ad", "Ready for ads"], ["title", "Name"], ["store", "Store"], ["taager_id", "Taager ID"], ["sku", "SKU"]];
const usd = (n: number | null) => (n === null ? "–" : (n < 0 ? "-$" : "$") + Math.abs(n).toFixed(2));
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "date not known");
const select = "h-11 w-full min-w-0 rounded-control border bg-card px-2 text-sm font-semibold";
/** "12% dearer", "5% cheaper": the words carry it, never the colour alone. */
const against = (r: ProductRow) => (r.gap_pct === null ? "No shop price" : r.gap_pct === 0 ? "Same price" : r.gap_pct > 0 ? `${r.gap_pct}% dearer` : `${-r.gap_pct}% cheaper`);

function Picture({ row, size }: { row: ProductRow; size: "small" | "large" }) {
  const cls = (size === "small" ? "h-11 w-11" : "h-28 w-28") + " shrink-0 rounded-control border bg-surface object-contain";
  return row.image && isProductMediaId(row.image) ? <img src={productMediaPath(row.image, 360)} alt="" loading="lazy" className={cls} /> : <span className={cls + " grid place-items-center text-center text-2xs text-muted-foreground"}>No photo</span>;
}

type Filters = { store: StoreChoice; view: View; section: string; status: "" | "shown" | "hidden"; offer: "" | OfferType | "none"; q: string; sort: "" | Sort; dir: "asc" | "desc"; page: number };
/** "/admin/products?view=ads&store=eg": the links on Analytics open the right list. */
export function filtersFrom(search: string): Filters {
  const p = new URLSearchParams(search), view = p.get("view") as View, store = p.get("store") as MarketCode;
  return { store: STORE_ORDER.includes(store) ? store : "all", view: VIEW_IDS.includes(view) ? view : "all", section: "", status: "", offer: "", q: (p.get("q") ?? "").slice(0, 80), sort: "", dir: "desc", page: 1 };
}
const queryOf = (f: Filters): ProductQuery => ({ view: f.view, page: f.page, ...(f.section ? { section: f.section } : {}), ...(f.status ? { status: f.status } : {}), ...(f.offer ? { offer: f.offer } : {}), ...(f.q.trim() ? { q: f.q.trim() } : {}), ...(f.sort ? { sort: f.sort, dir: f.dir } : {}) });

export function OwnerProducts({ origin, publicKey, token }: OwnerPageProps) {
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [f, setF] = useState<Filters>(() => filtersFrom(window.location.search));
  const [typed, setTyped] = useState(f.q);
  const [data, setData] = useState<ProductsAnswer | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<ProductRow | null>(null);
  const [saving, setSaving] = useState(""), [recalls, setRecalls] = useState(0);
  const run = useRef(0), top = useRef<HTMLParagraphElement>(null);
  // What is left for us: counted by the stock control for the products our orders touch; for any other product nothing is taken yet.
  const [stock, setStock] = useState<StockStore[] | null>(null);
  useEffect(() => { let alive = true; pages.stock().then((x) => { if (alive && Array.isArray(x)) setStock(x); }).catch(() => undefined); return () => { alive = false; }; }, [pages]);
  const change = (x: Partial<Filters>) => setF((was) => ({ ...was, page: 1, ...x }));

  const load = useCallback(async () => {
    const mine = ++run.current; setLoading(true); setError("");
    try { const d = await pages.products(f.store, queryOf(f)); if (mine === run.current) setData(d); }
    catch (e) { if (mine === run.current) { setData(null); setError(pageProblem(e)); } }
    finally { if (mine === run.current) setLoading(false); }
  }, [pages, f]);
  useEffect(() => { void load(); }, [load]);
  // The search waits until the typing stops.
  useEffect(() => { if (typed === f.q) return; const t = setTimeout(() => change({ q: typed }), 400); return () => clearTimeout(t); }, [typed, f.q]);

  async function download() {
    setSaving("Preparing…");
    try {
      const url = URL.createObjectURL(await pages.productsFile(f.store, queryOf(f))), a = document.createElement("a");
      a.href = url; a.download = `products-${f.store}-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000); setSaving("");
    } catch { setSaving("Not downloaded. Try again."); }
  }
  const sortBy = (s: Sort, first: "asc" | "desc") => change({ sort: s, dir: f.sort === s ? (f.dir === "asc" ? "desc" : "asc") : first });
  // A function that returns the header, not a component: a component made here would be new at every drawing and lose the focus.
  const head = (s: Sort, label: string, first: "asc" | "desc" = "desc", end = true) => <th key={s} scope="col" aria-sort={f.sort === s ? (f.dir === "asc" ? "ascending" : "descending") : undefined} className={"py-1 font-semibold " + (end ? "pl-4 text-right" : "pr-2")}>
    <button type="button" onClick={() => sortBy(s, first)} className="min-h-9 font-semibold hover:underline">{label}{f.sort === s ? (f.dir === "asc" ? " ↑" : " ↓") : ""}</button></th>;
  const turn = (page: number) => { setF((was) => ({ ...was, page })); top.current?.scrollIntoView?.({ block: "start" }); };
  const filtered = Boolean(f.section || f.status || f.offer || f.q || f.view !== "all"), counts = data?.counts;

  if (error && !data) return <section className="rounded-card border bg-card p-6 text-sm" data-page-problem=""><h1 className="text-base font-extrabold">Products</h1><p role="status" className="mt-1">{error}</p>
    {!error.startsWith("Available") && <button type="button" onClick={() => void load()} className="btn-outline btn-compact mt-3">Try again</button>}</section>;
  return <div className="space-y-3" data-owner-products="">
    <h1 className="text-xl font-extrabold">Products</h1>
    <OwnerRecalls pages={pages} version={recalls} />
    <section aria-label="Choose products" className="space-y-2 rounded-card border bg-card px-4 py-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 2xl:grid-cols-6">
        <input type="search" aria-label="Search by name, Taager ID or SKU" placeholder="Name, Taager ID or SKU" value={typed} onChange={(e) => setTyped(e.target.value)} dir="auto" className="col-span-2 h-11 min-w-0 sm:col-span-4 2xl:col-span-2 rounded-control border bg-background px-3 text-base sm:text-sm" />
        <select aria-label="Store" value={f.store} onChange={(e) => change({ store: e.target.value as StoreChoice, section: "" })} className={select}><option value="all">All stores</option>{STORE_ORDER.map((m) => <option key={m} value={m}>{STORE_NAME[m]}</option>)}</select>
        <select aria-label="Section" value={f.section} onChange={(e) => change({ section: e.target.value })} className={select}><option value="">All sections</option>{[...new Set([...(data?.sections ?? []), ...(f.section ? [f.section] : [])])].map((s) => <option key={s} value={s}>{SECTION_NAMES[s] ?? s}</option>)}</select>
        <select aria-label="Shown or hidden" value={f.status} onChange={(e) => change({ status: e.target.value as Filters["status"] })} className={select}><option value="">Any status</option><option value="shown">Shown</option><option value="hidden">Hidden</option></select>
        <select aria-label="Offer" value={f.offer} onChange={(e) => change({ offer: e.target.value as Filters["offer"] })} className={select}><option value="">Any offer</option>{Object.entries(OFFER_WORDS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}<option value="none">No offer</option></select>
      </div>
      <div role="group" aria-label="Quick views" className="hidden flex-wrap gap-1.5 sm:flex">{VIEW_NAMES.map(([v, name]) => <button key={v} type="button" data-view={v} aria-pressed={f.view === v} onClick={() => change({ view: v, sort: "" })} className={"ym-option px-3 text-xs" + (f.view === v ? " ym-option-on" : "")}>{name}{counts && v !== "low_profit" ? <span className="font-normal text-muted-foreground"> {counts[v].toLocaleString("en-US")}</span> : null}</button>)}</div>
      <div className="grid grid-cols-2 gap-2 sm:hidden">
        <select aria-label="Quick view" value={f.view} onChange={(e) => change({ view: e.target.value as View, sort: "" })} className={select}>{VIEW_NAMES.map(([v, name]) => <option key={v} value={v}>{name}{counts && v !== "low_profit" ? ` (${counts[v]})` : ""}</option>)}</select>
        <select aria-label="Sort by" value={f.sort} onChange={(e) => change({ sort: e.target.value as Sort, dir: ["title", "store", "sku", "taager_id", "place"].includes(e.target.value) ? "asc" : "desc" })} className={select}><option value="">Usual order</option>{SORT_NAMES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
      </div>
    </section>

    <section aria-label="Products" aria-busy={loading} className="rounded-card border bg-card px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p ref={top} role="status" className="scroll-mt-4 text-sm font-bold" data-total="">{loading && !data ? "Reading your products…" : `${(data?.total ?? 0).toLocaleString("en-US")} ${data?.total === 1 ? "product" : "products"}`}{loading && data ? <span className="font-normal text-muted-foreground"> · updating…</span> : null}</p>
        <div className="flex items-center gap-3">
          <label className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">Sort by<select value={f.sort} onChange={(e) => change({ sort: e.target.value as Sort, dir: ["title", "store", "sku", "taager_id", "place"].includes(e.target.value) ? "asc" : "desc" })} className="h-11 rounded-control border bg-card px-2 text-sm font-semibold text-foreground"><option value="">Usual order</option>{SORT_NAMES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
          <button type="button" onClick={() => void download()} disabled={!data?.total || saving === "Preparing…"} className="min-h-11 text-sm font-semibold text-primary underline disabled:opacity-50">{saving || "Download"}</button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {data && data.total === 0 && <p className="py-4 text-sm text-muted-foreground" data-empty="">{filtered ? "No product matches. Change the filters above." : "No products in the store yet."}</p>}
      {data && data.total > 0 && <>
        <table className="hidden w-full text-left text-sm sm:table">
          <thead className="text-xs text-muted-foreground"><tr>{head("title", "Product", "asc", false)}{head("store", "Store", "asc", false)}{head("place", "Place", "asc")}{head("price", "Our price")}{head("profit", "Profit")}{head("gap_pct", "Against shops")}{head("stock", "Stock")}{head("ad", "Ads")}</tr></thead>
          <tbody>{data.rows.map((r) => <tr key={r.id} data-product={r.sku} className={"border-t" + (loading ? " opacity-60" : "")}>
            <td className="py-1.5 pr-3"><button type="button" onClick={() => setOpen(r)} className="flex min-h-11 w-full items-center gap-3 text-left"><Picture row={r} size="small" /><span className="min-w-0"><span dir="auto" className="line-clamp-2 max-w-sm font-semibold leading-6 hover:underline">{r.title}</span>{r.hidden_why && <span className="block text-xs text-gold-foreground">Hidden: {r.hidden_why}</span>}</span></button></td>
            <td className="pr-2">{r.store.toUpperCase()}</td>
            <td className="pl-4 text-right tabular-nums">{r.place ?? "–"}{r.picture_score !== null && <span className="block whitespace-nowrap text-xs text-muted-foreground">Picture {r.picture_score}/5</span>}</td>
            <td className="pl-4 text-right tabular-nums">{usd(r.price)}<span className="block whitespace-nowrap text-xs text-muted-foreground">{r.price_local}</span></td>
            <td className="pl-4 text-right tabular-nums">{usd(r.profit)}{r.profit_pct !== null && <span className="block text-xs text-muted-foreground">{r.profit_pct}%</span>}</td>
            <td className={"pl-4 text-right " + (r.gap_pct === null ? "text-muted-foreground" : r.gap_pct > 0 ? "font-semibold" : "")}>{against(r)}</td>
            <td className={"min-w-24 pl-4 text-right " + (r.stock_state === "out" || r.stock_state === "gone" ? "font-semibold text-destructive" : "")}>{r.stock}</td>
            <td className="pl-4 text-right">{r.ad_ok ? <b className="text-success">Ready</b> : <span className="text-muted-foreground">No</span>}</td>
          </tr>)}</tbody>
        </table>
        <ul className="divide-y sm:hidden">{data.rows.map((r) => <li key={r.id} data-product-card={r.sku} className={loading ? "opacity-60" : ""}><button type="button" onClick={() => setOpen(r)} className="flex w-full items-start gap-3 py-2 text-left">
          <Picture row={r} size="small" />
          <span className="min-w-0 flex-1 text-sm"><span dir="auto" className="line-clamp-2 font-semibold leading-6">{r.title}</span>
            <span className="block text-xs">{r.store.toUpperCase()}{r.place !== null ? ` · Place ${r.place}` : ""} · {usd(r.price)} ({r.price_local}) · Profit {usd(r.profit)}{r.profit_pct !== null ? ` (${r.profit_pct}%)` : ""}</span>
            {r.hidden_why ? <span className="block text-xs text-gold-foreground">Hidden: {r.hidden_why}</span> : <span className="block text-xs text-muted-foreground">{r.gap_pct === null ? "No shop price" : against(r) + (r.gap_pct ? " than shops" : " as shops")} · Stock: {r.stock}{r.ad_ok && <b className="text-success"> · Ready for ads</b>}</span>}
          </span></button></li>)}</ul>
        {data.pages > 1 && <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t pt-2 text-sm">
          <button type="button" disabled={loading || data.page <= 1} onClick={() => turn(data.page - 1)} className="btn-outline btn-compact disabled:opacity-40">Previous</button>
          <span>Page {data.page} of {data.pages}</span>
          <button type="button" disabled={loading || data.page >= data.pages} onClick={() => turn(data.page + 1)} className="btn-outline btn-compact disabled:opacity-40">Next</button>
        </nav>}
      </>}
      {data && <p className="mt-1 text-xs text-muted-foreground">{data.last_full_sync ? `Stock and Taager prices as of the full sync of ${day(data.last_full_sync)}.` : "No full Taager sync yet."} Profit is for one delivered piece.</p>}
    </section>
    {open && <Details key={open.id} pages={pages} row={open} stock={stock} onClose={() => setOpen(null)} onRecall={() => { setRecalls((n) => n + 1); void load(); }} onPlace={load} />}
  </div>;
}

/** "16 pieces" from the stock control; words where nothing of ours is taken, and where it is not counted. */
export function leftForUs(stock: StockStore[] | null, r: Pick<ProductRow, "store" | "our_url">): string {
  const s = stock?.find((x) => x.store === r.store), slug = decodeURIComponent(r.our_url.split(/[?#]/)[0]!.split("/").filter(Boolean).at(-1) ?? "");
  if (!s) return "not available";
  if (!s.on) return "not counted: stock control is off here";
  const p = s.products.find((x) => x.slug === slug);
  if (!p) return "all that Taager has: no open order of ours takes any";
  return p.pieces_left === null ? "not known" : `${Math.max(0, p.pieces_left).toLocaleString("en-US")} ${p.pieces_left === 1 ? "piece" : "pieces"}${p.step === "closed" ? ", closed for now" : p.step === "low" ? ", running low" : ""}`;
}

function Details({ pages, row, stock, onClose, onRecall, onPlace }: { pages: OwnerPages; row: ProductRow; stock: StockStore[] | null; onClose: () => void; onRecall: () => void; onPlace: () => Promise<void> }) {
  const box = useRef<HTMLDialogElement>(null);
  const [d, setD] = useState<ProductDetails | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false), [again, setAgain] = useState(0);
  useEffect(() => { const b = box.current; if (b && !b.open) { if (typeof b.showModal === "function") b.showModal(); else b.setAttribute("open", ""); } }, []);
  useEffect(() => { let alive = true; pages.product(row.store, row.id).then((x) => { if (alive) setD(x); }).catch((e) => { if (alive) setError(pageProblem(e)); }); return () => { alive = false; }; }, [pages, row, again]);
  const r = d?.row ?? row, line = (name: string, value: React.ReactNode) => <div className="flex justify-between gap-4 border-t py-1.5"><dt className="text-muted-foreground">{name}</dt><dd className="min-w-0 text-right font-semibold">{value}</dd></div>;
  const shop = (s: NonNullable<ProductRow["shop"]>) => <><a href={s.url} target="_blank" rel="noreferrer noopener" className="text-primary underline">{s.name}</a>, {usd(s.delivered_usd)}<span className="block text-xs font-normal text-muted-foreground">{s.delivery_stated ? "with its delivery" : "with the usual delivery; the shop states none"}, seen {day(s.seen_at)}</span></>;
  return <dialog ref={box} onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current?.close?.(); }} aria-labelledby="product-name" dir="ltr" data-product-panel=""
    className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto border-0 bg-card p-0 text-foreground backdrop:bg-foreground/40 sm:ml-auto sm:max-w-md">
    <div className="space-y-3 p-4">
      <div className="flex items-start gap-3"><Picture row={r} size="large" /><h2 id="product-name" dir="auto" className="min-w-0 flex-1 text-base font-extrabold">{r.title}</h2>
        <button type="button" aria-label="Close" onClick={() => (box.current?.close ? box.current.close() : onClose())} className="btn-icon shrink-0"><X className="h-5 w-5" aria-hidden="true" /></button></div>
      <div className="flex flex-wrap gap-2"><a href={r.our_url} target="_blank" rel="noreferrer" className="btn-outline btn-compact">Our page</a>
        {r.taager_url ? <a href={r.taager_url} target="_blank" rel="noreferrer" className="btn-outline btn-compact">Taager page</a>
          : <button type="button" onClick={() => void navigator.clipboard?.writeText(r.sku).then(() => setCopied(true))} className="btn-outline btn-compact">{copied ? "SKU copied" : "Copy SKU for Taager"}</button>}</div>
      {!r.taager_url && <p className="text-xs text-muted-foreground">Taager's page address is not known for this product. Search Taager with its SKU.</p>}
      {(d?.hidden_story ?? r.hidden_why) && <div className="rounded-card border border-gold/60 bg-gold-soft px-3 py-2 text-sm" data-hidden-why=""><b>Hidden from shoppers.</b> {d?.hidden_story ?? r.hidden_why}</div>}
      {(d?.row ?? r).shown && <PlaceOfProduct pages={pages} row={r} after={async () => { setAgain((n) => n + 1); await onPlace(); }} />}
      <section><h3 className="text-sm font-extrabold">How its price was decided</h3>
        {d ? <ul className="mt-1 list-disc space-y-1 pl-5 text-sm" data-price-story="">{d.price_story.map((t) => <li key={t}>{t}</li>)}</ul> : error ? <p role="alert" className="text-sm">{error}</p> : <p role="status" className="text-sm text-muted-foreground">Reading…</p>}</section>
      <dl className="text-sm">
        {line("Store", STORE_NAME[r.store])}{line("Section", r.section ? SECTION_NAMES[r.section] ?? r.section : "none")}{line("Taager ID", r.taager_id ?? "not known")}{line("SKU", r.sku)}
        {line("Left for us", leftForUs(stock, r))}
        {line("Stock at Taager", <>{r.stock}<span className="block text-xs font-normal text-muted-foreground">read {day(r.synced_at)}</span></>)}
        {line("Taager cost", usd(r.cost))}{line("Taager minimum", usd(r.minimum))}{line("Our price", <>{usd(r.price)}<span className="block text-xs font-normal text-muted-foreground">{r.price_local}{d?.price_since ? `, since ${day(d.price_since)}` : ""}</span></>)}
        {line("Delivery the shopper pays", r.delivery ? usd(r.delivery) : "Free")}{line("Profit", r.profit === null ? "not known" : `${usd(r.profit)} (${r.profit_pct}%)`)}
        {line("Cheapest identical in a shop", r.shop ? shop(r.shop) : "none on file")}{line("Against that shop", against(r))}
        {r.taager_seller && line("Another Taager seller (not a shop price)", shop(r.taager_seller))}
        {line("Offers", r.offers.length ? <>{r.offers.map((o) => OFFER_WORDS[o]).join(", ")}{d?.quantity.map((q) => <span key={q.quantity} className="block text-xs font-normal text-muted-foreground">{q.quantity} for {usd(q.price)}</span>)}{d?.daily_price ? <span className="block text-xs font-normal text-muted-foreground">Today: {usd(d.daily_price)}</span> : null}</> : "none")}
        {line("Ads", r.ad_ok ? (r.ad_level === "B" ? "Ready for small tests with free credit: no shop sells the same item" : "Ready: it passes at a real shop") : <>Not ready<span className="block text-xs font-normal text-muted-foreground">{r.ad_why.join(" ")}</span></>)}
        {line("Last 30 days", `${r.views.toLocaleString("en-US")} ${r.views === 1 ? "view" : "views"}, ${r.orders} ${r.orders === 1 ? "order" : "orders"}`)}
      </dl>
      <RecallThis pages={pages} store={r.store} sku={r.sku} after={onRecall} />
      {d?.note && <p className="text-xs text-muted-foreground">Store check note: <span dir="auto">{d.note}</span></p>}
    </div>
  </dialog>;
}
