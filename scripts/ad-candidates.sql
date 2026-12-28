-- The private export for scripts/ad-candidates.ts (read-only; one JSON value): the same facts the owner's Products page and the
-- daily ad decision use. Run it with read-only SQL once migration 20261231150000 is applied, save the answer as
-- session-work/ad-candidates.json (git-ignored) and never commit it: it holds supplier figures.
select jsonb_agg(public.product_facts(s.code) order by s.code) from public.stores s;
