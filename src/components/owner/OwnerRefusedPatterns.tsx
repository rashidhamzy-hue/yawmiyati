// Learning without people (31 Dec 2026, docs/handoff/CUSTOMER-DATA.md): what refused parcels have in common, by area, by section and by source.
// Figures only. The database shows no group of fewer than ten orders that reached the door, so this page cannot point at one household.
import { useEffect, useState } from "react";
import type { MarketCode } from "@/lib/store/markets";
import { pageProblem, type OwnerPages, type RefusedGroup, type RefusedPatterns } from "@/lib/store/owner-pages-client";
import { STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";

const KINDS: [RefusedGroup["kind"], string][] = [["area", "By area"], ["section", "By section"], ["source", "By source"]];
const DAYS = 90;

export function OwnerRefusedPatterns({ pages, store }: { pages: Pick<OwnerPages, "refusedPatterns">; store: MarketCode | "all" }) {
  const [open, setOpen] = useState(false), [data, setData] = useState<RefusedPatterns[] | null>(null), [error, setError] = useState("");
  useEffect(() => {
    if (!open) return; let alive = true; setData(null); setError("");
    Promise.all((store === "all" ? STORE_ORDER : [store]).map((m) => pages.refusedPatterns(m, DAYS))).then((x) => { if (alive) setData(x); }).catch((e) => { if (alive) setError(pageProblem(e)); });
    return () => { alive = false; };
  }, [open, store, pages]);
  const least = data?.[0]?.least ?? 10;
  return <section aria-labelledby="an-patterns" className="rounded-card border bg-card px-4 py-3" data-refused-patterns=""><details onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary className="cursor-pointer py-2 leading-7"><h2 id="an-patterns" className="inline text-base font-extrabold">What refused parcels have in common</h2> <span className="text-sm text-muted-foreground">· last {DAYS} days</span></summary>
    {error ? <p role="status" className="mt-1 text-sm">{error}</p> : !data ? <p className="mt-1 text-sm text-muted-foreground">Reading…</p> : <>
      <p className="mt-1 text-xs text-muted-foreground">Figures only, no customer and no order. A group is shown only with {least} or more parcels that reached the door; smaller groups are not shown at all.</p>
      {data.map((d) => <div key={d.store} className="mt-2" data-patterns-store={d.store} data-enough={String(d.enough)}><h3 className="text-sm font-extrabold">{STORE_NAME[d.store]}</h3>
        {!d.enough ? <p className="text-sm text-muted-foreground">Too early: fewer than {d.least} parcels reached the door.</p> : <>
          <p className="text-sm">{d.refused} of {d.door} parcels were refused at the door.{d.hidden_groups ? ` ${d.hidden_groups} smaller ${d.hidden_groups === 1 ? "group is" : "groups are"} not shown.` : ""}</p>
          {KINDS.map(([kind, name]) => { const rows = d.groups.filter((g) => g.kind === kind); return rows.length ? <div key={kind} className="mt-1"><h4 className="text-xs font-bold text-muted-foreground">{name}</h4>
            <ul className="divide-y text-sm">{rows.slice(0, 12).map((g) => <li key={g.key} className="flex flex-col py-1.5 leading-7 sm:flex-row sm:justify-between sm:gap-3" data-pattern={kind + ":" + g.key}>
              <b className="min-w-0 break-words"><bdi>{g.key}</bdi></b><span>{g.refused} of {g.door} refused ({g.refused_share}%){g.surely_above !== null ? `, surely above ${g.surely_above}%` : ""}</span></li>)}</ul></div> : null; })}
        </>}
      </div>)}
    </>}
  </details></section>;
}
