-- Quiet mode (session M3, 1 Jan 2027; docs/handoff/SYNC-RHYTHM.md, part 8): while no store takes orders, jobs that have nothing to do run every 30 minutes instead of every 1 to 10.
-- It ends by itself: a store or a test window that opens, an opening planned within a day, or an order that waits or is younger than two days wakes every job at its next turn;
-- and a job that has work of its own is never slowed.
-- Never slowed, because something is late without them: yawmiyati-after-sync and yawmiyati-public-snapshot (a change shows within minutes), yawmiyati-launch (closes a window on time).
-- Off: update public.quiet_mode set enabled = false where one;      Undo: docs/handoff/undo/quiet-mode-undo.sql.
create table public.quiet_mode (one boolean primary key default true check (one), enabled boolean not null default true, every_minutes integer not null default 30 check (every_minutes in (10, 20, 30, 60)));
insert into public.quiet_mode default values;
alter table public.quiet_mode enable row level security;
revoke all on public.quiet_mode from public, anon, authenticated;

create function public.quiet_now(p_now timestamptz default now()) returns boolean language sql stable security definer set search_path = '' as $$
  select q.enabled
    and not exists (select 1 from public.stores s where s.checkout_enabled)
    and not exists (select 1 from public.launch_windows w where w.closed_at is null)
    and not exists (select 1 from public.sync_rhythm r where r.opening_at between p_now - interval '1 day' and p_now + interval '1 day')
    and not exists (select 1 from public.store_orders o where o.created_at > p_now - interval '2 days')
    and not exists (select 1 from public.order_quality_queue x where x.status = 'waiting')
    and not exists (select 1 from public.order_copies k)
    and not exists (select 1 from public.owner_order_moves m where m.done_at is null and m.gave_up_at is null)
    from public.quiet_mode q $$;

-- Work of its own: then the job runs at every turn, quiet or not.
create function public.quiet_work(p_job text, p_now timestamptz default now()) returns boolean language sql stable security definer set search_path = '' as $$
  select case p_job
    when 'owner-channel' then exists (select 1 from public.owner_channel_outbox o where o.sent_at is null and o.send_after <= p_now and o.tries < 5)
      -- A first bad reading is looked at again at once, so that a store that is down is told as soon as always.
      or exists (select 1 from public.owner_channel_problems p where p.opened_at is null and p.seen_at > p_now - interval '2 hours')
      -- A customer who just wrote: the message reaches the owner at once.
      or exists (select 1 from public.customer_messages m where m.created_at > p_now - interval '15 minutes')
    when 'support' then exists (select 1 from public.support_cases c where c.state <> 'closed' and (c.told_at is null or c.news))
    when 'brain-runner' then exists (select 1 from public.brain_runs r where r.status in ('running', 'paused_budget'))
    when 'stock' then exists (select 1 from public.stock_holds h where h.released_at is null)
    when 'order-alerts' then exists (select 1 from public.owner_order_alerts a where a.sent_at is null and a.tries < 5)
    when 'ads' then exists (select 1 from public.ads_settings s where s.live or s.posting) or exists (select 1 from public.ad_campaigns c where c.state = 'on' or c.have = 'running') or exists (select 1 from public.ad_moves m where m.done_at is null)
    -- A reading that failed is tried again soon, as always.
    when 'watch' then exists (select 1 from public.watch_state w where w.ok is false)
    else false end $$;

-- p_step: how many minutes lie between two turns of the job. In quiet only the first turn of each half hour runs.
create function public.quiet_skip(p_job text, p_step integer, p_now timestamptz default now()) returns boolean language sql stable security definer set search_path = '' as $$
  select extract(minute from p_now)::integer % (select q.every_minutes from public.quiet_mode q) >= p_step and public.quiet_now(p_now) and not public.quiet_work(p_job, p_now) $$;
revoke all on function public.quiet_now(timestamptz), public.quiet_work(text, timestamptz), public.quiet_skip(text, integer, timestamptz) from public, anon, authenticated;

-- Only the command changes; whether a job is on, and when its turn is, stays as it is.
do $$
declare r record; v_new text; v_alter boolean := exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'cron' and p.proname = 'alter_job');
begin
  for r in select * from (values ('yawmiyati-owner-channel', 1), ('yawmiyati-order-send', 1), ('yawmiyati-brain-runner', 1), ('yawmiyati-support', 2), ('yawmiyati-stock', 2), ('yawmiyati-watch', 5),
                                 ('yawmiyati-order-alerts', 10), ('yawmiyati-order-safety', 10), ('yawmiyati-ads', 10), ('yawmiyati-ads-checks', 10)) v(job, step) join cron.job j on j.jobname = v.job loop
    if r.command !~ '^\s*select public\.[a-z_]+\([^)]*\);?\s*$' then raise exception 'job % is not as expected: %', r.job, r.command; end if;
    v_new := rtrim(btrim(r.command), ';') || format(' where not public.quiet_skip(%L, %s);', case r.job when 'yawmiyati-ads-checks' then 'ads' else substr(r.job, 11) end, r.step);
    -- The practice copy's scheduler has no alter_job.
    if v_alter then execute 'select cron.alter_job($1, command := $2)' using r.jobid, v_new; else execute 'update cron.job set command = $2 where jobid = $1' using r.jobid, v_new; end if;
  end loop;
end $$;
