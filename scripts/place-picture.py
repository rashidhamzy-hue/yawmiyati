#!/usr/bin/env python3
"""Puts one finished picture in one place of the store (src/lib/store/picture-places.ts).

  python3 scripts/place-picture.py home-hero wide.png --phone phone.png [--alt "..."]
  python3 scripts/place-picture.py empty-cart cart.png
  python3 scripts/place-picture.py --remove empty-cart

Writes AVIF and WebP files in several widths to public/pictures/ and the entry in picture-places.json. It never enlarges a
picture and never changes what it shows. Needs Pillow 11.3 or newer.
"""
import argparse, hashlib, json, pathlib, re, sys
from PIL import Image, ImageOps

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT, SETTING = ROOT / "public/pictures", ROOT / "src/lib/store/picture-places.json"
# place -> (widths, least width of the source, widest : highest allowed as width/height)
BIG, ICON, SCENE = [480, 768, 1080, 1440, 1920], [64, 128, 256], [240, 480, 720]
TILE, FIGURE, FACE = [96, 160, 240, 480], [120, 180, 240, 360, 480], [48, 96, 160, 256]
RULES = [(r"home-hero(-ramadan|-eid)?", BIG, 1600), (r"offers-top", [480, 768, 1080, 1440, 1920], 1280),
         (r"section-(kids|home|kitchen|beauty|wellness|organize|cleaning|appliances|grooming|tools|car)", TILE, 240),
         (r"offers-tile", TILE, 480), (r"helper-greeting", TILE, 480),
         (r"promise-(prices|offers|door|ask)", ICON, 128), (r"step-[1-4]", TILE, 240),
         (r"guide-(standing|waving|showing|thinking|phone|delivery|sorry|ramadan)", FIGURE, 360), (r"guide-face-(happy|laughing|sorry|surprised|thinking|wink)", FACE, 160),
         (r"empty-cart|order-received|no-result", FIGURE, 360), (r"not-found", [480, 768, 1080, 1440], 720), (r"help-button", FACE, 128),
         (r"page-(about|about-opening|help|delivery-returns|choose-country)", [480, 768, 1080, 1440], 960),
         (r"info-(payment|delivery|returns|privacy|terms|contact)", ICON, 128), (r"status-(received|confirmed|preparing|on-the-way|delivered|cancelled)", TILE, 240)]


def files(place, source, least, widths):
    raw = pathlib.Path(source).read_bytes()
    im = ImageOps.exif_transpose(Image.open(source))
    im = im.convert("RGBA" if "A" in im.getbands() or "transparency" in im.info else "RGB")
    if im.width < least:
        sys.exit(f"{source}: {im.width} px wide, this place needs at least {least}")
    name = f"{place}-{hashlib.sha256(raw).hexdigest()[:8]}"
    sizes = sorted({w for w in widths if w < im.width} | {min(im.width, widths[-1])})
    OUT.mkdir(parents=True, exist_ok=True)
    for w in sizes:
        cut = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        cut.save(OUT / f"{name}-{w}.webp", quality=76, method=6)
        cut.save(OUT / f"{name}-{w}.avif", quality=58)
    return {"name": name, "width": sizes[-1], "height": round(im.height * sizes[-1] / im.width), "widths": sizes}


def main():
    a = argparse.ArgumentParser()
    a.add_argument("place"), a.add_argument("picture", nargs="?"), a.add_argument("--phone"), a.add_argument("--alt"), a.add_argument("--remove", action="store_true")
    o = a.parse_args()
    rule = next((r for r in RULES if re.fullmatch(r[0], o.place)), None)
    if not rule:
        sys.exit("no such place: " + o.place)
    setting = json.loads(SETTING.read_text())
    old = setting.pop(o.place, None)
    if not o.remove:
        if not o.picture:
            sys.exit("which picture?")
        setting[o.place] = files(o.place, o.picture, rule[2], rule[1])
        if o.phone:
            if not re.match("home-hero", o.place):
                sys.exit("only the home picture has a cut of its own for phones")
            setting[o.place]["phone"] = files(o.place + "-phone", o.phone, 720, [360, 480, 720, 1080, 1440])
        if o.alt:
            setting[o.place]["alt"] = o.alt
    kept = {f["name"] for p in setting.values() for f in (p, p.get("phone")) if f}
    for f in (old, (old or {}).get("phone")):
        if f and f["name"] not in kept:
            for path in OUT.glob(f["name"] + "-*"):
                path.unlink()
    SETTING.write_text(json.dumps(dict(sorted(setting.items())), ensure_ascii=False, indent=1) + "\n")
    print(o.place, "removed" if o.remove else json.dumps(setting[o.place], ensure_ascii=False))


main()
