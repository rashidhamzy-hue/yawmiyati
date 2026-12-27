#!/usr/bin/env python3
"""The main picture of every product (27 Dec 2026, docs/handoff/MAIN-PICTURES-2026-12-27.md). Writes nothing to the database.
The picture judged is the one a product will have AFTER the two correction lists; products going off sale are left out.

  mainpics.py state                          from ~/mp/live.json (one read of the database, kept outside the repository) and the prepared lists: ~/mp/state.json
  mainpics.py order                          the batches of 50: docs/handoff/main-pictures/order.json (the same product of several stores stays together)
  mainpics.py look <NN>                      contact sheets of the batch's main pictures, and what each page says; prints the files
  mainpics.py photos <NN> <n>[,<n>...]       today's picture and every photo of Taager's for these products, numbered; prints the files
  mainpics.py try <NN> '<json>'              makes one picture without saving: {"n":1,"main":{...}}; prints the file (source left, result right)
  mainpics.py add <NN> '<json>'              saves answers in docs/handoff/main-pictures/mNN.json
  mainpics.py check <NN> | review <NN> | count
  mainpics.py manifest <name>                makes the new pictures here (never committed) and writes the list for "Studio pictures upload"
  mainpics.py apply                          puts the answers for prepared products into docs/handoff/session-22
  mainpics.py passed <NN> <n>                n passed pictures, large, for the second look
  mainpics.py sql                            the prepared step: docs/handoff/main-pictures/<n>-<store>.sql
NN is a number (live products) or pN (products of docs/handoff/session-22 waiting to be published).
An answer: {"n", "result": pass|alt|fix|cannot, "why", "main": {"i"|"photo", "crop", "cut", "erase"} or {"parts": [...]}, "alt", "breaks": [...], "keep_old": true, "weak": true (honest but soft or marked: last in lists, not in ads), "drop": [numbers of the gallery]}."""
import collections, glob, importlib.util, json, os, re, subprocess, sys, time, urllib.request, uuid
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.realpath(__file__)); R = os.path.realpath(os.path.join(HERE, "..", "..")); H = f"{R}/docs/handoff"; OUT = f"{H}/main-pictures"; WORK = os.path.expanduser("~/mp")
def mod(n): s = importlib.util.spec_from_file_location(n, f"{HERE}/{n}.py"); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
G = mod("gallery"); RAW = G.ID; RESULTS = ("pass", "alt", "fix", "cannot"); STORES = ("om", "ae", "eg", "iq", "sa")
BREAKS = ("text", "price", "badge", "watermark", "health", "collage", "cut_off", "unclear", "not_included", "wrong_product", "wrong_colour", "background", "blurred", "small", "brand", "wrong_count", "revealing")
HIDE = {"text", "price", "badge", "watermark", "health", "wrong_product", "wrong_colour", "brand", "wrong_count"}   # only these may lead to a proposal to hide
_c = {}
def once(k, f):
    if k not in _c: _c[k] = f()
    return _c[k]
def pic(): return once("pic", G.pic)
def items(f, tag): m = re.search(r"\('(\w\w)', \$" + tag + r"\$(.*)\$" + tag + r"\$", open(f).read(), re.S); return m[1], json.loads(m[2])
def off_sale():
    out = set()
    for f in sorted(glob.glob(f"{R}/supabase/migrations/20261229*_sale.sql") + glob.glob(f"{R}/supabase/migrations/20261229100000_*.sql")):
        t = open(f).read()
        for s, ids in re.findall(r"\('(\w\w)', (?:array\[)?([\d, ]+)", t): out |= {(s, int(x)) for x in ids.split(",") if x.strip()}
    return out | {("sa", 21359)}
def make_state():
    rows = json.load(open(f"{WORK}/live.json")); off = off_sale(); st = {}
    for r in rows:
        if (r["s"], r["p"]) in off: continue
        st[f"{r['s']} {r['p']}"] = {"s": r["s"], "p": r["p"], "l": r["l"], "cat": r["cat"], "t": r["t"], "b": r["b"] or [], "sp": r["sp"] or [], "m": r["m"], "h": r["h"], "im": [x for x in r["im"] or [] if RAW.fullmatch(x)],
            "vi": list(dict.fromkeys((r["vi"] or []) + [x for x in r["im"] or [] if x.lower().endswith(".mp4")])), "bi": r["bi"] or [], "at": r["at"] or [], "n": r["n"], "ord": r["ord"], "was": "live", "extra": []}
    for d in ("corrections", "corrections-2"):
        for f in sorted(glob.glob(f"{H}/{d}/[2-6]-*.sql")):
            s, its = items(f, "c")
            for i in its:
                e = st.get(f"{s} {i['product_id']}")
                if not e: continue
                assert e["h"] == i["was_page"] and e["m"][0]["id"] == i["was_main"], (s, i["product_id"], "changed since the correction list was made")
                c = i.get("content") or {}; e["was"] = d; e["t"] = c.get("title", e["t"]); e["b"] = c.get("in_box", e["b"]); e["sp"] = c.get("specs", e["sp"])
                if c: e["h"] = None
                if i.get("pictures"): e["m"] = i["pictures"]
                elif i.get("alt"): e["m"] = [{**e["m"][0], "alt": i["alt"]}] + e["m"][1:]
    for f in sorted(glob.glob(f"{H}/pictures-gallery/[a-z][a-z]*.sql")):
        s, its = items(f, "g")
        for i in its:
            e = st.get(f"{s} {i['product_id']}")
            if e and [m["id"] for m in e["m"]] == [i["main"]]: e["extra"] = i["add"]
    json.dump(st, open(f"{WORK}/state.json", "w"), ensure_ascii=False); print(len(st), "products", dict(collections.Counter(e["s"] for e in st.values())), dict(collections.Counter(e["was"] for e in st.values())), "with extras waiting:", sum(bool(e["extra"]) for e in st.values()))
def state(): return once("state", lambda: json.load(open(f"{WORK}/state.json")))
def recipes():
    """Every cleaned picture that exists: how it was made. The pictures themselves are never read from our own storage."""
    def f():
        d = {}
        for x in glob.glob(f"{H}/pictures-gallery/uploads/*.json") + glob.glob(f"{H}/session-22/pictures/*.json"):
            for e in json.load(open(x)): d[e["id"]] = {"parts": e["parts"]}
        for x in glob.glob(f"{R}/supabase/migrations/*.sql"):
            t = open(x).read()
            if "studio_pictures" in t:
                for m in re.finditer(r"'(studio-[0-9a-f-]{36}\.jpg)',\s*'([^']+)',\s*'(main|all)'", t): d.setdefault(m[1], {"old": [m[2], m[3]]})
        return d
    return once("rec", f)
def src(i):
    """Taager's photo an id was made from (the first one of a set)."""
    if not i.startswith("studio-"): return i
    r = recipes().get(i) or {}; return r["old"][0] if "old" in r else r["parts"][0]["photo"] if r else i
def image(i):
    f = f"{WORK}/img/{i}.jpg"
    if not os.path.exists(f):
        st = pic().st; os.makedirs(f"{WORK}/img", exist_ok=True)
        if i.startswith("studio-"):
            r = recipes()[i]
            if "parts" in r: im = pic().make(r)[0]
            else: rgb, a = st.cut(r["old"][0]); a = st.clean(a); a = st.largest(a) if r["old"][1] == "main" else a; im = st.compose(rgb, a, st.measure(a))
        else:
            im = st.photo(i)
            if im.mode == "RGBA": w = Image.new("RGB", im.size, "white"); w.paste(im, (0, 0), im); im = w
        im = im.convert("RGB"); im.save(f + ".tmp", "JPEG", quality=92); os.replace(f + ".tmp", f)
    return Image.open(f).convert("RGB")
def safe(i):
    try: return image(i)
    except Exception: return None
def grid(tiles, f, S, c):
    st = pic().st; c = min(c, len(tiles)); im = Image.new("RGB", (c * (S + 6), -(-len(tiles) // c) * (S + 24)), "white"); d = ImageDraw.Draw(im)
    for k, (l, x) in enumerate(tiles):
        X, Y = k % c * (S + 6), k // c * (S + 24); d.rectangle([X, Y, X + S, Y + 19], fill="black"); d.text((X + 5, Y + 4), l + ("" if x is not None else "  UNREADABLE"), fill="white")
        if x is not None: im.paste(st.fit(x, S), (X, Y + 21)); d.rectangle([X, Y + 20, X + S, Y + 21 + S], outline=(170, 170, 170))
    os.makedirs(os.path.dirname(f), exist_ok=True); im.save(f, quality=88); return f
def prepared():
    """The products waiting to be published, in the same shape; their Taager photos in ~/mp/prep-photos.json when they were read."""
    def f():
        hold = json.load(open(f"{H}/session-22/hold.json")); ph = json.load(open(f"{WORK}/prep-photos.json")) if os.path.exists(f"{WORK}/prep-photos.json") else {}; d = {}; w = mod("wave")
        for x in sorted(glob.glob(f"{H}/session-22/[a-z][a-z]-[0-9]*.json")):
            s = os.path.basename(x)[:2]
            for r in json.load(open(x)):
                if r["decision"] != "in" or str(r["id"]) in hold.get(s, {}): continue
                p = r["page"]; k = f"{s} {r['id']}"; own = [q["photo"] for q in r["picture"]["parts"]]; z = ph.get(k) or {}
                recipes().setdefault(w.pid(s, r), {"parts": r["picture"]["parts"]})
                d[k] = {"s": s, "p": r["id"], "file": os.path.basename(x), "cat": p["category"], "t": p["title"], "b": p["in_box"], "sp": p["specs"], "m": [{"id": w.pid(s, r), "alt": r["picture"]["alt"]}] + [{"id": g, "alt": ""} for g in dict.fromkeys(r.get("gallery") or [])],
                        "im": list(dict.fromkeys([q for q in own + (r.get("gallery") or []) if RAW.fullmatch(q)] + [q for q in z.get("im") or [] if RAW.fullmatch(q)])), "vi": list(dict.fromkeys([q.split("#")[0] for q in own if "#f" in q] + (z.get("vi") or []))), "bi": p.get("set_pieces") or [], "at": [], "n": "", "ord": True, "was": "prepared", "extra": [], "nf": bool(r.get("not_featured"))}
        return d
    return once("prep", f)
def same():
    """photo id -> the first photo that looks the same (prints of Taager's photos, ~/mp/prints.json): every store has its own copy of a photo under another id."""
    def f():
        P = {k: v for k, v in json.load(open(f"{WORK}/prints.json")).items() if v[1]}; ids = sorted(P); A = np.array([np.frombuffer(bytes.fromhex(P[i][1]), np.uint64) for i in ids]); up = {}
        for k, i in enumerate(ids):
            if i in up: continue
            up[i] = i
            for j in np.flatnonzero(np.bitwise_count(A[k + 1:] ^ A[k]).sum(1) <= 10): up.setdefault(ids[k + 1 + j], i)
        return up
    g = f"{WORK}/same.json"
    if "same" not in _c and os.path.exists(g) and os.path.getmtime(g) > os.path.getmtime(f"{WORK}/prints.json"): _c["same"] = json.load(open(g))
    if "same" not in _c: _c["same"] = f(); json.dump(_c["same"], open(g, "w"))
    return _c["same"]
def like(i): return same().get(i, i)
def product(k, nn): return (prepared() if str(nn).startswith("p") else state())[k]
def order(nn): return once("o" + str(nn)[0], lambda: json.load(open(f"{OUT}/order-prepared.json" if str(nn).startswith("p") else f"{OUT}/order.json")))
def batch(nn): b = order(nn)[int(str(nn).lstrip("p")) - 1]; return [product(k, nn) for k in b]
def path(nn): return f"{OUT}/" + (f"p{int(nn[1:]):02d}" if str(nn).startswith("p") else f"m{int(nn):02d}") + ".json"
def saved(nn): return json.load(open(path(nn))) if os.path.exists(path(nn)) else []
def every(kind="m"): return [e for f in sorted(glob.glob(f"{OUT}/{kind}[0-9][0-9].json")) for e in json.load(open(f))]
def twins():
    """The same product elsewhere: photos shared with another live or prepared product."""
    def f():
        by = collections.defaultdict(list)
        for d in (state(), prepared()):
            for k, e in d.items():
                for x in {like(x) for x in e["im"]}: by[x].append((k, "prepared" if d is not state() else "live"))
        return by
    return once("tw", f)
def name(e): return " ".join(sorted(re.findall(r"\w+", (e["n"] or "").lower())))
def names():
    def f():
        by = collections.defaultdict(list)
        for k, e in state().items(): by[name(e)].append((k, "live"))
        return by
    return once("nm", f)
def answers(): return once("ans", lambda: {(f"{e['store']} {e['id']}", kind): e for kind, c in (("live", "m"), ("prepared", "p")) for e in every(c)})
def alike(r):
    kind = "prepared" if r["was"] == "prepared" else "live"; me = f"{r['s']} {r['p']}"; n = collections.Counter(q for x in {like(x) for x in r["im"]} for q in twins().get(x, []) if q != (me, kind)); return list(dict.fromkeys([k for k, v in n.most_common(12) if v >= max(1, len(r["im"]) // 2) or v >= 3] + [q for q in (names().get(name(r), []) if name(r) else []) if q != (me, kind)]))
def photos(r):
    """Numbered: this product's own photos, then those of the same product in other stores."""
    o = list(r["im"]); 
    for k, kind in alike(r):
        e = (state() if kind == "live" else prepared())[k]
        if bool(e["bi"]) == bool(r["bi"]): seen = {like(x) for x in o}; o += [x for x in e["im"] if like(x) not in seen]
    return list(dict.fromkeys(o))[:30]
def recipe(r, m):
    """The parts of a picture, or None when Taager's own photo is used as it is."""
    ph = photos(r); ID = lambda q: q["photo"] if q.get("photo") else r["m"][0]["id"] if q["i"] == 0 else ph[int(q["i"]) - 1]
    out = []
    for q in m.get("parts") or [m]:
        i = ID(q); p = {"photo": i, **{k: q[k] for k in ("crop", "cut", "erase", "n") if q.get(k)}}; p.setdefault("cut", "none"); out.append(p)
        if i.startswith("studio-"): raise ValueError("a cleaned picture cannot be cut again: take Taager's photo")
    p = out[0]
    if len(out) == 1 and set(p) == {"photo", "cut"} and p["cut"] == "none" and RAW.fullmatch(p["photo"]) and p["photo"] in r["im"] and max(pic().st.photo(p["photo"]).size) >= 500: return None, p["photo"]
    if len(out) == 1 and set(p) == {"photo", "cut"} and p["cut"] == "none": p["crop"] = [0, 0, 1, 1]   # a small photo, a video frame or a photo of the other store becomes our own picture
    return out, None
def main_id(e):
    m = e["new"]; return m["photo"] if m.get("photo") else "studio-" + str(uuid.uuid5(uuid.NAMESPACE_URL, f"yawmiyati/{e['store']}/{e['id']}/" + ("gallery/" if len(m["parts"]) == 1 else "main/") + json.dumps(m["parts"], sort_keys=True))) + ".jpg"
def gallery(e, r):
    """The whole new gallery: the new main picture first, then what the product shows and the extra pictures waiting for it, nothing twice."""
    new = main_id(e); recipes().setdefault(new, {"parts": e["new"].get("parts") or [{"photo": new}]}); out = [{"id": new, "alt": e["alt"]}]; s0 = {p["photo"] for p in (e["new"].get("parts") or [{"photo": new}])} if len(e["new"].get("parts") or [1]) == 1 else set()
    for k, x in enumerate((r["m"] if e.get("keep_old") else r["m"][1:]) + r["extra"]):
        if x["id"] in {q["id"] for q in out} or src(x["id"]) in s0 or x["id"] in (e.get("dropped") or []): continue
        out.append({"id": x["id"], "alt": x.get("alt") or e["alt"]})
    return out[:12]
def server(parts, out):
    q = urllib.request.Request("http://127.0.0.1:8765", json.dumps({"pic": {"parts": parts}, "out": out}).encode(), {"content-type": "application/json"}); return json.loads(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(q, timeout=240).read())
def shown_after(e, r): return e["alt"] if e.get("alt") else r["m"][0].get("alt") or ""
def check(nn, quiet=False):
    got = {f"{e['store']} {e['id']}": e for e in saved(nn)}; bad = []; alts = []
    for r in batch(nn):
        w = f"{r['s']} {r['p']}"; e = got.get(w)
        if not e: bad.append(w + ": MISSING"); continue
        if e["result"] not in RESULTS: bad.append(w + ": result is one of " + ", ".join(RESULTS))
        if e["result"] != "pass" and len(e.get("why") or "") < 12: bad.append(w + ": why is missing")
        if e["result"] in ("fix", "cannot") and not e.get("breaks"): bad.append(w + ": breaks is missing")
        if set(e.get("breaks") or []) - set(BREAKS): bad.append(w + ": breaks are " + ", ".join(BREAKS))
        if e["result"] == "fix" and not e.get("new"): bad.append(w + ": no new picture")
        if e["result"] != "fix" and e.get("new"): bad.append(w + ": a new picture is given only with fix")
        if e["result"] in ("fix", "alt") and not e.get("alt"): bad.append(w + ": alt is missing")
        if e.get("new") and main_id(e) == r["m"][0]["id"]: bad.append(w + ": the new picture is today's picture")
        for p in (e.get("new") or {}).get("parts") or []:
            c = p.get("crop")
            if c and p.get("cut") == "none" and max((c[2] - c[0]), (c[3] - c[1])) * 600 < 290: bad.append(w + ": a crop too small to be sharp")
        a = shown_after(e, r); alts.append([w, a])
        if not 12 <= len(a) <= 110: bad.append(f"{w}: the description is {'missing' if not a else 'too short or too long'}: «{a}»")
        if e.get("alt") and a.strip() == r["t"].strip(): bad.append(w + ": the description is the title")
    p = subprocess.run(["bun", f"{HERE}/alt-check.ts"], input=json.dumps(alts), text=True, capture_output=True, cwd=R); bad += [x for x in p.stdout.split("\n") if x] + ([p.stderr[:300]] if p.returncode else [])
    if not quiet: print("\n".join(bad) or f"batch {nn}: all good, {len(got)} products, " + str(dict(collections.Counter(e["result"] for e in got.values()))))
    return bad
ADS = {"iq": [16701, 22442, 13631, 18243, 13509, 17622, 20664, 19012, 11963, 23050], "sa": [16772, 4989, 21983, 20023, 18150, 22517, 4319, 19466, 19705, 21799, 21178, 22187], "eg": [19927, 19847, 23070, 16418, 17016, 12158, 13672, 21804, 22286, 15211]}   # ADS-PLAN-2026-12-26.md, section 3
def make_order(d, size, f):
    """Groups of the same product (same main photo, or half their photos in common) stay together: ad candidates first, then what can be ordered today, then the rest."""
    up = {k: k for k in d}
    def top(k):
        while up[k] != k: up[k] = up[up[k]]; k = up[k]
        return k
    by = collections.defaultdict(list)
    for k, e in d.items():
        for x in {like(x) for x in e["im"] + [src(e["m"][0]["id"])]}: by[x].append(k)
    n = collections.Counter(); one = {k: like(src(e["m"][0]["id"])) for k, e in d.items()}
    for x, ks in by.items():
        if len(ks) > 12: continue
        for i, p in enumerate(ks):
            for q in ks[i + 1:]: n[(p, q)] += 1
    for (p, q), v in n.items():
        if bool(d[p]["bi"]) == bool(d[q]["bi"]) and (one[p] == one[q] or v >= max(len(d[p]["im"]), len(d[q]["im"])) / 2): up[top(p)] = top(q)
    nm = {}
    for k, e in d.items():   # the same Taager name in another store, too
        w = name(e)
        if w and nm.setdefault((w, bool(e["bi"])), k) != k: up[top(k)] = top(nm[(w, bool(e["bi"]))])
    g = collections.defaultdict(list)
    for k in d: g[top(k)].append(k)
    rank = lambda k: 0 if d[k]["p"] in ADS.get(d[k]["s"], ()) else 1 if d[k]["ord"] and not d[k].get("nf") else 2
    gs = sorted(g.values(), key=lambda ks: (min(map(rank, ks)), d[ks[0]]["cat"] or "", STORES.index(d[ks[0]]["s"]), ks[0])); out = [[]]
    for ks in gs:
        if len(out[-1]) + len(ks) > size and len(out[-1]) >= size - 6: out.append([])
        for k in ks:
            if len(out[-1]) >= size + 6: out.append([])
            out[-1].append(k)
    json.dump(out, open(f"{OUT}/{f}", "w"), indent=0); print(f, len(out), "batches", [len(b) for b in out], "groups of several:", sum(len(k) > 1 for k in g.values()))
def dump(x, f): open(f, "w").write("[\n" + ",\n".join(json.dumps(e, ensure_ascii=False) for e in x) + "\n]\n")
def one_picture(e):
    w = mod("wave"); d = os.path.expanduser("~/.cache/yawmiyati-final/main-pictures"); os.makedirs(d, exist_ok=True); im = w.write(e, d); return {**e, "size": list(im.size), "print": w.grey(im).tobytes().hex()}
def manifest(name, kind):
    """The new pictures of the live products (m) or of the prepared ones (p, after apply) that no upload list holds yet."""
    f = f"{H}/pictures-gallery/uploads/{name}.json" if kind == "m" else f"{H}/session-22/pictures/{name}.json"; have = set(); w = mod("wave")
    for x in glob.glob(f"{H}/pictures-gallery/uploads/*.json") + glob.glob(f"{H}/session-22/pictures/*.json"): have |= {e["id"] for e in json.load(open(x))} if x != f else set()
    want = [{"id": main_id(e), "product_id": e["id"], "parts": e["new"]["parts"]} for e in every("m") if (e.get("new") or {}).get("parts")] if kind == "m" else \
        [{"id": w.pid(e["store"], r), "product_id": e["id"], "parts": r["picture"]["parts"]} for e in every("p") if e["result"] == "fix" for r in [ready(e)] if not w.plain(r)]
    old = {e["id"]: e for e in json.load(open(f))} if os.path.exists(f) else {}; want = [e for e in {e["id"]: e for e in want}.values() if e["id"] not in have]
    save = lambda: json.dump([old[e["id"]] for e in want if e["id"] in old], open(f, "w"), separators=(",", ":")); todo = [e for e in want if e["id"] not in old]; end = time.time() + 540
    # one after the other: two cut-out models at once can use up the memory. Stops after nine minutes and goes on from there at the next call.
    for n, e in enumerate(todo, 1):
        old[e["id"]] = one_picture(e)
        if n % 20 == 0: save()
        if time.time() > end: break
    save(); print(len([e for e in want if e["id"] in old]), "of", len(want), "pictures in", f)
_rec = {}
def ready(e):
    p = prepared()[f"{e['store']} {e['id']}"]; f = f"{H}/session-22/{p['file']}"
    if f not in _rec: _rec[f] = json.load(open(f))
    return next(r for r in _rec[f] if r["id"] == e["id"] and r["decision"] == "in")
def apply():
    """The answers for the prepared products go into their session-22 files (they are published from there)."""
    n = collections.Counter()
    for e in every("p"):
        if e["result"] == "pass": continue
        r = ready(e); q = r["picture"]
        if e.get("new"):
            new = e["new"].get("parts") or [{"photo": e["new"]["photo"], "cut": "none"}]
            if q["parts"] != new:
                old = q["parts"]; g = list(r.get("gallery") or [])
                if e.get("keep_old") and len(old) == 1 and old[0].get("cut") == "none" and not old[0].get("crop") and not old[0].get("erase"): g = [old[0]["photo"]] + g
                mine = {p["photo"] for p in new} if len(new) == 1 else set(); r["gallery"] = [x for x in dict.fromkeys(g) if x not in mine and x not in (e.get("dropped") or [])]; q["parts"] = new; n["new"] += 1
        if e.get("alt") and q["alt"] != e["alt"]: q["alt"] = e["alt"]; n["alt"] += 1
        if (e["result"] == "cannot" or e.get("weak")) and "weak_main_picture" not in (r.get("why") or []): r["not_featured"] = True; r["why"] = (r.get("why") or []) + ["weak_main_picture"]; n["last"] += 1
    for f, x in _rec.items(): keep = open(f).read(); json.dump(x, open(f, "w"), ensure_ascii=False, indent=1 if keep.startswith("[\n ") else None, separators=None if keep.startswith("[\n ") or '", "' in keep[:3000] else (",", ":"))
    print(dict(n), len(_rec), "files")
def wanted(e, r):
    """One item of the prepared step, or None when nothing changes."""
    if e["result"] == "pass": return None
    i = {"listing_id": r["l"], "product_id": r["p"], "was_title": r["t"], "was_pictures": [m["id"] for m in r["m"]]}
    if r["h"]: i["was_page"] = r["h"]
    if e.get("new"): i["pictures"] = gallery(e, r)
    elif e.get("alt") and e["alt"] != r["m"][0].get("alt"): i["alt"] = e["alt"]
    if e["result"] == "cannot" or e.get("weak"): i["last"] = True
    return i if set(i) & {"pictures", "alt", "last"} else None
def sql():
    st = state(); by = collections.defaultdict(list)
    for e in every("m"):
        i = wanted(e, st[f"{e['store']} {e['id']}"])
        if i: by[e["store"]].append(i)
    for x in glob.glob(f"{OUT}/[2-6]-*.sql"): os.remove(x)
    for k, s in enumerate(("om", "ae", "iq", "eg", "sa"), 2):
        its = by[s]; size = 170; parts = [its[j:j + size] for j in range(0, len(its), size)] or [[]]
        for j, p in enumerate(parts, 1):
            body = json.dumps(p, ensure_ascii=False); assert "$m$" not in body
            f = f"{k}-{s}" + (f"-{j}" if len(parts) > 1 else "") + ".sql"
            open(f"{OUT}/{f}", "w").write(f"-- Main pictures, {s}, {len(p)} products (prepared 27 Dec 2026, docs/handoff/MAIN-PICTURES-2026-12-27.md). After both correction lists of this store and\n-- before its extra pictures. Not a migration yet. Pictures and their descriptions only.\nselect public.brain_set_main_pictures('{s}', $m${body}$m$::jsonb);\n")
            print(f, len(p), dict(collections.Counter(q for i in p for q in ("pictures", "alt", "last") if q in i)))
def main():
    c, *a = sys.argv[1:]; txt = lambda t, k: re.sub(r"\s+", " ", str(t or ""))[:k]
    if c == "state": make_state()
    elif c == "order": make_order(state(), 50, "order.json"); make_order(prepared(), 100, "order-prepared.json")
    elif c == "look":
        t = []; rows = batch(a[0])
        for n, r in enumerate(rows, 1):
            print(f"#{n} {r['s']} {r['p']} [{r['cat']}] {r['t']}\n   box: {txt(' + '.join(map(str, r['b'])), 200)}" + "".join(f" | {x['label']}: {txt(x['value'], 60)}" for x in r["sp"] if re.search("لون|عدد|قطع|مقاس|سعة|الموديل", str(x.get("label")))) + f"\n   description of the picture: {r['m'][0].get('alt') or '(none)'} | photos: {len(r['im'])}, videos: {len(r['vi'])}, other pictures: {len(r['m']) - 1 + len(r['extra'])}")
            z = [f"{k} {kind}: {q['result']}" + (f" -> {json.dumps(q.get('new'))} «{q.get('alt')}»" if q.get("new") else f" ({q.get('why')})" if q.get("why") else "") for k, kind in alike(r) for q in [answers().get((k, kind))] if q]
            if z: print("   SAME PRODUCT decided: " + " || ".join(z[:3]))
            t.append((f"#{n}  {r['s']} {r['p']}", safe(r["m"][0]["id"])))
        S, col, per = (380, 4, 12) if len(a) < 2 else (300, 5, 20)
        for k in range(0, len(t), per): print(grid(t[k:k + per], f"{WORK}/sheets/L{a[0]}-{k // per + 1}.jpg", S, col))
    elif c == "photos":
        b = batch(a[0])
        for n in a[1].split(","):
            r = b[int(n) - 1]; ph = photos(r); own = set(r["im"]); t = [(f"#{n} {r['s']} {r['p']}  TODAY", safe(r["m"][0]["id"]))]; g = {src(x["id"]) for x in r["m"][1:] + r["extra"]}
            t += [(f"#{n}  photo {k}" + (" (in the gallery)" if x in g else "") + ("" if x in own else " (other store)"), safe(x)) for k, x in enumerate(ph, 1)]
            for k in range(0, len(t), 9): print(grid(t[k:k + 9], f"{WORK}/sheets/P{a[0]}-{n}-{k // 9 + 1}.jpg", 500, 3))
            if r["vi"]: print(f"#{n} videos: {' '.join(r['vi'])}")
    elif c == "try":
        z = json.loads(a[1]); r = batch(a[0])[z["n"] - 1]; p, plain = recipe(r, z["main"]); f = f"{WORK}/sheets/T{a[0]}-{z['n']}.jpg"
        print("Taager's photo as it is" if plain else f"{json.dumps(server(p, f))}\n{f}")
    elif c == "add":
        b = batch(a[0]); x = json.loads(a[1]); s = {f"{e['store']} {e['id']}": e for e in saved(a[0])}
        for e in x if isinstance(x, list) else [x]:
            r = b[e["n"] - 1]; u = set(e) - {"n", "result", "why", "main", "alt", "breaks", "keep_old", "drop", "weak"}
            if u: print(f"#{e['n']} UNKNOWN KEYS", u)
            o = {"store": r["s"], "id": r["p"], "was": r["m"][0]["id"], "result": e["result"], "breaks": e.get("breaks"), "why": e.get("why"), "alt": e.get("alt"), "keep_old": e.get("keep_old"), "weak": e.get("weak")}
            if e.get("main"):
                try: p, plain = recipe(r, e["main"]); o["new"] = {"photo": plain} if plain else {"parts": p}
                except Exception as z: print(f"#{e['n']} NOT SAVED: {z}"); continue
            if e.get("drop"): o["dropped"] = [(r["m"][1:] + r["extra"])[int(k) - 1]["id"] for k in e["drop"]]
            s[f"{r['s']} {r['p']}"] = {k: v for k, v in o.items() if v not in (None, "", [], False)}
        o = [s[k] for k in (f"{r['s']} {r['p']}" for r in b) if k in s]; open(path(a[0]), "w").write("[\n" + ",\n".join(json.dumps(e, ensure_ascii=False) for e in o) + "\n]\n"); print(len(o), "of", len(b), "saved")
    elif c == "check": sys.exit(1 if check(a[0]) else 0)
    elif c == "review":
        t = []; got = {f"{e['store']} {e['id']}": e for e in saved(a[0])}
        for n, r in enumerate(batch(a[0]), 1):
            e = got.get(f"{r['s']} {r['p']}")
            if e and e.get("new"): i = main_id(e); recipes().setdefault(i, {"parts": e["new"].get("parts")}); t.append((f"#{n} {r['s']} {r['p']} NEW" + (" cleaned" if e["new"].get("parts") else ""), safe(i))); print(f"#{n} {r['s']} {r['p']} | {r['t'][:70]} | {e['alt']} | {e.get('why')}")
        for k in range(0, len(t), 6): print(grid(t[k:k + 6], f"{WORK}/sheets/R{a[0]}-{k // 6 + 1}.jpg", 500, 3))
    elif c == "passed":   # n passed pictures of a batch, large, for the second look
        import random; ok = {f"{e['store']} {e['id']}" for e in saved(a[0]) if e["result"] in ("pass", "alt")}; rows = [(n, r) for n, r in enumerate(batch(a[0]), 1) if f"{r['s']} {r['p']}" in ok]; random.seed(int(a[0].lstrip("p")) * 7); rows = sorted(random.sample(rows, min(int(a[1]), len(rows))), key=lambda x: x[0]); al = {f"{e['store']} {e['id']}": e.get("alt") for e in saved(a[0])}
        for n, r in rows: print(f"#{n} {r['s']} {r['p']} | {r['t'][:80]} | {al[r['s'] + ' ' + str(r['p'])] or r['m'][0].get('alt')} | box: {txt(' + '.join(map(str, r['b'])), 120)}")
        print(grid([(f"#{n} {r['s']} {r['p']} PASSED", safe(r["m"][0]["id"])) for n, r in rows], f"{WORK}/sheets/K{a[0]}.jpg", 500, 3))
    elif c == "manifest": manifest(a[0], a[1] if len(a) > 1 else "m")
    elif c == "sql": sql()
    elif c == "apply": apply()
    elif c == "count":
        for kind, name in (("m", "live"), ("p", "waiting to be published")):
            n = collections.defaultdict(collections.Counter)
            for e in every(kind): n[e["store"]][e["result"]] += 1; n[e["store"]]["all"] += 1; n[e["store"]]["hide"] += bool(e["result"] == "cannot" and set(e["breaks"]) & HIDE)
            for s in STORES: print(name, s, dict(n[s]))
if __name__ == "__main__": main()
