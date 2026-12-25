#!/usr/bin/env python3
"""From the prepared lists to a wave (session 22).
  wave.py sql <work> <store> <from> <count> <migration name>   writes supabase/migrations/<name>.sql calling brain_publish_prepared; best first
  wave.py pictures <out dir> <store> [<from> <count>]          makes the final pictures (<uuid>.jpg up to 1200 px and <uuid>.360.jpg) and manifest.jsonl
A picture that is Taager's own photo unchanged (one photo, no crop, cut or erase, 500 px or more) keeps Taager's id; every other one gets a
studio id worked out from the store, the product and the recipe, so the same recipe always has the same address."""
import glob, hashlib, importlib.util, io, json, os, re, sys, uuid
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
    return "studio-" + str(uuid.uuid5(uuid.NAMESPACE_URL, f"yawmiyati/{store}/{r['id']}/" + json.dumps(r["picture"]["parts"], sort_keys=True))) + ".jpg"
def item(store, r, vid):
    first = pid(store, r); g = [x for x in dict.fromkeys(r.get("gallery") or []) if x != first and RAW.fullmatch(x)][:6]
    nums = sorted({float(x) if "." in x else int(x) for x in re.findall(r"\d+(?:\.\d+)?", " ".join(re.sub(r"الصور(?:ة|تان|تين)?\s*[\d و،,-]+:", " ", f) for f in r.get("photo_facts") or []))})
    return {"product_id": r["id"], "variation_id": vid, "price_minor": r["price_minor"], "not_featured": bool(r.get("not_featured")), "why": r.get("why") or [], "category": r["page"]["category"], "section_wanted": r.get("section_wanted"),
            "score": round(SCORE[store] * (.5 if r.get("not_featured") else 1), 2), "content": {k: v for k, v in r["page"].items() if k not in ("category", "image_alt")},
            "pictures": [{"id": first, "alt": r["picture"]["alt"]}] + [{"id": x, "alt": r["page"]["title"]} for x in g], "figures_ok": nums or None}
def main():
    c, *a = sys.argv[1:]
    if c == "sql":
        w, store, a0, n, name = a[0], a[1], int(a[2]), int(a[3]), a[4]
        vid = {x["id"]: x["vid"] or 0 for x in json.load(open(f"{w}/wc/cat.json"))[store] if x["primary"]}
        its = [item(store, r, vid[r["id"]]) for r in ready(store)[a0:a0 + n]]; body = json.dumps([{k: v for k, v in i.items() if v is not None} for i in its], ensure_ascii=False)
        assert "$wave$" not in body
        open(f"{R}/supabase/migrations/{name}.sql", "w").write(f"-- Session 22: prepared products for {store}, {len(its)} items. Pages and selling prices only.\nselect public.brain_publish_prepared('{store}', $wave${body}$wave$::jsonb, '{name}');\n"); print(len(its), "items")
    elif c == "pictures":
        spec = importlib.util.spec_from_file_location("pic", os.path.join(os.path.dirname(os.path.realpath(__file__)), "pic.py")); pic = importlib.util.module_from_spec(spec); spec.loader.exec_module(pic)
        out, store = a[:2]; rows = ready(store); rows = rows[int(a[2]):int(a[2]) + int(a[3])] if len(a) > 2 else rows; os.makedirs(out, exist_ok=True)
        with open(f"{out}/manifest.jsonl", "a") as mf:
            for r in rows:
                q = pid(store, r)
                if not q.startswith("studio-"): continue
                u = q[7:-4]
                if os.path.exists(f"{out}/{u}.360.jpg"): continue
                im, _ = pic.make(r["picture"]); im = im.convert("RGB"); line = {"id": q, "product_id": r["id"], "ok": True}
                for suffix, side in (("", 1200), (".360", 360)):
                    x = im.copy(); x.thumbnail((side, side), pic.Image.LANCZOS); b = io.BytesIO(); x.save(b, "JPEG", quality=86 if side > 400 else 82, optimize=True, progressive=True)
                    open(f"{out}/{u}{suffix}.jpg", "wb").write(b.getvalue()); line["sha256" + ("_360" if suffix else "")] = hashlib.sha256(b.getvalue()).hexdigest()
                mf.write(json.dumps(line) + "\n")
main()
