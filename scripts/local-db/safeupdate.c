/* What Supabase loads for every connection of its API ("safeupdate"): an UPDATE or DELETE without WHERE is refused, inside functions too.
   For the practice copy only (scripts/local-db/run.sh). Same rule, same message and same code (21000) as the real one. */
#include "postgres.h"
#include "fmgr.h"
#include "nodes/parsenodes.h"
#include "nodes/primnodes.h"
#include "parser/analyze.h"

PG_MODULE_MAGIC;
void _PG_init(void);
static post_parse_analyze_hook_type previous = NULL;

static void check_query(Query *query)
{
	ListCell   *l;

	if (query->hasModifyingCTE)
		foreach(l, query->cteList)
		{
			Node	   *q = ((CommonTableExpr *) lfirst(l))->ctequery;

			if (IsA(q, Query))
				check_query((Query *) q);
		}
	if ((query->commandType == CMD_UPDATE || query->commandType == CMD_DELETE) && query->jointree->quals == NULL)
		ereport(ERROR, (errcode(ERRCODE_CARDINALITY_VIOLATION), errmsg("%s requires a WHERE clause", query->commandType == CMD_UPDATE ? "UPDATE" : "DELETE")));
}

static void on_analyze(ParseState *pstate, Query *query, JumbleState *jstate)
{
	if (previous)
		previous(pstate, query, jstate);
	check_query(query);
}

void _PG_init(void)
{
	previous = post_parse_analyze_hook;
	post_parse_analyze_hook = on_analyze;
}
