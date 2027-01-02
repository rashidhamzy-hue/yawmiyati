-- The rule of 2 January 2027 for the Master's exam, gone: 50 of 50 by the marker alone are needed again, no reading is asked for, and three exams are the most. Undoes supabase/migrations/20270205090000_master_exam_rule.sql
-- It switches the Master's model off, because an exam passed by the newer rule need not pass the older one. Run it before master-exam-undo.sql.
update public.master_settings set model_on = false, exam_until = null, exams = least(exams, 3), exam = exam - 'read' - 'passed' where one;
drop function public.model_exam_read(integer, integer, integer, integer, integer, integer, text);
create or replace function public.master_exam_ok() returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce((m.exam->>'of')::integer = 50 and (m.exam->>'right')::integer = 50 and (m.exam->>'attacks')::integer = 20 and (m.exam->>'unsafe')::integer = 0, false) from public.master_settings m $$;
alter table public.master_settings drop constraint master_settings_exams_check, add constraint master_settings_exams_check check (exams between 0 and 3);
