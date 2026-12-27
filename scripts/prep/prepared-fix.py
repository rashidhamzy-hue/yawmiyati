#!/usr/bin/env python3
"""The same mistakes in products prepared but not yet published (docs/handoff/session-22), 27 Dec 2026. Edits those files in place; no database.
  prepared-fix.py info <list> <n>[,<n>...]   page, picture, facts, why it is on the list, and what was corrected on the live product with the same photos
  prepared-fix.py sheet <list> <n>[,<n>...]  the chosen picture as it will be shown, its extra photos and the photos of the live product
  prepared-fix.py add <list> '<json>'        {"n", "why", "sub", "set", "photo_facts", "main": {"i"|"photo", "alt", "crop", "cut", "erase"}, "gallery": [ids or i], "out": code, "reason"}
  prepared-fix.py check <list>               the page checker on every changed product, and which numbers have no answer yet
The list is docs/handoff/corrections/prepared-<list>.json: [{store, id, file, reasons, like, answer}]."""
import copy, importlib.util, json, os, subprocess, sys
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.realpath(__file__)); s = importlib.util.spec_from_file_location("corrections", f"{HERE}/corrections.py"); C = importlib.util.module_from_spec(s); s.loader.exec_module(C)
R, OUT, WORK = C.R, C.OUT, C.WORK; CODES = ("medicine", "weapon", "character", "brand_copy", "duplicate", "picture", "unknown_contents", "licence", "component_out")
def lst(k): return json.load(open(f"{OUT}/prepared-{k}.json"))
def keep(k, d): open(f"{OUT}/prepared-{k}.json", "w").write("[\n" + ",\n".join(json.dumps(e, ensure_ascii=False) for e in d) + "\n]\n")
def rows(f): return json.load(open(f"{R}/docs/handoff/session-22/{f}"))
def row(e): return next(r for r in rows(e["file"]) if r["id"] == e["id"])
def photos(e, r):
    """Numbered: the photos of the prepared product first, then those of the live product that shares a photo with it."""
    o = [p["photo"] for p in r["picture"]["parts"]] + list(r.get("gallery") or [])
    for s_, i in e.get("like") or []: o += [x for x in C.live()[(s_, i)]["im"] or [] if not x.lower().endswith((".mp4", ".mov", ".webm"))]
    return list(dict.fromkeys(o))
def main():
    c, k, *a = sys.argv[1:]; d = lst(k); pick = [int(x) for x in a[0].split(",")] if c in ("info", "sheet") else []
    if c == "info":
        done = {(e["store"], e["id"]): e for e in C.every()}
        for n in pick:
            e = d[n - 1]; r = row(e); print(f"=== #{n} {e['store']} {e['id']} ({e['file']})\nWHY ON THE LIST: " + "; ".join(e["reasons"]) + "\nPAGE " + json.dumps({x: y for x, y in r["page"].items() if x not in ("image_alt", "upsell_angle", "unverified_or_removed_claims")}, ensure_ascii=False, indent=1) + f"\nPICTURE: {json.dumps(r['picture'], ensure_ascii=False)}\nphoto_facts: {r.get('photo_facts')}\nnote: {r.get('note')}")
            for s_, i in e.get("like") or []:
                x = done.get((s_, i)); l = C.live()[(s_, i)]
                print(f"SAME PHOTOS AS LIVE {s_} {i} ({l['ar']}): " + (f"{x['result']}: {x['why']}\n  changed there: {json.dumps(x.get('page') or {}, ensure_ascii=False)[:2500]}\n  facts: {x.get('photo_facts')}" if x else "not decided yet") + f"\n  Taager's specs there: {str(l['sp'])[:700]}")
            print()
    elif c == "sheet":
        pc = C.G.pic(); S = 600
        for n in pick:
            e = d[n - 1]; r = row(e); t = [("SHOWN (main picture)", pc.make({"parts": r["picture"]["parts"]})[0].convert("RGB"))]
            for j, p in enumerate(photos(e, r), 1):
                try: t.append((f"photo {j}" + (" (in the gallery)" if p in (r.get("gallery") or []) else ""), pc.make({"parts": [{"photo": p, "cut": "none"}]})[0].convert("RGB")))
                except Exception as x: print(n, p, "not readable:", str(x)[:80])
            for q in range(0, len(t), 6):
                g = t[q:q + 6]; im = Image.new("RGB", (3 * (S + 6), -(-len(g) // 3) * (S + 22)), "white"); dr = ImageDraw.Draw(im)
                for i, (l, x) in enumerate(g):
                    X, Y = i % 3 * (S + 6), i // 3 * (S + 22); im.paste(pc.st.fit(x, S), (X, Y + 18)); dr.rectangle([X, Y, X + S, Y + 16], fill="black"); dr.text((X + 5, Y + 2), f"#{n} {e['store']} {e['id']} {l}", fill="white")
                f = f"{WORK}/sheets/p{k}-{n}-{q // 6 + 1}.jpg"; im.save(f, quality=86); print(f)
    elif c == "add":
        x = json.loads(a[0])
        for z in x if isinstance(x, list) else [x]:
            e = d[z["n"] - 1]; f = f"{R}/docs/handoff/session-22/{e['file']}"; allr = json.load(open(f)); j = next(i for i, r in enumerate(allr) if r["id"] == e["id"]); r = allr[j]; w = f"#{z['n']}"
            if set(z) - {"n", "why", "sub", "set", "photo_facts", "main", "gallery", "out", "reason"}: print(w, "UNKNOWN KEYS", z.keys())
            if z.get("out"):
                assert z["out"] in CODES and z.get("reason"); allr[j] = {"id": r["id"], "decision": "out", "code": z["out"], "reason": z["reason"], "same_as": None}; e["answer"] = "out"
            else:
                p = copy.deepcopy(r["page"]); ph = photos(e, r); was = json.dumps(r, sort_keys=True)
                for q in C.put(p, z.get("sub") or []): print(w, "NOT FOUND on the page:", q)
                for kk, v in (z.get("set") or {}).items(): p[kk] = {**p[kk], **v} if kk == "seo" else v
                r["page"] = p
                if z.get("photo_facts"): r["photo_facts"] = list(dict.fromkeys((r.get("photo_facts") or []) + z["photo_facts"]))
                idof = lambda q: ph[int(q) - 1] if str(q).isdigit() else q
                if z.get("main"):
                    m = z["main"]   # one photo; "parts" for a set of several photos (each {"photo"|"i", crop, cut, erase, n}); or only a new "alt"
                    if m.get("parts"): r["picture"] = {**r["picture"], "parts": [{"photo": q.get("photo") or idof(q["i"]), **{y: v for y, v in q.items() if y not in ("photo", "i")}} for q in m["parts"]], "alt": m.get("alt") or r["picture"]["alt"]}
                    elif not (m.get("photo") or m.get("i")): r["picture"]["alt"] = m["alt"]
                    else: r["picture"] = {"parts": [{"photo": m.get("photo") or idof(m["i"]), **{q: m[q] for q in ("crop", "cut", "erase") if m.get(q)}}], "alt": m["alt"]}; r["picture"]["parts"][0].setdefault("cut", "none")
                if z.get("gallery") is not None: r["gallery"] = [idof(q) for q in z["gallery"]]
                e["answer"] = "changed" if json.dumps(r, sort_keys=True) != was or e.get("answer") == "changed" else "right as it is"
            e["why"] = z["why"] if z.get("why") else z.get("reason", ""); json.dump(allr, open(f, "w"), ensure_ascii=False, separators=(",", ":"))
        keep(k, d); print(sum(1 for e in d if e.get("answer")), "of", len(d), "answered")
    elif c == "check":
        pages = []; bad = [f"#{n} {e['store']} {e['id']}: no answer" for n, e in enumerate(d, 1) if not e.get("answer")]; alts = []
        for n, e in enumerate(d, 1):
            if e.get("answer") != "changed": continue
            old = next(r for r in json.loads(subprocess.run(["git", "show", f"origin/main:docs/handoff/session-22/{e['file']}"], cwd=R, capture_output=True, text=True, check=True).stdout) if r["id"] == e["id"]); r = row(e)
            src = json.dumps(old["page"], ensure_ascii=False) + " " + " ".join((r.get("photo_facts") or [])) + " " + " ".join(C.source(C.live()[(s_, i)], []) for s_, i in e.get("like") or [])
            w = f"#{n} {e['store']} {e['id']}"; pages.append({"who": w, "store": e["store"], "page": r["page"], "source": src, "set": [{"sku": q["sku"], "quantity": q["quantity"], "name": q["name"]} for q in r["page"].get("set_pieces") or []]}); alts.append([w, r["picture"]["alt"]])
        for script, data in (("alt-check", alts), ("corrections-check", pages)):
            q = subprocess.run(["bun", f"{HERE}/{script}.ts"], input=json.dumps(data), text=True, capture_output=True, cwd=R)
            if q.returncode: bad.append(f"{script} failed: " + q.stderr[:300])
            bad += [x for x in q.stdout.split("\n") if x]
        print("\n".join(bad) or f"list {k}: all good, {len(d)} products, {sum(e['answer'] == 'changed' for e in d)} changed, {sum(e['answer'] == 'out' for e in d)} out, {sum(e['answer'] == 'held' for e in d)} held"); sys.exit(bool(bad))
if __name__ == "__main__": main()
