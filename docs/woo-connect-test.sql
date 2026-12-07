begin;
-- owner of sa (created by seed or here)
insert into auth.users(id, email) values ('00000000-0000-4000-8000-0000000000aa', 'owner@test') on conflict do nothing;
insert into public.dashboard_members(user_id, store_code) values ('00000000-0000-4000-8000-0000000000aa', 'sa') on conflict do nothing;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000aa","role":"authenticated"}', true), set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000aa', true);
do $$ declare s jsonb; t uuid; ok boolean; c jsonb; begin
  s := public.woo_connect_start('sa'); t := (s->>'token')::uuid;
  assert s->>'site_url' = 'https://ops-sa.yawmiyati.shop', 'site url';
  -- wrong market, malformed key: refused
  assert not public.woo_connect_finish('ae', t, 'ck_' || repeat('a', 40), 'cs_' || repeat('b', 40), 'read_write'), 'other market refused';
  assert not public.woo_connect_finish('sa', t, 'ck_bad', 'cs_' || repeat('b', 40), 'read_write'), 'bad key refused';
  ok := public.woo_connect_finish('sa', t, 'ck_' || repeat('a', 40), 'cs_' || repeat('b', 40), 'read_write');
  assert ok, 'accepted';
  assert not public.woo_connect_finish('sa', t, 'ck_' || repeat('c', 40), 'cs_' || repeat('d', 40), 'read_write'), 'token used once';
  -- WooCommerce posts the same key twice: the repeat is answered ok, nothing changes
  assert public.woo_connect_finish('sa', t, 'ck_' || repeat('a', 40), 'cs_' || repeat('b', 40), 'read_write'), 'same key repeat ok';
  update public.woo_connect_requests set used_at = now() - interval '6 minutes' where token = t;
  assert not public.woo_connect_finish('sa', t, 'ck_' || repeat('a', 40), 'cs_' || repeat('b', 40), 'read_write'), 'late repeat refused';
  c := public.woo_credentials('sa');
  assert c->>'url' = 'https://ops-sa.yawmiyati.shop' and c->>'key' = 'ck_' || repeat('a', 40) and c->>'secret' = 'cs_' || repeat('b', 40), 'stored';
  assert (public.woo_connection_status('sa')->>'connected')::boolean, 'status';
  assert public.woo_credentials('ae') is null, 'no ae';
  -- a second link replaces the key
  t := (public.woo_connect_start('sa')->>'token')::uuid;
  assert public.woo_connect_finish('sa', t, 'ck_' || repeat('e', 40), 'cs_' || repeat('f', 40), 'read_write'), 'relink';
  assert public.woo_credentials('sa')->>'key' = 'ck_' || repeat('e', 40), 'replaced';
end $$;
do $$ begin assert public.owner_store_taager_ids('sa') is not null, 'pick list answers'; end $$;
-- non-member refused
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000bb","role":"authenticated"}', true), set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000bb', true);
do $$ begin
  begin perform public.woo_connect_start('sa'); raise exception 'should have failed'; exception when insufficient_privilege then null; end;
  begin perform public.owner_store_taager_ids('sa'); raise exception 'should have failed'; exception when insufficient_privilege then null; end;
end $$;
rollback;
