// Where one product stands in its store and why, in one sentence, and the owner's own say: "Show first", "Never first", and the score of its picture
// (docs/handoff/PRODUCT-ORDER.md). It changes only the order of the lists: never a price, never whether the product is sold.
import { muted, useAct } from "@/components/owner/owner-parts";
import type { OwnerPages, ProductRow } from "@/lib/store/owner-pages-client";

const SAID: Record<string, string> = {
  done: "Saved. The store shows it in a minute or two.",
  never_promoted: "Not changed: this product is sold but never promoted (its price, its picture or its kind), so it cannot be put first.",
  too_many: "Not changed: twelve products are first already in this store. Take one back before you add another.",
};
const said = (answer: unknown) => SAID[String(answer)] ?? "Saved.";
export function PlaceOfProduct({ pages, row, after }: { pages: OwnerPages; row: ProductRow; after: () => Promise<unknown> }) {
  const { busy, note, act } = useAct(after);
  const place = (choice: "first" | "never") => void act(choice, null, () => pages.productPlace(row.store, row.id, row.choice === choice ? null : choice), said);
  if (row.place === null && row.picture_score === null && !note) return null;
  return <section aria-labelledby="place-h" className="rounded-card border px-3 py-2 text-sm" data-product-place="">
    <h3 id="place-h" className="font-extrabold">{row.place === null ? "Its place in the store" : `Place ${row.place.toLocaleString("en-US")} in its store`}</h3>
    {row.place_why && <p data-place-why="">{row.place_why}</p>}
    <div className="mt-2 flex flex-wrap gap-2">
      <button type="button" disabled={!!busy} aria-pressed={row.choice === "first"} onClick={() => place("first")} className="btn-outline btn-compact">{row.choice === "first" ? "Take back \u201CShow first\u201D" : "Show first"}</button>
      <button type="button" disabled={!!busy} aria-pressed={row.choice === "never"} onClick={() => place("never")} className="btn-outline btn-compact">{row.choice === "never" ? "Take back \u201CNever first\u201D" : "Never first"}</button>
    </div>
    {row.image && <div className="mt-2 border-t pt-2"><label className="flex items-center justify-between gap-3">Picture score
      <select value={row.picture_by_owner ? String(row.picture_score) : ""} disabled={!!busy} className="h-11 rounded-control border bg-card px-2 font-semibold"
        onChange={(e) => { const v = e.target.value ? Number(e.target.value) : null; void act("score", null, () => pages.pictureScore(row.image!, v), said); }}>
        <option value="">{row.picture_by_owner ? "Back to our score" : row.picture_score === null ? "Not scored, counts as 3" : `${row.picture_score} of 5`}</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} of 5, my score</option>)}</select></label>
      {row.picture_why && <p className={muted}>{row.picture_by_owner ? "Your score. " : ""}{/^[a-z]/.test(row.picture_why) ? row.picture_why[0]!.toUpperCase() + row.picture_why.slice(1) : row.picture_why}</p>}</div>}
    {note && <p role="status" className="mt-2 font-semibold">{note}</p>}
  </section>;
}
