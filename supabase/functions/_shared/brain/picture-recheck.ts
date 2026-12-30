// Main-picture re-check for products ALREADY on the store (1 Dec 2026, owner: "fix it everywhere").
// One small vision call per listing on its full-size pictures with the picture rule of bundles.ts: the first picture
// must show the whole product, sharp, in one shot. The listing's pictures are re-ordered (promo artwork is dropped as at
// publish), the page's stored verdicts are updated, and products with no picture that may lead are listed for the owner.
// A listing with fewer than 3 pictures is checked together with Taager's own pictures of the product (5 Dec 2026: the
// juicer and the Pilates set had one picture each, copied from the WooCommerce store, while Taager has 11 and 4). Runs only on the server (scheduler secret), inside the monthly AI budget.
import { callClaude, extractJson } from "./anthropic.ts";
import { orderPictures, parsePictureVerdicts, picturePrompt } from "./bundles.ts";
import type { Db } from "./db.ts";
import { mediaUrl, supplierPictureId } from "./media-url.ts";

type Listing = { listing_id: string; sku: string; run_id: string; taager_product_id: number; taager_variant_id: number; media: { id: string; alt?: string }[]; title?: string | null; pinned?: boolean | null };
export type RecheckResult = { checked: number; reordered: number; dropped: number; added: number; needs_look: string[]; failed: number; cost_microusd: number; stopped?: string };

export async function recheckLivePictures(d: { db: Db; market: string; anthropicKey: string; model: string; fetchImpl?: typeof fetch; limit?: number; only?: string[] }): Promise<RecheckResult> {
  const out: RecheckResult = { checked: 0, reordered: 0, dropped: 0, added: 0, needs_look: [], failed: 0, cost_microusd: 0 };
  const live = new Set((await d.db.select<{ id: string }>("country_listings", `select=id&store_code=eq.${d.market}&status=eq.published&limit=5000`)).map((x) => x.id));
  const rows = (await d.db.select<Listing>("brain_listings", `select=listing_id,sku,run_id,taager_product_id,taager_variant_id,media,title:page->>title,pinned:extras->pictures_pinned&store_code=eq.${d.market}&limit=5000`))
    // A picture order set by hand (extras.pictures_pinned) is never re-sorted by the model (5 Dec 2026: solar camera).
    .filter((l) => live.has(l.listing_id) && Array.isArray(l.media) && l.media.length > 0 && l.pinned !== true && (!d.only || d.only.includes(l.sku)))
    .slice(0, d.limit ?? 120);
  // Taager's own pictures (from the owner's sync), for listings with fewer than 3.
  const few = rows.filter((l) => l.media.length < 3).map((l) => l.sku).filter((sku) => /^[A-Za-z0-9_-]{1,80}$/.test(sku));
  const taager = new Map<string, string[]>();
  for (let i = 0; i < few.length; i += 50) {
    const part = few.slice(i, i + 50);
    for (const t of await d.db.select<{ sku: string; images: unknown }>("taager_catalog", `select=sku,images:detail->variant->images&market=eq.${d.market}&sku=in.(${part.join(",")})`))
      taager.set(t.sku, (Array.isArray(t.images) ? t.images : []).map(supplierPictureId).filter((x): x is string => !!x));
  }
  for (const l of rows) {
    const budget = await d.db.rpc<{ remaining_microusd?: number } | null>("brain_budget_state_core", {}).catch(() => null);
    if (budget && typeof budget.remaining_microusd === "number" && budget.remaining_microusd < 100_000) { out.stopped = "monthly AI budget"; break; }
    const ids = [...new Set([...l.media.map((m) => m.id), ...(taager.get(l.sku) ?? [])])].slice(0, 12);
    try {
      const res = await callClaude({ apiKey: d.anthropicKey, model: d.model, maxTokens: 1500, fetchImpl: d.fetchImpl, timeoutMs: 90_000,
        images: ids.map((id) => mediaUrl(id)), ...picturePrompt(ids, l.title) });
      out.cost_microusd += res.metered.cost_microusd;
      await d.db.insert("brain_cost_ledger", { run_id: null, store_code: d.market, step: "pictures", item_ref: "recheck:" + l.sku, model: res.metered.model,
        input_tokens: res.metered.input_tokens, output_tokens: res.metered.output_tokens, cache_read_tokens: res.metered.cache_read_tokens,
        cache_write_tokens: res.metered.cache_write_tokens, web_searches: 0, cost_microusd: res.metered.cost_microusd });
      const verdicts = parsePictureVerdicts(extractJson(res.text), ids);
      if (!verdicts) { out.failed++; continue; }
      const pictures = { ...orderPictures(verdicts), verdicts, checked_at: new Date().toISOString() };
      out.checked++;
      // Captions come from the step that SEES each picture; the writer never saw them and guessed (1 Dec: a closed case captioned "800 ml kettle").
      const media = pictures.order.map((id) => { const m = l.media.find((x) => x.id === id) ?? (ids.includes(id) ? { id } : undefined); const alt = verdicts.find((v) => v.id === id)?.alt;
        return m ? (alt ? { ...m, alt } : m) : undefined; }).filter((m): m is Listing["media"][number] => !!m);
      if (media.length && JSON.stringify(media) !== JSON.stringify(l.media)) {
        await d.db.patch("brain_listings", `store_code=eq.${d.market}&listing_id=eq.${l.listing_id}`, { media, updated_at: new Date().toISOString() });
        out.reordered++; out.dropped += l.media.filter((m) => !media.some((x) => x.id === m.id)).length;
        out.added += media.filter((m) => !l.media.some((x) => x.id === m.id)).length;
      }
      if (pictures.needs_owner_look) out.needs_look.push(l.sku);
      // Step 4 of picture-steps.ts: sold, never featured.
      if (pictures.weak) await d.db.patch("brain_listings", `store_code=eq.${d.market}&listing_id=eq.${l.listing_id}`, { not_featured: true, updated_at: new Date().toISOString() });
      const a = (await d.db.select<{ content: Record<string, unknown> | null }>("brain_product_analysis",
        `select=content&run_id=eq.${l.run_id}&store_code=eq.${d.market}&product_id=eq.${l.taager_product_id}&variation_id=eq.${l.taager_variant_id}`))[0];
      if (a?.content) await d.db.patch("brain_product_analysis", `run_id=eq.${l.run_id}&store_code=eq.${d.market}&product_id=eq.${l.taager_product_id}&variation_id=eq.${l.taager_variant_id}`,
        { content: { ...a.content, pictures }, updated_at: new Date().toISOString() });
    } catch { out.failed++; }
  }
  return out;
}
