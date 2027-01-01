-- Undo of 20270131120000_quiet_mode.sql.
do $$
declare r record; v_new text; v_alter boolean := exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'cron' and p.proname = 'alter_job');
begin
  for r in select * from cron.job j where j.command like '% where not public.quiet_skip(%' loop
    v_new := regexp_replace(r.command, ' where not public\.quiet_skip\(.*$', '') || case when r.jobname in ('yawmiyati-ads', 'yawmiyati-ads-checks') then '' else ';' end;
    if v_alter then execute 'select cron.alter_job($1, command := $2)' using r.jobid, v_new; else execute 'update cron.job set command = $2 where jobid = $1' using r.jobid, v_new; end if;
  end loop;
end $$;
drop function public.quiet_skip(text, integer, timestamptz);
drop function public.quiet_work(text, timestamptz);
drop function public.quiet_now(timestamptz);
drop table public.quiet_mode;
