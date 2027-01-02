// The pause of the catalogue work (docs/handoff/CATALOGUE-PAUSE.md): one calm line on Home while it runs, and the one button that ends it.
import { card, useAct } from "@/components/owner/owner-parts";
import type { OwnerPages } from "@/lib/store/owner-pages-client";

export const resumeQuestion = "End the pause?\n\nRun a Taager sync first. Without a new sync, products that were nearly out hide at once and you get the late-sync messages.\n\nThe nightly work on prices, offers and stock starts again tonight. No store opens by this.";

export function OwnerPause({ pages, paused, after }: { pages: OwnerPages; paused: boolean; after: () => Promise<unknown> }) {
  const { busy, note, act } = useAct(after);
  if (!paused && !note) return null;
  return <section id="pause" aria-label="Catalogue work" className={card + " scroll-mt-4"} data-catalogue-pause="">
    {paused && <div className="flex flex-wrap items-center gap-3 text-sm"><p className="min-w-0 flex-1 basis-60"><b>Catalogue work is paused.</b> Before you end it: run a Taager sync first.</p>
      <button type="button" disabled={!!busy} onClick={() => void act("resume", resumeQuestion, () => pages.resumeCatalogue(), "The pause is over. If you have not run a Taager sync yet, run it now.")} className="btn-outline btn-compact shrink-0">End the pause</button></div>}
    {note && <p role="status" className="mt-1 text-sm font-semibold">{note}</p>}
  </section>;
}
