-- Session 6: side-by-side trials of two models on the same real products (page writing), so a cheaper model is adopted
-- only after its pages were read next to the current ones. Written by the server only; read by the owner in /admin.
create table if not exists public.brain_model_trials (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  store_code text not null references public.stores(code),
  kind text not null check (kind in ('content')),
  model text not null,
  source_run uuid,
  pages jsonb not null default '[]',
  cost_microusd bigint not null default 0 check (cost_microusd >= 0)
);
alter table public.brain_model_trials enable row level security;
revoke all on public.brain_model_trials from anon, authenticated;

create or replace function public.brain_model_trials_list(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at desc) from (select * from public.brain_model_trials where store_code = p_store order by created_at desc limit 6) t), '[]'::jsonb);
end $$;
revoke all on function public.brain_model_trials_list(text) from public, anon;
grant execute on function public.brain_model_trials_list(text) to authenticated;

-- The server starts a trial through the scheduler's own secret (never exposed to a browser or a workflow).
create or replace function public.brain_model_trial_kick(p_store text, p_model text, p_count integer default 5) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  if p_model !~ '^claude-[a-z0-9-]+$' or p_count not between 1 and 5 then raise exception 'invalid trial'; end if;
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
                        body := jsonb_build_object('store', p_store, 'action', 'model_trial', 'model', p_model, 'count', p_count), timeout_milliseconds := 150000);
  return 1;
end $$;
revoke all on function public.brain_model_trial_kick(text, text, integer) from public, anon, authenticated;
