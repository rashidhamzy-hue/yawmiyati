#!/usr/bin/env python3
"""Turns the store screens of howto-capture.cjs into one 1080x1920 clip (a phone window on a plain ground, taps, typing).
Usage: howto-clip.py SHOTS_DIR OUT.mp4    Words are added by build.py."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, out = Path(sys.argv[1]), sys.argv[2]
shots = json.loads((src / "shots.json").read_text())
W, H, FPS, GROUND, PAGE = 1080, 1920, 30, (233, 226, 218), (251, 249, 246)
X, Y, w, h = 65, 610, 950, 1200            # the window
img = {s["f"]: Image.open(src / s["f"]).convert("RGB") for s in shots}
one = lambda tag: next(s for s in shots if s["tag"] == tag)
typed = [s for s in shots if s["tag"] in ("form", "type")]

ground = Image.new("RGB", (W, H), GROUND)
sh = Image.new("L", (W, H), 0)
ImageDraw.Draw(sh).rounded_rectangle((X, Y + 14, X + w, Y + h + 14), 54, fill=70)
ground.paste((60, 45, 40), mask=sh.filter(ImageFilter.GaussianBlur(26)))
mask = Image.new("L", (w * 2, h * 2), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, w * 2, h * 2), 108, fill=255)
mask = mask.resize((w, h), Image.LANCZOS)


def window(im, cy, zoom, tap=None, k=0.0, cx=540):
    """The part of the screen around cy (screen pixels), zoomed; tap grows and fades with k 0..1."""
    ww = 1080 / zoom
    hh = ww * h / w
    x = min(max(0, cx - ww / 2), 1080 - ww)
    y = max(0, cy - hh / 2)
    big = im
    if y + hh > im.height:
        big = Image.new("RGB", (im.width, int(y + hh) + 2), PAGE)
        big.paste(im)
    if tap and 0 < k < 1:
        big = big.copy()
        d = ImageDraw.Draw(big, "RGBA")
        r = 40 + 80 * k
        d.ellipse((tap[0] - r, tap[1] - r, tap[0] + r, tap[1] + r), fill=(255, 255, 255, int(150 * (1 - k))), outline=(30, 25, 25, int(230 * (1 - k))), width=9)
    v = big.resize((w, h), Image.BICUBIC, box=(x, y, x + ww, y + hh))
    f = ground.copy()
    f.paste(v, (X, Y), mask)
    return f


ease = lambda a: a * a * (3 - 2 * a)
lerp = lambda a, b, k: a + (b - a) * ease(min(1, max(0, k)))
p, o, a, send, done = one("product"), one("order"), one("after"), one("send"), one("done")


def frame(t):
    if t < 2.4:
        return window(img[p["f"]], 700, 1.0)
    if t < 4.6:                              # move down to the button, press it
        k = (t - 2.4) / .7
        return window(img[o["f"]], lerp(700, 1440, k), 1.0, o["tap"], (t - 3.7) / .55)
    if t < 6.4:
        return window(img[a["f"]], lerp(700, 900, (t - 4.8) / .7), 1.0)
    if t < 10.4:
        i = min(len(typed) - 1, int((t - 6.4) / (3.7 / len(typed))))
        return window(img[typed[i]["f"]], 840, 1.0)
    if t < 12.2:
        k = (t - 10.4) / .6
        return window(img[send["f"]], lerp(840, 1440, k), 1.0, send["tap"], (t - 11.4) / .55)
    if t < 14.6:
        return window(img[done["f"]], 760, 1.0)
    return window(img[done["f"]], 760, lerp(1.0, 1.07, (t - 14.6) / .6))


pr = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-crf", "12", "-preset", "veryfast", "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
for i in range(int(17.2 * FPS)):
    pr.stdin.write(np.asarray(frame(i / FPS)).tobytes())
pr.stdin.close()
sys.exit(pr.wait())
