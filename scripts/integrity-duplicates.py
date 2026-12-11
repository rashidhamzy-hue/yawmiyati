#!/usr/bin/env python3
"""Near-duplicate detector over a store's listings (session 13).

Input: the files of the "Integrity export" workflow (brain-session branch, integrity/<store>.json) and a folder of the
listings' photos (downloaded to /tmp, never committed). For every pair of listings that are not retired it combines:
  - the same Taager product id, or one Taager name;
  - a shared photo (same id) or a look-alike photo (64-bit perceptual hash, Hamming distance <= 6);
  - how many words the Arabic titles share (weak letters ignored), and the Taager (English or Arabic) names share;
  - the same section and a Taager minimum within 15%.
Output: candidate pairs, strongest first, as JSON, for a side-by-side look. A pair is a candidate when any strong
signal holds; the look decides. Usage: integrity-duplicates.py <integrity dir> <photo dir> <out.json> [store ...]
"""
import json, os, re, sys, itertools
from PIL import Image
import numpy as np

AR_STOP = set("من في على مع و أو إلى عن بـ لـ ال هذا هذه ذات ذو بدون قطعة قطع حجم لون ألوان متعدد متعددة جديد جديدة عالي عالية جودة للـ".split())
EN_STOP = set("the a an of for with and in to pcs pc piece pieces set new high quality size color colour multi".split())

def norm_ar(s):
    s = re.sub(r"[ً-ْـ]", "", s or "")
    s = re.sub("[إأآا]", "ا", s); s = s.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    return s.lower()

def tokens(s):
    out = set()
    for w in re.findall(r"[\w]+", norm_ar(s)):
        if w.isdigit() and len(w) < 2: continue
        for p in ("وال", "بال", "لل", "ال"):
            if w.startswith(p) and len(w) - len(p) >= 3: w = w[len(p):]; break
        if len(w) < 2 or w in AR_STOP or w in EN_STOP: continue
        # Weak letters out, so «فطور» and «إفطار», «قلاية» and «مقلاة» meet (the owner's breakfast-maker pair, 11 Dec 2026).
        k = re.sub("[اويه]", "", w) if re.search(r"[\u0600-\u06FF]", w) else w
        out.add(k if len(k) >= 2 else w)
    return out

def overlap(a, b):
    m = min(len(a), len(b))
    return len(a & b) / m if m >= 2 else 0.0

def phash(path):
    try:
        im = Image.open(path).convert("L").resize((32, 32), Image.LANCZOS)
    except Exception:
        return None
    a = np.asarray(im, dtype=np.float64)
    n = 32; k = np.arange(n)
    c = np.cos(np.pi * (2 * k[None, :] + 1) * k[:, None] / (2 * n))
    d = c @ a @ c.T
    low = d[:8, :8].flatten(); med = np.median(low[1:])
    bits = 0
    for v in low: bits = (bits << 1) | int(v > med)
    return bits

def ham(a, b): return bin(a ^ b).count("1")

def main():
    src, photos, out = sys.argv[1:4]; stores = sys.argv[4:] or ["sa", "ae", "om", "eg", "iq"]
    cache = {}
    def h(i):
        if i not in cache: cache[i] = phash(os.path.join(photos, i))
        return cache[i]
    result = {}
    for store in stores:
        L = [l for l in json.load(open(os.path.join(src, store + ".json")))["listings"] if l["paused"] != "retired"]
        for l in L:
            l["_t"] = tokens(l["title"]); l["_n"] = tokens(l["tname"]); l["tmin"] = float(l["tmin"]) if l["tmin"] not in (None, "") else None
            l["_h"] = [(m, h(m)) for m in (l["media"] or [])]
            l["_h"] = [(m, x) for m, x in l["_h"] if x is not None]
        pairs = []
        for a, b in itertools.combinations(L, 2):
            same_pid = a["pid"] is not None and a["pid"] == b["pid"]
            same_name = bool(a["tname"]) and norm_ar(a["tname"]).strip() == norm_ar(b["tname"]).strip()
            shared = len({m for m, _ in a["_h"]} & {m for m, _ in b["_h"]})
            near = 0; best = 64
            for _, x in a["_h"]:
                d = min((ham(x, y) for _, y in b["_h"]), default=64)
                best = min(best, d); near += d <= 6
            main_d = ham(a["_h"][0][1], b["_h"][0][1]) if a["_h"] and b["_h"] else 64
            t = overlap(a["_t"], b["_t"]); n = overlap(a["_n"], b["_n"])
            price = (a["tmin"] and b["tmin"] and abs(a["tmin"] - b["tmin"]) <= 0.15 * max(a["tmin"], b["tmin"])) or False
            cat = a["cat"] == b["cat"]
            score = 5 * same_pid + 4 * same_name + 3 * min(shared, 2) + 2 * min(near, 3) + 3 * (main_d <= 6) + 4 * t + 3 * n + 1 * price + 0.5 * cat
            strong = same_pid or same_name or shared or near or n >= 0.6 or (t >= 0.5 and cat) or (t >= 0.4 and price and cat) or t >= 0.7
            if strong:
                pairs.append({"a": a["id"], "b": b["id"], "score": round(score, 2), "same_pid": same_pid, "same_name": same_name,
                              "shared_photos": shared, "near_photos": near, "best_photo_distance": best, "main_distance": main_d,
                              "title_overlap": round(t, 2), "name_overlap": round(n, 2), "min_close": bool(price), "same_section": cat,
                              "shown": [a["shown"], b["shown"]], "colour_group": bool(a["colour_head"] or b["colour_head"])})
        pairs.sort(key=lambda p: -p["score"])
        result[store] = pairs
        print(store, len(L), "listings,", len(pairs), "candidate pairs", file=sys.stderr)
    json.dump(result, open(out, "w"), ensure_ascii=False)

if __name__ == "__main__":
    main()
