#!/usr/bin/env python3
"""From the prepared lists to a wave (session 22).
  wave.py sql <work> <store> <from> <count> <migration name>   writes supabase/migrations/<name>.sql calling brain_publish_prepared; best first;
                                                               products in docs/handoff/session-22/hold.json are left out and printed (delete a line there to release one)
  wave.py manifest <store> <NN>[,<NN>...] <name>               makes the final pictures of these batches here (~/.cache, never committed) and writes
                                                               docs/handoff/session-22/pictures/<name>.json: id, recipe, size and a 16x16 grey print of each
  wave.py reproduce <manifest.json> <out dir>                  used by the workflow "Studio pictures upload": makes each picture again from Taager's photo and
                                                               keeps it only when it is the approved one; prints one JSON line per picture with the checksums
A picture that is Taager's own photo unchanged (one photo, no crop, cut or erase, 500 px or more) keeps Taager's id; every other one gets a
studio id worked out from the store, the product and the recipe, so the same recipe always has the same address."""
import glob, hashlib, importlib.util, json, os, re, sys, uuid
import numpy as np
from PIL import Image
R = os.path.realpath(os.path.join(os.path.dirname(__file__), "..", "..")); SCORE = {"sa": .69, "ae": 1.04, "om": .52, "eg": .32, "iq": .34}
RAW = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpe?g|png|webp)")
def ready(store):
    out = [r for f in sorted(glob.glob(f"{R}/docs/handoff/session-22/{store}-*.json")) for r in json.load(open(f)) if r["decision"] == "in"]
    return sorted(out, key=lambda r: (bool(r.get("not_featured")), r["id"]))   # featured first, then by product number
def plain(r):
    p = r["picture"]["parts"]
    return len(p) == 1 and p[0].get("cut", "main") == "none" and not p[0].get("crop") and not p[0].get("erase") and p[0].get("n", 1) == 1 and RAW.fullmatch(p[0]["photo"]) and not r["picture"].get("small")
def pid(store, r):
    if plain(r): return r["picture"]["parts"][0]["photo"]
    return "studio-" + str(uuid.uuid5(uuid.NAMESPACE_URL, f"yawmiyati/{store}/{r['id']}/" + json.dumps(r["picture"]["parts"], sort_keys=True) + ("/rows" if sum(p.get("n", 1) for p in r["picture"]["parts"]) > 1 else ""))) + ".jpg"
def item(store, r, vid):
    first = pid(store, r); g = [x for x in dict.fromkeys(r.get("gallery") or []) if x != first and RAW.fullmatch(x)][:6]
    nums = sorted({float(x) if "." in x else int(x) for x in re.findall(r"\d+(?:\.\d+)?", " ".join(re.sub(r"الصور(?:ة|تان|تين)?\s*[\d و،,-]+:", " ", f) for f in r.get("photo_facts") or []))})
    return {"product_id": r["id"], "variation_id": vid, "price_minor": r["price_minor"], "not_featured": bool(r.get("not_featured")), "why": r.get("why") or [], "category": r["page"]["category"], "section_wanted": r.get("section_wanted"),
            "score": round(SCORE[store] * (.5 if r.get("not_featured") else 1), 2), "content": {k: v for k, v in r["page"].items() if k not in ("category", "image_alt")},
            "pictures": [{"id": first, "alt": r["picture"]["alt"]}] + [{"id": x, "alt": r["page"]["title"]} for x in g], "figures_ok": nums or None}
def grey(im): return im.convert("L").resize((16, 16), Image.BOX)
_pic = None
def write(e, out):
    global _pic
    if _pic is None:
        spec = importlib.util.spec_from_file_location("pic", os.path.join(os.path.dirname(os.path.realpath(__file__)), "pic.py")); _pic = importlib.util.module_from_spec(spec); spec.loader.exec_module(_pic)
    im = _pic.make({"parts": e["parts"]})[0].convert("RGB"); u = e["id"][7:-4]
    im.thumbnail((1200, 1200), Image.LANCZOS); im.save(f"{out}/{u}.jpg", "JPEG", quality=86, optimize=True, progressive=True)
    x = im.copy(); x.thumbnail((360, 360), Image.LANCZOS); x.save(f"{out}/{u}.360.jpg", "JPEG", quality=84, optimize=True, progressive=True)
    return im
def main():
    c, *a = sys.argv[1:]
    if c == "sql":
        w, store, a0, n, name = a[0], a[1], int(a[2]), int(a[3]), a[4]
        vid = {x["id"]: x["vid"] or 0 for x in json.load(open(f"{w}/wc/cat.json"))[store] if x["primary"]}
        hold = json.load(open(f"{R}/docs/handoff/session-22/hold.json")).get(store, {}); part = ready(store)[a0:a0 + n]
        for r in part:
            if str(r["id"]) in hold: print("held back:", r["id"], hold[str(r["id"])])
        its = [item(store, r, vid[r["id"]]) for r in part if str(r["id"]) not in hold]; body = json.dumps([{k: v for k, v in i.items() if v is not None} for i in its], ensure_ascii=False)
        assert "$wave$" not in body
        open(f"{R}/supabase/migrations/{name}.sql", "w").write(f"-- Session 22: prepared products for {store}, {len(its)} items. Pages and selling prices only.\nselect public.brain_publish_prepared('{store}', $wave${body}$wave$::jsonb, '{name}');\n"); print(len(its), "items")
    elif c == "manifest":
        store, nn, name = a; out = os.path.expanduser(f"~/.cache/yawmiyati-final/{name}"); os.makedirs(out, exist_ok=True); man = []
        for n in nn.split(","):
            for r in json.load(open(f"{R}/docs/handoff/session-22/{store}-{n}.json")):
                if r["decision"] == "in" and pid(store, r).startswith("studio-"):
                    e = {"id": pid(store, r), "product_id": r["id"], "parts": r["picture"]["parts"]}; im = write(e, out); man.append({**e, "size": list(im.size), "print": grey(im).tobytes().hex()})
        os.makedirs(f"{R}/docs/handoff/session-22/pictures", exist_ok=True); json.dump(man, open(f"{R}/docs/handoff/session-22/pictures/{name}.json", "w"), separators=(",", ":")); print(len(man), "pictures", out)
    elif c == "reproduce":
        os.makedirs(a[1], exist_ok=True); bad = 0
        for e in json.load(open(a[0])):
            try:
                im = write(e, a[1]); g = np.abs(np.asarray(grey(im)).astype(int) - np.frombuffer(bytes.fromhex(e["print"]), np.uint8).reshape(16, 16).astype(int))
                if max(abs(x - y) for x, y in zip(im.size, e["size"])) > 3 or g.mean() > 1.5 or g.max() > 24: raise ValueError(f"not the approved picture: size {im.size} vs {e['size']}, print mean {g.mean():.2f} max {g.max()}")
                u = e["id"][7:-4]; sha = lambda f: hashlib.sha256(open(f"{a[1]}/{f}", "rb").read()).hexdigest()
                print(json.dumps({"id": e["id"], "ok": True, "check": f"print mean {g.mean():.2f} max {g.max()}", "sha256": sha(u + ".jpg"), "sha256_360": sha(u + ".360.jpg")}), flush=True)
            except Exception as x: bad += 1; print(json.dumps({"id": e.get("id"), "ok": False, "why": str(x)[:200]}), flush=True)
        sys.exit(1 if bad else 0)
if __name__ == "__main__": main()
