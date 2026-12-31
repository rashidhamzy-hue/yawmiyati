-- Lists for ads, prepared and OFF (owner, 31 Dec 2026; docs/handoff/CUSTOMER-DATA.md, docs/handoff/AD-LISTS.md).
-- Only people whose second tick stands ("ads through a hashed list"). Her phone stays sealed; the function that holds the key makes each
-- platform's own hash at the moment a list is prepared. Nothing here uploads anything: there is no code that talks to a platform.
--   ad_list_rule         one row: the switch (off), and whether buyers of the last days are left out of the ads
--   ad_list_sent         what a platform was given, so that it can be taken away there after she takes her tick back (empty while off)
--   ad_list_people       the people of today's list, for the function with the key. While the switch is off: nobody
--   ad_list_night        each night: whoever took it back, was emptied or is too old is marked "remove at the platform"
-- Undo: docs/handoff/undo/ad-lists-undo.sql.
create table public.ad_list_rule (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  leave_out_recent boolean not null default true,
  leave_out_days integer not null default 14 check (leave_out_days between 1 and 90),
  updated_at timestamptz not null default now()
);
insert into public.ad_list_rule default values;
comment on table public.ad_list_rule is 'Customer lists for ads. enabled = false: no list is prepared and nobody is handed out. Switched on only with the owner''s yes.';

create table public.ad_list_sent (
  store_code text not null references public.stores(code),
  platform text not null check (platform in ('meta', 'tiktok', 'snapchat')),
  phone_hash text not null check (phone_hash ~ '^[0-9a-f]{64}$'),
  -- The platform's own hash of her number, kept only so that she can be taken off that platform's list.
  platform_hash text not null check (platform_hash ~ '^[0-9a-f]{64}$'),
  list text not null check (list in ('show', 'leave_out')),
  sent_at timestamptz not null default now(),
  remove_due_at timestamptz,
  remove_why text check (remove_why in ('withdrawn', 'deleted', 'too_old', 'renewed', 'stop_link', 'switched_off', 'no_longer_recent')),
  primary key (store_code, platform, phone_hash, list)
);
alter table public.ad_list_sent enable row level security;
alter table public.ad_list_rule enable row level security;
revoke all on public.ad_list_sent, public.ad_list_rule from public, anon, authenticated;

-- Today's people: the second tick stands, in the version given, and her sealed phone is there. Off: nobody.
create function public.ad_list_people(p_store text, p_now timestamptz default now())
returns table(phone_hash text, marketing_box text, recent_buyer boolean)
language sql stable security definer set search_path = '' as $$
  select r.phone_hash, r.marketing_box,
         r.last_order_at is not null and r.last_order_at > p_now - make_interval(days => (select leave_out_days from public.ad_list_rule))
    from public.customer_records r
   where r.store_code = p_store and (select enabled from public.ad_list_rule) and r.marketing_box is not null and r.delete_asked_at is null
     and exists (select 1 from public.customer_consents c where c.store_code = r.store_code and c.phone_hash = r.phone_hash and c.kind = 'ads' and c.ended_at is null)
$$;

-- Each night, and right after a tick is taken back: whoever no longer belongs on a list is marked for removal at the platform.
-- It marks only; taking her off is the uploader's first step on its next run, before anything is added.
create function public.ad_list_night(p_store text, p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_gone integer; v_recent integer; v_on boolean := (select enabled from public.ad_list_rule);
begin
  update public.ad_list_sent s set remove_due_at = p_now,
         remove_why = case when not v_on then 'switched_off'
                           else coalesce((select c.ended_why from public.customer_consents c where c.store_code = s.store_code and c.phone_hash = s.phone_hash and c.kind = 'ads' order by c.ended_at desc nulls last limit 1), 'deleted') end
   where s.store_code = p_store and s.remove_due_at is null
     and (not v_on or not exists (select 1 from public.ad_list_people(p_store, p_now) p where p.phone_hash = s.phone_hash));
  get diagnostics v_gone = row_count;
  -- "Left out as a recent buyer" ends by itself when her last order is older than the days.
  update public.ad_list_sent s set remove_due_at = p_now, remove_why = 'no_longer_recent'
   where s.store_code = p_store and s.list = 'leave_out' and s.remove_due_at is null
     and not exists (select 1 from public.ad_list_people(p_store, p_now) p where p.phone_hash = s.phone_hash and p.recent_buyer and (select leave_out_recent from public.ad_list_rule));
  get diagnostics v_recent = row_count;
  return jsonb_build_object('to_remove', v_gone + v_recent, 'waiting_removal', (select count(*) from public.ad_list_sent s where s.store_code = p_store and s.remove_due_at is not null));
end $$;

-- A tick taken back marks her at once, not only at night.
create function public.ad_list_tick_ended() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'ads' and new.ended_at is not null and old.ended_at is null then
    update public.ad_list_sent s set remove_due_at = new.ended_at, remove_why = new.ended_why
     where s.store_code = new.store_code and s.phone_hash = new.phone_hash and s.remove_due_at is null
       and not exists (select 1 from public.customer_consents c where c.store_code = new.store_code and c.phone_hash = new.phone_hash and c.kind = 'ads' and c.ended_at is null and c.id <> new.id);
  end if;
  return new;
end $$;
create trigger ad_list_tick_ended after update of ended_at on public.customer_consents for each row execute function public.ad_list_tick_ended();

-- For the owner: figures only. How many people ticked the second box, and what a list would hold today.
create function public.owner_ad_lists() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.ad_list_rule;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.ad_list_rule;
  return jsonb_build_object('enabled', r.enabled, 'leave_out_recent', r.leave_out_recent, 'leave_out_days', r.leave_out_days,
    'stores', (select jsonb_agg(jsonb_build_object('store', s.code,
        'ticked', (select count(distinct c.phone_hash) from public.customer_consents c where c.store_code = s.code and c.kind = 'ads' and c.ended_at is null),
        'at_platforms', (select count(*) from public.ad_list_sent x where x.store_code = s.code and x.remove_due_at is null),
        'waiting_removal', (select count(*) from public.ad_list_sent x where x.store_code = s.code and x.remove_due_at is not null)) order by s.code) from public.stores s));
end $$;

revoke all on function public.ad_list_people(text, timestamptz), public.ad_list_night(text, timestamptz), public.ad_list_tick_ended(), public.owner_ad_lists() from public, anon, authenticated;
grant execute on function public.ad_list_people(text, timestamptz), public.ad_list_night(text, timestamptz) to service_role;
grant execute on function public.owner_ad_lists() to authenticated;
