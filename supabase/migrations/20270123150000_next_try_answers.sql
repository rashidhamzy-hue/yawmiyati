-- A night's cut-off first try is answered for by the store's next try as soon as that one is started: the second try judges the line "background_calls"
-- before its own record is written, so it still counted the first try and stayed red (31 Dec 2026). If the next try fails too, that one counts.
create or replace function public.scheduled_call_done_later(p_id bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select case c.kind
      when 'night' then exists (select 1 from public.brain_health h where h.store_code = c.store_code and h.trigger = 'schedule' and h.checked_at >= c.at)
        or exists (select 1 from public.scheduled_calls n where n.store_code = c.store_code and n.kind = 'night' and n.id > c.id)
      else not exists (select 1 from public.taager_sync_batches b where b.market = c.store_code and b.completed_at <= c.at and (b.handled_at is null or b.after ? 'failed')) end
    from public.scheduled_calls c where c.id = p_id), false)
$$;
