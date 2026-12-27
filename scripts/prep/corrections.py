#!/usr/bin/env python3
"""Corrections of live pages that do not match their photos (27 Dec 2026, docs/handoff/CORRECTIONS-2026-12-27.md). Writes nothing to the database.

  corrections.py info <NN> [n,n]            the products of batch NN: the page, Taager's data, the note
  corrections.py sheet <NN> <n>[,<n>...]    full-size sheets of all photos of these products (NOW = the picture of today); prints the files
  corrections.py add <NN> '<json>'          saves one product's (or a list of products') result in docs/handoff/corrections/cNN.json
  corrections.py amend <store> <id> '<json>' adds to a saved result ({"sub", "set", "photo_facts", "why", "result", "main", "gallery", "alt"}) and keeps the rest
  corrections.py show <NN> <n>              the corrected page of one product, changed parts only
  corrections.py check <NN>                 what is missing or breaks a rule (the build's own page checker and the language rules)
  corrections.py review <NN>                every new picture of the batch as it will be shown
  corrections.py manifest <name>            makes the cleaned pictures here (never committed) and writes the list for "Studio pictures upload"
  corrections.py sql <store> <name>         the prepared step: docs/handoff/corrections/<name>.sql
  corrections.py count                      totals per store
The live pages (one read of the database, kept outside the repository) are in ~/corr/live.json; the order of work is docs/handoff/corrections/order.json."""
import collections, copy, glob, importlib.util, json, os, re, subprocess, sys
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.realpath(__file__)); R = os.path.realpath(os.path.join(HERE, "..", "..")); OUT = f"{R}/docs/handoff/corrections"
WORK = os.path.expanduser(os.environ.get("CORR_WORK", "~/corr")); os.environ["GALLERY_WORK"] = WORK
def mod(n):
    s = importlib.util.spec_from_file_location(n, f"{HERE}/{n}.py"); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
G = mod("gallery"); RESULTS = ("fix", "picture", "varies", "off", "none")
KEYS = ("title", "subtitle", "benefit_line", "bullets", "specs", "in_box", "how_to_use", "description", "faq", "seo", "tags", "set_pieces")
_live = None
def videos(r): return list(dict.fromkeys((r["vi"] or []) + [x for x in r["im"] or [] if x.lower().endswith((".mp4", ".mov", ".webm"))]))
def live():
    global _live
    if _live is None: _live = {(r["s"], r["p"]): r for r in json.load(open(f"{WORK}/live.json"))}
    return _live
def order(): return json.load(open(f"{OUT}/order.json"))
def batch(nn): return [live()[(s, p)] for s, p in order()[int(nn) - 1]]
def path(nn): return f"{OUT}/c{int(nn):02d}.json"
def saved(nn): return json.load(open(path(nn))) if os.path.exists(path(nn)) else []
def every(): return [e for f in sorted(glob.glob(f"{OUT}/c[0-9][0-9].json")) for e in json.load(open(f))]
def page(r):
    """The page as the writer's shape: what is shown today, with the search part and the set pieces of the build."""
    g = r["pg"]; c = r["c"]; p = {k: copy.deepcopy(g.get(k) or ([] if k in ("bullets", "specs", "in_box", "how_to_use", "faq", "tags") else "")) for k in KEYS if k not in ("seo", "set_pieces")}
    p["seo"] = copy.deepcopy(c.get("seo") or {}); p["seo"].setdefault("title", g["seo"]["title"]); p["seo"].setdefault("meta_description", g["seo"].get("description", ""))
    if c.get("set_pieces"): p["set_pieces"] = copy.deepcopy(c["set_pieces"])
    return p
def put(p, subs):
    """Exact replacements in every text of the page; [old, null] drops the list entries that contain old. Returns what was not found."""
    lost = []
    for old, new in subs:
        n = 0
        def walk(x):
            nonlocal n
            if isinstance(x, str):
                if old in x: n += 1; return x.replace(old, new if new is not None else "")
                return x
            if isinstance(x, list):
                if new is None:
                    keep = [y for y in x if old not in json.dumps(y, ensure_ascii=False)]; n += len(x) - len(keep); return keep
                return [walk(y) for y in x]
            if isinstance(x, dict): return {k: (y if k in ("slug", "sku", "quantity") else walk(y)) for k, y in x.items()}
            return x
        for k in list(p): p[k] = walk(p[k])
        if not n: lost.append(old)
    return lost
def source(r, facts): return " ".join(str(x) for x in [r["n"], r["ar"], r["d"], json.dumps(r["sp"], ensure_ascii=False), json.dumps(r["how"], ensure_ascii=False), json.dumps(r["at"], ensure_ascii=False), json.dumps(r["bi"], ensure_ascii=False), r["x"].get("figures_ok") or "", *facts])
def full(e):
    p = page(live()[(e["store"], e["id"])]); p.update(copy.deepcopy(e.get("page") or {})); return p
def pics(e): return ([e["main"]] if e.get("main") else []) + (e.get("gallery") or [])
def shape(r): return {"s": r["s"], "p": r["p"], "im": r["im"], "m": r["m"][0]}
def nums(facts): return sorted({float(x) if "." in x else int(x) for f in facts for x in re.findall(r"\d+(?:\.\d+)?", re.sub(r"^[^:]{0,40}:", " ", f))})
def check(nn, quiet=False):
    rows = {(r["s"], r["p"]): r for r in batch(nn)}; got = {(e["store"], e["id"]): e for e in saved(nn)}; bad = []; alts = []; pages = []
    for k, r in rows.items():
        e = got.get(k); w = f"{k[0]} {k[1]}"
        if not e: bad.append(w + ": MISSING"); continue
        if e["result"] not in RESULTS: bad.append(w + ": result is one of " + ", ".join(RESULTS))
        if len(e.get("why") or "") < 15: bad.append(w + ": why is missing")
        ch = bool(e.get("page")); m = e.get("main")
        if e["result"] in ("fix", "varies") and not ch: bad.append(w + ": nothing on the page was changed")
        if e["result"] == "picture" and not m: bad.append(w + ": no new main picture")
        if e["result"] in ("off", "none") and (ch or m or e.get("gallery") or e.get("alt")): bad.append(w + ": this result changes nothing, but a page or picture is given")
        if e.get("gallery") is not None and not m: bad.append(w + ": a gallery is given only with a new main picture (the other choices are already prepared)")
        if m and e.get("gallery") is None: bad.append(w + ": a new main picture needs the extra pictures chosen again (an empty list when nothing else passes)")
        ids = [x["photo"] for x in pics(e)]
        if len(ids) > 5: bad.append(w + ": more than 4 extra pictures")
        if len(set(G.final_id(*k, x) for x in pics(e))) < len(ids): bad.append(w + ": a repeated picture")
        for x in pics(e):
            if x["photo"] not in (r["im"] or []) and not any(x["photo"].startswith(v + "#f") for v in videos(r)): bad.append(f"{w}: {x['photo']} is not a photo of this product")
            if "#f" in x["photo"] and not G.parts(x): bad.append(w + ": a video frame has no address of its own, give it a crop")
            c = x.get("crop")
            if c and max((c[2] - c[0]) * 600, (c[3] - c[1]) * 600) < 290: bad.append(w + ": a crop too small to be sharp")
            if not 12 <= len(x.get("alt", "")) <= 110: bad.append(w + ": a picture description is empty, too short or too long")
            alts.append([w, x.get("alt", "")])
        if e.get("alt"): alts.append([w, e["alt"]])
        if ch: pages.append({"who": w, "store": k[0], "page": {**full(e), "category": r["cat"], "image_alt": []}, "source": source(r, e.get("photo_facts") or []), "set": r["bi"] or []})
    for script, data in (("alt-check", alts), ("corrections-check", pages)):
        p = subprocess.run(["bun", f"{HERE}/{script}.ts"], input=json.dumps(data), text=True, capture_output=True, cwd=R)
        if p.returncode: bad.append(f"{script} failed: " + p.stderr[:300])
        bad += [x for x in p.stdout.split("\n") if x]
    if not quiet: print("\n".join(bad) or f"batch {nn}: all good, {len(got)} products, " + str(dict(collections.Counter(e["result"] for e in got.values()))))
    return bad
def main():
    c, *a = sys.argv[1:]
    if c == "info":
        notes = {(e["store"], e["id"]): e for e in json.load(open(f"{WORK}/mist.json"))}; pick = [int(x) for x in a[1].split(",")] if len(a) > 1 else None
        for n, r in enumerate(batch(a[0]), 1):
            if pick and n not in pick: continue
            p = page(r); e = notes[(r["s"], r["p"])]; ph = G.photos(shape(r)); s = p.pop("seo"); cut = lambda t, k: re.sub(r"\s*\n\s*", " / ", str(t or ""))[:k]
            print(f"=== #{n} {r['s']} {r['p']} [{r['cat']}]\nNOTE: {e['mismatch']}\nPAGE title: {p['title']}\n  subtitle: {p['subtitle']}\n  benefit_line: {p['benefit_line']}\n  bullets: " + " | ".join(p["bullets"]) + "\n  specs: " + "; ".join(f"{x['label']}: {x['value']}" for x in p["specs"]) + "\n  in_box: " + " + ".join(map(str, p["in_box"])) + "\n  how_to_use: " + " | ".join(p["how_to_use"]) + f"\n  description: {cut(p['description'], 900)}\n  faq: " + " || ".join(f"{x['q']} -> {x['a']}" for x in p["faq"]) + f"\n  seo.title: {s.get('title')}\n  seo.meta_description: {s.get('meta_description')}\n  seo.keywords: {', '.join(s.get('keywords') or [])}\n  tags: {', '.join(p['tags'])}" + (f"\n  set_pieces: {json.dumps(p['set_pieces'], ensure_ascii=False)}" if p.get("set_pieces") else ""))
            print(f"NOW shows: {r['m'][0].get('alt')}" + ("" if G.ID.fullmatch(r["m"][0]["id"]) else " (a cleaned cut-out, NOT on the sheet)") + f" | other photos: {len(ph)}, videos: {len(videos(r))} {' '.join(videos(r))}")
            print(f"TAAGER name: {r['ar']} / {r['n']}\n  text: {cut(r['d'], 700)}\n  specs: {cut(r['sp'], 1200)}\n  how: {cut(r['how'], 300)}" + (f"\n  options: {json.dumps(r['at'], ensure_ascii=False)[:300]}" if r["at"] else "") + (f"\n  set of: {json.dumps(r['bi'], ensure_ascii=False)}" if r["bi"] else "") + (f"\n  figures confirmed earlier: {r['x']['figures_ok']}" if r["x"].get("figures_ok") else "") + "\n")
    elif c == "sheet":
        b = batch(a[0]); print("\n".join(f for n in a[1].split(",") for f in G.sheet(a[0], int(n), shape(b[int(n) - 1]))))
    elif c == "add":
        b = batch(a[0]); x = json.loads(a[1]); s = {(e["store"], e["id"]): e for e in saved(a[0])}
        for e in x if isinstance(x, list) else [x]:
            r = b[e["n"] - 1]; ph = G.photos(shape(r)); old = page(r); p = copy.deepcopy(old); w = f"#{e['n']}"
            unknown = set(e) - {"n", "result", "why", "sub", "set", "main", "gallery", "alt", "photo_facts"}
            if unknown: print(w, "UNKNOWN KEYS", unknown)
            for q in put(p, e.get("sub") or []): print(w, "NOT FOUND on the page:", q)
            for k, v in (e.get("set") or {}).items():
                if k not in KEYS: print(w, "UNKNOWN page part", k); continue
                p[k] = {**p[k], **v} if k == "seo" else v
            def pic(z):
                i = z.get("photo") or (r["m"][0]["id"] if z["i"] == "NOW" else ph[int(z["i"]) - 1]); q = {"photo": i, **{k: z[k] for k in ("alt", "crop", "cut", "erase") if z.get(k)}}; return q if "#f" not in i or G.parts(q) else {**q, "crop": [0, 0, 1, 1]}  # a video frame is always stored as our own picture
            o = {"store": r["s"], "id": r["p"], "listing": r["l"], "was": {"page": r["h"], "build": r["hc"], "main": r["m"][0]["id"]}, "result": e["result"], "why": e.get("why", ""), "page": {k: v for k, v in p.items() if v != old.get(k)},
                 "main": pic(e["main"]) if e.get("main") else None, "gallery": [pic(z) for z in e["gallery"]] if e.get("gallery") is not None else None, "alt": e.get("alt"), "photo_facts": e.get("photo_facts")}
            s[(r["s"], r["p"])] = {k: v for k, v in o.items() if v not in (None, "", {}) and not (k == "photo_facts" and not v)}
        o = [s[(r["s"], r["p"])] for r in b if (r["s"], r["p"]) in s]
        open(path(a[0]), "w").write("[\n" + ",\n".join(json.dumps(e, ensure_ascii=False) for e in o) + "\n]\n"); print(len(o), "of", len(b), "saved")
    elif c == "amend":
        k = (a[0], int(a[1])); z = json.loads(a[2]); nn = next(i for i, b in enumerate(order(), 1) if [k[0], k[1]] in b); s = saved(nn); e = next(x for x in s if (x["store"], x["id"]) == k); r = live()[k]; p = full(e); old = page(r)
        for q in put(p, z.get("sub") or []): print("NOT FOUND on the page:", q)
        for kk, v in (z.get("set") or {}).items(): p[kk] = {**p[kk], **v} if kk == "seo" else v
        e["page"] = {kk: v for kk, v in p.items() if v != old.get(kk)}
        if not e["page"]: del e["page"]
        if z.get("photo_facts"): e["photo_facts"] = list(dict.fromkeys((e.get("photo_facts") or []) + z["photo_facts"]))
        for kk in ("why", "result", "main", "gallery", "alt"):
            if kk in z: e[kk] = z[kk]
        open(path(nn), "w").write("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in s) + "\n]\n"); print("batch", nn)
    elif c == "show":
        r = batch(a[0])[int(a[1]) - 1]; e = next(x for x in saved(a[0]) if (x["store"], x["id"]) == (r["s"], r["p"])); old = page(r)
        for k, v in (e.get("page") or {}).items(): print(f"{k}\n  - {json.dumps(old.get(k), ensure_ascii=False)}\n  + {json.dumps(v, ensure_ascii=False)}")
        print(json.dumps({k: v for k, v in e.items() if k != "page"}, ensure_ascii=False))
    elif c == "check": sys.exit(1 if check(a[0]) else 0)
    elif c == "review":
        pc = G.pic(); t = []; S = 420
        for n, r in enumerate(batch(a[0]), 1):
            e = next((x for x in saved(a[0]) if (x["store"], x["id"]) == (r["s"], r["p"])), None)
            for j, p in enumerate(pics(e) if e else []): t.append((f"#{n} {e['store']} {e['id']} " + ("MAIN" if j == 0 else f"extra {j}") + (" cleaned" if G.parts(p) else ""), pc.make({"parts": G.parts(p) or [{"photo": p["photo"], "cut": "none"}]})[0].convert("RGB")))
        for k in range(0, len(t), 12):
            q = t[k:k + 12]; im = Image.new("RGB", (4 * (S + 6), -(-len(q) // 4) * (S + 22)), "white"); d = ImageDraw.Draw(im)
            for i, (l, x) in enumerate(q):
                X, Y = i % 4 * (S + 6), i // 4 * (S + 22); im.paste(pc.st.fit(x, S), (X, Y + 18)); d.rectangle([X, Y, X + S, Y + 16], fill="black"); d.text((X + 5, Y + 2), l, fill="white")
            f = f"{WORK}/sheets/r{int(a[0]):02d}-{k // 12 + 1}.jpg"; im.save(f, quality=86); print(f)
    elif c == "manifest":
        w = mod("wave"); out = os.path.expanduser(f"~/.cache/yawmiyati-final/{a[0]}"); os.makedirs(out, exist_ok=True); man = {}
        for e in every():
            for p in pics(e):
                if G.parts(p):
                    x = {"id": G.final_id(e["store"], e["id"], p), "product_id": e["id"], "parts": G.parts(p)}; im = w.write(x, out); man[x["id"]] = {**x, "size": list(im.size), "print": w.grey(im).tobytes().hex()}
        f = f"{R}/docs/handoff/pictures-gallery/uploads/{a[0]}.json"; json.dump(list(man.values()), open(f, "w"), separators=(",", ":")); print(len(man), "pictures", out)
    elif c == "sql":
        its = []
        for e in every():
            if e["store"] != a[0] or e["result"] in ("off", "none") or e.get("not_applied"): continue
            r = live()[(e["store"], e["id"])]; q = [{"id": G.final_id(e["store"], e["id"], p), "alt": p["alt"]} for p in pics(e)]
            i = {"product_id": e["id"], "listing_id": e["listing"], "was_page": e["was"]["page"], "was_build": e["was"]["build"], "was_main": e["was"]["main"], "content": e.get("page"), "pictures": q or None, "alt": e.get("alt"), "figures": nums(e.get("photo_facts") or []) or None}
            its.append({k: v for k, v in i.items() if v is not None})
        body = json.dumps(its, ensure_ascii=False); assert "$c$" not in body
        open(f"{OUT}/{a[1]}.sql", "w").write(f"-- Page corrections for {a[0]}: {len(its)} products, {sum(1 for i in its if i.get('pictures'))} with a new main picture. Not applied; from 29 Dec 2026 only (docs/handoff/CORRECTIONS-2026-12-27.md).\nselect public.brain_apply_corrections('{a[0]}', $c${body}$c$::jsonb);\n"); print(a[0], len(its), "products")
    elif c == "count":
        t = collections.defaultdict(collections.Counter)
        for e in every(): t[e["store"]][e["result"]] += 1; t[e["store"]]["new main picture"] += bool(e.get("main")); t[e["store"]]["page changed"] += bool(e.get("page")); t[e["store"]]["all"] += 1
        for s in ("iq", "eg", "ae", "om", "sa"): print(s, dict(t[s]))
if __name__ == "__main__": main()
