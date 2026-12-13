import json, sys, glob
# usage: mk_migration.py <migration path> <result.jsonl> <manifest.json> <approved.json>...
out, res_path, man_path = sys.argv[1:4]
res = {r['id']: r for r in (json.loads(l) for l in open(res_path) if l.strip()) if r.get('ok')}
man = {e['id']: e for e in json.load(open(man_path))}
app = [v for f in sys.argv[4:] for v in json.load(open(f))]
tasks = {}
for f in glob.glob('/home/claude/studio/tasks/??.json'):
    for x in json.load(open(f)): tasks[x['listing_id']] = x
q = lambda s: "'" + str(s).replace("'", "''") + "'"
rows, regs, skipped = [], [], []
for v in app:
    sid = v.get('studio_id')
    if sid not in res: skipped.append((v['listing_id'], 'not uploaded')); continue
    e, r, t = man[sid], res[sid], tasks[v['listing_id']]
    pieces = sum(int(b.get('quantity', 1) or 1) for b in (t['bundle'] or []))
    if pieces >= 2 and not v.get('bundle_counted'): skipped.append((v['listing_id'], 'bundle not counted')); continue
    if not (v.get('section_ok') and v.get('colour_ok', True)): skipped.append((v['listing_id'], 'section/colour')); continue
    proc = {"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use",
            "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": e['variant'],
            "fill": 0.8, "background": "#ffffff", "box_in_source": e['box'], "product_px": e['long_side'],
            "remade_by_workflow": r.get('check'), "script": "scripts/picture-studio.py"}
    regs.append(f"  ({q(sid)}, {q(e['source'])}, {q(e['variant'])}, {q(json.dumps(proc))}::jsonb, {r['side']}, {q(r['sha256'])}, {q(r['sha256_360'])}, 'session-16', {q(v.get('note',''))})")
    gal = "array[" + ", ".join(q(g) for g in v.get('gallery', [])) + "]::text[]"
    rows.append(f"  ({q(t['store'])}, {q(v['listing_id'])}::uuid, {q(sid)}, {q(v['alt'])}, {gal}, {q(t['category'])}, {'true' if pieces >= 2 else 'false'})")
sql = f"""-- Session 16 (13 Dec 2026): products hidden for their main picture come back with a studio picture (scripts/picture-studio.py:
-- the supplier's own photo cut out locally and centred on white). Each was judged at full size beside its original by a
-- helper and again by the session against docs/DESIGN-SYSTEM.md ("Main picture"); the workflow "Studio pictures upload"
-- re-made each one from the supplier photo, matched it to the approved outline and put it in the bucket product-media.
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
{(','+chr(10)).join(regs)}
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0;
begin
  for r in select * from (values
{(','+chr(10)).join(rows)}
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again', restored;
end $$;
"""
open(out, 'w').write(sql)
print(len(rows), 'rows;', 'skipped', skipped)
