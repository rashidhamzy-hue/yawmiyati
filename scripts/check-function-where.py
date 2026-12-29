#!/usr/bin/env python3
"""No function of the store may hold an UPDATE or DELETE without WHERE: calls through Supabase's API refuse it, so the function
fails there (29 Dec 2026, "Connect Telegram"). Reads every function of the practice copy (scripts/local-db/run.sh up) with
PostgreSQL's own parser, so a word inside a text or a comment is never mistaken for a statement. Needs: pip install pglast==8.9"""
import json, os, re, subprocess, sys
from pglast import parse_plpgsql, parse_sql
from pglast.visitors import Visitor


class Blanket(Visitor):
    def __init__(self): self.found = []
    def visit_UpdateStmt(self, ancestors, node): self.look("UPDATE", node)
    def visit_DeleteStmt(self, ancestors, node): self.look("DELETE", node)
    def look(self, word, node):
        if node.whereClause is None: self.found.append(f"{word} {node.relation.relname}")


def expressions(tree):
    if isinstance(tree, dict):
        for key, value in tree.items():
            if key == "PLpgSQL_expr": yield value["query"], value.get("parseMode", 0)
            else: yield from expressions(value)
    elif isinstance(tree, list):
        for value in tree: yield from expressions(value)


def blanket(language, source, definition):
    """Every UPDATE or DELETE without WHERE in one function, those inside a WITH too."""
    look = Blanket()
    if language == "sql": look(parse_sql(source))
    else:
        for query, mode in expressions(parse_plpgsql(definition)):
            if mode == 0: look(parse_sql(query))
    # A statement put together as text is only seen when it is one plain text.
    for text in re.findall(r"\bexecute\s+'((?:update|delete)\s(?:[^']|'')*)'", source, re.I):
        if not re.search(r"\bwhere\b", text, re.I): look.found.append("EXECUTE " + text[:60])
    return look.found


def main():
    # It must find one before its silence means anything.
    probe = "create function f() returns void language plpgsql as $$ begin with d as (delete from a returning 1) select 1 from d where true; update b set x = 'where'; update c set x = 1 where y; end $$"
    if blanket("plpgsql", "", probe) != ["DELETE a", "UPDATE b"]: sys.exit("FAILED: this check does not see an UPDATE without WHERE: " + str(blanket("plpgsql", "", probe)))
    sql = ("select json_agg(json_build_object('f', p.oid::regprocedure::text, 'l', l.lanname, 's', p.prosrc, 'd', case when l.lanname = 'plpgsql' then pg_get_functiondef(p.oid) end)) "
           "from pg_proc p join pg_language l on l.oid = p.prolang where p.pronamespace = 'public'::regnamespace and l.lanname in ('sql', 'plpgsql')")
    out = subprocess.run(["psql", "-h", "127.0.0.1", "-p", os.environ.get("YAW_PGPORT", "54329"), "-U", "postgres", "-d", "yawmiyati", "-v", "ON_ERROR_STOP=1", "-Atc", sql], capture_output=True, text=True, check=True).stdout
    rows = json.loads(out); bad = [(r["f"], x) for r in rows for x in blanket(r["l"], r["s"], r["d"]) if not (r["f"] == "owner_channel_proof()" and x.startswith("EXECUTE"))]  # that one tries the refusal itself
    for name, what in bad: print(f"{name}: {what} without WHERE")
    print(f"{len(rows)} functions read, {len(bad)} statements without WHERE")
    sys.exit(1 if bad or len(rows) < 400 else 0)


main()
