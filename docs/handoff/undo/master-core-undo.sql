-- The Master Agent's state, tasks, decisions and skills, gone. Undoes supabase/migrations/20270203100000_master_core.sql. The newest undo file first (README.md).
-- Lost: its own tasks, decisions and outcomes. What the nightly rules and the owner did stays in the logs where it always was.
-- The empty role master_agent stays (a role belongs to the whole database server); it owns nothing and may do nothing afterwards.
do $$ begin if to_regclass('public.master_knowledge') is not null then raise exception 'undo master-learns first'; end if; end $$;
select cron.unschedule('yawmiyati-master');
drop trigger master_tap_done on public.owner_actions;
delete from public.owner_channel_outbox o using public.owner_actions a where a.id = o.action_id and a.type = 'master_ask';
delete from public.owner_actions where type = 'master_ask';
delete from public.owner_action_types where type = 'master_ask';
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'master\_%' or p.proname = 'business_state' or p.proname like 'owner\_master%') loop execute format('drop function %s', f.sig); end loop; end $$;
drop table public.master_state, public.master_outcomes, public.master_decisions, public.master_tasks, public.master_actions, public.master_skills, public.master_clock;
drop owned by master_agent;
