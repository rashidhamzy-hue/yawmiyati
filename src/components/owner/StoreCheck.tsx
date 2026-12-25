// The store check on the owner page (1 Dec 2026): every product on the store against the rules, so a mistake seen once
// is caught everywhere. Read only; fixes go through the queue (rewrites, offers, retirements) or the next build.
import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { MarketCode } from "@/lib/store/markets";
import { SECTION_NAMES, STORE_CHECK_RULES, STORE_CHECK_SELF_HEALING, type StoreCheck as Check } from "@/lib/store/brain-client";

export function StoreCheck({ market, load }: { market: MarketCode; load: (m: MarketCode) => Promise<Check> }) {
  const [check, setCheck] = useState<Check | null>(null), [error, setError] = useState("");
  useEffect(() => { let live = true; setCheck(null); setError("");
    load(market).then((c) => { if (live) setCheck(c); }).catch(() => { if (live) setError("The store check could not be read. Press Refresh."); });
    return () => { live = false; }; }, [market, load]);
  if (error) return <p role="alert" className="rounded-card border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>;
  if (!check) return null;
  // A product hidden only while Taager is out of stock needs nobody: it is listed apart, not as "needs attention" (7 Dec 2026).
  const selfHealing = check.products.filter((p) => p.problems.length > 0 && p.problems.every((k) => STORE_CHECK_SELF_HEALING.has(k)));
  const needs = check.products.filter((p) => !selfHealing.includes(p));
  const flagged = needs.length, thin = check.sections.filter((s) => s.thin);
  const counts = Object.entries(check.counts).filter(([k]) => !STORE_CHECK_SELF_HEALING.has(k)).sort((a, b) => b[1] - a[1]);
  return <section aria-label="Store check" className="rounded-media border bg-card p-5 shadow-soft sm:p-6" data-store-check="">
    <div className="flex items-start gap-3">
      <span className={"grid h-10 w-10 shrink-0 place-items-center rounded-full " + (flagged ? "bg-gold-soft text-gold-foreground" : "bg-success text-primary-foreground")}><ShieldCheck className="h-5 w-5" aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <h2 className="font-extrabold">Store check: {flagged ? `${flagged} of ${check.products_on_store} products need attention` : "nothing needs you"}</h2>
        {selfHealing.length > 0 && <p className="text-sm font-semibold">{selfHealing.length} product{selfHealing.length === 1 ? " is" : "s are"} hidden while out of stock at Taager and come{selfHealing.length === 1 ? "s" : ""} back by itself.</p>}
        <p className="text-sm text-muted-foreground">Every product on the store against the rules (pictures, sets, margin, quantity deals, sections). The brain fixes these through the queue; nothing here changes the store by itself.</p>
      </div>
    </div>
    {counts.length > 0 && <ul className="mt-4 grid gap-2 sm:grid-cols-2">{counts.map(([k, n]) => <li key={k} className="rounded-card bg-background px-3 py-2 text-sm"><b>{n}</b> · {STORE_CHECK_RULES[k] ?? k.replace(/_/g, " ")}</li>)}</ul>}
    <p className="mt-4 text-sm font-semibold">Products per section{thin.length ? ` (${thin.length} thin, under 12)` : ""}</p>
    <div className="mt-2 flex flex-wrap gap-2">{check.sections.map((s) => <span key={s.category} className={"rounded-full px-3 py-1 text-xs font-bold " + (s.thin ? "bg-gold-soft text-gold-foreground" : "bg-success/10 text-success")}>{SECTION_NAMES[s.category] ?? s.category}: {s.visible}</span>)}</div>
    {flagged > 0 && <details className="mt-4"><summary className="cursor-pointer text-sm font-bold">See the {flagged} product{flagged === 1 ? "" : "s"}</summary>
      <ul className="mt-2 divide-y text-sm">{needs.map((p) => <li key={p.listing_id} className="py-2">
        <a href={`/${market}/p/${p.slug}`} target="_blank" rel="noreferrer" className="font-semibold underline-offset-2 hover:underline" dir="rtl">{p.title}</a>
        {p.price_usd !== null && <span className="ms-2 text-xs text-muted-foreground">${p.price_usd} · profit ${p.profit_usd ?? "?"}{p.margin_pct !== null ? ` (${p.margin_pct}%)` : ""}</span>}
        <ul className="mt-1 list-disc ps-5 text-muted-foreground">{p.problems.map((k) => <li key={k}>{STORE_CHECK_RULES[k] ?? k.replace(/_/g, " ")}</li>)}</ul>
      </li>)}</ul></details>}
  </section>;
}
