#!/usr/bin/env python3
"""Both correction sessions together on the local database (docs/handoff/CORRECTIONS-2-2026-12-27.md): loads the products, runs the off-sale steps and all ten lists,
and compares every product before and after. Rolls back; needs scripts/local-db/run.sh up and ~/corr/read.json (the second session's read).
The second session's products are the real pages (their fingerprint is checked). The first session's read was not kept, so its products stand in with a
made-up page, and only the fingerprints in its lists are replaced to fit; everything else in the lists is run as it is."""
import glob, hashlib, json, os, re, subprocess, sys, uuid
R = os.path.realpath(os.path.join(os.path.dirname(__file__), "..", "..")); H = f"{R}/docs/handoff"; W = os.path.expanduser("~/corr")
real = {(r["s"], r["p"]): r for r in json.load(open(f"{W}/read.json"))["rows"]}
lists = [(k, f, re.search(r"'(\w\w)', \$c\$(.*)\$c\$", open(f).read(), re.S)) for k, d in ((1, "corrections"), (2, "corrections-2")) for f in sorted(glob.glob(f"{H}/{d}/[0-9]-*.sql")) if "function" not in f]
lists = [(k, f, m[1], json.loads(m[2])) for k, f, m in lists]
first = {(s, i["product_id"]): i for k, _, s, its in lists if k == 1 for i in its}
for f in sorted(glob.glob(f"{H}/corrections/c[0-9][0-9].json")):  # those to come off sale, and those left as they are
    for e in json.load(open(f)): first.setdefault((e["store"], e["id"]), {"product_id": e["id"], "listing_id": e["listing"], "was_main": e["was"]["main"]})
q = lambda x: "$j$" + json.dumps(x, ensure_ascii=False) + "$j$::jsonb"; T = lambda x: "'" + str(x).replace("'", "''") + "'"
blank = {"title": "منتج", "subtitle": "", "benefit_line": "سطر", "description": "وصف", "bullets": ["أ", "ب", "ج"], "specs": [], "in_box": [], "how_to_use": [], "faq": [], "tags": [], "seo": {"title": "منتج", "description": "وصف"}}
rows = []
for k, r in real.items(): rows.append((*k, r["l"], r["sku"], r["pg"], {**{a: b for a, b in r["pg"].items() if a != "seo"}, **r["c"], "category": r["cat"]}, r["m"], r["cat"], r["im"] or [], r["vi"] or [], r["bi"] or [], r["h"]))
for k, i in first.items():
    if k in real: continue
    ph = [p["id"] for p in i.get("pictures") or [] if not p["id"].startswith("studio-")]
    rows.append((*k, i["listing_id"], f"{k[0].upper()}T{k[1]}", blank, {**{a: b for a, b in blank.items() if a != "seo"}, "seo": {"title": "منتج", "meta_description": "وصف", "slug": "x"}, "category": "home"}, [{"id": i["was_main"], "alt": "صورة المنتج"}], "home", [x for x in [i["was_main"]] + ph if not x.startswith("studio")] or ["11111111-1111-4111-8111-111111111111.jpg"], [], [], None))
o = ["begin;", "set local client_min_messages = notice;", f"\\ir {H}/corrections/1-function.sql", "set local session_replication_role = replica;", "select set_config('yawmiyati.corrections_test', 'on', true) \\g /dev/null"]
o.append("create temp table src(s text, p bigint, l uuid, sku text, pg jsonb, c jsonb, m jsonb, cat text, im jsonb, vi jsonb, bi jsonb, h text) on commit drop;")
for r in rows: o.append(f"insert into src values ({T(r[0])},{r[1]},{T(r[2])},{T(r[3])},{q(r[4])},{q(r[5])},{q(r[6])},{T(r[7])},{q(['https://media.taager.com/' + x for x in r[8]])},{q(['https://media.taager.com/' + x for x in r[9]])},{q(r[10])},{T(r[11]) if r[11] else 'null'});")
ids = {p["id"] for _, _, _, its in lists for i in its for p in i.get("pictures") or [] if p["id"].startswith("studio-")}
o.append("insert into storage.objects(bucket_id, name) select 'product-media', x || y from unnest(array['studio/', 'studio/360/']) x, unnest(array[" + ",".join(T(i[7:]) for i in sorted(ids)) + "]::text[]) y on conflict do nothing;")
o.append("""do $$ begin if exists (select 1 from src where h is not null and h <> md5(pg::text)) then raise exception 'a real page does not match its fingerprint'; end if; end $$;
create temp table runs on commit drop as select s, gen_random_uuid() id from (select distinct s from src) x;
insert into public.brain_runs(id, store_code, stage, status) select id, s, 'review', 'done' from runs;
insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) select s, sku, p, 0, 'product', 'x', '{}', jsonb_build_object('variant', jsonb_build_object('images', im, 'videos', vi, 'bundleItems', bi)), jsonb_build_object('price', 60, 'originalPrice', 40, 'profit', 20) from src;
insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing) select distinct on (s, x->>'sku') s, x->>'sku', 1, 0, 'product', coalesce(nullif(x->>'name', ''), 'x'), '{}' from src, jsonb_array_elements(bi) x where x->>'sku' <> '' on conflict do nothing;
insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, decision, content, owner_decision) select r.id, s, p, 0, 'x', 'single', cat, 'selected', '{"state":"priced","price_minor":9900000}', c, 'approved' from src join runs r using (s);
create temp table prod on commit drop as select s, p, gen_random_uuid() id, gen_random_uuid() v from src;
insert into public.catalog_products(id) select id from prod;
insert into public.country_listings(store_code, id, product_id, slug, title, status) select s, l, prod.id, 't-' || p, pg->>'title', 'published' from src join prod using (s, p);
insert into public.listing_variants(store_code, id, listing_id, sku, price_minor, stock_state, stock_checked_at) select s, prod.v, l, sku, 9900000, case when p % 3 = 0 then 'unavailable' else 'available' end, now() - interval '1 day' from src join prod using (s, p);
insert into public.brain_listings(store_code, listing_id, variant_id, sku, taager_product_id, taager_variant_id, run_id, price_minor, category, page, media, extras) select s, l, prod.v, sku, p, 0, r.id, 9900000, cat, pg, m, case when (s, p) in (select store_code, taager_product_id from public.store_singles_only) then '{"quantity_offers":[],"keep":"me"}'::jsonb else '{"quantity_offers":[{"quantity":2,"price_minor":19000000}],"keep":"me"}' end from src join prod using (s, p) join runs r using (s);
set local session_replication_role = origin;
create temp table was on commit drop as select b.*, l.status, l.title ltitle, l.slug, v.price_minor vprice, v.stock_state from public.brain_listings b join public.country_listings l on l.id = b.listing_id join public.listing_variants v on v.id = b.variant_id;
create temp table ans(k text, r jsonb) on commit drop;""")
def fit(k, s, its, page_moved=()):
    if k == 2 and not page_moved:  # the build is known by its fingerprint only: the stand-in build gets its own
        return f"(select jsonb_agg(i || jsonb_build_object('was_build', (select md5(c::text) from src where src.s = {T(s)} and src.p = (i->>'product_id')::bigint)) order by o) from jsonb_array_elements({q(its)}) with ordinality x(i, o))"
    return f"(select jsonb_agg(i || (select jsonb_build_object('was_build', md5(c::text), 'was_page', md5(pg::text)) from src where src.s = {T(s)} and src.p = (i->>'product_id')::bigint) order by o) from jsonb_array_elements({q(its)}) with ordinality x(i, o))"
moved = {}
for s in ("iq", "eg", "ae", "om", "sa"):
    x = next((i["product_id"] for k, _, z, its in lists if k == 2 and z == s for i in its if i.get("content")), None)
    if x: moved[(s, x)] = 1; o.append(f"update public.brain_listings set page = page || '{{\"subtitle\":\"تغيّر في هذه الأثناء\"}}' where store_code = {T(s)} and taager_product_id = {x}; update was set page = page || '{{\"subtitle\":\"تغيّر في هذه الأثناء\"}}' where store_code = {T(s)} and taager_product_id = {x};")
for t in (1, 2):
    for f in sorted(glob.glob(f"{R}/supabase/migrations/202612291[01]*corrections*off_sale.sql")): o.append(f"\\ir {f}")
    for k, f, s, its in lists: o.append(f"insert into ans select {T(f'{t} {k} {s}')}, public.brain_apply_corrections({T(s)}, {fit(k, s, its)});")
    o.append(f"create temp table now{t} on commit drop as select b.*, l.status, l.title ltitle, l.slug, v.price_minor vprice, v.stock_state from public.brain_listings b join public.country_listings l on l.id = b.listing_id join public.listing_variants v on v.id = b.variant_id;")
o.append("create temp table item on commit drop as " + " union all ".join(f"select {T(s)} s, {k} k, i from jsonb_array_elements({q(its)}) i" for k, _, s, its in lists) + ";")
o.append("""\\echo -- answers
select k, r - 'left_out' - 'store', jsonb_array_length(r->'left_out') left_out, left(r->>'left_out', 300) from ans order by k;
do $$ declare bad int; begin
  select count(*) into bad from was w join now1 n on n.listing_id = w.listing_id where not exists (select 1 from item where s = w.store_code and (i->>'product_id')::bigint = w.taager_product_id) and n.paused is null and to_jsonb(w) is distinct from to_jsonb(n);
  if bad > 0 then raise exception '% products outside the lists changed', bad; end if;
  select count(*) into bad from was w join now1 n on n.listing_id = w.listing_id where (to_jsonb(w) - array['page','media','extras','updated_at','page_changed_at','ltitle','paused','status']) is distinct from (to_jsonb(n) - array['page','media','extras','updated_at','page_changed_at','ltitle','paused','status']) or n.extras->'quantity_offers' is distinct from w.extras->'quantity_offers' or n.extras->>'keep' <> 'me' or (n.paused is null and n.status <> w.status);
  if bad > 0 then raise exception '% products: price, stock, state, offers or address changed', bad; end if;
  select count(*) into bad from item x join now1 n on n.store_code = x.s and n.taager_product_id = (x.i->>'product_id')::bigint join was w on w.listing_id = n.listing_id, jsonb_each(n.page) e
    where w.page->>'subtitle' <> 'تغيّر في هذه الأثناء' and e.key <> 'seo' and e.value is distinct from coalesce(x.i->'content'->e.key, w.page->e.key);
  if bad > 0 then raise exception '% page parts are not as the list or the old page says', bad; end if;
  select count(*) into bad from item x join now1 n on n.store_code = x.s and n.taager_product_id = (x.i->>'product_id')::bigint join was w on w.listing_id = n.listing_id
    where w.page->>'subtitle' <> 'تغيّر في هذه الأثناء' and (n.page->'seo'->>'title' is distinct from left(coalesce(x.i->'content'->'seo'->>'title', w.page->'seo'->>'title'), 70) or n.page->'seo'->>'description' is distinct from left(coalesce(x.i->'content'->'seo'->>'meta_description', w.page->'seo'->>'description'), 170));
  if bad > 0 then raise exception '% search texts are not as the list says', bad; end if;
  select count(*) into bad from item x join now1 n on n.store_code = x.s and n.taager_product_id = (x.i->>'product_id')::bigint join was w on w.listing_id = n.listing_id
    where w.page->>'subtitle' <> 'تغيّر في هذه الأثناء' and case when x.i ? 'pictures' then n.media <> x.i->'pictures' or n.extras->>'main_picture_ok' <> x.i->'pictures'->0->>'id' when x.i ? 'alt' then n.media->0->>'alt' <> x.i->>'alt' else n.media <> w.media end;
  if bad > 0 then raise exception '% galleries are not as the list says', bad; end if;
  select count(*) into bad from now1 a join now2 b using (listing_id) where to_jsonb(a) is distinct from to_jsonb(b);
  if bad > 0 then raise exception 'the second run changed % products', bad; end if;
end $$;
\\echo -- off sale
select store_code, string_agg(taager_product_id::text, ',' order by taager_product_id) from now1 where paused->>'kind' = 'retired' group by 1;
\\echo -- all good
rollback;""")
f = f"{W}/localtest.sql"; open(f, "w").write("\n".join(o)); os.chmod(f, 0o644)
p = subprocess.run(["psql", "-h", "127.0.0.1", "-p", os.environ.get("YAW_PGPORT", "54329"), "-U", "postgres", "-d", "yawmiyati", "-v", "ON_ERROR_STOP=1", "-qAt", "-f", f], capture_output=True, text=True)
print(p.stdout[-9000:], "\n".join(x for x in p.stderr.split("\n") if "ERROR" in x or "DETAIL" in x or "CONTEXT" in x)[:3000]); print(len(rows), "products loaded,", len(real), "real pages; changed in the meantime on purpose:", sorted(moved)); sys.exit(p.returncode)
