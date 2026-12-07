-- Session 9 (7 Dec 2026): ONE switch for "AI spend is paused". The nightly loop was believed to need no AI, but it
-- reviews every page changed since its last review (up to 25 a store), rewrites up to 3 and refreshes old shop
-- prices: on 7 Dec it spent about $0.50 that way, and after a day of hand fixes it would have reviewed and rewritten
-- them. The switch is the scheduled smoke test's job (`yawmiyati-brain-smoke`): while that job is switched off the
-- nightly loop makes no paid call and a brain deploy skips its smoke test. Switch the job on again to resume.
create or replace function public.brain_ai_paused() returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v boolean;
begin
  if not exists (select 1 from pg_namespace where nspname = 'cron') then return false; end if;
  execute 'select bool_and(not active) from cron.job where jobname = ''yawmiyati-brain-smoke''' into v;
  return coalesce(v, false);
exception when undefined_table or undefined_column or insufficient_privilege then return false;
end $$;
revoke all on function public.brain_ai_paused() from public, anon;
grant execute on function public.brain_ai_paused() to authenticated, service_role;

-- The nightly loop leaves a health record per store (one line per step). /admin shows the latest record that is the
-- store's own or belongs to no store (the smoke test after a deploy).
alter table public.brain_health add column if not exists store_code text;
do $$
declare f regprocedure := 'public.owner_home(text)'::regprocedure; d text;
  old_line constant text := 'from public.brain_health h order by h.checked_at desc limit 1';
  new_line constant text := 'from public.brain_health h where h.store_code is null or h.store_code = p_store order by h.checked_at desc limit 1';
begin
  d := pg_get_functiondef(f);
  if position(new_line in d) > 0 then return; end if;
  if (length(d) - length(replace(d, old_line, ''))) / length(old_line) <> 1 then raise exception 's9: owner_home health anchor not found once'; end if;
  execute replace(d, old_line, new_line);
end $$;
