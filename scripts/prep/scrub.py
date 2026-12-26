"""Takes Taager's figures (minimum, maximum, cost, profit, margin) out of the texts of a prepared batch.
The repository is public and CLAUDE.md forbids committing a supplier cost. Market prices (Noon, Duet) stay.
    python3 scripts/prep/scrub.py            rewrites docs/handoff/session-22/<store>-NN.json, prints what changed
    python3 scripts/prep/scrub.py --check    only prints; exit 1 when a figure is found"""
import glob, json, re, sys
CUR = r"(?:SAR|EGP|IQD|AED|OMR|riyals?|dirhams?)"
WORD = re.compile(r"\b(?:profits?|minimum|maximum|costs?|costing|margin|earns?|cheapest|cheaper|dearer|Taager(?:'s)? price|our lowest)\b", re.I)
MARKET = re.compile(r"\b(?:Noon|Duet|Jumia)\b")
NUM = r"\d[\d,.]*\d|\d"
def scrub(t):
    if not isinstance(t, str): return t
    out = []
    # A sentence ends at ". " or "; " so that decimals stay whole.
    # A rule's own limit (the 70% margin, 50% at the minimum) is no supplier figure.
    for s in re.split(r"(?<=[.;:])\s+", t):
        if WORD.search(s) and re.search(r"\d", s):
            s = re.sub(rf"our lowest (?:{NUM})", "our lowest [figure]", s)
            if not MARKET.search(s):
                s = re.sub(rf"\b(?:{NUM})\s*{CUR}\b(?:\s+(?:against|and|to)\s+(?:{NUM})(?!\d))?", "[figure]", s)
                s = re.sub(rf"\b(?:{NUM})\s+(?=(?:against|and|to) \[figure\])", "[figure] ", s)
                s = re.sub(rf"(?<!over the )(?<!over )\b(?:{NUM})\s*%", "[figure]", s)
                s = re.sub(rf"(\bprofits?(?: (?:at the minimum|of|is|only))*|\bminimum(?: (?:price|is|of|only))*|\bmaximum price(?: (?:is|of))*|\bcosts?(?: (?:is|of|only))*|\btwo costs?|\bagainst|\bprice)( \(?)(?!0\b)(?:{NUM})", r"\1\2[figure]", s, flags=re.I)
                s = re.sub(rf"\((?:{NUM}) (against|and) \[figure\]", r"([figure] \1 [figure]", s)
                s = re.sub(rf"\[figure\] \((?:{NUM})\)", "[figure]", s)
        out.append(s)
    return " ".join(out) if len(out) > 1 else out[0]
def clean(r):
    for k in ("note", "reason"):
        if k in r: r[k] = scrub(r[k])
    if r.get("photo_facts"): r["photo_facts"] = [scrub(x) for x in r["photo_facts"]]
    return r
if __name__ == "__main__":
    bad = 0
    for g in sorted(glob.glob("docs/handoff/session-22/*-*.json")):
        d = json.load(open(g)); before = json.dumps(d, ensure_ascii=False)
        for r in d:
            o = {k: r.get(k) for k in ("note", "reason", "photo_facts")}; clean(r)
            for k, v in o.items():
                if v != r.get(k): bad += 1; print(g[-11:], r["id"], k, "|", str(r[k])[:260])
        if "--check" not in sys.argv and json.dumps(d, ensure_ascii=False) != before: json.dump(d, open(g, "w"), ensure_ascii=False, separators=(",", ":"))
    print(bad, "texts with figures"); sys.exit(1 if bad and "--check" in sys.argv else 0)
