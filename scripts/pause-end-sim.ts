// The end of the catalogue pause (docs/handoff/CATALOGUE-PAUSE.md, SESSION-K.md attack 1): after a long pause an honest Taager file holds many new prices,
// many products less and new stock. The owner presses "End the pause" after it, before it, in the middle of it, twice, or never. Made-up files through the
// owner page's own import code into the real database functions, on throw-away practice copies. No network, made-up figures.   bun scripts/pause-end-sim.ts
import type { Market } from "../supabase/functions/_shared/brain/markets.ts";
import { COUNTRY, minor, money, openSim, type Row } from "./local-db/sim-db.ts";
import { fileHeld, importTaagerSync, parseTaagerFile, syncNotNeeded, taagerImportClient } from "../src/lib/store/taager-import.ts";

const problems: string[] = []; let checks = 0;
const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) problems.push(what + (seen === undefined ? "" : "  →  " + JSON.stringify(seen).slice(0, 500))); };
type P = { n: number; min: number; cost: number; stock: string };
const N = 200, SOLD = Array.from({ length: 20 }, (_, i) => i + 1), base = (): P[] => Array.from({ length: N }, (_, i) => ({ n: i + 1, min: 12 + (i % 17), cost: 8 + (i % 17) * 0.8, stock: "from_200_to_210" }));
/** What a real Taager does in `days` days, a little worse than measured (docs/handoff/SESSION-K.md): each day 1.4% of the products go, 1.3% change their price, 0.5% are new. */
const after = (days: number): P[] => { const b = base(), gone = Math.round(N * 0.014 * days), moved = Math.round(N * 0.013 * days);
  return [...b.filter((x) => (x.n * 37) % N >= gone).map((x, i) => (i < moved ? { ...x, min: x.min * (i % 3 === 0 ? 1.25 : 1.06), cost: x.cost * (i % 3 === 0 ? 1.25 : 1.05), stock: i % 7 === 0 ? "not_available" : x.stock } : x)), ...Array.from({ length: Math.round(days) }, (_, i) => ({ n: 1000 + i, min: 15, cost: 9, stock: "from_200_to_210" }))]; };
const sku = (s: Market, n: number) => `${s.toUpperCase()}PAUSE${String(n).padStart(4, "0")}`, id = (n: number) => 930000000 + n, T0 = Date.now(), at = (m: number) => new Date(T0 + m * 60_000).toISOString();
function file(s: Market, list: P[], minutes: number, times = 1) {
  const m = (v: number) => +(money(s, v) * times).toFixed(4), details: Record<string, unknown> = {};
  const listing = list.map((x) => { const fin = { price: m(x.min), originalPrice: m(x.cost), profit: m(x.min) - m(x.cost), tieredPricing: [{ quantity: 1, price: m(x.min), profit: m(x.min) - m(x.cost) }] }, n = id(x.n), none = x.stock === "not_available";
    details[n] = { productId: n, name: "منتج " + x.n, country: COUNTRY[s as "sa"], type: "product", active: true, variants: [{ sku: sku(s, x.n), availability: none ? "not_available" : "available", merchantInfo: { orderable: !none }, images: [`https://media.taager.com/${n}-1111-4111-8111-111111111111.jpg`], videos: [], description: "وصف", attributes: [], financials: { ...fin, discounts: [] } }] };
    return { sku: sku(s, x.n), productId: n, variantId: n, name: "منتج " + x.n, type: "product", isPrimary: true, financials: fin, stockAvailability: { stockBucket: x.stock, status: none ? "not_available" : "available" } }; });
  return { source: "taager-merchant-sync", version: 14, created_at: at(minutes), countries: [{ market: s, country: COUNTRY[s as "sa"], mode: "full", started_at: at(minutes - 1), finished_at: at(minutes), complete: true, listing, details, alternatives: {}, errors: [] }], sections: {} };
}
/** A store that sold, was synced, and then paused `days` days. */
async function paused(name: string, s: Market, days: number) {
  const sim = await openSim("pause_end_" + name, 4, true), { sql, call } = sim, who = await sim.owner(s), client = taagerImportClient("https://sim.example", "k", "t", sim.asOwner(who));
  await sql("update public.brain_settings set daily_loop_enabled = true where true"); await sql("update public.stores set catalog_release_enabled = true, checkout_enabled = false where true"); await sql("update public.stock_rules set enabled = (store_code in ('sa', 'ae')) where true");
  const send = async (list: P[], minutes: number, times = 1, between?: () => Promise<unknown>): Promise<string> => { let done = false; const f = parseTaagerFile(file(s, list, minutes, times) as never)[0]!;
    const c = between ? { ...client, rows: async (...a: Parameters<typeof client.rows>) => { const r = await client.rows(...a); if (!done) { done = true; await between(); } return r; } } : client;
    try { await importTaagerSync(c, f, true, () => {}, async () => {}); return "in"; } catch (e) { const h = fileHeld(e); if (h) return "held: " + h.words.join(" "); const n = syncNotNeeded(e); if (n) return n; throw e; } };
  ok(await send(base(), -200) === "in", name + ": the last sync before the pause");
  const run = (await sql("insert into public.brain_runs(store_code, stage, status) values ($1, 'review', 'awaiting_review') returning id::text", [s]))[0]!["id"];
  for (const n of SOLD) await sql(`insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values ($1::uuid, $2, $3, $3, $4, 'single', 'selected', 8, $5::text::jsonb, $6::text::jsonb, 'approved')`,
    [run, s, id(n), "منتج " + n, JSON.stringify({ state: "priced", price_minor: minor(s, 40) }), JSON.stringify({ title: "منتج " + n, description: "وصف.", image_alt: ["صورة"], category: "kitchen", seo: { slug: `pause-${s}-${n}` }, issues: [] })]);
  await call("brain_publish_approved", { p_store: s, p_run: run }, who);
  await sql("alter table public.brain_listings disable trigger user"); await sql("update public.brain_listings set extras = extras || jsonb_build_object('main_picture_ok', media->0->>'id') where store_code = $1 and sku like '%PAUSE%'", [s]);
  await sql("update public.brain_listings set paused = '{\"kind\": \"test\"}' where store_code = $1 and sku not like '%PAUSE%'", [s]); await sql("alter table public.brain_listings enable trigger user");
  await sql("update public.owner_channel set tg_user = 7, tg_chat = 7, linked_by = (select user_id from public.dashboard_members limit 1), linked_at = now() - interval '90 days', checks_at = now() - interval '1 day' where true");
  if (s === "sa") { await sql("select public.stock_counts_refresh($1)", [s]); await sql("select public.stock_steps_refresh($1)", [s]); }
  await older(days);
  await sql("select public.catalogue_pause_start($1)", [at(-days * 1440 + 600)]); await sql("update cron.job set active = false where jobname = 'yawmiyati-brain-daily'");
  for (const x of ["sa", "ae", "om", "eg", "iq"]) await sql("insert into public.owner_channel_shown values ($1, '{}', true, now()) on conflict (store_code) do update set seen_at = now(), visible = true", [x]);
  await sql("delete from public.owner_channel_outbox where true"); await sql("delete from public.owner_channel_problems where true");
  async function older(d: number) { for (const x of ["taager_catalog:synced_at,detail_synced_at", "taager_sync_batches:started_at,finished_at,completed_at,imported_at,handled_at,reported_at,read_from,judged_at", "stock_counts:read_at", "stock_steps:count_at,since", "taager_changes:at"]) { const [t, c] = x.split(":"); await sql(`update public.${t} set ${c!.split(",").map((k) => `${k} = ${k} - interval '${d} days'`).join(", ")} where true`); } }
  const state = async () => { const r = await sql("select sku, hidden_reason, price_minor from public.brain_listing_state($1) where sku like '%PAUSE%'", [s]), why: Record<string, number> = {}; for (const x of r) why[x["hidden_reason"] ?? "shown"] = (why[x["hidden_reason"] ?? "shown"] ?? 0) + 1; return { rows: r, why }; };
  /** Nothing shown that Taager no longer has, has no pieces of, or sells to us for more than our price allows. */
  const honest = async (list: P[], what: string) => { const { rows, why } = await state(), now = new Map(list.map((x) => [sku(s, x.n), x]));
    const wrong = rows.filter((r) => { const x = now.get(r["sku"]); return r["hidden_reason"] === null && (!x || x.stock === "not_available" || minor(s, x.min) > Number(r["price_minor"]) || minor(s, x.cost) >= Number(r["price_minor"])); }); ok(!wrong.length, `${name}, ${what}: nothing wrong is on sale`, wrong.map((r) => r["sku"])); return why; };
  const gate = async () => Object.fromEntries((await sql("select line, why from public.launch_lines_now($1) where not ok", [s])).map((r) => [r["line"], r["why"]]));
  const messages = async () => { await sql("update public.owner_channel set checks_at = null where true"); await sql("select public.owner_channel_checks(now())"); return (await sql("select kind, payload from public.owner_channel_outbox order by id")).map((m) => m["kind"] + (m["payload"].title ? ": " + m["payload"].title : "")); };
  return { ...sim, s, who, send, older, state, honest, gate, messages, end: () => call<Row>("owner_catalogue_resume", {}, who) };
}
const say = (name: string, x: unknown) => console.log(name.padEnd(34) + " " + (typeof x === "string" ? x : JSON.stringify(x)));

async function afterIt(s: Market, days: number) { const t = await paused(`after_${s}_${days}`, s, days), list = after(days), said = await t.send(list, -2);
  say(`${s}, ${days} days, honest file`, said); ok(said === "in", `${s}, ${days} days: an honest file is let in`, said);
  if (said !== "in") { const b = (await t.sql("select id from public.taager_sync_batches where market = $1 and verdict = 'held'", [s]))[0]!["id"]; await t.call("owner_file_decide", { p_store: s, p_batch: b, p_accept: true }, t.who); await t.sql("select public.taager_file_finish($1, $2)", [s, b]); }
  const why = await t.honest(list, "before the button"); await t.end(); const g = await t.gate(); ok(!g["taager_file"] && !g["held_file"], `${s}, ${days} days: the file line is green`, g); say("   on sale / hidden", await t.honest(list, "after the button")); ok((why["shown"] ?? 0) > 5, `${s}: products are on sale`, why);
  say("   messages", await t.messages());
  // The day after: an ordinary file must be an ordinary file, also when the big one had to be accepted by hand.
  await t.older(1); const next = await t.send(list.filter((x) => x.n !== 190), -1); say("   the file of the next day", next); ok(next === "in", `${s}, ${days} days: the next day's file is ordinary`, next); await t.close(); }
async function accepted() { const t = await paused("accepted", "eg", 10), list = base().filter((x) => x.n % 5 !== 1 && x.n % 5 !== 2), said = await t.send(list, -2); ok(/missing/.test(said), "40% gone is asked about", said);
  const b = (await t.sql("select id from public.taager_sync_batches where verdict = 'held'"))[0]!["id"]; await t.call("owner_file_decide", { p_store: "eg", p_batch: b, p_accept: true }, t.who); await t.sql("select public.taager_file_finish('eg', $1)", [b]); await t.end();
  await t.honest(list, "accepted"); for (let d = 1; d < 4; d++) { await t.older(1); const n = await t.send(list, -1 + d * 0.1); ok(n === "in", `accepted by the owner: day ${d} after it is ordinary`, n); } say("accepted by hand", "done"); await t.close(); }
async function wrong() { const t = await paused("wrong", "sa", 21); ok(/half a file/.test(await t.send(base().slice(0, 100), -9)), "after 21 days half a file is still held"); ok(/currency/.test(await t.send(base(), -8, 0.27)), "after 21 days another currency is still held");
  ok((await t.send(base().map((x) => ({ ...x, min: x.min * 1.3, cost: x.cost * 1.3 })), -7)).startsWith("held"), "after 21 days every price 30% up is still asked about"); await t.close(); }
async function before() { const t = await paused("before", "sa", 12), list = after(12); const first = await t.state(); await t.end(); const mid = await t.state(); say("button before the sync", { paused: first.why, ended: mid.why, gate: await t.gate() }); say("   messages", await t.messages());
  ok((await t.gate())["taager_file"] === "late", "button first: the store cannot open"); const said = await t.send(list, -2); ok(said === "in", "button first: the file is let in", said); await t.sql("select public.stock_tick()"); const why = await t.honest(list, "the sync after it"); say("   after the sync", why); ok(!why["stock_closed"] && !why["stale_sync"] && !why["few_left_old_sync"], "button first: nothing stays closed for a false reason", why);
  ok(!(await t.gate())["taager_file"], "button first: the file line is green after the sync", await t.gate()); const open = await t.sql("select key from public.owner_channel_problems where opened_at is not null and closed_at is null"); await t.messages(); const left = await t.sql("select key from public.owner_channel_problems where opened_at is not null and closed_at is null and key like 'sync%' and store_code = 'sa'"); ok(!left.length, "button first: the late problem closes", [open, left]); await t.close(); }
async function during() { const t = await paused("during", "sa", 12), list = after(12), said = await t.send(list, -2, 1, () => t.end()); say("button in the middle", said); ok(said === "in", "button in the middle: the file is let in", said); const why = await t.honest(list, "button in the middle"); ok(!why["stock_closed"] && !(await t.gate())["taager_file"], "button in the middle: all as after it", why); await t.close(); }
async function twice() { const t = await paused("twice", "ae", 12); const r = await Promise.all([t.end(), t.end()]), third = await t.end(); ok(r.filter((x) => x["ended"]).length === 1 && third["ended"] === false, "pressed twice at once: ended once", [r, third]); ok((await t.sql("select active from cron.job where jobname = 'yawmiyati-brain-daily'"))[0]!["active"], "the night runs again");
  const e = (await t.sql("select ended_at from public.catalogue_pause"))[0]!["ended_at"]; await t.end(); ok(String((await t.sql("select ended_at from public.catalogue_pause"))[0]!["ended_at"]) === String(e), "pressed later: the moment of the end stays"); say("pressed twice", r); await t.close(); }
async function never() { const t = await paused("never", "sa", 25); ok(await t.send(after(25), -2) === "in", "never pressed: the sync works all the same"); const g = await t.gate(); ok(g["taager_file"] === "paused" && g["night"] === "paused", "never pressed: no store can open", g);
  const o = await t.sql("update public.stores set checkout_enabled = true where code = 'sa' returning code").then(() => "opened", (e) => String(e.message)); ok(/launch_gate|gate/.test(o), "never pressed: the database refuses to open", o); const m = await t.messages(); ok(!m.length, "never pressed: no false alarm", m); say("never pressed", { gate: g, messages: m }); await t.close(); }
const jobs = [() => afterIt("sa", 10), () => afterIt("om", 10), () => afterIt("eg", 21), accepted, wrong, before, during, twice, never];
await Promise.all([0, 1, 2].map(async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j().catch((e) => problems.push("stopped: " + String((e as Error).stack).slice(0, 500))); }));
console.log(`\n${checks - problems.length} of ${checks} checks right`); for (const p of problems) console.log("WRONG  " + p); process.exit(problems.length ? 1 : 0);
