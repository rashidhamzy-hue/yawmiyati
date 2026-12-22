-- Rollback-only test for 20261222200000_snapshot_one_store_at_a_time.sql.
begin;
create temp table real_def as select pg_get_functiondef('public.public_snapshot_refresh(text)'::regprocedure) as d;
do $$
declare u uuid; out jsonb; n int; d text;
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 perform public.brain_set_release('ae', true); perform public.brain_set_release('sa', true);
 perform public.public_snapshot_refresh_due();
 if exists (select 1 from public.public_snapshot_changes) then raise exception 'changes left after a full run'; end if;

 -- 1. No time left after the first store: the oldest is rebuilt, the other waits and keeps its own copy of the change.
 update public.public_snapshot set built_at = now() - interval '2 minutes' where store_code = 'sa';
 update public.public_snapshot set built_at = now() - interval '1 minute' where store_code = 'ae';
 insert into public.public_snapshot_changes(soft) values (false);
 perform set_config('yawmiyati.snapshot_budget_s', '0', true);
 out := public.public_snapshot_refresh_due();
 if (select built_at from public.public_snapshot where store_code = 'sa') <> now() then raise exception 'the oldest was not rebuilt: %', out; end if;
 if (select built_at from public.public_snapshot where store_code = 'ae') = now() then raise exception 'ae did not wait: %', out; end if;
 if (select jsonb_agg(store_code) from public.public_snapshot_changes) is distinct from '["ae"]'::jsonb then raise exception 'wrong changes kept: %', (select jsonb_agg(to_jsonb(c)) from public.public_snapshot_changes c); end if;
 if public.public_snapshot_ok('ae') or not public.public_snapshot_ok('sa') then raise exception 'wrong store served'; end if;
 out := public.public_snapshot_refresh_due();
 if exists (select 1 from public.public_snapshot_changes) or not public.public_snapshot_ok('ae') then raise exception 'ae not finished by the next run: %', out; end if;
 perform set_config('yawmiyati.snapshot_budget_s', '', true);

 -- 2. A rebuild cut by the statement limit: noted, the change kept, the finished store kept, and a rest before the next try.
 select replace(r.d, 'FUNCTION public.public_snapshot_refresh(', 'FUNCTION public.snapshot_refresh_real(') into d from real_def r; execute d;
 execute $f$create or replace function public.public_snapshot_refresh(p_store text) returns jsonb language plpgsql security definer set search_path = '' as $x$
   begin if p_store = 'ae' then raise exception 'canceling statement due to statement timeout' using errcode = '57014'; end if;
   return public.snapshot_refresh_real(p_store); end $x$ $f$;
 update public.public_snapshot set built_at = now() - interval '2 minutes' where store_code = 'sa';
 update public.public_snapshot set built_at = now() - interval '1 minute' where store_code = 'ae';
 insert into public.public_snapshot_changes(soft) values (false);
 out := public.public_snapshot_refresh_due();
 if (select built_at from public.public_snapshot where store_code = 'sa') <> now() then raise exception 'the finished store was lost: %', out; end if;
 if (select last_error from public.public_snapshot where store_code = 'ae') not like 'statement limit:%' then raise exception 'the limit was not noted'; end if;
 if (select jsonb_agg(store_code) from public.public_snapshot_changes) is distinct from '["ae"]'::jsonb then raise exception 'the change of ae was lost'; end if;
 execute (select r.d from real_def r);
 out := public.public_snapshot_refresh_due();
 if public.public_snapshot_ok('ae') then raise exception 'ae did not rest: %', out; end if;
 update public.public_snapshot set last_error_at = now() - interval '4 minutes' where store_code = 'ae';
 out := public.public_snapshot_refresh_due();
 if not public.public_snapshot_ok('ae') or exists (select 1 from public.public_snapshot_changes) then raise exception 'ae not rebuilt after the rest: %', out; end if;
 if (select last_error from public.public_snapshot where store_code = 'ae') is not null then raise exception 'old error left'; end if;
end $$;
rollback;
