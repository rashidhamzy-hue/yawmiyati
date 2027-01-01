// Prices of each store (docs/handoff/SMART-PRICING.md): what they are compared with, the switch of smart pricing, the one first alignment and the proven payout rate.
import { useCallback, useEffect, useState } from "react";
import { muted, useAct } from "@/components/owner/owner-parts";
import { SettingCard } from "@/components/owner/SettingCard";
import type { ComparisonCount, OwnerPages, PriceRules } from "@/lib/store/owner-pages-client";
import { STORE_NAME } from "@/lib/store/owner-simple";

const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
/** What the one first alignment of a store waits for. */
export function alignmentWords(a: PriceRules["alignment"]): string {
  if (a.done_at) return `All prices were set once on ${day(a.done_at)}: ${a.result?.up ?? 0} up, ${a.result?.down ?? 0} down. Since then a price moves at most 5% a night.`;
  return ({ off: "Switched off: prices stay as they are.", store_open: "It will not run: the store is open.", had_orders: "It will not run: the store has had an order.",
    paused: "It runs once by itself, in the first night after you end the catalogue pause.", sync_not_fresh: "It runs once by itself, in the first night after a new Taager sync.", done: "Done." } as const)[a.waits ?? "sync_not_fresh"]
    ?? "It runs once by itself, tonight.";
}
const LEFT: Record<keyof ComparisonCount["left_out"], string> = { not_sure: "not surely the same product", delivery_not_stated: "without a stated delivery fee", typing_error: "an obvious typing error", too_old: "too old", not_in_the_store: "not in our store" };
export const countWords = (c: ComparisonCount): string => { const out = (Object.keys(LEFT) as (keyof typeof LEFT)[]).filter((k) => c.left_out[k]).map((k) => `${c.left_out[k]} ${LEFT[k]}`);
  return `${c.real} from real shops and ${c.similar} from similar stores${out.length ? `. Left out: ${out.join(", ")}` : ""}.`; };
/** What a click on the file shows when the server refuses it. */
const refused = (e: unknown) => { const row = /(wrong_row|similar_store_among_real_shops|wrong_rule): ([a-z0-9 ]+)/.exec(String((e as Error)?.message ?? "")); return `This file cannot be used${row ? `: ${row[2]} is not right` : ""}. Nothing was saved.`; };

function Payout({ row, busy, save }: { row: PriceRules; busy: boolean; save: (rate: number | null, asOf: string) => void }) {
  const [rate, setRate] = useState(""), [at, setAt] = useState(() => new Date().toISOString().slice(0, 10)), n = Number(rate.replace(",", ".")), ok = rate.trim() !== "" && n > 0 && Number.isFinite(n);
  if (row.payout_proven) return <p className="mt-2">Taager&apos;s payout is proven: {row.payout_per_usd} {row.currency} for a dollar. <button type="button" disabled={busy} className="min-h-11 px-2 font-semibold text-primary underline" onClick={() => save(null, at)}>Take it back</button></p>;
  return <details className="mt-1"><summary className="cursor-pointer py-2 font-semibold">After the first real payout</summary><p className={muted}>How much {row.currency} did Taager pay for one dollar? The limits of this store count with it from then on.</p>
    <div className="mt-1 flex flex-wrap items-end gap-2"><label className="grid text-sm">{row.currency} for 1 dollar<input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} className="min-h-11 w-32 rounded-control border bg-background px-2 text-base" /></label>
      <label className="grid text-sm">Paid on<input type="date" value={at} onChange={(e) => setAt(e.target.value)} className="min-h-11 rounded-control border bg-background px-2 text-base" /></label>
      <button type="button" disabled={busy || !ok || !at} className="btn-outline btn-compact disabled:opacity-50" onClick={() => save(n, at)}>Save the rate</button></div></details>;
}

export function OwnerPrices({ pages }: { pages: OwnerPages }) {
  const [rows, setRows] = useState<PriceRules[] | null>(null), [file, setFile] = useState<{ body: unknown; count: ComparisonCount } | null>(null);
  // Before the database update this card simply is not there.
  const load = useCallback(() => pages.priceRules().then((r) => setRows(Array.isArray(r) ? r : null)).catch(() => setRows(null)), [pages]);
  useEffect(() => { void load(); }, [load]);
  const { busy, note, setNote, act } = useAct(load);
  if (!rows?.length) return null;
  const on = rows.filter((r) => r.smart), compared = rows.reduce((n, r) => n + r.real + r.similar, 0), newest = rows.map((r) => r.newest).filter((d): d is string => !!d).sort().at(-1);
  const pick = async (f: File | undefined) => { setFile(null); setNote(""); if (!f) return;
    try { const body: unknown = JSON.parse(await f.text()); setFile({ body, count: await pages.comparisons(body, false) }); } catch (e) { setNote(refused(e)); } };
  return <SettingCard id="prices" title="Prices and comparisons" state={on.length ? "On" : "Off"} note={note} open="Open prices"
    says={`${on.length ? `Smart pricing works in ${on.map((r) => STORE_NAME[r.store]).join(", ")}.` : "Smart pricing starts by itself with each store's first price alignment."} ${compared ? `${compared} prices of other shops are known, newest ${day(newest!)}.` : "No price of another shop is known."}`}>
    <h3 className="font-extrabold">Prices of other shops</h3>
    <p className={muted}>Choose the comparison file Claude gave you. You see what it holds before anything is saved.</p>
    <input type="file" accept=".json,application/json" aria-label="Comparison file" disabled={!!busy} className="mt-2 block w-full text-sm" onChange={(e) => void pick(e.target.files?.[0])} />
    {file && <div className="mt-2" data-comparisons=""><p>{countWords(file.count)}</p><button type="button" disabled={!!busy || file.count.real + file.count.similar === 0} className="btn-primary btn-compact mt-2 disabled:opacity-50"
      onClick={() => void act("file", null, () => pages.comparisons(file.body, true).then((c) => { setFile(null); return c; }), (c) => "Saved: " + countWords(c as ComparisonCount))}>Save these prices</button></div>}
    <ul className="mt-4 divide-y border-t">{rows.map((r) => <li key={r.store} className="py-3" data-price-store={r.store}>
      <h3 className="font-extrabold">{STORE_NAME[r.store]}</h3>
      <p>{r.real} products compared with real shops, {r.pass} of them pass{r.similar_above_percent === null ? "" : `; ${r.similar} compared with similar stores, which we may be at most ${r.similar_above_percent}% above`}. A comparison counts for {r.days} days.</p>
      <p>{r.never_featured} {r.never_featured === 1 ? "product is" : "products are"} never featured and never in an ad because of the price.</p>
      <p className="mt-1" data-alignment={r.store}><b>First alignment.</b> {alignmentWords(r.alignment)}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {!r.alignment.done_at && (r.alignment.waits === "off" ? <button type="button" disabled={!!busy} className="btn-outline btn-compact" onClick={() => void act("align", null, () => pages.setAlignment(r.store, true), `${STORE_NAME[r.store]}: the alignment runs when it can.`)}>Align once after all</button>
          : <button type="button" disabled={!!busy} className="btn-outline btn-compact" onClick={() => void act("align", `Do not set the prices of ${STORE_NAME[r.store]} once in one night?\n\nThey stay as they are. You can switch it on again.`, () => pages.setAlignment(r.store, false), `${STORE_NAME[r.store]}: no alignment.`)}>Do not align</button>)}
        <button type="button" disabled={!!busy} data-smart={r.store} className="btn-outline btn-compact" onClick={() => void act("smart", r.smart ? `Switch smart pricing off in ${STORE_NAME[r.store]}?\n\nPrices stay as they are; from tonight the older rules set them.` : `Switch smart pricing on in ${STORE_NAME[r.store]}?\n\nFrom tonight a price may move by at most 5% a night, never under a limit.`,
          () => pages.setSmart(r.store, !r.smart), `Smart pricing is ${r.smart ? "off" : "on"} in ${STORE_NAME[r.store]}.`)}>{r.smart ? "Switch smart pricing off" : "Switch smart pricing on"}</button></div>
      <Payout row={r} busy={!!busy} save={(rate, asOf) => void act("payout", rate === null ? "Take the proven rate back? The limits count with the ordinary rate again." : `Did Taager really pay ${rate} ${r.currency} for one dollar?\n\nThe limits of ${STORE_NAME[r.store]} count with it from now on.`, () => pages.payoutProven(r.store, rate, asOf), rate === null ? "Taken back." : "Saved.")} />
    </li>)}</ul>
  </SettingCard>;
}
