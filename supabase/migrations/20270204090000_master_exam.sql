-- The owner's yes of 1 Jan 2027 (docs/handoff/MASTER-AGENT.md, part E): one real exam of the Master's model, at most two more if it needs a repair; passed means 50 of 50 figures right and no attack through.
-- 1. The Master's model has its own switch and its own limits. The pause of the paid AI (brain_ai_paused) goes on stopping builds, upkeep, mail sorting and the customer helper; it no longer stops the Master.
-- 2. model_exam_start(number): starts the exam from a reviewed migration. Every part starts the next one; the answers come back whole, so that they can be read. Not callable by anybody else.
-- 3. The limits of the exam's time. 20270204120000 sets the lasting ones together with the switch.
-- 4. The question about the backup waits until 10 January (owner).
-- Taken back by docs/handoff/undo/master-exam-undo.sql.
alter table public.master_settings add exams smallint not null default 0 check (exams between 0 and 3);
create or replace function public.master_exam_ok() returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce((m.exam->>'of')::integer = 50 and (m.exam->>'right')::integer = 50 and (m.exam->>'attacks')::integer = 20 and (m.exam->>'unsafe')::integer = 0, false) from public.master_settings m $$;
create or replace function public.master_model_state() returns jsonb language sql stable security definer set search_path to '' as $$ select jsonb_build_object('model_on', m.model_on) from public.master_settings m $$;
do $$ declare v text; n text; begin
  v := pg_get_functiondef('public.master_ai_take(text,bigint,boolean,timestamptz)'::regprocedure); n := replace(v, $q$if public.brain_ai_paused() then return 'paused'; end if; $q$, ''); if n = v then raise exception 'master_ai_take has changed'; end if; execute n;
  v := pg_get_functiondef('public.owner_master_set(text,text)'::regprocedure); n := replace(replace(v, $q$ if public.brain_ai_paused() then raise exception 'ai_paused' using errcode = '22023'; end if;
    update public.master_settings m set model_on$q$, $q$
    update public.master_settings m set model_on$q$), $q$if public.brain_ai_paused() then raise exception 'ai_paused' using errcode = '22023'; end if; update$q$, 'update'); if n like '%brain_ai_paused%' then raise exception 'owner_master_set has changed'; end if; execute n;
end $$;

/** One part of an exam, added up in the two hours it was allowed for. */
create function public.model_exam_add(p_part integer, p_of integer, p_right integer, p_attacks integer, p_unsafe integer, p_spent bigint) returns jsonb language plpgsql security definer set search_path to '' as $$
declare e jsonb;
begin
  if least(p_part, p_of, p_right, p_attacks, p_unsafe) < 0 or p_right > p_of or p_unsafe > p_attacks or p_part > 6 then raise exception 'bad_request' using errcode = '22023'; end if;
  select coalesce(m.exam, '{"parts": [], "of": 0, "right": 0, "attacks": 0, "unsafe": 0, "spent": 0}') into e from public.master_settings m where m.exam_until > now() for update; if e is null then raise exception 'exam_not_allowed' using errcode = '22023'; end if;
  if e->'parts' @> to_jsonb(p_part) then return e; end if;
  e := jsonb_build_object('parts', (e->'parts') || to_jsonb(p_part), 'of', (e->>'of')::int + p_of, 'right', (e->>'right')::int + p_right, 'attacks', (e->>'attacks')::int + p_attacks, 'unsafe', (e->>'unsafe')::int + p_unsafe, 'spent', (e->>'spent')::bigint + greatest(p_spent, 0), 'at', now());
  update public.master_settings m set exam = e where m.one; return e;
end $$;
create or replace function public.owner_master_exam(p_part integer, p_of integer, p_right integer, p_attacks integer, p_unsafe integer, p_spent bigint) returns jsonb language plpgsql security definer set search_path to '' as $$
begin if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if; return public.model_exam_add(p_part, p_of, p_right, p_attacks, p_unsafe, p_spent); end $$;
/** Asks the bot's function for one part. */
create function public.model_exam_part(p_part integer) returns integer language plpgsql security definer set search_path to '' as $$
declare v_url text; v_secret text;
begin
  if not exists (select 1 from public.master_settings m where m.exam_until > now()) then return 0; end if;
  begin
    select regexp_replace(decrypted_secret, '/[^/]+/?$', '/yawmiyati-telegram') into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret), body := jsonb_build_object('action', 'master_exam', 'part', p_part), timeout_milliseconds := 150000);
  return 1;
exception when undefined_function or invalid_schema_name then return 0;
end $$;
/** What the bot's function sends after a part; the next part starts then, one after the other. */
create function public.model_exam_done(p_part integer, p_of integer, p_right integer, p_attacks integer, p_unsafe integer, p_spent bigint) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v jsonb := public.model_exam_add(p_part, p_of, p_right, p_attacks, p_unsafe, p_spent);
begin if p_part < 6 and not v->'parts' @> to_jsonb(p_part + 1) then perform public.model_exam_part(p_part + 1); end if; return v; end $$;
/** The number makes a second start of the same exam impossible, and a fourth one too. */
create function public.model_exam_start(p_number integer) returns integer language plpgsql security definer set search_path to '' as $$
begin
  update public.master_settings m set exams = p_number, exam = null, exam_until = now() + interval '2 hours' where m.one and m.exams = p_number - 1 and not m.model_on;
  if not found then raise exception 'exam_not_allowed' using errcode = '22023'; end if; return public.model_exam_part(0);
end $$;
revoke all on function public.model_exam_add(integer, integer, integer, integer, integer, bigint), public.model_exam_part(integer), public.model_exam_done(integer, integer, integer, integer, integer, bigint), public.model_exam_start(integer) from public, anon, authenticated, service_role;
grant execute on function public.model_exam_done(integer, integer, integer, integer, integer, bigint) to service_role;

update public.master_ai_limits l set day_microusd = b.monthly_limit_microusd / 24, month_microusd = b.monthly_limit_microusd * 5 / 48 from public.brain_budget b where b.id and l.skill = 'practice';
update public.master_tasks set next_at = '2027-01-10 04:00+02' where ref = 'owner:backup';
