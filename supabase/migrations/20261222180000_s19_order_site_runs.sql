-- Session 19 (22 Dec 2026): the owner ran every "Taager add all" list, so the order-site check runs again in the three
-- stores not yet read today: Oman now, Iraq after 4 minutes, Saudi after 8 (one store at a time; each job removes itself).
select public.brain_daily_rerun('om');
do $$
declare s text; i integer := 0; t timestamp;
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'cron' and p.proname = 'schedule') then return; end if;
  foreach s in array array['iq', 'sa'] loop
    i := i + 1; t := (now() + make_interval(mins => 4 * i)) at time zone 'utc';
    execute 'select cron.schedule($1, $2, $3)' using 'yawmiyati-rerun-' || s,
      format('%s %s %s %s *', extract(minute from t)::int, extract(hour from t)::int, extract(day from t)::int, extract(month from t)::int),
      format('select public.brain_daily_rerun(%L);', s);
  end loop;
end $$;
