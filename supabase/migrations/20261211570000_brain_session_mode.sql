-- Session mode (9 Dec 2026, owner: "I have a Max plan, use it to research, price and write the products").
-- A build with summary.build.session = true sends its research and page-writing requests here instead of to the paid
-- API (supabase/functions/_shared/brain/session.ts). A Claude session on the owner's Max plan reads the waiting requests,
-- answers each with the message content the API would have returned, and the "Brain session answers" workflow writes
-- the answers through brain_session_answer(). The build then carries on by itself (pricing, checks, publishing rules
-- are unchanged). Nothing here is billed: no row is written to brain_cost_ledger with a cost.
create table if not exists public.brain_session_requests (
  id bigserial primary key,
  batch_id text not null check (batch_id ~ '^session_[0-9a-f-]{36}$'),
  run_id uuid not null references public.brain_runs(id) on delete cascade,
  store_code text not null,
  custom_id text not null check (custom_id ~ '^[a-z]+_[0-9]+_[0-9]+$'),
  kind text not null,
  params jsonb not null,
  answer jsonb,
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  unique (batch_id, custom_id)
);
create index if not exists brain_session_requests_waiting on public.brain_session_requests (store_code, created_at) where answered_at is null;
create index if not exists brain_session_requests_run on public.brain_session_requests (run_id);
alter table public.brain_session_requests enable row level security;
revoke all on public.brain_session_requests from anon, authenticated;
grant select, insert, update on public.brain_session_requests to service_role;
grant usage, select on sequence public.brain_session_requests_id_seq to service_role;

-- One answer. It must be the API's message shape ({"content": [blocks]}) or a refusal ({"refused": "why"}); a request
-- is answered once (a second answer for the same request is ignored, so a re-sent file changes nothing).
create or replace function public.brain_session_answer(p_batch text, p_custom_id text, p_answer jsonb) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if coalesce(jsonb_typeof(p_answer), '') <> 'object'
     or coalesce(jsonb_typeof(p_answer->'content'), '') <> 'array' and coalesce(jsonb_typeof(p_answer->'refused'), '') <> 'string' then
    raise exception 'answer must be {"content": [...]} or {"refused": "..."}' using errcode = '22023';
  end if;
  update public.brain_session_requests set answer = p_answer, answered_at = now()
   where batch_id = p_batch and custom_id = p_custom_id and answered_at is null;
  return found;
end $$;
revoke all on function public.brain_session_answer(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_session_answer(text, text, jsonb) to service_role;

-- The session's two other moves, sent the same way as answers (files under control/ on the brain-session branch):
--   {"action": "start", "store": "sa", "product_ids": [...], "note": "..."}  a session build of exactly those products
--   {"action": "start", "store": "sa", "target": 100}  a session build that picks its products by the build's own rules
--   {"action": "publish", "store": "sa", "run_id": "...", "product_ids": [...] or null}
--     publishes the build's pages that have nothing to look at (brain_claude_publish: no checker issue, lead photo fine).
-- A store has one open build at a time, as with the owner's "Build" button.
create or replace function public.brain_session_control(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_store text := p->>'store'; v_ids bigint[]; v_run uuid; r jsonb; v_target integer;
begin
  if v_store is null or v_store not in ('sa', 'ae', 'om', 'eg', 'iq') then raise exception 'unknown store' using errcode = '22023'; end if;
  if jsonb_typeof(p->'product_ids') = 'array' then
    select array_agg(x::bigint) into v_ids from jsonb_array_elements_text(p->'product_ids') x where x ~ '^[0-9]{1,12}$';
  end if;
  if p->>'action' = 'start' then
    v_target := coalesce(cardinality(v_ids), case when p->>'target' ~ '^[0-9]{1,3}$' then (p->>'target')::integer end, 0);
    if v_target not between 1 and 200 then raise exception 'start needs 1 to 200 product_ids, or a target from 1 to 200' using errcode = '22023'; end if;
    if exists (select 1 from public.brain_runs where store_code = v_store and status in ('running', 'paused_budget')) then
      raise exception 'a build is already open for %', v_store using errcode = '22023';
    end if;
    insert into public.brain_runs(store_code, summary)
    values (v_store, jsonb_build_object('source', 'taager_api', 'note', left(coalesce(p->>'note', 'Session build'), 300),
      'build', jsonb_build_object('target', v_target, 'session', true) || case when v_ids is null then '{}'::jsonb else jsonb_build_object('product_ids', to_jsonb(v_ids)) end))
    returning id into v_run;
    return jsonb_build_object('started', v_run, 'target', v_target, 'chosen', v_ids is not null);
  elsif p->>'action' = 'publish' then
    v_run := (p->>'run_id')::uuid;
    if not exists (select 1 from public.brain_runs where id = v_run and store_code = v_store and (summary->'build'->>'session')::boolean) then
      raise exception 'not a session build of %', v_store using errcode = '22023';
    end if;
    r := public.brain_claude_publish(v_store, v_run, v_ids);
    return r;
  end if;
  raise exception 'unknown action' using errcode = '22023';
end $$;
revoke all on function public.brain_session_control(jsonb) from public, anon, authenticated;
grant execute on function public.brain_session_control(jsonb) to service_role;
