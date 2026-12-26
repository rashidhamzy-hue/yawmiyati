#!/usr/bin/env python3
"""The repository is public: no new commit may hold a Taager cost, minimum or maximum price, or profit (owner, 26 Dec 2026).
Reads only the ADDED lines of documents, data files and migrations, so older text does not fail a new change.
    python3 scripts/check-supplier-figures.py --staged        before every commit (what is about to be committed)
    python3 scripts/check-supplier-figures.py <base commit>   in CI: everything the change adds to that commit
    python3 scripts/check-supplier-figures.py selftest
Our own selling prices, market prices (Noon, Duet, Jumia) and the rules' limits (the US$5 floor, the 40% limit) are allowed.
Made-up figures in the rollback-only SQL tests (docs/*-test.sql) are not read. It prints the file and line number, never the figure: CI logs are public too."""
import re, subprocess, sys
CUR = r"(?:SAR|EGP|IQD|AED|OMR|USD|US\$|\$|riyals?|dirhams?|ريال|درهم|جنيه|دينار)"
NUM = r"\d[\d,.]*"
MONEY = rf"(?:{CUR}\s*{NUM}|{NUM}\s*{CUR})"
WHAT = r"(?:Taager(?:'s|’s)?\s+(?:own\s+)?(?:(?:lowest|minimum|maximum|min|max)\s+)?(?:price|cost|minimum|maximum|profit)|(?:supplier|unit|wholesale)\s+(?:cost|price)|(?:minimum|maximum|min\.?|max\.?)\s+price|costs?\s+(?:us|at\s+Taager)|profit\s+(?:at\s+the\s+minimum|of|is))"
# "Taager's minimum (59 SAR)", "minimum price 59 SAR", "costs us 41 SAR"; the figure within a few words of the term
# or any sum in a sentence about Taager's price, the minimum, the profit or what a thing costs; or a figure right after "minimum" or "profit"
BROAD = re.compile(r"\b(?:minimum|maximum|profits?|supplier|Taager(?:'s|’s)? (?:price|minimum|maximum)|cheapest at Taager|costs?|margin)\b", re.I)
NEAR = re.compile(r"\b(?:Taager(?:'s|’s)? (?:price|minimum|maximum|cost)|profit at the minimum|(?:over|above|at) the minimum)\s*(?:is|of|:|=|\()+\s*[1-9]", re.I)
SUM = re.compile(MONEY, re.I)
TEXT = [re.compile(rf"\b{WHAT}[^.;|\d]{{0,30}}{MONEY}", re.I), re.compile(rf"{MONEY}[^.;|\d]{{0,12}}\b{WHAT}", re.I)]
# data: "cost_minor": 4100, 'profit': 12, "taager_min": 59
KEY = re.compile(r"[\"'](?:cost|unit_cost|supplier_cost|cost_minor|supplier_cost_minor|profit|profit_minor|taager_(?:price|min|max|cost|profit)\w*|min_price\w*|max_price\w*|minPrice|maxPrice|supplier_price\w*)[\"']\s*:\s*[\"']?[1-9]")
MARKET = re.compile(r"\b(?:Noon|Duet|Jumia)\b"); RULE = re.compile(r"\bfloor\b|\bdelivery\b|التوصيل", re.I)
FILES = re.compile(r"^(?:docs/|supabase/migrations/|scripts/prep/|README|CLAUDE)|\.(?:md|csv|tsv)$")
def bad(line):
    if KEY.search(line): return True
    for s in re.split(r"(?<=[.;|])\s+", line):
        if RULE.search(s) or MARKET.search(s): continue
        if any(t.search(s) for t in TEXT) or NEAR.search(s) or (BROAD.search(s) and SUM.search(s)): return True
    return False
def added(args):
    f, n = None, 0
    for l in subprocess.run(["git", "diff", "--unified=0", "--no-color", *args], capture_output=True, check=True).stdout.decode("utf8", "replace").split("\n"):
        if l.startswith("+++ "): f = l[6:] if l.startswith("+++ b/") else None
        elif l.startswith("@@"): n = int(re.search(r"\+(\d+)", l)[1])
        elif l.startswith("+") and f:
            if FILES.search(f) and not f.endswith("-test.sql"): yield f, n, l[1:]
            n += 1
def selftest():
    for t in ("Taager's minimum price is 59 SAR", "minimum price 1,200 EGP", '{"cost_minor": 4100}', "it costs us US$12", "Taager's minimum is 45 AED", '"profit": 12', "41 SAR supplier cost", "a dearer Taager price (165 against 135 SAR)", "Taager profit at the minimum (310) is low"): assert bad(t), t
    for t in ("sold at 79 SAR (about US$21)", "Profit floor per delivered order: US$5 in Saudi", "more than 40% over Taager's minimum", "Noon sells it for 59 SAR", '{"price_minor": 7900}', "Taager's minimum [figure]", "'cost_minor', (c.addon->>'cost_minor')::bigint"): assert not bad(t), t
    print("selftest ok")
if __name__ == "__main__":
    if sys.argv[1:] == ["selftest"]: selftest(); sys.exit()
    if len(sys.argv) != 2: sys.exit(__doc__)
    hits = [(f, n) for f, n, l in added(["--cached"] if sys.argv[1] == "--staged" else [sys.argv[1], "HEAD"]) if bad(l)]
    for f, n in hits: print(f"{f}:{n} looks like a Taager cost, minimum price or profit")
    print(len(hits), "added lines with supplier figures"); sys.exit(1 if hits else 0)
