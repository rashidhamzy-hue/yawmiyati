#!/usr/bin/env python3
"""The whole order of 29 December on the local database (docs/handoff/MAIN-PICTURES-2026-12-27.md): every published product is loaded with its real pictures,
then off sale, both correction lists, the main pictures and the extra pictures run, all of it twice, and every product is compared with what the lists say.
Rolls back. Needs scripts/local-db/run.sh up and ~/mp/live.json (this session's one read). The page texts were not read, so each product has a made-up page
with its real title; only the fingerprints in the lists are replaced to fit, everything else runs as it is."""
import glob, json, os, re, subprocess, sys, collections
R = os.path.realpath(os.path.join(os.path.dirname(__file__), "..", "..")); H = f"{R}/docs/handoff"; W = os.path.expanduser("~/mp")
live = {(r["s"], r["p"]): r for r in json.load(open(f"{W}/live.json"))}
def lists(d, pat="[0-9]-*.sql"):
    out = []
    for f in sorted(glob.glob(f"{H}/{d}/{pat}")):
        m = re.search(r"\('(\w\w)',\s*\$(\w)\$(.*)\$\2\$", open(f).read(), re.S)
        if m and "function" not in f: out.append((m[1], json.loads(m[3])))
    return out
corr = lists("corrections") + lists("corrections-2"); mine = lists("main-pictures"); extra = lists("pictures-gallery", "[a-z][a-z]*.sql")
q = lambda x: "$j$" + json.dumps(x, ensure_ascii=False) + "$j$::jsonb"; T = lambda x: "'" + str(x).replace("'", "''") + "'"
blank = {"title": "منتج", "subtitle": "", "benefit_line": "سطر", "description": "وصف", "bullets": ["أ", "ب", "ج"], "specs": [], "in_box": [], "how_to_use": [], "faq": [], "tags": [], "seo": {"title": "منتج", "description": "وصف"}}
o = ["begin;", "set local client_min_messages = warning;"] + [f"\\ir {H}/{d}/1-function.sql" for d in ("corrections", "main-pictures", "pictures-gallery")] + ["set local session_replication_role = replica;"]
o += [f"select set_config('yawmiyati.{x}_test', 'on', true) \\g /dev/null" for x in ("corrections", "main_pictures", "gallery")]
o.append("create temp table src(s text, p bigint, l uuid, sku text, pg jsonb, c jsonb, m jsonb, cat text, im jsonb, bi jsonb) on commit drop;")
seen = collections.defaultdict(set)
for lst in (corr, mine, extra):
    for s, its in lst:
        for i in its: seen[(s, i["product_id"])] |= {p["id"] for p in (i.get("pictures") or []) + (i.get("add") or []) if not p["id"].startswith("studio-")}
for k, r in live.items():
    pg = {**blank, "title": r["t"]}; c = {**{a: b for a, b in pg.items() if a != "seo"}, "seo": {"title": "منتج", "meta_description": "وصف", "slug": "x"}, "category": r.get("c") or "home"}
    o.append(f"insert into src values ({T(k[0])},{k[1]},{T(r['l'])},{T(k[0].upper() + 'T' + str(k[1]))},{q(pg)},{q(c)},{q(r['m'])},{T(r.get('c') or 'home')},{q(['https://media.taager.com/' + x for x in r.get('im') or []])},{q(r.get('bi') or [])});")
studio = {p["id"] for lst in (corr, mine, extra) for _, its in lst for i in its for p in (i.get("pictures") or []) + (i.get("add") or []) if p["id"].startswith("studio-")}
o.append("insert into storage.objects(bucket_id, name) select 'product-media', x || y from unnest(array['studio/', 'studio/360/']) x, unnest(array[" + ",".join(T(i[7:]) for i in sorted(studio)) + "]::text[]) y on conflict do nothing;")
o.append("""create temp table runs on commit drop as select s, gen_random_uuid() id from (select distinct s from src) x;
insert into public.brain_runs(id, store_code, stage, status) select id, s, 'review', 'done' from runs;
insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) select s, sku, p, 0, 'product', 'x', '{}', jsonb_build_object('variant', jsonb_build_object('images', im, 'videos', '[]'::jsonb, 'bundleItems', bi)), jsonb_build_object('price', 60, 'originalPrice', 40, 'profit', 20) from src;
insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, decision, content, owner_decision) select r.id, s, p, 0, 'x', 'single', cat, 'selected', '{"state":"priced","price_minor":9900000}', c, 'approved' from src join runs r using (s);
create temp table prod on commit drop as select s, p, gen_random_uuid() id, gen_random_uuid() v from src;
insert into public.catalog_products(id) select id from prod;
insert into public.country_listings(store_code, id, product_id, slug, title, status) select s, l, prod.id, 't-' || p, pg->>'title', 'published' from src join prod using (s, p);
insert into public.listing_variants(store_code, id, listing_id, sku, price_minor, stock_state, stock_checked_at) select s, prod.v, l, sku, 9900000, case when p % 3 = 0 then 'unavailable' else 'available' end, now() - interval '1 day' from src join prod using (s, p);
insert into public.brain_listings(store_code, listing_id, variant_id, sku, taager_product_id, taager_variant_id, run_id, price_minor, category, page, media, extras) select s, l, prod.v, sku, p, 0, r.id, 9900000, cat, pg, m, '{"quantity_offers":[],"keep":"me"}'::jsonb from src join prod using (s, p) join runs r using (s);
set local session_replication_role = origin;
create temp table was on commit drop as select b.*, l.status, l.slug, v.price_minor vprice, v.stock_state from public.brain_listings b join public.country_listings l on l.id = b.listing_id join public.listing_variants v on v.id = b.variant_id;
create temp table ans(k text, r jsonb) on commit drop;""")
def fit(s, its, build=True):  # the made-up page and build get their own fingerprints
    f = "jsonb_build_object('was_build', md5(c::text), 'was_page', md5(pg::text))" if build else "case when i ? 'was_page' then jsonb_build_object('was_page', md5(pg::text)) else '{}'::jsonb end"
    return f"(select jsonb_agg(i || {f} order by o) from jsonb_array_elements({q(its)}) with ordinality x(i, o) join src on src.s = {T(s)} and src.p = (i->>'product_id')::bigint)"
off = [f for f in sorted(glob.glob(f"{R}/supabase/migrations/20261229[01]*off_sale*.sql")) if "112000" not in f]
for t in (1, 2):
    for f in off: o.append(f"\\ir {f}")
    for n, lst, fn in ((1, corr, "brain_apply_corrections"), (2, mine, "brain_set_main_pictures"), (3, extra, "brain_add_gallery")):
        for s, its in lst: o.append(f"insert into ans select {T(f'{t} {n} {s}')}, public.{fn}({T(s)}, {fit(s, its, n == 1) if n < 3 else q(its)});")
    o.append(f"create temp table now{t} on commit drop as select b.*, l.status, l.slug, v.price_minor vprice, v.stock_state from public.brain_listings b join public.country_listings l on l.id = b.listing_id join public.listing_variants v on v.id = b.variant_id;")
item = lambda n, lst: f"create temp table {n} on commit drop as " + " union all ".join(f"select {T(s)} s, i from jsonb_array_elements({q(its)}) i" for s, its in lst) + ";"
o += [item("cor", corr), item("mine", mine), item("ext", extra)]
o.append("""\\echo -- answers: run, step (1 corrections, 2 main pictures, 3 extra pictures), store
select k, r - 'left_out' - 'store', (select string_agg(n || ' ' || w, ', ') from (select x->>'reason' w, count(*) n from jsonb_array_elements(r->'left_out') x group by 1) y) from ans order by k;
\\echo -- main pictures left out
select a.k, x->>'product_id', x->>'reason' from ans a, jsonb_array_elements(a.r->'left_out') x where a.k like '_ 2%';
do $$ declare bad int; begin
  select count(*) into bad from was w join now1 n using (listing_id) where w.price_minor <> n.price_minor or w.vprice <> n.vprice or w.stock_state <> n.stock_state or w.slug <> n.slug or n.extras->>'keep' <> 'me' or w.sku <> n.sku or w.store_code <> n.store_code;
  if bad > 0 then raise exception '% products: price, stock or address changed', bad; end if;
  select count(*) into bad from was w join now1 n using (listing_id) where n.media is distinct from w.media and not exists (select 1 from cor where s = w.store_code and (i->>'listing_id')::uuid = w.listing_id union all select 1 from mine where s = w.store_code and (i->>'listing_id')::uuid = w.listing_id union all select 1 from ext where s = w.store_code and (i->>'listing_id')::uuid = w.listing_id);
  if bad > 0 then raise exception '% products outside the lists changed', bad; end if;
  select count(*) into bad from mine x join now1 n on n.listing_id = (x.i->>'listing_id')::uuid where (x.i ? 'pictures' and (n.media->0 <> x.i->'pictures'->0 or n.media <> x.i->'pictures' and not exists (select 1 from ext where (ext.i->>'listing_id')::uuid = n.listing_id))) or (x.i ? 'alt' and n.media->0->>'alt' <> x.i->>'alt') or (x.i ? 'last' and not n.not_featured);
  if bad > 0 then raise exception '% main pictures are not as the list says', bad; end if;
  select count(*) into bad from now1 n where (select count(distinct m->>'id') from jsonb_array_elements(n.media) m) <> jsonb_array_length(n.media);
  if bad > 0 then raise exception '% galleries show a picture twice', bad; end if;
  select count(*) into bad from now1 n where n.listing_id in (select (i->>'listing_id')::uuid from mine) and n.paused is null and n.extras ? 'main_picture_ok' and n.extras->>'main_picture_ok' <> n.media->0->>'id';
  if bad > 0 then raise exception '% main pictures are not recorded as looked at', bad; end if;
  select count(*) into bad from now1 a join now2 b using (listing_id) where to_jsonb(a) - 'updated_at' is distinct from to_jsonb(b) - 'updated_at';
  if bad > 0 then raise exception 'the second run changed % products', bad; end if;
end $$;
\\echo -- products with one picture, before and after
select w.store_code, count(*) filter (where jsonb_array_length(w.media) = 1), count(*) filter (where jsonb_array_length(n.media) = 1), count(*) filter (where n.paused is not null) off_sale, count(*) filter (where n.not_featured) not_featured from was w join now1 n using (listing_id) group by 1 order by 1;
do $$ begin if (select count(*) from now2 where store_code = 'sa' and paused->>'kind' = 'main_picture' and taager_product_id in (14562, 21508)) <> 0 then raise exception 'hidden before the test'; end if; end $$;
-- one of the two is sold out: its stock hide is replaced
update public.brain_listings set paused = '{"kind":"stock"}' where store_code = 'sa' and taager_product_id = 21508;
\\ir """ + H + """/main-pictures/7-hide-two.sql
create temp table hid on commit drop as select * from public.brain_listings;
\\ir """ + H + """/main-pictures/7-hide-two.sql
do $$ begin
  if (select array_agg(taager_product_id order by taager_product_id) from hid where paused->>'by' = 'claude' and paused->>'kind' = 'main_picture') is distinct from array[14562, 21508]::bigint[] then raise exception 'not the two hidden'; end if;
  if exists (select 1 from hid h join now2 n using (listing_id) where h.taager_product_id not in (14562, 21508) and (to_jsonb(h) - 'updated_at') <> (select to_jsonb(l) - 'updated_at' from public.brain_listings l where l.listing_id = n.listing_id) or h.taager_product_id not in (14562, 21508) and h.paused is distinct from n.paused) then raise exception 'another product changed'; end if;
  if exists (select 1 from hid h join public.brain_listings l using (listing_id) where to_jsonb(h) <> to_jsonb(l)) then raise exception 'hiding twice changed something'; end if;
end $$;
\\echo -- all good
rollback;""")
f = f"{W}/localtest.sql"; open(f, "w").write("\n".join(o)); os.chmod(f, 0o644)
p = subprocess.run(["psql", "-h", "127.0.0.1", "-p", os.environ.get("YAW_PGPORT", "54329"), "-U", "postgres", "-d", "yawmiyati", "-v", "ON_ERROR_STOP=1", "-qAt", "-f", f], capture_output=True, text=True)
print(p.stdout[-9000:], "\n".join(x for x in p.stderr.split("\n") if "ERROR" in x or "DETAIL" in x or "CONTEXT" in x)[:3000]); print(len(live), "products loaded"); sys.exit(p.returncode)
