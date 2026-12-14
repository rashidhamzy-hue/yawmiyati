import json, sys
# usage: mk_wave_sql.py <store> <run> <review.json> <studio.sql|-> <header text> <out.sql>
store, run, rev_path, studio_path, header, out = sys.argv[1:7]
rv = json.load(open(rev_path))
q = lambda s: "'" + str(s).replace("'", "''") + "'"
drops = [d for r in rv for d in (r.get('drop') or [])]
passes = [r for r in rv if r['first_ok']]
swaps = [r for r in rv if not r['first_ok'] and r.get('swap_to')]
hides = [r for r in rv if not r['first_ok'] and not r.get('swap_to')]
fix = [r for r in rv if r.get('section_fix')]
arr = "array[" + ", ".join(q(d) for d in drops) + "]::text[]"
sql = "".join("-- " + l + "\n" for l in header.split("\n"))
sql += f"-- First pictures: {len(passes)} pass, {len(swaps)} swapped, {len(hides)} hidden for the studio; {len(drops)} gallery photos dropped.\n"
sql += "do $$\ndeclare r record; n integer; passed integer := 0;\nbegin\n"
if drops:
    sql += f"""  update public.brain_listings b
     set media = (select coalesce(jsonb_agg(m order by ord), '[]'::jsonb) from jsonb_array_elements(b.media) with ordinality as x(m, ord)
                   where m->>'id' <> all ({arr})),
         updated_at = now()
   where b.store_code = {q(store)} and b.run_id = {q(run)}
     and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = any ({arr}));
"""
for r in fix:
    sql += f"  update public.brain_listings set category = {q(r['section_fix'])}, updated_at = now() where store_code = {q(store)} and listing_id = {q(r['listing_id'])}::uuid;\n"
for r in swaps:
    sql += f"""  update public.brain_listings b
     set media = (select jsonb_agg(m order by (m->>'id') <> {q(r['swap_to'])}, ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord)),
         updated_at = now()
   where b.store_code = {q(store)} and b.listing_id = {q(r['listing_id'])}::uuid and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = {q(r['swap_to'])});
"""
vals = [(r['listing_id'], r['first_id'], r.get('section_fix') or r['section']) for r in passes] + [(r['listing_id'], r['swap_to'], r.get('section_fix') or r['section']) for r in swaps]
if vals:
    sql += "  for r in select * from (values\n" + ",\n".join(f"      ({q(a)}, {q(b)}, {q(c)})" for a, b, c in vals) + f"""
    ) as t(listing, first_id, section)
  loop
    update public.brain_listings b
       set extras = coalesce(b.extras, '{{}}'::jsonb) || jsonb_build_object('main_picture_ok', r.first_id, 'section_ok', r.section,
             'gallery_ok', (select jsonb_agg(m->>'id' order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord))),
           updated_at = now()
     where b.store_code = {q(store)} and b.listing_id = r.listing::uuid and b.media->0->>'id' = r.first_id and b.category = r.section;
    get diagnostics n = row_count; passed := passed + n;
  end loop;
  raise notice 'approved %% (expected {len(vals)})', passed;
""".replace('%%', '%')
if hides:
    sql += f"""  update public.brain_listings b
     set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(),
           'reason', 'Session 16: no supplier photo meets the main-picture standard; goes to the studio.',
           'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)),
         updated_at = now()
   where b.store_code = {q(store)} and b.listing_id = any (array[{", ".join(q(r['listing_id']) + '::uuid' for r in hides)}]) and b.paused is null;
"""
sql += "end $$;\n"
if studio_path != '-':
    sql += "-- Studio pictures: the supplier's own photo cut out locally and centred on white (scripts/picture-studio.py), judged at\n-- full size beside its original by a helper and again by the session; re-made, matched and uploaded by \"Studio pictures upload\".\n"
    sql += open(studio_path).read()
sql += f"\nselect public.brain_daily_rerun({q(store)});\n"
open(out, 'w').write(sql)
print('passes', len(passes), 'swaps', len(swaps), 'hides', [r['product_id'] for r in hides], 'drops', len(drops), 'fixes', len(fix))
