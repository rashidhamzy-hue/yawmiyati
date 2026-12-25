#!/usr/bin/env python3
"""Products of one store that share a Taager photo: ready products against each other and against what is on sale.
  twins.py <work folder> <store>      photos come from Taager's own address (never Supabase) and only their prints are kept (~/.cache/yawmiyati-prints.json)
Sets are skipped (they use their pieces' photos). A pair is a question for a person, not a verdict."""
import io, json, glob, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from collections import defaultdict
import numpy as np
from PIL import Image
W, m = sys.argv[1:3]; R = os.path.dirname(os.path.abspath(__file__)) + "/../.."; C = os.path.expanduser("~/.cache/yawmiyati-prints.json")
cat = {c["id"]: c for c in json.load(open(f"{W}/wc/cat.json"))[m]}; pr = json.load(open(C)) if os.path.exists(C) else {}
ready = {r["id"] for f in glob.glob(f"{R}/docs/handoff/session-22/{m}-*.json") for r in json.load(open(f)) if r["decision"] == "in"}
sale = {l[1] for l in json.load(open(f"{W}/wc/lst.json")) if l[0] == m and not l[7]}
P = {i: [u for u in dict.fromkeys(cat[i].get("img") or []) if isinstance(u, str) and re.search(r"\.(jpe?g|png|webp)$", u, re.I)][:8] for i in ready | sale if i in cat and not cat[i].get("items")}
def one(u):
    try:
        im = Image.open(io.BytesIO(urllib.request.urlopen(u, timeout=15).read())); im.draft("L", (128, 128)); a = np.asarray(im.convert("L").resize((17, 16), Image.LANCZOS)).astype(int)
        return u, np.packbits(a[:, 1:] > a[:, :-1]).tobytes().hex() if a.std() > 12 else ""
    except Exception: return u, None
todo = [u for i in P for u in P[i] if u not in pr][:int(os.environ.get("MAX", 900))]
with ThreadPoolExecutor(24) as ex:
    for u, h in ex.map(one, todo): pr[u] = h
json.dump(pr, open(C, "w")); left = sum(u not in pr for i in P for u in P[i])
own = [(i, u) for i in P for u in P[i] if pr.get(u)]; H = np.array([list(bytes.fromhex(pr[u])) for _, u in own], np.uint8); pop = np.unpackbits(np.arange(256, dtype=np.uint8)[:, None], axis=1).sum(1)
pairs = defaultdict(int)
for k, (i, u) in enumerate(own):
    if i in ready:
        for j in np.flatnonzero(pop[H ^ H[k]].sum(1) <= 14):
            if own[j][0] != i: pairs[tuple(sorted((i, own[j][0])))] += 1
print(len(P), "products", len(own), "prints", left, "photos still to read", sum(pr.get(u, 0) is None for _, x in P.items() for u in x), "unreadable")
for (a, b), n in sorted(pairs.items(), key=lambda x: -x[1]): print(n, *[f"{i}{'*' if i in sale else ''} {(cat[i].get('ar') or '')[:45]}" for i in (a, b)], sep=" | ")
norm = lambda t: " ".join(w for w in re.sub(r"[^\w ]", " ", t or "").split() if w not in ("الحديثة", "الحديث", "الجديد", "الجديدة"))
names = defaultdict(list)
for i in P: names[norm(cat[i].get("ar"))].append(i)
for k, v in names.items():
    if len(v) > 1 and any(i in ready for i in v): print("SAME NAME", *[f"{i}{'*' if i in sale else ''}" for i in v], k, sep=" | ")
