# AGENTS.md

Read `CLAUDE.md`: it is the current guide (architecture, what is on and off, rules, where things are, how sessions work).

Rules that never change:
- Yawmiyati only. Do not touch any other project, account or database.
- Never force-push or rewrite published history. Do not edit generated files (`src/routeTree.gen.ts`).
- Never put a secret in the repository or in a `VITE_` variable.
- Database changes are versioned files in `supabase/migrations/`, applied in order with the Staging SQL workflow.
- Spending money, real orders, contacting Taager, DNS changes and launch switches need the owner's explicit yes.
