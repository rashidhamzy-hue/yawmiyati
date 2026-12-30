#!/usr/bin/env python3
"""The four picture steps for new products, by itself (owner, 29 Dec 2026, docs/handoff/PICTURES-FOR-GOOD.md).
  picture-ladder.py run <dossier.json> <out dir> [n/m]   every product of `prep.ts dossier` (id, photos, videos): tries the steps in order, writes <out dir>/ladder.json
                                                         (n/m: only part n of m, into ladder-n.json) and one sheet per product: original left, proposal right
  picture-ladder.py selftest                             the choice on drawn cases; needs no model, no network
Steps: 1 a photo of Taager's own that passes the main-picture rule (scripts/picture-check.py), then a sharp frame of Taager's own video. 2 the same photos
cleaned: enlarged when only small, or cut out onto white when only text beside the product fails it, and measured again. 3 costs money: only noted
("background_only": the product is whole and nothing but its surroundings is in the way), never done. 4 the best honest photo: sold, never featured.
A proposal is not an approval. The machine cannot see a wrong product, a logo without text, a claim printed on the product or a missing piece: a session looks
at every sheet at full size beside the original, and compares it with the name, colour, pieces and size. No photo is ever drawn on, and none comes from another shop."""
import importlib.util, json, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
KEPT = 0.90   # a cut-out that keeps less than this share of the product's area has lost a part or a piece: not a step 2 picture

def load(name, path):
    s = importlib.util.spec_from_file_location(name, os.path.join(HERE, path)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m

def choose(photos, frames=(), clean=None):
    """photos, frames: [{"photo", "pass", "fail", "notes"}] in Taager's order, as picture-check's rule gives them.
    clean(photo) -> {"pass", "kept", "parts"} or None: the cut-out of a photo that failed only on added text, measured again."""
    parts = lambda q, **k: [{"photo": q["photo"], "cut": "none", **k}]
    seen = list(photos) + list(frames); tried = {"1": f"{len(photos)} photos and {len(frames)} video frames measured"}
    for q in seen:
        if q["pass"] and "upscale" not in q["notes"]: return {"step": 1, "parts": parts(q), "tried": tried}
    tried["1"] += ": none passes as it is"
    for q in seen:
        if q["pass"]: return {"step": 2, "how": "enlarged", "parts": parts(q), "tried": tried}
    n = 0
    for q in seen:
        if q["fail"] == ["added_text"] and clean:
            r = clean(q["photo"]); n += 1
            if r and r["pass"] and r["kept"] >= KEPT: return {"step": 2, "how": "cut out", "parts": r["parts"], "tried": tried}
    tried["2"] = f"{n} cut-outs made, none is whole and clean"
    # Whole in the frame, and only what lies around it is in the way: the one case an AI background could solve.
    bg = [q["photo"] for q in seen if q["fail"] == ["added_text"]]
    tried["3"] = "an AI background might solve it (costs money, not done)" if bg else "would have to change the product itself: not allowed"
    rank = {"added_text": 1, "collage": 2, "cut_off": 2}
    honest = [q for q in seen if q["fail"] and set(q["fail"]) <= set(rank)]
    if honest:
        q = min(honest, key=lambda q: sum(rank[f] for f in q["fail"]))   # equal ones stay in Taager's order
        return {"step": 4, "parts": parts(q), "background_only": bg, "tried": {**tried, "4": "weak: " + ", ".join(q["fail"])}}
    return {"step": None, "parts": None, "background_only": [], "tried": {**tried, "4": "no photo shows the product: look for a crop by hand before leaving it out"}}

def frame_ids(st, vid, count=6):
    """The sharpest frame in each of <count> stretches of the video."""
    import cv2
    total = st.frame_count(st.video(vid)); step = max(1, total // (count * 3)); picks = []
    for n in range(step // 2, total, step): picks.append((cv2.Laplacian(np.asarray(Image.open(st.frame_file(vid, n)).convert("L")), cv2.CV_64F).var(), n))
    size = max(1, len(picks) // count)
    return [f"{vid}#f{max(picks[i:i + size])[1]}" for i in range(0, len(picks), size)][:count]

def run(dossier, out, part="0/1"):
    pic, chk = load("pic", "pic.py"), load("check", "../picture-check.py"); st = pic.st; os.makedirs(out, exist_ok=True); k, m = map(int, part.split("/"))
    def measure(p):
        try: rgb, a = st.cut(p); return {"photo": p, **{x: y for x, y in chk.rule(np.asarray(rgb), st.clean(a)).items() if x in ("pass", "fail", "notes")}}
        except Exception as e: return {"photo": p, "pass": False, "fail": ["unreadable"], "notes": [], "error": str(e)[:120]}
    def clean(p):
        try:
            rgb, a = st.cut(p); a = st.clean(a); kept = float((st.largest(a) > 127).sum() / max(1, (a > 127).sum())); parts = [{"photo": p, "cut": "main"}]
            res = pic.make({"parts": parts})[0].convert("RGB"); white = np.asarray(res); alpha = np.where((white < 250).any(2), 255, 0).astype(np.uint8)
            return {"pass": chk.rule(white, st.clean(alpha))["pass"], "kept": kept, "parts": parts}
        except Exception: return None
    rows = []
    for d in json.load(open(dossier))[k::m]:
        photos, frames = [], []
        for p in dict.fromkeys(d.get("photos") or []):   # about 3 s a photo, so it stops at the first that passes as it is; without one, every photo is tried
            photos.append(measure(p))
            if photos[-1]["pass"] and "upscale" not in photos[-1]["notes"]: break
        if not any(q["pass"] for q in photos):
            for v in (d.get("videos") or [])[:2]:
                try: frames += [measure(f) for f in frame_ids(st, v)]
                except Exception as e: print(d["id"], "video not read:", str(e)[:100], file=sys.stderr)
        r = {"id": d["id"], **choose(photos, frames, clean), "measured": {q["photo"]: q["fail"] or q["notes"] for q in photos + frames}}
        if r["parts"]: pic.look({"parts": r["parts"]}, os.path.join(out, f"{d['id']}.jpg"))
        rows.append(r); print(json.dumps({x: r[x] for x in ("id", "step", "tried")}, ensure_ascii=False), flush=True)
    json.dump(rows, open(os.path.join(out, "ladder.json" if m == 1 else f"ladder-{k}.json"), "w"), ensure_ascii=False, indent=1)

def selftest():
    q = lambda p, *fail, notes=(): {"photo": p, "pass": not fail, "fail": list(fail), "notes": list(notes)}
    good = lambda p: {"pass": True, "kept": 1.0, "parts": [{"photo": p, "cut": "main"}]}; lost = lambda p: {**good(p), "kept": .6}
    cases = [("a later clean photo is found", [q("a", "added_text"), q("b")], [], good, 1, "b"), ("a video frame comes before any cleaning", [q("a", "added_text")], [q("v#f3")], good, 1, "v#f3"),
             ("a small sharp photo is enlarged", [q("a", "collage"), q("b", notes=["upscale"])], [], good, 2, "b"), ("text beside the product is cut away", [q("a", "added_text")], [], good, 2, "a"),
             ("a cut-out that lost a piece is refused", [q("a", "added_text")], [], lost, 4, "a"), ("a collage is never cut by itself", [q("a", "collage")], [], good, 4, "a"),
             ("the least decorated weak photo wins", [q("a", "cut_off", "added_text"), q("b", "added_text")], [], lost, 4, "b"), ("nothing shows the product", [q("a", "no_product"), q("b", "unreadable")], [], good, None, None), ("no photo at all", [], [], good, None, None)]
    bad = 0
    for name, ph, fr, cl, step, photo in cases:
        r = choose(ph, fr, cl); ok = r["step"] == step and (r["parts"][0]["photo"] if r["parts"] else None) == photo; bad += not ok; print("ok  " if ok else "FAIL", name)
    r = choose([q("a", "added_text")], [], lost); ok = r["background_only"] == ["a"] and set(r["tried"]) == {"1", "2", "3", "4"}; bad += not ok; print("ok  " if ok else "FAIL", "step 3 is only noted, and every step says what it gave")
    return not bad

if __name__ == "__main__":
    c, *a = sys.argv[1:] or [""]
    if c == "selftest": sys.exit(0 if selftest() else 1)
    if c == "run" and len(a) >= 2: run(*a)
    else: print(__doc__); sys.exit(2)
