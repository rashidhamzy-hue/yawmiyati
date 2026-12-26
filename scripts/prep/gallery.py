#!/usr/bin/env python3
"""Extra gallery pictures for products that show only one (26 Dec 2026, docs/handoff/PICTURES-2026-12-26.md).
Only Taager's own photos, judged at full size; nothing here writes to the database.

  gallery.py info <NN>                      the products of batch NN: title, box, specifications, the picture shown today
  gallery.py sheet <NN> <n>[,<n>...]        full-size sheets of these products of the batch (every photo at its own 600 px); prints the files
  gallery.py add <NN> '<json>'              saves one product's (or a list of products') choice in docs/handoff/pictures-gallery/bNN.json
  gallery.py check <NN>                     what is missing or breaks a rule
  gallery.py review <NN> [cleaned]          the chosen pictures of a batch as they will be shown, with their numbers, for a second look (only the cleaned ones)
  gallery.py manifest <NN>[,<NN>...] <name> makes the cleaned pictures here (never committed) and writes the list for the workflow "Studio pictures upload"
  gallery.py sql <store> <name>             the step for 29 December: docs/handoff/pictures-gallery/<name>.sql
  gallery.py count                          totals per store
The product list (one read of the database, kept outside the repository) is ~/gal/batches.json."""
import collections, glob, json, os, re, subprocess, sys, uuid
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.realpath(__file__)); R = os.path.realpath(os.path.join(HERE, "..", "..")); OUT = f"{R}/docs/handoff/pictures-gallery"
WORK = os.path.expanduser(os.environ.get("GALLERY_WORK", "~/gal"))
ID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpe?g|png|webp)", re.I)
def batch(nn): return json.load(open(f"{WORK}/batches.json"))[int(nn) - 1]
def path(nn): return f"{OUT}/b{int(nn):02d}.json"
def saved(nn): return json.load(open(path(nn))) if os.path.exists(path(nn)) else []
def photos(r): return [x for x in r["im"] or [] if ID.fullmatch(x) and x != r["m"]["id"]]
def pic():
    import importlib.util
    s = importlib.util.spec_from_file_location("pic", f"{HERE}/pic.py"); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
def prints():
    return json.load(open(f"{WORK}/meas.json")) if os.path.exists(f"{WORK}/meas.json") else {}
def far(a, b, m):
    if a not in m or b not in m: return 999
    x, y = (np.unpackbits(np.frombuffer(bytes.fromhex(m[k][1]), np.uint8)) for k in (a, b)); return int((x != y).sum())
def parts(p):
    d = {k: p[k] for k in ("crop", "cut", "erase") if p.get(k)}
    if d and "cut" not in d: d["cut"] = "none"
    return [{"photo": p["photo"], **d}] if d and (d.get("cut") != "none" or d.get("crop") or d.get("erase")) else None
def final_id(store, pid, p):
    a = parts(p)
    return "studio-" + str(uuid.uuid5(uuid.NAMESPACE_URL, f"yawmiyati/{store}/{pid}/gallery/" + json.dumps(a, sort_keys=True))) + ".jpg" if a else p["photo"]
def sheet(nn, n, r):
    st = pic().st; S = 600; files = []; ph = photos(r); own = ID.fullmatch(r["m"]["id"]); tiles = ([("NOW", r["m"]["id"])] if own else []) + [(str(i + 1), x) for i, x in enumerate(ph)]; m = prints()
    for k in range(0, len(tiles), 6):
        t = tiles[k:k + 6]; c = min(3, len(t)); rows = -(-len(t) // c); im = Image.new("RGB", (c * (S + 8), rows * (S + 24)), "white"); d = ImageDraw.Draw(im)
        for i, (lab, q) in enumerate(t):
            x, y = i % c * (S + 8), i // c * (S + 24); src = st.photo(q)
            if src.mode == "RGBA": w = Image.new("RGB", src.size, "white"); w.paste(src, (0, 0), src); src = w
            im.paste(st.fit(src.convert("RGB"), S), (x, y + 22)); d.rectangle([x, y, x + S, y + 20], fill="black")
            near = [a for a, b in tiles if b != q and far(q, b, m) <= 24]
            d.text((x + 6, y + 4), f"#{n} {r['s']} {r['p']}   photo {lab}" + (f"   (looks like {','.join(near)})" if near else ""), fill="white")
        f = f"{WORK}/sheets/b{int(nn):02d}-{n:02d}-{k // 6 + 1}.jpg"; os.makedirs(os.path.dirname(f), exist_ok=True); im.save(f, quality=88); files.append(f)
    return files
def check(nn, quiet=False):
    rows = {(r["s"], r["p"]): r for r in batch(nn)}; got = {(e["store"], e["id"]): e for e in saved(nn)}; bad = []; m = prints(); alts = []
    for k, r in rows.items():
        e = got.get(k); w = f"{k[0]} {k[1]}"
        if not e: bad.append(w + ": MISSING"); continue
        p = e["pictures"]
        if not p and not e.get("none"): bad.append(w + ": no picture and no reason")
        if len(p) > 4: bad.append(w + ": more than 4 pictures")
        ids = [r["m"]["id"]] + [x["photo"] for x in p]
        for i, x in enumerate(p):
            if x["photo"] not in photos(r): bad.append(f"{w}: {x['photo']} is not one of this product's other photos")
            a = x.get("alt", ""); alts.append([w, a])
            if not 12 <= len(a) <= 110 or not re.search(r"[\u0621-\u064a]", a): bad.append(f"{w}: description {i + 1} is empty, too short or too long")
            for q in ids[:i + 1]:
                if q != x["photo"] and far(q, x["photo"], m) <= 24 and not x.get("crop") and not x.get("ok_near"): bad.append(f"{w}: picture {i + 1} looks like {'the main picture' if q == ids[0] else 'another one'}: drop it, or add \"ok_near\": true after looking")
            c = x.get("crop")
            if c and max((c[2] - c[0]) * 600, (c[3] - c[1]) * 600) < 290: bad.append(f"{w}: picture {i + 1}: the crop is too small to be sharp")
        d = [final_id(k[0], k[1], x) for x in p]
        if len(set(d)) < len(d) or len({x.get("alt") for x in p}) < len(p): bad.append(w + ": a repeated picture or description")
    r = subprocess.run(["bun", f"{HERE}/alt-check.ts"], input=json.dumps(alts), text=True, capture_output=True, cwd=R)
    if r.returncode: bad.append("alt-check failed: " + r.stderr[:300])
    bad += [x for x in r.stdout.split("\n") if x]
    if not quiet: print("\n".join(bad) or f"batch {nn}: all good, {len(got)} products, {sum(len(e['pictures']) for e in got.values())} pictures, {sum(not e['pictures'] for e in got.values())} with nothing")
    return bad
def every(): return [e for f in sorted(glob.glob(f"{OUT}/b[0-9][0-9].json")) for e in json.load(open(f))]
def main():
    c, *a = sys.argv[1:]
    if c == "info":
        for n, r in enumerate(batch(a[0]), 1):
            print(f"#{n} {r['s']} {r['p']} [{r['c']}] {r['t']}\n   box: {' + '.join(map(str, r['b'] or []))}\n   specs: " + "; ".join(f"{x.get('label')}: {x.get('value')}" for x in r["sp"] or [])[:420] + f"\n   Taager's name: {r['tn']}\n   shown now: {r['m'].get('alt')}" + ("" if ID.fullmatch(r["m"]["id"]) else " (a cleaned cut-out, not on the sheet)") + f" | other photos: {len(photos(r))}")
    elif c == "sheet":
        b = batch(a[0]); print("\n".join(f for n in a[1].split(",") for f in sheet(a[0], int(n), b[int(n) - 1])))
    elif c == "add":
        b = batch(a[0]); x = json.loads(a[1]); s = {(e["store"], e["id"]): e for e in saved(a[0])}
        for e in x if isinstance(x, list) else [x]:
            r = b[e["n"] - 1]; ph = photos(r)
            ps = [{"photo": ph[p["i"] - 1], **{k: p[k] for k in ("alt", "crop", "cut", "erase", "ok_near") if p.get(k)}} for p in e.get("pictures") or []]
            s[(r["s"], r["p"])] = {k: v for k, v in {"store": r["s"], "id": r["p"], "listing": r["l"], "main": r["m"]["id"], "pictures": ps, "none": e.get("none"), "mismatch": e.get("mismatch")}.items() if v is not None and v != ""}
        o = [s[(r["s"], r["p"])] for r in b if (r["s"], r["p"]) in s]; os.makedirs(OUT, exist_ok=True)
        open(path(a[0]), "w").write("[\n" + ",\n".join(json.dumps(e, ensure_ascii=False) for e in o) + "\n]\n"); print(len(o), "of", len(b), "saved")
    elif c == "check": sys.exit(1 if check(a[0]) else 0)
    elif c == "review":
        pc = pic(); t = []; S = 360
        for n, e in enumerate(saved(a[0]), 1):
            for j, p in enumerate(e["pictures"], 1):
                if len(a) < 2 or parts(p): t.append((f"#{n} {e['store']} {e['id']} .{j}" + (" cleaned" if parts(p) else ""), pc.make({"parts": parts(p) or [{"photo": p["photo"], "cut": "none"}]})[0].convert("RGB")))
        for k in range(0, len(t), 20):
            q = t[k:k + 20]; im = Image.new("RGB", (5 * (S + 6), -(-len(q) // 5) * (S + 22)), "white"); d = ImageDraw.Draw(im)
            for i, (l, x) in enumerate(q):
                X, Y = i % 5 * (S + 6), i // 5 * (S + 22); im.paste(pc.st.fit(x, S), (X, Y + 18)); d.rectangle([X, Y, X + S, Y + 16], fill="black"); d.text((X + 5, Y + 2), l, fill="white")
            f = f"{WORK}/sheets/r{int(a[0]):02d}-{k // 20 + 1}.jpg"; im.save(f, quality=85); print(f)
    elif c == "manifest":
        import importlib.util
        s = importlib.util.spec_from_file_location("wave", f"{HERE}/wave.py"); w = importlib.util.module_from_spec(s); s.loader.exec_module(w)
        out = os.path.expanduser(f"~/.cache/yawmiyati-final/{a[1]}"); os.makedirs(out, exist_ok=True); man = []
        for nn in a[0].split(","):
            for e in saved(nn):
                for p in e["pictures"]:
                    if parts(p):
                        x = {"id": final_id(e["store"], e["id"], p), "product_id": e["id"], "parts": parts(p)}; im = w.write(x, out); man.append({**x, "size": list(im.size), "print": w.grey(im).tobytes().hex()})
        os.makedirs(f"{OUT}/uploads", exist_ok=True); json.dump(man, open(f"{OUT}/uploads/{a[1]}.json", "w"), separators=(",", ":")); print(len(man), "pictures", out)
    elif c == "sql":
        its = [{"product_id": e["id"], "listing_id": e["listing"], "main": e["main"], "add": [{"id": final_id(e["store"], e["id"], p), "alt": p["alt"]} for p in e["pictures"]]} for e in every() if e["store"] == a[0] and e["pictures"]]
        body = json.dumps(its, ensure_ascii=False); assert "$g$" not in body
        open(f"{OUT}/{a[1]}.sql", "w").write(f"-- Extra gallery pictures for {a[0]}: {len(its)} products, {sum(len(i['add']) for i in its)} pictures. Not applied; from 29 Dec 2026 only (docs/handoff/PICTURES-2026-12-26.md).\nselect public.brain_add_gallery('{a[0]}', $g${body}$g$::jsonb);\n"); print(len(its), "products")
    elif c == "count":
        n = collections.Counter(); p = collections.Counter(); z = collections.Counter(); st = 0; mm = 0
        for e in every(): n[e["store"]] += 1; p[e["store"]] += len(e["pictures"]); z[e["store"]] += not e["pictures"]; st += sum(1 for x in e["pictures"] if parts(x)); mm += "mismatch" in e
        print("products", sum(n.values()), dict(n), "| pictures", sum(p.values()), dict(p), "| nothing usable", sum(z.values()), dict(z), "| cleaned", st, "| mistakes noted", mm)
if __name__ == "__main__": main()
