// The one list of problems on Home (docs/handoff/WATCH.md): the same words Telegram uses, from the same list. Nothing is shown when nothing is wrong,
// except one closed line with the free limits. The night's work and a late sync have their own lines above, so they are not said twice.
import { useEffect, useState } from "react";
import type { OwnerPages, ProblemsNow } from "@/lib/store/owner-pages-client";
import { card, Fold, heading, muted } from "@/components/owner/owner-parts";
import { STORE_NAME } from "@/lib/store/owner-simple";
import type { MarketCode } from "@/lib/store/markets";
import { LIMIT, problemText, type ProblemRow } from "../../../supabase/functions/_shared/watch/problem-words";

const SAID_ABOVE = new Set(["nightly", "sync_late"]);
const name = (s: string) => STORE_NAME[s as MarketCode] ?? s;
/** `onRows` tells the page how many problems stand here, so that it never says "nothing needs you" above them. */
export function OwnerProblems({ pages, onRows }: { pages: OwnerPages; onRows?: (problems: number) => void }) {
  const [now, setNow] = useState<ProblemsNow | null>(null);
  useEffect(() => { let alive = true; pages.problems().then((p) => { if (alive && p && Array.isArray(p.problems)) setNow(p); }).catch(() => undefined); return () => { alive = false; }; }, [pages]);
  const kinds = now ? [...new Set(now.problems.map((p) => p.kind))].filter((k) => !SAID_ABOVE.has(k)) : [];
  const list = now ? kinds.flatMap((k) => { const rows = now.problems.filter((p) => p.kind === k), t = problemText(k, rows.map((p) => ({ ...p.detail, store: p.store }) as ProblemRow), name, (s) => now.open.includes(s)); return t ? [{ k, t, since: rows[0]!.since }] : []; }) : [];
  useEffect(() => { onRows?.(list.length); }, [list.length, onRows]);
  if (!now) return null;
  return <>
    {list.length > 0 && <section aria-labelledby="problems-h" className={card + " border-destructive/50"} data-problems="">
      <h2 id="problems-h" className={heading}>Problems now</h2>
      <ul className="divide-y divide-border">{list.map(({ k, t, since }) => <li key={k} data-problem={k} className="py-2 text-sm"><p className="font-bold">{t.title}</p>{t.lines.map((l, i) => <p key={i}>{l}</p>)}
        <p className={"text-xs " + muted}>Since {new Date(since).toLocaleString("en-GB", { timeZone: "Asia/Beirut", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}. It closes by itself when it is over.</p></li>)}</ul>
    </section>}
    {(now.usage?.length ?? 0) > 0 && <Fold id="free-limits" title="Free limits" data-free-limits="">
      <ul className="divide-y divide-border text-sm">{now.usage.map((u) => <li key={u.item} className="flex flex-wrap justify-between gap-x-4 py-1.5"><span className="min-w-0 flex-1 basis-60">{LIMIT[u.item]?.[0] ?? u.item}</span>
        <span className="tabular-nums">{u.used === null || u.how === "none" ? "No figure" : `${Math.round((u.used * 100) / u.free_limit)}%${u.how === "estimate" ? " (estimate)" : ""}`}</span></li>)}</ul>
    </Fold>}
  </>;
}
