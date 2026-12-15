#!/usr/bin/env python3
"""Main-picture check under the owner's rule of 15 Dec 2026 (replaces the stricter background rule of 11-14 Dec).

A main picture (and every gallery picture) passes when:
  1. it shows the whole product the customer receives (nothing cut off by the frame);
  2. nothing is added to the photo: no text, logo, watermark, price, badge or sales graphics (print on the product or on
     its box is part of the product and is fine);
  3. it is one picture, not a collage of several pictures;
  4. it shows no item that is not included;
  5. it is at least 500 px (a smaller photo is upscaled, not refused).
Scenes (a room, a counter, a stand), lifestyle shots and a hand holding or using the product are allowed. Photos come
only from Taager's own photos and video frames, never from other shops.

What this script measures (it cuts the product out with the studio's local model, scripts/picture-studio.py, and finds
text with a local text detector, rapidocr-onnxruntime: `pip install rapidocr-onnxruntime`; no paid API):
  added_text  a line of text that lies mostly outside the product's outline: text, a price or a slogan drawn on the photo
              (text inside the outline is print on the product or its box and is not counted)
  collage     a straight seam across the frame, or exactly two large shapes of about the same size (the same product
              shown twice; a real pair also shows here: the look decides)
  cut_off     the product's outline touches two or more sides of the frame (a hand coming in from one side is fine)
  no_product  the model found no product
Notes, not failures: upscale (the short side is under 500 px), pieces:N (several separate shapes: included parts, or
props that are not included: the look decides), and the old background measures (dark_bg, busy_bg, surface) for the
record only. Logos, badges and drawn icons without text, and items that are not included, are for the eye: a photo
with no failure still gets the full-size look before it is published.

Studio (step 2): a photo that fails only on added text may pass through the studio, which keeps the product's largest
shape on white (the text and props around it drop away); the result is checked again under the same rule.

Commands
  picture-check.py check <photo_id> [<photo_id> ...]   one JSON line per photo: {"pass", "fail", "notes", measures}
  picture-check.py selftest                            checks the rule on drawn test pictures
"""
import importlib.util, json, os, sys
import numpy as np

DARK = 215          # median brightness (0-255) of the background under which it is not light (15 Dec: was 200)
EDGE_DENSITY = 0.04 # share of background pixels on an edge: plain white is ~0, marble and rooms are far above
SPREAD = 22         # standard deviation of background brightness
SURFACE = 35        # colour distance between the strip under the product and the background above it
SEAM = 0.85         # share of the frame's height (or width) one straight line must cross to count as a seam


def analyse(rgb: np.ndarray, alpha: np.ndarray) -> dict:
    """rgb: HxWx3 uint8, alpha: HxW uint8 (product = opaque). Returns the measures and flags."""
    import cv2
    h, w = alpha.shape
    grey = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    product = alpha > 127
    # the background, kept clear of the product's soft rim and its shadow
    near = cv2.dilate(product.astype(np.uint8), np.ones((15, 15), np.uint8)) > 0
    bg = ~near
    flags, out = [], {}
    if bg.sum() < 0.05 * h * w:
        # the product fills the frame: nothing to measure around it (the studio's "edge" flag covers this)
        return {"bg_frac": round(float(bg.mean()), 3), "flags": []}
    vals = grey[bg]
    med = float(np.median(vals))
    spread = float(vals.std())
    edges = cv2.Canny(grey.astype(np.uint8), 40, 120) > 0
    density = float(edges[bg].mean())
    out.update({"bg_frac": round(float(bg.mean()), 3), "bg_median": round(med, 1), "bg_spread": round(spread, 1),
                "bg_edges": round(density, 4)})
    if med < DARK: flags.append("dark_bg")
    if density > EDGE_DENSITY or spread > SPREAD: flags.append("busy_bg")

    # surface: the band under the product against the background above the product's top
    ys, xs = np.nonzero(product)
    if len(xs):
        x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
        band = max(4, (y1 - y0) // 12)
        lo = slice(min(h, y1 + 8), min(h, y1 + 8 + band))
        cols = slice(x0, x1 + 1)
        under = rgb[lo, cols][bg[lo, cols]]
        top = rgb[: max(1, y0 - 8)][bg[: max(1, y0 - 8)]]
        if len(under) > 50 and len(top) > 50:
            d = float(np.linalg.norm(np.median(under, 0).astype(float) - np.median(top, 0).astype(float)))
            out["surface_diff"] = round(d, 1)
            if d > SURFACE: flags.append("surface")
        # the product stands on a wide flat block the model kept with it (a plinth): its bottom rows are a straight,
        # much wider slab than the product above it
        rows = product[y0:y1 + 1, x0:x1 + 1].sum(1)
        if len(rows) > 20:
            bottom = rows[-max(3, len(rows) // 8):]
            upper = rows[: len(rows) * 2 // 3]
            if bottom.min() > 0.85 * (x1 - x0 + 1) and np.median(upper) < 0.6 * (x1 - x0 + 1):
                flags.append("surface")
                out["plinth"] = True

    # two views: a straight seam through the frame
    gx = np.abs(np.diff(grey, axis=1)) > 25
    gy = np.abs(np.diff(grey, axis=0)) > 25
    seam = 0.0
    for frac, axis_len, inner in ((gx.mean(0), w, slice(int(w * .2), int(w * .8))),
                                  (gy.mean(1), h, slice(int(h * .2), int(h * .8)))):
        if len(frac[inner]): seam = max(seam, float(frac[inner].max()))
    out["seam"] = round(seam, 3)
    two = seam >= SEAM
    # or two large separate shapes of about the same size, side by side
    n, lab, stats, _ = cv2.connectedComponentsWithStats(product.astype(np.uint8), 8)
    areas = np.sort(stats[1:, cv2.CC_STAT_AREA])[::-1] if n > 1 else np.array([])
    big = int((areas >= areas[0] * 0.25).sum()) if len(areas) else 0
    if big == 2:   # exactly two large shapes: two views of one product, or a pair (the look decides against in_box)
        order = np.argsort(stats[1:, cv2.CC_STAT_AREA])[::-1]
        a, b = stats[1 + order[0]], stats[1 + order[1]]
        ratio = b[cv2.CC_STAT_AREA] / a[cv2.CC_STAT_AREA]
        hs = min(a[cv2.CC_STAT_HEIGHT], b[cv2.CC_STAT_HEIGHT]) / max(a[cv2.CC_STAT_HEIGHT], b[cv2.CC_STAT_HEIGHT])
        out["twin_shapes"] = round(float(ratio), 2)
        if ratio > 0.6 and hs > 0.75: two = True
    if two: flags.append("two_views")
    out["flags"] = sorted(set(flags))
    return out


MIN_SIDE = 500      # the short side under which a photo is upscaled (owner, 15 Dec 2026)
TEXT_OUTSIDE = 0.5  # a text line counts as added when less than this share of it lies on the product
TEXT_MIN_H = 0.015  # text lines lower than this share of the photo's short side are ignored (noise, tiny print)

_ocr = None
def text_lines(rgb: np.ndarray) -> list:
    """Quadrilaterals of the text lines in the photo (local detector, no recognition needed)."""
    global _ocr
    if _ocr is None:
        from rapidocr_onnxruntime import RapidOCR
        _ocr = RapidOCR()
    r, _ = _ocr(rgb, use_det=True, use_cls=False, use_rec=False)
    out = []
    for b in r or []:
        box = b[0] if len(b) and isinstance(b[0], (list, tuple, np.ndarray)) and len(b[0]) == 4 and not np.isscalar(b[0][0]) else b
        out.append(np.array(box, np.float32).reshape(4, 2))
    return out


def rule(rgb: np.ndarray, alpha: np.ndarray, lines=None) -> dict:
    """The 15 Dec 2026 rule on one photo. rgb: HxWx3 uint8, alpha: HxW uint8 (product = opaque).
    lines: text lines (text_lines(rgb)); None runs the detector. Returns pass, fail, notes and the measures."""
    import cv2
    h, w = alpha.shape
    product = alpha > 127
    fail, notes = [], []
    if product.sum() < 0.002 * h * w:
        return {"pass": False, "fail": ["no_product"], "notes": []}
    m = analyse(rgb, alpha)
    if "two_views" in m["flags"]: fail.append("collage")
    notes += [f for f in m["flags"] if f != "two_views"]
    # cut off: the largest shape touches two or more sides of the frame
    n, lab, stats, _ = cv2.connectedComponentsWithStats(product.astype(np.uint8), 8)
    main = lab == (1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA])))
    sides = sum(bool(s.sum() > 0.02 * len(s)) for s in (main[0], main[-1], main[:, 0], main[:, -1]))
    if sides >= 2: fail.append("cut_off")
    big = int((stats[1:, cv2.CC_STAT_AREA] >= stats[1:, cv2.CC_STAT_AREA].max() * 0.1).sum())
    if big > 1: notes.append(f"pieces:{big}")
    # added text: a text line mostly outside the product's outline
    near = cv2.dilate(product.astype(np.uint8), np.ones((9, 9), np.uint8))
    added = 0
    for box in (text_lines(rgb) if lines is None else lines):
        if box[:, 1].max() - box[:, 1].min() < TEXT_MIN_H * min(h, w): continue
        mk = np.zeros((h, w), np.uint8)
        cv2.fillPoly(mk, [box.astype(np.int32)], 1)
        if mk.sum() and (mk & near).sum() / mk.sum() < TEXT_OUTSIDE: added += 1
    if added: fail.append("added_text")
    m["text_added"] = added
    if min(h, w) < MIN_SIDE: notes.append("upscale")
    m.pop("flags", None)
    return {"pass": not fail, "fail": fail, "notes": sorted(set(notes)), **m}


def _studio():
    spec = importlib.util.spec_from_file_location("picture_studio", os.path.join(os.path.dirname(__file__), "picture-studio.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def check(ids):
    st = _studio()
    for pid in ids:
        try:
            rgb, alpha = st.cut(pid)
            alpha = st.clean(alpha)
            r = rule(np.asarray(rgb), alpha)
        except Exception as e:  # a photo that cannot be read is a flag of its own
            r = {"pass": False, "fail": ["unreadable"], "error": str(e)[:120]}
        print(json.dumps({"photo": pid, **r}))


def selftest():
    rng = np.random.default_rng(7)
    S = 400

    def scene(bg, box=(140, 120, 260, 300), colour=(200, 40, 40)):
        img = np.empty((S, S, 3), np.uint8); img[:] = bg
        a = np.zeros((S, S), np.uint8)
        x0, y0, x1, y1 = box
        img[y0:y1, x0:x1] = colour; a[y0:y1, x0:x1] = 255
        return img, a

    cases = {}
    cases["white"] = scene((255, 255, 255))
    cases["light grey"] = scene((236, 236, 236))
    img, a = scene((235, 235, 235))
    veins = (rng.random((S, S)) > 0.985)
    import cv2
    veins = cv2.dilate(veins.astype(np.uint8), np.ones((1, 9), np.uint8)) > 0
    img[veins & (a == 0)] = (150, 150, 155)
    cases["marble"] = (img, a)
    cases["room"] = scene((90, 70, 55))
    cases["grey slab"] = scene((207, 207, 209))   # 15 Dec 2026: a marble slab or display stand filling the frame
    img, a = scene((250, 250, 250))
    img[300:400, 60:340] = (120, 90, 60)          # a wooden plinth under the product
    cases["plinth"] = (img, a)
    img, a = scene((255, 255, 255), box=(60, 120, 170, 300))
    img[120:300, 230:340] = (200, 40, 40); a[120:300, 230:340] = 255
    img[:, 199:201] = (60, 60, 60)                 # two pictures side by side with a divider
    cases["two views"] = (img, a)
    img, a = scene((255, 255, 255), box=(30, 150, 120, 260))
    for x0 in (150, 270):                          # a set of three pieces is not two views
        img[150:260, x0:x0 + 90] = (200, 40, 40); a[150:260, x0:x0 + 90] = 255
    cases["set of three"] = (img, a)
    expect = {"set of three": set(), "white": set(), "light grey": set(), "marble": {"busy_bg"}, "room": {"dark_bg"}, "grey slab": {"dark_bg"},
              "plinth": {"surface"}, "two views": {"two_views"}}
    bad = 0
    # the 15 Dec 2026 rule: scenes pass; added text, a collage and a cut-off product fail; small photos are upscaled
    rule_cases = {}
    img, a = scene((90, 70, 55)); rule_cases["room scene"] = (img, a, True, set(), set())
    img, a = scene((235, 235, 235))
    cv2.putText(img, "SALE 50%", (40, 70), cv2.FONT_HERSHEY_SIMPLEX, 1.6, (20, 20, 20), 4)
    rule_cases["added text"] = (img, a, False, {"added_text"}, set())
    img, a = scene((255, 255, 255))
    cv2.putText(img, "KITCHEN", (150, 220), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 255), 2)
    rule_cases["print on the product"] = (img, a, True, set(), set())
    img, a = cases["two views"]; rule_cases["collage"] = (img, a, False, {"collage"}, set())
    img, a = scene((255, 255, 255), box=(0, 0, 300, 400)); rule_cases["cut off"] = (img, a, False, {"cut_off"}, set())
    img, a = scene((255, 255, 255), box=(140, 120, 260, 300), colour=(200, 40, 40))
    img = np.ascontiguousarray(img[::2, ::2]); a = np.ascontiguousarray(a[::2, ::2])
    rule_cases["small photo"] = (img, a, True, set(), {"upscale"})
    img, a = scene((255, 255, 255))
    img = np.ascontiguousarray(np.repeat(np.repeat(img, 2, 0), 2, 1)); a = np.ascontiguousarray(np.repeat(np.repeat(a, 2, 0), 2, 1))
    rule_cases["800 px photo"] = (img, a, True, set(), set())
    for k, (img, a, want, wfail, wnote) in rule_cases.items():
        r = rule(img, a)
        ok = r["pass"] == want and wfail <= set(r["fail"]) and wnote <= set(r["notes"]) and (wfail or not r["fail"])
        if k == "800 px photo": ok = ok and "upscale" not in r["notes"]
        print(f"{'ok  ' if ok else 'FAIL'} rule, {k}: pass={r['pass']} fail={r['fail']} notes={r['notes']}")
        bad += not ok
    for k, (img, a) in cases.items():
        got = set(analyse(img, a)["flags"])
        ok = expect[k] <= got and (expect[k] or not got)
        print(f"{'ok  ' if ok else 'FAIL'} {k}: {sorted(got)}")
        bad += not ok
    return bad == 0


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "check" and len(sys.argv) > 2: check(sys.argv[2:])
    elif cmd == "selftest": sys.exit(0 if selftest() else 1)
    else: print(__doc__); sys.exit(2)
