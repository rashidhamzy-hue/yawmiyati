#!/usr/bin/env bun
// Preparation without the database (session 22, 25 Dec 2026): a session that may not read Supabase works from its own copy of the
// catalogue (cat.json and lst.json, OUTSIDE the repository: they hold supplier costs) with the build's own writer rules, checker and money rules.
//   bun scripts/prep/prep.ts dossier <wc> <store> <out.json> <id,id,...>   what a helper reads: data, set pieces, photos. No cost, no price.
//   bun scripts/prep/prep.ts system <store>                                 the page writer's instructions
//   bun scripts/prep/prep.ts check <results.json> <dossier.json> <store>    the build's own page checker, plus this session's result shape
//   bun scripts/prep/prep.ts price <wc> <store> <id,id,...>                 one JSON line per product: price, not_featured and why
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { contentPrompt, parseContent, productFacts, type SetPiece } from "../../supabase/functions/_shared/brain/prompts.ts";
import { MARKETS, type Market } from "../../supabase/functions/_shared/brain/markets.ts";
import { normalizeTaager, cleanTaagerText } from "../../supabase/functions/_shared/brain/taager-normalize.ts";
import { decidePrice, marginBps, netPerDelivered, lowestEarning } from "../../supabase/functions/_shared/brain/economics.ts";
import { dearerTier } from "../../supabase/functions/_shared/brain/supplier-sanity.ts";
import { pictureStepFaults, withPictureStep } from "../../supabase/functions/_shared/brain/picture-steps.ts";
import { STORE_CATEGORIES } from "../../supabase/functions/_shared/brain/selection.ts";

// deno-lint-ignore no-explicit-any
type Any = any;
const [mode, ...a] = process.argv.slice(2);
/** Sections the storefront does not have yet; a result may ask for one, with a "category_now" the store has today. */
const WANTED = ["fashion", "electronics"];
const offer = (c: Any, store: string) => {
  const cost = (f: Any) => ({ ...f, originalPrice: f.price - (f.profit ?? 0) });
  return normalizeTaager(store, MARKETS[store as Market], { market: store, sku: c.sku, product_id: c.id, variant_id: c.vid, item_type: c.type, name: c.name, alternatives: [],
    listing: { financials: cost(c.fin) },
    detail: { name: c.ar, variant: { images: c.img ?? [], videos: c.vidz ?? [], description: c.desc, specifications: c.spec, howToUse: c.how, attributes: c.attr ?? [], bundleItems: c.items ?? [], analytics: c.rate, financials: cost(c.fin) } } } as Any);
};
const pieces = (c: Any, byId: Map<number, Any>) => (c.items ?? []).map((i: Any) => {
  const p = byId.get(i.productId);
  return { sku: i.sku, quantity: i.quantity, product_id: i.productId, name: p?.ar ?? p?.name ?? null,
    about: p ? [cleanTaagerText(p.desc, 700), cleanTaagerText(p.spec, 700)].filter(Boolean).join("\n") : null, photos: (p?.img ?? [i.thumbnail]).filter(Boolean).filter((u: string) => !/\.mp4/i.test(u)).slice(0, 8).map((u: string) => u.replace("https://media.taager.com/", "")) };
});
const load = (wc: string, store: string): [Any[], Map<number, Any>] => {
  const all = JSON.parse(readFileSync(wc + "/cat.json", "utf8"))[store] as Any[];
  return [all, new Map(all.map((c) => [c.id, c]))];
};

if (mode === "system") {
  console.log(contentPrompt({ title: "", sku: "", categories: [], attributes: [], images: [], videos: [], meta: {}, description: null } as Any, MARKETS[a[0] as Market],
    { category: null, piecesVerified: null, priceText: "-", deliveryText: "-", returnsText: "-", research: "" }).system);
} else if (mode === "dossier") {
  const [wc, store, out, ids] = a, [, byId] = load(wc, store);
  const live = (JSON.parse(readFileSync(wc + "/lst.json", "utf8")) as Any[]).filter((l) => l[0] === store);
  const why = JSON.parse(readFileSync(wc + "/why.json", "utf8")) as Record<string, string>;
  writeFileSync(out, JSON.stringify(ids.split(",").map(Number).map((id) => {
    const c = byId.get(id)!, o = offer(c, store), set = pieces(c, byId);
    for (const p of set) { const l = live.find((x) => x[1] === p.product_id); if (l) p.on_store = { title: l[9], main_picture: l[10], on_sale: !l[7] }; }
    const facts = productFacts(o) as Any;
    return { id, name_en: c.name, ...facts, bundle_contents: set.length ? set : undefined, earlier_decision: why[store + ":" + id] ?? null,
      photos: o.images.map((x) => x.src.replace("https://media.taager.com/", "")), videos: o.videos.map((v) => v.url.replace("https://media.taager.com/", "")) };
  }), null, 1));
} else if (mode === "check") {
  const [res, dos, store] = a;
  const D = new Map((JSON.parse(readFileSync(dos, "utf8")) as Any[]).map((d) => [d.id, d]));
  const rows = JSON.parse(readFileSync(res, "utf8")) as Any[];
  // The picture already approved for a product may also show it as a piece of a set.
  const dir = new URL("../../docs/handoff/session-22/", import.meta.url).pathname, approved = new Map<number, string[]>();
  for (const f of readdirSync(dir)) if (new RegExp(`^${store}-\\d+\\.json$`).test(f))
    for (const r of JSON.parse(readFileSync(dir + f, "utf8")) as Any[]) if (r.decision === "in") approved.set(r.id, r.picture.parts.map((q: Any) => String(q.photo).replace(/#f\d+$/, "")));
  let bad = 0;
  for (const id of D.keys()) if (!rows.some((r) => r.id === id)) { bad++; console.log(`MISSING ${id}`); }
  for (const r of rows) {
    const d = D.get(r.id), e: string[] = [];
    if (!d) { bad++; console.log(`?? ${r.id} is not in the dossier`); continue; }
    if (r.decision === "out") { if (!r.code || !r.reason) { bad++; console.log(`FIX ${r.id}: an "out" needs code and reason`); } else { const f = pictureStepFaults(r); if (f.length) { bad++; console.log(`FIX ${r.id}: ${f.join(", ")}`); } else console.log(`out ${r.id} ${r.code}`); } continue; }
    if (r.decision !== "in") { bad++; console.log(`FIX ${r.id}: decision must be in or out`); continue; }
    const { photos: _p, photos_in_sets: _s, videos: _v, earlier_decision: _e, ...facts } = d;
    const set: SetPiece[] = (d.bundle_contents ?? []).map((b: Any) => ({ sku: b.sku, quantity: Number(b.quantity ?? 1), name: b.name, about: b.about }));
    const cat = r.page?.category;
    const page = parseContent(r.page, { market: store as never, sourceText: JSON.stringify(facts) + " " + (r.photo_facts ?? []).join(" ") + " " + set.map((p) => p.quantity).join(" ") + " " + set.reduce((n, p) => n + p.quantity, 0), setPieces: set });
    e.push(...page.issues.filter((i) => i !== "needs_fix"));
    if (!(STORE_CATEGORIES as readonly string[]).includes(cat)) e.push("category must be one the store has: " + STORE_CATEGORIES.join("|") + " (put fashion or electronics in section_wanted)");
    if (r.section_wanted && !WANTED.includes(r.section_wanted)) e.push("section_wanted is fashion or electronics, or absent");
    const all = JSON.stringify(r.page);
    if (/طبي(?:ة)?(?![\u0621-\u064A])|تخسيس|تنحيف|آلام|علاج|يعالج|شفاء|سيلوليت|حرق الدهون/.test(all.replace(/استشر طبيبك|إذا شعرت بألم/g, ""))) e.push("health claim word (rule 2)");
    // The flags come with the price step; only the picture's own step is judged here.
    e.push(...pictureStepFaults(withPictureStep(r, r.picture?.step === 4 ? 4 : 1)));
    const m = r.picture;
    if (!m || !Array.isArray(m.parts) || !m.parts.length || !m.alt) e.push("picture.parts and picture.alt are needed");
    const known = new Set([...d.photos, ...(d.photos_in_sets ?? []), ...d.videos, ...(d.bundle_contents ?? []).flatMap((b: Any) => [...b.photos, ...(approved.get(b.product_id) ?? []), ...(b.on_store?.main_picture?.id ? [b.on_store.main_picture.id] : [])])]);
    for (const p of m?.parts ?? []) if (!known.has(String(p.photo).replace(/#f\d+$/, ""))) e.push("picture from a photo that is not Taager's own for this product: " + p.photo);
    for (const g of r.gallery ?? []) if (!known.has(g)) e.push("gallery photo not in the data: " + g);
    if (e.length) { bad++; console.log(`FIX ${r.id}: ${e.join(", ")}\n  ${[...page.language_notes, ...page.removed_claims].join("\n  ")}`); } else console.log(`ok  ${r.id} ${page.title}`);
  }
  process.exit(bad ? 1 : 0);
} else if (mode === "price") {
  const [wc, store, ids] = a, [, byId] = load(wc, store), m = MARKETS[store as Market], unit = 10 ** m.minorDigits;
  const why = JSON.parse(readFileSync(wc + "/why.json", "utf8")) as Record<string, string>;
  for (const id of ids.split(",").map(Number)) {
    const c = byId.get(id)!, o = offer(c, store), min = o.price_minor!, cost = Math.round(Number(o.meta["taager_cost"]) * unit), max = o.meta["taager_max_price_minor"] as number | null;
    const net = (p: number) => netPerDelivered(p, { cost_minor: cost, floor_minor: min }, m, m.defaultDeliveryRateBps);
    const dearer = /dearer than|market_price|over 1\.30x/i.test(why[store + ":" + id] ?? "");
    // The lowest price that earns the floor (rules 7 and 8), and the price the build itself would choose with no shop found.
    // The 5% and 70% margin limits (CLAUDE.md, Money) hold as well.
    const low = lowestEarning({ cost_minor: cost, floor_minor: min, max_minor: max, m }) ?? undefined;
    const build = decidePrice({ inputs: { cost_minor: cost, floor_minor: min, suggested_minor: null, max_minor: max }, competitors: [], m });
    if (low === undefined) { console.log(JSON.stringify({ id, out: "max_below_floor", max: max! / unit })); continue; }
    const flags = [min <= cost && "profit_0_at_minimum", dearer && "dearer_than_market", low > min * 1.4 && "over_40_percent"].filter(Boolean);
    const p = flags.length || build.state !== "priced" || build.taager_position !== "within" ? low : build.price_minor!;
    const over40 = p > min * 1.4;
    if (marginBps(net(p), p) > 7000) { console.log(JSON.stringify({ id, out: "margin_over_70" })); continue; }
    // Featured products keep the 15-50% band; outside it (inside 5-70%) a product is sold but never promoted.
    const bps = marginBps(net(p), p); if (bps < 1500 || bps > 5000) flags.push("margin_outside_band");
    console.log(JSON.stringify({ id, price_minor: p, price: p / unit, profit_usd: Math.round(net(p) / unit / m.perUsd * 100) / 100, margin_pct: marginBps(net(p), p) / 100, over_minimum_pct: Math.round((p / min - 1) * 100),
      not_featured: flags.length > 0 || over40, why: over40 && !flags.includes("over_40_percent") ? [...flags, "over_40_percent"] : flags, singles_only: dearerTier(cost, (o.meta["taager_tiers"] as Any[]).map((t) => ({ quantity: t.quantity, cost_minor: t.price_minor - (t.profit_minor ?? 0) }))) || undefined }));
  }
} else { console.error("prep.ts dossier | system | check | price"); process.exit(2); }
