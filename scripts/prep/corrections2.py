#!/usr/bin/env python3
"""Corrections of live pages that show two or more pictures (27 Dec 2026, docs/handoff/CORRECTIONS-2-2026-12-27.md). The same page rules as corrections.py,
which it uses; here a result may change several pictures of one product. Writes nothing to the database.

  corrections2.py info <NN> [n,n]            the products of batch NN: the page, Taager's data, the pictures shown, the same product decided elsewhere
  corrections2.py sheet <NN> <n>[,<n>...]    full-size sheets of all photos: S1 (main), S2 ... are shown today, 1, 2 ... are Taager's others; prints the files
  corrections2.py add <NN> '<json>'          saves one product's (or a list of products') result in docs/handoff/corrections-2/cNN.json
  corrections2.py amend <store> <id> '<json>' adds to a saved result ({"sub", "set", "photo_facts", "why", "compared", "result", "pictures"}) and keeps the rest
  corrections2.py show <NN> <n> | check <NN> | review <NN> | count
  corrections2.py manifest <name>            makes the cleaned pictures here (never committed) and writes the list for "Studio pictures upload"
  corrections2.py sql <store> <name> [parts]  the prepared step: docs/handoff/corrections-2/<name>.sql, or <name>-1.sql, -2 ...
The live pages (one read of the database, kept outside the repository) are in ~/corr/read.json; the order of work is docs/handoff/corrections-2/order.json."""
import collections, copy, glob, importlib.util, json, os, re, subprocess, sys
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.realpath(__file__)); s_ = importlib.util.spec_from_file_location("corrections", f"{HERE}/corrections.py"); C = importlib.util.module_from_spec(s_); s_.loader.exec_module(C)
G = C.G; R = C.R; WORK = C.WORK; OUT = f"{R}/docs/handoff/corrections-2"; RESULTS = ("fix", "picture", "varies", "off", "none"); MOST = 12
_live = None
def live():
    global _live
    if _live is None:
        _live = {(r["s"], r["p"]): r for r in json.load(open(f"{WORK}/read.json"))["rows"]}
        for r in _live.values(): r["bi"] = [{**b, "sku": b.get("sku") or "", "name": b.get("name") or ""} for b in r["bi"] or []]
    return _live
def order(): return json.load(open(f"{OUT}/order.json"))
def batch(nn): return [live()[(s, p)] for s, p in order()[int(nn) - 1]]
def path(nn): return f"{OUT}/c{int(nn):02d}.json"
def saved(nn): return json.load(open(path(nn))) if os.path.exists(path(nn)) else []
def every(): return [e for f in sorted(glob.glob(f"{OUT}/c[0-9][0-9].json")) for e in json.load(open(f))]
def put_file(nn, rows): open(path(nn), "w").write("[\n" + ",\n".join(json.dumps(e, ensure_ascii=False) for e in rows) + "\n]\n")
def others(r): now = {m["id"] for m in r["m"]}; return [x for x in r["im"] or [] if G.ID.fullmatch(x) and x not in now]
def pics(e): return e.get("pictures") or []
def full(e): p = C.page(live()[(e["store"], e["id"])]); p.update(copy.deepcopy(e.get("page") or {})); return p
_st = None
def studio(i):
    """Where a cleaned picture shown today was cut from: (Taager's photo, box in it), read from the migrations; its own address is never read."""
    global _st
    if _st is None:
        _st = {}
        for f in glob.glob(f"{R}/supabase/migrations/*.sql"):
            t = open(f).read()
            if "studio_pictures" in t:
                for m in re.finditer(r"'(studio-[0-9a-f-]{36}\.jpg)',\s*'([^']+)',\s*'[a-z]+',\s*'(\{.*?\})'::jsonb", t): _st[m[1]] = (m[2], (json.loads(m[3]) or {}).get("box_in_source"))
    return _st.get(i)
def picture(i):
    """A picture shown today or a photo of Taager's, as an image."""
    st = G.pic().st
    if i.startswith("studio-"):
        z = studio(i)
        if not z: return None
        im = st.photo(z[0]); im = im.crop((z[1][0], z[1][1], z[1][2] + 1, z[1][3] + 1)) if z[1] else im
    else: im = st.photo(i)
    if im.mode == "RGBA": w = Image.new("RGB", im.size, "white"); w.paste(im, (0, 0), im); im = w
    return im.convert("RGB")
def grid(tiles, f, S, c, q=86):
    st = G.pic().st; c = min(c, len(tiles)); im = Image.new("RGB", (c * (S + 6), -(-len(tiles) // c) * (S + 24)), "white"); d = ImageDraw.Draw(im)
    for i, (l, x) in enumerate(tiles):
        X, Y = i % c * (S + 6), i // c * (S + 24); d.rectangle([X, Y, X + S, Y + 19], fill="black"); d.text((X + 5, Y + 4), l, fill="white")
        if x is not None: im.paste(st.fit(x, S), (X, Y + 21))
    os.makedirs(os.path.dirname(f), exist_ok=True); im.save(f, quality=q); return f
def safe(i):
    try: return picture(i)
    except Exception: return None
def sheet(nn, n, r):
    t = [(f"#{n} {r['s']} {r['p']}   S{k}" + (" MAIN" if k == 1 else "") + (" (white cut-out of this)" if m["id"].startswith("studio") else ""), safe(m["id"])) for k, m in enumerate(r["m"], 1)]
    t += [(f"#{n} {r['s']} {r['p']}   photo {k}", safe(x)) for k, x in enumerate(others(r), 1)]
    t = [(l + ("" if x is not None else "   UNREADABLE"), x) for l, x in t]
    return [grid(t[k:k + 6], f"{WORK}/sheets/d{int(nn):02d}-{n:02d}-{k // 6 + 1}.jpg", 600, 3) for k in range(0, len(t), 6)]
def siblings():
    """Results already saved for the same product in another store or batch, by a shared photo."""
    by = collections.defaultdict(list); first = json.load(open(f"{WORK}/first.json")) if os.path.exists(f"{WORK}/first.json") else {}
    for e in every():
        for x in live()[(e["store"], e["id"])]["im"] or []: by[x].append(e)
    return by
def make_pictures(r, z):
    """The whole new gallery from a list of "S1", {"i": "S2", "alt": …}, {"i": 5, "alt": …, "crop": …}."""
    ph = others(r); out = []
    for x in z:
        x = {"i": x} if isinstance(x, (str, int)) else x; i = str(x.get("i", "")); old = r["m"][int(i[1:]) - 1] if re.fullmatch(r"S\d+", i) else None
        q = {"photo": x.get("photo") or (old["id"] if old else ph[int(i) - 1]), "alt": x.get("alt") or (old or {}).get("alt") or ""}
        q.update({k: x[k] for k in ("crop", "cut", "erase") if x.get(k)}); out.append(q if "#f" not in q["photo"] or G.parts(q) else {**q, "crop": [0, 0, 1, 1]})
    return out
def same_pictures(r, p): return [(G.final_id(r["s"], r["p"], x), x["alt"]) for x in p] == [(m["id"], m.get("alt") or "") for m in r["m"]]
def check(nn, quiet=False):
    rows = {(r["s"], r["p"]): r for r in batch(nn)}; got = {(e["store"], e["id"]): e for e in saved(nn)}; bad = []; alts = []; pages = []
    for k, r in rows.items():
        e = got.get(k); w = f"{k[0]} {k[1]}"
        if not e: bad.append(w + ": MISSING"); continue
        ch = bool(e.get("page")); p = pics(e); now = {m["id"] for m in r["m"]}; ids = [G.final_id(*k, x) for x in p]
        if e["result"] not in RESULTS: bad.append(w + ": result is one of " + ", ".join(RESULTS))
        if len(e.get("why") or "") < 15: bad.append(w + ": why is missing")
        if len(e.get("compared") or "") < 60: bad.append(w + ": compared must name what was compared and seen (pieces, colour, size, plug, brand ...)")
        if e["result"] in ("fix", "varies") and not ch: bad.append(w + ": nothing on the page was changed")
        if e["result"] == "picture" and not p: bad.append(w + ": no picture was changed")
        if e["result"] in ("off", "none") and (ch or p): bad.append(w + ": this result changes nothing, but a page or pictures are given")
        if len(p) > MOST: bad.append(f"{w}: more than {MOST} pictures")
        if len(set(ids)) < len(ids): bad.append(w + ": a repeated picture")
        for x, i in zip(p, ids):
            if i in now and i == x["photo"]:
                if len(x["alt"]) < 5: bad.append(w + ": a picture has no description")
                if x["alt"] in [m.get("alt") for m in r["m"]]: continue
            elif x["photo"] not in (r["im"] or []) and x["photo"] not in now and not any(x["photo"].startswith(v + "#f") for v in C.videos(r)): bad.append(f"{w}: {x['photo']} is not a photo of this product")
            if x["photo"].startswith("studio-") and G.parts(x): bad.append(w + ": a cleaned picture of today cannot be cut again, take Taager's photo")
            c = x.get("crop")
            if c and max((c[2] - c[0]) * 600, (c[3] - c[1]) * 600) < 290: bad.append(w + ": a crop too small to be sharp")
            if not 12 <= len(x.get("alt", "")) <= 110: bad.append(w + ": a picture description is empty, too short or too long")
            alts.append([w, x.get("alt", "")])
        if ch: pages.append({"who": w, "store": k[0], "page": {**full(e), "category": r["cat"], "image_alt": []}, "source": C.source(r, e.get("photo_facts") or []), "set": r["bi"] or []})
    for script, data in (("alt-check", alts), ("corrections-check", pages)):
        q = subprocess.run(["bun", f"{HERE}/{script}.ts"], input=json.dumps(data), text=True, capture_output=True, cwd=R)
        if q.returncode: bad.append(f"{script} failed: " + q.stderr[:300])
        bad += [x for x in q.stdout.split("\n") if x]
    if not quiet: print("\n".join(bad) or f"batch {nn}: all good, {len(got)} products, " + str(dict(collections.Counter(e["result"] for e in got.values()))))
    return bad
def item(e):
    r = live()[(e["store"], e["id"])]; q = [{"id": G.final_id(e["store"], e["id"], p), "alt": p["alt"]} for p in pics(e)]
    i = {"product_id": e["id"], "listing_id": e["listing"], "was_page": e["was"]["page"], "was_build": e["was"]["build"], "was_main": r["m"][0]["id"], "was_pictures": e["was"]["pictures"], "content": e.get("page"), "pictures": q or None, "figures": C.nums(e.get("photo_facts") or []) or None}
    return {k: v for k, v in i.items() if v is not None}
def main():
    c, *a = sys.argv[1:]; cut = lambda t, k: re.sub(r"\s*\n\s*", " / ", (t if isinstance(t, str) else json.dumps(t, ensure_ascii=False) if t else ""))[:k]
    if c == "info":
        pick = [int(x) for x in a[1].split(",")] if len(a) > 1 else None; sib = siblings(); first = json.load(open(f"{WORK}/first.json")) if os.path.exists(f"{WORK}/first.json") else {}
        for n, r in enumerate(batch(a[0]), 1):
            if pick and n not in pick: continue
            p = C.page(r); s = p.pop("seo")
            print(f"=== #{n} {r['s']} {r['p']} [{r['cat']}]\nPAGE title: {p['title']}\n  subtitle: {p['subtitle']}\n  benefit_line: {p['benefit_line']}\n  bullets: " + " | ".join(p["bullets"]) + "\n  specs: " + "; ".join(f"{x['label']}: {x['value']}" for x in p["specs"]) + "\n  in_box: " + " + ".join(map(str, p["in_box"])) + "\n  how_to_use: " + " | ".join(p["how_to_use"]) + f"\n  description: {cut(p['description'], 900)}\n  faq: " + " || ".join(f"{x['q']} -> {x['a']}" for x in p["faq"]) + f"\n  seo.title: {s.get('title')}\n  seo.meta_description: {s.get('meta_description')}\n  seo.keywords: {', '.join(s.get('keywords') or [])}\n  tags: {', '.join(p['tags'])}" + (f"\n  set_pieces: {json.dumps(p['set_pieces'], ensure_ascii=False)}" if p.get("set_pieces") else ""))
            print("SHOWN: " + " | ".join(f"S{k}: {m.get('alt') or '(no description)'}" for k, m in enumerate(r["m"], 1)) + f"\n  other photos: {len(others(r))}, videos: {' '.join(C.videos(r)) or 'none'}")
            print(f"TAAGER name: {r['ar'] or ''} / {r['n']}\n  text: {cut(r['d'], 900)}\n  specs: {cut(r['sp'], 1300)}\n  how: {cut(r['how'], 300)}" + (f"\n  options: {json.dumps(r['at'], ensure_ascii=False)[:300]}" if r["at"] else "") + (f"\n  set of: {json.dumps(r['bi'], ensure_ascii=False)}" if r["bi"] else "") + (f"\n  figures confirmed earlier: {r['x']['figures_ok']}" if r["x"].get("figures_ok") else ""))
            seen = {f"{e['store']} {e['id']}": f"{e['result']}: {e['why']}" for x in r["im"] or [] for e in sib.get(x, []) if (e["store"], e["id"]) != (r["s"], r["p"])}
            seen.update({k: v for x in r["im"] or [] for k, v in (first.get(x) or {}).items()})
            for k, v in list(seen.items())[:4]: print(f"SAME PHOTO, decided before: {k}: {v[:420]}")
            print()
    elif c == "sheet": b = batch(a[0]); print("\n".join(f for n in a[1].split(",") for f in sheet(a[0], int(n), b[int(n) - 1])))
    elif c in ("add", "amend"):
        if c == "amend":
            k = [a[0], int(a[1])]; nn = next(i for i, b in enumerate(order(), 1) if k in b); x = {**json.loads(a[2]), "n": order()[nn - 1].index(k) + 1}
        else: nn, x = a[0], json.loads(a[1])
        b = batch(nn); s = {(e["store"], e["id"]): e for e in saved(nn)}
        for e in x if isinstance(x, list) else [x]:
            r = b[e["n"] - 1]; k = (r["s"], r["p"]); old = C.page(r); w = f"#{e['n']}"; was = s.get(k, {}) if c == "amend" else {}; p = full(was) if was else copy.deepcopy(old)
            unknown = set(e) - {"n", "result", "why", "compared", "sub", "set", "pictures", "photo_facts"}
            if unknown: print(w, "UNKNOWN KEYS", unknown)
            for q in C.put(p, e.get("sub") or []): print(w, "NOT FOUND on the page:", q)
            for kk, v in (e.get("set") or {}).items():
                if kk not in C.KEYS: print(w, "UNKNOWN page part", kk); continue
                p[kk] = {**p[kk], **v} if kk == "seo" else v
            q = make_pictures(r, e["pictures"]) if e.get("pictures") else was.get("pictures") if "pictures" not in e else None
            if q and same_pictures(r, q): q = None
            o = {"store": r["s"], "id": r["p"], "listing": r["l"], "was": {"page": r["h"], "build": r["hc"], "pictures": [m["id"] for m in r["m"]]}, "result": e.get("result") or was.get("result"), "why": e.get("why") or was.get("why") or "", "compared": e.get("compared") or was.get("compared") or "",
                 "page": {kk: v for kk, v in p.items() if v != old.get(kk)}, "pictures": q, "photo_facts": list(dict.fromkeys((was.get("photo_facts") or []) + (e.get("photo_facts") or [])))}
            s[k] = {kk: v for kk, v in o.items() if v not in (None, "", {}, [])}
        put_file(nn, [s[(r["s"], r["p"])] for r in b if (r["s"], r["p"]) in s]); print("batch", nn, len(s), "of", len(b), "saved")
    elif c == "show":
        r = batch(a[0])[int(a[1]) - 1]; e = next(x for x in saved(a[0]) if (x["store"], x["id"]) == (r["s"], r["p"])); old = C.page(r)
        for k, v in (e.get("page") or {}).items(): print(f"{k}\n  - {json.dumps(old.get(k), ensure_ascii=False)}\n  + {json.dumps(v, ensure_ascii=False)}")
        print(json.dumps({k: v for k, v in e.items() if k != "page"}, ensure_ascii=False))
    elif c == "check": sys.exit(1 if check(a[0]) else 0)
    elif c == "review":
        pc = G.pic(); t = []; got = {(e["store"], e["id"]): e for e in saved(a[0])}
        for n, r in enumerate(batch(a[0]), 1):
            for j, p in enumerate(pics(got.get((r["s"], r["p"]), {})), 1):
                t.append((f"#{n} {r['s']} {r['p']} " + ("MAIN" if j == 1 else f".{j}") + (" cleaned" if G.parts(p) else ""), pc.make({"parts": G.parts(p)})[0].convert("RGB") if G.parts(p) else safe(p["photo"])))
        for k in range(0, len(t), 15): print(grid(t[k:k + 15], f"{WORK}/sheets/v{int(a[0]):02d}-{k // 15 + 1}.jpg", 360, 5))
    elif c == "manifest":
        w = C.mod("wave"); out = os.path.expanduser(f"~/.cache/yawmiyati-final/{a[0]}"); os.makedirs(out, exist_ok=True); man = {}
        for e in every():
            for p in pics(e):
                if G.parts(p): x = {"id": G.final_id(e["store"], e["id"], p), "product_id": e["id"], "parts": G.parts(p)}; im = w.write(x, out); man[x["id"]] = {**x, "size": list(im.size), "print": w.grey(im).tobytes().hex()}
        json.dump(list(man.values()), open(f"{R}/docs/handoff/pictures-gallery/uploads/{a[0]}.json", "w"), separators=(",", ":")); print(len(man), "pictures", out)
    elif c == "sql":
        all_ = [item(e) for e in every() if e["store"] == a[0] and e["result"] not in ("off", "none")]; k = int(a[2]) if len(a) > 2 else 1; size = -(-len(all_) // k)
        for q in range(k):  # a large store goes in several steps, so that none runs long
            its = all_[q * size:(q + 1) * size]; body = json.dumps(its, ensure_ascii=False); assert "$c$" not in body; part = f", part {q + 1} of {k}" if k > 1 else ""
            open(f"{OUT}/{a[1]}{f'-{q + 1}' if k > 1 else ''}.sql", "w").write(f"-- Page corrections, second session, for {a[0]}{part}: {len(its)} products, {sum(1 for i in its if i.get('pictures'))} with changed pictures. Not applied; from 29 Dec 2026 only (docs/handoff/CORRECTIONS-2-2026-12-27.md).\nselect public.brain_apply_corrections('{a[0]}', $c${body}$c$::jsonb);\n"); print(a[0], q + 1, len(its), "products")
    elif c == "count":
        t = collections.defaultdict(collections.Counter)
        for e in every(): t[e["store"]][e["result"]] += 1; t[e["store"]]["pictures changed"] += bool(e.get("pictures")); t[e["store"]]["main changed"] += bool(e.get("pictures") and G.final_id(e["store"], e["id"], e["pictures"][0]) != e["was"]["pictures"][0]); t[e["store"]]["page changed"] += bool(e.get("page")); t[e["store"]]["all"] += 1
        for s in ("iq", "eg", "ae", "om", "sa"): print(s, dict(t[s]))
if __name__ == "__main__": main()
