#!/usr/bin/env python3
"""Measured main-picture check (session 16, 14 Dec 2026; owner: catch marble counters, rooms, plinths, two-view pictures).

The x_ photo check and the full-size look stay the decision; this script measures what the eye missed on 14 Dec (the
independent Saudi audit found 17 main pictures on marble counters, in rooms, on plinths or as two-view collages that
had passed). It cuts the product out of a supplier photo with the studio's own local model (scripts/picture-studio.py)
and measures the rest of the photo, the background:

  dark_bg     the background is not white or light (median brightness under 215): a room, a dark studio, a table, a
              grey marble slab or a grey display stand filling the frame
  busy_bg     the background has texture (veins, grain, furniture, a pattern): edge density or spread too high
  surface     the product stands on a surface of another colour (a counter, a table, a plinth or podium): the strip
              under the product differs from the background above it
  two_views   the photo is two pictures: a straight seam across the frame, or exactly two separate large shapes of
              about the same size (the same product shown twice; a real pair, like two gloves, also shows here: the
              look decides against in_box)

A photo with any flag does not pass as a main picture as it is: try the picture studio (it puts the cut-out on white;
a "surface" whose plinth the model kept, or a two-view picture, fails there too), else hide. No flag does not mean
pass: the full-size look still decides (text, badges, hands, colour, count).

Calibrated on 24 approved Saudi main pictures (14 Dec 2026): it caught a black studio, a scene with text, props on a
table and a grey studio floor; a set of three bowls and a cloth with a faint shadow stay clean.
15 Dec 2026, against the 24 main pictures the two Duet audits flagged by eye: 16 caught at the first cut-off (200); the
pack on a marble slab (211), the slicer on an acrylic plinth (207) and the quilt on a bed (203) sat just above it, while
30 approved Saudi pictures measure 218 to 255 (the 218 one stands on a table and is flagged "surface"), so the cut-off
is now 215. Still for the eye: a small second view pasted in a corner, parts laid out in a grid, badges or a logo drawn
on, props loaded on the product, and a ledge whose colour is close to the wall's (a difference of 30 against 35: an
approved picture measures 33, so the measure cannot separate them).

Commands
  picture-check.py check <photo_id> [<photo_id> ...]   one JSON line per photo: measures and flags
  picture-check.py selftest                            checks the measures on drawn test pictures (no model needed)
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
            r = analyse(np.asarray(rgb), alpha)
        except Exception as e:  # a photo that cannot be read is a flag of its own
            r = {"flags": ["unreadable"], "error": str(e)[:120]}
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
