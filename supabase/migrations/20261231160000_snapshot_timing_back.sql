-- ON HOLD (owner, 29 December 2026): DO NOT APPLY until the store refresh is faster and the owner says yes. See CLAUDE.md, section 2.
-- 29 December 2026, step 11 of docs/handoff/ADS-SOCIAL-2026-12-28.md: the allowance has reset, so the snapshot timing goes back.
-- Revert of supabase/migrations/20261225050000_egress_snapshot_every_60_minutes.sql.
-- Also put docs/public-snapshot-test.sql line 87 back to '31 minutes' (docs/snapshot-holds-test.sql line 67 may stay at 2 hours).
-- On or after 29 Dec 2026: copy this file into supabase/migrations/ with a new timestamp and apply it with Staging SQL.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.public_snapshot_refresh(text)'::regprocedure);
  n := replace(d, $a$least(v_hard, now() + interval '60 minutes')$a$, $a$least(v_hard, now() + interval '20 minutes')$a$);
  if n = d then raise exception 'public_snapshot_refresh patch did not apply'; end if;
  execute n;
  d := pg_get_functiondef('public.public_snapshot_refresh_due()'::regprocedure);
  n := replace(d, $a$r.built_at < now() - interval '60 minutes'$a$, $a$r.built_at < now() - interval '20 minutes'$a$);
  if n = d then raise exception 'public_snapshot_refresh_due patch did not apply'; end if;
  execute n;
  d := pg_get_functiondef('public.public_snapshot_fresh(text)'::regprocedure);
  n := replace(d, $a$s.built_at > now() - interval '70 minutes'$a$, $a$s.built_at > now() - interval '30 minutes'$a$);
  if n = d then raise exception 'public_snapshot_fresh patch did not apply'; end if;
  execute n;
  d := pg_get_functiondef('public.public_read_health(text)'::regprocedure);
  n := replace(d, $a$s.built_at > now() - interval '65 minutes'$a$, $a$s.built_at > now() - interval '25 minutes'$a$);
  if n = d then raise exception 'public_read_health patch did not apply'; end if;
  execute n;
end $patch$;
