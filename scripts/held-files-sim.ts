// The proof that a wrong Taager file never moves a price (docs/handoff/HELD-FILES.md): made-up files for all five stores, sent through the owner page's own
// import code into the real database functions, in a throw-away copy of the local test database (scripts/local-db/run.sh up). No network, made-up figures.
//   bun scripts/held-files-sim.ts            the checks and one line per scene and store
import type { Market } from "../supabase/functions/_shared/brain/markets.ts";
import { COUNTRY, STORES, minor, money, openSim, type Row } from "./local-db/sim-db.ts";
import { fileHeld, importTaagerStock, importTaagerSync, parseTaagerFile, parseTaagerStock, syncNotNeeded, taagerImportClient } from "../src/lib/store/taager-import.ts";
import { prepareSections, taagerPagesClient } from "../src/lib/store/taager-pages.ts";

const { sql, call, owner, asOwner, close } = await openSim("held_files_sim", 12);
const problems: string[] = [], table: Row[] = []; let checks = 0;
const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) problems.push(what + (seen === undefined ? "" : "  →  " + JSON.stringify(seen).slice(0, 500))); };

// ---- a pretend Taager: 120 products a store, three of them ours
type P = { n: number; min: number; cost: number; stock: string; sale?: number };
const N = 120, SOLD = [1, 2, 3], base = (): P[] => Array.from({ length: N }, (_, i) => ({ n: i + 1, min: 12 + (i % 17), cost: 8 + (i % 17) * 0.8, stock: "from_200_to_210" }));
const sku = (s: Market, n: number) => `${s.toUpperCase()}HELD${String(n).padStart(4, "0")}`, id = (s: Market, n: number) => 920000000 + STORES.indexOf(s) * 10000 + n;
const T0 = Date.now(), at = (minutes: number) => new Date(T0 + minutes * 60_000).toISOString();
const figures = (s: Market, x: P, times = 1) => { const m = (v: number) => +(money(s, v) * times).toFixed(4); return { price: m(x.min), originalPrice: m(x.cost), profit: m(x.min) - m(x.cost), tieredPricing: [{ quantity: 1, price: m(x.min), profit: m(x.min) - m(x.cost) }, { quantity: 2, price: m(x.min * 1.9), profit: m(x.min * 1.9) - m(x.cost * 1.8) }] }; };
type Made = { times?: number; from?: Market };
function block(s: Market, list: P[], minutes: number, { times = 1, from = s }: Made = {}) {
  const details: Record<string, unknown> = {}, listing = list.map((x) => {
    const fin = figures(from, x, times), n = id(from, x.n);
    details[n] = { productId: n, name: "منتج " + x.n, country: COUNTRY[s], type: "product", active: true, variants: [{ sku: sku(from, x.n), availability: "available", merchantInfo: { orderable: true }, images: [`https://media.taager.com/${String(n)}-1111-4111-8111-111111111111.jpg`], videos: [], description: "وصف", attributes: [], financials: { ...fin, discounts: x.sale ? [{ type: "sale", price: +(money(s, x.sale) * times).toFixed(4), profit: +(money(s, x.sale - x.cost * 0.8) * times).toFixed(4), startsAt: at(-3000).slice(0, 19), expiresAt: at(9000).slice(0, 19) }] : [] } }] };
    return { sku: sku(from, x.n), productId: n, variantId: n, name: "منتج " + x.n, type: "product", isPrimary: true, financials: fin, stockAvailability: { stockBucket: x.stock, status: "available" } };
  });
  return { market: s, country: COUNTRY[s], mode: "full", started_at: at(minutes - 1), finished_at: at(minutes), complete: true, listing, details, alternatives: {}, errors: [] };
}
const client = async (s: Market) => taagerImportClient("https://sim.example", "k", "t", asOwner(await owner(s)));
/** As the page does it: what the database said, and whether the lists of the same file were let in. */
async function send(s: Market, list: P[], minutes: number, made: Made = {}, isFull = true): Promise<{ said: string; words: string[]; lists: string }> {
  const file = { source: "taager-merchant-sync", version: 14, created_at: at(minutes), countries: [block(s, list, minutes, made)], sections: { [s]: { best_seller: { skus: [sku(s, 2)], read_at: at(minutes) } } } };
  const c = await client(s), pages = taagerPagesClient("https://sim.example", "k", "t", asOwner(await owner(s))); let said = "in", words: string[] = [], lists = "in";
  try { await importTaagerSync(c, parseTaagerFile(file as never)[0]!, isFull, () => {}, async () => {}); } catch (e) { const h = fileHeld(e); if (h) { said = "held"; words = h.words; } else { const n = syncNotNeeded(e); if (!n) throw e; said = n; } }
  if (said === "held") try { await pages.importSections(prepareSections(file as never)[0]!); } catch (e) { lists = String((e as Error).message).includes("file_held") ? "held" : "error"; }
  return { said, words, lists };
}
async function stock(s: Market, list: P[], minutes: number, times = 1) {
  const f = { source: "taager-stock", version: 14, countries: [{ country: COUNTRY[s], started_at: at(minutes - 1), finished_at: at(minutes), errors: [], stock: list.map((x) => ({ sku: sku(s, x.n), stock: { stockBucket: x.stock, status: "available" }, financials: figures(s, x, times) })) }] };
  try { await importTaagerStock(await client(s), parseTaagerStock(f as never)![0]!, () => {}, async () => {}); return "in"; } catch (e) { if (fileHeld(e)) return "held"; throw e; }
}
/** Everything a customer or a later job could see of Taager's figures, and the clock of the late sync. */
const print = async (s: Market) => (await sql(`select md5((select string_agg(concat(t.sku, t.financials, t.listing, t.detail, t.sale, t.orderable, t.synced_at, t.batch_id), ',' order by t.sku) from public.taager_catalog t where t.market = $1)) as catalogue,
   (select string_agg(concat(b.sku, b.price_minor, b.paused), ',' order by b.sku) from public.brain_listings b where b.store_code = $1) as prices, (select string_agg(concat(x.sku, x.hidden_reason), ',' order by x.sku) from public.brain_listing_state($1) x) as shown,
   (select count(*) from public.taager_changes c where c.market = $1) as changes, public.store_last_sync($1) as last_sync, (select max(completed_at) from public.taager_sync_batches x where x.market = $1) as finished,
   (select string_agg(concat(c, ''), '') from public.taager_sections c where c.market = $1) as lists, (select md5(coalesce(string_agg(concat(o.id, o.price_minor, o.status), ',' order by o.id), '')) from public.store_offers o where o.store_code = $1) as offers`, [s]))[0]!;
const same = (a: Row, b: Row) => JSON.stringify(a) === JSON.stringify(b);
const notes = async (s: Market, start: string) => Number((await sql("select count(*) as n from public.owner_channel_outbox o where o.kind = 'ads_note' and o.dedupe like $1 || ':%' and (o.store_code = $2 or exists (select 1 from public.taager_sync_batches b where b.market = $2 and o.dedupe = $1 || ':' || b.id))", [start, s]))[0]!["n"]);
const row = (s: Market, scene: string, said: string, moved: boolean) => table.push({ store: s, scene, result: said, "wrong price moved": moved ? "YES" : "none" });
const waiting = async (s: Market) => { const h = await call<{ files: Row[]; products: Row[] }>("owner_held_files", {}, await owner(s)); return { files: h.files.filter((f) => f["store"] === s), products: h.products.filter((p) => p["store"] === s) }; };
const minuteLater = (n: number) => new Date(Date.now() + n * 60_000).toISOString();

await sql("update public.brain_settings set daily_loop_enabled = true where true");
async function store(s: Market) {
  const who = await owner(s), good = base();
  ok((await send(s, good, -900)).said === "in", `${s}: the first file of a store has nothing to be compared with`);
  // Three of its products on sale, as the store publishes them.
  const run = (await sql("insert into public.brain_runs(store_code, stage, status) values ($1, 'review', 'awaiting_review') returning id::text", [s]))[0]!["id"];
  for (const n of SOLD) await sql(`insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values ($1::uuid, $2, $3, $3, $4, 'single', 'selected', 8, $5::text::jsonb, $6::text::jsonb, 'approved')`,
    [run, s, id(s, n), "منتج " + n, JSON.stringify({ state: "priced", price_minor: minor(s, 40) }), JSON.stringify({ title: "منتج " + n, description: "وصف.", image_alt: ["صورة"], category: "kitchen", seo: { slug: `held-${s}-${n}` }, issues: [] })]);
  await call("brain_publish_approved", { p_store: s, p_run: run }, who);
  await sql("alter table public.brain_listings disable trigger user"); await sql("update public.brain_listings set extras = extras || jsonb_build_object('main_picture_ok', media->0->>'id') where store_code = $1 and sku like '%HELD%'", [s]); await sql("alter table public.brain_listings enable trigger user");
  await sql("update public.taager_sync_batches set handled_at = now(), reported_at = now() where market = $1", [s]);
  const hidden = async (n: number) => (await sql("select hidden_reason from public.brain_listing_state($1) where sku = $2", [s, sku(s, n)]))[0]?.["hidden_reason"] ?? null;
  ok((await Promise.all(SOLD.map(hidden))).every((h) => h === null), `${s}: three products on sale`, await Promise.all(SOLD.map(hidden)));

  // ---- an ordinary day: 4 of 100 prices move a little, a new product, one gone, one sale
  const day = [...good.filter((x) => x.n !== 90).map((x) => (x.n % 25 === 0 ? { ...x, min: x.min * 1.06, cost: x.cost * 1.05 } : x.n === 30 ? { ...x, sale: x.min * 0.8 } : x)), { n: 200, min: 15, cost: 9, stock: "from_200_to_210" }];
  const d = await send(s, day, -800); ok(d.said === "in", `${s}: an ordinary day passes`, d); ok(await notes(s, "file_held") === 0 && await notes(s, "price_jump") === 0 && (await waiting(s)).products.length === 0, `${s}: without a word`);
  row(s, "an ordinary day", d.said === "in" ? "passes, all of it" : d.said, false);
  ok(Number((await sql("select (financials->>'price')::numeric as p from public.taager_catalog where market = $1 and sku = $2", [s, sku(s, 25)]))[0]!["p"]) === figures(s, day.find((x) => x.n === 25)!).price, `${s}: its new prices are in`);
  const before = await print(s);

  // ---- six wrong files, one after the other; nobody has decided anything yet
  const other = STORES[(STORES.indexOf(s) + 1) % 5]!; let m = -700;
  const wrong: [string, () => Promise<{ said: string; words: string[]; lists: string }>, RegExp][] = [
    ["every price ÷ 10", () => send(s, day, m++, { times: 0.1 }), /10 times lower.*another currency/], ["every price × 10", () => send(s, day, m++, { times: 10 }), /10 times higher.*another currency/],
    ["another store's file", () => send(s, day, m++, { from: other }), /file of another store/], ["half a file", () => send(s, day.slice(0, 60), m++), /half a file/],
    ["a third of the prices moved", () => send(s, day.map((x) => (x.n % 3 ? x : { ...x, min: x.min * 1.2, cost: x.cost * 1.2 })), m++), /prices changed/],
  ];
  for (const [scene, go, words] of wrong) {
    const r = await go(), after = await print(s); ok(r.said === "held" && words.test(r.words.join(" ")), `${s}: ${scene} is held, with the reason`, r); ok(r.lists === "held", `${s}: ${scene}: its lists wait too`, r); ok(same(before, after), `${s}: ${scene} changes nothing`, [before, after]);
    row(s, scene, r.said === "held" ? "held" : r.said, !same(before, after));
  }
  const old = await send(s, day.map((x) => ({ ...x, min: x.min * 1.1 })), -850); ok(old.said === "older_than_last_sync" && same(before, await print(s)), `${s}: an old file is refused`, old); row(s, "an old file", "refused", !same(before, await print(s)));
  ok(await stock(s, day, m++, 0.1) === "held" && same(before, await print(s)), `${s}: a wrong stock run is held`); row(s, "a wrong stock run (÷ 10)", "held", !same(before, await print(s)));
  // An upload that breaks off half way: judged by nobody, used by nobody.
  const c = await client(s), half = parseTaagerFile({ source: "taager-merchant-sync", version: 14, countries: [block(s, day, m++, { times: 0.1 })] } as never)[0]!;
  const b = await c.begin(s, { country: half.country, is_full: true, started_at: half.started_at, finished_at: half.finished_at, listing_count: half.rows.length, detail_count: 0, errors: [] }); await c.rows(s, b, half.rows.slice(0, 40)); await call("taager_after_sync_take", { p_now: minuteLater(40) });
  ok(same(before, await print(s)), `${s}: an upload that broke off changes nothing`); row(s, "an upload that broke off", "not used", !same(before, await print(s)));

  // ---- one message, one thing to decide, however many files
  let w = await waiting(s); ok(w.files.length === 1 && w.files[0]!["words"].length > 0, `${s}: one file waits: the newest whole one`, w.files); ok(await notes(s, "file_held") === 1, `${s}: one message for all of them`, await notes(s, "file_held"));
  for (let night = 1; night < 3; night++) await call("taager_file_tick", { p_now: minuteLater(night * 24 * 60 - 200) }); ok(await notes(s, "file_held") === 1 && same(before, await print(s)), `${s}: the nights say nothing more`);
  // ---- thrown away: nothing moves, and the same file does not come back
  const thrown = w.files[0]!; ok((await call<Row>("owner_file_decide", { p_store: s, p_batch: thrown["batch"], p_accept: false }, who))["result"] === "thrown_away" && (await waiting(s)).files.length === 0 && same(before, await print(s)), `${s}: thrown away`);
  ok(Number((await sql("select count(*) as n from public.taager_file_rows r join public.taager_sync_batches b on b.id = r.batch_id where b.market = $1 and b.verdict is not null", [s]))[0]!["n"]) === 0, `${s}: its rows are gone too`);
  ok((await send(s, day.map((x) => (x.n % 3 ? x : { ...x, min: x.min * 1.2, cost: x.cost * 1.2 })), -696)).said === "held" && (await waiting(s)).files.length === 0, `${s}: the same file again is refused in silence`);

  // ---- one crazy product among good ones
  const crazy = day.map((x) => (x.n === 1 ? { ...x, min: x.min / 10, cost: x.cost / 10 } : x.n === 50 ? { ...x, cost: x.cost * 1.04 } : x)), k = await send(s, crazy, -600); w = await waiting(s);
  const now = async (n: number) => (await sql("select financials, seen_in_full_batch = (select b.id from public.taager_sync_batches b where b.market = $1 and b.is_full and b.completed_at is not null order by b.completed_at desc limit 1) as seen from public.taager_catalog where market = $1 and sku = $2", [s, sku(s, n)]))[0]!;
  ok(k.said === "in" && await hidden(1) === "price_to_confirm" && await hidden(2) === null && await hidden(3) === null, `${s}: only the crazy product is off sale`, [k, await hidden(1), await hidden(2)]);
  ok((await now(1))["financials"]["price"] === figures(s, good[0]!).price && (await now(1))["seen"], `${s}: it keeps its last good price and is not called gone`, await now(1)); ok((await now(50))["financials"]["originalPrice"] === figures(s, crazy.find((x) => x.n === 50)!).originalPrice, `${s}: every other price is in`);
  ok(w.files.length === 0 && w.products.length === 1 && w.products[0]!["sku"] === sku(s, 1) && await notes(s, "price_jump") === 1, `${s}: it is listed for the owner, told once`, w);
  row(s, "one crazy product", "that product waits, the rest passes", (await now(1))["financials"]["price"] !== figures(s, good[0]!).price);
  await send(s, crazy, -590); ok(await notes(s, "price_jump") === 1 && (await waiting(s)).products.length === 1, `${s}: the next sync with the same price says nothing new`);
  await send(s, day, -580); ok(await hidden(1) === null && (await waiting(s)).products.length === 0, `${s}: a normal price brings it back by itself`, await hidden(1));
  await send(s, crazy.map((x) => (x.n === 1 ? { ...x, min: 12 * 2.6, cost: 8 * 2.6 } : x)), -570); ok(await hidden(1) === "price_to_confirm", `${s}: dearer by 2.6 waits too`, await hidden(1));
  await sql("update public.taager_sync_batches set handled_at = now(), reported_at = now() where market = $1", [s]);
  ok(await call("owner_price_hold_accept", { p_store: s, p_sku: sku(s, 1) }, who) === true && (await now(1))["financials"]["price"] === figures(s, { ...good[0]!, min: 12 * 2.6 }).price && await hidden(1) !== "price_to_confirm", `${s}: the owner says the new price is right`, [await now(1), await hidden(1)]);
  ok(Number((await sql("select count(*) as n from public.taager_sync_batches where market = $1 and handled_at is null and completed_at is not null", [s]))[0]!["n"]) === 1, `${s}: and the work after a sync prices it again`);

  // ---- a real move of the whole market: the owner accepts, the clock brings it in, even with the page closed
  const all = day.map((x) => ({ ...x, min: x.min * 3, cost: x.cost * 3 })), h = await send(s, all, -500); w = await waiting(s); ok(h.said === "held" && w.files.length === 1 && await notes(s, "file_held") === 2, `${s}: a new wrong file after a decision is a new message`, [h, w.files.length, await notes(s, "file_held")]);
  ok((await call<Row>("owner_file_decide", { p_store: s, p_batch: w.files[0]!["batch"], p_accept: true }, who))["result"] === "accepted", `${s}: accepted`); w = await waiting(s); ok(w.files.length === 0, `${s}: nothing waits any more`);
  // One file a minute; the other stores of this test wait for the same clock.
  for (let i = 0; i < 30 && Number((await sql("select count(*) as n from public.taager_sync_batches where market = $1 and verdict = 'accepted' and completed_at is null", [s]))[0]!["n"]); i++) { await call("taager_file_tick", { p_now: minuteLater(3) }).catch(() => 0); await Bun.sleep(100); }
  ok((await now(7))["financials"]["price"] === figures(s, all.find((x) => x.n === 7)!).price && (await waiting(s)).products.length === 0 && (await now(7))["seen"], `${s}: every price of it is in, no product is asked about again`, await now(7));
  // ---- held, and then a good file comes: nothing to decide
  await send(s, all, -400, { times: 0.1 }); ok((await waiting(s)).files.length === 1, `${s}: held once more`); ok((await send(s, all, -300)).said === "in" && (await waiting(s)).files.length === 0, `${s}: a good file makes the held one needless`);
  await send(s, all, -200, { times: 0.1 }); await sql("update public.taager_sync_batches set judged_at = judged_at - interval '73 hours' where market = $1 and verdict = 'held'", [s]); await call("taager_file_tick", { p_now: new Date().toISOString() }).catch(() => 0);
  ok((await waiting(s)).files.length === 0 && (await sql("select verdict from public.taager_sync_batches where market = $1 order by imported_at desc limit 1", [s]))[0]!["verdict"] === "expired", `${s}: undecided for three days: thrown away`);
}
// One after the other: the clock looks after all stores, and here it is moved by days.
for (const s of STORES) await store(s);
// A stranger and a visitor decide nothing.
for (const [fn, args] of [["owner_held_files", {}], ["owner_file_decide", { p_store: "sa", p_batch: crypto.randomUUID(), p_accept: true }], ["owner_price_hold_accept", { p_store: "sa", p_sku: "X" }], ["taager_import_go", { p_store: "sa", p_batch: crypto.randomUUID() }]] as const)
  for (const who of [crypto.randomUUID(), { role: "anon" as const }]) ok(await call(fn, args, who).then(() => false, () => true), `${fn} answers a stranger`);
await close();
const scenes = [...new Set(table.map((r) => r["scene"] as string))];
for (const sc of scenes) { const r = table.filter((x) => x["scene"] === sc); console.log(`${sc.padEnd(30)} ${r.map((x) => `${x["store"]}: ${x["result"]}`).filter((x, i, a) => i === 0 || a[i]!.slice(4) !== a[0]!.slice(4)).join("; ").replace(/^\w\w: /, "")}; wrong price moved: ${r.every((x) => x["wrong price moved"] === "none") ? "none in 5 stores" : "YES"}`); }
if (problems.length) { console.error(`FAILED: ${problems.length} of ${checks} checks\n` + problems.slice(0, 15).join("\n")); process.exit(1); }
console.log(`PASSED: ${checks} checks, ${scenes.length} kinds of file in 5 stores`);
