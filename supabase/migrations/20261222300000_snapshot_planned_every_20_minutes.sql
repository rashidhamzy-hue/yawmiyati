-- Session 19 (22 Dec 2026): less standing work for the small database server.
-- A prepared copy now answers for up to 30 minutes, so an unchanged store no longer needs a rebuild every 9 minutes
-- (the Saudi one takes about 20 seconds). It is planned every 20 minutes. Nothing else changes: a change still rebuilds
-- its store at the next minute, and so do the end of the day, an offer's start or end and a sync turning too old.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.public_snapshot_refresh(text)'::regprocedure);
  n := replace(d, $a$least(v_hard, now() + interval '10 minutes')$a$, $a$least(v_hard, now() + interval '20 minutes')$a$);
  if n = d then raise exception 'public_snapshot_refresh patch did not apply'; end if;
  execute n;
  d := pg_get_functiondef('public.public_snapshot_refresh_due()'::regprocedure);
  n := replace(d, $a$r.built_at < now() - interval '10 minutes'$a$, $a$r.built_at < now() - interval '20 minutes'$a$);
  if n = d then raise exception 'public_snapshot_refresh_due patch did not apply'; end if;
  execute n;
  d := pg_get_functiondef('public.public_read_health(text)'::regprocedure);
  n := replace(d, $a$s.built_at > now() - interval '15 minutes'$a$, $a$s.built_at > now() - interval '25 minutes'$a$);
  if n = d then raise exception 'public_read_health patch did not apply'; end if;
  execute n;
end $patch$;
