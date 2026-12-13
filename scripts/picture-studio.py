#!/usr/bin/env python3
"""Picture studio (session 16, 13 Dec 2026): a clean main picture made from a supplier photo, free and local.

The supplier's own photo of the product is cut out with a local background-removal model (rembg, ISNet "general use",
run on the CPU; no paid service, no API) and placed, centred, on a pure white square with even padding. Nothing is
drawn, generated or retouched: every pixel of the product is the supplier's own.

Commands
  picture-studio.py sheet <out_dir> <photo_id> [<photo_id> ...]
      Cuts out every photo of one product and writes <out_dir>/sheet.jpg: row 1 the supplier photos (numbered as given),
      row 2 result "all" (every shape the model kept) on white, row 3 result "main" (the largest shape only: text
      blocks, icons and props standing apart are left out) on white, row 4 the "main" cut-out on grey (edge damage and
      left-over text show there), with the automatic flags of "main" under each. Results: <out_dir>/<photo_id>.<variant>.jpg.
  picture-studio.py look <out_dir> <photo_id> <all|main>
      Writes <out_dir>/<photo_id>.look.jpg: the supplier photo beside the result, each up to 1000 px, for the
      full-size look before a result is approved.
  picture-studio.py final <out_dir> <photo_id> <all|main> <uuid>
      Writes the approved result under its storage name: <out_dir>/final/<uuid>.jpg (full) and
      <out_dir>/final/360/<uuid>.jpg (card size), and prints its sha256 and size.

Photos are downloaded from the supplier's media host into a cache OUTSIDE the repository (never commit photos).
Automatic flags only point the eye; the decision is always a look at full size (docs/DESIGN-SYSTEM.md, "Main picture").
  edge     the cut-out touches the photo's border: the product may be cut off in the supplier photo itself
  small    the product is under 500 px on its long side in the supplier photo: too soft to be a main picture
  pieces   more than one large separate shape (fine for a set; a collage or a text block also shows as pieces)
  soft     many half-transparent pixels: the model was unsure about the outline
"""
import hashlib, io, json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageOps

HOST = "https://media.taager.com/"
CACHE = os.environ.get("SESSION_PHOTO_CACHE") or os.path.join(os.path.expanduser("~"), ".cache", "yawmiyati-session-photos")
MODEL = os.environ.get("STUDIO_MODEL", "isnet-general-use")
FILL = 0.80          # the product's long side takes 80% of the square: 10% white on each side at least
MIN_LONG = 500       # the standard's sharpness floor, measured on the product in the supplier photo
MAX_SIDE = 1600
PROCESS = {"model": MODEL, "tool": "rembg", "fill": FILL, "background": "#ffffff", "format": "jpeg", "quality": 92}

_session = None
def session():
    global _session
    if _session is None:
        from rembg import new_session
        _session = new_session(MODEL)
    return _session

def photo(pid: str) -> Image.Image:
    os.makedirs(CACHE, exist_ok=True)
    f = os.path.join(CACHE, pid)
    if not os.path.exists(f) or os.path.getsize(f) == 0:
        subprocess.run(["curl", "-s", "-f", "-o", f, "--max-time", "30", HOST + pid], check=False)
    im = Image.open(f)
    im = ImageOps.exif_transpose(im)
    return im.convert("RGBA") if im.mode in ("RGBA", "LA", "P") else im.convert("RGB")

def cut(pid: str):
    """Returns (rgb source as RGB, alpha as uint8 array) for one supplier photo."""
    from rembg import remove
    src = photo(pid)
    rgb = src.convert("RGB")
    if src.mode == "RGBA" and np.asarray(src)[..., 3].min() < 250:
        # The supplier already gave a transparent cut-out.
        alpha = np.asarray(src)[..., 3].copy()
    else:
        out = remove(rgb, session=session(), post_process_mask=True)
        alpha = np.asarray(out)[..., 3].copy()
    return rgb, alpha

def clean(alpha: np.ndarray) -> np.ndarray:
    """Drops specks: separate shapes under 0.4% of the main shape's area (dust, a shadow corner)."""
    import cv2
    solid = (alpha > 127).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(solid, 8)
    if n <= 1:
        return alpha
    areas = stats[1:, cv2.CC_STAT_AREA]
    keep = np.zeros(n, bool)
    keep[1:] = areas >= max(areas.max() * 0.004, 30)
    mask = keep[lab]
    # keep the soft rim next to kept shapes
    grown = cv2.dilate(mask.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    return np.where(grown, alpha, 0).astype(np.uint8)

def largest(alpha: np.ndarray) -> np.ndarray:
    """Keeps only the largest separate shape (variant "main"): the product, without text blocks, icons or props
    standing apart from it. Shapes touching the product stay part of it (a hand holding it stays: look)."""
    import cv2
    solid = (alpha > 127).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(solid, 8)
    if n <= 2:
        return alpha
    k = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    grown = cv2.dilate((lab == k).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    return np.where(grown, alpha, 0).astype(np.uint8)

def measure(alpha: np.ndarray) -> dict:
    import cv2
    h, w = alpha.shape
    solid = alpha > 127
    ys, xs = np.nonzero(solid)
    if len(xs) == 0:
        return {"empty": True, "flags": ["empty"]}
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    long_side = int(max(x1 - x0 + 1, y1 - y0 + 1))
    b = 2
    border = np.concatenate([solid[:b].ravel(), solid[-b:].ravel(), solid[:, :b].ravel(), solid[:, -b:].ravel()])
    edge_frac = float(border.mean())
    n, _, stats, _ = cv2.connectedComponentsWithStats(solid.astype(np.uint8), 8)
    areas = sorted(stats[1:, cv2.CC_STAT_AREA], reverse=True)
    big = [a for a in areas if a >= areas[0] * 0.05]
    semi = ((alpha > 25) & (alpha < 230)).sum() / max(solid.sum(), 1)
    flags = []
    if edge_frac > 0.004: flags.append("edge")
    if long_side < MIN_LONG: flags.append("small")
    if len(big) > 1: flags.append(f"pieces:{len(big)}")
    if semi > 0.12: flags.append("soft")
    return {"src": [w, h], "box": [int(x0), int(y0), int(x1), int(y1)], "long_side": long_side,
            "fg_frac": round(float(solid.mean()), 3), "edge_frac": round(edge_frac, 4), "pieces": len(big),
            "semi": round(float(semi), 3), "flags": flags}

def compose(rgb: Image.Image, alpha: np.ndarray, m: dict) -> Image.Image:
    x0, y0, x1, y1 = m["box"]
    pad = 2
    x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
    x1, y1 = min(rgb.width - 1, x1 + pad), min(rgb.height - 1, y1 + pad)
    crop = rgb.crop((x0, y0, x1 + 1, y1 + 1))
    a = Image.fromarray(alpha[y0:y1 + 1, x0:x1 + 1])
    long_side = max(crop.size)
    side = int(round(long_side / FILL))
    scale = 1.0
    if side > MAX_SIDE:
        scale = MAX_SIDE / side
        side = MAX_SIDE
    if scale != 1.0:
        size = (max(1, round(crop.width * scale)), max(1, round(crop.height * scale)))
        crop, a = crop.resize(size, Image.LANCZOS), a.resize(size, Image.LANCZOS)
    canvas = Image.new("RGB", (side, side), (255, 255, 255))
    canvas.paste(crop, ((side - crop.width) // 2, (side - crop.height) // 2), a)
    return canvas

def run_one(out_dir: str, pid: str):
    """Two results per photo: "all" (every shape the model kept) and "main" (the largest shape only)."""
    rgb, alpha = cut(pid)
    alpha = clean(alpha)
    out = {}
    for variant, a in (("all", alpha), ("main", largest(alpha))):
        m = measure(a)
        res = None
        if not m.get("empty"):
            res = compose(rgb, a, m)
            res.save(os.path.join(out_dir, f"{pid}.{variant}.jpg"), quality=92)
            m["out_side"] = res.width
        out[variant] = (a, res, m)
    json.dump({v: out[v][2] for v in out}, open(os.path.join(out_dir, pid + ".json"), "w"))
    return rgb, out

def fit(im: Image.Image, s: int) -> Image.Image:
    im = im.copy(); im.thumbnail((s, s))
    c = Image.new("RGB", (s, s), "white"); c.paste(im, ((s - im.width) // 2, (s - im.height) // 2))
    return c

def on_grey(rgb: Image.Image, alpha: np.ndarray) -> Image.Image:
    g = Image.new("RGB", rgb.size, (128, 128, 128))
    g.paste(rgb, (0, 0), Image.fromarray(alpha))
    return g

def sheet(out_dir: str, ids: list):
    os.makedirs(out_dir, exist_ok=True)
    S = 300
    cols = []
    for i, pid in enumerate(ids):
        try:
            rgb, out = run_one(out_dir, pid)
            blank = Image.new("RGB", (S, S), "grey")
            (aa, ra, ma), (am, rm, mm) = out["all"], out["main"]
            col = [fit(rgb, S), fit(ra, S) if ra else blank, fit(rm, S) if rm else blank, fit(on_grey(rgb, am), S)]
            note = f"{i+1} {mm.get('long_side','')}px " + ",".join(mm.get("flags", []))
        except Exception as e:  # unreadable photo
            col = [Image.new("RGB", (S, S), "grey")] * 4
            note = f"{i+1} error {type(e).__name__}"
        cols.append((col, note))
    W = len(cols) * (S + 8)
    sh = Image.new("RGB", (W, 4 * (S + 8) + 22), "white")
    d = ImageDraw.Draw(sh)
    for c, (col, note) in enumerate(cols):
        for r, tile in enumerate(col):
            sh.paste(tile, (c * (S + 8), r * (S + 8)))
        d.rectangle([c * (S + 8), 0, c * (S + 8) + 24, 20], fill="black")
        d.text((c * (S + 8) + 6, 4), str(c + 1), fill="white")
        d.text((c * (S + 8) + 2, 4 * (S + 8) + 4), note, fill="black")
    sh.save(os.path.join(out_dir, "sheet.jpg"), quality=80)
    print(os.path.join(out_dir, "sheet.jpg"))

def look(out_dir: str, pid: str, variant: str):
    S = 1000
    rgb = photo(pid).convert("RGB")
    res = Image.open(os.path.join(out_dir, f"{pid}.{variant}.jpg"))
    sh = Image.new("RGB", (2 * S + 16, S), (230, 230, 230))
    sh.paste(fit(rgb, S), (0, 0)); sh.paste(fit(res, S), (S + 16, 0))
    p = os.path.join(out_dir, f"{pid}.{variant}.look.jpg")
    sh.save(p, quality=88)
    print(p)

def final(out_dir: str, pid: str, variant: str, uuid: str):
    res = Image.open(os.path.join(out_dir, f"{pid}.{variant}.jpg")).convert("RGB")
    os.makedirs(os.path.join(out_dir, "final", "360"), exist_ok=True)
    full = os.path.join(out_dir, "final", uuid + ".jpg")
    res.save(full, quality=92, optimize=False)
    small = res.copy(); small.thumbnail((360, 360), Image.LANCZOS)
    small.save(os.path.join(out_dir, "final", "360", uuid + ".jpg"), quality=88)
    h = hashlib.sha256(open(full, "rb").read()).hexdigest()
    h360 = hashlib.sha256(open(os.path.join(out_dir, "final", "360", uuid + ".jpg"), "rb").read()).hexdigest()
    print(json.dumps({"id": uuid + ".jpg", "source": pid, "variant": variant, "side": res.width, "sha256": h, "sha256_360": h360}))

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "sheet" and len(sys.argv) >= 4: sheet(sys.argv[2], sys.argv[3:])
    elif cmd == "look" and len(sys.argv) == 5: look(sys.argv[2], sys.argv[3], sys.argv[4])
    elif cmd == "final" and len(sys.argv) == 6: final(sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5])
    else: print(__doc__); sys.exit(2)
