#!/usr/bin/env python3
"""Pictures for prepared products (session 22, 25 Dec 2026): scripts/picture-studio.py's cut-out, kept loaded in one process, plus
crop, erase and upscale (owner, 25 Dec, rule 4). Only Taager's own photos and video frames; nothing of the product is drawn or changed.

  pic.py serve                              loads the model once and answers on 127.0.0.1:8765 (one process for all helpers)
  pic.py raw <out.jpg> <photo> ...          contact sheet of the supplier photos, numbered, with their size (needs no server)
  pic.py big <out.jpg> <photo>              one photo, up to 1100 px, with a 10% grid to read crop and erase boxes from
  pic.py frames <out.jpg> <video.mp4>       sharp frames of a Taager video, with the ids to use as "photo"
  pic.py make <out.jpg> '<picture json>'    makes the picture and writes <out.jpg> (originals left, result right); prints what was measured

Picture JSON: {"parts":[{"photo":"<id>","crop":[x0,y0,x1,y1],"cut":"main|all|none","erase":[[x0,y0,x1,y1]],"n":1}]}
  crop, erase  fractions of the original photo (0 to 1), optional. crop takes one view out of a collage.
  cut          "main": the largest shape on white. "all": every shape on white. "none": the photo itself (cropped).
  erase        with a cut: these boxes are left out (text or a badge beside the product). With "none": filled from the plain background around.
  n            the same piece n times (a pack of n). Several parts stand side by side on white: a set, each piece from its own photo.
"""
import importlib.util, io, json, os, subprocess, sys, urllib.request
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("studio", os.path.join(HERE, "..", "picture-studio.py"))
st = importlib.util.module_from_spec(spec); spec.loader.exec_module(st)
PORT = 8765; TARGET = 1000; MAX_UP = 2.5

def piece(p):
    src = st.photo(p["photo"]); W, H = src.size
    x0, y0, x1, y1 = p.get("crop") or [0, 0, 1, 1]
    box = (round(x0 * W), round(y0 * H), round(x1 * W), round(y1 * H))
    im = src.crop(box); mode = p.get("cut", "main")
    er = [(max(0, round(a * W) - box[0]), max(0, round(b * H) - box[1]), round(c * W) - box[0], round(d * H) - box[1]) for a, b, c, d in p.get("erase") or []]
    if mode == "none":
        rgb = im.convert("RGB")
        if im.mode == "RGBA":
            rgb = Image.new("RGB", im.size, "white"); rgb.paste(im, (0, 0), im)
        if er:
            import cv2
            m = np.zeros((rgb.height, rgb.width), np.uint8)
            for a, b, c, d in er: m[max(0, b):max(0, d), max(0, a):max(0, c)] = 255
            rgb = Image.fromarray(cv2.inpaint(np.asarray(rgb)[..., ::-1].copy(), m, 7, cv2.INPAINT_TELEA)[..., ::-1])
        return rgb, None, {"px": max(rgb.size)}
    rgb = im.convert("RGB")
    if im.mode == "RGBA" and np.asarray(im)[..., 3].min() < 250: alpha = np.asarray(im)[..., 3].copy()
    else:
        from rembg import remove
        alpha = np.asarray(remove(rgb, session=st.session(), post_process_mask=True))[..., 3].copy()
    for a, b, c, d in er: alpha[max(0, b):max(0, d), max(0, a):max(0, c)] = 0
    alpha = st.clean(alpha)
    if mode == "main": alpha = st.largest(alpha)
    m = st.measure(alpha)
    if m.get("empty"): raise ValueError("nothing was cut out of " + p["photo"])
    a, b, c, d = m["box"]; bb = (max(0, a - 2), max(0, b - 2), min(rgb.width, c + 3), min(rgb.height, d + 3))
    return rgb.crop(bb), Image.fromarray(alpha).crop(bb), {"px": m["long_side"], "flags": m["flags"]}

def scale(im, k): return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)

def make(pic):
    got = [];
    for p in pic["parts"]:
        r = piece(p); got += [r] * int(p.get("n", 1))
    info = [g[2] for g in got]
    if len(got) == 1 and got[0][1] is None:
        im = got[0][0]; k = min(MAX_UP, max(1.0, TARGET / max(im.size)))
        if max(im.size) > st.MAX_SIDE: k = st.MAX_SIDE / max(im.size)
        res = scale(im, k) if k != 1 else im
        return res, {"parts": info, "up": round(k, 2), "side": max(res.size)}
    canvas = Image.new("RGB", (TARGET, TARGET), "white"); ups = []; gap = 36; room = TARGET * .92; best = None
    if len(got) == 1: rows = [[0]]; hs = [TARGET * st.FILL / max(1, got[0][0].width / got[0][0].height)]
    else:   # the pieces of a set: rows of equal height, as large as the square allows; the split that shows the pieces largest wins
        asp = [g[0].width / g[0].height for g in got]; n = len(got)
        for k in range(1, min(n, 4) + 1):
            q, r = divmod(n, k); cut = [q + (i < r) for i in range(k)]; rs = []; i = 0
            for c in cut: rs.append(list(range(i, i + c))); i += c
            h = [min((room - gap * (len(x) - 1)) / sum(asp[j] for j in x), (room - gap * (k - 1)) / k, TARGET * st.FILL) for x in rs]
            area = sum(np.log(asp[j] * h[y] ** 2) for y, x in enumerate(rs) for j in x)
            if best is None or area > best[0]: best = (area, rs, h)
        _, rows, hs = best
    y = (TARGET - sum(hs) - gap * (len(rows) - 1)) / 2
    for row, h in zip(rows, hs):
        x = (TARGET - sum(got[j][0].width / got[j][0].height * h for j in row) - gap * (len(row) - 1)) / 2
        for j in row:
            rgb, al, _ = got[j]; w = rgb.width / rgb.height * h; k = h / rgb.height; u = min(k, MAX_UP) if len(got) > 1 else k   # a small piece is never blown up past 2.5x
            ups.append(round(u, 2)); r = scale(rgb, u); a = scale(al, u) if al else None
            canvas.paste(r, (round(x + (w - r.width) / 2), round(y + (h - r.height) / 2)), a); x += w + gap
        y += h + gap
    return canvas, {"parts": info, "up": max(ups), "side": TARGET, "note": "over 2.5x enlarged: soft" if max(ups) > MAX_UP else ""}

def look(pic, out):
    res, info = make(pic); S = 640
    seen = []; [seen.append(p["photo"]) for p in pic["parts"] if p["photo"] not in seen]
    src = seen[:2]; sh = Image.new("RGB", (S * (len(src) + 1) + 12 * len(src), S), (225, 225, 225))
    for i, q in enumerate(src): sh.paste(st.fit(st.photo(q).convert("RGB"), S), (i * (S + 12), 0))
    sh.paste(st.fit(res, S), (len(src) * (S + 12), 0)); sh.save(out, quality=85); return info

def raw(out, ids):
    S = 330; ids = ids[:16]; cols = min(4, len(ids)); rows = -(-len(ids) // cols); sh = Image.new("RGB", (cols * (S + 6), rows * (S + 20)), "white"); d = ImageDraw.Draw(sh)
    for i, q in enumerate(ids):
        x, y = i % cols * (S + 6), i // cols * (S + 20)
        try: im = st.photo(q); s = f"{im.width}x{im.height}"; sh.paste(st.fit(im.convert("RGB"), S), (x, y))
        except Exception as e: s = "unreadable"
        d.rectangle([x, y, x + 22, y + 16], fill="black"); d.text((x + 5, y + 2), str(i + 1), fill="white"); d.text((x + 4, y + S + 3), f"{i+1}: {q[:8]} {s}", fill="black")
    sh.save(out, quality=80)

def main():
    c, *a = sys.argv[1:]
    if c == "serve":
        from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
        import threading
        lock = threading.Lock(); st.session()
        class Q(BaseHTTPRequestHandler):
            def do_POST(self):
                b = json.loads(self.rfile.read(int(self.headers["content-length"])))
                try:
                    with lock: r = look(b["pic"], b["out"])
                except Exception as e: r = {"error": str(e)[:300]}
                self.send_response(200); self.end_headers(); self.wfile.write(json.dumps(r).encode())
            def log_message(self, *x): pass
        ThreadingHTTPServer(("127.0.0.1", PORT), Q).serve_forever()
    elif c == "raw": raw(a[0], a[1:])
    elif c == "big":
        im = st.photo(a[1]).convert("RGB"); im.thumbnail((1100, 1100)); d = ImageDraw.Draw(im)
        for i in range(1, 10):
            for l in ([(im.width * i / 10, 0), (im.width * i / 10, im.height)], [(0, im.height * i / 10), (im.width, im.height * i / 10)]): d.line(l, fill=(255, 0, 255))
            d.text((im.width * i / 10 + 2, 2), f".{i}", fill=(255, 0, 255)); d.text((2, im.height * i / 10 + 2), f".{i}", fill=(255, 0, 255))
        im.save(a[0], quality=82)
    elif c == "frames":
        d = os.path.dirname(os.path.abspath(a[0])); st.frames(d, a[1]); os.replace(os.path.join(d, a[1] + ".frames.jpg"), a[0])
    elif c == "make":
        r = urllib.request.Request(f"http://127.0.0.1:{PORT}", json.dumps({"pic": json.loads(a[1]), "out": os.path.abspath(a[0])}).encode(), {"content-type": "application/json"})
        print(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(r, timeout=180).read().decode())
main() if __name__ == "__main__" else None
