#!/usr/bin/env python3
"""Build a vertical video from a scene list. No credits, no network, no database.

  python3 scripts/videos/build.py --media DIR --out DIR [--country sa] [--only NAME] [--no-card] [--voice FILE]
  python3 scripts/videos/build.py --media DIR --out DIR --check      (word counts and safe area only)

Scenes and words: videos.json. Prices, delivery words, brand card: settings.json.
The media folder (clips, music, fonts) is never committed.
"""
import argparse, json, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, features

HERE = Path(__file__).parent
CFG = json.loads((HERE / "settings.json").read_text())
W, H, FPS = (CFG["canvas"][k] for k in ("w", "h", "fps"))
SAFE = CFG["safe"]
MEDIA = Path(".")


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def font(name, size):
    return ImageFont.truetype(str(MEDIA / "fonts" / f"{name}.ttf"), size, layout_engine=ImageFont.Layout.RAQM)


def money(n, country):
    """An amount as our store writes it: 24.900 in Oman, 59,000 in Iraq."""
    return f"{n:.3f}" if country == "om" else f"{n:,.0f}"


def delivery(country, sku):
    """Free delivery when one piece alone reaches the store's amount, else the fee."""
    c = CFG["countries"][country]
    price = CFG["prices"].get(sku, {}).get(country)
    if not price:
        raise SystemExit(f"no price for {sku} in {country}: the delivery words depend on it")
    return CFG["delivery_free"] if float(price.replace(",", "")) >= c["free_from"] else c["delivery"]


def words(country, sku, texts):
    """The words of one text for one country; {price} and friends come from settings.json."""
    raw = texts.get(country) or texts.get("all")
    if raw is None:
        raise SystemExit(f"no words for {country}: {texts}")
    c = CFG["countries"][country]
    if "{price}" in raw:
        price = CFG["prices"].get(sku, {}).get(country)
        if not price:
            raise SystemExit(f"no price for {sku} in {country}: add it to settings.json")
        raw = raw.replace("{price}", f"{price} {c['currency']}")
    if "{delivery}" in raw:
        raw = raw.replace("{delivery}", delivery(country, sku))
    if "{free_from}" in raw:               # for videos with several products
        raw = raw.replace("{free_from}", f"{CFG['delivery_free']} من {money(c['free_from'], country)} {c['currency']}")
    for k in ("cod", "cta"):
        raw = raw.replace("{" + k + "}", c[k])
    return raw


def count(s):
    return len([w for w in re.split(r"[\s|]+", s) if re.search(r"\w", w)])


def draw_text(s, style):
    """One overlay as an RGBA picture. '|' starts a new line."""
    st = CFG["style"]
    big = style == "price"
    size = {"hook": 104, "line": 92, "price": 190, "cta": 104, "step": 84, "note": 70}[style]
    maxw = SAFE["right"] - SAFE["left"]
    lines = s.split("|")
    out = []
    for i, line in enumerate(lines):
        z = size if not (big and i) else 84
        if style == "cta" and i == 0:
            z = 92
        pad = int(z * .34)
        while True:
            f = font("Readex700", z)
            box = f.getbbox(line, direction="rtl", language="ar")
            if box[2] - box[0] + 2 * pad <= maxw:
                break
            z -= 2
        fill, ink = (st["box"], st["ink"])
        if (big and i == 0) or (style == "cta" and i == len(lines) - 1):
            fill, ink = st["accent"], st["accent_ink"]
        asc, desc = f.getmetrics()
        ph = int((asc + desc) * 1.1)
        im = Image.new("RGBA", (box[2] - box[0] + 2 * pad, ph + 8), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=int(z * .28), fill=rgb(fill) + (238,))
        d.text((pad - box[0], im.height / 2 - (box[1] + box[3]) / 2), line, font=f, fill=rgb(ink) + (255,), direction="rtl", language="ar")
        out.append(im)
    gap = 12
    w, h = max(i.width for i in out), sum(i.height for i in out) + gap * (len(out) - 1)
    sheet = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    y = 0
    for i in out:
        sheet.paste(i, ((w - i.width) // 2, y))
        y += i.height + gap
    return sheet


def card():
    b = CFG["brand"]
    im = Image.new("RGB", (W, H), rgb(b["background"]))
    if b["logo"]:
        logo = Image.open(MEDIA / b["logo"]).convert("RGBA")
        logo.thumbnail((700, 500))
        im.paste(logo, ((W - logo.width) // 2, 760 - logo.height // 2), logo)
    else:
        ImageDraw.Draw(im).text((W / 2, 760), b["name"], font=font(b["font"], 230), fill=rgb(b["ink"]), anchor="mm", direction="rtl", language="ar")
    return np.asarray(im)[..., ::-1]


def scene_frames(sc):
    """Frames of one scene: cut, crop to 9:16, optional slow zoom, optional light correction."""
    n = round(sc["len"] * FPS)
    speed = sc.get("speed", 1)
    vf = []
    if "crop" in sc:                       # [x, y, width] in source pixels, 9:16
        x, y, w = sc["crop"]
        vf.append(f"crop={w}:{round(w * 16 / 9)}:{x}:{y}")
    else:                                  # fill 9:16 from the middle
        vf.append("crop='min(iw,ih*9/16)':'min(ih,iw*16/9)'")
    if sc.get("still"):                    # one frame, held; zoom gives the movement
        vf.append("select=eq(n\\,0),loop=-1:1,setpts=N/30/TB")
    vf += [f"setpts=(PTS-STARTPTS)/{speed}", f"fps={FPS}", f"scale={W}:{H}:flags=lanczos"]
    if sc.get("light"):
        vf += ["eq=contrast=1.07:brightness=0.015:saturation=1.12", "unsharp=5:5:0.7"]
    if sc.get("gamma"):
        vf.append(f"eq=gamma={sc['gamma']}")
    vf.append("tpad=stop_mode=clone:stop_duration=2")
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", str(sc["at"]), "-i", str(MEDIA / sc["src"]), "-vf", ",".join(vf),
                          "-frames:v", str(n), "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
    z0, z1 = sc.get("zoom", [1, 1])
    for i in range(n):
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3:
            raise SystemExit(f"{sc['src']} ends too early for {sc}")
        f = np.frombuffer(b, np.uint8).reshape(H, W, 3)
        z = z0 + (z1 - z0) * i / max(1, n - 1)
        if z > 1.001:
            cx, cy = sc.get("focus", [.5, .5])
            w, h = W / z, H / z
            x, y = (W - w) * cx, (H - h) * cy
            f = np.asarray(Image.fromarray(f).resize((W, H), Image.BILINEAR, box=(x, y, x + w, y + h)))
        yield f
    p.stdout.close(); p.wait()


def paste(f, im, cx, y, t, left):
    """Text pops in within 0.13 s and stays; no slow fades."""
    k = min(1, t / .13)
    s, a = .88 + .12 * k, min(1, k * 1.6) * min(1, max(0, left) / .07 + .01)
    if s < .999:
        im = im.resize((int(im.width * s), int(im.height * s)), Image.BILINEAR)
    x = int(cx - im.width / 2)
    r = np.asarray(im).astype(np.float32)
    al = r[..., 3:] / 255 * a
    reg = f[y:y + im.height, x:x + im.width].astype(np.float32)
    f[y:y + im.height, x:x + im.width] = (reg * (1 - al) + r[..., 2::-1] * al).astype(np.uint8)


def overlays(v, country):
    res = []
    for t in v["texts"]:
        s = words(country, v.get("sku", ""), t["say"])
        if count(s) > 6:
            raise SystemExit(f"{v['name']}: more than 6 words at once: {s}")
        im = draw_text(s, t.get("style", "line"))
        y = t.get("y", SAFE["top"] + 20)
        if y < SAFE["top"] or y + im.height > SAFE["bottom"] or im.width > SAFE["right"] - SAFE["left"]:
            raise SystemExit(f"{v['name']}: text leaves the safe area: {s} (y {y} to {y + im.height}, width {im.width})")
        res.append((t["from"], t["to"], im, y, s))
    for a in res:                          # words on screen together
        tot = sum(count(b[4]) for b in res if b[0] <= a[0] < b[1])
        if tot > 6:
            raise SystemExit(f"{v['name']}: {tot} words on screen at {a[0]} s")
    return res


def file_name(v, country):
    """product-or-theme, country, ad or reel, opening, version: the key the ads system accepts (table ad_videos, pull request 833)."""
    n = f"{v['name']}-{country}-{v['kind']}-{v['opening']}-{v['version']}"
    if len(n) > 50 or not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*-(sa|ae|om|eg|iq)-(ad|reel)-[a-z]-v[0-9]{1,2}", n):
        raise SystemExit(f"the ads system would refuse this name: {n}")
    return n


def build(v, country, out, with_card, voice, media):
    global MEDIA
    MEDIA = Path(media)
    with_card = with_card and v.get("card", True)
    ov = overlays(v, country)
    total = sum(s["len"] for s in v["scenes"])
    dur = total + (1 if with_card else 0)
    name = file_name(v, country) + ("-voice" if voice else "") + ("" if with_card or not v.get("card", True) else "-nocard")
    dst = Path(out) / f"{name}.mp4"
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"]
    fc, mix, n = [], [], 1
    m = v["music"]
    cmd += ["-ss", str(m["at"]), "-t", str(dur), "-i", str(MEDIA / m["src"])]
    fc.append(f"[1:a]aresample=48000,aformat=channel_layouts=stereo,volume={m.get('gain', 1) * (.4 if voice else 1)},afade=t=in:d=0.04,afade=t=out:st={dur - .7}:d=0.7[m]")
    mix.append("[m]"); n = 2
    at = 0
    for s in v["scenes"]:                  # the clip's own sound (water, sizzle), quietly
        if s.get("sound"):
            cmd += ["-ss", str(s["at"]), "-t", str(s["len"]), "-i", str(MEDIA / s.get("sound_from", s["src"]))]
            fc.append(f"[{n}:a]aresample=48000,aformat=channel_layouts=stereo,volume={s['sound']},afade=t=in:d=0.08,afade=t=out:st={s['len'] - .15}:d=0.15,adelay={int(at * 1000)}:all=1[s{n}]")
            mix.append(f"[s{n}]"); n += 1
        at += s["len"]
    if voice:
        cmd += ["-i", str(voice)]
        fc.append(f"[{n}:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.6[v]"); mix.append("[v]")
    fc.append("".join(mix) + f"amix=inputs={len(mix)}:normalize=0:duration=first,apad,atrim=0:{dur},loudnorm=I=-14:TP=-2.5:LRA=9,aresample=48000[a]")
    cmd += ["-filter_complex", ";".join(fc), "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-profile:v", "high",
            "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", str(dur), str(dst)]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    i = 0
    for s in v["scenes"]:
        for f in scene_frames(s):
            t = i / FPS
            act = [o for o in ov if o[0] <= t < o[1]]
            if act:
                f = f.copy()
                for o in act:
                    paste(f, o[2], W / 2, o[3], 1 if o[0] == 0 else t - o[0], o[1] - t)
            p.stdin.write(f.tobytes()); i += 1
    if with_card:
        c = card().tobytes()
        for _ in range(FPS):
            p.stdin.write(c)
    p.stdin.close()
    if p.wait():
        raise SystemExit(f"{name}: export failed")
    return f"{dst.name}  {dur:.1f} s"


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--media", required=True); a.add_argument("--out", required=True)
    a.add_argument("--country", default="sa"); a.add_argument("--only"); a.add_argument("--voice")
    a.add_argument("--no-card", action="store_true"); a.add_argument("--check", action="store_true")
    a = a.parse_args()
    if not features.check("raqm"):
        sys.exit("Pillow without raqm cannot join Arabic letters")
    MEDIA = Path(a.media)
    vids = [v for v in json.loads((HERE / "videos.json").read_text()) if not a.only or a.only in f"{v['name']}-{v['kind']}-{v['opening']}"]
    if a.check:
        for v in vids:
            ov = overlays(v, a.country)
            print(file_name(v, a.country), "·", " / ".join(o[4].replace("|", " ") for o in ov))
        sys.exit()
    for v in [v for v in vids if v.get("waits")]:
        print(f"{file_name(v, a.country)}: not built, {v['waits']}")
    vids = [v for v in vids if not v.get("waits")]
    Path(a.out).mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(4) as ex:
        for r in [ex.submit(build, v, a.country, a.out, not a.no_card, a.voice, a.media) for v in vids]:
            print(r.result(), flush=True)
