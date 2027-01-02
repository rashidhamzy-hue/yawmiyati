// The Master's tasks by the clock on Today (session M8): the time, the minutes, the clicks and a tick. The clicks of the next task stand open; the
// others open with a tap. A click that leads to one of these pages is a link.
import { Check, ChevronDown } from "lucide-react";
import { PageLink } from "@/components/owner/page-link";
import { muted } from "@/components/owner/owner-parts";
import type { MarketCode } from "@/lib/store/markets";
import { adminWords, placeOf } from "@/lib/store/master-words";
import type { DayTask } from "@/lib/store/owner-day";
import { STORE_NAME } from "@/lib/store/owner-simple";

export function DayClock({ tasks, done, tick, now }: { tasks: DayTask[]; done: ReadonlySet<string>; tick: (ref: string) => void; now: number }) {
  const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", hour: "2-digit", minute: "2-digit" }).format(new Date(now));
  const next = tasks.find((t) => !done.has(t.ref) && t.at >= clock) ?? tasks.find((t) => !done.has(t.ref));
  return <ol className="mt-1 divide-y text-sm" data-master-today="">{tasks.map((t) => { const off = done.has(t.ref), steps = t.steps ?? [];
    return <li key={t.ref} data-master-task={t.ref} data-done={off} className="flex items-start gap-3 py-2">
      <button type="button" role="checkbox" aria-checked={off} aria-label={`Done: ${t.goal}`} onClick={() => tick(t.ref)} className="-m-2 grid h-11 w-11 shrink-0 place-items-center"><span className={"grid h-6 w-6 place-items-center rounded-full border-2 " + (off ? "border-success bg-success text-primary-foreground" : "border-input bg-background")}>{off && <Check className="h-4 w-4" aria-hidden="true" />}</span></button>
      <div className="min-w-0 flex-1"><p className={off ? "line-through " + muted : "font-semibold"}>{t.goal}{t.stores.length ? ` (${t.stores.map((s) => STORE_NAME[s as MarketCode] ?? s).join(", ")})` : ""}</p>
        <p className={"text-xs " + muted}>{t.at} · {t.minutes} {t.minutes === 1 ? "minute" : "minutes"}{off ? " · done" : ""}</p>
        {steps.length > 0 && !off && <details open={t === next} className="group"><summary className="flex min-h-9 cursor-pointer items-center text-xs font-semibold text-primary">{steps.length === 1 ? "The one step" : `The ${steps.length} steps`}<ChevronDown className="ml-1 h-4 w-4 group-open:rotate-180" aria-hidden="true" /></summary>
          <ol className="list-decimal space-y-1 pl-5">{steps.map((s) => { const to = placeOf(s), words = adminWords(s); return <li key={s}>{to ? <PageLink href={to} className="font-semibold text-primary underline">{words}</PageLink> : words}</li>; })}</ol></details>}</div>
    </li>; })}</ol>;
}
