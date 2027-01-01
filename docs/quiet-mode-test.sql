-- Rollback-only test for 20270131120000_quiet_mode.sql: slow only while nothing can happen, awake by itself, and every slowed job's own words still run.
begin;
do $$
declare t timestamptz := date_trunc('hour', now()) + interval '7 minutes'; r record; n integer; p text; w text[] := '{}'; v_id bigint;
begin
 -- Everything that could wake it is set aside, inside the test only.
 alter table public.stores disable trigger user;
 update public.stores set checkout_enabled = false where true; update public.launch_windows set closed_at = now() where closed_at is null; update public.sync_rhythm set opening_at = null where true;
 delete from public.order_copies where true; delete from public.owner_order_moves where true; update public.order_quality_queue set status = 'released' where status = 'waiting'; update public.store_orders set created_at = now() - interval '9 days' where created_at > now() - interval '3 days';
 update public.owner_channel_outbox set sent_at = now() where sent_at is null; delete from public.owner_channel_problems where opened_at is null; update public.watch_state set ok = true where ok is false; update public.quiet_mode set enabled = true, every_minutes = 30 where one;
 if not public.quiet_now(t) or not public.quiet_skip('owner-channel', 1, t) then raise exception 'not quiet with every store closed'; end if;
 -- Two turns an hour, for every rhythm.
 foreach n in array array[1, 2, 5, 10] loop
  if (select count(*) from generate_series(0, 59, n) m where not public.quiet_skip('order-safety', n, date_trunc('hour', t) + make_interval(mins => m + case n when 10 then 7 when 2 then 1 else 0 end))) <> 2 then raise exception 'step %: not two turns an hour', n; end if;
 end loop;
 -- Work of its own.
 insert into public.owner_channel_outbox(kind, via, dedupe, payload, send_after) values ('test', 'telegram', 'quiet-test', '{}', t - interval '1 minute');
 if public.quiet_skip('owner-channel', 1, t) then raise exception 'a message waits half an hour'; end if;
 if not public.quiet_skip('support', 2, t) then raise exception 'one job''s work wakes the others'; end if;
 update public.owner_channel_outbox set sent_at = now() where sent_at is null; insert into public.owner_channel_problems(key, kind, detail, bad, seen_at) values ('quiet-test', 'store_down', '{}', 1, now());
 if public.quiet_skip('owner-channel', 1, t) then raise exception 'a first bad reading waits half an hour'; end if;
 -- A store that opens, a window, a planned opening: awake at once; closed again: quiet again.
 update public.stores set checkout_enabled = true where code = 'om'; if public.quiet_now(t) then raise exception 'quiet with an open store'; end if; update public.stores set checkout_enabled = false where code = 'om';
 insert into public.launch_windows(store_code, ends_at) values ('ae', now() + interval '1 hour') returning id into v_id; if public.quiet_now(t) then raise exception 'quiet in a test window'; end if; update public.launch_windows set closed_at = now() where id = v_id;
 insert into public.sync_rhythm(store_code) values ('sa') on conflict do nothing; update public.sync_rhythm set opening_at = t + interval '20 hours' where store_code = 'sa'; if public.quiet_now(t) then raise exception 'quiet before an opening'; end if;
 update public.sync_rhythm set opening_at = t + interval '5 days' where store_code = 'sa'; if not public.quiet_now(t) then raise exception 'an opening next week wakes it today'; end if;
 update public.quiet_mode set enabled = false where one; if public.quiet_skip('watch', 5, t) then raise exception 'the switch does nothing'; end if; update public.quiet_mode set enabled = true where one;
 -- Ten jobs, each with its own name, and every command can run. The three that must be in time are not among them.
 select count(*) into n from cron.job where command like '%quiet_skip%'; if n not in (10, 11) then raise exception '% jobs are slowed', n; end if;
 if exists (select 1 from cron.job where command like '%quiet_skip%' and jobname in ('yawmiyati-after-sync', 'yawmiyati-public-snapshot', 'yawmiyati-launch', 'yawmiyati-sync', 'yawmiyati-brain-daily')) then raise exception 'a job that must be in time is slowed'; end if;
 for r in select j.jobname, j.command from cron.job j where j.command like '%quiet_skip%' loop execute 'explain ' || rtrim(r.command, ';') into p; end loop;
 if has_function_privilege('anon', 'public.quiet_now(timestamptz)', 'execute') or has_table_privilege('anon', 'public.quiet_mode', 'select') then raise exception 'visitors reach it'; end if;
end $$;
rollback;
