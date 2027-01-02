// One setting, one card (30 Dec 2026): a title, ONE coloured status, one short sentence, one main button. Everything else is behind "More".
// Without a step of its own the main button is what opens the rest.
import { useEffect, useId, useState, type ReactNode } from "react";

export type SettingState = "On" | "Off" | "Needs you" | "Reading" | "Not available";
const PILL: Record<SettingState, string> = { On: "bg-success/10 text-success", Off: "bg-muted text-muted-foreground", "Needs you": "bg-gold text-gold-foreground", Reading: "text-muted-foreground", "Not available": "bg-destructive/10 text-destructive" };

export function StatusPill({ state }: { state: SettingState }) {
  return <span data-state={state} className={"inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-bold " + PILL[state]}>{state === "Reading" ? "Reading…" : state}</span>;
}

type Props = { id: string; title: string; state: SettingState; says: ReactNode;
  /** The one step that matters now. Left out: the main button opens the rest, and `open` is its name. */
  main?: { label: string; onClick?: () => void; href?: string; disabled?: boolean } | null; open?: string;
  /** What happened, and what must be seen without opening anything. */
  note?: ReactNode; below?: ReactNode; children?: ReactNode;
  /** Keep the rest mounted while it is closed (the Live link must hear Taager). */
  keep?: boolean };

export function SettingCard({ id, title, state, says, main, open: opener = "Open", note, below, children, keep }: Props) {
  const [open, setOpen] = useState(false), rest = useId(), has = children != null && children !== false;
  // "/admin/settings#sync" leads to this card: then it is open.
  useEffect(() => { const look = () => { if (window.location.hash === "#" + id) setOpen(true); }; look(); window.addEventListener("hashchange", look); return () => window.removeEventListener("hashchange", look); }, [id]);
  const toggle = { type: "button" as const, "aria-expanded": open, "aria-controls": rest, "data-more-of": id, onClick: () => setOpen(!open) };
  return <section id={id} data-setting={id} aria-labelledby={rest + "h"} className={"min-w-0 scroll-mt-4 rounded-card border bg-card p-4 " + (open ? "md:col-span-2" : "")}>
    <div className="flex items-start justify-between gap-3"><h2 id={rest + "h"} className="text-base font-extrabold leading-7">{title}</h2><StatusPill state={state} /></div>
    <p className="mt-1 text-sm text-muted-foreground" data-says="">{says}</p>
    {note ? <p role="status" className="mt-2 text-sm font-semibold">{note}</p> : null}
    {below}
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {main && (main.href ? <a href={main.href} target="_blank" rel="noreferrer" className="btn-primary btn-compact" data-main={id}>{main.label}</a>
        : <button type="button" disabled={main.disabled} onClick={main.onClick} className="btn-primary btn-compact" data-main={id}>{main.label}</button>)}
      {has && <button {...toggle} className={main ? "min-h-11 px-3 text-sm font-semibold text-primary underline" : "btn-outline btn-compact"}>{open ? "Close" : main ? "More" : opener}</button>}
    </div>
    {has && (open || keep) && <div id={rest} hidden={!open} className="mt-3 border-t pt-3 text-sm" data-rest={id}>{children}</div>}
  </section>;
}

/** A step that cannot be taken back by a tap: it stands apart, says in one sentence what will happen, and its button always asks first. */
export function DangerZone({ id, title, says, children }: { id: string; title: string; says: ReactNode; children: ReactNode }) {
  return <section aria-labelledby={"danger-" + id} data-danger={id} className="mt-4 rounded-card border border-destructive/40 bg-destructive/5 px-4 py-3">
    <h3 id={"danger-" + id} className="font-extrabold text-destructive">{title}</h3>
    <p className="mt-1">{says}</p>
    <div className="mt-2">{children}</div>
  </section>;
}
