-- One local owner for every store, so the rollback-only tests (which look for "a staging owner") run locally too.
insert into auth.users(id, email) values ('00000000-0000-4000-8000-000000000001', 'owner@local.test') on conflict do nothing;
insert into public.dashboard_members(user_id, store_code)
select '00000000-0000-4000-8000-000000000001', s.code from public.stores s on conflict do nothing;
