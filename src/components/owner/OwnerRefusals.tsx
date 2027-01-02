// Refused and false orders on the owner's Analytics page: per store, product, city, campaign and ad. Counts always; a share
// only once enough orders are finished (owner_refusals decides), so that three orders never look like a conclusion.
import { useEffect, useState } from "react";
import type { MarketCode } from "@/lib/store/markets";
import { pageProblem, type OwnerPages, type RefusalRow, type Refusals } from "@/lib/store/owner-pages-client";
import { STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";

const KINDS: [RefusalRow["kind"], string][] = [["store", "Whole store"], ["product", "By product"], ["city", "By city or region"], ["campaign", "By campaign"], ["ad", "By ad"]];
const facts = (r: RefusalRow) => [`${r.placed} placed`, `${r.confirmed} confirmed`, `${r.delivered} delivered`, `${r.refused} refused`, ...(r.no_answer ? [`${r.no_answer} never answered`] : []), ...(r.false_orders ? [`${r.false_orders} false`] : []), ...(r.cancelled ? [`${r.cancelled} cancelled on the call`] : []), ...(r.returned ? [`${r.returned} returned`] : [])].join(" · ");
const share = (r: RefusalRow) => r.refused_share === null && r.false_share === null ? "Too early to judge" : [r.refused_share === null ? null : `${r.refused_share}% refused at the door`, r.false_share === null ? null : `${r.false_share}% false or no answer`].filter(Boolean).join(", ");

export function OwnerRefusals({ pages, store }: { pages: OwnerPages; store: MarketCode | "all" }) {
  const [open, setOpen] = useState(false), [data, setData] = useState<Refusals[] | null>(null), [error, setError] = useState("");
  useEffect(() => {
    if (!open) return; let alive = true; setData(null); setError("");
    Promise.all((store === "all" ? STORE_ORDER : [store]).map((m) => pages.refusals(m, 60))).then((x) => { if (alive) setData(x); }).catch((e) => { if (alive) setError(pageProblem(e)); });
    return () => { alive = false; };
  }, [open, store, pages]);
  const some = data?.filter((d) => d.rows.length) ?? [], first = data?.[0];
  return <section aria-labelledby="an-refused" className="rounded-card border bg-card px-4 py-3" data-refusals=""><details onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary className="cursor-pointer py-2 leading-7"><h2 id="an-refused" className="inline text-base font-extrabold">Refused and false orders</h2> <span className="text-sm text-muted-foreground">· last 60 days</span></summary>
    {error ? <p role="status" className="mt-1 text-sm">{error}</p> : !data ? <p className="mt-1 text-sm text-muted-foreground">Reading…</p> : <>
      {first && <p className="mt-1 text-xs text-muted-foreground">A percentage appears only after {first.judge_orders} finished orders. Over {first.refused_limit}% refused or {first.false_limit}% false, clearly and not by chance, you are warned and the ads system is told to stop.</p>}
      {!some.length && <p className="mt-1 text-sm text-muted-foreground" data-empty="">No orders in the last 60 days.</p>}
      {some.map((d) => <div key={d.store} className="mt-2" data-refusals-store={d.store}><h3 className="text-sm font-extrabold">{STORE_NAME[d.store]}</h3>
        {KINDS.map(([kind, name]) => { const rows = d.rows.filter((r) => r.kind === kind).sort((a, b) => Number(b.stopped) - Number(a.stopped) || b.placed - a.placed); return rows.length ? <div key={kind} className="mt-1"><h4 className="text-xs font-semibold text-muted-foreground">{name}</h4>
          <ul className="divide-y text-sm">{rows.slice(0, 10).map((r) => <li key={r.key} className="py-1.5"><p className="flex flex-col leading-7 sm:flex-row sm:justify-between sm:gap-3"><b className="min-w-0 break-words"><bdi>{kind === "store" ? STORE_NAME[d.store] : r.title}</bdi></b><span className={"sm:shrink-0 " + (r.stopped ? "font-bold text-destructive" : "text-muted-foreground")}>{r.stopped ? "Do not advertise. " : ""}{share(r)}</span></p><p className="text-xs text-muted-foreground">{facts(r)}</p></li>)}</ul></div> : null; })}</div>)}
    </>}
  </details></section>;
}
