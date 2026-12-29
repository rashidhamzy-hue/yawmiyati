#!/usr/bin/env python3
"""One helper batch into the store's prepared list (session 22). Runs the checker and the price again, and draws a sheet of the made pictures to look at.
  collate.py <work> <store> <NN> [sheet]      work = the folder that holds wc/ and prep/ (never committed: supplier costs). "sheet" only redraws.
Writes <repo>/docs/handoff/session-22/<store>-<NN>.json: decisions, pages, picture recipes and selling prices. No cost, no profit, no photo."""
import json, os, re, subprocess, sys
from PIL import Image, ImageDraw
W, m, n = sys.argv[1:4]; R = os.path.realpath(os.path.join(os.path.dirname(__file__), "..", "..")); P = f"{W}/prep/{m}"
res, dos = f"{P}/b{n}.results.json", f"{P}/b{n}.dossier.json"
rows = json.load(open(res)); D = {d["id"]: d for d in json.load(open(dos))}; ins = [r for r in rows if r["decision"] == "in"]
S = 300; made = [(r, f"{P}/w{n}/final-{r['id']}.jpg") for r in ins]   # always drawn from the saved recipe, never a helper's earlier try
for r, p in made:
    q = subprocess.run(["python3", f"{R}/scripts/prep/pic.py", "make", p, json.dumps(r["picture"])], capture_output=True, text=True)
    if q.returncode or '"error"' in q.stdout: print("PICTURE", r["id"], (q.stdout + q.stderr)[-200:])
sh = Image.new("RGB", (5 * (S + 6), -(-len(made) // 5) * (S + 22) or 1), "white"); d = ImageDraw.Draw(sh)
for i, (r, p) in enumerate(made):
    x, y = i % 5 * (S + 6), i // 5 * (S + 22)
    if os.path.exists(p):
        im = Image.open(p); h = im.height; im = im.crop((im.width - h, 0, im.width, h)); sh.paste(im.resize((S, S)), (x, y))
    d.text((x + 4, y + S + 4), f"{r['id']} {(D[r['id']]['name_en'] or '')[:34].encode('ascii', 'ignore').decode()}" , fill="black")
sh.save(f"{P}/sheet-{n}.jpg", quality=82)
if len(sys.argv) > 4: sys.exit()
c = subprocess.run(["bun", "scripts/prep/prep.ts", "check", res, dos, m], cwd=R, capture_output=True, text=True)
bad = [l for l in c.stdout.splitlines() if re.match(r"FIX|MISSING|\?\?", l)]
print("checker:", "clean" if c.returncode == 0 else bad)
pr = {}
if ins:
    o = subprocess.run(["bun", "scripts/prep/prep.ts", "price", f"{W}/wc", m, ",".join(str(r["id"]) for r in ins)], cwd=R, capture_output=True, text=True, check=True).stdout
    pr = {j["id"]: j for j in map(json.loads, o.splitlines())}
seen = {}
os.makedirs(f"{R}/docs/handoff/session-22", exist_ok=True)
for f in sorted(os.listdir(f"{R}/docs/handoff/session-22")):
    if re.fullmatch(m + r"-\d+\.json", f) and f != f"{m}-{n}.json":
        for r in json.load(open(f"{R}/docs/handoff/session-22/{f}")):
            if r["decision"] == "in" and len(r["picture"]["parts"]) == 1: seen[r["picture"]["parts"][0]["photo"]] = (f, r["id"])
for l in json.load(open(f"{W}/wc/lst.json")):
    if l[0] == m and not l[7] and l[10]: seen[l[10]["id"]] = ("on store", l[1])
out = []
for r in rows:
    p = pr.get(r["id"]); r = dict(r)
    if p and p.get("out"): r = {"id": r["id"], "decision": "out", "code": p["out"], "reason": f"Even Taager's maximum price cannot earn the profit floor." if "max" in p else "So cheap that the lowest price that earns the profit floor carries a margin over the 70% limit.", "page": r["page"], "picture": r["picture"], "gallery": r.get("gallery")}
    elif p: r.update({k: p[k] for k in ("price_minor", "not_featured", "why", "singles_only") if k in p})
    if r["decision"] == "in" and r.pop("off_shelves", None):  # set by hand in the results: a product that may be sold but not shown on shelves
        r["not_featured"] = True; r["why"] = [*(r.get("why") or []), "off_shelves"]
    if r["decision"] == "in" and r["picture"].get("step") == 4:  # the best honest photo (picture-steps.ts): sold, never featured
        r["not_featured"] = True; r["why"] = [w for w in r.get("why") or [] if w != "weak_main_picture"] + ["weak_main_picture"]
    if r["decision"] == "in":
        q = r["picture"]["parts"]
        if len(q) == 1 and q[0].get("n", 1) == 1 and q[0]["photo"] in seen: print("SAME PHOTO as", seen[q[0]["photo"]], r["id"])
    out.append(r)
sys.path.insert(0, f"{R}/scripts/prep"); from scrub import clean
out = [clean(r) for r in out]  # the repository is public: no Taager figure leaves the working copy
json.dump(out, open(f"{R}/docs/handoff/session-22/{m}-{n}.json", "w"), ensure_ascii=False, separators=(",", ":"))
for r in out:
    if r["decision"] == "in" and re.search(r"التوصيل[^\n]{0,40}غير متوفر", json.dumps(D[r["id"]], ensure_ascii=False)) and "أربيل" not in json.dumps(r["page"]["faq"], ensure_ascii=False): print("DELIVERY LIMIT not on the page", r["id"])
key = lambda c: tuple(sorted((i["sku"], i.get("quantity") or 1) for i in c.get("items") or []))
cat = {c["id"]: c for c in json.load(open(f"{W}/wc/cat.json"))[m]}; sets = {}
for l in json.load(open(f"{W}/wc/lst.json")):
    if l[0] == m and not l[7] and l[1] in cat and key(cat[l[1]]): sets[key(cat[l[1]])] = ("on store", l[1])
for f in sorted(os.listdir(f"{R}/docs/handoff/session-22")):
    if re.fullmatch(m + r"-\d+\.json", f) and f != f"{m}-{n}.json":
        for r in json.load(open(f"{R}/docs/handoff/session-22/{f}")):
            if r["decision"] == "in" and key(cat[r["id"]]): sets.setdefault(key(cat[r["id"]]), (f, r["id"]))
for r in out:
    if r["decision"] == "in" and key(cat[r["id"]]):
        if key(cat[r["id"]]) in sets: print("SAME CONTENTS as", sets[key(cat[r["id"]])], r["id"])
        sets.setdefault(key(cat[r["id"]]), ("this batch", r["id"]))
from collections import Counter
print(m, n, "in", sum(r["decision"] == "in" for r in out), "not featured", sum(bool(r.get("not_featured")) for r in out), "out", dict(Counter(r["code"] for r in out if r["decision"] == "out")))
for r in out: print(r["id"], r["decision"], (r["page"]["title"] if r["decision"] == "in" else r["code"] + ": " + r["reason"])[:110], "" if r["decision"] == "out" else f"| {pr[r['id']]['price']} | {pr[r['id']]['margin_pct']}% | +{pr[r['id']]['over_minimum_pct']}%", ",".join(r.get("why") or []), r.get("section_wanted") or r.get("page", {}).get("category", ""))
