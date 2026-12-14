#!/usr/bin/env python3
"""Colour twins: products that differ only by colour (session 16, 14 Dec 2026).

On 13 Dec the duplicate check missed a white mini robot vacuum that is the same robot as a black one already shown:
the titles named different uses and the main pictures were different files (one a studio cut-out), so neither the
title rule nor the "same first picture" rule of store_twin_candidates met them. This tool compares the SHAPE of the
products in their main pictures, blind to colour:

  silhouette  the product cut out locally (the picture studio's rembg model), cropped to its box, centred on a square,
              32 x 32; compared by overlap (intersection over union), also mirrored.
  structure   the grey-level gradient magnitude inside the product (edges, seams, buttons), 32 x 32, normalised; the
              magnitude is the same for a black and a white moulding, so colour does not count. Compared by correlation.

  scene       the whole photo's grey-level edge structure (for products that cannot be cut out of their scene).
A pair in one section whose silhouettes overlap >= SIL and whose structures correlate >= STR, or whose scenes
correlate >= SCENE, is a colour-twin candidate. The database side (migration 20261218100000) catches colour twins by title (colour words left out) and by
supplier line; this picture check is the session's: run `scan` after every wave and in the daily task's duplicate
check, look at each pair, then retire one or record "different" in store_duplicate_reviews.

  python3 scripts/colour-twins.py sig  <photo id>                      one signature as JSON
  python3 scripts/colour-twins.py pair <photo a> <photo b>             the two scores
  python3 scripts/colour-twins.py scan <listings.json> <out.json>      [{listing_id, section, photo, title}] ->
                                                                       signatures + candidate pairs
Photos are Taager photo ids (media.taager.com); for a studio picture pass its studio_pictures.source_photo.
"""
import json, os, sys
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
N = 32
SIL = 0.80
STR = 0.55
SCENE = 0.60   # 14 Dec: tablecloth light/dark grey 0.67, robot white/black 0.82; unrelated pairs tried 0.15-0.34

def _studio():
    import importlib.util
    spec = importlib.util.spec_from_file_location("studio", os.path.join(os.path.dirname(os.path.abspath(__file__)), "picture-studio.py"))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m

def signature_from(rgb, alpha):
    """rgb: PIL RGB image, alpha: uint8 mask of the product. Returns (mask NxN bool, structure NxN float 0..1)."""
    import cv2
    solid = alpha > 127
    ys, xs = np.nonzero(solid)
    if len(xs) == 0:
        return None
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    grey = cv2.cvtColor(np.asarray(rgb), cv2.COLOR_RGB2GRAY).astype(np.float32)
    # local contrast normalisation: a black moulding has faint edges, a white one bright edges; equalise inside the product
    gx = cv2.Sobel(grey, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(grey, cv2.CV_32F, 0, 1, ksize=3)
    mag = np.sqrt(gx * gx + gy * gy)
    inner = cv2.erode(solid.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0   # the outline itself is the silhouette's job
    mag = np.where(inner, mag, 0)
    side = max(x1 - x0, y1 - y0)
    def square(a):
        c = np.zeros((side, side), a.dtype)
        oy, ox = (side - (y1 - y0)) // 2, (side - (x1 - x0)) // 2
        c[oy:oy + y1 - y0, ox:ox + x1 - x0] = a[y0:y1, x0:x1]
        return c
    m = cv2.resize(square(solid.astype(np.float32)), (N, N), interpolation=cv2.INTER_AREA) > 0.5
    s = cv2.resize(square(mag), (N, N), interpolation=cv2.INTER_AREA)
    vals = s[m]
    if vals.size and vals.max() > 0:
        # rank-normalise: colour changes the edge strength, not the order of strong and weak edges
        r = np.zeros_like(s)
        order = vals.argsort().argsort().astype(np.float32)
        r[m] = order / max(1, vals.size - 1)
        s = r
    return m, s

def scene_of(rgb):
    """The whole photo's colour-blind structure (grey-level gradient magnitude after a blur, 16 x 16, rank-normalised): two supplier
    photos laid out alike that differ only by the product's colour (a tablecloth in light and dark grey) meet here even
    when the product cannot be cut out of its scene."""
    import cv2
    g = cv2.cvtColor(np.asarray(rgb.convert("RGB")), cv2.COLOR_RGB2GRAY).astype(np.float32)
    g = cv2.GaussianBlur(cv2.resize(g, (192, 192), interpolation=cv2.INTER_AREA), (0, 0), 4)
    gx = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)
    m = cv2.resize(np.sqrt(gx * gx + gy * gy), (16, 16), interpolation=cv2.INTER_AREA).ravel()
    return (m.argsort().argsort() / max(1, m.size - 1)).astype(np.float32)

def signature(pid):
    st = _studio()
    rgb, alpha = st.cut(pid)
    alpha = st.largest(st.clean(alpha))
    sg = signature_from(rgb, alpha)
    return None if sg is None else (sg[0], sg[1], scene_of(rgb))

def encode(sig):
    m, s = sig[0], sig[1]
    bits = np.packbits(m.ravel().astype(np.uint8)).tobytes().hex()
    levels = (np.clip(s, 0, 1) * 15).round().astype(np.uint8).ravel()
    scene = (np.clip(sig[2], 0, 1) * 15).round().astype(np.uint8)
    return {"mask": bits, "structure": "".join("%x" % v for v in levels), "scene": "".join("%x" % v for v in scene)}

def decode(e):
    m = np.unpackbits(np.frombuffer(bytes.fromhex(e["mask"]), np.uint8))[: N * N].reshape(N, N).astype(bool)
    s = np.array([int(c, 16) for c in e["structure"]], np.float32).reshape(N, N) / 15
    sc = np.array([int(c, 16) for c in e["scene"]], np.float32) / 15
    return m, s, sc

def scores(a, b):
    """(silhouette overlap, structure correlation, scene correlation); the first two the better of b as is and mirrored."""
    best = (0.0, -1.0)
    scene = round(float(np.corrcoef(a[2], b[2])[0, 1]), 3)
    for flip in (False, True):
        bm, bs = (np.fliplr(b[0]), np.fliplr(b[1])) if flip else (b[0], b[1])
        inter = (a[0] & bm).sum(); union = (a[0] | bm).sum()
        iou = float(inter) / max(1, union)
        both = a[0] & bm
        if both.sum() >= 20:
            x, y = a[1][both], bs[both]
            corr = float(np.corrcoef(x, y)[0, 1]) if x.std() > 0 and y.std() > 0 else 0.0
        else:
            corr = 0.0
        if (iou, corr) > best:
            best = (iou, corr)
    return round(best[0], 3), round(best[1], 3), scene

def is_twin(sc):
    return bool((sc[0] >= SIL and sc[1] >= STR) or sc[2] >= SCENE)

def main():
    cmd = sys.argv[1]
    if cmd == "sig":
        print(json.dumps(encode(signature(sys.argv[2]))))
    elif cmd == "pair":
        a, b = signature(sys.argv[2]), signature(sys.argv[3])
        sc = scores(a, b); print(json.dumps({"silhouette": sc[0], "structure": sc[1], "scene": sc[2], "twin": is_twin(sc)}))
    elif cmd == "scan":
        rows = json.load(open(sys.argv[2])); out = {"signatures": [], "pairs": []}
        sigs = {}
        for r in rows:
            try:
                sg = signature(r["photo"])
            except Exception as e:
                print("skip", r["listing_id"], e, file=sys.stderr); continue
            if sg is None:
                continue
            sigs[r["listing_id"]] = (r, sg)
            out["signatures"].append({"listing_id": r["listing_id"], "photo": r["photo"], **encode(sg)})
        keys = list(sigs)
        for i, ka in enumerate(keys):
            for kb in keys[i + 1:]:
                ra, sa = sigs[ka]; rb, sb = sigs[kb]
                if ra.get("section") != rb.get("section"):
                    continue
                sc = scores(decode(encode(sa)), decode(encode(sb)))
                if is_twin(sc):
                    out["pairs"].append({"a": ka, "b": kb, "silhouette": sc[0], "structure": sc[1], "scene": sc[2],
                                         "title_a": ra.get("title"), "title_b": rb.get("title")})
        json.dump(out, open(sys.argv[3], "w"), ensure_ascii=False, indent=1)
        print(len(out["signatures"]), "signatures,", len(out["pairs"]), "candidate pairs")
    else:
        sys.exit(__doc__)

if __name__ == "__main__":
    main()
