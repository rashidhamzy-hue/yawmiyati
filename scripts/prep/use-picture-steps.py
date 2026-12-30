"""Puts the picture decisions of docs/handoff/pictures-for-good/decisions.json into the prepared pages of session 22 (run after the merge, before "Part G").

  python3 scripts/prep/use-picture-steps.py check    what would change (writes nothing)
  python3 scripts/prep/use-picture-steps.py write    changes docs/handoff/session-22/<store>-NN.json

A step 4 picture makes the product not featured with the reason "weak_main_picture"; a better picture takes that reason away. Running it twice changes nothing."""
import glob, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WEAK = "weak_main_picture"

def use(row, e):
    """The prepared decision with the picture and the step judged here; None when nothing changes."""
    if row.get("decision") != "in" or not e.get("step"):
        return None
    new = {**row, "picture": {**row["picture"], **e["picture"], "step": e["step"]}}
    why = [w for w in row.get("why") or [] if w != WEAK] + ([WEAK] if e["step"] == 4 else [])
    new["why"] = why
    # The flag goes only when the weak picture was its only reason.
    new["not_featured"] = True if e["step"] == 4 else bool(row.get("not_featured")) and (bool(why) or WEAK not in (row.get("why") or []))
    return None if new == {**row, "why": row.get("why") or [], "not_featured": bool(row.get("not_featured"))} else new

def selftest():
    row = {"id": 1, "decision": "in", "picture": {"parts": [{"photo": "a"}], "alt": "x"}, "why": [WEAK], "not_featured": True}
    better = use(row, {"step": 1, "picture": {"parts": [{"photo": "b"}], "alt": "y"}})
    assert better["not_featured"] is False and better["why"] == [] and better["picture"]["parts"][0]["photo"] == "b"
    assert use(better, {"step": 1, "picture": {"parts": [{"photo": "b"}], "alt": "y"}}) is None
    weak = use({**row, "why": [], "not_featured": False}, {"step": 4, "picture": row["picture"]})
    assert weak["not_featured"] is True and weak["why"] == [WEAK]
    kept = use({**row, "why": ["off_shelves", WEAK]}, {"step": 2, "picture": row["picture"]})
    assert kept["not_featured"] is True and kept["why"] == ["off_shelves"]
    assert use({**row, "decision": "out"}, {"step": 4, "picture": row["picture"]}) is None
    print("selftest: 5 checks ok")

def main(write):
    want = {(e["store"], e["product_id"]): e for e in json.loads((ROOT / "docs/handoff/pictures-for-good/decisions.json").read_text())}
    n = 0
    for f in sorted(glob.glob(str(ROOT / "docs/handoff/session-22/*.json"))):
        m = re.fullmatch(r"(sa|ae|om|eg|iq)-\d+\.json", Path(f).name)
        rows = json.loads(Path(f).read_text()) if m else None
        if not isinstance(rows, list):
            continue
        hit = 0
        for i, r in enumerate(rows):
            new = use(r, want.get((m[1], r.get("id")), {}))
            if new:
                rows[i] = new; hit += 1
                print(Path(f).name, r["id"], "step", new["picture"]["step"], "not featured" if new["not_featured"] else "", "new picture" if new["picture"]["parts"] != r["picture"]["parts"] else "")
        n += hit
        if hit and write:
            Path(f).write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
    print(n, "prepared products", "changed" if write else "would change")

if __name__ == "__main__":
    a = sys.argv[1] if len(sys.argv) > 1 else ""
    if a == "selftest": selftest()
    elif a in ("check", "write"): main(a == "write")
    else: sys.exit(__doc__)
