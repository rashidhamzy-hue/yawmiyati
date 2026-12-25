-- Fable site session (25 Dec 2026): the Supabase egress quota is nearly used up until it resets on 29 Dec.
-- An unchanged store is rebuilt every 60 minutes instead of every 20, and a prepared copy answers for up to 70 minutes
-- instead of 30. Nothing else changes: a change (a price, a product hidden for stock or the order site, an offer's
-- start or end, the end of the day) still rebuilds its store at the next minute.
-- TO REVERT (29 Dec): docs/handoff/revert-egress-2026-12-29.sql puts 20, 30 and 25 minutes back.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.public_snapshot_refresh(text)'::regprocedure);
  n := replace(d, $a$least(v_hard, now() + interval '20 minutes')$a$, $a$least(v_hard, now() + interval '60 minutes')$a$);
  if n = d then raise exception 'public_snapshot_refresh patch did not apply'; end if;
  execute n;
  d := pg_get_functiondef('public.public_snapshot_refresh_due()'::regprocedure);
  n := replace(d, $a$r.built_at < now() - interval '20 minutes'$a$, $a$r.built_at < now() - interval '60 minutes'$a$);
  if n = d then raise exception 'public_snapshot_refresh_due patch did not apply'; end if;
  execute n;
  d := pg_get_functiondef('public.public_snapshot_fresh(text)'::regprocedure);
  n := replace(d, $a$s.built_at > now() - interval '30 minutes'$a$, $a$s.built_at > now() - interval '70 minutes'$a$);
  if n = d then raise exception 'public_snapshot_fresh patch did not apply'; end if;
  execute n;
  d := pg_get_functiondef('public.public_read_health(text)'::regprocedure);
  n := replace(d, $a$s.built_at > now() - interval '25 minutes'$a$, $a$s.built_at > now() - interval '65 minutes'$a$);
  if n = d then raise exception 'public_read_health patch did not apply'; end if;
  execute n;
end $patch$;
