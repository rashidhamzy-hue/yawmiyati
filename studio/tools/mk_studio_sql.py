import json, sys
# usage: mk_studio_sql.py <result.jsonl> <manifest.json> <approved.json> <tasks.json> <map.json>  -> prints SQL (register + restore)
res_path, man_path, app_path, task_path, map_path = sys.argv[1:6]
res = {r['id']: r for r in (json.loads(l) for l in open(res_path) if l.strip()) if r.get('ok')}
man = {e['id']: e for e in json.load(open(man_path))}
app = json.load(open(app_path)); tasks = {t['listing_id']: t for t in json.load(open(task_path))}; mp = json.load(open(map_path))
q = lambda s: "'" + str(s).replace("'", "''") + "'"
regs, rows, skipped = [], [], []
for v in app:
    sid = v.get('studio_id')
    if sid not in res: skipped.append((v['listing_id'], 'not uploaded')); continue
    e, r, t = man[sid], res[sid], tasks[v['listing_id']]
    pieces = sum(int(b.get('quantity', 1) or 1) for b in (t.get('bundle') or []))
    if pieces >= 2 and not v.get('bundle_counted'): skipped.append((v['listing_id'], 'bundle not counted')); continue
    if not (v.get('section_ok') and v.get('colour_ok', True)): skipped.append((v['listing_id'], 'section/colour')); continue
    proc = {"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use",
            "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": e['variant'],
            "fill": 0.8, "background": "#ffffff", "box_in_source": e['box'], "product_px": e['long_side'],
            "remade_by_workflow": r.get('check'), "script": "scripts/picture-studio.py"}
    regs.append(f"  ({q(sid)}, {q(e['source'])}, {q(e['variant'])}, {q(json.dumps(proc))}::jsonb, {r['side']}, {q(r['sha256'])}, {q(r['sha256_360'])}, 'session-16', {q(v.get('note',''))})")
    gal = "array[" + ", ".join(q(g) for g in v.get('gallery', [])) + "]::text[]"
    rows.append(f"  ({q(t['store'])}, {q(mp[v['listing_id']])}::uuid, {q(sid)}, {q(v['alt'])}, {gal}, {q(t['category'])}, {'true' if pieces >= 2 else 'false'})")
print("insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values")
print(",\n".join(regs)); print("on conflict (id) do nothing;")
print("""do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values""")
print(",\n".join(rows))
print("""    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: %% products shown again, %% listings not in this database', restored, absent;
end $$;""".replace('%%','%'))
print(f"-- skipped: {skipped}", file=sys.stderr)
